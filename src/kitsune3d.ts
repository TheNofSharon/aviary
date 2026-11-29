import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Echo the Kitsune (Spirit Fox Shapeshifter):
 * Snow-white mystical fox with tall pointed ears, glowing teal-and-violet markings,
 * a 5-tail spirit fan, orbiting foxfire wisps, and articulated trot legs.
 */
export class Kitsune3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly earL = new THREE.Group();
  private readonly earR = new THREE.Group();
  private readonly tailFan = new THREE.Group();
  private readonly tails: THREE.Group[] = [];
  private readonly legs: { hip: THREE.Group; isFront: boolean; side: number }[] = [];
  private readonly wisps: { mesh: THREE.Mesh; phase: number; radius: number; height: number }[] = [];
  private readonly gemMat: THREE.MeshStandardMaterial;
  private readonly tipMat: THREE.MeshStandardMaterial;

  private time = Math.random() * 10;
  private stridePhase = 0;
  private smoothVx = 0;
  private facingDir = 1;
  private currentYaw = -0.18;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.28;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.45 });
    this.tipMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    this.gemMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.1,
      roughness: 0.18,
    });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      emissive: 0x2dd4bf,
      emissiveIntensity: 0.55,
      roughness: 0.15,
    });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.52 });

    // 1. Sleek Fox Torso + Fluffy Chest Ruff + Spirit Collar
    const torso = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.40, 10, 14), furMat));
    torso.rotation.z = Math.PI / 2;
    torso.scale.set(0.95, 1.0, 0.86);
    torso.position.set(0, 0.27, 0);
    this.bodyPivot.add(torso);

    const chest = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), bellyMat));
    chest.scale.set(0.95, 1.12, 0.90);
    chest.position.set(0.21, 0.29, 0);
    this.bodyPivot.add(chest);

    const collar = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 8, 16), scarfMat));
    collar.rotation.y = Math.PI / 2;
    collar.rotation.x = 0.38;
    collar.position.set(0.23, 0.38, 0);
    this.bodyPivot.add(collar);

    const bell = shadow(new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), this.gemMat));
    bell.position.set(0.32, 0.29, 0);
    this.bodyPivot.add(bell);

    // 2. Fox Head, Slender Snout, Tall Pointed Ears & Forehead Spirit Gem
    this.headGroup.position.set(0.28, 0.48, 0);
    this.bodyPivot.add(this.headGroup);

    const cranium = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), furMat));
    cranium.scale.set(1.06, 0.96, 0.95);
    this.headGroup.add(cranium);

    const cheekL = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 8), bellyMat));
    cheekL.rotation.z = -1.25;
    cheekL.rotation.y = 0.45;
    cheekL.position.set(0.02, -0.04, 0.12);
    this.headGroup.add(cheekL);

    const cheekR = cheekL.clone();
    cheekR.rotation.y = -0.45;
    cheekR.position.z = -0.12;
    this.headGroup.add(cheekR);

    const snout = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 10), furMat));
    snout.rotation.z = -Math.PI / 2;
    snout.position.set(0.19, -0.03, 0);
    this.headGroup.add(snout);

    const nose = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), noseMat));
    nose.position.set(0.28, -0.02, 0);
    this.headGroup.add(nose);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), this.gemMat);
    gem.scale.set(0.75, 1.35, 0.75);
    gem.position.set(0.135, 0.07, 0);
    this.headGroup.add(gem);

    for (const side of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 10), eyeMat);
      eye.scale.set(1.0, 1.15, 0.75);
      eye.position.set(0.125, 0.03, side * 0.085);
      this.headGroup.add(eye);

      const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), catchMat);
      catchLight.position.set(0.148, 0.045, side * 0.095);
      this.headGroup.add(catchLight);

      const earGroup = side === 1 ? this.earL : this.earR;
      earGroup.position.set(-0.02, 0.12, side * 0.095);
      this.headGroup.add(earGroup);

      const earOuter = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 8), furMat));
      earOuter.position.set(0, 0.09, 0);
      earOuter.rotation.x = side * 0.16;
      earOuter.rotation.z = -0.12;
      earGroup.add(earOuter);

      const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 8), accentMat);
      earInner.position.set(0.016, 0.08, 0);
      earInner.rotation.x = side * 0.16;
      earInner.rotation.z = -0.12;
      earGroup.add(earInner);

      const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.07, 8), this.tipMat);
      earTip.position.set(-0.02, 0.185, side * 0.026);
      earTip.rotation.x = side * 0.16;
      earTip.rotation.z = -0.12;
      earGroup.add(earTip);
    }

    // 3. 5-Tail Spirit Fan with Glowing Teal Tips
    this.tailFan.position.set(-0.24, 0.30, 0);
    this.bodyPivot.add(this.tailFan);

    const tailAngles = [-0.56, -0.28, 0, 0.28, 0.56];
    for (let i = 0; i < tailAngles.length; i++) {
      const ang = tailAngles[i];
      const tGroup = new THREE.Group();
      tGroup.rotation.y = ang * 0.65;
      tGroup.rotation.z = 0.52 - Math.abs(ang) * 0.18;
      this.tailFan.add(tGroup);

      const base = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), furMat));
      base.scale.set(1.75, 0.72, 0.72);
      base.position.set(-0.14, 0.08, 0);
      base.rotation.z = -0.35;
      tGroup.add(base);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 10), this.tipMat);
      tip.position.set(-0.29, 0.15, 0);
      tip.rotation.z = Math.PI / 2 - 0.35;
      tGroup.add(tip);

      this.tails.push(tGroup);
    }

    // 4. 4 Articulated Fox Legs
    const legSpecs = [
      { x: 0.17, z: 0.095, isFront: true, side: 1 },
      { x: 0.17, z: -0.095, isFront: true, side: -1 },
      { x: -0.17, z: 0.095, isFront: false, side: 1 },
      { x: -0.17, z: -0.095, isFront: false, side: -1 },
    ];
    for (const spec of legSpecs) {
      const hip = new THREE.Group();
      hip.position.set(spec.x, 0.19, spec.z);
      this.bodyPivot.add(hip);

      const leg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.12, 6, 10), furMat));
      leg.position.set(0, -0.09, 0);
      hip.add(leg);

      const paw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), accentMat));
      paw.scale.set(1.25, 0.65, 1.0);
      paw.position.set(0.015, -0.17, 0);
      hip.add(paw);

      this.legs.push({ hip, isFront: spec.isFront, side: spec.side });
    }

    // 5. Orbiting Spirit Foxfire Wisps
    const wispMat = new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) {
      const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), wispMat);
      this.root.add(wisp);
      this.wisps.push({
        mesh: wisp,
        phase: (i * Math.PI * 2) / 3,
        radius: 0.36 + i * 0.04,
        height: 0.38 + i * 0.08,
      });
    }
  }

  syncFromGame(
    state: { dir?: number; vx: number; vy?: number; kitsuneState?: string; hopArc?: number },
    dt: number
  ) {
    this.time += dt;
    this.smoothVx = lerp(this.smoothVx, state.vx || 0, clamp01(dt * 10));
    const speed = Math.abs(this.smoothVx);
    const kState = state.kitsuneState ?? 'roam';
    const hopArc = clamp01(state.hopArc ?? 0);

    if (Math.abs(this.smoothVx) > 6) {
      this.facingDir = this.smoothVx >= 0 ? 1 : -1;
    } else if (state.dir) {
      this.facingDir = state.dir >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir > 0 ? -0.18 : Math.PI + 0.18;
    this.currentYaw = lerp(this.currentYaw, targetYaw, clamp01(dt * 12));
    this.root.rotation.y = this.currentYaw;

    const moveNorm = clamp01(speed / 95);
    this.stridePhase += dt * (3.5 + moveNorm * 10.5);

    if (hopArc > 0.05 || kState === 'pounce') {
      // Classic fox pounce / bounding arc: front paws reach forward, hind legs kick back
      const vyNorm = clamp01(Math.abs(state.vy ?? 0) / 260) * Math.sign(-(state.vy ?? 0));
      this.bodyPivot.position.y = 0.02;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, vyNorm * 0.48, clamp01(dt * 14));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.15, clamp01(dt * 12));
      this.headGroup.rotation.y = lerp(this.headGroup.rotation.y, 0, clamp01(dt * 10));
      for (const leg of this.legs) {
        const targetRot = leg.isFront ? 0.85 : -0.78;
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, targetRot, clamp01(dt * 16));
      }
      this.tailFan.rotation.y = Math.sin(this.time * 6) * 0.1;
      for (let i = 0; i < this.tails.length; i++) {
        this.tails[i].rotation.z = 0.24 - Math.abs(i - 2) * 0.05;
      }
    } else if (kState === 'sniff') {
      // Curious fox sniff: crouch low, nose dipping to the meadow, brisk tail wag
      this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, -0.03, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, -0.14, clamp01(dt * 10));
      this.headGroup.rotation.z = -0.34 + Math.sin(this.time * 14) * 0.05;
      this.headGroup.rotation.y = Math.sin(this.time * 3.5) * 0.18;
      for (const leg of this.legs) {
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, leg.isFront ? 0.18 : -0.12, clamp01(dt * 10));
      }
      this.tailFan.rotation.y = Math.sin(this.time * 9.5) * 0.28;
      for (let i = 0; i < this.tails.length; i++) {
        this.tails[i].rotation.z = 0.65 - Math.abs(i - 2) * 0.06 + Math.sin(this.time * 5 + i * 0.5) * 0.07;
      }
    } else if (kState === 'sit') {
      // Alert sit: torso angled up, head scanning birds/surroundings, calm swaying tails
      this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, -0.02, clamp01(dt * 8));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0.28, clamp01(dt * 8));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.18 + Math.sin(this.time * 2.2) * 0.05, clamp01(dt * 8));
      this.headGroup.rotation.y = Math.sin(this.time * 1.4) * 0.32;
      for (const leg of this.legs) {
        leg.hip.rotation.z = lerp(leg.hip.rotation.z, leg.isFront ? -0.25 : 0.65, clamp01(dt * 8));
      }
      this.tailFan.rotation.y = Math.sin(this.time * 2.1) * 0.18;
      for (let i = 0; i < this.tails.length; i++) {
        this.tails[i].rotation.z = 0.38 - Math.abs(i - 2) * 0.05 + Math.sin(this.time * 2.4 + i * 0.4) * 0.06;
      }
    } else {
      // Bouncy fox trot
      const bob = Math.abs(Math.sin(this.stridePhase)) * 0.055 * moveNorm + Math.sin(this.time * 2.4) * 0.012;
      this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, bob, clamp01(dt * 14));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, Math.sin(this.stridePhase) * 0.08 * moveNorm, clamp01(dt * 12));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, Math.sin(this.time * 2.0) * 0.04, clamp01(dt * 10));
      this.headGroup.rotation.y = lerp(this.headGroup.rotation.y, 0, clamp01(dt * 8));
      for (const leg of this.legs) {
        const phaseOffset = (leg.isFront ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
        leg.hip.rotation.z = Math.sin(this.stridePhase + phaseOffset) * 0.62 * moveNorm;
      }
      this.tailFan.rotation.y = Math.sin(this.time * 2.6) * 0.14;
      for (let i = 0; i < this.tails.length; i++) {
        const t = this.tails[i];
        t.rotation.z = 0.52 - Math.abs(i - 2) * 0.06 + Math.sin(this.time * 3.2 + i * 0.55) * 0.09;
      }
    }

    // Ear twitch (alertly swivels when sniffing/sitting)
    const earAmp = kState === 'sit' || kState === 'sniff' ? 0.11 : 0.06;
    this.earL.rotation.z = Math.sin(this.time * 3.4) * earAmp;
    this.earR.rotation.z = -Math.sin(this.time * 2.9 + 1.0) * earAmp;

    // Orbiting spirit wisps & gentle shimmer
    for (const w of this.wisps) {
      const a = this.time * 1.9 + w.phase;
      w.mesh.position.set(
        Math.cos(a) * w.radius - 0.06,
        w.height + Math.sin(this.time * 3.4 + w.phase) * 0.06,
        Math.sin(a) * w.radius
      );
      const s = 0.85 + Math.sin(this.time * 5 + w.phase) * 0.2;
      w.mesh.scale.setScalar(s);
    }

    this.gemMat.emissiveIntensity = 0.9 + Math.sin(this.time * 3.5) * 0.3;
    this.tipMat.emissiveIntensity = 0.55 + Math.sin(this.time * 2.8) * 0.2;
  }
}
