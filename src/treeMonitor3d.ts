import * as THREE from 'three';

function shadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Sleek 3D Emerald Tree Monitor (Varanus prasinus) for ShopHabitat3D & Stage3D.
 * Features an elongated emerald-green body, dark dorsal chevron bands,
 * slender snout with golden-amber eyes, periodic forked-tongue flick,
 * four splayed climbing limbs, and a long sinuous prehensile tail.
 */
export class TreeMonitor3D {
  public readonly group = new THREE.Group();
  public readonly root = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly tongueGroup = new THREE.Group();
  private readonly tailSegments: THREE.Group[] = [];
  private readonly limbs: THREE.Group[] = [];

  private time = Math.random() * 10;
  private currentYaw = 0;

  constructor() {
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.36,
      metalness: 0.06,
    });
    const limeMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.42,
      metalness: 0.04,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      roughness: 0.48,
      metalness: 0.04,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0xd9f99d,
      roughness: 0.58,
      metalness: 0.02,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.15,
    });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1 });
    const glossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const tongueMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.3,
      emissive: 0x881337,
      emissiveIntensity: 0.2,
    });

    // Sleek elongated torso
    const torso = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.56, 8, 14), emeraldMat));
    torso.rotation.z = Math.PI / 2;
    torso.scale.set(1.0, 1.0, 1.15);
    torso.position.set(0, 0.22, 0);
    this.bodyGroup.add(torso);

    // Chartreuse underbelly
    const belly = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.52, 6, 12), bellyMat));
    belly.rotation.z = Math.PI / 2;
    belly.position.set(0, 0.17, 0);
    this.bodyGroup.add(belly);

    // Dark emerald dorsal chevron bands
    for (let i = 0; i < 5; i++) {
      const bx = -0.22 + i * 0.11;
      const band = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 6, 14, Math.PI * 1.05), bandMat), false, true);
      band.rotation.y = Math.PI / 2;
      band.rotation.z = -Math.PI * 0.025;
      band.position.set(bx, 0.23, 0);
      this.bodyGroup.add(band);
    }

    // Slender neck & pointed monitor head
    this.headGroup.position.set(0.36, 0.27, 0);
    this.bodyGroup.add(this.headGroup);

    const neck = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 12), emeraldMat));
    neck.rotation.z = Math.PI / 2 - 0.28;
    neck.position.set(-0.04, -0.01, 0);
    this.headGroup.add(neck);

    const skull = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.36, 12), emeraldMat));
    skull.rotation.z = -Math.PI / 2 + 0.08;
    skull.scale.set(0.82, 1.0, 1.08);
    skull.position.set(0.18, 0.05, 0);
    this.headGroup.add(skull);

    const throat = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bellyMat));
    throat.scale.set(1.45, 0.65, 0.85);
    throat.position.set(0.12, 0.0, 0);
    this.headGroup.add(throat);

    // Eyes
    for (const zSign of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeMat);
      eye.position.set(0.14, 0.09, zSign * 0.088);
      this.headGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), pupilMat);
      pupil.position.set(0.155, 0.09, zSign * 0.112);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), glossMat);
      glint.position.set(0.162, 0.1, zSign * 0.118);
      this.headGroup.add(glint);
    }

    // Forked tongue
    this.tongueGroup.position.set(0.34, 0.03, 0);
    this.headGroup.add(this.tongueGroup);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.14, 6), tongueMat);
    stem.rotation.z = -Math.PI / 2;
    stem.position.set(0.06, 0, 0);
    this.tongueGroup.add(stem);
    for (const zSign of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.065, 5), tongueMat);
      fork.rotation.z = -Math.PI / 2;
      fork.rotation.y = zSign * 0.35;
      fork.position.set(0.145, 0, zSign * 0.014);
      this.tongueGroup.add(fork);
    }

    // Four splayed climbing limbs with claws
    const limbSpecs: [number, number, number][] = [
      [0.2, 0.17, -1],
      [0.2, 0.17, 1],
      [-0.22, 0.17, -1],
      [-0.22, 0.17, 1],
    ];
    for (const [lx, ly, zSign] of limbSpecs) {
      const limb = new THREE.Group();
      limb.position.set(lx, ly, zSign * 0.13);

      const upper = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.12, 6, 8), limeMat));
      upper.rotation.x = zSign * 0.9;
      upper.position.set(0.02, -0.03, zSign * 0.07);
      limb.add(upper);

      const foot = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), emeraldMat));
      foot.scale.set(1.3, 0.45, 1.1);
      foot.position.set(0.06, -0.1, zSign * 0.13);
      limb.add(foot);

      for (const cOff of [-0.02, 0, 0.02]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.035, 5), clawMat);
        claw.rotation.z = -Math.PI / 2 + 0.3;
        claw.position.set(0.1, -0.11, zSign * 0.13 + cOff);
        limb.add(claw);
      }

      this.bodyGroup.add(limb);
      this.limbs.push(limb);
    }

    // Articulated sinuous prehensile tail
    let parent: THREE.Group = this.bodyGroup;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group();
      if (i === 0) {
        seg.position.set(-0.34, 0.21, 0);
      } else {
        seg.position.set(-0.14, 0, 0);
      }
      const r = 0.088 * (1 - i * 0.13);
      const mesh = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.13, 6, 10), i % 2 === 0 ? emeraldMat : bandMat));
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(-0.07, 0, 0);
      seg.add(mesh);
      parent.add(seg);
      this.tailSegments.push(seg);
      parent = seg;
    }
  }

  public syncFromGame(
    opts: {
      dir?: number;
      vx?: number;
      vy?: number;
    },
    dt: number,
  ) {
    this.time += Math.min(dt, 0.05);
    const dir = opts.dir ?? 1;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    const speed = Math.hypot(vx, vy);
    const moving = speed > 8;

    const targetYaw = dir >= 0 ? 0 : Math.PI;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 10);
    this.root.rotation.y = this.currentYaw;

    // Subtle body undulation & head alertness
    const walkFreq = moving ? 9.5 : 2.1;
    const walkAmp = moving ? 0.18 : 0.03;
    this.bodyGroup.rotation.y = Math.sin(this.time * walkFreq) * walkAmp * 0.35;
    this.headGroup.rotation.y = Math.sin(this.time * 1.8) * 0.14;
    this.headGroup.rotation.z = Math.sin(this.time * 2.4) * 0.05;

    // Periodic forked tongue flick
    const flickCycle = (this.time * 0.65) % 1;
    const flickOut = flickCycle > 0.82 ? Math.sin(((flickCycle - 0.82) / 0.18) * Math.PI) : 0;
    this.tongueGroup.visible = flickOut > 0.05;
    this.tongueGroup.scale.x = 0.2 + flickOut * 0.9;
    this.tongueGroup.rotation.z = Math.sin(this.time * 28) * 0.12 * flickOut;

    // Alternating lizard gait on limbs
    this.limbs.forEach((limb, idx) => {
      const phase = idx === 0 || idx === 3 ? 0 : Math.PI;
      limb.rotation.y = Math.sin(this.time * walkFreq + phase) * walkAmp;
    });

    // Sinuous prehensile tail wave
    this.tailSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(this.time * (moving ? 6.5 : 2.4) - i * 0.55) * (0.12 + i * 0.035);
      seg.rotation.z = Math.cos(this.time * 1.7 - i * 0.4) * 0.05;
    });
  }
}
