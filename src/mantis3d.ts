import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

export class Mantis3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private forearmL = new THREE.Group();
  private forearmR = new THREE.Group();
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private legs: THREE.Group[] = [];

  private time = Math.random() * 10;
  private flapPhase = 0;
  private hunger = 0;
  private tintMats: { mat: THREE.MeshPhysicalMaterial; baseHex: number; targetHex: number }[] = [];

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.0;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    // Pearlescent Orchid Mantis palette (orchid cream-white, rose-blush, magenta-petal, mint-jade)
    const creamMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff1f2,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.62,
      iridescence: 0.45,
      iridescenceIOR: 1.33,
    });
    const petalPinkMat = new THREE.MeshPhysicalMaterial({
      color: 0xf472b6,
      roughness: 0.26,
      clearcoat: 0.55,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xfce7f3),
    });
    const deepRoseMat = new THREE.MeshPhysicalMaterial({
      color: 0xdb2777,
      roughness: 0.3,
      clearcoat: 0.5,
    });
    const mintAccentMat = new THREE.MeshPhysicalMaterial({
      color: 0x6ee7b7,
      roughness: 0.32,
      clearcoat: 0.45,
    });
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2e1065,
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
    });
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbcfe8,
      roughness: 0.18,
      clearcoat: 0.75,
      iridescence: 0.65,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    this.tintMats = [
      { mat: creamMat, baseHex: 0xfff1f2, targetHex: 0x84cc16 },
      { mat: petalPinkMat, baseHex: 0xf472b6, targetHex: 0x65a30d },
      { mat: deepRoseMat, baseHex: 0xdb2777, targetHex: 0x4d7c0f },
      { mat: mintAccentMat, baseHex: 0x6ee7b7, targetHex: 0xa3e635 },
      { mat: wingMat, baseHex: 0xfbcfe8, targetHex: 0xbef264 },
    ];

    this.bodyPivot.position.set(0, 0.34, 0);
    this.root.add(this.bodyPivot);

    // Sculpted, broad orchid-petal abdomen (segmented pearlescent plates + pink edge)
    const abdCore = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 16), creamMat));
    abdCore.scale.set(1.75, 0.78, 1.05);
    abdCore.rotation.z = 0.18;
    abdCore.position.set(-0.36, -0.02, 0);
    this.bodyPivot.add(abdCore);

    for (let i = 0; i < 4; i++) {
      const seg = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.18 - i * 0.025, 16, 12), i % 2 === 0 ? petalPinkMat : creamMat));
      seg.scale.set(0.45, 0.72, 1.12 - i * 0.12);
      seg.position.set(-0.22 - i * 0.14, 0.02 - i * 0.02, 0);
      this.bodyPivot.add(seg);
    }

    // Elongated prothorax (upright curved neck/torso with orchid collar)
    const thorax = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.50, 10, 14), creamMat));
    thorax.rotation.z = -0.54;
    thorax.position.set(0.16, 0.24, 0);
    this.bodyPivot.add(thorax);

    const collar = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), petalPinkMat));
    collar.scale.set(0.6, 0.9, 1.25);
    collar.rotation.z = -0.5;
    collar.position.set(0.21, 0.30, 0);
    this.bodyPivot.add(collar);

    // Veined orchid-petal forewings
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(-0.02, 0.12, side * 0.08);

      const wingMesh = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 12), wingMat));
      wingMesh.scale.set(1.55, 0.07, 0.62);
      wingMesh.position.set(-0.34, 0.04, side * 0.06);
      wg.add(wingMesh);

      const vein = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.65, 4, 8), petalPinkMat);
      vein.rotation.z = Math.PI / 2;
      vein.position.set(-0.34, 0.055, side * 0.06);
      wg.add(vein);

      this.bodyPivot.add(wg);
      if (side < 0) this.wingL = wg;
      else this.wingR = wg;
    }

    // Sculpted rounded-triangular Mantis Head (no jagged 3-sided cone)
    this.headGroup.position.set(0.36, 0.52, 0);
    this.bodyPivot.add(this.headGroup);

    const cranium = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), creamMat));
    cranium.scale.set(0.85, 1.05, 1.35);
    this.headGroup.add(cranium);

    const chin = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), petalPinkMat));
    chin.scale.set(0.95, 1.15, 0.72);
    chin.position.set(0.03, -0.07, 0);
    this.headGroup.add(chin);

    // Tiny mint-jade ocelli crown jewel
    const crownDot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), mintAccentMat);
    crownDot.position.set(0.06, 0.10, 0);
    this.headGroup.add(crownDot);

    for (const side of [-1, 1]) {
      // Prominent glossy compound eyes
      const eye = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), eyeMat));
      eye.scale.set(0.9, 1.15, 1.05);
      eye.position.set(0.03, 0.04, side * 0.14);
      this.headGroup.add(eye);

      // Curved sweeping antennae
      const antCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.06, 0.10, side * 0.05),
        new THREE.Vector3(0.18, 0.34, side * 0.16),
        new THREE.Vector3(0.04, 0.52, side * 0.24),
      );
      const ant = shadow(new THREE.Mesh(new THREE.TubeGeometry(antCurve, 10, 0.011, 6, false), deepRoseMat));
      this.headGroup.add(ant);
    }

    // Raptorial scythe-forelegs with broad petal femurs & serrated claws
    const buildArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(0.28, 0.36, side * 0.10);

      const femur = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), creamMat));
      femur.scale.set(1.45, 0.58, 0.42);
      femur.rotation.z = -0.68;
      femur.position.set(0.13, -0.07, 0);
      arm.add(femur);

      const femurRim = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), petalPinkMat);
      femurRim.scale.set(1.35, 0.32, 0.35);
      femurRim.rotation.z = -0.68;
      femurRim.position.set(0.12, -0.10, 0);
      arm.add(femurRim);

      const forearm = new THREE.Group();
      forearm.position.set(0.24, -0.16, 0);

      const tibia = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.28, 8, 10), deepRoseMat));
      tibia.rotation.z = 2.32;
      tibia.position.set(-0.08, -0.10, 0);
      forearm.add(tibia);

      // Curved raptorial claw tip
      const claw = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 10), mintAccentMat));
      claw.rotation.z = 1.65;
      claw.position.set(-0.21, -0.19, 0);
      forearm.add(claw);

      arm.add(forearm);
      this.bodyPivot.add(arm);
      return { arm, forearm };
    };
    const l = buildArm(1);
    const r = buildArm(-1);
    this.armL = l.arm;
    this.forearmL = l.forearm;
    this.armR = r.arm;
    this.forearmR = r.forearm;

    // 4 walking legs with signature Orchid Mantis flower-petal femur lobes!
    for (const [lx, side, isHind] of [
      [-0.06, 1, false],
      [-0.06, -1, false],
      [-0.32, 1, true],
      [-0.32, -1, true],
    ] as const) {
      const leg = new THREE.Group();
      leg.position.set(lx, -0.04, side * 0.12);

      // Broad orchid-petal femur lobe
      const petalLobe = shadow(new THREE.Mesh(new THREE.SphereGeometry(isHind ? 0.14 : 0.11, 16, 12), petalPinkMat));
      petalLobe.scale.set(1.15, 0.85, 0.28);
      petalLobe.rotation.x = side * 0.55;
      petalLobe.rotation.z = 0.25;
      petalLobe.position.set(-0.03, -0.10, side * 0.08);
      leg.add(petalLobe);

      // Slender cream shin + tarsus
      const shin = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.28, 6, 8), creamMat));
      shin.rotation.x = side * 0.35;
      shin.rotation.z = -0.22;
      shin.position.set(-0.06, -0.24, side * 0.14);
      leg.add(shin);

      this.bodyPivot.add(leg);
      this.legs.push(leg);
    }
  }

  syncFromGame(
    state: {
      dir: number;
      flying: boolean;
      eatApproach: number;
      hungry?: boolean;
      fullness?: number;
    },
    dt: number
  ) {
    this.time += dt;
    const targetHunger = state.hungry ? (state.fullness !== undefined && state.fullness <= 20 ? 1.0 : 0.85) : 0.0;
    this.hunger = lerp(this.hunger, targetHunger, clamp01(dt * 6));

    const targetYaw = state.dir >= 0 ? 0 : Math.PI;
    this.root.rotation.y = lerp(this.root.rotation.y, targetYaw, clamp01(dt * 12));

    // Characteristic Orchid Mantis flower-sway when perched (droops & thins when hungry)
    const sway = state.flying ? 0 : Math.sin(this.time * 2.8) * 0.11 * (1 - this.hunger * 0.55);
    this.bodyPivot.rotation.x = sway;
    this.bodyPivot.rotation.z = (state.flying ? -0.12 : Math.sin(this.time * 1.9) * 0.04) - this.hunger * 0.14;
    this.bodyPivot.position.y = -this.hunger * 0.07;
    this.bodyPivot.scale.set(1, 1 - this.hunger * 0.14, 1 - this.hunger * 0.14);

    // Entire mantis shifts from pearlescent pink/cream to unmistakable sickly hungry green
    const greenAmt = this.hunger * 0.92;
    const baseC = new THREE.Color();
    const targetC = new THREE.Color();
    for (const tm of this.tintMats) {
      baseC.setHex(tm.baseHex);
      targetC.setHex(tm.targetHex);
      tm.mat.color.copy(baseC).lerp(targetC, greenAmt);
    }

    // Head tracks subtly, droops when hungry
    this.headGroup.rotation.y = Math.sin(this.time * 2.2) * 0.25 * (1 - this.hunger * 0.5);
    this.headGroup.rotation.z = state.eatApproach * 0.22 - this.hunger * 0.24;

    // Raptorial scythe-arms snap forward as eatApproach rises, sag when hungry
    const strike = clamp01(state.eatApproach * 1.4);
    const armDroop = -this.hunger * 0.28 * (1 - strike);
    this.armL.rotation.z = lerp(armDroop, 0.72, strike);
    this.armR.rotation.z = lerp(armDroop, 0.72, strike);
    this.forearmL.rotation.z = lerp(this.hunger * 0.22, -0.85, strike);
    this.forearmR.rotation.z = lerp(this.hunger * 0.22, -0.85, strike);

    // Wing flutter in flight
    if (state.flying) {
      this.flapPhase += dt * 38;
      const flap = Math.sin(this.flapPhase) * 0.55;
      this.wingL.rotation.x = flap;
      this.wingR.rotation.x = -flap;
      this.wingL.rotation.z = 0.25;
      this.wingR.rotation.z = 0.25;
    } else {
      this.wingL.rotation.x = lerp(this.wingL.rotation.x, 0, clamp01(dt * 10));
      this.wingR.rotation.x = lerp(this.wingR.rotation.x, 0, clamp01(dt * 10));
      this.wingL.rotation.z = lerp(this.wingL.rotation.z, 0, clamp01(dt * 10));
      this.wingR.rotation.z = lerp(this.wingR.rotation.z, 0, clamp01(dt * 10));
    }

    for (let i = 0; i < this.legs.length; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      this.legs[i].rotation.x = state.flying
        ? Math.sin(this.time * 4 + i) * 0.15 * sign
        : Math.sin(this.time * 2.8 + i * 0.4) * 0.04 * sign;
    }
  }
}
