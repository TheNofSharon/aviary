import * as THREE from 'three';

export type SquirrelAction = 'idle' | 'popAndThrow' | 'tailBob' | 'scamper' | 'climbUp' | 'climbDown' | 'chatter' | 'helicopter';

export interface SquirrelPalette {
  coat: number;         // Rich fiery chestnut / red squirrel coat
  coatDark: number;     // Deeper mahogany accent
  cream: number;        // Soft buttercream chest bib & belly
  innerEar: number;     // Rosy blush inside ears
  nose: number;         // Onyx button nose
  eyes: number;         // Glossy black obsidian eyes
  paws: number;         // Warm biscuit tan paws
  acornNut: number;     // Warm golden amber nut
  acornCap: number;     // Dark espresso brown textured cupule
}

export const SQUIRREL_PALETTES: Record<string, SquirrelPalette> = {
  nutty: {
    coat: 0xd95b16,       // Warm fiery chestnut / amber russet
    coatDark: 0x9a3412,   // Deep mahogany
    cream: 0xfff7ed,      // Soft cream
    innerEar: 0xfecdd3,   // Rosy blush
    nose: 0x1c1917,       // Charcoal black
    eyes: 0x0a0a0c,       // Shiny black
    paws: 0xe2a265,       // Warm tan paws
    acornNut: 0xd97706,   // Golden amber nut
    acornCap: 0x54260a,   // Rich dark brown acorn cap
  },
  grey: {
    coat: 0x78716c,       // Silver-grey
    coatDark: 0x44403c,   // Slate shadow
    cream: 0xf5f5f4,      // Off-white
    innerEar: 0xfbcfe8,
    nose: 0x18181b,
    eyes: 0x0a0a0c,
    paws: 0xa8a29e,
    acornNut: 0xb45309,
    acornCap: 0x451a03,
  },
  golden: {
    coat: 0xf59e0b,       // Radiant golden fox squirrel
    coatDark: 0xb45309,
    cream: 0xfef9c3,
    innerEar: 0xfef08a,
    nose: 0x292524,
    eyes: 0x09090b,
    paws: 0xfde047,
    acornNut: 0xeab308,
    acornCap: 0x78350f,
  },
  shadow: {
    coat: 0x334155,       // Midnight stealth squirrel
    coatDark: 0x1e293b,
    cream: 0x94a3b8,
    innerEar: 0x64748b,
    nose: 0x020617,
    eyes: 0x38bdf8,
    paws: 0x475569,
    acornNut: 0x6366f1,
    acornCap: 0x1e1b4b,
  },
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Squirrel3DOptions {
  palette?: string | SquirrelPalette;
  scale?: number;
  props?: boolean;
}

const TAIL_SEGMENTS = 24;
const TAIL_RADIAL = 16;

export class Squirrel3D {
  public group: THREE.Group;
  public pal: SquirrelPalette;
  private hasProps = false;

  // Hierarchical node structure
  private mainGroup: THREE.Group;
  private bodyGroup: THREE.Group;
  private headGroup: THREE.Group;
  private neckGroup: THREE.Group;
  private jawGroup: THREE.Group;
  private cheekL: THREE.Mesh;
  private cheekR: THREE.Mesh;
  private earL: THREE.Group;
  private earR: THREE.Group;

  // Firmly anchored limbs
  private shoulderL: THREE.Group;
  private shoulderR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private forearmL: THREE.Group;
  private forearmR: THREE.Group;
  private pawL: THREE.Group;
  private pawR: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private footL: THREE.Group;
  private footR: THREE.Group;

  // Acorn projectile & held acorn
  private heldAcorn: THREE.Group;
  private flyingAcorn: THREE.Group;

  // Cute, Volumetric Sagittal-Bobbing Squirrel Tail & Sonic-Style Rotor
  private tailPivot: THREE.Group;
  private tailRotorGroup: THREE.Group;
  private tailMesh: THREE.Mesh;
  private tailGeo: THREE.BufferGeometry;
  private twinRotorGroup: THREE.Group;
  private rotorDisc: THREE.Mesh;

  // Dynamic deformable torso for organic hunching & stretching
  private torsoMesh!: THREE.Mesh;
  private bibMesh!: THREE.Mesh;

  // Climbing & Locomotion State
  public paused = false;
  private action: SquirrelAction = 'idle';
  private actionTimer = 0;
  private actionDuration = 0;
  private speed = 0;
  private scamperPhase = 0;
  private climbHeight = 0; // Current height along tree trunk
  private isClimbing = false;
  private tailBobOffset = 0; // Forward/backward tail angle
  private blinkTimer = 2.5;
  private eyeScaleY = 1.0;
  private eyeLMesh: THREE.Mesh;
  private eyeRMesh: THREE.Mesh;
  private yaw = 0;
  private targetYaw = 0;

  constructor(options: Squirrel3DOptions = {}) {
    if (typeof options.palette === 'string') {
      this.pal = SQUIRREL_PALETTES[options.palette] ?? SQUIRREL_PALETTES.nutty;
    } else if (options.palette) {
      this.pal = options.palette;
    } else {
      this.pal = SQUIRREL_PALETTES.nutty;
    }

    this.group = new THREE.Group();
    this.group.name = 'Squirrel3D';
    this.hasProps = options.props ?? false;

    const s = options.scale ?? 1.0;
    this.mainGroup = new THREE.Group();
    this.mainGroup.scale.set(s, s, s);
    this.group.add(this.mainGroup);

    // Build anatomical model hierarchy
    const skeleton = this.buildSkeleton();

    this.bodyGroup = skeleton.bodyGroup;
    this.neckGroup = skeleton.neckGroup;
    this.headGroup = skeleton.headGroup;
    this.jawGroup = skeleton.jawGroup;
    this.cheekL = skeleton.cheekL;
    this.cheekR = skeleton.cheekR;
    this.earL = skeleton.earL;
    this.earR = skeleton.earR;
    this.eyeLMesh = skeleton.eyeL;
    this.eyeRMesh = skeleton.eyeR;
    this.shoulderL = skeleton.shoulderL;
    this.shoulderR = skeleton.shoulderR;
    this.armL = skeleton.armL;
    this.armR = skeleton.armR;
    this.forearmL = skeleton.forearmL;
    this.forearmR = skeleton.forearmR;
    this.pawL = skeleton.pawL;
    this.pawR = skeleton.pawR;
    this.legL = skeleton.legL;
    this.legR = skeleton.legR;
    this.footL = skeleton.footL;
    this.footR = skeleton.footR;
    this.tailPivot = skeleton.tailPivot;
    this.tailRotorGroup = skeleton.tailRotorGroup;
    this.tailMesh = skeleton.tailMesh;
    this.tailGeo = skeleton.tailGeo;
    this.twinRotorGroup = skeleton.twinRotorGroup;
    this.rotorDisc = skeleton.rotorDisc;
    this.torsoMesh = skeleton.torsoMesh;
    this.bibMesh = skeleton.bibMesh;
    this.heldAcorn = skeleton.heldAcorn;
    this.flyingAcorn = skeleton.flyingAcorn;

    this.mainGroup.add(this.bodyGroup);
    this.mainGroup.add(this.flyingAcorn);

    if (options.props) {
      this.buildTreeAndPerch();
    }

    // Initial tail curve generation (pure cute forward-backward curve)
    this.updateTailPlume(0, 0);
  }

  /**
   * Builds the anatomical squirrel skeleton.
   * Completely removes weird side spikes and ear cone spikes.
   * Properly embeds catchlights flush on eye cornea.
   */
  private buildSkeleton() {
    const matCoat = new THREE.MeshStandardMaterial({ color: this.pal.coat, roughness: 0.65 });
    const matCoatDark = new THREE.MeshStandardMaterial({ color: this.pal.coatDark, roughness: 0.7 });
    const matCream = new THREE.MeshStandardMaterial({ color: this.pal.cream, roughness: 0.8 });
    const matInnerEar = new THREE.MeshStandardMaterial({ color: this.pal.innerEar, roughness: 0.85 });
    const matNose = new THREE.MeshStandardMaterial({ color: this.pal.nose, roughness: 0.2, metalness: 0.1 });
    const matEye = new THREE.MeshStandardMaterial({ color: this.pal.eyes, roughness: 0.04, metalness: 0.25 });
    const matGlint = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const matPaw = new THREE.MeshStandardMaterial({ color: this.pal.paws, roughness: 0.7 });
    const matNut = new THREE.MeshStandardMaterial({ color: this.pal.acornNut, roughness: 0.35, metalness: 0.05 });
    const matCap = new THREE.MeshStandardMaterial({ color: this.pal.acornCap, roughness: 0.85 });

    // Seated / perched torso pivot at ground contact
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'Squirrel_Body';
    bodyGroup.position.set(0, 0.42, 0);

    // Torso: plump, soft, rounded teardrop egg shape (NO weird spikes on the sides!)
    const torsoGeo = new THREE.SphereGeometry(0.33, 24, 20);
    torsoGeo.scale(1.05, 1.35, 0.95);
    const torsoMesh = new THREE.Mesh(torsoGeo, matCoat);
    torsoMesh.position.set(0, 0.04, 0);
    torsoMesh.rotation.z = -0.14; // Natural alert seated posture
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    bodyGroup.add(torsoMesh);

    // Soft cream bib & underbelly patch on anterior chest
    const bibGeo = new THREE.SphereGeometry(0.27, 22, 18);
    bibGeo.scale(0.88, 1.25, 0.76);
    const bibMesh = new THREE.Mesh(bibGeo, matCream);
    bibMesh.position.set(0.12, 0.05, 0);
    bibMesh.rotation.z = -0.18;
    bodyGroup.add(bibMesh);

    // Neck & Head
    const neckGroup = new THREE.Group();
    neckGroup.name = 'Squirrel_Neck';
    neckGroup.position.set(0.16, 0.42, 0);
    bodyGroup.add(neckGroup);

    const headGroup = new THREE.Group();
    headGroup.name = 'Squirrel_Head';
    neckGroup.add(headGroup);

    // Rounded skull
    const skullGeo = new THREE.SphereGeometry(0.24, 22, 18);
    skullGeo.scale(1.15, 1.05, 1.0);
    const skullMesh = new THREE.Mesh(skullGeo, matCoat);
    skullMesh.position.set(0.04, 0.08, 0);
    skullMesh.castShadow = true;
    headGroup.add(skullMesh);

    // Puffy, expandable cheek pouches (for storing acorns!)
    const cheekGeo = new THREE.SphereGeometry(0.14, 18, 14);
    cheekGeo.scale(1.0, 0.9, 1.15);
    const cheekL = new THREE.Mesh(cheekGeo, matCoat);
    cheekL.position.set(0.14, 0.04, -0.14);
    headGroup.add(cheekL);

    const cheekR = new THREE.Mesh(cheekGeo, matCoat);
    cheekR.position.set(0.14, 0.04, 0.14);
    headGroup.add(cheekR);

    // Tapered cute cream muzzle
    const muzzleGeo = new THREE.SphereGeometry(0.15, 18, 14);
    muzzleGeo.scale(1.28, 0.88, 0.95);
    const muzzleMesh = new THREE.Mesh(muzzleGeo, matCream);
    muzzleMesh.position.set(0.23, 0.05, 0);
    headGroup.add(muzzleMesh);

    // Shiny black button nose
    const noseGeo = new THREE.SphereGeometry(0.042, 12, 10);
    noseGeo.scale(1.1, 0.85, 1.0);
    const noseMesh = new THREE.Mesh(noseGeo, matNose);
    noseMesh.position.set(0.38, 0.08, 0);
    headGroup.add(noseMesh);

    // Delicate clean whiskers
    for (const side of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        const whiskerPts = [
          new THREE.Vector3(0.34, 0.06 + k * 0.015, side * 0.06),
          new THREE.Vector3(0.46, 0.05 + k * 0.035, side * 0.24),
        ];
        const wGeo = new THREE.BufferGeometry().setFromPoints(whiskerPts);
        const wMat = new THREE.LineBasicMaterial({ color: 0x27272a, transparent: true, opacity: 0.6 });
        const whisker = new THREE.Line(wGeo, wMat);
        headGroup.add(whisker);
      }
    }

    // Articulated jaw / mouth that opens when spitting out acorn!
    const jawGroup = new THREE.Group();
    jawGroup.name = 'Squirrel_Jaw';
    jawGroup.position.set(0.2, 0.02, 0);
    headGroup.add(jawGroup);

    const chinGeo = new THREE.SphereGeometry(0.08, 12, 10);
    chinGeo.scale(1.1, 0.6, 0.8);
    const chinMesh = new THREE.Mesh(chinGeo, matCream);
    chinMesh.position.set(0.04, -0.02, 0);
    jawGroup.add(chinMesh);

    // Cute white buckteeth
    const toothGeo = new THREE.BoxGeometry(0.022, 0.04, 0.018);
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const toothL = new THREE.Mesh(toothGeo, toothMat);
    toothL.position.set(0.12, 0.01, -0.012);
    const toothR = new THREE.Mesh(toothGeo, toothMat);
    toothR.position.set(0.12, 0.01, 0.012);
    jawGroup.add(toothL);
    jawGroup.add(toothR);

    // Soulful, glossy obsidian button eyes with FLUSH corneal glints (NEVER sticking out!)
    let eyeL!: THREE.Mesh;
    let eyeR!: THREE.Mesh;
    for (const side of [-1, 1]) {
      const eyePivot = new THREE.Group();
      eyePivot.position.set(0.15, 0.14, side * 0.17);
      eyePivot.rotation.y = side * 0.35;
      headGroup.add(eyePivot);

      // Smooth shiny black button eye
      const eyeGeo = new THREE.SphereGeometry(0.065, 20, 16);
      const eyeMesh = new THREE.Mesh(eyeGeo, matEye);
      eyePivot.add(eyeMesh);
      if (side < 0) eyeL = eyeMesh;
      else eyeR = eyeMesh;

      // Studio glint: a delicate thin disc nestled flush against the anterior corneal surface
      const glintGeo = new THREE.CircleGeometry(0.016, 12);
      const glintMesh = new THREE.Mesh(glintGeo, matGlint);
      glintMesh.position.set(0.052, 0.024, 0.022);
      glintMesh.rotation.y = Math.PI * 0.35;
      glintMesh.rotation.x = -Math.PI * 0.15;
      eyePivot.add(glintMesh);

      // Secondary tiny twinkle dot
      const dotGeo = new THREE.CircleGeometry(0.007, 8);
      const dotMesh = new THREE.Mesh(dotGeo, matGlint);
      dotMesh.position.set(0.056, -0.012, 0.015);
      dotMesh.rotation.y = Math.PI * 0.35;
      eyePivot.add(dotMesh);
    }

    // Adorable rounded squirrel ears with soft curves (NO WEIRD CONE SPIKES ON TOP!)
    const earL = new THREE.Group();
    earL.position.set(0.02, 0.28, -0.12);
    earL.rotation.set(-0.25, -0.1, 0.12);
    headGroup.add(earL);

    const earR = new THREE.Group();
    earR.position.set(0.02, 0.28, 0.12);
    earR.rotation.set(0.25, 0.1, 0.12);
    headGroup.add(earR);

    for (const [earGroup, side] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      // Rounded shell ear
      const earOuterGeo = new THREE.SphereGeometry(0.09, 16, 14);
      earOuterGeo.scale(0.55, 1.35, 0.95);
      const earOuterMesh = new THREE.Mesh(earOuterGeo, matCoat);
      earOuterMesh.position.set(0, 0.08, 0);
      earGroup.add(earOuterMesh);

      // Soft pink inner ear cup
      const earInnerGeo = new THREE.SphereGeometry(0.075, 14, 12);
      earInnerGeo.scale(0.45, 1.2, 0.8);
      const earInnerMesh = new THREE.Mesh(earInnerGeo, matInnerEar);
      earInnerMesh.position.set(0.015, 0.075, 0);
      earGroup.add(earInnerMesh);
    }

    // Fully Articulated Quadruped Forelimbs (Reach ground alongside hind legs — NO T-REX HANDS!)
    const shoulderL = new THREE.Group();
    shoulderL.name = 'Squirrel_ShoulderL';
    shoulderL.position.set(0.14, 0.04, -0.17);
    bodyGroup.add(shoulderL);

    const shoulderR = new THREE.Group();
    shoulderR.name = 'Squirrel_ShoulderR';
    shoulderR.position.set(0.14, 0.04, 0.17);
    bodyGroup.add(shoulderR);

    const armL = new THREE.Group();
    shoulderL.add(armL);

    const armR = new THREE.Group();
    shoulderR.add(armR);

    const forearmL = new THREE.Group();
    forearmL.position.set(0, -0.22, 0); // Elbow joint at base of upper arm
    armL.add(forearmL);

    const forearmR = new THREE.Group();
    forearmR.position.set(0, -0.22, 0);
    armR.add(forearmR);

    const pawL = new THREE.Group();
    pawL.position.set(0, -0.20, 0); // Wrist joint at base of forearm
    forearmL.add(pawL);

    const pawR = new THREE.Group();
    pawR.position.set(0, -0.20, 0);
    forearmR.add(pawR);

    for (const [armGrp, foreGrp, pawGrp, shGrp, side] of [
      [armL, forearmL, pawL, shoulderL, -1],
      [armR, forearmR, pawR, shoulderR, 1],
    ] as const) {
      // Rounded deltoid shoulder cap
      const shCapGeo = new THREE.SphereGeometry(0.065, 12, 10);
      shCapGeo.scale(1.1, 1.2, 1.0);
      const shCapMesh = new THREE.Mesh(shCapGeo, matCoat);
      shGrp.add(shCapMesh);

      // Upper arm (humerus): reaches down
      const upperGeo = new THREE.CylinderGeometry(0.052, 0.042, 0.22, 12);
      const upperMesh = new THREE.Mesh(upperGeo, matCoat);
      upperMesh.position.set(0, -0.11, 0);
      armGrp.add(upperMesh);

      // Elbow joint cap
      const elbowCapGeo = new THREE.SphereGeometry(0.044, 10, 8);
      const elbowCap = new THREE.Mesh(elbowCapGeo, matCoat);
      elbowCap.position.set(0, 0, 0);
      foreGrp.add(elbowCap);

      // Forearm (radius/ulna): reaches down to wrist
      const lowerGeo = new THREE.CylinderGeometry(0.042, 0.035, 0.20, 12);
      const lowerMesh = new THREE.Mesh(lowerGeo, matCoat);
      lowerMesh.position.set(0, -0.10, 0);
      foreGrp.add(lowerMesh);

      // Wrist joint cap
      const wristCapGeo = new THREE.SphereGeometry(0.038, 10, 8);
      const wristCap = new THREE.Mesh(wristCapGeo, matPaw);
      pawGrp.add(wristCap);

      // Dexterous front paw with 4 rounded fingers and tiny dark claws
      const palmGeo = new THREE.SphereGeometry(0.045, 10, 8);
      palmGeo.scale(1.3, 0.6, 1.1);
      const palmMesh = new THREE.Mesh(palmGeo, matPaw);
      palmMesh.position.set(0.03, -0.015, 0);
      pawGrp.add(palmMesh);

      for (let c = -1.5; c <= 1.5; c += 1.0) {
        const fingerGeo = new THREE.CylinderGeometry(0.01, 0.008, 0.045, 6);
        fingerGeo.rotateZ(Math.PI * 0.5);
        const finger = new THREE.Mesh(fingerGeo, matPaw);
        finger.position.set(0.055, -0.018, c * 0.016);
        pawGrp.add(finger);

        const clawGeo = new THREE.ConeGeometry(0.007, 0.025, 6);
        clawGeo.rotateZ(-Math.PI * 0.45);
        const claw = new THREE.Mesh(clawGeo, matNose);
        claw.position.set(0.082, -0.024, c * 0.016);
        pawGrp.add(claw);
      }
    }

    // Acorn Object: Can emerge from mouth or be held in paws
    const heldAcorn = new THREE.Group();
    heldAcorn.name = 'Squirrel_HeldAcorn';
    heldAcorn.position.set(0.28, 0.06, 0);
    heldAcorn.scale.set(1.1, 1.1, 1.1);
    bodyGroup.add(heldAcorn);

    this.buildAcornGeometry(heldAcorn, matNut, matCap, matCoatDark);

    // Flying Acorn Projectile
    const flyingAcorn = new THREE.Group();
    flyingAcorn.name = 'Squirrel_FlyingAcorn';
    flyingAcorn.visible = false;
    this.buildAcornGeometry(flyingAcorn, matNut, matCap, matCoatDark);

    // Powerful Hindquarters & Gripping Paws (for branch perching & trunk climbing)
    const legL = new THREE.Group();
    legL.position.set(-0.10, -0.14, -0.18);
    bodyGroup.add(legL);

    const legR = new THREE.Group();
    legR.position.set(-0.10, -0.14, 0.18);
    bodyGroup.add(legR);

    const footL = new THREE.Group();
    footL.position.set(0.15, -0.22, 0);
    legL.add(footL);

    const footR = new THREE.Group();
    footR.position.set(0.15, -0.22, 0);
    legR.add(footR);

    for (const [legGrp, footGrp, side] of [
      [legL, footL, -1],
      [legR, footR, 1],
    ] as const) {
      const thighGeo = new THREE.SphereGeometry(0.18, 16, 14);
      thighGeo.scale(1.2, 1.35, 0.85);
      const thighMesh = new THREE.Mesh(thighGeo, matCoat);
      thighMesh.position.set(0.04, -0.02, side * 0.02);
      thighMesh.rotation.z = -0.42;
      legGrp.add(thighMesh);

      const shinGeo = new THREE.CylinderGeometry(0.07, 0.05, 0.18, 12);
      shinGeo.rotateZ(0.35);
      const shinMesh = new THREE.Mesh(shinGeo, matCoat);
      shinMesh.position.set(0.08, -0.1, 0);
      legGrp.add(shinMesh);

      // Gripping back paw with 4 rounded toes and curved claws for tree climbing
      const footBaseGeo = new THREE.SphereGeometry(0.065, 10, 8);
      footBaseGeo.scale(1.6, 0.6, 1.0);
      const footMesh = new THREE.Mesh(footBaseGeo, matPaw);
      footMesh.position.set(0.04, -0.01, 0);
      footGrp.add(footMesh);

      for (let t = -1.5; t <= 1.5; t += 1.0) {
        const toeGeo = new THREE.SphereGeometry(0.025, 8, 8);
        toeGeo.scale(1.4, 0.7, 0.8);
        const toe = new THREE.Mesh(toeGeo, matPaw);
        toe.position.set(0.11, -0.012, t * 0.024);
        footGrp.add(toe);

        const clawGeo = new THREE.ConeGeometry(0.009, 0.035, 6);
        clawGeo.rotateZ(-Math.PI * 0.5);
        const claw = new THREE.Mesh(clawGeo, matNose);
        claw.position.set(0.145, -0.02, t * 0.024);
        footGrp.add(claw);
      }
    }

    // ========================================================
    // CUTE PLUSH SQUIRREL TAIL & SONIC-STYLE ROTOR PROP
    // ========================================================
    const tailPivot = new THREE.Group();
    tailPivot.name = 'Squirrel_TailPivot';
    tailPivot.position.set(-0.20, 0.08, 0);
    bodyGroup.add(tailPivot);

    const tailRotorGroup = new THREE.Group();
    tailRotorGroup.name = 'Squirrel_TailRotor';
    tailPivot.add(tailRotorGroup);

    // 1. Single classic plush upright squirrel tail (active for idle, walking, climbing)
    const { tailMesh, tailGeo } = this.createTailMesh(matCoat);
    tailRotorGroup.add(tailMesh);

    // 2. Tails (Sonic the Hedgehog) Twin Propeller Tails (active for helicopter flight!)
    const twinRotorGroup = this.createTwinTailRotor(matCoat, matCream);
    twinRotorGroup.visible = false;
    tailRotorGroup.add(twinRotorGroup);

    // 3. Glowing amber/cream motion blur disc
    const rotorDisc = this.createRotorDiscMesh();
    rotorDisc.visible = false;
    tailRotorGroup.add(rotorDisc);

    return {
      bodyGroup,
      torsoMesh,
      bibMesh,
      neckGroup,
      headGroup,
      jawGroup,
      cheekL,
      cheekR,
      earL,
      earR,
      eyeL,
      eyeR,
      shoulderL,
      shoulderR,
      armL,
      armR,
      forearmL,
      forearmR,
      pawL,
      pawR,
      legL,
      legR,
      footL,
      footR,
      tailPivot,
      tailRotorGroup,
      twinRotorGroup,
      rotorDisc,
      tailMesh,
      tailGeo,
      heldAcorn,
      flyingAcorn,
    };
  }

  /**
   * Authentic Tails (Sonic the Hedgehog) Twin-Blade Propeller Tails:
   * Two bushy plush tails extending 180 degrees opposite each other with creamy-white tips!
   * Placed flat in the plane of rotation (XZ plane), spinning rapidly like a 2-blade helicopter propeller!
   */
  private createTwinTailRotor(matCoat: THREE.Material, matCream: THREE.Material) {
    const group = new THREE.Group();
    group.name = 'Squirrel_TwinTailRotor';
    group.position.set(0, 0, 0);

    // Central rounded plush tail hub
    const hubGeo = new THREE.SphereGeometry(0.10, 14, 12);
    const hub = new THREE.Mesh(hubGeo, matCoat);
    group.add(hub);

    // Twin blades: Blade 1 (+X) and Blade 2 (-X, 180 deg opposite) in the XZ plane
    for (const [dir, rotY] of [
      [1, 0],
      [-1, Math.PI],
    ] as const) {
      const blade = new THREE.Group();
      blade.rotation.y = rotY; // Extends along +X and -X in the XZ plane

      // Fluffy tapered base of the tail along +X
      const baseGeo = new THREE.CylinderGeometry(0.08, 0.055, 0.32, 14);
      baseGeo.rotateZ(-Math.PI * 0.5); // Cylinder aligned along +X
      const baseMesh = new THREE.Mesh(baseGeo, matCoat);
      baseMesh.position.set(0.16, 0, 0);
      baseMesh.castShadow = true;
      blade.add(baseMesh);

      // Fluffy white/cream tail tip (Iconic Tails from Sonic white tail tips!)
      const tipGeo = new THREE.ConeGeometry(0.08, 0.28, 14);
      tipGeo.rotateZ(-Math.PI * 0.5); // Cone apex pointing along +X
      const tipMesh = new THREE.Mesh(tipGeo, matCream);
      tipMesh.position.set(0.44, 0, 0);
      tipMesh.castShadow = true;
      blade.add(tipMesh);

      // Soft rounded tip puff
      const puffGeo = new THREE.SphereGeometry(0.045, 10, 8);
      const puffMesh = new THREE.Mesh(puffGeo, matCream);
      puffMesh.position.set(0.57, 0, 0);
      blade.add(puffMesh);

      group.add(blade);
    }

    return group;
  }

  /**
   * Semi-transparent Sonic/Tails-style spinning rotor blur disc!
   * Shows amber/cream motion blur radial gradient with circular motion streaks.
   */
  private createRotorDiscMesh(): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const cx = 64;
    const cy = 64;
    // Radial motion blur gradient
    const grad = ctx.createRadialGradient(cx, cy, 14, cx, cy, 60);
    grad.addColorStop(0.0, 'rgba(217, 91, 22, 0.0)');
    grad.addColorStop(0.3, 'rgba(245, 158, 11, 0.45)');
    grad.addColorStop(0.65, 'rgba(254, 243, 199, 0.65)');
    grad.addColorStop(0.90, 'rgba(217, 91, 22, 0.35)');
    grad.addColorStop(1.0, 'rgba(217, 91, 22, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();

    // Fast circular motion blur streaks (like twin spinning tails in Sonic!)
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0.2, 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 48, Math.PI + 0.2, Math.PI + 1.5);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    ctx.strokeStyle = 'rgba(254, 215, 170, 0.75)';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0.8, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 32, Math.PI + 0.8, Math.PI + 2.2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const geo = new THREE.PlaneGeometry(1.5, 1.5);
    // Disc plane in the XZ plane, exactly matching the twin tail rotor blades!
    geo.rotateX(-Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'Squirrel_RotorDisc';
    mesh.position.set(0, 0, 0); // Co-planar with twin rotor blade hub
    return mesh;
  }

  /**
   * Creates seamless volumetric BufferGeometry for the plush tail.
   */
  private createTailMesh(matCoat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    const ringCount = TAIL_SEGMENTS;
    const radialCount = TAIL_RADIAL;

    const totalVerts = ringCount * radialCount + 2;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);

    const quadIndexCount = (ringCount - 1) * radialCount * 6;
    const capIndexCount = radialCount * 3 * 2;
    const indices = new Uint16Array(quadIndexCount + capIndexCount);

    let idx = 0;
    for (let r = 0; r < ringCount - 1; r++) {
      for (let s = 0; s < radialCount; s++) {
        const nextS = (s + 1) % radialCount;
        const a = r * radialCount + s;
        const b = r * radialCount + nextS;
        const c = (r + 1) * radialCount + nextS;
        const d = (r + 1) * radialCount + s;

        // Triangles with CCW outward winding: (a, d, b) and (b, d, c)
        indices[idx++] = a;
        indices[idx++] = d;
        indices[idx++] = b;

        indices[idx++] = b;
        indices[idx++] = d;
        indices[idx++] = c;
      }
    }

    const bottomCenterIdx = totalVerts - 2;
    for (let s = 0; s < radialCount; s++) {
      const nextS = (s + 1) % radialCount;
      indices[idx++] = bottomCenterIdx;
      indices[idx++] = s;
      indices[idx++] = nextS;
    }

    const topApexIdx = totalVerts - 1;
    const topRingStart = (ringCount - 1) * radialCount;
    for (let s = 0; s < radialCount; s++) {
      const nextS = (s + 1) % radialCount;
      indices[idx++] = topApexIdx;
      indices[idx++] = topRingStart + nextS;
      indices[idx++] = topRingStart + s;
    }

    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    const mesh = new THREE.Mesh(geo, matCoat);
    mesh.name = 'Squirrel_PlushTail';
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return { tailMesh: mesh, tailGeo: geo };
  }

  /**
   * Updates the plush tail plume:
   * Purely cute forward & backward bending in the sagittal plane (pitch bob).
   * ALWAYS right-side up: arches high and proud over the rump/spine in iconic squirrel S-plume.
   * NEVER hangs downwards or upside-down!
   */
  private updateTailPlume(bobAngle: number, bounce: number, isClimbing = false) {
    const posAttr = this.tailGeo.getAttribute('position') as THREE.BufferAttribute;
    const ringCount = TAIL_SEGMENTS;
    const radialCount = TAIL_RADIAL;

    // The classic cute squirrel tail arc (ALWAYS RIGHT-SIDE UP):
    // Root at pivot -> sweeping back -> arching high (+Y) -> curving forward over back -> soft perky tip
    const fwd = bobAngle * 0.35;
    const sway = isClimbing ? Math.sin(bobAngle * 3.0) * 0.08 : 0;
    const cp0 = new THREE.Vector3(0, 0, 0);
    const cp1 = new THREE.Vector3(-0.18 - fwd * 0.08, 0.08 + bounce * 0.04, sway * 0.2);
    const cp2 = new THREE.Vector3(-0.36 - fwd * 0.15, 0.38, sway * 0.4);
    const cp3 = new THREE.Vector3(-0.32 - fwd * 0.12, 0.74, sway * 0.6);
    const cp4 = new THREE.Vector3(-0.14 + fwd * 0.22, 1.00, sway * 0.8);
    const cp5 = new THREE.Vector3(0.08 + fwd * 0.38, 1.10, sway * 1.0);
    const cp6 = new THREE.Vector3(0.26 + fwd * 0.45, 1.04, sway * 1.1);
    const curve = new THREE.CatmullRomCurve3([cp0, cp1, cp2, cp3, cp4, cp5, cp6]);

    const points: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];
    const normals: THREE.Vector3[] = [];
    const binormals: THREE.Vector3[] = [];

    for (let r = 0; r < ringCount; r++) {
      const u = r / (ringCount - 1);
      const p = curve.getPoint(u);
      const t = curve.getTangent(u).normalize();

      // In the sagittal plane (Z=0), binormal is strictly lateral (along Z axis)
      const binorm = new THREE.Vector3(0, 0, 1);
      const norm = new THREE.Vector3().crossVectors(t, binorm).normalize();

      points.push(p);
      tangents.push(t);
      normals.push(norm);
      binormals.push(binorm);
    }

    let vIdx = 0;
    for (let r = 0; r < ringCount; r++) {
      const u = r / (ringCount - 1);
      const p = points[r];
      const norm = normals[r];
      const binorm = binormals[r];

      // Smooth, continuous plush thickness envelope:
      // Narrow at root, lush and voluminous at mid-plume, tapering gracefully at the perky tip
      const swell = Math.sin(Math.pow(u, 0.72) * Math.PI);
      const tipTaper = Math.min(1.0, (1.0 - u) * 3.2);
      const width = (0.05 + swell * 0.22) * tipTaper + 0.02;
      const thickness = (0.05 + swell * 0.17) * tipTaper + 0.02;

      for (let s = 0; s < radialCount; s++) {
        const theta = (s / radialCount) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Perfectly smooth, velvety silhouette (NO wavy intestine bumps!)
        const vx = p.x + norm.x * cosT * thickness;
        const vy = p.y + norm.y * cosT * thickness;
        const vz = p.z + binorm.z * sinT * width;

        posAttr.setXYZ(vIdx++, vx, vy, vz);
      }
    }

    // Bottom center cap
    const pBase = points[0];
    posAttr.setXYZ(vIdx++, pBase.x, pBase.y, pBase.z);

    // Top apex vertex
    const pApex = points[ringCount - 1];
    posAttr.setXYZ(vIdx++, pApex.x, pApex.y, pApex.z);

    posAttr.needsUpdate = true;
    this.tailGeo.computeVertexNormals();
  }

  /**
   * Builds an acorn with textured cupule cap, shiny amber nut, and stem.
   */
  private buildAcornGeometry(
    parent: THREE.Group,
    matNut: THREE.Material,
    matCap: THREE.Material,
    matStem: THREE.Material
  ) {
    const nutGeo = new THREE.SphereGeometry(0.09, 18, 14);
    nutGeo.scale(0.9, 1.25, 0.9);
    const nutMesh = new THREE.Mesh(nutGeo, matNut);
    nutMesh.position.set(0, -0.04, 0);
    parent.add(nutMesh);

    const tipGeo = new THREE.ConeGeometry(0.025, 0.04, 8);
    tipGeo.rotateX(Math.PI);
    const tipMesh = new THREE.Mesh(tipGeo, matNut);
    tipMesh.position.set(0, -0.15, 0);
    parent.add(tipMesh);

    const capGeo = new THREE.SphereGeometry(0.102, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const capMesh = new THREE.Mesh(capGeo, matCap);
    capMesh.position.set(0, 0.02, 0);
    parent.add(capMesh);

    for (let ring = 0; ring < 2; ring++) {
      const count = 7 + ring * 4;
      for (let k = 0; k < count; k++) {
        const theta = (k / count) * Math.PI * 2;
        const r = 0.088 - ring * 0.035;
        const bumpGeo = new THREE.SphereGeometry(0.016, 6, 6);
        const bump = new THREE.Mesh(bumpGeo, matCap);
        bump.position.set(Math.cos(theta) * r, 0.05 + ring * 0.03, Math.sin(theta) * r);
        parent.add(bump);
      }
    }

    const stemGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.07, 8);
    stemGeo.rotateZ(0.25);
    const stemMesh = new THREE.Mesh(stemGeo, matStem);
    stemMesh.position.set(0.015, 0.11, 0);
    parent.add(stemMesh);
  }

  /**
   * Builds an expansive woodland tree with trunk and branches for climbing.
   */
  private buildTreeAndPerch() {
    const treeGroup = new THREE.Group();
    treeGroup.name = 'Squirrel_WoodlandTree';

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.95 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });

    // Vertical tree trunk
    const trunkGeo = new THREE.CylinderGeometry(0.38, 0.48, 5.2, 16);
    const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
    trunkMesh.position.set(-1.1, 1.8, 0);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    treeGroup.add(trunkMesh);

    // Main horizontal branch extending from trunk
    const branchGeo = new THREE.CylinderGeometry(0.16, 0.22, 2.6, 16);
    branchGeo.rotateZ(Math.PI * 0.5);
    const branchMesh = new THREE.Mesh(branchGeo, barkMat);
    branchMesh.position.set(0.2, 0.04, 0);
    branchMesh.castShadow = true;
    branchMesh.receiveShadow = true;
    treeGroup.add(branchMesh);

    // Green moss on branch
    const mossGeo = new THREE.SphereGeometry(0.2, 12, 10);
    mossGeo.scale(1.4, 0.35, 1.2);
    const mossMesh = new THREE.Mesh(mossGeo, mossMat);
    mossMesh.position.set(-0.25, 0.12, 0.02);
    treeGroup.add(mossMesh);

    // Static environmental tree props belong to group root (never rotating with squirrel yaw)
    this.group.add(treeGroup);
  }

  // ========================================================
  // KINEMATICS & SQUIRREL BEHAVIORS
  // ========================================================

  public trigger(action: SquirrelAction) {
    this.action = action;
    this.actionTimer = 0;
    this.rotorDisc.visible = action === 'helicopter';
    this.twinRotorGroup.visible = action === 'helicopter';
    this.tailMesh.visible = action !== 'helicopter';
    if (action !== 'helicopter') {
      this.tailPivot.position.set(-0.20, 0.08, 0);
      this.tailPivot.rotation.set(0, 0, 0);
      this.tailRotorGroup.rotation.set(0, 0, 0);
    }

    if (action === 'popAndThrow') {
      this.actionDuration = 1.35;
      this.heldAcorn.visible = false;
      this.flyingAcorn.visible = false;
    } else if (action === 'tailBob') {
      this.actionDuration = 1.2;
    } else if (action === 'chatter') {
      this.actionDuration = 1.4;
    } else if (action === 'helicopter') {
      this.actionDuration = 4.0;
      this.speed = 0.6;
      this.isClimbing = false;
      this.climbHeight = 0;
    } else if (action === 'scamper') {
      this.actionDuration = 2.4;
      this.speed = 1.2;
      this.isClimbing = false;
      this.climbHeight = 0;
    } else if (action === 'climbUp') {
      this.actionDuration = 2.4;
      this.isClimbing = true;
      if (this.hasProps) {
        this.setYaw(Math.PI);
      }
      if (this.climbHeight < 0.35 || this.climbHeight >= 1.25) {
        this.climbHeight = 0.35;
      }
    } else if (action === 'climbDown') {
      this.actionDuration = 2.4;
      this.isClimbing = true;
      if (this.hasProps) {
        this.setYaw(Math.PI);
      }
      if (this.climbHeight < 0.75) {
        this.climbHeight = 1.30;
      }
    } else {
      this.actionDuration = 0;
      this.speed = 0;
      this.isClimbing = false;
      this.climbHeight = 0;
      if (this.hasProps) {
        this.setYaw(0);
      }
    }
  }

  public setSpeed(v: number) {
    this.speed = Math.max(0, v);
    if (this.speed > 0.05 && this.action !== 'scamper' && !this.isClimbing) {
      this.action = 'scamper';
    } else if (this.speed <= 0.05 && this.action === 'scamper') {
      this.action = 'idle';
    }
  }

  public setYaw(rad: number) {
    this.targetYaw = rad;
  }

  /**
   * For test validation and freeze-framing.
   */
  public setThrowProgress(progress: number) {
    this.action = 'popAndThrow';
    this.actionDuration = 1.35;
    this.actionTimer = progress * 1.35;
    this.updateThrowAnimation(0.016);
  }

  /**
   * Main simulation frame tick.
   */
  public update(dt: number) {
    if (this.paused) return;
    const clampedDt = Math.min(0.08, dt);
    this.actionTimer += clampedDt;

    // Smooth yaw rotation
    this.yaw = lerp(this.yaw, this.targetYaw, clampedDt * 8.0);
    this.mainGroup.rotation.y = this.yaw;

    // Blinking
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.8 + Math.random() * 2.5;
    }
    const blinkPhase = Math.max(0, 0.16 - Math.abs(this.blinkTimer - 0.16));
    this.eyeScaleY = blinkPhase > 0 ? lerp(1.0, 0.1, blinkPhase / 0.16) : 1.0;
    this.eyeLMesh.scale.y = this.eyeScaleY;
    this.eyeRMesh.scale.y = this.eyeScaleY;

    // Dispatch active animation
    if (this.action === 'popAndThrow') {
      this.updateThrowAnimation(clampedDt);
    } else if (this.action === 'helicopter') {
      this.updateHelicopterAnimation(clampedDt);
    } else if (this.action === 'climbUp') {
      this.updateClimbAnimation(clampedDt, 1);
    } else if (this.action === 'climbDown') {
      this.updateClimbAnimation(clampedDt, -1);
    } else if (this.action === 'scamper') {
      this.updateScamperAnimation(clampedDt);
    } else if (this.action === 'chatter') {
      this.updateChatterAnimation(clampedDt);
    } else {
      this.updateIdleAnimation(clampedDt);
    }

    // Action completion check
    if (this.actionDuration > 0 && this.actionTimer >= this.actionDuration) {
      if (['popAndThrow', 'chatter', 'tailBob', 'helicopter'].includes(this.action)) {
        this.action = this.speed > 0.05 ? 'scamper' : 'idle';
        this.actionDuration = 0;
        this.isClimbing = false;
        this.tailPivot.position.set(-0.20, 0.08, 0);
        this.tailPivot.rotation.set(0, 0, 0);
        this.tailRotorGroup.rotation.set(0, 0, 0);
        this.rotorDisc.visible = false;
        this.twinRotorGroup.visible = false;
        this.tailMesh.visible = true;
      } else if (['climbUp', 'climbDown'].includes(this.action)) {
        // Nutty clings alertly to the tree trunk
        this.action = 'idle';
        this.actionDuration = 0;
        this.tailPivot.position.set(-0.20, 0.08, 0);
        this.tailPivot.rotation.set(0, 0, 0);
        this.tailRotorGroup.rotation.set(0, 0, 0);
        this.rotorDisc.visible = false;
        this.twinRotorGroup.visible = false;
        this.tailMesh.visible = true;
      }
    }
  }

  /**
   * Idle / Perched Kinematics:
   * Calm breathing, puffed cheek pouches storing acorns, cute perky tail bobbing forward/backward.
   * If on tree trunk, clings alertly to bark surface.
   */
  private updateIdleAnimation(dt: number) {
    const t = this.actionTimer;

    this.heldAcorn.visible = false;
    this.flyingAcorn.visible = false;
    this.jawGroup.rotation.x = 0; // Mouth closed holding acorn

    // Restore baseline torso proportions & hide rotor disc
    this.torsoMesh.scale.set(1.05, 1.35, 0.95);
    this.bibMesh.scale.set(0.88, 1.25, 0.76);
    this.rotorDisc.visible = false;
    this.tailPivot.rotation.set(0, 0, 0);
    this.tailRotorGroup.rotation.set(0, 0, 0);

    // Cheeks are cute and puffed (storing acorns!)
    this.cheekL.scale.set(1.15, 1.05, 1.25);
    this.cheekR.scale.set(1.15, 1.05, 1.25);

    if (this.isClimbing && this.climbHeight > 0.3) {
      // Clinging alertly to the vertical tree trunk facing directly into the bark
      const trunkX = this.hasProps ? -0.74 : 0;
      const trunkZ = 0;
      const breath = Math.sin(t * 3.0) * 0.015;
      this.bodyGroup.position.set(trunkX, this.hasProps ? (this.climbHeight + breath) : breath, trunkZ);
      this.bodyGroup.rotation.order = 'YXZ';
      const yawAngle = this.hasProps ? Math.PI - 0.18 : -0.15;
      this.bodyGroup.rotation.set(0, yawAngle, 0);

      // Paws clinging firmly into bark
      this.armL.rotation.set(-0.35, -0.28, 0.95);
      this.armR.rotation.set(0.35, 0.28, 0.95);
      this.forearmL.rotation.set(0, 0, 0.25);
      this.forearmR.rotation.set(0, 0, 0.25);
      this.pawL.rotation.set(0, 0, -0.15);
      this.pawR.rotation.set(0, 0, -0.15);

      this.legL.rotation.set(-0.30, -0.20, -0.25);
      this.legR.rotation.set(0.30, 0.20, -0.25);
      this.footL.rotation.set(0.15, 0, 0.15);
      this.footR.rotation.set(-0.15, 0, 0.15);

      // Head alert scanning
      const headPan = Math.sin(t * 1.6) * 0.2;
      this.neckGroup.rotation.set(0, headPan, -0.22);
      this.headGroup.rotation.set(0, 0, 0);

      // Fluffy tail arched high over rump
      const tailSway = Math.sin(t * 2.2) * 0.12;
      this.updateTailPlume(tailSway, 0, true);
    } else {
      // Gentle breathing perched on mossy branch
      const breath = Math.sin(t * 3.2) * 0.02;
      this.bodyGroup.position.set(0, 0.42 + breath * 0.3, 0);
      this.bodyGroup.rotation.order = 'XYZ';
      this.bodyGroup.rotation.set(0, 0, -0.06 + Math.sin(t * 1.6) * 0.02);

      // Head alert tilts
      const headTilt = Math.sin(t * 1.2) * 0.08;
      this.neckGroup.rotation.set(0, headTilt * 1.5, headTilt * 0.5);

      // Front paws held cutely against chest
      this.armL.rotation.set(-0.25, -0.20, 0.85);
      this.armR.rotation.set(0.25, 0.20, 0.85);
      this.forearmL.rotation.set(0, -0.15, 0.80);
      this.forearmR.rotation.set(0, 0.15, 0.80);
      this.pawL.rotation.set(0, 0, 0.2);
      this.pawR.rotation.set(0, 0, 0.2);

      // Seated hind legs
      this.legL.rotation.set(0, 0, -0.08);
      this.legR.rotation.set(0, 0, -0.08);
      this.footL.rotation.set(0, 0, 0);
      this.footR.rotation.set(0, 0, 0);

      // Cute forward & backward tail bob
      const bob = Math.sin(t * 2.8) * 0.16 + Math.sin(t * 5.6) * 0.06;
      this.updateTailPlume(bob, breath, false);
    }
  }

  /**
   * Acorn Snipe (Emerged from Mouth!):
   * Phase 1 (0 to 0.30): "GULP / POP!" — Nutty's mouth opens, cheeks deflate, and the golden acorn pops out of his mouth into his paws!
   * Phase 2 (0.30 to 0.50): Windup — Nutty rears back on haunches, aiming forward, tail dips back to balance.
   * Phase 3 (0.50 to 0.75): Explosive Pitch — Thrusts arms forward, hurls acorn projectile screaming toward predator!
   * Phase 4 (0.75 to 1.35): Recovery — Follow-through, tail bobs back up, pops another acorn into his cheek pouch.
   */
  private updateThrowAnimation(dt: number) {
    const dur = this.actionDuration > 0 ? this.actionDuration : 1.35;
    const progress = clamp01(this.actionTimer / dur);

    if (progress < 0.28) {
      // Phase 1: Acorn pops out of mouth!
      const p1 = progress / 0.28;
      const mouthOpen = Math.sin(p1 * Math.PI) * 0.35;
      this.jawGroup.rotation.x = mouthOpen;

      // Cheeks deflate slightly as nut emerges
      this.cheekL.scale.set(lerp(1.25, 0.95, p1), 1.0, lerp(1.25, 0.95, p1));
      this.cheekR.scale.set(lerp(1.25, 0.95, p1), 1.0, lerp(1.25, 0.95, p1));

      // Acorn translates out from mouth (0.36, 0.46) down into paws (0.28, 0.1)
      this.heldAcorn.visible = true;
      this.flyingAcorn.visible = false;
      const acornX = lerp(0.36, 0.28, p1);
      const acornY = lerp(0.46, 0.12, p1);
      this.heldAcorn.position.set(acornX, acornY, 0);

      // Paws reach up to catch the acorn popping from mouth
      this.armL.rotation.set(-0.25, -0.15, lerp(1.1, 0.75, p1));
      this.armR.rotation.set(0.25, 0.15, lerp(1.1, 0.75, p1));
      this.forearmL.rotation.set(0, -0.15, lerp(1.1, 0.70, p1));
      this.forearmR.rotation.set(0, 0.15, lerp(1.1, 0.70, p1));
      this.pawL.rotation.set(0, 0, 0.20);
      this.pawR.rotation.set(0, 0, 0.20);

      this.updateTailPlume(0.1, 0);
    } else if (progress < 0.52) {
      // Phase 2: Windup rear back
      const p2 = (progress - 0.28) / 0.24;
      const easeW = Math.sin((p2 * Math.PI) / 2);

      this.jawGroup.rotation.x = 0; // Mouth closed
      this.bodyGroup.position.set(-easeW * 0.1, 0.42 + easeW * 0.08, 0);
      this.bodyGroup.rotation.z = -easeW * 0.32;
      this.neckGroup.rotation.z = easeW * 0.24;

      // Arms pull acorn back for the pitch
      this.armL.rotation.set(-0.35 * easeW, -0.20 * easeW, 0.75 - 0.35 * easeW);
      this.armR.rotation.set(0.35 * easeW, 0.20 * easeW, 0.75 - 0.35 * easeW);
      this.forearmL.rotation.set(0, 0, 0.70 + 0.35 * easeW);
      this.forearmR.rotation.set(0, 0, 0.70 + 0.35 * easeW);
      this.heldAcorn.position.set(0.28 - easeW * 0.08, 0.14 + easeW * 0.06, 0);

      this.heldAcorn.visible = true;
      this.flyingAcorn.visible = false;

      // Tail counter-balances backward
      this.updateTailPlume(-easeW * 0.55, 0);
    } else if (progress < 0.78) {
      // Phase 3: Forward Snipe Hurl!
      const p3 = (progress - 0.52) / 0.26;
      const snap = Math.sin((p3 * Math.PI) / 2);

      this.bodyGroup.position.set(lerp(-0.1, 0.14, snap), 0.42 - snap * 0.04, 0);
      this.bodyGroup.rotation.z = lerp(-0.32, 0.36, snap);
      this.neckGroup.rotation.z = lerp(0.24, -0.16, snap);

      // Arms thrust forward powerfully
      this.armL.rotation.set(-0.15, -0.10, 0.40 + 1.10 * snap);
      this.armR.rotation.set(0.15, 0.10, 0.40 + 1.10 * snap);
      this.forearmL.rotation.z = 1.05 - 0.75 * snap;
      this.forearmR.rotation.z = 1.05 - 0.75 * snap;

      // Flying projectile hurls forward!
      this.heldAcorn.visible = false;
      this.flyingAcorn.visible = true;
      const flyDist = p3 * 2.4;
      const flyHeight = Math.sin(p3 * Math.PI) * 0.35;
      this.flyingAcorn.position.set(0.42 + flyDist, 0.48 + flyHeight, 0);
      this.flyingAcorn.rotation.z += dt * 30.0;

      // Tail snaps forward to catch momentum
      this.updateTailPlume(lerp(-0.55, 0.65, snap), 0);
    } else {
      // Phase 4: Follow-through and reload cheek pouch
      const p4 = (progress - 0.78) / 0.22;
      const easeR = Math.sin((p4 * Math.PI) / 2);

      this.bodyGroup.position.set(lerp(0.14, 0, easeR), 0.42, 0);
      this.bodyGroup.rotation.z = lerp(0.36, -0.06, easeR);
      this.neckGroup.rotation.z = lerp(-0.16, 0, easeR);

      this.armL.rotation.set(lerp(-0.15, -0.25, easeR), -0.2, lerp(1.50, 0.85, easeR));
      this.armR.rotation.set(lerp(0.15, 0.25, easeR), 0.2, lerp(1.50, 0.85, easeR));
      this.forearmL.rotation.set(0, 0, lerp(0.30, 0.80, easeR));
      this.forearmR.rotation.set(0, 0, lerp(0.30, 0.80, easeR));

      this.flyingAcorn.visible = false;
      this.heldAcorn.visible = false;

      // Cheek pouch inflates again (ready with next acorn!)
      this.cheekL.scale.set(lerp(0.95, 1.15, easeR), 1.0, lerp(0.95, 1.25, easeR));
      this.cheekR.scale.set(lerp(0.95, 1.15, easeR), 1.0, lerp(0.95, 1.25, easeR));

      this.updateTailPlume(lerp(0.65, 0, easeR), 0);
    }
  }

  /**
   * Tree Trunk Climbing Kinematics:
   * Authentic squirrel tree-climbing vertical bounding gallop (hitch):
   * - Hunching and stretching spinal flexion/extension along the trunk cylinder.
   * - Forelimbs reach high and clutch bark circumference.
   * - Hind legs propel in energetic bounding hitches.
   * - Head-first descent for climbDown with reversed hind anchors and reaching front paws.
   * - Plush tail plumes proudly away from trunk as counterweight.
   */
  private updateClimbAnimation(dt: number, dir: 1 | -1) {
    this.scamperPhase += dt * 14.0;
    const phi = this.scamperPhase;
    const bound = Math.sin(phi);
    const hunch = (bound + 1) * 0.5; // 0 = full stretch, 1 = full hunch

    this.heldAcorn.visible = false;
    this.flyingAcorn.visible = false;
    this.jawGroup.rotation.x = 0; // Mouth closed holding acorns

    this.tailMesh.visible = true;
    this.twinRotorGroup.visible = false;
    this.rotorDisc.visible = false;
    this.tailRotorGroup.rotation.set(0, 0, 0);

    // Dynamic spinal deformation: torso stretches vertically when reaching, bunches when hitching
    const sx = lerp(0.88, 1.15, hunch);
    const sy = lerp(1.35, 1.05, hunch);
    const sz = lerp(0.90, 1.10, hunch);
    this.torsoMesh.scale.set(sx * 1.05, sy * 1.35, sz * 0.95);
    this.bibMesh.scale.set(sx * 0.88, sy * 1.25, sz * 0.76);

    // Bounding surge: rapid spring followed by momentary grip hitch
    const boundSurge = Math.max(0, bound);
    const speedFactor = 0.55 + boundSurge * 0.45;
    this.climbHeight = THREE.MathUtils.clamp(this.climbHeight + dir * dt * speedFactor, 0.35, 1.35);

    // Tree bark position: in viewer mode, attached to trunk at X = -0.74
    if (this.hasProps) {
      const trunkX = -0.74 + lerp(0, 0.04, hunch);
      const trunkZ = 0.0;
      this.bodyGroup.position.set(trunkX, this.climbHeight, trunkZ);
    } else {
      this.bodyGroup.position.set(lerp(0.02, 0.06, hunch), 0.32, 0);
    }

    this.bodyGroup.rotation.order = 'YXZ';

    if (dir > 0) {
      // CLIMB UP: Head points straight UP (+Y), belly flat into bark cylinder (+X local)
      const pitch = lerp(-0.12, 0.14, hunch); // Arches back slightly away from bark on hunch
      this.bodyGroup.rotation.set(0, 0, pitch);
      this.tailPivot.position.set(-0.20, 0.08, 0);
      this.tailPivot.rotation.set(0, 0, 0);

      // Forelimbs: reaching high up trunk bark during stretch, pulling during hunch
      const reachL = lerp(0.95, 0.45, hunch);
      const reachR = lerp(0.90, 0.40, (Math.sin(phi + 0.35) + 1) * 0.5);
      this.armL.rotation.set(-0.35, -0.28, reachL);
      this.armR.rotation.set(0.35, 0.28, reachR);
      this.forearmL.rotation.set(0, 0, 0.25);
      this.forearmR.rotation.set(0, 0, 0.25);
      this.pawL.rotation.set(0, 0, -0.15);
      this.pawR.rotation.set(0, 0, -0.15);

      // Hind legs: pushing off bark during stretch, hitching up under belly during hunch
      const hitchL = lerp(-0.45, 0.30, hunch);
      const hitchR = lerp(-0.40, 0.25, (Math.sin(phi + 0.35) + 1) * 0.5);
      this.legL.rotation.set(-0.30, -0.20, hitchL);
      this.legR.rotation.set(0.30, 0.20, hitchR);
      this.footL.rotation.set(0.15, 0, -hitchL * 0.4);
      this.footR.rotation.set(-0.15, 0, -hitchR * 0.4);

      // Head tilted up watching canopy above
      this.neckGroup.rotation.set(0, 0, -0.30 + Math.sin(phi) * 0.08);
      this.headGroup.rotation.set(0, 0, 0);

      // Tail: proud plume arching away from trunk, counterweighting the climb
      this.updateTailPlume(lerp(-0.12, 0.25, hunch), boundSurge * 0.06, true);
    } else {
      // CLIMB DOWN: HEAD-FIRST DESCENT!
      // Head points DOWN (-Y), belly flush into bark cylinder (+X local)!
      // Using order 'YXZ': rotate Y by Math.PI, Z by (Math.PI + pitch).
      // This flips the spine head-down without any sideways barrel-roll or skewed angle!
      const pitch = lerp(-0.08, 0.10, hunch);
      this.bodyGroup.rotation.set(0, Math.PI, Math.PI + pitch);

      // Tail MUST be 100% right-side up! In this head-down frame, rotating tailPivot
      // by Math.PI around Z restores its local +Y to WORLD UPWARDS, arching away into the canopy!
      this.tailPivot.position.set(-0.20, 0.08, 0);
      this.tailPivot.rotation.set(0, 0, Math.PI);

      // Hind legs (anchored high on trunk above body):
      const anchorL = lerp(-0.40, -0.10, hunch);
      const anchorR = lerp(-0.35, -0.05, (Math.sin(phi + 0.35) + 1) * 0.5);
      this.legL.rotation.set(-0.25, -0.18, anchorL);
      this.legR.rotation.set(0.25, 0.18, anchorR);
      this.footL.rotation.set(0.15, 0, 0.20);
      this.footR.rotation.set(-0.15, 0, 0.20);

      // Forelimbs: reaching downwards along bark to step down paw-over-paw (NO T-REX HANDS!):
      const stepL = lerp(0.85, 0.35, hunch);
      const stepR = lerp(0.80, 0.30, (Math.sin(phi + 0.35) + 1) * 0.5);
      this.armL.rotation.set(-0.25, -0.15, stepL);
      this.armR.rotation.set(0.25, 0.15, stepR);
      this.forearmL.rotation.set(0, 0, 0.30);
      this.forearmR.rotation.set(0, 0, 0.30);
      this.pawL.rotation.set(0, 0, -0.20);
      this.pawR.rotation.set(0, 0, -0.20);

      // Head tilted up relative to body (looking toward ground below)
      this.neckGroup.rotation.set(0, 0, -0.32 - Math.sin(phi) * 0.06);
      this.headGroup.rotation.set(0, 0, 0);

      // Tail: ALWAYS right-side up, arching high over the rump away from trunk into open air!
      this.updateTailPlume(lerp(0.15, -0.10, hunch), boundSurge * 0.06, true);
    }
  }

  /**
   * Quadruped Ground Scamper & Walk:
   * Authentic squirrel quadruped bounding gallop involving all 4 limbs:
   * - Horizontal spine parallel to ground (NO upright sitting, NO T-rex hands!)
   * - Front legs reach far forward, plant flat, and push back beneath chest.
   * - Hind legs kick back to drive the bound, then tuck completely forward under abdomen.
   * - Dynamic spinal flexion: stretches sleek in stride, arches into an energetic ball on hunch.
   */
  private updateScamperAnimation(dt: number) {
    const scamperRate = Math.max(8.0, this.speed * 14.0);
    this.scamperPhase += dt * scamperRate;
    const phi = this.scamperPhase;

    // Real squirrel bounding gait:
    // bound goes from -1 (full stretch/reach) to +1 (full hunch/tuck)
    const bound = Math.sin(phi);
    const hunch = (bound + 1) * 0.5; // 0 = full stretch, 1 = full hunch

    // 1. Dynamic spinal flexion & extension
    // Stretch: torso stretches long and sleek horizontally
    // Hunch: torso curls into an arched sphere
    const sx = lerp(1.30, 0.85, hunch);
    const sy = lerp(0.85, 1.30, hunch);
    const sz = lerp(0.88, 1.05, hunch);
    this.torsoMesh.scale.set(sx * 1.05, sy * 1.35, sz * 0.95);
    this.bibMesh.scale.set(sx * 0.88, sy * 1.25, sz * 0.76);

    // 2. Body Position & Pitch (GENUINE QUADRUPED SPINAL ALIGNMENT — HORIZONTAL SPINE):
    // Spine pitch is rotated around Z by ~ -1.42 to -1.18 rad (horizontal quadruped body!)
    // Stretch: body drops low (y ~ 0.44), spine completely flat and horizontal above ground!
    // Hunch: body vaults up (y ~ 0.54), arched high into the bound!
    const bodyY = lerp(0.44, 0.54, hunch);
    const bodyPitch = lerp(-1.42, -1.18, hunch);
    this.bodyGroup.position.set(0, bodyY, 0);
    this.bodyGroup.rotation.order = 'XYZ';
    this.bodyGroup.rotation.set(0, 0, bodyPitch);

    // 3. Head & Neck compensation:
    // Keeps eyes looking straight ahead in travel direction (+X)
    this.neckGroup.rotation.set(0, 0, -bodyPitch - 0.14);
    this.headGroup.rotation.set(0, 0, 0.05);

    // 4. Forelimbs (Full quadruped legs that step firmly on the ground — NO T-REX HANDS):
    // Stretch: Front legs reach far forward ahead of the chest, planting flat on the ground!
    // Hunch: Front legs push back beneath chest to support body while hind limbs swing through!
    const stepL = lerp(0.85, -0.30, hunch);
    const stepR = lerp(0.80, -0.25, (Math.sin(phi + 0.35) + 1) * 0.5);
    this.armL.rotation.set(-0.15, -0.10, stepL);
    this.armR.rotation.set(0.15, 0.10, stepR);
    this.forearmL.rotation.set(0, 0, lerp(0.35, 0.75, hunch));
    this.forearmR.rotation.set(0, 0, lerp(0.35, 0.75, hunch));
    this.pawL.rotation.set(0, 0, lerp(-0.25, 0.40, hunch));
    this.pawR.rotation.set(0, 0, lerp(-0.25, 0.40, hunch));

    // 5. Hindlimbs (Rear drive & forward tuck):
    // Stretch: Back legs kick straight out behind rump!
    // Hunch: Back legs swing all the way forward beneath abdomen, ready to launch next bound!
    const pushL = lerp(-0.55, 0.75, hunch);
    const pushR = lerp(-0.50, 0.70, (Math.sin(phi + 0.35) + 1) * 0.5);
    this.legL.rotation.set(-0.18, -0.10, pushL);
    this.legR.rotation.set(0.18, 0.10, pushR);
    this.footL.rotation.set(0.15, 0, lerp(0.35, -0.35, hunch));
    this.footR.rotation.set(-0.15, 0, lerp(0.35, -0.35, hunch));

    // 6. Tail Plume:
    // Counterbalances the gallop: streams low behind on stretch, whips high into S-curve on hunch
    const tailBob = lerp(-0.45, 0.40, hunch);
    const tailBounce = lerp(-0.15, 0.20, hunch);
    this.tailMesh.visible = true;
    this.twinRotorGroup.visible = false;
    this.rotorDisc.visible = false;
    this.tailPivot.position.set(-0.20, 0.08, 0);
    this.tailPivot.rotation.set(0, 0, 0);
    this.tailRotorGroup.rotation.set(0, 0, 0);
    this.updateTailPlume(tailBob, tailBounce, false);
  }

  /**
   * Helicopter Mode (Sonic / Tails style twin-propeller tail spin!):
   * - Shows authentic twin fluffy Tails propeller tails 180 deg opposite each other with white tips!
   * - Placed flat in the XZ rotor plane with amber/cream motion blur disc.
   * - Placed directly over Nutty's upper back like a helicopter lifting rotor!
   * - The twin tails spin rapidly at high speed (50 rad/s) around the propeller shaft axis like Tails from Sonic!
   * - Nutty hangs suspended beneath the rotor, limbs spread aerodynamically like a gliding squirrel.
   */
  private updateHelicopterAnimation(dt: number) {
    // Show twin propeller tails and rotor disc, hide single static tail
    this.tailMesh.visible = false;
    this.twinRotorGroup.visible = true;
    this.rotorDisc.visible = true;

    // Sleek aerodynamic torso
    this.torsoMesh.scale.set(1.10, 1.35, 0.90);
    this.bibMesh.scale.set(0.92, 1.25, 0.75);

    this.heldAcorn.visible = false;
    this.flyingAcorn.visible = false;
    this.jawGroup.rotation.x = 0.08; // Happy open mouth smile

    const t = this.actionTimer;
    // Gentle aerial wobble and drift
    const wobbleZ = Math.sin(t * 5.0) * 0.04;
    const wobbleX = Math.cos(t * 4.0) * 0.03;
    this.bodyGroup.position.set(0, 0.34 + Math.sin(t * 6.0) * 0.04, 0);
    this.bodyGroup.rotation.order = 'YXZ';
    this.bodyGroup.rotation.set(wobbleX, 0, -0.28 + wobbleZ);

    // Head tilted up looking forward happily
    this.neckGroup.rotation.set(0, 0, 0.36);
    this.headGroup.rotation.set(0, 0, 0.08);

    // Aerodynamic flight splay: all 4 limbs spread wide like a parachute / gliding squirrel
    this.armL.rotation.set(-0.45, -0.25, -0.30);
    this.armR.rotation.set(0.45, 0.25, -0.30);
    this.forearmL.rotation.set(0, 0, 0.35);
    this.forearmR.rotation.set(0, 0, 0.35);
    this.pawL.rotation.set(0, 0, 0.15);
    this.pawR.rotation.set(0, 0, 0.15);

    this.legL.rotation.set(-0.40, -0.20, 0.20);
    this.legR.rotation.set(0.40, 0.20, 0.20);
    this.footL.rotation.set(0.15, 0, 0.10);
    this.footR.rotation.set(-0.15, 0, 0.10);

    // TAILS FROM SONIC PROPELLER TAIL SPIN!
    // Rotor hub mounted right above upper back/shoulders like a true helicopter rotor!
    this.tailPivot.position.set(-0.06, 0.42, 0);
    this.tailPivot.rotation.order = 'ZYX';
    this.tailPivot.rotation.set(0, 0, 0.22); // Tilted slightly forward into flight direction

    // Rotate twin rotor tails + blur disc at high speed (50 rad/s) around the propeller shaft
    this.tailRotorGroup.rotation.y += dt * 50.0;
  }

  /**
   * Chitter & Warning Chatter.
   */
  private updateChatterAnimation(dt: number) {
    const ct = this.actionTimer / (this.actionDuration || 1.4);
    this.jawGroup.rotation.x = Math.abs(Math.sin(ct * Math.PI * 22.0)) * 0.22;
    const pawPat = Math.sin(ct * Math.PI * 20.0) * 0.14;
    this.armL.rotation.z = 0.4 + pawPat;
    this.armR.rotation.z = 0.4 - pawPat;
    this.headGroup.rotation.z = Math.sin(ct * Math.PI * 4.0) * 0.12;

    const tailBob = Math.sin(ct * Math.PI * 8.0) * 0.22;
    this.updateTailPlume(tailBob, 0);
  }

  /**
   * Synchronizes state from live 2D Aviary game simulation.
   */
  public syncFromGame(
    data: {
      x: number;
      y: number;
      vx?: number;
      vy?: number;
      facingLeft?: boolean;
      isThrowing?: boolean;
      isClimbingUp?: boolean;
      isClimbingDown?: boolean;
      isGliding?: boolean;
      targetX?: number;
      targetY?: number;
    },
    dt: number
  ) {
    if (data.facingLeft !== undefined) {
      this.setYaw(data.facingLeft ? Math.PI : 0);
    }

    if (data.isThrowing && this.action !== 'popAndThrow') {
      this.trigger('popAndThrow');
    } else if (data.isGliding) {
      if (this.action !== 'helicopter') {
        this.trigger('helicopter');
      }
      this.isClimbing = false;
      this.actionTimer = 0.5;
    } else if (data.isClimbingUp) {
      if (this.action !== 'climbUp') {
        this.trigger('climbUp');
      }
      this.isClimbing = true;
      this.actionTimer = 0.5;
    } else if (data.isClimbingDown) {
      if (this.action !== 'climbDown') {
        this.trigger('climbDown');
      }
      this.isClimbing = true;
      this.actionTimer = 0.5;
    } else if (data.vx !== undefined && Math.abs(data.vx) > 20 && this.action !== 'popAndThrow') {
      this.isClimbing = false;
      this.setSpeed(Math.min(1.8, Math.abs(data.vx) / 60));
    } else if (this.action !== 'popAndThrow') {
      this.setSpeed(0);
      if (data.isClimbingUp || data.isClimbingDown || data.isGliding) {
        // Active climbing or gliding
      } else {
        this.isClimbing = false;
        if (this.action === 'climbUp' || this.action === 'climbDown' || this.action === 'scamper' || this.action === 'helicopter') {
          this.action = 'idle';
          this.tailPivot.position.set(-0.20, 0.08, 0);
          this.tailPivot.rotation.set(0, 0, 0);
          this.tailRotorGroup.rotation.set(0, 0, 0);
          this.rotorDisc.visible = false;
          this.twinRotorGroup.visible = false;
          this.tailMesh.visible = true;
        }
      }
    }

    this.update(dt);
  }
}
