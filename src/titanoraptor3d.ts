import * as THREE from 'three';

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/** Builds a stretched triangular-scalloped pterodactyl wing membrane between 3D control points. */
function buildWingMembraneGeometry(pts: [number, number, number][]): THREE.BufferGeometry {
  // pts: [shoulder, wrist, wingTip, elbowTrailing, flankAnchor]
  const positions: number[] = [];
  for (const p of pts) positions.push(p[0], p[1], p[2]);
  // Fan triangles from shoulder (0) & elbowTrailing (3) to form a double-sided membrane
  const indices = [
    0, 1, 3,
    1, 2, 3,
    0, 3, 4,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Titanoraptor3D — The Final Boss ("Titanoraptor, The Primal Ancestor").
 * Sculpted as a colossal prehistoric Pterodactyl / Pteranodon with:
 * - Long razor-sharp pointed beak + dramatic swept-back cranial crest
 * - Sleek aerodynamic keel-chest with a pulsing molten solar core
 * - Huge articulated leathery pterosaur wings with wrist claws & elongated 4th-finger spars
 * - Trailing clawed feet and a sleek diamond-vaned rudder tail
 */
export class Titanoraptor3D {
  public readonly group = new THREE.Group();
  public readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly neckGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly outerWingL = new THREE.Group();
  private readonly outerWingR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();

  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly coreMesh: THREE.Mesh;

  private time = 0;
  private currentYaw = 0;

  constructor() {
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    const hideMat = new THREE.MeshStandardMaterial({
      color: 0x523978,
      roughness: 0.44,
      metalness: 0.16,
    });
    const crestMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.38,
      metalness: 0.12,
      emissive: 0x450a0a,
      emissiveIntensity: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.5,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0x6b4c9a,
      roughness: 0.36,
      metalness: 0.22,
    });
    const membraneMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x5c1111,
      emissiveIntensity: 0.35,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.25,
    });
    this.coreMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });

    // 1. Sleek Aerodynamic Pterosaur Torso (+X forward)
    const torso = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.62, 10, 16), hideMat));
    torso.rotation.z = Math.PI / 2 - 0.10;
    torso.scale.set(0.88, 1.0, 0.84);
    torso.position.set(0, 0.04, 0);
    this.bodyGroup.add(torso);

    // Keel chest & pulsing Primal Solar Core
    const keel = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), crestMat));
    keel.scale.set(1.35, 0.85, 0.72);
    keel.position.set(0.18, -0.05, 0);
    this.bodyGroup.add(keel);

    this.coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), this.coreMat);
    this.coreMesh.position.set(0.35, -0.07, 0);
    this.bodyGroup.add(this.coreMesh);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 16), goldMat);
    coreRing.rotation.y = Math.PI / 2;
    coreRing.position.set(0.34, -0.07, 0);
    this.bodyGroup.add(coreRing);

    // 2. S-Curved Neck & Iconic Pterodactyl Skull (Long Beak + Swept Head Crest)
    this.neckGroup.position.set(0.38, 0.10, 0);
    this.bodyGroup.add(this.neckGroup);

    const neck = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 8, 12), hideMat));
    neck.rotation.z = -0.62;
    neck.position.set(0.12, 0.12, 0);
    this.neckGroup.add(neck);

    this.headGroup.position.set(0.24, 0.24, 0);
    this.neckGroup.add(this.headGroup);

    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), hideMat));
    skull.scale.set(1.25, 0.88, 0.78);
    this.headGroup.add(skull);

    // Dramatic Swept-Back Pteranodon Cranial Crest!
    const mainCrest = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.82, 8), crestMat));
    mainCrest.rotation.z = Math.PI / 2 - 0.34;
    mainCrest.scale.set(0.75, 1.0, 0.32);
    mainCrest.position.set(-0.38, 0.16, 0);
    this.headGroup.add(mainCrest);

    const crestSpine = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.72, 6), goldMat));
    crestSpine.rotation.z = Math.PI / 2 - 0.34;
    crestSpine.scale.set(0.6, 1.0, 0.45);
    crestSpine.position.set(-0.34, 0.19, 0);
    this.headGroup.add(crestSpine);

    // Long Razor-Sharp Pointed Upper Beak (+X)
    const upperBeak = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.78, 8), beakMat));
    upperBeak.rotation.z = -Math.PI / 2;
    upperBeak.scale.set(0.72, 1.0, 0.58);
    upperBeak.position.set(0.46, 0.01, 0);
    this.headGroup.add(upperBeak);

    const beakRidge = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.68, 6), goldMat));
    beakRidge.rotation.z = -Math.PI / 2;
    beakRidge.position.set(0.42, 0.055, 0);
    this.headGroup.add(beakRidge);

    // Glowing Amber Eyes
    for (const zSign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.eyeMat);
      eye.scale.set(1.3, 0.85, 0.65);
      eye.position.set(0.11, 0.05, zSign * 0.11);
      this.headGroup.add(eye);
    }

    // Long Articulated Lower Beak + Serrated Teeth
    this.jawGroup.position.set(0.10, -0.05, 0);
    this.headGroup.add(this.jawGroup);

    const lowerBeak = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.72, 8), hideMat));
    lowerBeak.rotation.z = -Math.PI / 2;
    lowerBeak.scale.set(0.55, 1.0, 0.52);
    lowerBeak.position.set(0.34, 0, 0);
    this.jawGroup.add(lowerBeak);

    for (let t = 0; t < 4; t++) {
      for (const zSign of [-1, 1]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.048, 5), fangMat);
        tooth.position.set(0.14 + t * 0.11, 0.035, zSign * 0.032);
        this.jawGroup.add(tooth);
      }
    }

    // 3. Colossal Swept Leathery Pterodactyl Wings
    const buildWing = (wingRoot: THREE.Group, outerGrp: THREE.Group, zSign: number) => {
      wingRoot.position.set(0.16, 0.12, zSign * 0.20);
      this.bodyGroup.add(wingRoot);

      // Shoulder & inner arm spar angling forward-outward
      const innerBone = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.64, 6, 10), hideMat));
      innerBone.rotation.x = zSign * (Math.PI / 2);
      innerBone.rotation.y = zSign * 0.22;
      innerBone.position.set(0.08, 0.02, zSign * 0.34);
      wingRoot.add(innerBone);

      // Inner wing membrane (connects inner bone back to flank)
      const innerMembrane = new THREE.Mesh(
        buildWingMembraneGeometry([
          [0.0, 0.0, 0.0],
          [0.16, 0.03, zSign * 0.66],
          [0.16, 0.03, zSign * 0.66],
          [-0.22, -0.02, zSign * 0.34],
          [-0.42, -0.04, zSign * 0.02],
        ]),
        membraneMat,
      );
      wingRoot.add(innerMembrane);

      // Wrist joint -> 3 Clawed Wing-Fingers + Elongated 4th-Finger Wing Spar
      outerGrp.position.set(0.16, 0.03, zSign * 0.66);
      wingRoot.add(outerGrp);

      const wristKnob = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), crestMat));
      outerGrp.add(wristKnob);

      for (let c = 0; c < 3; c++) {
        const fingerClaw = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 5), goldMat));
        fingerClaw.rotation.z = -Math.PI / 2 + 0.35 + c * 0.18;
        fingerClaw.position.set(0.07, 0.02 - c * 0.025, zSign * 0.02);
        outerGrp.add(fingerClaw);
      }

      // Long swept outer wing-finger spar
      const outerBone = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.96, 6, 10), hideMat));
      outerBone.rotation.x = zSign * (Math.PI / 2);
      outerBone.rotation.y = zSign * -0.44;
      outerBone.position.set(-0.20, 0.0, zSign * 0.44);
      outerGrp.add(outerBone);

      // Outer leathery wing membrane
      const outerMembrane = new THREE.Mesh(
        buildWingMembraneGeometry([
          [0.0, 0.0, 0.0],
          [-0.22, 0.0, zSign * 0.48],
          [-0.44, -0.02, zSign * 0.92],
          [-0.38, -0.04, zSign * 0.32],
          [-0.38, -0.05, zSign * -0.30],
        ]),
        membraneMat,
      );
      outerGrp.add(outerMembrane);
    };
    buildWing(this.wingL, this.outerWingL, -1);
    buildWing(this.wingR, this.outerWingR, 1);

    // 4. Trailing Clawed Pterosaur Feet (-X)
    const buildLeg = (legGrp: THREE.Group, zSign: number) => {
      legGrp.position.set(-0.30, -0.04, zSign * 0.12);
      this.bodyGroup.add(legGrp);

      const leg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.30, 6, 8), hideMat));
      leg.rotation.z = Math.PI / 2 - 0.18;
      leg.position.set(-0.14, -0.05, 0);
      legGrp.add(leg);

      for (const cOff of [-0.025, 0, 0.025]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.09, 5), fangMat);
        claw.rotation.z = Math.PI / 2 + 0.35;
        claw.position.set(-0.32, -0.09, cOff);
        legGrp.add(claw);
      }
    };
    buildLeg(this.legL, -1);
    buildLeg(this.legR, 1);

    // 5. Sleek Rhamphorhynchid Diamond-Vaned Rudder Tail (-X)
    this.tailGroup.position.set(-0.38, 0.04, 0);
    this.bodyGroup.add(this.tailGroup);

    const tailRod = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.56, 6, 8), hideMat));
    tailRod.rotation.z = Math.PI / 2;
    tailRod.position.set(-0.28, 0, 0);
    this.tailGroup.add(tailRod);

    const tailVane = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), crestMat));
    tailVane.rotation.z = -Math.PI / 2;
    tailVane.scale.set(0.22, 1.0, 1.35);
    tailVane.position.set(-0.60, 0, 0);
    this.tailGroup.add(tailVane);
  }

  public syncFromGame(
    opts: {
      dir?: number;
      phase?: number;
      swoopState?: 'cruise' | 'swoop' | 'ascend';
    },
    dt: number,
  ) {
    this.time += Math.min(dt, 0.05);
    const dir = opts.dir ?? 1;
    const phase = opts.phase ?? 1;
    const swooping = opts.swoopState === 'swoop';

    const targetYaw = dir >= 0 ? 0 : Math.PI;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 6);
    this.root.rotation.y = this.currentYaw;

    // Deep, sweeping pterodactyl wingbeats
    const flapSpeed = phase >= 3 ? 6.2 : phase === 2 ? 5.1 : 4.1;
    const flap = Math.sin(this.time * flapSpeed);
    const baseRoll = swooping ? -0.38 : 0.10;
    this.wingL.rotation.x = baseRoll + flap * (swooping ? 0.22 : 0.52);
    this.wingR.rotation.x = -(baseRoll + flap * (swooping ? 0.22 : 0.52));
    this.outerWingL.rotation.x = flap * 0.42;
    this.outerWingR.rotation.x = -flap * 0.42;

    this.bodyGroup.position.y = Math.cos(this.time * flapSpeed) * 0.14;
    this.bodyGroup.rotation.z = swooping ? -0.35 : Math.sin(this.time * 2.0) * 0.06;

    // Screeching beak & pulsing primal core
    const screech = swooping || phase >= 3 ? 0.25 + Math.abs(Math.sin(this.time * 4.5)) * 0.22 : 0.08 + Math.max(0, Math.sin(this.time * 2.0)) * 0.14;
    this.jawGroup.rotation.z = -screech;
    this.headGroup.rotation.y = Math.sin(this.time * 1.9) * 0.14;

    const corePulse = 1 + Math.sin(this.time * (4 + phase * 2)) * 0.18;
    this.coreMesh.scale.setScalar(corePulse);
    this.coreMesh.rotation.y += dt * (1.2 + phase * 0.8);
    this.coreMat.emissiveIntensity = (phase >= 3 ? 2.6 : phase === 2 ? 2.0 : 1.5) + Math.sin(this.time * 6) * 0.4;
    this.eyeMat.emissiveIntensity = phase >= 3 ? 2.4 : 1.5;

    // Rudder tail & trailing legs sway
    this.tailGroup.rotation.y = Math.sin(this.time * 2.6) * 0.12;
    this.tailGroup.rotation.z = Math.cos(this.time * 2.1) * 0.06;
    const legSway = Math.sin(this.time * 2.8) * 0.08;
    this.legL.rotation.z = legSway;
    this.legR.rotation.z = -legSway;
  }
}
