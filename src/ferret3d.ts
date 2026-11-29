import * as THREE from 'three';

export type FerretAction = 'patrol' | 'lunge' | 'bite';

export interface FerretPalette {
  cream: number;
  saddle: number;
  mask: number;
  paws: number;
  tailTip: number;
  nose: number;
  eye: number;
  fang: number;
}

export const FERRET_PALETTE: FerretPalette = {
  cream: 0xfef3c7,   // Warm champagne-cream coat
  saddle: 0xd6b88d,  // Soft fawn-sable back
  mask: 0x292524,    // Classic espresso bandit mask
  paws: 0x1c1917,    // Dark chocolate-black stockings
  tailTip: 0x1c1917, // Black-tipped fluffy tail
  nose: 0xfb7185,    // Cute rosy pink nose
  eye: 0x090a0f,     // Glossy onyx eyes
  fang: 0xffffff,    // Sharp white fangs
};

export interface Ferret3DOptions {
  scale?: number;
  palette?: Partial<FerretPalette>;
}

/**
 * Ferret3D:
 * 3D model of Fang the Apex Biter Ferret.
 * Features a long slinky articulated spine, classic bandit face mask,
 * dark stockings, fluffy black-tipped tail, and sharp fangs for aerial
 * acrobatic lunge-and-bite attacks.
 */
export class Ferret3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly spineGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly tailGroup = new THREE.Group();

  private readonly frontLeftLeg = new THREE.Group();
  private readonly frontRightLeg = new THREE.Group();
  private readonly hindLeftLeg = new THREE.Group();
  private readonly hindRightLeg = new THREE.Group();

  private animT = Math.random() * 10;
  private facing = 1;

  constructor(opts: Ferret3DOptions = {}) {
    const p: FerretPalette = { ...FERRET_PALETTE, ...(opts.palette ?? {}) };
    const scale = opts.scale ?? 1.0;

    const creamMat = new THREE.MeshStandardMaterial({ color: p.cream, roughness: 0.65, metalness: 0.04 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: p.saddle, roughness: 0.6, metalness: 0.05 });
    const maskMat = new THREE.MeshStandardMaterial({ color: p.mask, roughness: 0.55, metalness: 0.05 });
    const pawMat = new THREE.MeshStandardMaterial({ color: p.paws, roughness: 0.5, metalness: 0.06 });
    const noseMat = new THREE.MeshStandardMaterial({ color: p.nose, roughness: 0.3, metalness: 0.1 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: p.eye, roughness: 0.1, metalness: 0.3 });
    const fangMat = new THREE.MeshStandardMaterial({ color: p.fang, roughness: 0.2, metalness: 0.15 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.group.add(this.root);
    this.root.add(this.spineGroup);

    // 1. Long Slinky Articulated Ferret Body (+X forward)
    const torsoCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.42, 10, 16), saddleMat);
    torsoCore.rotation.z = Math.PI / 2;
    torsoCore.position.set(-0.04, 0.185, 0);
    torsoCore.castShadow = true;
    this.spineGroup.add(torsoCore);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), creamMat);
    chest.scale.set(0.20, 0.145, 0.138);
    chest.position.set(0.18, 0.185, 0);
    chest.castShadow = true;
    this.spineGroup.add(chest);

    const rump = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), saddleMat);
    rump.scale.set(0.19, 0.15, 0.145);
    rump.position.set(-0.25, 0.18, 0);
    rump.castShadow = true;
    this.spineGroup.add(rump);

    // 2. Fluffy Black-Tipped Tail (-X)
    this.tailGroup.position.set(-0.39, 0.18, 0);
    this.spineGroup.add(this.tailGroup);

    const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.22, 8, 12), saddleMat);
    tailBase.rotation.z = Math.PI / 2 - 0.35;
    tailBase.position.set(-0.11, 0.045, 0);
    this.tailGroup.add(tailBase);

    const tailTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.18, 8, 12), pawMat);
    tailTip.rotation.z = Math.PI / 2 - 0.52;
    tailTip.position.set(-0.28, 0.12, 0);
    this.tailGroup.add(tailTip);

    // 3. Bandit-Mask Head + Ears + Fangs
    this.headGroup.position.set(0.35, 0.26, 0);
    this.spineGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), creamMat);
    head.scale.set(0.15, 0.12, 0.125);
    head.castShadow = true;
    this.headGroup.add(head);

    // Classic sculpted bandit mask hugging across eyes
    const maskBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 6, 10), maskMat);
    maskBridge.rotation.x = Math.PI / 2;
    maskBridge.scale.set(1.05, 1.0, 0.88);
    maskBridge.position.set(0.052, 0.022, 0);
    this.headGroup.add(maskBridge);
    for (const side of [-1, 1]) {
      const maskPatch = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), maskMat);
      maskPatch.scale.set(1.15, 0.85, 0.65);
      maskPatch.position.set(0.058, 0.018, side * 0.088);
      this.headGroup.add(maskPatch);
    }

    // Muzzle & rosy nose
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), creamMat);
    muzzle.scale.set(1.25, 0.85, 0.95);
    muzzle.position.set(0.12, -0.025, 0);
    this.headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), noseMat);
    nose.position.set(0.195, -0.012, 0);
    this.headGroup.add(nose);

    // Lower jaw + tiny sharp fangs
    this.jawGroup.position.set(0.07, -0.055, 0);
    this.headGroup.add(this.jawGroup);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), creamMat);
    jaw.scale.set(1.3, 0.55, 0.8);
    jaw.position.set(0.04, 0, 0);
    this.jawGroup.add(jaw);

    for (const side of [-1, 1]) {
      const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.042, 6), fangMat);
      upperFang.rotation.z = Math.PI;
      upperFang.position.set(0.155, -0.045, side * 0.028);
      this.headGroup.add(upperFang);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
      eye.position.set(0.075, 0.028, side * 0.105);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), glintMat);
      glint.position.set(0.095, 0.038, side * 0.118);
      this.headGroup.add(glint);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), creamMat);
      ear.scale.set(0.5, 1.0, 0.85);
      ear.position.set(-0.04, 0.10, side * 0.095);
      this.headGroup.add(ear);
    }

    // 4. Short Dark-Stockinged Legs
    this.buildLeg(this.frontLeftLeg, pawMat, 0.18, 0.12, -0.10);
    this.buildLeg(this.frontRightLeg, pawMat, 0.18, 0.12, 0.10);
    this.buildLeg(this.hindLeftLeg, pawMat, -0.24, 0.12, -0.10);
    this.buildLeg(this.hindRightLeg, pawMat, -0.24, 0.12, 0.10);

    this.root.scale.setScalar(scale);
  }

  private buildLeg(grp: THREE.Group, mat: THREE.Material, x: number, y: number, z: number) {
    grp.position.set(x, y, z);
    this.spineGroup.add(grp);

    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.14, 8), mat);
    limb.position.set(0, -0.06, 0);
    limb.castShadow = true;
    grp.add(limb);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mat);
    paw.scale.set(1.3, 0.65, 1.0);
    paw.position.set(0.02, -0.12, 0);
    grp.add(paw);
  }

  public syncFromGame(
    opts: {
      vx?: number;
      vy?: number;
      dir?: number;
      ferretState?: FerretAction;
    },
    dt: number
  ) {
    this.animT += dt;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    const speed = Math.abs(vx);

    if (speed > 6) {
      this.facing = vx > 0 ? 1 : -1;
    } else if (opts.dir !== undefined && opts.dir !== 0) {
      this.facing = opts.dir > 0 ? 1 : -1;
    }

    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    this.root.rotation.y += (targetRotY - this.root.rotation.y) * Math.min(1, dt * 16);

    const t = this.animT;
    const state = opts.ferretState ?? 'patrol';

    if (state === 'bite') {
      // Vicious snapping & thrashing bite!
      this.spineGroup.position.y = 0.04;
      this.spineGroup.rotation.z = Math.sin(t * 28) * 0.22;
      this.headGroup.rotation.z = -0.15 + Math.sin(t * 32) * 0.25;
      this.jawGroup.rotation.z = -0.35 - Math.abs(Math.sin(t * 26)) * 0.35;
      this.tailGroup.rotation.z = Math.sin(t * 22) * 0.45;
      this.frontLeftLeg.rotation.z = 0.6;
      this.frontRightLeg.rotation.z = 0.6;
      this.hindLeftLeg.rotation.z = -0.6;
      this.hindRightLeg.rotation.z = -0.6;
    } else if (state === 'lunge') {
      // Aerodynamic mid-air acrobat leap!
      const pitch = THREE.MathUtils.clamp(-vy * 0.0014, -0.55, 0.65);
      this.spineGroup.position.y = 0.04;
      this.spineGroup.rotation.z = pitch;
      this.headGroup.rotation.z = 0.08;
      this.jawGroup.rotation.z = -0.25;
      this.tailGroup.rotation.z = -0.18 + Math.sin(t * 14) * 0.15;
      this.frontLeftLeg.rotation.z = 0.75;
      this.frontRightLeg.rotation.z = 0.75;
      this.hindLeftLeg.rotation.z = -0.85;
      this.hindRightLeg.rotation.z = -0.85;
    } else {
      // Slinky ferret war-dance bound!
      const moving = speed > 10;
      const boundPhase = t * (moving ? 16 : 3.5);
      const amp = moving ? 0.55 : 0.06;

      this.spineGroup.position.y = moving ? Math.abs(Math.sin(boundPhase)) * 0.07 : Math.sin(t * 2.8) * 0.01;
      this.spineGroup.rotation.z = moving ? Math.cos(boundPhase) * 0.14 : 0;
      this.headGroup.rotation.z = moving ? -Math.cos(boundPhase) * 0.10 : Math.sin(t * 3.5) * 0.05;
      this.jawGroup.rotation.z = 0;
      this.tailGroup.rotation.z = Math.sin(t * (moving ? 12 : 4)) * 0.22;

      this.frontLeftLeg.rotation.z = Math.sin(boundPhase) * amp;
      this.frontRightLeg.rotation.z = Math.sin(boundPhase + 0.3) * amp;
      this.hindLeftLeg.rotation.z = -Math.sin(boundPhase) * amp;
      this.hindRightLeg.rotation.z = -Math.sin(boundPhase + 0.3) * amp;
    }
  }
}
