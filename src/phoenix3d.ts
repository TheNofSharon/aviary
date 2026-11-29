import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Asher the Phoenix (Solar Angel):
 * Regal mini-phoenix with sculpted avian neck, layered sweeping angel-flame wings,
 * flowing 3-ribbon phoenix tail, spinning celestial double-halo, and orbiting sun-sparks.
 */
export class PhoenixChick3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly tailPlumes: THREE.Group[] = [];
  private readonly haloGroup = new THREE.Group();
  private readonly haloInner: THREE.Mesh;
  private readonly haloMat: THREE.MeshStandardMaterial;
  private readonly crestMat: THREE.MeshStandardMaterial;
  private readonly embers: { mesh: THREE.Mesh; phase: number; speed: number; radius: number }[] = [];

  private time = Math.random() * 10;
  private flapPhase = 0;
  private smoothVx = 0;
  private smoothVy = 0;
  private facingDir = 1;
  private currentYaw = -0.22;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.38;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const goldBodyMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
      roughness: 0.42,
    });
    const creamBellyMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.22,
      roughness: 0.5,
    });
    this.crestMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.72,
      roughness: 0.32,
    });
    const crimsonTipMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.52,
      roughness: 0.38,
    });
    this.haloMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.45,
      roughness: 0.16,
    });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.2 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
      roughness: 0.1,
    });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 1. Sculpted Avian Torso, Golden Breast & Arched Neck
    const torso = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.22, 10, 14), goldBodyMat));
    torso.rotation.z = Math.PI / 2 - 0.18;
    torso.scale.set(1.0, 1.0, 0.88);
    torso.position.set(-0.02, 0.02, 0);
    this.bodyPivot.add(torso);

    const breast = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), creamBellyMat));
    breast.scale.set(1.05, 0.96, 0.86);
    breast.position.set(0.08, 0.01, 0);
    this.bodyPivot.add(breast);

    const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.16, 10), goldBodyMat));
    neck.position.set(0.13, 0.13, 0);
    neck.rotation.z = -0.35;
    this.bodyPivot.add(neck);

    // 2. Regal Head, Swept Multi-Plume Crown & Double Celestial Halo
    this.headGroup.position.set(0.18, 0.22, 0);
    this.bodyPivot.add(this.headGroup);

    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), goldBodyMat));
    head.scale.set(1.08, 0.96, 0.92);
    this.headGroup.add(head);

    // Swept-back 4-plume phoenix crown
    for (let i = 0; i < 4; i++) {
      const plume = shadow(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.036 - i * 0.005, 0.22 - i * 0.02, 8),
          i % 2 === 0 ? this.crestMat : crimsonTipMat
        )
      );
      plume.position.set(-0.04 - i * 0.042, 0.13 - i * 0.018, 0);
      plume.rotation.z = 0.65 + i * 0.24;
      this.headGroup.add(plume);
    }

    // Golden cheek tufts
    for (const side of [-1, 1] as const) {
      const tuft = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 6), this.haloMat));
      tuft.rotation.z = 1.15;
      tuft.rotation.y = side * 0.35;
      tuft.position.set(-0.04, -0.01, side * 0.085);
      this.headGroup.add(tuft);
    }

    const beak = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.105, 8), beakMat));
    beak.rotation.z = -Math.PI / 2 - 0.1;
    beak.position.set(0.145, -0.01, 0);
    this.headGroup.add(beak);

    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), eyeMat);
      eye.position.set(0.085, 0.025, side * 0.075);
      this.headGroup.add(eye);

      const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), catchMat);
      catchLight.position.set(0.102, 0.036, side * 0.084);
      this.headGroup.add(catchLight);
    }

    // Double Celestial Solar Halo
    this.haloGroup.position.set(-0.02, 0.26, 0);
    this.headGroup.add(this.haloGroup);
    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 10, 28), this.haloMat);
    haloOuter.rotation.x = Math.PI / 2;
    this.haloGroup.add(haloOuter);

    this.haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.011, 8, 6), this.crestMat);
    this.haloInner.rotation.x = Math.PI / 2;
    this.haloGroup.add(this.haloInner);

    // 3. Large Layered Angel-Flame Wings (Coverts + 4 Primary Feathers per wing)
    for (const side of [-1, 1] as const) {
      const wGroup = side === 1 ? this.wingL : this.wingR;
      wGroup.position.set(0.03, 0.08, side * 0.10);
      this.bodyPivot.add(wGroup);

      const covert = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), goldBodyMat));
      covert.scale.set(1.35, 0.28, 1.85);
      covert.position.set(-0.03, 0.01, side * 0.15);
      wGroup.add(covert);

      for (let f = 0; f < 4; f++) {
        const feather = shadow(
          new THREE.Mesh(
            new THREE.ConeGeometry(0.044 - f * 0.005, 0.34 - f * 0.035, 8),
            f < 2 ? this.crestMat : crimsonTipMat
          )
        );
        feather.rotation.x = side * (Math.PI / 2);
        feather.rotation.z = 0.22 + f * 0.16;
        feather.scale.set(0.85, 1.0, 0.35);
        feather.position.set(-0.06 - f * 0.048, 0.01, side * (0.28 + (3 - f) * 0.045));
        wGroup.add(feather);
      }
    }

    // 4. Flowing 3-Ribbon Phoenix Tail
    this.tailGroup.position.set(-0.18, 0.0, 0);
    this.bodyPivot.add(this.tailGroup);
    const tailSpecs = [
      { z: 0, yaw: 0, len: 0.44, mat: this.haloMat },
      { z: 0.055, yaw: 0.22, len: 0.36, mat: crimsonTipMat },
      { z: -0.055, yaw: -0.22, len: 0.36, mat: crimsonTipMat },
    ];
    for (const ts of tailSpecs) {
      const tg = new THREE.Group();
      tg.rotation.y = ts.yaw;
      tg.position.set(0, 0, ts.z);
      this.tailGroup.add(tg);

      const ribbon = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.042, ts.len, 8), ts.mat));
      ribbon.scale.set(1.0, 1.0, 0.45);
      ribbon.rotation.z = Math.PI / 2 + 0.15;
      ribbon.position.set(-ts.len * 0.5, 0, 0);
      tg.add(ribbon);

      this.tailPlumes.push(tg);
    }

    // 5. Tucked Golden Talons
    for (const side of [-1, 1] as const) {
      const foot = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), beakMat));
      foot.scale.set(1.3, 0.65, 0.9);
      foot.position.set(0.01, -0.11, side * 0.055);
      this.bodyPivot.add(foot);
    }

    // 6. Orbiting Sun-Spark Motes
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), emberMat);
      this.root.add(m);
      this.embers.push({
        mesh: m,
        phase: (i * Math.PI * 2) / 5,
        speed: 1.8 + (i % 2) * 0.5,
        radius: 0.38 + (i % 2) * 0.07,
      });
    }
  }

  syncFromGame(state: { dir?: number; vx: number; vy?: number; casting?: boolean }, dt: number) {
    this.time += dt;
    this.smoothVx = lerp(this.smoothVx, state.vx || 0, clamp01(dt * 8));
    this.smoothVy = lerp(this.smoothVy, state.vy || 0, clamp01(dt * 8));
    const speed = Math.hypot(this.smoothVx, this.smoothVy);

    if (Math.abs(this.smoothVx) > 8) {
      this.facingDir = this.smoothVx >= 0 ? 1 : -1;
    } else if (state.dir) {
      this.facingDir = state.dir >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir > 0 ? -0.22 : Math.PI + 0.22;
    this.currentYaw = lerp(this.currentYaw, targetYaw, clamp01(dt * 8));
    this.root.rotation.y = this.currentYaw;

    const casting = Boolean(state.casting);
    const flapSpeed = casting ? 16 : 7.5 + clamp01(speed / 120) * 4.5;
    this.flapPhase += dt * flapSpeed;

    // Sweeping figure-8 phoenix wingstroke
    const flap = Math.sin(this.flapPhase) * (casting ? 0.78 : 0.56);
    const sweep = Math.cos(this.flapPhase) * 0.16;
    this.wingL.rotation.x = flap;
    this.wingR.rotation.x = -flap;
    this.wingL.rotation.y = sweep;
    this.wingR.rotation.y = -sweep;

    // Graceful soaring pitch & turn banking
    this.bodyPivot.position.y = Math.sin(this.time * 2.8) * 0.045;
    this.bodyPivot.rotation.z = clamp01(Math.abs(this.smoothVy) / 180) * Math.sign(-this.smoothVy) * 0.32;
    this.bodyPivot.rotation.x = clamp01(Math.abs(this.smoothVx) / 160) * Math.sign(this.smoothVx) * 0.12 * this.facingDir;

    // Flowing tail ribbon undulation
    for (let i = 0; i < this.tailPlumes.length; i++) {
      this.tailPlumes[i].rotation.z = Math.sin(this.time * 4.2 - i * 0.65) * 0.16;
      this.tailPlumes[i].rotation.y = (i === 0 ? 0 : i === 1 ? 0.22 : -0.22) + Math.cos(this.time * 3.1 + i) * 0.08;
    }

    // Spinning double halo
    this.haloGroup.position.y = 0.25 + Math.sin(this.time * 3.4) * 0.025;
    this.haloInner.rotation.z = this.time * (casting ? 4.5 : 1.6);
    const haloScale = casting ? 1.32 + Math.sin(this.time * 16) * 0.12 : 1.0;
    this.haloGroup.scale.setScalar(haloScale);
    this.haloMat.emissiveIntensity = casting ? 2.4 : 1.35 + Math.sin(this.time * 3.6) * 0.25;
    this.crestMat.emissiveIntensity = casting ? 1.25 : 0.72;

    for (const e of this.embers) {
      const a = this.time * e.speed + e.phase;
      e.mesh.position.set(
        Math.cos(a) * e.radius,
        0.08 + Math.sin(this.time * 3.2 + e.phase) * 0.14,
        Math.sin(a) * e.radius
      );
      e.mesh.rotation.y = this.time * 2.5;
      e.mesh.scale.setScalar(casting ? 1.5 : 0.9 + Math.sin(this.time * 5 + e.phase) * 0.25);
    }
  }
}
