import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Builds a single seamless, vertex-colored hound torso (rump -> waist -> deep ribcage -> cream chest -> neck)
 * eliminating sphere z-fighting seams.
 */
function buildHoundTorsoGeometry() {
  const slices = [
    { x: 0.34, y: 0.38, ry: 0.125, rz: 0.115 }, // Neck base
    { x: 0.24, y: 0.30, ry: 0.175, rz: 0.155 }, // Deep chest
    { x: 0.10, y: 0.28, ry: 0.195, rz: 0.170 }, // Ribcage
    { x: -0.06, y: 0.29, ry: 0.180, rz: 0.160 }, // Mid-back / waist
    { x: -0.22, y: 0.29, ry: 0.175, rz: 0.155 }, // Muscular haunches
    { x: -0.34, y: 0.29, ry: 0.130, rz: 0.120 }, // Rump taper
    { x: -0.39, y: 0.29, ry: 0.035, rz: 0.035 }, // Rear cap
  ];

  const radialSegs = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cCoat = new THREE.Color(0xc26d27);
  const cSaddle = new THREE.Color(0x451a03);
  const cCream = new THREE.Color(0xfef3c7);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = sl.x;
      const py = sl.y + cosT * sl.ry;
      const pz = sinT * sl.rz;
      positions.push(px, py, pz);

      const col = cCoat.clone();
      // Cream chest & belly ruff
      const chestFactor = clamp01((sl.x - 0.06) / 0.28) * clamp01((-cosT + 0.35) / 1.1);
      if (chestFactor > 0.05) {
        col.lerp(cCream, chestFactor * 0.92);
      }
      // Dark shepherd saddle on upper back
      const saddleX = 1 - clamp01(Math.abs(sl.x + 0.04) / 0.24);
      const saddleTop = clamp01((cosT - 0.15) / 0.65);
      const saddleMask = saddleX * saddleTop;
      if (saddleMask > 0.05) {
        col.lerp(cSaddle, saddleMask * 0.92);
      }
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let s = 0; s < slices.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * (radialSegs + 1) + r;
      const b = (s + 1) * (radialSegs + 1) + r;
      const c = (s + 1) * (radialSegs + 1) + (r + 1);
      const d = s * (radialSegs + 1) + (r + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Front cap
  const frontApex = positions.length / 3;
  positions.push(0.36, 0.38, 0);
  colors.push(cCoat.r, cCoat.g, cCoat.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(frontApex, r, r + 1);
  }

  // Rear cap
  const backApex = positions.length / 3;
  positions.push(-0.40, 0.29, 0);
  colors.push(cCoat.r, cCoat.g, cCoat.b);
  const backOff = (slices.length - 1) * (radialSegs + 1);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backApex, backOff + r + 1, backOff + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bramble the Hound (3-3 Flock Protector):
 * Warm chestnut-and-cream shepherd hound with floppy ears, red collar & gold tag,
 * wagging tail, articulated trot legs, and sonic bark rings when stunning predators.
 */
export class Hound3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly earL = new THREE.Group();
  private readonly earR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly hacklesGroup = new THREE.Group();
  private readonly browL: THREE.Mesh;
  private readonly browR: THREE.Mesh;
  private readonly collarMat: THREE.MeshStandardMaterial;
  private readonly legs: { hip: THREE.Group; isFront: boolean; side: number }[] = [];
  private readonly barkRings: THREE.Mesh[] = [];

  private time = Math.random() * 10;
  private stridePhase = 0;
  private smoothVx = 0;
  private facingDir = 1;
  private currentYaw = -0.18;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.25;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const coatMat = new THREE.MeshStandardMaterial({ color: 0xc26d27, roughness: 0.78 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.76 });
    this.collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, emissive: 0x000000 });
    const collarMat = this.collarMat;
    const tagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.65 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.22 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.12 });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.50 });

    // 1. Seamless Vertex-Colored Torso (Warm Chestnut + Dark Saddle + Cream Chest Ruff)
    const torsoGeo = buildHoundTorsoGeometry();
    const torsoMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    const torso = shadow(new THREE.Mesh(torsoGeo, torsoMat));
    this.bodyPivot.add(torso);

    // Raised hackles along neck/back (tucked inside back at rest, pop up in alert/attack mode!)
    this.bodyPivot.add(this.hacklesGroup);
    this.hacklesGroup.position.set(0, 0.43, 0);
    for (let i = 0; i < 5; i++) {
      const sp = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13, 6), saddleMat));
      sp.position.set(0.18 - i * 0.095, 0.04, 0);
      sp.rotation.z = 0.35;
      this.hacklesGroup.add(sp);
    }
    this.hacklesGroup.scale.set(1, 0.01, 1);

    // Collar + Gold Tag seated snugly around sculpted neck
    const collar = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 10, 20), collarMat));
    collar.rotation.y = Math.PI / 2;
    collar.rotation.x = 0.55;
    collar.position.set(0.29, 0.38, 0);
    this.bodyPivot.add(collar);

    const tag = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 12), tagMat));
    tag.rotation.z = Math.PI / 2;
    tag.position.set(0.39, 0.28, 0);
    this.bodyPivot.add(tag);

    // 2. Head, Snout, Barking Jaw, Floppy Ears & Expressive Eyes
    this.headGroup.position.set(0.34, 0.48, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), coatMat));
    skull.scale.set(1.12, 0.96, 0.94);
    this.headGroup.add(skull);

    const muzzle = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), creamMat));
    muzzle.scale.set(1.35, 0.72, 0.78);
    muzzle.position.set(0.17, -0.03, 0);
    this.headGroup.add(muzzle);

    const nose = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), noseMat));
    nose.scale.set(1.1, 0.85, 1.0);
    nose.position.set(0.29, -0.005, 0);
    this.headGroup.add(nose);

    // Hinged lower jaw + tongue
    this.jawGroup.position.set(0.10, -0.075, 0);
    this.headGroup.add(this.jawGroup);
    const lowerJaw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), creamMat));
    lowerJaw.scale.set(1.45, 0.42, 0.68);
    lowerJaw.position.set(0.08, -0.01, 0);
    this.jawGroup.add(lowerJaw);

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), tongueMat);
    tongue.scale.set(1.35, 0.28, 0.65);
    tongue.position.set(0.11, 0.01, 0);
    this.jawGroup.add(tongue);

    // Eyes with catchlights
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 8), eyeMat);
      eye.position.set(0.135, 0.048, side * 0.102);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 6), catchMat);
      glint.position.set(0.155, 0.058, side * 0.116);
      this.headGroup.add(glint);
    }

    // Smooth sculpted brow ridges (angled down in alert/attack mode!)
    const browGeo = new THREE.CapsuleGeometry(0.014, 0.042, 6, 8);
    browGeo.rotateZ(Math.PI / 2);
    this.browL = new THREE.Mesh(browGeo, saddleMat);
    this.browL.position.set(0.132, 0.082, -0.092);
    this.browR = new THREE.Mesh(browGeo, saddleMat);
    this.browR.position.set(0.132, 0.082, 0.092);
    this.headGroup.add(this.browL, this.browR);

    // Floppy ears
    const makeEar = (side: number) => {
      const e = new THREE.Group();
      e.position.set(-0.02, 0.08, side * 0.13);
      const flap = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), saddleMat));
      flap.scale.set(0.85, 1.65, 0.36);
      flap.position.set(-0.02, -0.10, side * 0.02);
      flap.rotation.z = 0.18;
      e.add(flap);
      return e;
    };
    this.earL = makeEar(-1);
    this.earR = makeEar(1);
    this.headGroup.add(this.earL, this.earR);

    // 3. Curved Sculpted Wagging Tail
    this.tailGroup.position.set(-0.34, 0.31, 0);
    this.bodyPivot.add(this.tailGroup);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.10, 0.07, 0),
      new THREE.Vector3(-0.17, 0.19, 0),
      new THREE.Vector3(-0.20, 0.28, 0),
    ]);
    const tailSeg = shadow(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.034, 8, false), coatMat));
    const tailTip = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), creamMat));
    tailTip.position.set(-0.20, 0.28, 0);
    this.tailGroup.add(tailSeg, tailTip);

    // 4. Four Articulated Legs with Shoulder/Hip Sockets
    for (const isFront of [true, false]) {
      for (const side of [-1, 1]) {
        const hip = new THREE.Group();
        hip.position.set(isFront ? 0.21 : -0.22, 0.22, side * 0.105);

        const joint = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), coatMat));
        hip.add(joint);

        const leg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.16, 6, 10), coatMat));
        leg.position.y = -0.10;
        hip.add(leg);

        const paw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), creamMat));
        paw.scale.set(1.28, 0.62, 0.95);
        paw.position.set(0.025, -0.20, 0);
        hip.add(paw);

        this.bodyPivot.add(hip);
        this.legs.push({ hip, isFront, side });
      }
    }

    // 5. Sonic Bark Shockwave Rings
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.20, 0.024, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 })
      );
      ring.rotation.y = Math.PI / 2;
      ring.visible = false;
      this.headGroup.add(ring);
      this.barkRings.push(ring);
    }
  }

  syncFromGame(
    state: {
      dir?: number;
      vx: number;
      barking: boolean;
      alert: boolean;
      attacking?: boolean;
      wallPitch?: number;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    const wallP = state.wallPitch ?? 0;
    if (Math.abs(wallP) > 0.05 && state.dir !== undefined) {
      this.facingDir = state.dir >= 0 ? 1 : -1;
    } else if (Math.abs(state.vx) > 15) {
      this.facingDir = state.vx >= 0 ? 1 : -1;
    } else if (state.dir !== undefined) {
      this.facingDir = state.dir >= 0 ? 1 : -1;
    }
    const targetYaw = this.facingDir >= 0 ? -0.18 : -Math.PI + 0.18;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 10);
    this.root.rotation.y = this.currentYaw;

    this.smoothVx = lerp(this.smoothVx, Math.max(Math.abs(state.vx), Math.abs(wallP) > 0.05 ? 180 : 0), clamp01(dt * 12));
    const moving = this.smoothVx > 6;
    if (moving) {
      this.stridePhase += dt * (8.5 + Math.min(5, this.smoothVx * 0.045));
    }

    const atk = !!state.attacking;

    // Trot / pounce leg cycle
    for (const leg of this.legs) {
      const phase = this.stridePhase + (leg.isFront ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
      let targetRot = moving ? Math.sin(phase) * 0.58 : 0;
      if (atk && !moving) {
        targetRot = leg.isFront ? 0.42 : -0.36;
      } else if (state.barking && !moving) {
        targetRot = leg.isFront ? 0.25 : -0.22;
      } else if (state.alert && !moving) {
        // Braced ready stance
        targetRot = leg.isFront ? 0.14 : -0.14;
      }
      leg.hip.rotation.z = lerp(leg.hip.rotation.z, targetRot, clamp01(dt * 15));
    }

    // Body crouch when alert, leap forward when attacking, or pitch vertically when running up a tree trunk!
    const trotBob = moving ? Math.abs(Math.sin(this.stridePhase)) * 0.04 : 0;
    const targetBodyY = atk ? 0.10 : state.alert ? -0.055 + trotBob : trotBob;
    this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, targetBodyY, clamp01(dt * 14));
    const targetPitch = Math.abs(wallP) > 0.05 ? wallP : atk ? 0.24 : state.barking ? 0.14 : state.alert ? -0.08 : 0;
    this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, targetPitch, clamp01(dt * 14));

    // Obvious Alert/Attack visual cues: raised hackles, fierce brow slant, glowing red collar
    const targetHackleY = atk ? 1.35 : state.alert ? 1.0 : 0.01;
    this.hacklesGroup.scale.y = lerp(this.hacklesGroup.scale.y, targetHackleY, clamp01(dt * 12));
    this.hacklesGroup.visible = this.hacklesGroup.scale.y > 0.06;
    const browAngle = atk ? -0.45 : state.alert ? -0.32 : 0.08;
    this.browL.rotation.z = lerp(this.browL.rotation.z, browAngle, clamp01(dt * 12));
    this.browR.rotation.z = lerp(this.browR.rotation.z, browAngle, clamp01(dt * 12));
    this.collarMat.emissive.setHex(atk ? 0xef4444 : state.alert ? 0x991b1b : 0x000000);
    this.collarMat.emissiveIntensity = atk ? 1.4 : state.alert ? 0.65 : 0;

    // Head: locked low & intense when alert, snapping forward on attack, tilting up on bark
    this.headGroup.rotation.z = lerp(
      this.headGroup.rotation.z,
      atk
        ? -0.10
        : state.barking
          ? 0.24 + Math.sin(this.time * 28) * 0.08
          : state.alert
            ? -0.08
            : Math.sin(this.time * 2.5) * 0.04,
      clamp01(dt * 14)
    );
    const jawOpen = atk
      ? 0.55 + Math.abs(Math.sin(this.time * 32)) * 0.20
      : state.barking
        ? 0.42 + Math.abs(Math.sin(this.time * 26)) * 0.22
        : state.alert
          ? 0.14
          : 0.04;
    this.jawGroup.rotation.z = lerp(this.jawGroup.rotation.z, -jawOpen, clamp01(dt * 18));

    // Ears perked UP & forward when alert/attacking!
    const earPerkZ = atk || state.alert ? 0.58 : state.barking ? 0.35 : moving ? Math.sin(this.stridePhase * 2) * 0.12 : 0;
    this.earL.rotation.z = lerp(this.earL.rotation.z, earPerkZ, clamp01(dt * 14));
    this.earR.rotation.z = lerp(this.earR.rotation.z, earPerkZ, clamp01(dt * 14));

    // Tail: raised stiff & high when alert, fast wag when calm
    this.tailGroup.rotation.z = lerp(this.tailGroup.rotation.z, state.alert || atk ? 0.32 : 0, clamp01(dt * 10));
    const wagSpeed = atk ? 22 : state.alert ? 4 : 9;
    const wagAmp = state.alert ? 0.14 : 0.42;
    this.tailGroup.rotation.y = Math.sin(this.time * wagSpeed) * wagAmp;

    // Expanding sonic bark rings
    for (let i = 0; i < this.barkRings.length; i++) {
      const ring = this.barkRings[i];
      ring.visible = state.barking;
      if (state.barking) {
        const p = (this.time * 2.6 + i * 0.33) % 1;
        ring.position.set(0.35 + p * 1.15, -0.02, 0);
        ring.scale.setScalar(0.55 + p * 1.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
      }
    }
  }
}
