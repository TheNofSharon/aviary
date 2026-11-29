import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Rocky the Demolitionist Mole:
 * Pops out of a sculpted dirt burrow mound wearing a yellow miner's hard hat
 * with a glowing headlamp, pink twitching snout, and big clawed digging paws.
 */
export class Mole3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly moundGroup = new THREE.Group();
  private readonly molePivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly snoutGroup = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly pineconeProp = new THREE.Group();
  private readonly headlampMat: THREE.MeshStandardMaterial;

  private time = Math.random() * 10;
  private popHeight = 1.0;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.25;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    const dirtDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.94 });
    const dirtMidMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.90 });
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });

    const furMat = new THREE.MeshStandardMaterial({
      color: 0x3a3230,
      roughness: 0.84,
      metalness: 0.02,
    });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0x9c8a78, roughness: 0.82 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
    const pawSkinMat = new THREE.MeshStandardMaterial({ color: 0xe7b4a2, roughness: 0.60 });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.08 });
    const brimMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.32 });
    const goggleRimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.40, metalness: 0.35 });
    const goggleLensMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.25 });
    this.headlampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.2,
      roughness: 0.15,
    });

    // 1. Dirt Burrow Mound (stays grounded at y = 0)
    this.root.add(this.moundGroup);
    const moundBase = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.18, 18), dirtDarkMat));
    moundBase.position.y = 0.09;
    this.moundGroup.add(moundBase);

    const holeRim = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 10, 18), dirtMidMat));
    holeRim.rotation.x = Math.PI / 2;
    holeRim.position.y = 0.16;
    this.moundGroup.add(holeRim);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const r = 0.42 + (i % 2) * 0.09;
      const clod = shadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.075 + (i % 3) * 0.02, 0), i % 3 === 0 ? pebbleMat : dirtMidMat));
      clod.position.set(Math.cos(ang) * r, 0.06 + (i % 2) * 0.04, Math.sin(ang) * r);
      clod.rotation.set(i, i * 0.7, 0);
      this.moundGroup.add(clod);
    }

    // 2. Mole Body Pivot (slides up/down inside the burrow)
    this.molePivot.position.y = 0.24;
    this.root.add(this.molePivot);

    const torso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 14), furMat));
    torso.scale.set(0.95, 1.12, 0.92);
    torso.position.set(0, 0.12, 0);
    this.molePivot.add(torso);

    const belly = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bellyMat));
    belly.scale.set(0.85, 0.95, 0.55);
    belly.position.set(0.09, 0.10, 0);
    this.molePivot.add(belly);

    // 3. Head, Pink Snout, Goggles & Yellow Miner's Hard Hat
    this.headGroup.position.set(0.03, 0.38, 0);
    this.molePivot.add(this.headGroup);

    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), furMat));
    head.scale.set(1.06, 0.94, 0.96);
    this.headGroup.add(head);

    // Snout
    this.snoutGroup.position.set(0.21, -0.02, 0);
    this.headGroup.add(this.snoutGroup);

    const muzzle = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), pawSkinMat));
    muzzle.scale.set(1.25, 0.85, 0.92);
    this.snoutGroup.add(muzzle);

    const noseTip = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), pinkMat));
    noseTip.position.set(0.095, 0.015, 0);
    this.snoutGroup.add(noseTip);

    // Round Demolitionist Goggles
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 8, 14), goggleRimMat);
      rim.rotation.y = Math.PI / 2 - side * 0.25;
      rim.position.set(0.18, 0.055, side * 0.095);
      this.headGroup.add(rim);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), goggleLensMat);
      lens.rotation.y = Math.PI / 2 - side * 0.25;
      lens.position.set(0.184, 0.055, side * 0.096);
      this.headGroup.add(lens);
    }

    // Yellow Miner's Hard Hat + Glowing Headlamp
    const helmet = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), helmetMat));
    helmet.position.set(0, 0.05, 0);
    helmet.rotation.z = -0.08;
    this.headGroup.add(helmet);

    const brim = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.028, 16), brimMat));
    brim.position.set(0.03, 0.06, 0);
    brim.rotation.z = -0.08;
    this.headGroup.add(brim);

    const lampHousing = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.06, 12), goggleRimMat));
    lampHousing.rotation.z = Math.PI / 2;
    lampHousing.position.set(0.21, 0.16, 0);
    this.headGroup.add(lampHousing);

    const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), this.headlampMat);
    lampLens.rotation.y = Math.PI / 2;
    lampLens.position.set(0.242, 0.16, 0);
    this.headGroup.add(lampLens);

    // 4. Broad Clawed Digging Paws
    const buildPaw = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(0.10, 0.16, side * 0.26);

      const forearm = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 6, 10), furMat));
      forearm.rotation.z = -0.55;
      forearm.position.set(0.06, -0.04, 0);
      arm.add(forearm);

      const palm = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pawSkinMat));
      palm.scale.set(1.25, 0.55, 1.15);
      palm.position.set(0.14, -0.10, 0);
      arm.add(palm);

      for (let c = -1; c <= 1; c++) {
        const claw = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.085, 6), clawMat));
        claw.rotation.z = -Math.PI / 2 - 0.18;
        claw.position.set(0.23, -0.11, c * 0.036);
        arm.add(claw);
      }
      return arm;
    };
    this.armL = buildPaw(-1);
    this.armR = buildPaw(1);
    this.molePivot.add(this.armL, this.armR);

    // 5. Explosive Pinecone Prop (appears right before/during throw)
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
    const cone = shadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), pineMat));
    cone.scale.set(0.95, 1.25, 0.95);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), fuseMat);
    spark.position.set(0, 0.14, 0);
    this.pineconeProp.add(cone, spark);
    this.pineconeProp.position.set(0.28, 0.28, 0);
    this.pineconeProp.visible = false;
    this.molePivot.add(this.pineconeProp);
  }

  syncFromGame(
    state: {
      dir: number;
      moleState: 'peek' | 'throw' | 'burrowed';
      prepRatio: number; // 0..1 approaching next pinecone toss
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    const targetYaw = state.dir >= 0 ? -0.18 : -Math.PI + 0.18;
    let diff = targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * clamp01(dt * 8);

    const isBurrowed = state.moleState === 'burrowed';
    const isThrowing = state.moleState === 'throw';
    const targetPop = isBurrowed ? 0.0 : isThrowing ? 1.18 : 0.92;
    this.popHeight = lerp(this.popHeight, targetPop, clamp01(dt * 10));

    // Mole slides cleanly up/down inside the mound
    this.molePivot.position.y = lerp(-0.34, 0.24, this.popHeight) + Math.sin(this.time * 3.2) * 0.015;
    this.molePivot.visible = this.popHeight > 0.06;

    // Snout twitch & curious head look-around
    this.snoutGroup.position.y = -0.02 + Math.sin(this.time * 14) * 0.008;
    this.headGroup.rotation.y = Math.sin(this.time * 1.9) * 0.22;
    this.headGroup.rotation.z = isThrowing ? 0.18 : Math.sin(this.time * 2.5) * 0.05;

    // Headlamp glows brighter when gearing up to toss
    this.headlampMat.emissiveIntensity = 1.0 + state.prepRatio * 1.4 + Math.sin(this.time * 8) * 0.2;

    // Show sparking pinecone right before throwing
    this.pineconeProp.visible = !isBurrowed && (isThrowing || state.prepRatio > 0.85);
    if (this.pineconeProp.visible) {
      this.pineconeProp.rotation.y += dt * 4;
      this.pineconeProp.position.y = isThrowing ? 0.42 : 0.26;
    }

    // Clawed arms: dig/idle bobbing vs big heave upward on throw
    const armHeave = isThrowing ? 0.95 : state.prepRatio > 0.85 ? 0.45 : Math.sin(this.time * 5.0) * 0.12;
    this.armL.rotation.z = lerp(this.armL.rotation.z, armHeave, clamp01(dt * 14));
    this.armR.rotation.z = lerp(this.armR.rotation.z, armHeave, clamp01(dt * 14));
  }
}
