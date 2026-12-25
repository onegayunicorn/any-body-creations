#!/usr/bin/env python3
"""Hydrogen-4 local workflow runner; standard library only."""
from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any

STAGES = ["build", "pack", "execute", "deploy", "activate", "install"]
RUN_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")
REMOTE_DIR_RE = re.compile(r"^/sdcard/[A-Za-z0-9._/-]+$")
CONTROL_FILES = {
    "hydrogen4.manifest.json", "handoff.envelope.json", "handoff_bundle.txt",
    "run_state.json", "gate_failure.json", "dispatch_failure.json",
}
MAX_HANDOFF_BYTES = 5 * 1024 * 1024
MAX_RESPONSE_BYTES = 1024 * 1024


class RedirectBlocker(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(65536), b""):
            digest.update(block)
    return digest.hexdigest()


def atomic_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def load_json(path: Path) -> dict[str, Any]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"Expected JSON object in {path}")
    return value


def safe_relative(raw: str) -> Path:
    posix = PurePosixPath(raw)
    if posix.is_absolute() or not raw or ".." in posix.parts or "\\" in raw:
        raise ValueError(f"Unsafe artifact path: {raw!r}")
    return Path(*posix.parts)


def collect_artifacts(run_dir: Path) -> list[dict[str, Any]]:
    artifacts = []
    for path in sorted(run_dir.rglob("*")):
        if not path.is_file():
            continue
        if path.is_symlink():
            raise ValueError(f"Symlinks are not allowed in a run: {path}")
        if "rollback" in path.relative_to(run_dir).parts:
            continue
        if path.name in CONTROL_FILES or path.name.endswith(".log") or path.name.endswith(".tmp"):
            continue
        relative = path.relative_to(run_dir).as_posix()
        artifacts.append({
            "path": relative,
            "sha256": sha256_file(path),
            "size_bytes": path.stat().st_size,
        })
    return artifacts


def validate_manifest(run_dir: Path, manifest_path: Path) -> list[dict[str, Any]]:
    if not manifest_path.is_file():
        raise ValueError("Missing hydrogen4.manifest.json")
    manifest = load_json(manifest_path)
    for key in ("run_id", "stage", "timestamp", "artifacts"):
        if key not in manifest:
            raise ValueError(f"Manifest missing {key!r}")
    if manifest["run_id"] != run_dir.name or not RUN_ID_RE.fullmatch(str(manifest["run_id"])):
        raise ValueError("Manifest run ID does not match the safe run directory")
    if not isinstance(manifest["artifacts"], list):
        raise ValueError("Manifest artifacts must be an array")
    for artifact in manifest["artifacts"]:
        if not isinstance(artifact, dict):
            raise ValueError("Malformed manifest artifact")
        relative = safe_relative(str(artifact.get("path", "")))
        path = (run_dir / relative).resolve()
        if not path.is_relative_to(run_dir.resolve()) or not path.is_file() or path.is_symlink():
            raise ValueError(f"Artifact missing or outside run directory: {relative}")
        if sha256_file(path) != artifact.get("sha256"):
            raise ValueError(f"SHA-256 mismatch: {relative}")
        if path.stat().st_size != artifact.get("size_bytes"):
            raise ValueError(f"Size mismatch: {relative}")
    return manifest["artifacts"]


def read_registry(path: Path) -> dict[str, Any]:
    config = load_json(path)
    targets = config.get("targets")
    if not isinstance(targets, dict):
        raise ValueError("Registry must contain a targets object")
    return config


def command_from_json(raw: str | None) -> list[str] | None:
    if raw is None:
        return None
    try:
        command = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError("Commands must be JSON arrays, e.g. [\"python\",\"-m\",\"pytest\"]") from exc
    if not isinstance(command, list) or not command or any(not isinstance(x, str) or not x for x in command):
        raise ValueError("Command must be a non-empty JSON array of strings")
    return command


def run_command(command: list[str], cwd: Path, timeout: int, log_path: Path, run_dir: Path, stage_dir: Path) -> int:
    env = os.environ.copy()
    env.update({"HYDROGEN4_RUN_DIR": str(run_dir), "HYDROGEN4_STAGE_DIR": str(stage_dir)})
    try:
        proc = subprocess.run(command, cwd=cwd, env=env, capture_output=True, text=True,
                              timeout=timeout, shell=False, check=False)
        code, out, err = proc.returncode, proc.stdout, proc.stderr
    except subprocess.TimeoutExpired as exc:
        code = 124
        out = (exc.stdout or b"").decode(errors="replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
        err = "Command timed out.\n" + ((exc.stderr or b"").decode(errors="replace") if isinstance(exc.stderr, bytes) else (exc.stderr or ""))
    log_path.write_text(
        f"COMMAND_JSON: {json.dumps(command)}\nEXIT_CODE: {code}\n--- STDOUT ---\n{out}\n--- STDERR ---\n{err}\n",
        encoding="utf-8",
    )
    return code


def is_loopback_endpoint(endpoint: str) -> bool:
    parsed = urllib.parse.urlparse(endpoint)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
        return False
    host = parsed.hostname.lower()
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def dispatch_http(target: dict[str, Any], payload: dict[str, Any], allow_network: bool, dry_run: bool) -> dict[str, Any]:
    endpoint = str(target.get("endpoint", ""))
    if not endpoint:
        raise ValueError("local-http target has no endpoint")
    loopback = is_loopback_endpoint(endpoint)
    parsed = urllib.parse.urlparse(endpoint)
    if not loopback and not allow_network:
        raise ValueError("Non-loopback endpoint requires --allow-network")
    if not loopback and parsed.scheme != "https":
        raise ValueError("Non-loopback endpoints must use HTTPS")
    raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    if len(raw) > MAX_HANDOFF_BYTES:
        raise ValueError("Handoff payload exceeds the 5 MB limit")
    if dry_run:
        return {"transport": "local-http", "dry_run": True, "endpoint": endpoint,
                "ok": True, "payload_bytes": len(raw), "detail": "Preview only; no request sent."}
    request = urllib.request.Request(endpoint, data=raw,
        headers={"Content-Type": "application/json", "X-Hydrogen4-Run": payload["envelope"]["run_id"]}, method="POST")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), RedirectBlocker())
    try:
        with opener.open(request, timeout=int(target.get("timeout_seconds", 10))) as response:
            body = response.read(MAX_RESPONSE_BYTES + 1)
            if len(body) > MAX_RESPONSE_BYTES:
                raise ValueError("Receiver response exceeds 1 MB")
            return {"transport": "local-http", "dry_run": False, "endpoint": endpoint,
                    "ok": 200 <= response.status < 300, "http_status": response.status,
                    "response": body.decode("utf-8", errors="replace")}
    except urllib.error.HTTPError as exc:
        return {"transport": "local-http", "dry_run": False, "endpoint": endpoint,
                "ok": False, "http_status": exc.code, "detail": "Receiver rejected request."}


def dispatch_cli(target: dict[str, Any], payload: dict[str, Any], dry_run: bool,
                 workspace: Path, run_dir: Path, stage_dir: Path) -> dict[str, Any]:
    command = target.get("command")
    if not isinstance(command, list) or not command or any(not isinstance(x, str) for x in command):
        raise ValueError("CLI target needs a reviewed command array in the registry")
    if dry_run:
        return {"transport": "cli", "dry_run": True, "ok": True, "command": command,
                "detail": "Preview only; command not executed."}
    raw = json.dumps(payload, ensure_ascii=False)
    if len(raw.encode("utf-8")) > MAX_HANDOFF_BYTES:
        raise ValueError("Handoff payload exceeds the 5 MB limit")
    env = os.environ.copy()
    env.update({"HYDROGEN4_RUN_DIR": str(run_dir), "HYDROGEN4_STAGE_DIR": str(stage_dir)})
    proc = subprocess.run(command, cwd=workspace, env=env, input=raw, capture_output=True,
                          text=True, timeout=int(target.get("timeout_seconds", 60)), shell=False, check=False)
    return {"transport": "cli", "dry_run": False, "ok": proc.returncode == 0,
            "exit_code": proc.returncode, "stdout": proc.stdout[-4000:], "stderr": proc.stderr[-4000:]}


def dispatch_adb(target: dict[str, Any], files: list[Path], dry_run: bool) -> dict[str, Any]:
    remote = str(target.get("remote_dir", ""))
    if not REMOTE_DIR_RE.fullmatch(remote) or ".." in PurePosixPath(remote).parts:
        raise ValueError("ADB remote_dir must be a safe /sdcard/... path")
    serial = str(target.get("serial", "")).strip()
    if not serial or not re.fullmatch(r"[A-Za-z0-9._:-]{1,100}", serial):
        raise ValueError("Configure a valid ADB device serial before enabling target")
    names = [path.name for path in files]
    if any(not re.fullmatch(r"[A-Za-z0-9._-]{1,180}", name) for name in names):
        raise ValueError("ADB handoff filename contains unsupported characters")
    if len(names) != len(set(names)):
        raise ValueError("ADB handoff contains duplicate filenames; refusing overwrite")
    prefix = ["adb", "-s", serial]
    commands = [prefix + ["shell", "mkdir", "-p", remote]]
    commands += [prefix + ["push", str(p), remote.rstrip("/") + "/" + p.name] for p in files]
    if dry_run:
        return {"transport": "adb", "dry_run": True, "ok": True,
                "commands": commands, "detail": "Preview only; device not contacted."}
    records = []
    for command in commands:
        proc = subprocess.run(command, capture_output=True, text=True,
                              timeout=int(target.get("timeout_seconds", 60)), shell=False, check=False)
        records.append({"exit_code": proc.returncode, "stdout": proc.stdout[-1000:], "stderr": proc.stderr[-1000:]})
        if proc.returncode:
            return {"transport": "adb", "dry_run": False, "ok": False,
                    "exit_code": proc.returncode, "commands": records}
    return {"transport": "adb", "dry_run": False, "ok": True, "commands": records}


def snapshot_artifacts(run_dir: Path, artifacts: list[dict[str, Any]], stage: str) -> str:
    snapshot = run_dir / "rollback" / f"before-{stage}-{int(time.time())}"
    snapshot.mkdir(parents=True, exist_ok=False)
    for item in artifacts:
        relative = safe_relative(item["path"])
        source = run_dir / relative
        destination = snapshot / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
    return snapshot.relative_to(run_dir).as_posix()


def write_failure(run_dir: Path, stage: str, gates: list[dict[str, Any]], message: str) -> None:
    atomic_json(run_dir / "gate_failure.json", {"stage": stage, "timestamp": utc_now(),
                "gates": gates, "message": message})


def main() -> int:
    parser = argparse.ArgumentParser(description="Run a gated Hydrogen-4 local workflow stage.")
    parser.add_argument("--stage", required=True, choices=STAGES)
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--target", required=True, help="Target key from targets.local.json")
    parser.add_argument("--targets-file", default="targets.local.json")
    parser.add_argument("--runs-root", default="runs")
    parser.add_argument("--workspace", default=".")
    parser.add_argument("--from-agent", default="orchestrator")
    parser.add_argument("--to-agent", default="next-agent")
    parser.add_argument("--command-json", help="JSON argv array for build command; no shell")
    parser.add_argument("--verify-cmd-json", help="JSON argv array for execute verification command")
    parser.add_argument("--timeout", type=int, default=300)
    parser.add_argument("--dispatch", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--allow-network", action="store_true")
    args = parser.parse_args()

    if not RUN_ID_RE.fullmatch(args.run_id) or args.run_id in {".", ".."}:
        parser.error("run-id must be 1-64 safe letters, digits, dot, underscore, or hyphen")
    if args.timeout < 1 or args.timeout > 86400:
        parser.error("timeout must be 1..86400 seconds")

    try:
        workspace = Path(args.workspace).resolve(strict=True)
        runs_root = Path(args.runs_root).resolve()
        run_dir = (runs_root / args.run_id).resolve()
        if not run_dir.is_relative_to(runs_root):
            raise ValueError("Run path escapes runs root")
        config = read_registry(Path(args.targets_file))
        target = config["targets"].get(args.target)
        if not isinstance(target, dict) or not target.get("enabled", False):
            raise ValueError("Unknown or disabled target")
        if target.get("network_allowed", False) and not args.allow_network:
            raise ValueError("Target declares network access; pass --allow-network after review")

        run_dir.mkdir(parents=True, exist_ok=True)
        manifest_path = run_dir / "hydrogen4.manifest.json"
        state_path = run_dir / "run_state.json"
        state = load_json(state_path) if state_path.exists() else {"last_stage_index": -1}
        expected = int(state.get("last_stage_index", -1)) + 1
        stage_index = STAGES.index(args.stage)
        if stage_index != expected:
            raise ValueError(f"Stage order violation: next stage is {STAGES[expected] if expected < len(STAGES) else 'none'}")

        gates: list[dict[str, Any]] = []
        def gate(name: str, passed: bool, detail: str) -> None:
            gates.append({"gate": name, "passed": passed, "detail": detail})

        prior_artifacts = validate_manifest(run_dir, manifest_path) if manifest_path.exists() else []
        if args.stage != "build" and not manifest_path.exists():
            raise ValueError("Prior stage manifest is missing")
        gate("manifest_integrity", True, f"verified {len(prior_artifacts)} prior artifact(s)")

        stage_dir = run_dir / args.stage
        stage_dir.mkdir(parents=True, exist_ok=True)
        if args.stage == "build":
            command = command_from_json(args.command_json)
            if not command:
                raise ValueError("Build stage requires --command-json")
            code = run_command(command, stage_dir, args.timeout, stage_dir / "build.log", run_dir, stage_dir)
            gate("build_command", code == 0, f"exit code {code}")
            if code:
                write_failure(run_dir, args.stage, gates, "Build command failed")
                return code
        elif args.stage == "pack":
            if not prior_artifacts:
                raise ValueError("No build artifacts to pack")
            gate("pack", True, f"packing {len(prior_artifacts)} verified artifact(s)")
        elif args.stage == "execute":
            command = command_from_json(args.verify_cmd_json)
            if not command:
                raise ValueError("Execute stage requires --verify-cmd-json")
            code = run_command(command, workspace, args.timeout, stage_dir / "verify.log", run_dir, stage_dir)
            gate("test_gate", code == 0, f"exit code {code}")
            if code:
                write_failure(run_dir, args.stage, gates, "Verification failed")
                return code
        elif args.stage in {"deploy", "activate", "install"} and not args.dispatch:
            raise ValueError(f"{args.stage} requires --dispatch")

        artifacts = collect_artifacts(run_dir)
        if not artifacts:
            raise ValueError("Run contains no artifacts")
        manifest = {"schema_version": "0.4.0", "run_id": args.run_id, "stage": args.stage,
                    "target": args.target, "timestamp": utc_now(), "artifacts": artifacts,
                    "gates": gates}
        atomic_json(manifest_path, manifest)
        fallback = run_dir / "handoff_bundle.txt"
        fallback.write_text("HYDROGEN-4 TEXT MANIFEST (not an archive)\n" +
            "\n".join(f"{a['path']} | sha256={a['sha256']} | bytes={a['size_bytes']}" for a in artifacts) + "\n",
            encoding="utf-8")

        rollback_ref = None
        if args.stage in {"deploy", "activate"}:
            rollback_ref = snapshot_artifacts(run_dir, artifacts, args.stage)
            gate("rollback_snapshot", True, f"local artifact snapshot: {rollback_ref}")

        envelope = {"run_id": args.run_id, "stage": args.stage,
                    "from_agent": args.from_agent, "to_agent": args.to_agent,
                    "timestamp": utc_now(), "manifest_sha256": sha256_file(manifest_path),
                    "rollback_ref": rollback_ref, "gates": gates,
                    "all_gates_passed": all(item["passed"] for item in gates)}
        envelope_path = run_dir / "handoff.envelope.json"
        atomic_json(envelope_path, envelope)
        dispatch_result = None
        if args.dispatch:
            payload = {"envelope": envelope, "manifest": manifest,
                       "fallback_bundle_text": fallback.read_text(encoding="utf-8")}
            transport = target.get("transport")
            if transport == "local-http":
                dispatch_result = dispatch_http(target, payload, args.allow_network, args.dry_run)
            elif transport == "cli":
                dispatch_result = dispatch_cli(target, payload, args.dry_run, workspace, run_dir, stage_dir)
            elif transport == "adb":
                push_files = [manifest_path, envelope_path, fallback]
                push_files += [run_dir / safe_relative(item["path"]) for item in artifacts]
                dispatch_result = dispatch_adb(target, push_files, args.dry_run)
            else:
                raise ValueError(f"Unsupported target transport: {transport}")
            (stage_dir / "dispatch.log").write_text(json.dumps(dispatch_result, indent=2) + "\n", encoding="utf-8")
            envelope["dispatch"] = dispatch_result
            atomic_json(envelope_path, envelope)
            if not dispatch_result.get("ok"):
                atomic_json(run_dir / "dispatch_failure.json", dispatch_result)
                print(json.dumps(envelope, indent=2), file=sys.stderr)
                return int(dispatch_result.get("exit_code", 6) or 6)

        if args.dry_run and args.dispatch:
            envelope["dry_run_not_completed"] = True
            atomic_json(envelope_path, envelope)
        else:
            atomic_json(state_path, {"run_id": args.run_id, "last_stage_index": stage_index,
                                    "last_stage": args.stage, "updated_at": utc_now()})
        print(json.dumps(envelope, indent=2))
        return 0
    except (OSError, ValueError, KeyError, json.JSONDecodeError, subprocess.TimeoutExpired) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())