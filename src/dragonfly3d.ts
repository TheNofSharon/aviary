import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Dart the Dragonfly (Master Aerial Striker):
 * Calm iridescent cyan-and-emerald dragonfly in patrol mode; transforms into a
 * blazing crimson-orange hunter with a spinning flame ring when locking on to strike.
 */
export class Dragonfly3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly wings: { group: THREE.Group; side: number; isFront: boolean }[] = [];
  private readonly tailGroup = new THREE.Group();
  private readonly thoraxMat: THREE.MeshStandardMaterial;
  private readonly abdomenMat: THREE.MeshStandardMaterial;
  private readonly bandMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly wingMat: THREE.MeshStandardMaterial;
  private readonly streakMesh: THREE.Mesh;
  private readonly flameRing: THREE.Group;
  private readonly flameMat: THREE.MeshBasicMaterial;

  private readonly calmThorax = new THREE.Color(0x0ea5e9);
  private readonly calmAbdomen = new THREE.Color(0x0f766e);
  private readonly calmBand = new THREE.Color(0x22d3ee);
  private readonly calmEye = new THREE.Color(0x38bdf8);
  private readonly calmWing = new THREE.Color(0xcffafe);

  private readonly furyThorax = new THREE.Color(0xdc2626);
  private readonly furyAbdomen = new THREE.Color(0x7f1d1d);
  private readonly furyBand = new THREE.Color(0xf97316);
  private readonly furyEye = new THREE.Color(0xfef08a);
  private readonly furyWing = new THREE.Color(0xfdba74);

  private time = Math.random() * 10;
  private wingPhase = 0;
  private smoothVx = 0;
  private smoothVy = 0;
  private dashBlend = 0;
  private facingDir = 1;
  private currentYaw = -0.18;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.25;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    this.thoraxMat = new THREE.MeshStandardMaterial({
      color: this.calmThorax.clone(),
      emissive: 0x000000,
      emissiveIntensity: 0.4,
      metalness: 0.45,
      roughness: 0.25,
    });
    this.abdomenMat = new THREE.MeshStandardMaterial({
      color: this.calmAbdomen.clone(),
      metalness: 0.35,
      roughness: 0.32,
    });
    this.bandMat = new THREE.MeshStandardMaterial({
      color: this.calmBand.clone(),
      emissive: this.calmBand.clone(),
      emissiveIntensity: 0.75,
      roughness: 0.22,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: this.calmEye.clone(),
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.3,
    });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.wingMat = new THREE.MeshStandardMaterial({
      color: this.calmWing.clone(),
      emissive: 0x67e8f9,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
      roughness: 0.15,
      side: THREE.DoubleSide,
    });

    // 1. Sleek Thorax
    const thorax = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), this.thoraxMat));
    thorax.scale.set(1.25, 0.95, 0.92);
    thorax.position.set(0.08, 0, 0);
    this.bodyPivot.add(thorax);

    // 2. Head & Large Compound Eyes
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), this.thoraxMat));
    head.position.set(0.22, 0.015, 0);
    this.bodyPivot.add(head);

    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), this.eyeMat);
      eye.scale.set(1.05, 1.05, 0.85);
      eye.position.set(0.245, 0.03, side * 0.058);
      this.bodyPivot.add(eye);

      const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), catchMat);
      catchLight.position.set(0.28, 0.055, side * 0.075);
      this.bodyPivot.add(catchLight);
    }

    // 3. 6-Segment Banded Abdomen
    this.tailGroup.position.set(-0.04, 0, 0);
    this.bodyPivot.add(this.tailGroup);
    for (let i = 0; i < 6; i++) {
      const r = 0.052 - i * 0.0055;
      const seg = shadow(
        new THREE.Mesh(
          new THREE.CapsuleGeometry(r, 0.068, 6, 10),
          i % 2 === 0 ? this.abdomenMat : this.bandMat
        )
      );
      seg.rotation.z = Math.PI / 2;
      seg.position.set(-0.06 - i * 0.095, -0.008 * i, 0);
      this.tailGroup.add(seg);
    }

    // Tail claspers
    for (const side of [-1, 1] as const) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.065, 6), this.bandMat);
      tip.rotation.z = Math.PI / 2;
      tip.rotation.y = side * 0.25;
      tip.position.set(-0.62, -0.045, side * 0.02);
      this.tailGroup.add(tip);
    }

    // 4. 4 Iridescent Translucent Wings (2 fore, 2 hind)
    const wingSpecs = [
      { x: 0.11, y: 0.085, z: 0.07, len: 0.36, wid: 0.085, isFront: true, side: 1 },
      { x: 0.11, y: 0.085, z: -0.07, len: 0.36, wid: 0.085, isFront: true, side: -1 },
      { x: 0.03, y: 0.075, z: 0.065, len: 0.32, wid: 0.095, isFront: false, side: 1 },
      { x: 0.03, y: 0.075, z: -0.065, len: 0.32, wid: 0.095, isFront: false, side: -1 },
    ];
    for (const ws of wingSpecs) {
      const wg = new THREE.Group();
      wg.position.set(ws.x, ws.y, ws.z);
      wg.rotation.y = ws.side * (ws.isFront ? 0.16 : -0.14);
      this.bodyPivot.add(wg);

      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), this.wingMat);
      blade.scale.set(ws.wid, 0.015, ws.len);
      blade.position.set(0, 0, ws.side * (ws.len * 0.52));
      wg.add(blade);

      this.wings.push({ group: wg, side: ws.side, isFront: ws.isFront });
    }

    // 5. Attack-Mode Blazing Flame Cone & Spinning Ember Ring
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    });
    this.streakMesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 12, 1, true), streakMat);
    this.streakMesh.rotation.z = Math.PI / 2;
    this.streakMesh.position.set(0.06, 0, 0);
    this.bodyPivot.add(this.streakMesh);

    this.flameRing = new THREE.Group();
    this.flameRing.position.set(0.14, 0, 0);
    this.flameRing.rotation.z = Math.PI / 2;
    this.bodyPivot.add(this.flameRing);

    this.flameMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const ringTorus = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 24), this.flameMat);
    ringTorus.rotation.x = Math.PI / 2;
    this.flameRing.add(ringTorus);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), this.flameMat);
      spike.position.set(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24);
      spike.rotation.z = -Math.PI / 2;
      spike.rotation.y = -a;
      this.flameRing.add(spike);
    }
    this.flameRing.visible = false;
  }

  syncFromGame(state: { dir?: number; vx: number; vy?: number; dashing?: boolean }, dt: number) {
    this.time += dt;
    this.smoothVx = lerp(this.smoothVx, state.vx || 0, clamp01(dt * 14));
    this.smoothVy = lerp(this.smoothVy, state.vy || 0, clamp01(dt * 14));
    const speed = Math.hypot(this.smoothVx, this.smoothVy);

    if (Math.abs(this.smoothVx) > 10) {
      this.facingDir = this.smoothVx >= 0 ? 1 : -1;
    } else if (state.dir) {
      this.facingDir = state.dir >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir > 0 ? -0.18 : Math.PI + 0.18;
    this.currentYaw = lerp(this.currentYaw, targetYaw, clamp01(dt * 16));
    this.root.rotation.y = this.currentYaw;

    // Pitch body into dive/climb trajectory
    const pitch = clamp01(Math.abs(this.smoothVy) / 360) * Math.sign(-this.smoothVy) * 0.55;
    this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, pitch, clamp01(dt * 14));
    this.bodyPivot.position.y = Math.sin(this.time * 7) * 0.018;

    // Rapid dragonfly wing-blur flutter + fierce Crimson Attack transformation
    const dashing = Boolean(state.dashing) || speed > 320;
    this.dashBlend = lerp(this.dashBlend, dashing ? 1 : 0, clamp01(dt * 14));

    this.wingPhase += dt * (dashing ? 74 : 44);
    for (const w of this.wings) {
      const phase = this.wingPhase + (w.isFront ? 0 : 1.1);
      w.group.rotation.x = w.side * (0.18 + Math.sin(phase) * 0.42);
    }

    this.tailGroup.rotation.z = Math.sin(this.time * 5.2) * 0.06;

    // Color morph: calm sky-cyan <-> fierce blazing crimson/orange
    this.thoraxMat.color.copy(this.calmThorax).lerp(this.furyThorax, this.dashBlend);
    this.thoraxMat.emissive.setHex(0xdc2626);
    this.thoraxMat.emissiveIntensity = this.dashBlend * 0.9;

    this.abdomenMat.color.copy(this.calmAbdomen).lerp(this.furyAbdomen, this.dashBlend);
    this.bandMat.color.copy(this.calmBand).lerp(this.furyBand, this.dashBlend);
    this.bandMat.emissive.copy(this.bandMat.color);
    this.bandMat.emissiveIntensity = lerp(0.75 + Math.sin(this.time * 6) * 0.2, 2.1, this.dashBlend);

    this.eyeMat.color.copy(this.calmEye).lerp(this.furyEye, this.dashBlend);
    this.eyeMat.emissive.copy(this.eyeMat.color);
    this.eyeMat.emissiveIntensity = lerp(0.45, 1.8, this.dashBlend);

    this.wingMat.color.copy(this.calmWing).lerp(this.furyWing, this.dashBlend);
    this.wingMat.emissive.copy(this.wingMat.color);
    this.wingMat.emissiveIntensity = lerp(0.35, 1.35, this.dashBlend);

    const sm = this.streakMesh.material as THREE.MeshBasicMaterial;
    sm.opacity = this.dashBlend * 0.42;

    this.flameRing.visible = this.dashBlend > 0.05;
    if (this.flameRing.visible) {
      this.flameRing.rotation.y = this.time * 16;
      const pulse = 0.92 + Math.sin(this.time * 24) * 0.14;
      this.flameRing.scale.setScalar(this.dashBlend * pulse);
      this.flameMat.opacity = this.dashBlend * 0.82;
    }
  }
}
