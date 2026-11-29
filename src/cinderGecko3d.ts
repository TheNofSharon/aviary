import * as THREE from 'three';

function makeGeckoMaterials() {
  return {
    scaleDark: new THREE.MeshStandardMaterial({
      color: 0x332730,
      roughness: 0.58,
      metalness: 0.08,
    }),
    bellyWarm: new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.35,
      roughness: 0.65,
      metalness: 0.04,
    }),
    emberGlow: new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf97316,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.05,
    }),
    crestFlame: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.75,
      roughness: 0.42,
      metalness: 0.05,
    }),
    toePad: new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      roughness: 0.62,
      metalness: 0.02,
    }),
    eyeAmber: new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.12,
    }),
    pupilDark: new THREE.MeshStandardMaterial({
      color: 0x111015,
      roughness: 0.12,
      metalness: 0.2,
    }),
    eyeCatch: new THREE.MeshBasicMaterial({
      color: 0xffffff,
    }),
    tonguePink: new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.05,
    }),
  };
}

export class CinderGecko3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly throatMesh: THREE.Mesh;
  private readonly jawGroup = new THREE.Group();
  private readonly tongueGroup = new THREE.Group();
  private readonly tongueShaft: THREE.Mesh;
  private readonly tongueTip: THREE.Mesh;

  private readonly legFL = new THREE.Group();
  private readonly legFR = new THREE.Group();
  private readonly legBL = new THREE.Group();
  private readonly legBR = new THREE.Group();
  private readonly tailSegments: THREE.Group[] = [];

  private animTime = Math.random() * 10;
  private walkPhase = 0;
  private faceDir = 1;
  private pitchSmooth = 0;
  private trunkBlend = 0;

  constructor(opts: { scale?: number } = {}) {
    const m = makeGeckoMaterials();
    const scale = opts.scale ?? 1;

    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    this.bodyGroup.position.set(0, 0.16, 0);
    this.root.add(this.bodyGroup);

    // --- Sleek gecko torso ---
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.38, 8, 14), m.scaleDark);
    torso.rotation.z = Math.PI / 2;
    torso.scale.set(0.86, 1, 1.12);
    this.bodyGroup.add(torso);

    // Glowing ember belly
    const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 6, 12), m.bellyWarm);
    belly.rotation.z = Math.PI / 2;
    belly.position.set(0, -0.045, 0);
    belly.scale.set(0.75, 1, 0.96);
    this.bodyGroup.add(belly);

    // Dorsal ember crest & spots
    for (let i = 0; i < 4; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 6), m.crestFlame);
      crest.position.set(0.14 - i * 0.10, 0.135, 0);
      crest.rotation.z = -0.35;
      this.bodyGroup.add(crest);
    }
    for (const side of [1, -1] as const) {
      for (let i = 0; i < 3; i++) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), m.emberGlow);
        spot.position.set(0.11 - i * 0.12, 0.065, 0.13 * side);
        spot.scale.set(1.2, 0.8, 0.45);
        this.bodyGroup.add(spot);
      }
    }

    // --- Cute broad gecko head ---
    this.headGroup.position.set(0.30, 0.05, 0);
    this.bodyGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 14), m.scaleDark);
    skull.scale.set(1.15, 0.78, 1.12);
    this.headGroup.add(skull);

    // Snout
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), m.scaleDark);
    snout.position.set(0.14, -0.01, 0);
    snout.scale.set(1.18, 0.68, 0.95);
    this.headGroup.add(snout);

    // Lower jaw & pulsing throat pouch
    this.jawGroup.position.set(0.08, -0.055, 0);
    this.headGroup.add(this.jawGroup);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), m.bellyWarm);
    jaw.position.set(0.08, 0, 0);
    jaw.scale.set(1.2, 0.45, 0.85);
    this.jawGroup.add(jaw);

    this.throatMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), m.bellyWarm);
    this.throatMesh.position.set(-0.02, -0.065, 0);
    this.throatMesh.scale.set(1.05, 0.68, 0.95);
    this.headGroup.add(this.throatMesh);

    // Big golden-amber gecko eyes + slit pupils + catchlights
    for (const side of [1, -1] as const) {
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), m.crestFlame);
      brow.position.set(0.055, 0.072, 0.105 * side);
      brow.scale.set(1.1, 0.55, 0.75);
      this.headGroup.add(brow);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), m.eyeAmber);
      eye.position.set(0.072, 0.045, 0.118 * side);
      this.headGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), m.pupilDark);
      pupil.position.set(0.088, 0.045, 0.162 * side);
      pupil.scale.set(0.42, 1.05, 0.42);
      this.headGroup.add(pupil);

      const catchDot = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), m.eyeCatch);
      catchDot.position.set(0.105, 0.062, 0.174 * side);
      this.headGroup.add(catchDot);
    }

    // --- 3D Sticky Tongue ---
    this.tongueGroup.position.set(0.21, -0.02, 0);
    this.tongueGroup.visible = false;
    this.headGroup.add(this.tongueGroup);

    this.tongueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.0, 8), m.tonguePink);
    this.tongueShaft.rotation.z = -Math.PI / 2;
    this.tongueShaft.position.set(0.5, 0, 0);
    this.tongueGroup.add(this.tongueShaft);

    this.tongueTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), m.tonguePink);
    this.tongueTip.position.set(1.0, 0, 0);
    this.tongueGroup.add(this.tongueTip);

    // --- Splayed gecko legs with sticky toe pads ---
    const buildLeg = (legGroup: THREE.Group, x: number, side: 1 | -1) => {
      legGroup.position.set(x, -0.05, 0.13 * side);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.09, 6, 8), m.scaleDark);
      upper.rotation.x = 0.65 * side;
      upper.position.set(0, -0.03, 0.05 * side);
      legGroup.add(upper);

      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.08, 6, 8), m.scaleDark);
      lower.position.set(0.02, -0.075, 0.08 * side);
      legGroup.add(lower);

      // 3 cute rounded toe pads
      for (const toeAngle of [-0.45, 0, 0.45]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), m.toePad);
        toe.position.set(
          0.035 + Math.cos(toeAngle) * 0.03,
          -0.11,
          0.08 * side + Math.sin(toeAngle) * 0.03 * side
        );
        toe.scale.set(1.25, 0.55, 1.0);
        legGroup.add(toe);
      }

      this.bodyGroup.add(legGroup);
    };
    buildLeg(this.legFL, 0.16, 1);
    buildLeg(this.legFR, 0.16, -1);
    buildLeg(this.legBL, -0.17, 1);
    buildLeg(this.legBR, -0.17, -1);

    // --- Plump segmented tail with glowing ember rings ---
    let parent: THREE.Group = this.bodyGroup;
    const radii = [0.085, 0.092, 0.075, 0.052];
    const lengths = [0.16, 0.17, 0.16, 0.14];
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      if (i === 0) seg.position.set(-0.24, -0.01, 0);
      else seg.position.set(-lengths[i - 1] * 0.85, 0, 0);

      const mat = i === 3 ? m.emberGlow : i === 1 ? m.crestFlame : m.scaleDark;
      const piece = new THREE.Mesh(
        new THREE.CapsuleGeometry(radii[i], lengths[i] * 0.65, 6, 10),
        mat
      );
      piece.rotation.z = Math.PI / 2;
      piece.position.set(-lengths[i] * 0.45, 0, 0);
      seg.add(piece);

      parent.add(seg);
      this.tailSegments.push(seg);
      parent = seg;
    }

    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      crawling?: boolean;
      striking?: boolean;
      tongueLength?: number;
      tongueTargetWorld?: THREE.Vector3;
      tongueProgress?: number;
      chewing?: boolean;
      onTrunk?: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.animTime += dt;

    const targetTrunk = state.onTrunk ? 1 : 0;
    this.trunkBlend += (targetTrunk - this.trunkBlend) * Math.min(1, dt * 10);

    const speed = Math.hypot(state.vx, state.vy);
    const moveAmt = !state.striking && !state.chewing
      ? (state.crawling ? 1.0 : THREE.MathUtils.clamp((speed - 4) / 55, 0, 1))
      : 0;
    if (moveAmt > 0.05) {
      this.walkPhase += dt * (9.5 + moveAmt * 8.5);
    }

    if (state.dir !== 0) {
      this.faceDir = state.dir > 0 ? 1 : -1;
    }
    const targetRotY = this.faceDir > 0 ? 0 : Math.PI;
    let diff = targetRotY - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 14);

    // Vertical cling along trunk if onTrunk
    let targetPitch = 0;
    if (state.onTrunk) {
      targetPitch = state.vy > 10 ? -Math.PI * 0.46 : Math.PI * 0.46;
    }
    this.pitchSmooth += (targetPitch - this.pitchSmooth) * Math.min(1, dt * 12);
    this.bodyGroup.rotation.z = this.pitchSmooth;

    // Reptilian S-curve crawl gait (pronounced leg stride + foot lift + spine snake)
    const sA = Math.sin(this.walkPhase) * moveAmt;
    const sB = Math.sin(this.walkPhase + Math.PI) * moveAmt;
    const liftA = Math.max(0, Math.cos(this.walkPhase)) * moveAmt;
    const liftB = Math.max(0, Math.cos(this.walkPhase + Math.PI)) * moveAmt;

    this.legFL.rotation.set(0, sA * 0.85, liftA * 0.45);
    this.legBR.rotation.set(0, -sA * 0.85, liftA * 0.45);
    this.legFR.rotation.set(0, sB * 0.85, liftB * 0.45);
    this.legBL.rotation.set(0, -sB * 0.85, liftB * 0.45);
    this.bodyGroup.rotation.y = sA * 0.24;
    this.bodyGroup.position.y = 0.16 + Math.abs(sA) * 0.03;

    // Throat pouch breathing / chewing
    const chewWave = state.chewing ? Math.sin(this.animTime * 18) : 0;
    const breath = Math.sin(this.animTime * 4.2) * 0.14;
    this.throatMesh.scale.set(
      1.05,
      0.68 + breath + Math.abs(chewWave) * 0.28,
      0.95 + breath * 0.6
    );
    this.jawGroup.rotation.z = state.striking
      ? -0.45
      : state.chewing
      ? -0.15 - Math.abs(chewWave) * 0.22
      : 0;

    // Head curiosity & counter-sway during crawl, OR 3D aim toward tongueTargetWorld
    let targetHeadYaw = state.striking
      ? 0
      : -sA * 0.18 + Math.sin(this.animTime * 1.5) * 0.10;
    let targetHeadPitch = state.striking
      ? 0.12
      : Math.sin(this.animTime * 2.2) * 0.05;

    if (state.tongueTargetWorld) {
      this.group.updateMatrixWorld(true);
      const localTarget = state.tongueTargetWorld.clone();
      this.bodyGroup.worldToLocal(localTarget);
      const aimDir = localTarget.sub(this.headGroup.position);
      if (aimDir.lengthSq() > 1e-5) {
        targetHeadYaw = THREE.MathUtils.clamp(Math.atan2(-aimDir.z, aimDir.x), -1.45, 1.45);
        const horiz = Math.hypot(aimDir.x, aimDir.z);
        targetHeadPitch = THREE.MathUtils.clamp(Math.atan2(aimDir.y, horiz), -1.35, 1.35);
      }
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        targetHeadYaw,
        Math.min(1, dt * 18)
      );
      this.headGroup.rotation.z = THREE.MathUtils.lerp(
        this.headGroup.rotation.z,
        targetHeadPitch,
        Math.min(1, dt * 18)
      );
    } else {
      this.headGroup.rotation.y = targetHeadYaw;
      this.headGroup.rotation.z = targetHeadPitch;
    }
    this.headGroup.updateMatrixWorld(true);

    for (let i = 0; i < this.tailSegments.length; i++) {
      const seg = this.tailSegments[i];
      const wave = Math.sin(this.animTime * 3.2 - i * 0.8) * (0.14 + moveAmt * 0.16);
      seg.rotation.y = wave;
      seg.rotation.z = (i === 0 ? 0.12 : 0.06) + Math.sin(this.animTime * 2.0 - i) * 0.04;
    }

    // 3D Sticky Tongue aimed directly at target in 3D space
    let tLen = 0;
    if (state.striking && state.tongueTargetWorld && (state.tongueProgress ?? 0) > 0.02) {
      const tipLocal = state.tongueTargetWorld.clone();
      this.headGroup.worldToLocal(tipLocal);
      const distInHead = tipLocal.distanceTo(this.tongueGroup.position);
      tLen = Math.max(0.1, distInHead * (state.tongueProgress ?? 1));
    } else if (state.striking) {
      tLen = Math.max(0.05, state.tongueLength ?? 0.9);
    }

    if (tLen > 0.02) {
      this.tongueGroup.visible = true;
      this.tongueShaft.scale.set(1, tLen, 1);
      this.tongueShaft.position.set(tLen * 0.5, 0, 0);
      this.tongueTip.position.set(tLen, 0, 0);
    } else {
      this.tongueGroup.visible = false;
    }
  }
}
