import * as THREE from 'three';

function makeSugarGliderMaterials() {
  return {
    furSilver: new THREE.MeshStandardMaterial({
      color: 0xc5cdd6,
      roughness: 0.72,
      metalness: 0.02,
    }),
    furCream: new THREE.MeshStandardMaterial({
      color: 0xfbf6ec,
      roughness: 0.76,
      metalness: 0.01,
    }),
    stripeDark: new THREE.MeshStandardMaterial({
      color: 0x333742,
      roughness: 0.68,
      metalness: 0.04,
    }),
    membrane: new THREE.MeshStandardMaterial({
      color: 0xb7c0cb,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    membraneRim: new THREE.MeshStandardMaterial({
      color: 0x454a56,
      roughness: 0.7,
      metalness: 0.03,
    }),
    earPink: new THREE.MeshStandardMaterial({
      color: 0xf4a8b8,
      roughness: 0.62,
      metalness: 0.02,
    }),
    blushPink: new THREE.MeshStandardMaterial({
      color: 0xf799ac,
      roughness: 0.58,
      metalness: 0.01,
      transparent: true,
      opacity: 0.68,
    }),
    nosePink: new THREE.MeshStandardMaterial({
      color: 0xf2879b,
      roughness: 0.42,
      metalness: 0.04,
    }),
    pawPink: new THREE.MeshStandardMaterial({
      color: 0xf5b8c5,
      roughness: 0.65,
      metalness: 0.02,
    }),
    eyeDark: new THREE.MeshStandardMaterial({
      color: 0x111217,
      roughness: 0.14,
      metalness: 0.18,
    }),
    eyeCatch: new THREE.MeshBasicMaterial({
      color: 0xffffff,
    }),
  };
}

function makePatagiumGeometry(sideSign: 1 | -1): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const s = sideSign;
  // Local space of bodyGroup: +X is forward, +Y is up, +Z is right/left
  // Bridge from shoulder/wrist (+X) to hip/ankle (-X), flaring outward along Z * s
  const positions = new Float32Array([
    // Inner shoulder (0)
    0.20, 0.02, 0.13 * s,
    // Outer front wrist (1)
    0.24, -0.02, 0.48 * s,
    // Outer mid wing (2)
    0.00, 0.01, 0.56 * s,
    // Inner mid flank (3)
    -0.02, 0.02, 0.14 * s,
    // Outer hind ankle (4)
    -0.25, -0.02, 0.44 * s,
    // Inner hip (5)
    -0.24, 0.01, 0.12 * s,
  ]);

  const indices =
    s > 0
      ? [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]
      : [0, 2, 1, 0, 3, 2, 3, 4, 2, 3, 5, 4];

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class SugarGlider3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly tailSegments: THREE.Group[] = [];
  private readonly earL = new THREE.Group();
  private readonly earR = new THREE.Group();

  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();

  private readonly patagiumL = new THREE.Group();
  private readonly patagiumR = new THREE.Group();

  private animTime = Math.random() * 10;
  private walkPhase = 0;
  private glideBlend = 0;
  private trunkBlend = 0;
  private faceDir = 1;
  private pitchSmooth = 0;

  constructor(opts: { scale?: number; props?: boolean } = {}) {
    const m = makeSugarGliderMaterials();
    const scale = opts.scale ?? 1;

    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    // Subtle lift so perched glider sits cleanly on branch/ground
    this.bodyGroup.position.set(0, 0.24, 0);
    this.root.add(this.bodyGroup);

    // --- Plump cute torso ---
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), m.furSilver);
    torso.scale.set(1.26, 0.88, 0.96);
    this.bodyGroup.add(torso);

    // Cream belly patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), m.furCream);
    belly.position.set(0.02, -0.06, 0);
    belly.scale.set(1.18, 0.72, 0.86);
    this.bodyGroup.add(belly);

    // Classic dark dorsal stripe along the back
    const dorsalStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.34, 6, 10), m.stripeDark);
    dorsalStripe.rotation.z = Math.PI / 2;
    dorsalStripe.position.set(0.0, 0.185, 0);
    dorsalStripe.scale.set(0.7, 1, 1.15);
    this.bodyGroup.add(dorsalStripe);

    // --- Head ---
    this.headGroup.position.set(0.29, 0.12, 0);
    this.bodyGroup.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 16), m.furSilver);
    cranium.scale.set(1.04, 0.96, 1.06);
    this.headGroup.add(cranium);

    // Fluffy cream cheeks & chin
    const lowerFace = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), m.furCream);
    lowerFace.position.set(0.05, -0.05, 0);
    lowerFace.scale.set(0.95, 0.75, 1.04);
    this.headGroup.add(lowerFace);

    // Short cute rounded muzzle
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), m.furCream);
    muzzle.position.set(0.17, -0.04, 0);
    muzzle.scale.set(1.05, 0.82, 0.95);
    this.headGroup.add(muzzle);

    // Tiny pink button nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), m.nosePink);
    nose.position.set(0.255, -0.015, 0);
    nose.scale.set(0.85, 0.78, 1.1);
    this.headGroup.add(nose);

    // Forehead stripe (classic sugar glider T-marking)
    const headStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.18, 6, 8), m.stripeDark);
    headStripe.rotation.z = Math.PI / 2 - 0.35;
    headStripe.position.set(0.05, 0.175, 0);
    this.headGroup.add(headStripe);

    // Big glossy dark button eyes + catchlights + dark eye-rings + rosy blush
    for (const side of [1, -1] as const) {
      // Soft dark eye-band
      const eyeMask = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), m.stripeDark);
      eyeMask.position.set(0.125, 0.035, 0.118 * side);
      eyeMask.scale.set(1.15, 0.95, 0.45);
      this.headGroup.add(eyeMask);

      // Big round eye
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), m.eyeDark);
      eye.position.set(0.145, 0.032, 0.132 * side);
      this.headGroup.add(eye);

      // Main catchlight
      const catchMain = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), m.eyeCatch);
      catchMain.position.set(0.182, 0.052, 0.155 * side);
      this.headGroup.add(catchMain);

      // Secondary sparkle catchlight
      const catchSub = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), m.eyeCatch);
      catchSub.position.set(0.172, 0.018, 0.168 * side);
      this.headGroup.add(catchSub);

      // Rosy blush cheek
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), m.blushPink);
      blush.position.set(0.115, -0.045, 0.155 * side);
      blush.scale.set(1.15, 0.72, 0.4);
      this.headGroup.add(blush);
    }

    // Large rounded pink-lined ears
    const buildEar = (earGroup: THREE.Group, side: 1 | -1) => {
      earGroup.position.set(-0.02, 0.14, 0.135 * side);
      earGroup.rotation.set(0.28 * side, -0.25 * side, -0.22);

      const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), m.stripeDark);
      outerEar.scale.set(0.35, 1.25, 0.95);
      outerEar.position.set(0, 0.075, 0);
      earGroup.add(outerEar);

      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), m.earPink);
      innerEar.scale.set(0.3, 1.08, 0.78);
      innerEar.position.set(0.015, 0.072, 0);
      earGroup.add(innerEar);

      this.headGroup.add(earGroup);
    };
    buildEar(this.earL, 1);
    buildEar(this.earR, -1);

    // --- Tiny limbs + pink paws ---
    const buildLimb = (limbGroup: THREE.Group, isFront: boolean, side: 1 | -1) => {
      limbGroup.position.set(isFront ? 0.18 : -0.19, -0.08, 0.13 * side);
      const limbGeo = new THREE.CapsuleGeometry(0.036, 0.11, 6, 8);
      const limbMesh = new THREE.Mesh(limbGeo, m.furSilver);
      limbMesh.position.set(0, -0.065, 0);
      limbGroup.add(limbMesh);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), m.pawPink);
      paw.position.set(0.015, -0.13, 0);
      paw.scale.set(1.2, 0.68, 1.05);
      limbGroup.add(paw);

      this.bodyGroup.add(limbGroup);
    };
    buildLimb(this.armL, true, 1);
    buildLimb(this.armR, true, -1);
    buildLimb(this.legL, false, 1);
    buildLimb(this.legR, false, -1);

    // --- Spreadable Patagium Gliding Membranes ---
    const buildPatagium = (patGroup: THREE.Group, side: 1 | -1) => {
      const mesh = new THREE.Mesh(makePatagiumGeometry(side), m.membrane);
      patGroup.add(mesh);

      // Subtle dark rim along the outer edge of the membrane
      const rim = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.44, 4, 8), m.membraneRim);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(0.0, -0.005, 0.48 * side);
      patGroup.add(rim);

      this.bodyGroup.add(patGroup);
    };
    buildPatagium(this.patagiumL, 1);
    buildPatagium(this.patagiumR, -1);

    // --- Long plush fluffy tail (4 articulated segments, dark tip) ---
    let parentGroup: THREE.Group = this.bodyGroup;
    const segRadii = [0.072, 0.078, 0.072, 0.064];
    const segLengths = [0.16, 0.17, 0.17, 0.16];
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      if (i === 0) {
        seg.position.set(-0.26, 0.02, 0);
      } else {
        seg.position.set(-segLengths[i - 1] * 0.85, 0, 0);
      }
      const mat = i >= 2 ? m.stripeDark : m.furSilver;
      const tuft = new THREE.Mesh(
        new THREE.CapsuleGeometry(segRadii[i], segLengths[i] * 0.65, 6, 10),
        mat
      );
      tuft.rotation.z = Math.PI / 2;
      tuft.position.set(-segLengths[i] * 0.45, 0, 0);
      seg.add(tuft);
      parentGroup.add(seg);
      this.tailSegments.push(seg);
      parentGroup = seg;
    }

    this.applyPose(0, 0);

    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  private applyPose(glide: number, t: number, moveAmt = 0) {
    // Smoothly spread patagium membranes and limbs when gliding
    const memScaleZ = 0.08 + 0.92 * glide;
    this.patagiumL.scale.set(1, 1, memScaleZ);
    this.patagiumR.scale.set(1, 1, memScaleZ);
    this.patagiumL.visible = glide > 0.03;
    this.patagiumR.visible = glide > 0.03;

    // Diagonal quadruped scamper/climb gait when moving on trunk or branch
    const walkAmp = moveAmt * (1 - glide);
    const sA = Math.sin(this.walkPhase) * walkAmp;
    const sB = Math.sin(this.walkPhase + Math.PI) * walkAmp;

    // Limbs tuck cozily when perched, hug trunk slightly when climbing, splay wide when gliding
    const hug = this.trunkBlend * (1 - glide) * 0.16;
    const armRoll = 0.06 + hug + glide * 1.22;
    const legRoll = 0.06 + hug + glide * 1.16;
    this.armL.rotation.set(-armRoll, sA * 0.15, 0.22 + glide * 0.2 + sA * 0.55);
    this.armR.rotation.set(armRoll, -sB * 0.15, 0.22 + glide * 0.2 + sB * 0.55);
    this.legL.rotation.set(-legRoll, sB * 0.15, -0.18 - glide * 0.24 + sB * 0.50);
    this.legR.rotation.set(legRoll, -sA * 0.15, -0.18 - glide * 0.24 + sA * 0.50);

    // Body bob & glide/climb sway
    const bob = Math.sin(t * (glide > 0.5 ? 5.5 : 2.6)) * (0.012 + glide * 0.014) + Math.abs(sA) * 0.018;
    this.bodyGroup.position.y = 0.24 + bob;
    this.bodyGroup.rotation.x = Math.sin(t * 3.8) * 0.06 * glide + sA * 0.07;

    // Head curiosity tilt (looks up/around while clinging on trunk) & ear twitch
    this.headGroup.rotation.z = 0.06 - this.trunkBlend * 0.22 - glide * 0.10 + Math.sin(t * 2.1) * 0.05;
    this.headGroup.rotation.y = Math.sin(t * 1.35) * 0.14 * (1 - glide * 0.7);
    const earTwitch = Math.max(0, Math.sin(t * 5.2)) ** 6 * 0.16;
    this.earL.rotation.z = -0.22 + earTwitch;
    this.earR.rotation.z = -0.22 - earTwitch * 0.5;

    // Fluffy tail curves up gently when perched, trails when climbing, streams back when gliding
    for (let i = 0; i < this.tailSegments.length; i++) {
      const seg = this.tailSegments[i];
      const perchPitch = i === 0 ? -0.38 : -0.28;
      const trunkPitch = i === 0 ? -0.14 : -0.10;
      const glidePitch = i === 0 ? 0.04 : 0.02;
      const basePitch = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(perchPitch, trunkPitch, this.trunkBlend),
        glidePitch,
        glide
      );
      const wave = Math.sin(t * (glide > 0.5 ? 7.0 : 2.4) - i * 0.75) * (0.06 + glide * 0.08 + walkAmp * 0.06);
      seg.rotation.z = basePitch + wave * 0.4;
      seg.rotation.y = wave;
    }
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      gliding: boolean;
      pitch?: number;
      onTrunk?: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.animTime += dt;

    const targetGlide = state.gliding ? 1 : 0;
    this.glideBlend += (targetGlide - this.glideBlend) * Math.min(1, dt * 10);

    const targetTrunk = state.onTrunk && !state.gliding ? 1 : 0;
    this.trunkBlend += (targetTrunk - this.trunkBlend) * Math.min(1, dt * 10);

    const speed = Math.hypot(state.vx, state.vy);
    const moveAmt = !state.gliding ? THREE.MathUtils.clamp((speed - 3) / 36, 0, 1) : 0;
    if (moveAmt > 0.05) {
      this.walkPhase += dt * (7.5 + moveAmt * 7.5);
    }

    if (state.dir !== 0) {
      this.faceDir = state.dir > 0 ? 1 : -1;
    }
    const targetRotY = this.faceDir > 0 ? 0 : Math.PI;
    // Smooth shortest-angle yaw turn
    let diff = targetRotY - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 14);

    // Pitch: along glide trajectory when gliding, vertical cling along trunk when onTrunk
    let targetPitch = 0;
    if (state.gliding) {
      targetPitch = -(state.pitch ?? 0) * this.faceDir;
    } else if (state.onTrunk) {
      // Belly (-Y) faces +X (toward trunk when facing trunk); +Math.PI/2 points head UP, -Math.PI/2 points head DOWN
      targetPitch = state.vy > 8 ? -Math.PI * 0.47 : Math.PI * 0.47;
    }
    this.pitchSmooth += (targetPitch - this.pitchSmooth) * Math.min(1, dt * 12);
    this.bodyGroup.rotation.z = this.pitchSmooth;

    this.applyPose(this.glideBlend, this.animTime, moveAmt);
  }
}
