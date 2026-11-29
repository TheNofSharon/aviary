import * as THREE from 'three';

export type WoodpeckerAction = 'idle' | 'drum' | 'hitchUp' | 'hitchDown' | 'chipCavity' | 'seedShower' | 'call';

export interface WoodpeckerPalette {
  mantle: number;       // Glossy obsidian black
  mantleDark: number;   // Deep charcoal
  whiteMark: number;    // Crisp snowy white markings
  crimsonCrest: number; // Brilliant flaming scarlet red
  crimsonNape: number;  // Rich dark scarlet
  beak: number;         // Chisel slate gray
  beakTip: number;      // Hardened beak tip
  feet: number;         // Scaly olive gray
  claws: number;        // Sharp dark horn
  eyeIris: number;      // Bright amber gold
  eyePupil: number;     // Jet black
  woodChip: number;     // Pale cedar sawdust
}

export const WOODPECKER_PALETTES: Record<string, WoodpeckerPalette> = {
  pip: {
    mantle: 0x18181b,       // Jet obsidian
    mantleDark: 0x09090b,   // Deep shadow
    whiteMark: 0xfafafa,    // Pure snow white
    crimsonCrest: 0xef4444, // Flaming red crest
    crimsonNape: 0xb91c1c,  // Deep ruby crimson
    beak: 0x64748b,         // Chisel slate
    beakTip: 0x334155,      // Charcoal hardened tip
    feet: 0x52525b,         // Olive gray zygodactyl
    claws: 0x18181b,        // Jet claws
    eyeIris: 0xf59e0b,      // Amber iris
    eyePupil: 0x000000,     // Glossy pupil
    woodChip: 0xd97706,     // Amber cedar chips
  },
  pileated: {
    mantle: 0x1c1917,
    mantleDark: 0x0c0a09,
    whiteMark: 0xffffff,
    crimsonCrest: 0xdc2626,
    crimsonNape: 0x991b1b,
    beak: 0x78716c,
    beakTip: 0x292524,
    feet: 0x57534e,
    claws: 0x1c1917,
    eyeIris: 0xfacc15,
    eyePupil: 0x000000,
    woodChip: 0xb45309,
  },
};

export interface WoodpeckerOptions {
  palette?: string | WoodpeckerPalette;
  scale?: number;
  props?: boolean;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Procedural Real 3D Woodpecker (Pip - The Canopy Drummer):
 * - Anatomically authentic Pileated / Great Spotted Woodpecker architecture.
 * - Dynamic flaring crimson crest (mohawk) with articulated tufts.
 * - Heavy chisel-like beak with shock-absorbing skull articulation.
 * - Zygodactyl climbing feet clamping vertical bark.
 * - Stiff spine-tipped tail acting as a rigid tripod support prop.
 * - Blinding high-frequency head drumming kinematics (18 Hz).
 * - Procedural flying woodchip and sawdust splinter bursts.
 */
export class Woodpecker3D {
  public group: THREE.Group;
  public mainGroup: THREE.Group;
  public bodyGroup!: THREE.Group;
  public torsoMesh!: THREE.Mesh;
  public breastMesh!: THREE.Mesh;
  public neckGroup!: THREE.Group;
  public headGroup!: THREE.Group;
  public crestGroup!: THREE.Group;
  public crestFrontMesh!: THREE.Mesh;
  public crestMidMesh!: THREE.Mesh;
  public crestRearMesh!: THREE.Mesh;
  public beakGroup!: THREE.Group;
  public beakUpperMesh!: THREE.Mesh;
  public beakLowerGroup!: THREE.Group;
  public beakLowerMesh!: THREE.Mesh;
  public eyeLMesh!: THREE.Mesh;
  public eyeRMesh!: THREE.Mesh;
  public wingLGroup!: THREE.Group;
  public wingRGroup!: THREE.Group;
  public wingLMesh!: THREE.Mesh;
  public wingRMesh!: THREE.Mesh;
  public legLGroup!: THREE.Group;
  public legRGroup!: THREE.Group;
  public tailGroup!: THREE.Group;
  public tailPropMesh!: THREE.Mesh;

  // Woodchip particles
  public woodChipsGroup!: THREE.Group;
  private woodChipMeshes: { mesh: THREE.Mesh; vel: THREE.Vector3; rotSpeed: THREE.Vector3; life: number }[] = [];

  // Cavity prop
  public cavityMesh?: THREE.Mesh;

  public action: WoodpeckerAction = 'idle';
  public actionTimer = 0;
  public actionDuration = 0;
  public speed = 0;
  public trunkY = 0.85;

  private pal: WoodpeckerPalette;
  private targetYaw = 0;
  private currentYaw = 0;
  private drumPhase = 0;
  private hitchPhase = 0;
  private blinkTimer = 2.4;
  private hasProps: boolean;

  constructor(options: WoodpeckerOptions = {}) {
    this.hasProps = options.props ?? false;
    if (typeof options.palette === 'object') {
      this.pal = options.palette;
    } else {
      this.pal = WOODPECKER_PALETTES[options.palette ?? 'pip'] ?? WOODPECKER_PALETTES.pip;
    }

    this.group = new THREE.Group();
    this.group.name = 'Woodpecker3D_Root';

    this.mainGroup = new THREE.Group();
    this.mainGroup.name = 'Woodpecker3D_Main';
    this.group.add(this.mainGroup);

    const s = options.scale ?? 1.0;
    this.group.scale.setScalar(s);

    this.buildSkeleton();

    if (this.hasProps) {
      this.buildWoodlandProps();
    }
  }

  private buildSkeleton() {
    const matMantle = new THREE.MeshStandardMaterial({ color: this.pal.mantle, roughness: 0.55, metalness: 0.1 });
    const matMantleDark = new THREE.MeshStandardMaterial({ color: this.pal.mantleDark, roughness: 0.65 });
    const matWhite = new THREE.MeshStandardMaterial({ color: this.pal.whiteMark, roughness: 0.75 });
    const matCrest = new THREE.MeshStandardMaterial({ color: this.pal.crimsonCrest, roughness: 0.45, metalness: 0.05 });
    const matCrestDark = new THREE.MeshStandardMaterial({ color: this.pal.crimsonNape, roughness: 0.55 });
    const matBeak = new THREE.MeshStandardMaterial({ color: this.pal.beak, roughness: 0.35, metalness: 0.25 });
    const matBeakTip = new THREE.MeshStandardMaterial({ color: this.pal.beakTip, roughness: 0.25, metalness: 0.35 });
    const matFeet = new THREE.MeshStandardMaterial({ color: this.pal.feet, roughness: 0.8 });
    const matClaws = new THREE.MeshStandardMaterial({ color: this.pal.claws, roughness: 0.3, metalness: 0.1 });
    const matEye = new THREE.MeshStandardMaterial({ color: this.pal.eyeIris, roughness: 0.05, metalness: 0.2 });
    const matPupil = new THREE.MeshBasicMaterial({ color: this.pal.eyePupil });
    const matWood = new THREE.MeshStandardMaterial({ color: this.pal.woodChip, roughness: 0.9 });

    // Main Body Pivot (attached against vertical tree bark at trunk contact)
    this.bodyGroup = new THREE.Group();
    this.bodyGroup.name = 'Woodpecker_Body';
    this.bodyGroup.position.set(0, 0.42, 0);
    this.mainGroup.add(this.bodyGroup);

    // 1. Torso: sleek, muscular, upright climbing teardrop egg
    const torsoGeo = new THREE.SphereGeometry(0.24, 22, 18);
    torsoGeo.scale(0.85, 1.45, 0.80);
    this.torsoMesh = new THREE.Mesh(torsoGeo, matMantle);
    this.torsoMesh.position.set(0, 0.06, 0);
    this.torsoMesh.rotation.z = -0.15; // Climber vertical inclination
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.bodyGroup.add(this.torsoMesh);

    // Snowy white breast & underbelly plate
    const breastGeo = new THREE.SphereGeometry(0.20, 20, 16);
    breastGeo.scale(0.75, 1.35, 0.65);
    this.breastMesh = new THREE.Mesh(breastGeo, matWhite);
    this.breastMesh.position.set(0.08, 0.06, 0);
    this.breastMesh.rotation.z = -0.18;
    this.bodyGroup.add(this.breastMesh);

    // 2. Heavy Shock-Absorbing Neck & Cranium
    this.neckGroup = new THREE.Group();
    this.neckGroup.name = 'Woodpecker_Neck';
    this.neckGroup.position.set(0.10, 0.36, 0);
    this.bodyGroup.add(this.neckGroup);

    this.headGroup = new THREE.Group();
    this.headGroup.name = 'Woodpecker_Head';
    this.neckGroup.add(this.headGroup);

    // Skull: streamlined, shock-cushioned
    const skullGeo = new THREE.SphereGeometry(0.18, 20, 16);
    skullGeo.scale(1.15, 0.95, 0.85);
    const skullMesh = new THREE.Mesh(skullGeo, matMantle);
    skullMesh.position.set(0.04, 0.06, 0);
    skullMesh.castShadow = true;
    this.headGroup.add(skullMesh);

    // Bold snowy-white facial stripes (cheek & supercilium patches)
    const stripeGeo = new THREE.CapsuleGeometry(0.026, 0.22, 6, 10);
    stripeGeo.rotateZ(Math.PI / 2);
    stripeGeo.scale(1.0, 0.88, 3.2);
    const stripeMesh = new THREE.Mesh(stripeGeo, matWhite);
    stripeMesh.position.set(0.05, 0.05, 0);
    stripeMesh.rotation.z = -0.12;
    this.headGroup.add(stripeMesh);

    const throatGeo = new THREE.SphereGeometry(0.10, 12, 10);
    throatGeo.scale(0.9, 0.8, 0.6);
    const throatMesh = new THREE.Mesh(throatGeo, matWhite);
    throatMesh.position.set(0.10, -0.04, 0);
    this.headGroup.add(throatMesh);

    // 3. Iconic Flaming Crimson Scarlet Crest (Dynamic feathered mohawk!)
    this.crestGroup = new THREE.Group();
    this.crestGroup.name = 'Woodpecker_Crest';
    this.crestGroup.position.set(-0.02, 0.14, 0);
    this.headGroup.add(this.crestGroup);

    // Front crest plume: sweeping back and up from forehead
    const cfGeo = new THREE.SphereGeometry(0.10, 16, 12);
    cfGeo.scale(0.55, 1.45, 0.45);
    this.crestFrontMesh = new THREE.Mesh(cfGeo, matCrest);
    this.crestFrontMesh.position.set(0.04, 0.08, 0);
    this.crestFrontMesh.rotation.z = -0.55;
    this.crestFrontMesh.castShadow = true;
    this.crestGroup.add(this.crestFrontMesh);

    // Tall mid crest crown: majestic flaming peak
    const cmGeo = new THREE.SphereGeometry(0.11, 16, 12);
    cmGeo.scale(0.60, 1.85, 0.45);
    this.crestMidMesh = new THREE.Mesh(cmGeo, matCrest);
    this.crestMidMesh.position.set(-0.04, 0.12, 0);
    this.crestMidMesh.rotation.z = -0.85;
    this.crestMidMesh.castShadow = true;
    this.crestGroup.add(this.crestMidMesh);

    // Rear crest plume: sleek ruby nape feathers
    const crGeo = new THREE.SphereGeometry(0.09, 14, 10);
    crGeo.scale(0.55, 1.40, 0.42);
    this.crestRearMesh = new THREE.Mesh(crGeo, matCrestDark);
    this.crestRearMesh.position.set(-0.10, 0.06, 0);
    this.crestRearMesh.rotation.z = -1.15;
    this.crestRearMesh.castShadow = true;
    this.crestGroup.add(this.crestRearMesh);

    // 4. Heavy Chisel Beak
    this.beakGroup = new THREE.Group();
    this.beakGroup.name = 'Woodpecker_Beak';
    this.beakGroup.position.set(0.18, 0.05, 0);
    this.headGroup.add(this.beakGroup);

    // Upper chisel mandibles
    const bkUpperGeo = new THREE.ConeGeometry(0.052, 0.36, 12);
    bkUpperGeo.rotateZ(-Math.PI * 0.5);
    bkUpperGeo.scale(1.0, 0.75, 0.85);
    this.beakUpperMesh = new THREE.Mesh(bkUpperGeo, matBeak);
    this.beakUpperMesh.position.set(0.16, 0.015, 0);
    this.beakUpperMesh.castShadow = true;
    this.beakGroup.add(this.beakUpperMesh);

    // Lower mandible with articulated jaw hinge
    this.beakLowerGroup = new THREE.Group();
    this.beakLowerGroup.name = 'Woodpecker_BeakLower';
    this.beakLowerGroup.position.set(0.04, -0.015, 0);
    this.beakGroup.add(this.beakLowerGroup);

    const bkLowerGeo = new THREE.ConeGeometry(0.046, 0.34, 12);
    bkLowerGeo.rotateZ(-Math.PI * 0.5);
    bkLowerGeo.scale(1.0, 0.65, 0.75);
    this.beakLowerMesh = new THREE.Mesh(bkLowerGeo, matBeakTip);
    this.beakLowerMesh.position.set(0.11, 0, 0);
    this.beakLowerGroup.add(this.beakLowerMesh);

    // Hardened chisel tip cap
    const bkTipGeo = new THREE.ConeGeometry(0.022, 0.10, 8);
    bkTipGeo.rotateZ(-Math.PI * 0.5);
    const bkTipMesh = new THREE.Mesh(bkTipGeo, matBeakTip);
    bkTipMesh.position.set(0.33, 0.005, 0);
    this.beakGroup.add(bkTipMesh);

    // White facial stripes and red/black malar accents
    for (const [side, zPos] of [
      [-1, -0.09],
      [1, 0.09],
    ] as const) {
      // White cheek slash
      const cheekGeo = new THREE.SphereGeometry(0.08, 12, 10);
      cheekGeo.scale(1.3, 0.45, 0.35);
      const cheek = new THREE.Mesh(cheekGeo, matWhite);
      cheek.position.set(0.05, 0.02, zPos);
      cheek.rotation.z = -0.15;
      this.headGroup.add(cheek);

      // White supercilium eyebrow
      const browGeo = new THREE.SphereGeometry(0.07, 10, 8);
      browGeo.scale(1.4, 0.30, 0.25);
      const brow = new THREE.Mesh(browGeo, matWhite);
      brow.position.set(0.06, 0.11, zPos * 0.95);
      brow.rotation.z = -0.22;
      this.headGroup.add(brow);

      // Scarlet malar whisker stripe
      const malarGeo = new THREE.SphereGeometry(0.05, 8, 6);
      malarGeo.scale(1.2, 0.30, 0.25);
      const malar = new THREE.Mesh(malarGeo, matCrest);
      malar.position.set(0.08, -0.02, zPos);
      this.headGroup.add(malar);
    }

    // 5. Piercing Eyes with Cornea Catchlights
    const eyeGeo = new THREE.SphereGeometry(0.038, 14, 12);
    const pupilGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const catchGeo = new THREE.SphereGeometry(0.009, 8, 8);
    const matCatch = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const [side, zPos] of [
      ['L', -0.11],
      ['R', 0.11],
    ] as const) {
      const eyePivot = new THREE.Group();
      eyePivot.position.set(0.11, 0.08, zPos);

      const iris = new THREE.Mesh(eyeGeo, matEye);
      iris.scale.set(0.8, 1.0, 1.0);
      eyePivot.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, matPupil);
      pupil.position.set(0.016, 0, 0);
      eyePivot.add(pupil);

      const catchlight = new THREE.Mesh(catchGeo, matCatch);
      catchlight.position.set(0.026, 0.012, 0.01 * (side === 'L' ? -1 : 1));
      eyePivot.add(catchlight);

      this.headGroup.add(eyePivot);
      if (side === 'L') this.eyeLMesh = iris;
      else this.eyeRMesh = iris;
    }

    // 6. Dual Folded / Spreading Wings with White Barred Flight Feathers
    this.wingLGroup = new THREE.Group();
    this.wingLGroup.name = 'Woodpecker_WingL';
    this.wingLGroup.position.set(-0.02, 0.20, -0.16);
    this.bodyGroup.add(this.wingLGroup);

    this.wingRGroup = new THREE.Group();
    this.wingRGroup.name = 'Woodpecker_WingR';
    this.wingRGroup.position.set(-0.02, 0.20, 0.16);
    this.bodyGroup.add(this.wingRGroup);

    for (const [wingGrp, side] of [
      [this.wingLGroup, -1],
      [this.wingRGroup, 1],
    ] as const) {
      const wMainGeo = new THREE.ConeGeometry(0.16, 0.62, 12);
      wMainGeo.rotateZ(2.4);
      wMainGeo.scale(0.85, 1.25, 0.35);
      const wMesh = new THREE.Mesh(wMainGeo, matMantleDark);
      wMesh.position.set(-0.16, -0.18, 0);
      wMesh.castShadow = true;
      wingGrp.add(wMesh);

      // White barred check stripes on primary coverts
      for (let b = 0; b < 3; b++) {
        const barGeo = new THREE.CapsuleGeometry(0.015, 0.055, 4, 8);
        const barMesh = new THREE.Mesh(barGeo, matWhite);
        barMesh.position.set(-0.10 - b * 0.08, -0.12 - b * 0.08, side * 0.025);
        barMesh.rotation.z = 0.6;
        wingGrp.add(barMesh);
      }

      if (side === -1) this.wingLMesh = wMesh;
      else this.wingRMesh = wMesh;
    }

    // 7. Zygodactyl Tree-Climbing Feet & Claws (2 forward, 2 rear)
    this.legLGroup = new THREE.Group();
    this.legLGroup.name = 'Woodpecker_LegL';
    this.legLGroup.position.set(0.04, -0.12, -0.12);
    this.bodyGroup.add(this.legLGroup);

    this.legRGroup = new THREE.Group();
    this.legRGroup.name = 'Woodpecker_LegR';
    this.legRGroup.position.set(0.04, -0.12, 0.12);
    this.bodyGroup.add(this.legRGroup);

    for (const [legGrp, side] of [
      [this.legLGroup, -1],
      [this.legRGroup, 1],
    ] as const) {
      const tarsusGeo = new THREE.CylinderGeometry(0.025, 0.022, 0.18, 8);
      tarsusGeo.rotateZ(-0.4);
      const tarsus = new THREE.Mesh(tarsusGeo, matFeet);
      tarsus.position.set(0.05, -0.06, 0);
      legGrp.add(tarsus);

      // Zygodactyl toe hub
      const hubGeo = new THREE.SphereGeometry(0.035, 8, 8);
      const hub = new THREE.Mesh(hubGeo, matFeet);
      hub.position.set(0.11, -0.12, 0);
      legGrp.add(hub);

      // 2 Forward toes (clamping up/forward into bark)
      for (const toeAngle of [-0.3, 0.3]) {
        const toeGeo = new THREE.CylinderGeometry(0.015, 0.012, 0.12, 6);
        toeGeo.rotateZ(-Math.PI * 0.5 + toeAngle);
        const toe = new THREE.Mesh(toeGeo, matFeet);
        toe.position.set(0.16, -0.10, toeAngle * 0.05);
        legGrp.add(toe);

        const clawGeo = new THREE.ConeGeometry(0.012, 0.045, 6);
        clawGeo.rotateZ(-1.8 + toeAngle);
        const claw = new THREE.Mesh(clawGeo, matClaws);
        claw.position.set(0.22, -0.10, toeAngle * 0.05);
        legGrp.add(claw);
      }

      // 2 Rear toes (clamping down/backward for stability)
      for (const rearAngle of [-0.25, 0.25]) {
        const rToeGeo = new THREE.CylinderGeometry(0.015, 0.012, 0.11, 6);
        rToeGeo.rotateZ(Math.PI * 0.5 + rearAngle);
        const rToe = new THREE.Mesh(rToeGeo, matFeet);
        rToe.position.set(0.06, -0.14, rearAngle * 0.04);
        legGrp.add(rToe);

        const rClawGeo = new THREE.ConeGeometry(0.012, 0.042, 6);
        rClawGeo.rotateZ(1.8 + rearAngle);
        const rClaw = new THREE.Mesh(rClawGeo, matClaws);
        rClaw.position.set(0.01, -0.15, rearAngle * 0.04);
        legGrp.add(rClaw);
      }
    }

    // 8. Stiff Spine-Tipped Prop Tail (Tripod Bark Stabilizer!)
    this.tailGroup = new THREE.Group();
    this.tailGroup.name = 'Woodpecker_TailProp';
    this.tailGroup.position.set(-0.16, -0.14, 0);
    this.bodyGroup.add(this.tailGroup);

    // Central rigid retrices wedge that braces directly into tree bark
    const tailGeo = new THREE.ConeGeometry(0.14, 0.45, 8);
    tailGeo.rotateZ(2.55);
    tailGeo.scale(0.85, 1.4, 0.25);
    this.tailPropMesh = new THREE.Mesh(tailGeo, matMantleDark);
    this.tailPropMesh.position.set(-0.12, -0.18, 0);
    this.tailPropMesh.castShadow = true;
    this.tailGroup.add(this.tailPropMesh);

    // Stiff pointed spine quills
    for (const qz of [-0.04, 0.04]) {
      const spineGeo = new THREE.ConeGeometry(0.02, 0.16, 6);
      spineGeo.rotateZ(2.6);
      const spine = new THREE.Mesh(spineGeo, matClaws);
      spine.position.set(-0.24, -0.32, qz);
      this.tailGroup.add(spine);
    }

    // 9. Procedural Woodchip Particle Emitter Group
    this.woodChipsGroup = new THREE.Group();
    this.woodChipsGroup.name = 'Woodpecker_WoodChips';
    this.mainGroup.add(this.woodChipsGroup);

    for (let i = 0; i < 18; i++) {
      const chipGeo = new THREE.BoxGeometry(0.022 + Math.random() * 0.02, 0.018 + Math.random() * 0.015, 0.015);
      const chipMesh = new THREE.Mesh(chipGeo, matWood);
      chipMesh.visible = false;
      this.woodChipsGroup.add(chipMesh);
      this.woodChipMeshes.push({
        mesh: chipMesh,
        vel: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        life: 0,
      });
    }
  }

  /**
   * Spawns flying cedar splinters and woodchips from bill impact.
   */
  public burstWoodchips(count = 5) {
    const origin = new THREE.Vector3(0.36, 0.50, 0);
    let spawned = 0;
    for (const item of this.woodChipMeshes) {
      if (item.life <= 0) {
        item.mesh.position.copy(origin);
        item.mesh.visible = true;
        item.vel.set(
          -0.8 - Math.random() * 1.5,
          0.8 + Math.random() * 1.8,
          (Math.random() - 0.5) * 2.2
        );
        item.rotSpeed.set(
          (Math.random() - 0.5) * 25,
          (Math.random() - 0.5) * 25,
          (Math.random() - 0.5) * 25
        );
        item.life = 0.45 + Math.random() * 0.35;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateWoodchips(dt: number) {
    for (const item of this.woodChipMeshes) {
      if (item.life > 0) {
        item.life -= dt;
        item.vel.y -= 9.8 * dt; // Gravity
        item.mesh.position.addScaledVector(item.vel, dt);
        item.mesh.rotation.x += item.rotSpeed.x * dt;
        item.mesh.rotation.y += item.rotSpeed.y * dt;
        item.mesh.rotation.z += item.rotSpeed.z * dt;
        if (item.life <= 0) {
          item.mesh.visible = false;
        }
      }
    }
  }

  /**
   * Builds an oak tree trunk prop with an excavated cavity for the 3D viewer.
   */
  private buildWoodlandProps() {
    const propGroup = new THREE.Group();
    propGroup.name = 'Woodpecker_OakTrunk';

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.95 });
    const woodCoreMat = new THREE.MeshStandardMaterial({ color: 0x271408, roughness: 0.90 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a2e, roughness: 0.85 });

    // Vertical oak tree trunk
    const trunkGeo = new THREE.CylinderGeometry(0.48, 0.56, 5.8, 16);
    const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
    trunkMesh.position.set(0.85, 1.8, 0);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    propGroup.add(trunkMesh);

    // Excavated tree-hollow roost cavity opening
    const cavityRimGeo = new THREE.TorusGeometry(0.24, 0.05, 12, 16);
    cavityRimGeo.rotateY(Math.PI * 0.5);
    const cavityRim = new THREE.Mesh(cavityRimGeo, barkMat);
    cavityRim.position.set(0.38, 0.85, 0);
    propGroup.add(cavityRim);

    const cavityHollowGeo = new THREE.SphereGeometry(0.22, 14, 12);
    cavityHollowGeo.scale(1.2, 1.5, 1.0);
    this.cavityMesh = new THREE.Mesh(cavityHollowGeo, woodCoreMat);
    this.cavityMesh.position.set(0.55, 0.85, 0);
    propGroup.add(this.cavityMesh);

    // Overhead canopy foliage bough
    const crownGeo = new THREE.SphereGeometry(1.2, 12, 10);
    crownGeo.scale(1.8, 0.7, 1.4);
    const crownMesh = new THREE.Mesh(crownGeo, leafMat);
    crownMesh.position.set(0.8, 3.6, 0);
    propGroup.add(crownMesh);

    this.group.add(propGroup);
  }

  // ========================================================
  // KINEMATICS & WOODPECKER BEHAVIORS
  // ========================================================

  public trigger(action: WoodpeckerAction) {
    this.action = action;
    this.actionTimer = 0;

    if (action === 'drum') {
      this.actionDuration = 1.8;
      this.speed = 0;
    } else if (action === 'chipCavity') {
      this.actionDuration = 3.2;
      this.speed = 0;
    } else if (action === 'hitchUp') {
      this.actionDuration = 1.2;
      this.speed = 0.5;
    } else if (action === 'hitchDown') {
      this.actionDuration = 1.2;
      this.speed = -0.5;
    } else if (action === 'seedShower') {
      this.actionDuration = 2.4;
      this.speed = 0;
    } else if (action === 'call') {
      this.actionDuration = 2.0;
      this.speed = 0;
    } else {
      this.actionDuration = 0;
      this.speed = 0;
    }
  }

  public setYaw(rad: number) {
    this.targetYaw = rad;
  }

  public setSpeed(v: number) {
    this.speed = v;
    if (Math.abs(v) > 0.05 && this.action === 'idle') {
      this.action = v > 0 ? 'hitchUp' : 'hitchDown';
    } else if (Math.abs(v) <= 0.05 && (this.action === 'hitchUp' || this.action === 'hitchDown')) {
      this.action = 'idle';
    }
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.1);
    this.actionTimer += clampedDt;

    // Smooth yaw rotation
    this.currentYaw = lerp(this.currentYaw, this.targetYaw, clampedDt * 10.0);
    this.mainGroup.rotation.y = this.currentYaw;

    // Blink timer
    this.blinkTimer -= clampedDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.0 + Math.random() * 3.0;
    }
    const blinkPhase = this.blinkTimer < 0.14 ? Math.sin((this.blinkTimer / 0.14) * Math.PI) : 0;
    const eyeScaleY = 1.0 - blinkPhase * 0.85;
    this.eyeLMesh.scale.y = eyeScaleY;
    this.eyeRMesh.scale.y = eyeScaleY;

    // Dispatch active animation
    switch (this.action) {
      case 'drum':
        this.updateDrumAnimation(clampedDt);
        break;
      case 'chipCavity':
        this.updateChipCavityAnimation(clampedDt);
        break;
      case 'hitchUp':
        this.updateHitchAnimation(clampedDt, 1);
        break;
      case 'hitchDown':
        this.updateHitchAnimation(clampedDt, -1);
        break;
      case 'seedShower':
        this.updateSeedShowerAnimation(clampedDt);
        break;
      case 'call':
        this.updateCallAnimation(clampedDt);
        break;
      default:
        this.updateIdleAnimation(clampedDt);
        break;
    }

    // Woodchips physics
    this.updateWoodchips(clampedDt);

    // Action completion check
    if (this.actionDuration > 0 && this.actionTimer >= this.actionDuration) {
      this.action = 'idle';
      this.actionDuration = 0;
    }
  }

  /**
   * 1. Idle: Alertly clamped to vertical tree bark.
   * Tail firmly braced against the trunk, head scanning side to side, flared crest.
   */
  private updateIdleAnimation(dt: number) {
    const t = this.actionTimer;
    const breath = Math.sin(t * 2.8) * 0.015;

    // Clamped firmly against vertical trunk
    this.bodyGroup.position.set(-0.16, 0.42 + breath, 0);
    this.bodyGroup.rotation.order = 'YXZ';
    this.bodyGroup.rotation.set(0, 0, -0.12 + Math.sin(t * 1.5) * 0.02);

    // Stiff prop tail pressed firmly into bark
    this.tailGroup.rotation.set(0, 0, -0.22);

    // Head alert darting
    const headTwitch = Math.sin(t * 1.8) > 0.7 ? Math.sin(t * 12.0) * 0.18 : 0;
    this.neckGroup.rotation.set(0, headTwitch, 0.08);
    this.headGroup.rotation.set(0, 0, 0);

    // Beak closed
    this.beakLowerGroup.rotation.z = 0;

    // Wings resting folded against flanks
    this.wingLGroup.rotation.set(0.05, 0.02, 0);
    this.wingRGroup.rotation.set(-0.05, -0.02, 0);

    // Feet gripping bark firmly
    this.legLGroup.rotation.set(-0.15, 0, 0);
    this.legRGroup.rotation.set(0.15, 0, 0);

    // Crest relaxed yet perky
    this.crestGroup.rotation.z = 0.05 + Math.sin(t * 2.0) * 0.04;
    this.crestGroup.scale.set(1.0, 1.0, 1.0);
  }

  /**
   * 2. Rapid Jackhammer Canopy Drumming (18 Hz impact frequency!):
   * Powerful rhythmic strikes, neck drives forward like a piston, crest flaring back.
   * Produces authentic woodpecker drum roll.
   */
  private updateDrumAnimation(dt: number) {
    this.drumPhase += dt * 38.0; // ~19 Hz impact frequency!
    const phi = this.drumPhase;

    // Rapid piston motion: 0 = retracted windup, 1 = maximum wood impact slam!
    const strike = (Math.sin(phi) + 1) * 0.5;
    const impact = Math.pow(strike, 4.0); // Sharp impulsive slam!

    // Neck drives head forward into bark (+X)
    const neckX = lerp(0.06, 0.16, impact);
    const neckPitch = lerp(-0.06, 0.25, impact);
    this.neckGroup.position.set(neckX, 0.36 - impact * 0.02, 0);
    this.neckGroup.rotation.set(0, 0, neckPitch);

    // Head angles beak directly perpendicular into bark
    this.headGroup.rotation.set(0, 0, -neckPitch * 0.40);

    // Slight recoil bounce on torso and tail tripod
    this.bodyGroup.position.set(-0.16 - impact * 0.02, 0.42, 0);
    this.tailGroup.rotation.set(0, 0, -0.28 - impact * 0.08); // Tail presses harder to absorb recoil!

    // Crest fans out into an energetic mohawk during drumming!
    this.crestGroup.scale.set(1.15, 1.30 + impact * 0.20, 1.15);
    this.crestGroup.rotation.z = -0.25 - impact * 0.15;

    // Trigger woodchips on impact peaks
    if (impact > 0.88 && Math.random() < 0.45) {
      this.burstWoodchips(2);
    }
  }

  /**
   * 3. Deep Cavity Chipping Excavation:
   * Slower, heavy structural chiseling where Pip digs out his tree-hollow roost!
   */
  private updateChipCavityAnimation(dt: number) {
    this.drumPhase += dt * 14.0; // Slower, deeper structural chops
    const phi = this.drumPhase;

    const heave = (Math.sin(phi) + 1) * 0.5;
    const chop = Math.pow(heave, 3.5);

    this.bodyGroup.position.set(-0.16 - chop * 0.02, 0.42, 0);
    this.neckGroup.position.set(lerp(0.04, 0.18, chop), 0.36 - chop * 0.03, 0);
    this.neckGroup.rotation.set(0, 0, lerp(-0.15, 0.35, chop));

    this.beakLowerGroup.rotation.z = -chop * 0.12; // Beak parts slightly on chop

    // Tail acts as deep anchor
    this.tailGroup.rotation.set(0, 0, -0.32 - chop * 0.10);

    // Heavy woodchip bursts
    if (chop > 0.85 && Math.random() < 0.60) {
      this.burstWoodchips(4);
    }
  }

  /**
   * 4. Vertical Tree Trunk Hitching (Jerky vertical hopping up/down the bark):
   * Both feet release simultaneously, micro-wing flutter, tail lifts and re-anchors!
   */
  private updateHitchAnimation(dt: number, dir: 1 | -1) {
    this.hitchPhase += dt * 9.0;
    const phi = this.hitchPhase;

    // Hop hop hop!
    const hop = (Math.sin(phi) + 1) * 0.5;
    const leap = Math.pow(hop, 2.5);

    // Advance vertical height
    this.trunkY += dir * dt * 0.65;
    if (this.trunkY < 0.35) this.trunkY = 0.35;
    if (this.trunkY > 2.40) this.trunkY = 2.40;

    // Body hitches off bark during leap, re-anchors on landing
    const hitchDist = dir > 0 ? leap * 0.12 : -leap * 0.12;
    this.bodyGroup.position.set(-0.16 + (1 - leap) * 0.03, this.trunkY + hitchDist, 0);
    this.bodyGroup.rotation.set(0, 0, -0.15 + leap * 0.12 * dir);

    // Wings micro-flutter to stabilize vertical hop
    const wingSpread = leap * 0.45;
    this.wingLGroup.rotation.set(wingSpread, -wingSpread * 0.5, 0);
    this.wingRGroup.rotation.set(-wingSpread, wingSpread * 0.5, 0);

    // Feet hop forward/backward along bark
    this.legLGroup.position.set(0.04 + leap * 0.04, -0.12 + leap * 0.05 * dir, -0.12);
    this.legRGroup.position.set(0.04 + leap * 0.04, -0.12 + leap * 0.05 * dir, 0.12);

    // Tail lifts during jump, slaps bark on landing
    this.tailGroup.rotation.set(0, 0, -0.05 - leap * 0.35);
  }

  /**
   * 5. Canopy Seed Shower:
   * Drums high on the overhead branch with resonant wing spreads, showering seeds!
   */
  private updateSeedShowerAnimation(dt: number) {
    const t = this.actionTimer;
    const progress = t / (this.actionDuration || 2.4);

    // Rears up, wings spread wide, drums rapidly straight up into canopy bough!
    const drumRate = Math.sin(t * 36.0);
    this.bodyGroup.position.set(-0.16, 0.45 + Math.sin(t * 12.0) * 0.03, 0);
    this.bodyGroup.rotation.set(0, 0, 0.18 + drumRate * 0.08);

    // Neck reaches high toward overhead foliage
    this.neckGroup.position.set(0.10, 0.40, 0);
    this.neckGroup.rotation.set(0, 0, 0.55 + drumRate * 0.15);

    // Majestic wing display!
    const wingFlap = Math.sin(t * 16.0) * 0.35 + 0.45;
    this.wingLGroup.rotation.set(wingFlap, -0.25, 0.20);
    this.wingRGroup.rotation.set(-wingFlap, 0.25, 0.20);

    // Crest fully flared!
    this.crestGroup.scale.set(1.30, 1.45, 1.30);
    this.crestGroup.rotation.z = -0.35;

    // Shower woodchips / twigs
    if (Math.random() < 0.25) {
      this.burstWoodchips(1);
    }
  }

  /**
   * 6. Territorial Laugh & Warning Call:
   * Rears back, crest flares fiery red, bill opens wide with loud vibrant chattering!
   */
  private updateCallAnimation(dt: number) {
    const t = this.actionTimer;
    const callCycle = Math.sin(t * 18.0);
    const billOpen = Math.max(0, callCycle) * 0.35;

    this.bodyGroup.position.set(-0.18, 0.44, 0);
    this.bodyGroup.rotation.set(0, 0, -0.25 + callCycle * 0.06);

    // Head tilted up shouting toward sky
    this.neckGroup.rotation.set(0, 0, 0.45);
    this.headGroup.rotation.set(0, 0, 0.12);

    // Beak opens wide in rhythmic laughter
    this.beakLowerGroup.rotation.z = -billOpen;

    // Crest pulses with vocalization
    this.crestGroup.scale.set(1.25 + billOpen * 0.3, 1.40 + billOpen * 0.3, 1.25);
    this.crestGroup.rotation.z = -0.28 - billOpen * 0.15;

    // Wings vibrate with call
    this.wingLGroup.rotation.z = Math.sin(t * 24.0) * 0.15;
    this.wingRGroup.rotation.z = -Math.sin(t * 24.0) * 0.15;
  }

  /**
   * Synchronizes model state from AviaryScene pet instance in live gameplay.
   */
  public syncFromGame(
    data: {
      x: number;
      y: number;
      facingLeft?: boolean;
      isDrumming?: boolean;
      isHopping?: boolean;
      isChipping?: boolean;
      isSeeding?: boolean;
    },
    dt: number
  ) {
    if (data.facingLeft !== undefined) {
      this.setYaw(data.facingLeft ? Math.PI : 0);
    }

    if (data.isSeeding && this.action !== 'seedShower') {
      this.trigger('seedShower');
    } else if (data.isDrumming && this.action !== 'drum' && this.action !== 'seedShower') {
      this.trigger('drum');
    } else if (data.isChipping && this.action !== 'chipCavity') {
      this.trigger('chipCavity');
    } else if (data.isHopping && this.action !== 'hitchUp' && this.action !== 'hitchDown') {
      this.trigger('hitchUp');
    } else if (!data.isSeeding && !data.isDrumming && !data.isChipping && !data.isHopping) {
      if (this.action !== 'idle') {
        this.action = 'idle';
        this.actionDuration = 0;
      }
    }

    this.update(dt);
  }
}

/**
 * 3D Tree-Hollow House constructed progressively across 8 authentic ornithological stages
 * by Pip the Woodpecker over a full 5-minute build journey.
 *
 * Stage 0: 0%        - Virgin Tree Trunk Bark (unworked)
 * Stage 1: 1%  - 12% - Bark Pitting & Flaking (exploratory chisel pecks)
 * Stage 2: 12% - 25% - Cambium Scratch & Horizontal Notch (exposing fibrous sapwood)
 * Stage 3: 25% - 38% - Circular Rim Shaping & Beveling (neat round perimeter carved)
 * Stage 4: 38% - 52% - Horizontal Tunnel Boring (circular tunnel penetrates into trunk)
 * Stage 5: 52% - 66% - Vertical Chamber Excavation (downward hollow bulbous cavern carved)
 * Stage 6: 66% - 80% - Chamber Smoothing & Cedar Sawdust Bedding + Perch Peg
 * Stage 7: 80% - 94% - Weatherproofing & Bark Roof Awning (protective canopy roof over doorway)
 * Stage 8: 94% - 100%- Completed Cozy Haven & Peek-a-boo Nestling Chick!
 */
export class WoodpeckerHouse3D {
  public group: THREE.Group;
  public progress = 0; // 0 to 100

  // 8-stage sub-meshes
  private pittingMesh: THREE.Mesh;
  private barkFlakesGroup: THREE.Group;
  private notchMesh: THREE.Mesh;
  private splintersGroup: THREE.Group;
  private entranceRim: THREE.Mesh;
  private cavityTunnel: THREE.Mesh;
  private chamberHollow: THREE.Mesh;
  private beddingMesh: THREE.Mesh;
  private perchPeg: THREE.Mesh;
  private roofAwning: THREE.Mesh;
  private chickGroup: THREE.Group;
  private chickHead: THREE.Mesh;
  private chickBeak: THREE.Mesh;
  private chickEyeL: THREE.Mesh;
  private chickEyeR: THREE.Mesh;

  private facingLeft = true;

  constructor(opts?: { facingLeft?: boolean; scale?: number }) {
    this.facingLeft = opts?.facingLeft ?? true;
    this.group = new THREE.Group();
    this.group.name = 'WoodpeckerHouse3D';

    const sc = opts?.scale ?? 1.0;
    this.group.scale.setScalar(sc);

    const barkMat = new THREE.MeshStandardMaterial({ color: 0x422615, roughness: 0.95 });
    const sapwoodMat = new THREE.MeshStandardMaterial({ color: 0xd49b55, roughness: 0.85 });
    const barkFlakeMat = new THREE.MeshStandardMaterial({ color: 0x2e190d, roughness: 0.92 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x090503, roughness: 0.98 });
    const sawdustMat = new THREE.MeshStandardMaterial({ color: 0xe0a957, roughness: 0.90 });
    const woodPegMat = new THREE.MeshStandardMaterial({ color: 0x935d32, roughness: 0.80 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x361d10, roughness: 0.96 });
    const chickMat = new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.70 });
    const chickBeakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.20 });

    // --- STAGE 1: Bark Pitting & Flaking (shallow circular indentation with flakes) ---
    const pitGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.03, 10);
    pitGeo.rotateX(Math.PI * 0.5);
    this.pittingMesh = new THREE.Mesh(pitGeo, sapwoodMat);
    this.pittingMesh.position.set(0, 0, 0.01);
    this.pittingMesh.visible = false;
    this.group.add(this.pittingMesh);

    this.barkFlakesGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const flkGeo = new THREE.ConeGeometry(0.025, 0.07, 4);
      flkGeo.rotateZ(a);
      const flk = new THREE.Mesh(flkGeo, barkFlakeMat);
      flk.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.14, 0.015);
      this.barkFlakesGroup.add(flk);
    }
    this.barkFlakesGroup.visible = false;
    this.group.add(this.barkFlakesGroup);

    // --- STAGE 2: Cambium Scratch & Horizontal Notch ---
    const notchGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.05, 14);
    notchGeo.rotateX(Math.PI * 0.5);
    notchGeo.scale(0.85, 1.25, 1.0);
    this.notchMesh = new THREE.Mesh(notchGeo, sapwoodMat);
    this.notchMesh.position.set(0, 0, 0);
    this.notchMesh.visible = false;
    this.group.add(this.notchMesh);

    this.splintersGroup = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const spGeo = new THREE.ConeGeometry(0.028, 0.09, 4);
      spGeo.rotateZ(angle + 1.57);
      const spMesh = new THREE.Mesh(spGeo, sapwoodMat);
      spMesh.position.set(Math.cos(angle) * 0.19, Math.sin(angle) * 0.25, 0.02);
      this.splintersGroup.add(spMesh);
    }
    this.splintersGroup.visible = false;
    this.group.add(this.splintersGroup);

    // --- STAGE 3+: Circular Rim Shaping & Beveling ---
    const rimGeo = new THREE.TorusGeometry(0.20, 0.042, 12, 20);
    rimGeo.scale(0.85, 1.22, 1.0);
    this.entranceRim = new THREE.Mesh(rimGeo, barkMat);
    this.entranceRim.position.set(0, 0, 0.02);
    this.entranceRim.visible = false;
    this.group.add(this.entranceRim);

    // --- STAGE 4+: Horizontal Tunnel Boring ---
    const tunnelGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.28, 16);
    tunnelGeo.rotateX(Math.PI * 0.5);
    tunnelGeo.scale(0.85, 1.22, 1.0);
    this.cavityTunnel = new THREE.Mesh(tunnelGeo, interiorMat);
    this.cavityTunnel.position.set(0, 0, -0.14);
    this.cavityTunnel.visible = false;
    this.group.add(this.cavityTunnel);

    // --- STAGE 5+: Vertical Downward Chamber Excavation ---
    const chamberGeo = new THREE.SphereGeometry(0.22, 14, 12);
    chamberGeo.scale(0.9, 1.4, 1.1);
    this.chamberHollow = new THREE.Mesh(chamberGeo, interiorMat);
    this.chamberHollow.position.set(0, -0.12, -0.22);
    this.chamberHollow.visible = false;
    this.group.add(this.chamberHollow);

    // --- STAGE 6+: Cedar Sawdust Bedding + Wooden Perch Peg ---
    const bedGeo = new THREE.SphereGeometry(0.16, 12, 10);
    bedGeo.scale(0.85, 0.45, 0.9);
    this.beddingMesh = new THREE.Mesh(bedGeo, sawdustMat);
    this.beddingMesh.position.set(0, -0.16, -0.18);
    this.beddingMesh.visible = false;
    this.group.add(this.beddingMesh);

    const pegGeo = new THREE.CylinderGeometry(0.022, 0.020, 0.20, 8);
    pegGeo.rotateX(Math.PI * 0.5);
    this.perchPeg = new THREE.Mesh(pegGeo, woodPegMat);
    this.perchPeg.position.set(0, -0.29, 0.09);
    this.perchPeg.visible = false;
    this.group.add(this.perchPeg);

    // --- STAGE 7+: Weatherproof Bark Roof Awning ---
    const awningGeo = new THREE.CylinderGeometry(0.26, 0.30, 0.16, 12, 1, false, 0, Math.PI);
    awningGeo.rotateZ(Math.PI * 0.5);
    awningGeo.rotateX(-0.32);
    awningGeo.scale(0.65, 0.35, 1.0);
    this.roofAwning = new THREE.Mesh(awningGeo, awningMat);
    this.roofAwning.position.set(0, 0.26, 0.05);
    this.roofAwning.visible = false;
    this.group.add(this.roofAwning);

    // --- STAGE 8: Peek-a-boo Nestling Chick Inhabitant ---
    this.chickGroup = new THREE.Group();
    this.chickGroup.position.set(0, -0.06, -0.08);

    const chickHeadGeo = new THREE.SphereGeometry(0.11, 14, 12);
    this.chickHead = new THREE.Mesh(chickHeadGeo, chickMat);
    this.chickGroup.add(this.chickHead);

    const beakGeo = new THREE.ConeGeometry(0.032, 0.08, 6);
    beakGeo.rotateX(Math.PI * 0.5);
    this.chickBeak = new THREE.Mesh(beakGeo, chickBeakMat);
    this.chickBeak.position.set(0, -0.015, 0.12);
    this.chickGroup.add(this.chickBeak);

    const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
    this.chickEyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this.chickEyeL.position.set(-0.045, 0.035, 0.09);
    this.chickGroup.add(this.chickEyeL);

    this.chickEyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this.chickEyeR.position.set(0.045, 0.035, 0.09);
    this.chickGroup.add(this.chickEyeR);

    const tuftGeo = new THREE.ConeGeometry(0.02, 0.06, 4);
    tuftGeo.rotateZ(-0.2);
    const tuft = new THREE.Mesh(tuftGeo, chickMat);
    tuft.position.set(0, 0.11, 0);
    this.chickGroup.add(tuft);

    this.chickGroup.visible = false;
    this.group.add(this.chickGroup);

    this.setProgress(0);
  }

  public setOrientation(facingLeft: boolean) {
    this.facingLeft = facingLeft;
    this.group.rotation.y = facingLeft ? -0.18 : 0.18;
  }

  public setProgress(pct: number) {
    this.progress = Math.max(0, Math.min(100, pct));
    const p = this.progress;

    if (p <= 0) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    // Stage 1: Bark Pitting & Flaking (1% - 12%)
    if (p < 12) {
      const t = p / 12;
      this.pittingMesh.visible = true;
      this.pittingMesh.scale.set(0.3 + t * 0.7, 0.3 + t * 0.7, 1.0);
      this.barkFlakesGroup.visible = true;
      this.barkFlakesGroup.scale.set(0.4 + t * 0.6, 0.4 + t * 0.6, 1.0);

      this.notchMesh.visible = false;
      this.splintersGroup.visible = false;
      this.entranceRim.visible = false;
      this.cavityTunnel.visible = false;
      this.chamberHollow.visible = false;
      this.beddingMesh.visible = false;
      this.perchPeg.visible = false;
      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 2: Cambium Scratch & Horizontal Notch (12% - 25%)
    else if (p < 25) {
      const t = (p - 12) / 13;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = true;

      this.notchMesh.visible = true;
      this.notchMesh.scale.set(0.4 + t * 0.6, 0.4 + t * 0.6, 1.0);
      this.splintersGroup.visible = true;
      this.splintersGroup.scale.set(0.5 + t * 0.5, 0.5 + t * 0.5, 1.0);

      this.entranceRim.visible = false;
      this.cavityTunnel.visible = false;
      this.chamberHollow.visible = false;
      this.beddingMesh.visible = false;
      this.perchPeg.visible = false;
      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 3: Circular Rim Shaping & Beveling (25% - 38%)
    else if (p < 38) {
      const t = (p - 25) / 13;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;

      this.notchMesh.visible = true;
      this.splintersGroup.visible = true;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(0.5 + t * 0.5, 0.5 + t * 0.5, 1.0);

      this.cavityTunnel.visible = false;
      this.chamberHollow.visible = false;
      this.beddingMesh.visible = false;
      this.perchPeg.visible = false;
      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 4: Horizontal Tunnel Boring (38% - 52%)
    else if (p < 52) {
      const t = (p - 38) / 14;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;
      this.notchMesh.visible = false;
      this.splintersGroup.visible = true;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(1.0, 1.0, 1.0);

      this.cavityTunnel.visible = true;
      this.cavityTunnel.scale.set(0.8 + t * 0.2, 0.8 + t * 0.2, 0.3 + t * 0.7);

      this.chamberHollow.visible = false;
      this.beddingMesh.visible = false;
      this.perchPeg.visible = false;
      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 5: Vertical Downward Chamber Excavation (52% - 66%)
    else if (p < 66) {
      const t = (p - 52) / 14;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;
      this.notchMesh.visible = false;
      this.splintersGroup.visible = false;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(1.0, 1.0, 1.0);

      this.cavityTunnel.visible = true;
      this.cavityTunnel.scale.set(1.0, 1.0, 1.0);

      this.chamberHollow.visible = true;
      this.chamberHollow.scale.set(0.6 + t * 0.4, 0.5 + t * 0.5, 0.6 + t * 0.4);

      this.beddingMesh.visible = false;
      this.perchPeg.visible = false;
      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 6: Chamber Smoothing & Cedar Sawdust Bedding + Perch Peg (66% - 80%)
    else if (p < 80) {
      const t = (p - 66) / 14;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;
      this.notchMesh.visible = false;
      this.splintersGroup.visible = false;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(1.0, 1.0, 1.0);

      this.cavityTunnel.visible = true;
      this.cavityTunnel.scale.set(1.0, 1.0, 1.0);

      this.chamberHollow.visible = true;
      this.chamberHollow.scale.set(1.0, 1.0, 1.0);

      this.beddingMesh.visible = true;
      this.beddingMesh.scale.set(0.5 + t * 0.5, 0.5 + t * 0.5, 0.5 + t * 0.5);

      this.perchPeg.visible = true;
      this.perchPeg.scale.set(0.5 + t * 0.5, 0.5 + t * 0.5, 0.5 + t * 0.5);

      this.roofAwning.visible = false;
      this.chickGroup.visible = false;
    }
    // Stage 7: Weatherproofing & Bark Roof Awning (80% - 94%)
    else if (p < 94) {
      const t = (p - 80) / 14;
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;
      this.notchMesh.visible = false;
      this.splintersGroup.visible = false;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(1.0, 1.0, 1.0);

      this.cavityTunnel.visible = true;
      this.cavityTunnel.scale.set(1.0, 1.0, 1.0);

      this.chamberHollow.visible = true;
      this.chamberHollow.scale.set(1.0, 1.0, 1.0);

      this.beddingMesh.visible = true;
      this.beddingMesh.scale.set(1.0, 1.0, 1.0);

      this.perchPeg.visible = true;
      this.perchPeg.scale.set(1.0, 1.0, 1.0);

      this.roofAwning.visible = true;
      this.roofAwning.scale.set(t, t, t);

      this.chickGroup.visible = false;
    }
    // Stage 8: Completed Haven with Baby Chick! (94% - 100%)
    else {
      this.pittingMesh.visible = false;
      this.barkFlakesGroup.visible = false;
      this.notchMesh.visible = false;
      this.splintersGroup.visible = false;

      this.entranceRim.visible = true;
      this.entranceRim.scale.set(1.0, 1.0, 1.0);

      this.cavityTunnel.visible = true;
      this.cavityTunnel.scale.set(1.0, 1.0, 1.0);

      this.chamberHollow.visible = true;
      this.chamberHollow.scale.set(1.0, 1.0, 1.0);

      this.beddingMesh.visible = true;
      this.beddingMesh.scale.set(1.0, 1.0, 1.0);

      this.perchPeg.visible = true;
      this.perchPeg.scale.set(1.0, 1.0, 1.0);

      this.roofAwning.visible = true;
      this.roofAwning.scale.set(1.0, 1.0, 1.0);

      this.chickGroup.visible = true;
    }
  }

  public update(dt: number, timeMs: number) {
    if (this.progress < 94 || !this.chickGroup.visible) return;

    // Animate cute baby chick peeking out of the hole!
    const t = timeMs * 0.001;
    const peekCycle = Math.sin(t * 1.4);
    const isPeeking = peekCycle > -0.2;
    const peekZ = isPeeking ? lerp(-0.08, 0.04, Math.max(0, peekCycle)) : -0.14;
    const peekY = isPeeking ? -0.06 + Math.sin(t * 5.0) * 0.015 : -0.12;
    const headTilt = Math.sin(t * 3.2) * 0.12;

    this.chickGroup.position.set(0, peekY, peekZ);
    this.chickGroup.rotation.set(headTilt * 0.5, headTilt, 0);

    const chirpPeak = Math.sin(t * 6.0);
    this.chickBeak.scale.y = chirpPeak > 0.6 ? 1.3 : 1.0;
  }
}
