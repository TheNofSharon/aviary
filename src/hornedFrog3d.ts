import * as THREE from 'three';

function shadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export type HornedFrogAction = 'idle' | 'crouch' | 'leap' | 'land' | 'tongue';

/**
 * Chunky 3D Horned Frog (Ceratophrys / Pacman Frog) for ShopHabitat3D & Stage3D.
 * Features dramatic brow horns, dappled moss-and-amber skin, pulsing vocal throat sac,
 * wide ambush jaw with sticky 3D tongue, and 3-segment spring-articulated jumping limbs.
 */
export class HornedFrog3D {
  public readonly group = new THREE.Group();
  public readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly throatMesh: THREE.Mesh;
  private readonly tongueGroup = new THREE.Group();
  private readonly tongueShaft: THREE.Mesh;
  private readonly tongueTip: THREE.Mesh;

  private readonly legL = new THREE.Group();
  private readonly shinL = new THREE.Group();
  private readonly footL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly shinR = new THREE.Group();
  private readonly footR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();

  private time = Math.random() * 10;
  private currentYaw = 0;

  constructor() {
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x5c8d1f,
      roughness: 0.42,
      metalness: 0.04,
    });
    const darkMossMat = new THREE.MeshStandardMaterial({
      color: 0x264d14,
      roughness: 0.5,
      metalness: 0.04,
    });
    const amberSpotMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.48,
      metalness: 0.05,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.65,
      metalness: 0.02,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x365314,
      roughness: 0.45,
      metalness: 0.05,
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.2,
      metalness: 0.15,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.1,
    });
    const glossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mouthInnerMat = new THREE.MeshStandardMaterial({
      color: 0x9f1239,
      roughness: 0.45,
    });

    // Chunky, wide Pacman-frog torso
    const torso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 16), mossMat));
    torso.scale.set(1.18, 0.72, 1.12);
    torso.position.set(0, 0.28, 0);
    this.bodyGroup.add(torso);

    // Creamy-ochre underbelly
    const belly = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), bellyMat));
    belly.scale.set(1.08, 0.44, 1.02);
    belly.position.set(0.02, 0.16, 0);
    this.bodyGroup.add(belly);

    // Dappled dorsal blotches & warts
    const blotchSpecs: [number, number, number, number, number, number, THREE.Material][] = [
      [-0.14, 0.56, -0.18, 0.13, 0.05, 0.11, darkMossMat],
      [-0.12, 0.56, 0.18, 0.13, 0.05, 0.11, darkMossMat],
      [-0.28, 0.48, 0.0, 0.14, 0.06, 0.15, darkMossMat],
      [0.05, 0.57, 0.0, 0.1, 0.045, 0.12, amberSpotMat],
      [-0.22, 0.44, -0.32, 0.08, 0.045, 0.08, amberSpotMat],
      [-0.22, 0.44, 0.32, 0.08, 0.045, 0.08, amberSpotMat],
      [-0.02, 0.45, -0.38, 0.065, 0.04, 0.065, darkMossMat],
      [-0.02, 0.45, 0.38, 0.065, 0.04, 0.065, darkMossMat],
    ];
    for (const [bx, by, bz, sx, sy, sz, mat] of blotchSpecs) {
      const blotch = shadow(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat), false, true);
      blotch.scale.set(sx, sy, sz);
      blotch.position.set(bx, by, bz);
      this.bodyGroup.add(blotch);
    }

    // Wide head & upper snout
    this.headGroup.position.set(0.16, 0.34, 0);
    this.bodyGroup.add(this.headGroup);

    const upperHead = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), mossMat));
    upperHead.scale.set(1.05, 0.52, 1.24);
    upperHead.position.set(0.08, 0.04, 0);
    this.headGroup.add(upperHead);

    // Lower jaw + pulsing vocal throat sac
    this.jawGroup.position.set(0.08, -0.05, 0);
    this.headGroup.add(this.jawGroup);

    const lowerJaw = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), bellyMat));
    lowerJaw.scale.set(1.04, 0.34, 1.18);
    lowerJaw.position.set(0.04, -0.04, 0);
    this.jawGroup.add(lowerJaw);

    const mouthRoof = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), mouthInnerMat);
    mouthRoof.scale.set(0.95, 0.18, 1.02);
    mouthRoof.position.set(0.06, 0.01, 0);
    this.jawGroup.add(mouthRoof);

    this.throatMesh = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), bellyMat));
    this.throatMesh.scale.set(1.05, 0.65, 1.05);
    this.throatMesh.position.set(0.02, -0.1, 0);
    this.jawGroup.add(this.throatMesh);

    // Big golden-slit eyes + dramatic curved brow horns
    for (const side of [-1, 1]) {
      const zSign = side;
      const eyeSocket = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), mossMat));
      eyeSocket.scale.set(1.0, 1.05, 0.92);
      eyeSocket.position.set(0.14, 0.21, zSign * 0.23);
      this.headGroup.add(eyeSocket);

      // Pointed fleshy brow horn above each eye
      const horn = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 8), hornMat));
      horn.position.set(0.11, 0.36, zSign * 0.25);
      horn.rotation.z = 0.25;
      horn.rotation.x = zSign * 0.22;
      this.headGroup.add(horn);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), irisMat);
      iris.position.set(0.2, 0.22, zSign * 0.27);
      this.headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), pupilMat);
      pupil.scale.set(0.42, 1.25, 0.55);
      pupil.position.set(0.255, 0.22, zSign * 0.285);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glossMat);
      glint.position.set(0.275, 0.255, zSign * 0.27);
      this.headGroup.add(glint);
    }

    // 3D Sticky Pink Ambush Tongue
    const tongueMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.16,
      roughness: 0.22,
    });
    this.tongueGroup.position.set(0.24, -0.01, 0);
    this.tongueGroup.visible = false;
    this.headGroup.add(this.tongueGroup);

    this.tongueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1, 8), tongueMat);
    this.tongueShaft.rotation.z = -Math.PI / 2;
    this.tongueShaft.position.x = 0.5;
    this.tongueGroup.add(this.tongueShaft);

    this.tongueTip = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), tongueMat);
    this.tongueTip.scale.set(1.2, 0.9, 0.95);
    this.tongueTip.position.x = 1.0;
    this.tongueGroup.add(this.tongueTip);

    // Chunky forelegs
    const buildArm = (group: THREE.Group, zSign: number) => {
      group.position.set(0.22, 0.19, zSign * 0.38);
      const upper = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 6, 10), mossMat));
      upper.rotation.z = -0.32;
      upper.rotation.x = zSign * 0.35;
      upper.position.set(0.05, -0.06, zSign * 0.04);
      group.add(upper);

      const hand = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), amberSpotMat));
      hand.scale.set(1.25, 0.45, 1.2);
      hand.position.set(0.12, -0.15, zSign * 0.08);
      group.add(hand);
      this.bodyGroup.add(group);
    };
    buildArm(this.armL, -1);
    buildArm(this.armR, 1);

    // 3-segment spring-articulated hind legs (hip -> thigh -> knee/shin -> ankle/foot)
    const buildHindLeg = (
      thighGrp: THREE.Group,
      shinGrp: THREE.Group,
      footGrp: THREE.Group,
      zSign: number
    ) => {
      thighGrp.position.set(-0.22, 0.2, zSign * 0.36);
      const thigh = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mossMat));
      thigh.scale.set(1.3, 0.82, 0.85);
      thigh.position.set(-0.02, 0.02, zSign * 0.05);
      thigh.rotation.z = 0.38;
      thighGrp.add(thigh);

      shinGrp.position.set(0.08, 0.06, zSign * 0.09);
      thighGrp.add(shinGrp);

      const calf = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.16, 6, 10), darkMossMat));
      calf.rotation.z = 0.78;
      calf.position.set(-0.06, -0.09, zSign * 0.02);
      shinGrp.add(calf);

      footGrp.position.set(-0.12, -0.17, zSign * 0.04);
      shinGrp.add(footGrp);

      const foot = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), amberSpotMat));
      foot.scale.set(1.48, 0.34, 1.25);
      foot.position.set(0.12, -0.02, 0);
      footGrp.add(foot);
      this.bodyGroup.add(thighGrp);
    };
    buildHindLeg(this.legL, this.shinL, this.footL, -1);
    buildHindLeg(this.legR, this.shinR, this.footR, 1);
  }

  public syncFromGame(
    opts: {
      dir?: number;
      vx?: number;
      vy?: number;
      isSnapping?: boolean;
      frogState?: HornedFrogAction;
      tongueDx?: number;
      tongueDy?: number;
      tongueExt?: number;
    },
    dt: number,
  ) {
    this.time += Math.min(dt, 0.05);
    const dir = opts.dir ?? 1;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    const state: HornedFrogAction =
      opts.frogState ??
      ((opts.tongueExt ?? 0) > 0.02
        ? 'tongue'
        : Math.hypot(vx, vy) > 28
        ? 'leap'
        : 'idle');

    const targetYaw = dir >= 0 ? 0 : Math.PI;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 14);
    this.root.rotation.y = this.currentYaw;

    const breath = Math.sin(this.time * 2.8);
    // Natural ribbit croak envelope once every ~3.4s while resting
    const croakWave = Math.max(0, Math.sin(this.time * 1.85) - 0.55) / 0.45;

    if (state === 'tongue' && (opts.tongueExt ?? 0) > 0.02) {
      const ext = opts.tongueExt ?? 0;
      const localDx = (opts.tongueDx ?? dir * 2.2) * (dir >= 0 ? 1 : -1);
      const localDy = opts.tongueDy ?? 0.4;
      const dist = Math.max(0.35, Math.hypot(localDx, localDy));
      const angle = Math.atan2(localDy, Math.max(0.2, localDx));

      this.bodyGroup.position.y = 0.02;
      this.bodyGroup.scale.set(1.08, 0.94, 1.06);
      this.bodyGroup.rotation.z = THREE.MathUtils.clamp(angle * 0.28, -0.28, 0.38);
      this.jawGroup.rotation.z = -0.58;

      this.tongueGroup.visible = true;
      this.tongueGroup.rotation.z = angle - this.bodyGroup.rotation.z;
      const len = dist * ext;
      this.tongueShaft.scale.set(1, Math.max(0.05, len), 1);
      this.tongueShaft.position.x = len * 0.5;
      this.tongueTip.position.x = len;
      this.throatMesh.scale.set(1.25, 0.85, 1.25);

      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
      this.shinL.rotation.z = 0;
      this.shinR.rotation.z = 0;
      this.footL.rotation.z = 0;
      this.footR.rotation.z = 0;
      this.armL.rotation.z = -0.15;
      this.armR.rotation.z = -0.15;
    } else if (state === 'crouch') {
      this.tongueGroup.visible = false;
      // Deep coiled squat loading hind legs on the branch/ground
      this.bodyGroup.position.y = -0.07;
      this.bodyGroup.scale.set(1.18, 0.74, 1.16);
      this.bodyGroup.rotation.z = 0.16;
      this.jawGroup.rotation.z = -0.04;
      this.throatMesh.scale.set(1.12, 0.72, 1.12);

      this.legL.rotation.z = 0.28;
      this.legR.rotation.z = 0.28;
      this.shinL.rotation.z = -0.24;
      this.shinR.rotation.z = -0.24;
      this.footL.rotation.z = 0.12;
      this.footR.rotation.z = 0.12;
      this.armL.rotation.z = -0.28;
      this.armR.rotation.z = -0.28;
    } else if (state === 'leap') {
      this.tongueGroup.visible = false;
      // Ballistic mid-air leap: pitch nose along flight arc & kick hind legs straight out behind!
      const pitch = THREE.MathUtils.clamp(-vy * 0.0014, -0.52, 0.58);
      this.bodyGroup.position.y = 0.06;
      this.bodyGroup.scale.set(1.16, 0.88, 0.92);
      this.bodyGroup.rotation.z = pitch;
      this.jawGroup.rotation.z = opts.isSnapping ? -0.42 : -0.06;
      this.throatMesh.scale.set(0.95, 0.58, 0.95);

      // Swing thighs, calves, and webbed feet straight out behind the torso (-X) in a true frog leap!
      this.legL.rotation.z = 2.45;
      this.legR.rotation.z = 2.45;
      this.shinL.rotation.z = 2.85;
      this.shinR.rotation.z = 2.85;
      this.footL.rotation.z = -2.0;
      this.footR.rotation.z = -2.0;

      // Forelegs reach forward to catch the branch/ground on touchdown
      this.armL.rotation.z = 0.72;
      this.armR.rotation.z = 0.72;
    } else if (state === 'land') {
      this.tongueGroup.visible = false;
      // Cushioned landing squash on touchdown
      this.bodyGroup.position.y = -0.06;
      this.bodyGroup.scale.set(1.2, 0.76, 1.18);
      this.bodyGroup.rotation.z = -0.08;
      this.jawGroup.rotation.z = -0.05;
      this.throatMesh.scale.set(1.1, 0.7, 1.1);

      this.legL.rotation.z = 0.22;
      this.legR.rotation.z = 0.22;
      this.shinL.rotation.z = -0.18;
      this.shinR.rotation.z = -0.18;
      this.footL.rotation.z = 0.08;
      this.footR.rotation.z = 0.08;
      this.armL.rotation.z = -0.22;
      this.armR.rotation.z = -0.22;
    } else {
      this.tongueGroup.visible = false;
      // Grounded idle perch: planted feet, calm breathing & vocal throat-sac croak (zero mid-air bobbing!)
      this.bodyGroup.position.y = 0;
      this.bodyGroup.scale.set(
        1 + breath * 0.022,
        1 - breath * 0.02 + croakWave * 0.025,
        1 + breath * 0.026
      );
      this.bodyGroup.rotation.z = 0.04 + croakWave * 0.04;

      const throatPulse = 1 + breath * 0.08 + croakWave * 0.42;
      this.throatMesh.scale.set(1.05 * throatPulse, 0.65 * throatPulse, 1.05 * throatPulse);
      this.jawGroup.rotation.z = -(opts.isSnapping ? 0.36 : croakWave * 0.08);

      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
      this.shinL.rotation.z = 0;
      this.shinR.rotation.z = 0;
      this.footL.rotation.z = 0;
      this.footR.rotation.z = 0;
      this.armL.rotation.z = 0;
      this.armR.rotation.z = 0;
    }
  }
}
