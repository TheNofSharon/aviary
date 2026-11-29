import * as THREE from 'three';

export type FrogAction = 'idle' | 'crouch' | 'leap' | 'land' | 'tongue';

export interface FrogPalette {
  body: number;
  backStripe: number;
  belly: number;
  throat: number;
  eyeGold: number;
  pupil: number;
  toePad: number;
}

export const FROG_PALETTE: FrogPalette = {
  body: 0x22c55e,       // Vibrant emerald green
  backStripe: 0x15803d, // Deep forest-green dorsal accents
  belly: 0xd9f99d,      // Soft chartreuse belly
  throat: 0xfef08a,     // Warm golden-cream inflatable vocal sac
  eyeGold: 0xfacc15,    // Glossy amber-gold frog iris
  pupil: 0x090a0f,      // Horizontal slit pupil
  toePad: 0xf97316,     // Bright tree-frog orange toe pads
};

export interface Frog3DOptions {
  scale?: number;
  palette?: Partial<FrogPalette>;
}

/**
 * Frog3D:
 * 3D model of Bouncer the Canopy Springer Frog.
 * Features a plump streamlined body, inflatable vocal throat sac,
 * bulbous golden-iris eyes, sticky orange-tipped front toes, and
 * spring-loaded hind jumping legs that extend mid-leap.
 */
export class Frog3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly throatSac = new THREE.Mesh();
  private readonly headGroup = new THREE.Group();

  private readonly frontLeftLeg = new THREE.Group();
  private readonly frontRightLeg = new THREE.Group();
  private readonly hindLeftThigh = new THREE.Group();
  private readonly hindLeftShin = new THREE.Group();
  private readonly hindRightThigh = new THREE.Group();
  private readonly hindRightShin = new THREE.Group();

  private readonly tongueGroup = new THREE.Group();
  private readonly tongueShaft: THREE.Mesh;
  private readonly tongueTip: THREE.Mesh;

  private animT = Math.random() * 10;
  private facing = 1;

  constructor(opts: Frog3DOptions = {}) {
    const p: FrogPalette = { ...FROG_PALETTE, ...(opts.palette ?? {}) };
    const scale = opts.scale ?? 1.0;

    const bodyMat = new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.28, metalness: 0.06 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: p.backStripe, roughness: 0.34, metalness: 0.05 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: p.belly, roughness: 0.5, metalness: 0.02 });
    const throatMat = new THREE.MeshStandardMaterial({ color: p.throat, roughness: 0.42, metalness: 0.04 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: p.eyeGold, roughness: 0.14, metalness: 0.2 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: p.pupil, roughness: 0.1, metalness: 0.3 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const padMat = new THREE.MeshStandardMaterial({ color: p.toePad, roughness: 0.35, metalness: 0.08 });

    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    // 1. Plump Frog Torso (+X is forward)
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 14), bodyMat);
    torso.scale.set(0.32, 0.21, 0.25);
    torso.position.set(-0.02, 0.22, 0);
    torso.rotation.z = 0.22;
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), bellyMat);
    belly.scale.set(0.28, 0.14, 0.22);
    belly.position.set(0.0, 0.17, 0);
    belly.rotation.z = 0.22;
    this.bodyGroup.add(belly);

    // Dorsal spots / ridge
    for (const [sx, sy, sz, sr] of [
      [-0.08, 0.39, 0.09, 0.055],
      [-0.08, 0.39, -0.09, 0.055],
      [-0.20, 0.33, 0.06, 0.045],
      [-0.20, 0.33, -0.06, 0.045],
    ]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 8, 8), stripeMat);
      spot.scale.set(1.2, 0.55, 1.0);
      spot.position.set(sx, sy, sz);
      this.bodyGroup.add(spot);
    }

    // 2. Head + Inflatable Throat Sac + Bulbous Golden Eyes
    this.headGroup.position.set(0.22, 0.30, 0);
    this.bodyGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), bodyMat);
    head.scale.set(0.20, 0.14, 0.22);
    head.castShadow = true;
    this.headGroup.add(head);

    // Wide frog smile line
    const snout = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), bodyMat);
    snout.scale.set(0.14, 0.09, 0.18);
    snout.position.set(0.11, -0.02, 0);
    this.headGroup.add(snout);

    // Inflatable vocal throat sac
    this.throatSac.geometry = new THREE.SphereGeometry(0.12, 12, 10);
    this.throatSac.material = throatMat;
    this.throatSac.scale.set(1.1, 0.75, 1.15);
    this.throatSac.position.set(0.04, -0.10, 0);
    this.headGroup.add(this.throatSac);

    // Bulbous Golden Eyes
    for (const side of [-1, 1]) {
      const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), bodyMat);
      eyeSocket.position.set(0.04, 0.11, side * 0.13);
      this.headGroup.add(eyeSocket);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), eyeMat);
      iris.position.set(0.06, 0.12, side * 0.145);
      this.headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.03), pupilMat);
      pupil.position.set(0.085, 0.12, side * 0.195);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
      glint.position.set(0.105, 0.145, side * 0.195);
      this.headGroup.add(glint);
    }

    // 3. Front Legs with Orange Sticky Toe Pads
    this.buildFrontLeg(this.frontLeftLeg, bodyMat, padMat, -1);
    this.buildFrontLeg(this.frontRightLeg, bodyMat, padMat, 1);

    // 4. Muscular Spring Hind Legs
    this.buildHindLeg(this.hindLeftThigh, this.hindLeftShin, bodyMat, padMat, -1);
    this.buildHindLeg(this.hindRightThigh, this.hindRightShin, bodyMat, padMat, 1);

    // 5. Snappy Pink Punching Tongue (anchored at snout)
    const tongueMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.12,
      roughness: 0.25,
      metalness: 0.05,
    });
    this.tongueGroup.position.set(0.14, -0.02, 0);
    this.tongueGroup.visible = false;
    this.headGroup.add(this.tongueGroup);

    this.tongueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 1, 8), tongueMat);
    this.tongueShaft.rotation.z = -Math.PI / 2;
    this.tongueShaft.position.x = 0.5;
    this.tongueGroup.add(this.tongueShaft);

    this.tongueTip = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), tongueMat);
    this.tongueTip.scale.set(1.15, 0.95, 0.95);
    this.tongueTip.position.x = 1.0;
    this.tongueGroup.add(this.tongueTip);

    this.root.scale.setScalar(scale);
  }

  private buildFrontLeg(grp: THREE.Group, mat: THREE.Material, padMat: THREE.Material, side: number) {
    grp.position.set(0.14, 0.17, side * 0.18);
    this.bodyGroup.add(grp);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.18, 8), mat);
    arm.position.set(0.04, -0.08, side * 0.03);
    arm.rotation.z = 0.25;
    arm.rotation.x = side * -0.15;
    arm.castShadow = true;
    grp.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), padMat);
    hand.scale.set(1.4, 0.45, 1.2);
    hand.position.set(0.08, -0.16, side * 0.04);
    grp.add(hand);
  }

  private buildHindLeg(
    thighGrp: THREE.Group,
    shinGrp: THREE.Group,
    mat: THREE.Material,
    padMat: THREE.Material,
    side: number
  ) {
    thighGrp.position.set(-0.18, 0.14, side * 0.19);
    this.bodyGroup.add(thighGrp);

    // Thick folded frog thigh
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), mat);
    thigh.scale.set(0.17, 0.075, 0.07);
    thigh.position.set(0.06, 0.04, side * 0.04);
    thigh.rotation.z = 0.48;
    thigh.rotation.y = side * 0.22;
    thigh.castShadow = true;
    thighGrp.add(thigh);

    // Knee -> Shin folded back
    shinGrp.position.set(0.16, 0.10, side * 0.07);
    thighGrp.add(shinGrp);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.026, 0.26, 8), mat);
    shin.position.set(-0.09, -0.10, 0);
    shin.rotation.z = -0.78;
    shin.castShadow = true;
    shinGrp.add(shin);

    // Webbed spring foot with orange toe tips
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.08), padMat);
    foot.position.set(-0.14, -0.21, side * 0.02);
    shinGrp.add(foot);
  }

  public syncFromGame(
    opts: {
      vx?: number;
      vy?: number;
      dir?: number;
      frogState?: FrogAction;
      tongueDx?: number;
      tongueDy?: number;
      tongueExt?: number;
    },
    dt: number
  ) {
    this.animT += dt;
    const vx = opts.vx ?? 0;
    const vy = opts.vy ?? 0;
    if (Math.abs(vx) > 6) {
      this.facing = vx > 0 ? 1 : -1;
    } else if (opts.dir !== undefined && opts.dir !== 0) {
      this.facing = opts.dir > 0 ? 1 : -1;
    }

    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    let yawDiff = targetRotY - this.root.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.root.rotation.y += yawDiff * Math.min(1, dt * 16);

    const t = this.animT;
    const state = opts.frogState ?? 'idle';

    if (state === 'tongue' && (opts.tongueExt ?? 0) > 0.02) {
      const ext = opts.tongueExt ?? 0;
      const tdx = opts.tongueDx ?? this.facing * 2.5;
      const tdy = opts.tongueDy ?? 2.0;
      const localDx = tdx * this.facing;
      const dist = Math.max(0.4, Math.hypot(localDx, tdy));
      const angle = Math.atan2(tdy, Math.max(0.25, localDx));

      this.bodyGroup.position.y = 0.02;
      this.bodyGroup.scale.set(1.06, 0.96, 1.04);
      this.bodyGroup.rotation.z = THREE.MathUtils.clamp(angle * 0.35, -0.35, 0.45);
      this.headGroup.rotation.z = THREE.MathUtils.clamp(angle * 0.55, -0.45, 0.65);

      this.tongueGroup.visible = true;
      this.tongueGroup.rotation.z = angle - this.bodyGroup.rotation.z - this.headGroup.rotation.z;
      const len = dist * ext;
      this.tongueShaft.scale.set(1, Math.max(0.05, len), 1);
      this.tongueShaft.position.x = len * 0.5;
      this.tongueTip.position.x = len;
      const tipScale = 0.85 + ext * 0.55;
      this.tongueTip.scale.set(1.15 * tipScale, 0.95 * tipScale, 0.95 * tipScale);
      this.throatSac.scale.set(1.3, 0.85, 1.25);
    } else if (state === 'crouch') {
      this.tongueGroup.visible = false;
      this.headGroup.rotation.z = 0;
      // Squats down loading hind springs
      this.bodyGroup.position.y = -0.06;
      this.bodyGroup.scale.set(1.16, 0.72, 1.14);
      this.bodyGroup.rotation.z = 0.18;
      this.hindLeftThigh.rotation.z = 0.22;
      this.hindRightThigh.rotation.z = 0.22;
      this.hindLeftShin.rotation.z = -0.18;
      this.hindRightShin.rotation.z = -0.18;
      this.frontLeftLeg.rotation.z = -0.25;
      this.frontRightLeg.rotation.z = -0.25;
      this.throatSac.scale.set(1.15, 0.8, 1.15);
    } else if (state === 'leap') {
      this.tongueGroup.visible = false;
      this.headGroup.rotation.z = 0;
      // Mid-air canopy spring! Legs kick straight out behind (-X)!
      const pitch = THREE.MathUtils.clamp(-vy * 0.0014, -0.55, 0.62);
      this.bodyGroup.position.y = 0.05;
      this.bodyGroup.scale.set(1.18, 0.86, 0.92);
      this.bodyGroup.rotation.z = pitch;

      // Swing thigh +146° & unfold knee +152° so thighs, shins, and webbed feet stretch straight back (-X)!
      this.hindLeftThigh.rotation.z = 2.55;
      this.hindRightThigh.rotation.z = 2.55;
      this.hindLeftShin.rotation.z = 2.65;
      this.hindRightShin.rotation.z = 2.65;

      // Front arms reach forward for landing
      this.frontLeftLeg.rotation.z = 0.78;
      this.frontRightLeg.rotation.z = 0.78;
      this.throatSac.scale.set(0.9, 0.65, 0.95);
    } else if (state === 'land') {
      this.tongueGroup.visible = false;
      this.headGroup.rotation.z = -0.04;
      // Cushioned impact squash on branch/ground touchdown
      this.bodyGroup.position.y = -0.055;
      this.bodyGroup.scale.set(1.18, 0.75, 1.16);
      this.bodyGroup.rotation.z = -0.06;
      this.hindLeftThigh.rotation.z = 0.18;
      this.hindRightThigh.rotation.z = 0.18;
      this.hindLeftShin.rotation.z = -0.14;
      this.hindRightShin.rotation.z = -0.14;
      this.frontLeftLeg.rotation.z = -0.2;
      this.frontRightLeg.rotation.z = -0.2;
      this.throatSac.scale.set(1.12, 0.78, 1.12);
    } else {
      this.tongueGroup.visible = false;
      this.headGroup.rotation.z = 0;
      // Grounded idle perch: planted feet, calm breathing, and periodic vocal throat-sac croak (no nonstop bouncing in place!)
      const breath = Math.sin(t * 3.0);
      const croakWave = Math.max(0, Math.sin(t * 1.9) - 0.52) / 0.48;
      this.bodyGroup.position.y = 0;
      this.bodyGroup.scale.set(
        1 + breath * 0.022,
        1 - breath * 0.018 + croakWave * 0.03,
        1 + breath * 0.025
      );
      this.bodyGroup.rotation.z = 0.04 + croakWave * 0.05;

      this.throatSac.scale.set(
        1.0 + breath * 0.06 + croakWave * 0.48,
        0.75 + breath * 0.05 + croakWave * 0.52,
        1.05 + breath * 0.06 + croakWave * 0.42
      );

      this.hindLeftThigh.rotation.z = 0;
      this.hindRightThigh.rotation.z = 0;
      this.hindLeftShin.rotation.z = 0;
      this.hindRightShin.rotation.z = 0;
      this.frontLeftLeg.rotation.z = 0;
      this.frontRightLeg.rotation.z = 0;
    }
  }
}
