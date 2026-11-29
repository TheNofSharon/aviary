import * as THREE from 'three';

export interface HummingbirdPalette {
  crown: number;
  back: number;
  gorget: number;
  gorgetEmissive: number;
  belly: number;
  wing: number;
  wingBlur: number;
  tail: number;
  tailTip: number;
  bill: number;
  eye: number;
}

export const HUMMINGBIRD_PALETTE: HummingbirdPalette = {
  crown: 0x10b981,          // Iridescent emerald crown
  back: 0x059669,           // Deep metallic emerald-jade back
  gorget: 0xf43f5e,         // Shimmering ruby-magenta throat gorget
  gorgetEmissive: 0xbe123c, // Warm ruby iridescence
  belly: 0xf8fafc,          // Crisp pearl-white breast
  wing: 0x1e293b,           // Sleek slate-indigo flight feathers
  wingBlur: 0x99f6e4,       // Translucent aquamarine wing-blur fan
  tail: 0x0f766e,           // Teal-emerald tail base
  tailTip: 0x0f172a,        // Deep sapphire-black forked tail tips
  bill: 0x18181b,           // Glossy needle-fine obsidian bill
  eye: 0x090a0f,            // Onyx eye
};

export interface Hummingbird3DOptions {
  scale?: number;
  palette?: Partial<HummingbirdPalette>;
}

/**
 * Hummingbird3D:
 * Dedicated 3D model of Zephyr the Hummingbird.
 * Features an upright hovering posture, iridescent emerald plumage,
 * shimmering ruby-rose throat gorget, needle-fine long bill,
 * forked tail, tucked tiny feet, and swept-back scimitar wings
 * with figure-8 hummingbird wingbeat + translucent blur fans.
 */
export class Hummingbird3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();
  private readonly leftBlur: THREE.Mesh;
  private readonly rightBlur: THREE.Mesh;
  private readonly gorgetMat: THREE.MeshStandardMaterial;
  private readonly wingMat: THREE.MeshStandardMaterial;
  private readonly blurMat: THREE.MeshBasicMaterial;

  private animT = Math.random() * 10;
  private facing = 1;

  constructor(opts: Hummingbird3DOptions = {}) {
    const p: HummingbirdPalette = { ...HUMMINGBIRD_PALETTE, ...(opts.palette ?? {}) };
    const scale = opts.scale ?? 1.0;

    const crownMat = new THREE.MeshStandardMaterial({
      color: p.crown,
      roughness: 0.2,
      metalness: 0.45,
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: p.back,
      roughness: 0.24,
      metalness: 0.42,
    });
    this.gorgetMat = new THREE.MeshStandardMaterial({
      color: p.gorget,
      emissive: p.gorgetEmissive,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.55,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: p.belly,
      roughness: 0.55,
      metalness: 0.04,
    });
    this.wingMat = new THREE.MeshStandardMaterial({
      color: p.wing,
      roughness: 0.34,
      metalness: 0.22,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.blurMat = new THREE.MeshBasicMaterial({
      color: p.wingBlur,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: p.tail,
      roughness: 0.28,
      metalness: 0.35,
    });
    const tailTipMat = new THREE.MeshStandardMaterial({
      color: p.tailTip,
      roughness: 0.3,
      metalness: 0.25,
    });
    const billMat = new THREE.MeshStandardMaterial({
      color: p.bill,
      roughness: 0.18,
      metalness: 0.35,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: p.eye,
      roughness: 0.08,
      metalness: 0.3,
    });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    // 1. Sleek Teardrop Torso (+X forward, upright hover pitch)
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 16), backMat);
    torso.scale.set(0.24, 0.15, 0.145);
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    // Pearl-white chest & lower belly
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 14), bellyMat);
    chest.scale.set(0.20, 0.135, 0.13);
    chest.position.set(0.02, -0.025, 0);
    this.bodyGroup.add(chest);

    // Subtle tucked tiny feet under lower belly
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), billMat);
      foot.scale.set(1.4, 0.7, 0.8);
      foot.position.set(-0.04, -0.135, side * 0.045);
      this.bodyGroup.add(foot);
    }

    // 2. Head + Iridescent Emerald Crown + Ruby Gorget + Needle Bill
    this.headGroup.position.set(0.18, 0.11, 0);
    this.bodyGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), crownMat);
    head.scale.set(1.08, 0.96, 0.95);
    head.castShadow = true;
    this.headGroup.add(head);

    // Shimmering Ruby-Magenta Gorget (throat & bib)
    const gorget = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), this.gorgetMat);
    gorget.scale.set(1.05, 0.88, 0.92);
    gorget.position.set(0.03, -0.045, 0);
    this.headGroup.add(gorget);

    // Cheek gorget flare feathers
    for (const side of [-1, 1]) {
      const cheekFlare = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.09, 6), this.gorgetMat);
      cheekFlare.rotation.z = Math.PI / 2 + 0.35;
      cheekFlare.rotation.y = side * -0.25;
      cheekFlare.position.set(-0.02, -0.045, side * 0.072);
      this.headGroup.add(cheekFlare);
    }

    // Glossy eyes + tiny white post-ocular spot (classic hummingbird marking!)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), eyeMat);
      eye.position.set(0.055, 0.022, side * 0.092);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), whiteMat);
      glint.position.set(0.072, 0.032, side * 0.104);
      this.headGroup.add(glint);

      const postSpot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), whiteMat);
      postSpot.scale.set(1.4, 0.8, 0.5);
      postSpot.position.set(0.018, 0.026, side * 0.098);
      this.headGroup.add(postSpot);
    }

    // Long Needle-Fine Obsidian Bill
    const bill = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.44, 10), billMat);
    bill.rotation.z = -Math.PI / 2 - 0.05;
    bill.position.set(0.32, -0.012, 0);
    bill.castShadow = true;
    this.headGroup.add(bill);

    // 3. Elegantly Forked V-Tail
    this.tailGroup.position.set(-0.22, -0.02, 0);
    this.bodyGroup.add(this.tailGroup);

    for (const side of [-1, 1]) {
      const fork = new THREE.Group();
      fork.rotation.y = side * 0.22;
      fork.rotation.z = 0.18;
      this.tailGroup.add(fork);

      const baseFeather = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), tailMat);
      baseFeather.scale.set(1.0, 0.08, 0.28);
      baseFeather.position.set(-0.10, 0, side * 0.025);
      fork.add(baseFeather);

      const tipFeather = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 6), tailTipMat);
      tipFeather.rotation.z = Math.PI / 2;
      tipFeather.scale.set(0.3, 1, 1.0);
      tipFeather.position.set(-0.26, 0, side * 0.03);
      fork.add(tipFeather);

      const whiteCorner = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), whiteMat);
      whiteCorner.scale.set(1.5, 0.4, 0.8);
      whiteCorner.position.set(-0.29, 0, side * 0.04);
      fork.add(whiteCorner);
    }

    // 4. Swept-Back Scimitar Wings + Translucent Motion-Blur Fans
    this.leftBlur = this.buildWing(this.leftWing, backMat, this.wingMat, this.blurMat, -1);
    this.rightBlur = this.buildWing(this.rightWing, backMat, this.wingMat, this.blurMat, 1);

    this.root.scale.setScalar(scale);
  }

  private buildWing(
    wingGrp: THREE.Group,
    covertMat: THREE.Material,
    featherMat: THREE.Material,
    blurMat: THREE.Material,
    side: number
  ): THREE.Mesh {
    wingGrp.position.set(0.05, 0.08, side * 0.09);
    this.bodyGroup.add(wingGrp);

    // Emerald shoulder covert
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), covertMat);
    shoulder.scale.set(1.3, 0.5, 1.6);
    shoulder.position.set(-0.02, 0, side * 0.09);
    wingGrp.add(shoulder);

    // Sleek tapered scimitar wing (translucent in flight like IRL hummingbird blur)
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), featherMat);
    blade.scale.set(0.26, 0.04, 1.0);
    blade.position.set(-0.06, 0.005, side * 0.22);
    blade.rotation.y = side * -0.34;
    wingGrp.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.20, 6), featherMat);
    tip.rotation.x = side * (Math.PI / 2);
    tip.rotation.z = side * 0.32;
    tip.scale.set(1.0, 1.0, 0.18);
    tip.position.set(-0.15, 0.005, side * 0.44);
    wingGrp.add(tip);

    // Wide translucent aquamarine motion-blur fan
    const blurFan = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 18, side < 0 ? -Math.PI * 0.92 : Math.PI * 0.08, Math.PI * 0.84),
      blurMat
    );
    blurFan.rotation.x = -Math.PI / 2;
    blurFan.position.set(-0.05, 0.004, side * 0.14);
    wingGrp.add(blurFan);
    return blurFan;
  }

  public syncFromGame(
    opts: {
      vx?: number;
      vy?: number;
      dir?: number;
      blowing?: boolean;
    },
    dt: number
  ) {
    this.animT += dt;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    const speed = Math.hypot(vx, vy);

    if (Math.abs(vx) > 8) {
      this.facing = vx > 0 ? 1 : -1;
    } else if (opts.dir !== undefined && opts.dir !== 0) {
      this.facing = opts.dir > 0 ? 1 : -1;
    }

    // Smooth turn
    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    this.root.rotation.y += (targetRotY - this.root.rotation.y) * Math.min(1, dt * 16);

    const t = this.animT;
    const blowing = !!opts.blowing;

    // Upright hovering posture (pitches slightly more forward when darting fast)
    const forwardTilt = THREE.MathUtils.clamp(speed * 0.0008, 0, 0.28);
    this.bodyGroup.rotation.z = 0.52 - forwardTilt + Math.sin(t * 7) * 0.03;
    this.bodyGroup.position.y = Math.sin(t * 9) * 0.025;

    // Keep head & needle bill steady and level while body hovers!
    this.headGroup.rotation.z = -this.bodyGroup.rotation.z * 0.85 + Math.sin(t * 5.2) * 0.04;

    // Shimmering ruby gorget iridescence
    this.gorgetMat.emissiveIntensity = 0.25 + 0.2 * Math.sin(t * 6.5);

    // Ultra-fast IRL hummingbird figure-8 wingbeat blur!
    const freq = blowing ? 98 : 74;
    const phase = t * freq;
    const flap = Math.sin(phase) * 0.82;
    const sweep = Math.cos(phase) * 0.44;
    const twist = Math.sin(phase * 2) * 0.26;

    this.leftWing.rotation.x = flap;
    this.leftWing.rotation.y = sweep;
    this.leftWing.rotation.z = twist;

    this.rightWing.rotation.x = -flap;
    this.rightWing.rotation.y = -sweep;
    this.rightWing.rotation.z = twist;

    // Wings become semi-transparent blur in motion
    this.wingMat.opacity = blowing ? 0.20 : 0.34;
    this.blurMat.opacity = blowing ? 0.38 : 0.24;
    this.leftBlur.visible = true;
    this.rightBlur.visible = true;

    // Forked tail fans & bobs subtly for hover balance
    this.tailGroup.rotation.z = 0.12 + Math.sin(t * 14) * (blowing ? 0.18 : 0.07);
  }
}
