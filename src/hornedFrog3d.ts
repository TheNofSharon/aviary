import * as THREE from 'three';

function shadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Chunky 3D Horned Frog (Ceratophrys / Pacman Frog) for ShopHabitat3D & Stage3D.
 * Features dramatic brow horns, dappled moss-and-amber skin, pulsing vocal throat sac,
 * wide ambush jaw, and chunky folded limbs.
 */
export class HornedFrog3D {
  public readonly group = new THREE.Group();
  public readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly throatMesh: THREE.Mesh;
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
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

    // Chunky folded hind legs
    const buildHindLeg = (group: THREE.Group, zSign: number) => {
      group.position.set(-0.24, 0.2, zSign * 0.38);
      const thigh = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mossMat));
      thigh.scale.set(1.25, 0.85, 0.88);
      thigh.position.set(-0.04, 0.02, zSign * 0.06);
      group.add(thigh);

      const calf = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), darkMossMat));
      calf.rotation.z = 0.72;
      calf.position.set(0.06, -0.08, zSign * 0.11);
      group.add(calf);

      const foot = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), amberSpotMat));
      foot.scale.set(1.4, 0.38, 1.25);
      foot.position.set(0.14, -0.15, zSign * 0.15);
      group.add(foot);
      this.bodyGroup.add(group);
    };
    buildHindLeg(this.legL, -1);
    buildHindLeg(this.legR, 1);
  }

  public syncFromGame(
    opts: {
      dir?: number;
      vx?: number;
      vy?: number;
      isSnapping?: boolean;
    },
    dt: number,
  ) {
    this.time += Math.min(dt, 0.05);
    const dir = opts.dir ?? 1;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    const moving = Math.hypot(vx, vy) > 8;

    const targetYaw = dir >= 0 ? 0 : Math.PI;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 10);
    this.root.rotation.y = this.currentYaw;

    // Breathing & vocal throat sac pulse
    const breath = Math.sin(this.time * 3.1);
    const hopCycle = moving ? Math.abs(Math.sin(this.time * 7.5)) : Math.max(0, Math.sin(this.time * 2.2) - 0.55) * 1.4;
    this.bodyGroup.position.y = hopCycle * 0.08;
    this.bodyGroup.scale.set(
      1 + breath * 0.028 - hopCycle * 0.05,
      1 - breath * 0.025 + hopCycle * 0.07,
      1 + breath * 0.032,
    );

    const throatPulse = 1 + Math.max(0, Math.sin(this.time * 4.4)) * 0.32;
    this.throatMesh.scale.set(1.05 * throatPulse, 0.65 * throatPulse, 1.05 * throatPulse);

    // Subtle ambush jaw gulp / snap
    const jawOpen = opts.isSnapping ? 0.36 : Math.max(0, Math.sin(this.time * 1.7) - 0.88) * 1.4;
    this.jawGroup.rotation.z = -jawOpen;

    // Hind leg flex during hop
    const flex = hopCycle * 0.45;
    this.legL.rotation.z = -flex;
    this.legR.rotation.z = -flex;
    this.armL.rotation.z = flex * 0.4;
    this.armR.rotation.z = flex * 0.4;
  }
}
