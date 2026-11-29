import * as THREE from 'three';

export type CricketAction = 'walk' | 'hop' | 'play';

export interface CricketPalette {
  head: number;
  thorax: number;
  abdomen: number;
  belly: number;
  wing: number;
  wingEdge: number;
  leg: number;
  eye: number;
  antenna: number;
  glow: number;
}

export const CRICKET_PALETTE: CricketPalette = {
  head: 0x4d7c0f,      // Deep meadow green
  thorax: 0x65a30d,    // Vibrant leaf green
  abdomen: 0x84cc16,   // Bright lime-olive
  belly: 0xd9f99d,     // Soft chartreuse cream
  wing: 0xa16207,      // Warm amber-bronze ribbed tegmina
  wingEdge: 0xfacc15,  // Golden wing trim
  leg: 0x3f6212,       // Mossy forest green
  eye: 0x18181b,       // Glossy onyx compound eyes
  antenna: 0x365314,   // Dark olive antennae
  glow: 0xbef264,      // Soothing lime-gold aura
};

export interface Cricket3DOptions {
  scale?: number;
  palette?: Partial<CricketPalette>;
}

/**
 * Cricket3D:
 * 3D model of Chirpy the Cricket (Harmony Musician).
 * Features segmented thorax & abdomen, glossy compound eyes,
 * long articulated sweeping antennae, ribbed stridulating forewings,
 * 4 walking legs, and 2 iconic muscular hind jumping legs.
 */
export class Cricket3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftAntenna = new THREE.Group();
  private readonly rightAntenna = new THREE.Group();
  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();

  private readonly frontLeftLeg = new THREE.Group();
  private readonly frontRightLeg = new THREE.Group();
  private readonly midLeftLeg = new THREE.Group();
  private readonly midRightLeg = new THREE.Group();
  private readonly hindLeftFemur = new THREE.Group();
  private readonly hindLeftTibia = new THREE.Group();
  private readonly hindRightFemur = new THREE.Group();
  private readonly hindRightTibia = new THREE.Group();

  private readonly wingMat: THREE.MeshStandardMaterial;
  private animT = Math.random() * 10;
  private facing = 1;
  private action: CricketAction = 'walk';

  constructor(opts: Cricket3DOptions = {}) {
    const p: CricketPalette = { ...CRICKET_PALETTE, ...(opts.palette ?? {}) };
    const scale = opts.scale ?? 1.0;

    const headMat = new THREE.MeshStandardMaterial({ color: p.head, roughness: 0.42, metalness: 0.08 });
    const thoraxMat = new THREE.MeshStandardMaterial({ color: p.thorax, roughness: 0.38, metalness: 0.1 });
    const abdMat = new THREE.MeshStandardMaterial({ color: p.abdomen, roughness: 0.44, metalness: 0.08 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: p.belly, roughness: 0.65, metalness: 0.02 });
    const legMat = new THREE.MeshStandardMaterial({ color: p.leg, roughness: 0.48, metalness: 0.06 });
    const antMat = new THREE.MeshStandardMaterial({ color: p.antenna, roughness: 0.5, metalness: 0.05 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: p.eye, roughness: 0.12, metalness: 0.3 });
    const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.wingMat = new THREE.MeshStandardMaterial({
      color: p.wing,
      emissive: p.glow,
      emissiveIntensity: 0.05,
      roughness: 0.32,
      metalness: 0.18,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const wingTrimMat = new THREE.MeshStandardMaterial({
      color: p.wingEdge,
      roughness: 0.35,
      metalness: 0.25,
    });

    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    // 1. Pronotum / Thorax shield (+X is forward)
    const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.16, 8, 12), thoraxMat);
    thorax.rotation.z = Math.PI / 2;
    thorax.scale.set(0.95, 1.0, 1.05);
    thorax.position.set(0.10, 0.22, 0);
    thorax.castShadow = true;
    this.bodyGroup.add(thorax);

    const thoraxCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), thoraxMat);
    thoraxCap.scale.set(1.1, 0.85, 0.95);
    thoraxCap.position.set(0.10, 0.25, 0);
    thoraxCap.castShadow = true;
    this.bodyGroup.add(thoraxCap);

    // 2. Tapered Segmented Abdomen (-X)
    const segSpecs = [
      { x: -0.10, rx: 0.17, ry: 0.14, rz: 0.15, y: 0.21 },
      { x: -0.26, rx: 0.16, ry: 0.13, rz: 0.135, y: 0.20 },
      { x: -0.41, rx: 0.13, ry: 0.11, rz: 0.11, y: 0.19 },
      { x: -0.54, rx: 0.09, ry: 0.08, rz: 0.08, y: 0.18 },
    ];
    for (const s of segSpecs) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), abdMat);
      seg.scale.set(s.rx, s.ry, s.rz);
      seg.position.set(s.x, s.y, 0);
      seg.castShadow = true;
      this.bodyGroup.add(seg);

      const bellySeg = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bellyMat);
      bellySeg.scale.set(s.rx * 0.85, s.ry * 0.55, s.rz * 0.85);
      bellySeg.position.set(s.x, s.y - s.ry * 0.45, 0);
      this.bodyGroup.add(bellySeg);
    }

    // Rear cerci (twin tail feelers)
    for (const side of [-1, 1]) {
      const cercus = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.22, 6), antMat);
      cercus.rotation.z = Math.PI / 2 + 0.22;
      cercus.rotation.y = side * 0.28;
      cercus.position.set(-0.66, 0.19, side * 0.05);
      this.bodyGroup.add(cercus);
    }

    // 3. Head + Glossy Compound Eyes + Sweeping Antennae
    this.headGroup.position.set(0.28, 0.24, 0);
    this.bodyGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), headMat);
    head.scale.set(1.0, 1.08, 1.02);
    head.castShadow = true;
    this.headGroup.add(head);

    // Cute mandibles / mouthparts
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bellyMat);
    mouth.scale.set(0.8, 0.65, 0.9);
    mouth.position.set(0.11, -0.07, 0);
    this.headGroup.add(mouth);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), eyeMat);
      eye.scale.set(0.95, 1.15, 0.85);
      eye.position.set(0.08, 0.04, side * 0.115);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), highlightMat);
      glint.position.set(0.125, 0.068, side * 0.135);
      this.headGroup.add(glint);

      // Antennae
      const antGroup = side < 0 ? this.leftAntenna : this.rightAntenna;
      antGroup.position.set(0.10, 0.10, side * 0.055);
      this.headGroup.add(antGroup);

      const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 6), antMat);
      antBase.position.set(0.06, 0.14, side * 0.05);
      antBase.rotation.z = -0.45;
      antBase.rotation.x = side * 0.25;
      antGroup.add(antBase);

      const antTip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.011, 0.42, 6), antMat);
      antTip.position.set(-0.08, 0.34, side * 0.14);
      antTip.rotation.z = 0.72;
      antTip.rotation.x = side * 0.32;
      antGroup.add(antTip);
    }

    // 4. Ribbed Stridulating Forewings (Tegmina)
    for (const side of [-1, 1]) {
      const wingGrp = side < 0 ? this.leftWing : this.rightWing;
      wingGrp.position.set(0.06, 0.31, side * 0.08);
      this.bodyGroup.add(wingGrp);

      const wingBlade = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), this.wingMat);
      wingBlade.scale.set(1.0, 0.06, 0.34);
      wingBlade.position.set(-0.22, 0.01, side * 0.02);
      wingBlade.rotation.y = side * -0.06;
      wingBlade.rotation.z = -0.10;
      wingGrp.add(wingBlade);

      const wingRim = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.40, 4, 8), wingTrimMat);
      wingRim.rotation.z = Math.PI / 2 - 0.10;
      wingRim.rotation.y = side * -0.06;
      wingRim.position.set(-0.22, 0.015, side * 0.085);
      wingGrp.add(wingRim);
    }

    // 5. Front & Mid Walking Legs
    this.buildWalkLeg(this.frontLeftLeg, legMat, 0.16, 0.14, -0.12, 0.25);
    this.buildWalkLeg(this.frontRightLeg, legMat, 0.16, 0.14, 0.12, 0.25);
    this.buildWalkLeg(this.midLeftLeg, legMat, 0.02, 0.14, -0.14, -0.05);
    this.buildWalkLeg(this.midRightLeg, legMat, 0.02, 0.14, 0.14, -0.05);

    // 6. Iconic Muscular Hind Jumping Legs
    this.buildHindLeg(this.hindLeftFemur, this.hindLeftTibia, legMat, abdMat, -1);
    this.buildHindLeg(this.hindRightFemur, this.hindRightTibia, legMat, abdMat, 1);

    this.root.scale.setScalar(scale);
  }

  private buildWalkLeg(
    grp: THREE.Group,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    forwardAngle: number
  ) {
    const side = Math.sign(z);
    grp.position.set(x, y, z);
    this.bodyGroup.add(grp);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.14, 6), mat);
    upper.position.set(Math.sin(forwardAngle) * 0.04, -0.04, side * 0.05);
    upper.rotation.x = side * 0.7;
    upper.rotation.z = forwardAngle;
    grp.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.009, 0.16, 6), mat);
    lower.position.set(Math.sin(forwardAngle) * 0.08, -0.12, side * 0.09);
    lower.rotation.x = side * 0.15;
    grp.add(lower);
  }

  private buildHindLeg(
    femurGrp: THREE.Group,
    tibiaGrp: THREE.Group,
    legMat: THREE.Material,
    femurMat: THREE.Material,
    side: number
  ) {
    femurGrp.position.set(-0.14, 0.19, side * 0.14);
    this.bodyGroup.add(femurGrp);

    // Thick muscular jumping femur angled up and back
    const femur = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), femurMat);
    femur.scale.set(0.18, 0.055, 0.045);
    femur.position.set(-0.12, 0.11, side * 0.03);
    femur.rotation.z = -0.68;
    femur.rotation.y = side * -0.12;
    femur.castShadow = true;
    femurGrp.add(femur);

    // Knee joint -> Tibia angled down and back to ground
    tibiaGrp.position.set(-0.25, 0.21, side * 0.05);
    femurGrp.add(tibiaGrp);

    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.010, 0.36, 6), legMat);
    tibia.position.set(-0.07, -0.17, side * 0.01);
    tibia.rotation.z = -0.38;
    tibia.castShadow = true;
    tibiaGrp.add(tibia);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.055, 4, 8), legMat);
    foot.rotation.z = Math.PI / 2;
    foot.position.set(-0.12, -0.34, side * 0.01);
    tibiaGrp.add(foot);
  }

  public syncFromGame(
    opts: {
      vx?: number;
      dir?: number;
      cricketState?: CricketAction;
      hopY?: number;
    },
    dt: number
  ) {
    this.animT += dt;
    const vx = opts.vx ?? 0;
    const speed = Math.abs(vx);
    if (speed > 4) {
      this.facing = vx > 0 ? 1 : -1;
    } else if (opts.dir !== undefined && opts.dir !== 0) {
      this.facing = opts.dir > 0 ? 1 : -1;
    }

    this.action = opts.cricketState ?? (speed > 6 ? 'walk' : 'walk');

    // Smoothly turn left/right
    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    this.root.rotation.y += (targetRotY - this.root.rotation.y) * Math.min(1, dt * 14);

    const t = this.animT;
    const hopOffset = Math.max(0, opts.hopY ?? 0);

    if (this.action === 'play') {
      // Stridulating / playing soothing meadow melody!
      this.bodyGroup.position.y = 0.04 + Math.sin(t * 7) * 0.015;
      this.bodyGroup.rotation.z = 0.14 + Math.sin(t * 6) * 0.04;
      this.headGroup.rotation.z = 0.08 + Math.sin(t * 8) * 0.10;

      // Rapidly rub forewings together (stridulation)
      const strum = Math.sin(t * 42) * 0.22;
      this.leftWing.rotation.z = 0.36 + strum * 0.35;
      this.leftWing.rotation.y = 0.24 + strum;
      this.rightWing.rotation.z = 0.36 - strum * 0.35;
      this.rightWing.rotation.y = -0.24 - strum;
      this.wingMat.emissiveIntensity = 0.45 + Math.sin(t * 10) * 0.2;

      // Expressive antennae conducting the melody
      this.leftAntenna.rotation.z = Math.sin(t * 7) * 0.22;
      this.rightAntenna.rotation.z = Math.cos(t * 7) * 0.22;

      // Hind legs groove to the beat
      this.hindLeftFemur.rotation.z = Math.sin(t * 6) * 0.08;
      this.hindRightFemur.rotation.z = Math.sin(t * 6) * 0.08;
      this.hindLeftTibia.rotation.z = 0;
      this.hindRightTibia.rotation.z = 0;
    } else if (this.action === 'hop' || hopOffset > 0.01) {
      // Mid-air cricket leap!
      this.bodyGroup.position.y = hopOffset * 0.032;
      this.bodyGroup.rotation.z = 0.22;
      this.headGroup.rotation.z = -0.08;
      this.leftWing.rotation.z = 0.18;
      this.rightWing.rotation.z = 0.18;
      this.leftWing.rotation.y = 0.12;
      this.rightWing.rotation.y = -0.12;
      this.wingMat.emissiveIntensity = 0.12;

      // Extend hind legs backward in mid-jump
      this.hindLeftFemur.rotation.z = -0.45;
      this.hindRightFemur.rotation.z = -0.45;
      this.hindLeftTibia.rotation.z = 0.55;
      this.hindRightTibia.rotation.z = 0.55;
    } else {
      // Walk / idle
      const moving = speed > 6;
      const walkPhase = t * (moving ? 14 : 3.2);
      const amp = moving ? 0.38 : 0.04;

      this.bodyGroup.position.y = moving ? Math.abs(Math.sin(walkPhase)) * 0.025 : Math.sin(t * 2.5) * 0.008;
      this.bodyGroup.rotation.z = moving ? Math.sin(walkPhase) * 0.04 : 0;
      this.headGroup.rotation.z = Math.sin(t * 3.1) * 0.06;

      this.leftWing.rotation.z = 0;
      this.rightWing.rotation.z = 0;
      this.leftWing.rotation.y = 0;
      this.rightWing.rotation.y = 0;
      this.wingMat.emissiveIntensity = 0.06;

      this.leftAntenna.rotation.z = Math.sin(t * 4.2) * 0.14;
      this.rightAntenna.rotation.z = Math.sin(t * 4.2 + 1.1) * 0.14;

      // Alternating tripod gait
      this.frontLeftLeg.rotation.z = Math.sin(walkPhase) * amp;
      this.midRightLeg.rotation.z = Math.sin(walkPhase) * amp;
      this.frontRightLeg.rotation.z = -Math.sin(walkPhase) * amp;
      this.midLeftLeg.rotation.z = -Math.sin(walkPhase) * amp;

      this.hindLeftFemur.rotation.z = Math.sin(walkPhase + Math.PI) * (amp * 0.45);
      this.hindRightFemur.rotation.z = Math.sin(walkPhase) * (amp * 0.45);
      this.hindLeftTibia.rotation.z = 0;
      this.hindRightTibia.rotation.z = 0;
    }
  }
}
