# Hydrogen-4 local workflow setup

Hydrogen-4 is an optional local Python workflow runner for Build → Pack → Execute → Deploy → Activate → Install. It is not executed by the browser app and does not install AI models, an MCP server, Ollama, or Android tools for you.

## Requirements

- Python 3.10 or newer.
- A workspace folder containing `scripts/run_stage.py`, `targets.local.json`, and `skills/hydrogen-4/SKILL.MD`.
- Optional: `pytest` for the sample verifier, a configured local HTTP receiver, or Android Debug Bridge for ADB dispatch.

No Python third-party packages are required by the runner.

## Basic sequence

Run commands from the project workspace. Use a unique safe run ID. The build command is explicit and runs without a shell; its output is placed in the run's build folder.

```bash
python scripts/run_stage.py --stage build --run-id demo-01 --target pytest_local --command-json '["python","-c","from pathlib import Path; Path(\"example.txt\").write_text(\"local artifact\")"]'
python scripts/run_stage.py --stage pack --run-id demo-01 --target pytest_local
python scripts/run_stage.py --stage execute --run-id demo-01 --target pytest_local --verify-cmd-json '["python","-c","print(1)"]'
python scripts/run_stage.py --stage deploy --run-id demo-01 --target pytest_local --dispatch --dry-run
```

In PowerShell, use JSON quoting appropriate to that shell, for example:

```powershell
python scripts/run_stage.py --stage build --run-id demo-01 --target pytest_local --command-json '["python","-c","from pathlib import Path; Path(\"example.txt\").write_text(\"local artifact\")"]'
```

The sample HTTP receiver is disabled by default. To use it, install a compatible receiver listening on loopback, review the endpoint, then explicitly enable that target in `targets.local.json`. A dry run only prints a preview; remove `--dry-run` for transmission. Deploy/activate/install dispatches require a successful previous stage. For network targets, add `--allow-network` only after reviewing destination and payload.

To use ADB, install the official Android SDK Platform Tools, configure the target serial and remote directory, enable the target, connect an authorized device, and dry-run before dispatch. The runner pushes run artifacts plus manifest/handoff notes. It does not install an APK or activate an app.

## Outputs

```text
runs/<run-id>/
├── build/                 # command-produced files
├── pack/                  # stage records
├── execute/                # verifier logs
├── deploy/                 # dispatch logs
├── hydrogen4.manifest.json
├── handoff.envelope.json
├── handoff_bundle.txt      # text manifest note; not an archive
├── run_state.json
└── rollback/               # local artifact snapshots before deploy/activate
```

Manifest SHA-256 checks catch accidental changes but are not signatures. Rollback snapshots are local copies of listed artifacts; they do not revert a remote endpoint or Android device. The runner enforces sequential stages, validates run IDs and artifact paths, rejects HTTP redirects, and uses subprocess argument arrays without shell execution.

## Security and deployment notes

- The registry is trusted local configuration. A configured CLI command can still modify your workspace or contact a network service; review it.
- `--allow-network` is required for non-loopback HTTP destinations and registry targets marked network-enabled. Do not use it casually.
- Do not publish real endpoints, device serials, model paths, or secrets. The included registry contains disabled generic examples.
- This tool is not an MCP server and does not claim to implement the full MCP protocol. It writes a compact JSON handoff contract suitable for a separately configured adapter.
- To publish the web app, Deploy includes these source/setup files, but do not publish a personalized `targets.local.json`. Remove that file from the deployment list if you add private machine-specific values.