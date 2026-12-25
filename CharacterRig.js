/**
 * Procedural modular character rig.
 * Parts: head/eyes, torso, arms, legs, shoes, hair variants, top variants.
 * Material colors, morph scales, hair mesh and top style are all driven by
 * a normalized profile from character/state.js.
 *
 * @module character/CharacterRig
 */

import { normalizeProfile, MORPH_RANGES } from "./state.js";
import { oscillator, DEFAULT_POSE } from "../physics/sway.js";

export class CharacterRig {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    const THREE = window.THREE;
    this.THREE = THREE;
    this.scene = scene;
    this.profile = normalizeProfile();
    this.nodes = {};
    this.materials = {};
    this._buildMaterials();
    this._buildHierarchy();
    this.apply(this.profile);
  }

  // ---------------------------------------------------------------- setup

  _buildMaterials() {
    const std = (color, roughness = 0.7, metalness = 0.1) =>
      new this.THREE.MeshStandardMaterial({ color, roughness, metalness });

    this.materials = {
      skin: std(0xffdbac, 0.6, 0.1),
      eyes: std(0x2b6cb0, 0.2, 0.8),
      hair: std(0x331e13, 0.8, 0.05),
      top: std(0x2563eb, 0.7, 0.1),
      bottom: std(0x1e293b, 0.8, 0.05),
      shoes: std(0xe2e8f0, 0.5, 0.2),
    };
  }

  _buildHierarchy() {
    const THREE = this.THREE;
    const root = new THREE.Group();
    this.scene.add(root);
    this.root = root;

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.95;
    root.add(pelvis);

    const torso = new THREE.Group();
    pelvis.add(torso);

    const head = new THREE.Group();
    head.position.y = 0.62;
    torso.add(head);

    const armL = new THREE.Group();
    armL.position.set(0.24, 0.45, 0);
    torso.add(armL);

    const armR = new THREE.Group();
    armR.position.set(-0.24, 0.45, 0);
    torso.add(armR);

    const legL = new THREE.Group();
    legL.position.set(0.12, 0, 0);
    pelvis.add(legL);

    const legR = new THREE.Group();
    legR.position.set(-0.12, 0, 0);
    pelvis.add(legR);

    this.nodes = { pelvis, torso, head, armL, armR, legL, legR };

    // Head + eyes.
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 32), this.materials.skin);
    headMesh.castShadow = true;
    head.add(headMesh);
    this.parts = { headMesh };

    const eyeGeo = new THREE.SphereGeometry(0.03, 16, 16);
    const eyeL = new THREE.Mesh(eyeGeo, this.materials.eyes);
    eyeL.position.set(0.065, 0.02, 0.15);
    const eyeR = new THREE.Mesh(eyeGeo, this.materials.eyes);
    eyeR.position.set(-0.065, 0.02, 0.15);
    head.add(eyeL, eyeR);

    this.hairContainer = new THREE.Group();
    head.add(this.hairContainer);

    // Torso.
    const torsoMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.13, 0.55, 32),
      this.materials.top
    );
    torsoMesh.position.y = 0.28;
    torsoMesh.castShadow = true;
    torso.add(torsoMesh);
    this.parts.torsoMesh = torsoMesh;

    // Arms.
    const armGeo = new THREE.CylinderGeometry(0.05, 0.045, 0.5, 16);
    const armLMesh = new THREE.Mesh(armGeo, this.materials.top);
    armLMesh.position.y = -0.22;
    armLMesh.castShadow = true;
    armL.add(armLMesh);
    const armRMesh = new THREE.Mesh(armGeo, this.materials.top);
    armRMesh.position.y = -0.22;
    armRMesh.castShadow = true;
    armR.add(armRMesh);
    this.parts.armLMesh = armLMesh;
    this.parts.armRMesh = armRMesh;

    // Legs + shoes.
    const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.75, 16);
    const legLMesh = new THREE.Mesh(legGeo, this.materials.bottom);
    legLMesh.position.y = -0.42;
    legLMesh.castShadow = true;
    legL.add(legLMesh);
    const legRMesh = new THREE.Mesh(legGeo, this.materials.bottom);
    legRMesh.position.y = -0.42;
    legRMesh.castShadow = true;
    legR.add(legRMesh);

    const shoeGeo = new THREE.BoxGeometry(0.12, 0.08, 0.2);
    const shoeL = new THREE.Mesh(shoeGeo, this.materials.shoes);
    shoeL.position.set(0, -0.82, 0.04);
    shoeL.castShadow = true;
    legL.add(shoeL);
    const shoeR = new THREE.Mesh(shoeGeo, this.materials.shoes);
    shoeR.position.set(0, -0.82, 0.04);
    shoeR.castShadow = true;
    legR.add(shoeR);
  }

  // ------------------------------------------------------------- applying

  /**
   * Apply a complete profile (normalized internally).
   * @param {object} profile
   */
  apply(profile) {
    this.profile = normalizeProfile(profile);
    this.applyColors();
    this.applyMorphs();
    this.applyHair();
    this.applyTop();
  }

  /** Push color slots onto materials. */
  applyColors() {
    const c = this.profile.colors;
    this.materials.skin.color.set(c.skin);
    this.materials.hair.color.set(c.hair);
    this.materials.eyes.color.set(c.eyes);
    this.materials.top.color.set(c.top);
    this.materials.bottom.color.set(c.bottom);
    this.materials.shoes.color.set(c.shoes);
  }

  /** Apply morph scales; chest keeps vertical length to avoid stretching height. */
  applyMorphs() {
    const m = this.profile.morphs;
    this.nodes.head.scale.set(m.head, m.head, m.head);
    this.nodes.torso.scale.set(m.chest, 1, (m.chest + 1) / 2);
    this.nodes.armL.scale.set(m.arms, 1, m.arms);
    this.nodes.armR.scale.set(m.arms, 1, m.arms);
    this.nodes.legL.scale.set(1, m.legs, 1);
    this.nodes.legR.scale.set(1, m.legs, 1);
  }

  /** Rebuild the hair container for the selected style. */
  applyHair() {
    const THREE = this.THREE;
    while (this.hairContainer.children.length) {
      this.hairContainer.remove(this.hairContainer.children[0]);
    }
    const style = this.profile.hairStyle;
    if (style === "short") {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 24, 24, 0, Math.PI * 2, 0, Math.PI / 1.7),
        this.materials.hair
      );
      mesh.position.y = 0.02;
      this.hairContainer.add(mesh);
    } else if (style === "ponytail") {
      const base = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 24, 24, 0, Math.PI * 2, 0, Math.PI / 1.8),
        this.materials.hair
      );
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 16), this.materials.hair);
      tail.position.set(0, 0.1, -0.22);
      tail.rotation.x = -Math.PI / 3;
      this.hairContainer.add(base, tail);
    } else if (style === "afro") {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), this.materials.hair);
      afro.position.y = 0.06;
      this.hairContainer.add(afro);
    }
    // "none" leaves the container empty (shaved head).
  }

  /** Top garment drives arm material; sleeveless exposes skin arms. */
  applyTop() {
    const sleeveless = this.profile.topStyle === "sleeveless";
    this.parts.armLMesh.material = sleeveless ? this.materials.skin : this.materials.top;
    this.parts.armRMesh.material = sleeveless ? this.materials.skin : this.materials.top;
    this.parts.torsoMesh.material = this.materials.top;
  }

  // ------------------------------------------------------------- physics

  /** Soft procedural sway for the ragdoll preview. */
  applySway(t) {
    const n = this.nodes;
    n.torso.rotation.x = oscillator(t, 2.5, 0.15);
    n.torso.rotation.z = oscillator(t, 1.8, 0.08, Math.PI / 4);
    n.head.rotation.x = oscillator(t, 3.0, 0.2);
    n.head.rotation.y = oscillator(t, 2.0, 0.25, Math.PI / 2);
    n.armL.rotation.x = oscillator(t, 3.2, 0.45);
    n.armL.rotation.z = 0.1 + oscillator(t, 2.0, 0.2);
    n.armR.rotation.x = -oscillator(t, 3.2, 0.45);
    n.armR.rotation.z = -0.1 - oscillator(t, 2.0, 0.2);
  }

  /** Restore the static presentation pose. */
  resetPose() {
    for (const nodeName of Object.keys(DEFAULT_POSE)) {
      const node = this.nodes[nodeName];
      if (node) node.rotation.set(0, 0, 0);
    }
  }

  // ------------------------------------------------------------- helpers

  /** Deep-ish snapshot suitable for serialization. */
  snapshot() {
    return JSON.parse(JSON.stringify(this.profile));
  }

  /**
   * Randomized valid profile; applies immediately.
   * @returns {object} the new profile
   */
  randomize() {
    const hex = () =>
      "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const morph = (key) => {
      const [min, max] = MORPH_RANGES[key];
      return Math.round((min + Math.random() * (max - min)) * 100) / 100;
    };
    this.apply({
      colors: { skin: hex(), hair: hex(), eyes: hex(), top: hex(), bottom: hex(), shoes: hex() },
      morphs: { head: morph("head"), chest: morph("chest"), arms: morph("arms"), legs: morph("legs") },
      hairStyle: pick(["short", "ponytail", "afro", "none"]),
      topStyle: pick(["tshirt", "jacket", "sleeveless"]),
      bottomStyle: pick(["jeans", "shorts"]),
    });
    return this.snapshot();
  }
}
