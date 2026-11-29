import * as THREE from 'three';

export interface Mama3DOptions {
  scale?: number;
}

export interface MamaSyncState {
  dir?: number;
  vx?: number;
  vy?: number;
  mamaState?: 'fly' | 'perch' | 'layEgg';
  /** 0.0 = just laid/hatched (slim), 1.0 = full-term pregnant belly (like Prego in Insaniquarium). */
  pregnancy?: number;
}

/**
 * 3D Mama Dove (`mama` companion, World 2-1):
 * A snow-white & pearl-cream dove with broad graceful wings, fanned tail, rosy cheeks,
 * and a Prego-style swelling belly animation that visibly grows round and glows warmly
 * as she prepares to lay a nest egg or birth a free baby songbird.
 */
export class Mama3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly bellyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();

  private readonly bellyMat: THREE.MeshStandardMaterial;
  private clock = Math.random() * 6;
  private baseScale = 1.0;

  constructor(opts: Mama3DOptions = {}) {
    this.baseScale = opts.scale ?? 1.0;

    this.bellyMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      roughness: 0.65,
      metalness: 0.04,
    });

    this.group.add(this.root);
    this.buildModel();
    this.group.scale.setScalar(this.baseScale);
  }

  private buildModel() {
    // Warm Mama Songbird plumage (chestnut-rufous back/crown, golden-cream breast, cinnamon wingtips)
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0x9a5b32,
      roughness: 0.68,
      metalness: 0.03,
    });
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.72,
      metalness: 0.03,
    });
    const wingTipMat = new THREE.MeshStandardMaterial({
      color: 0x5c3317,
      roughness: 0.7,
      metalness: 0.04,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.15,
    });
    const footMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      roughness: 0.55,
      metalness: 0.05,
    });
    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      roughness: 0.65,
      metalness: 0.02,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.15,
      metalness: 0.25,
    });
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.root.add(this.bodyGroup);

    // 1. Sleek Upper Dove Back & Shoulders (facing +X)
    const backGeo = new THREE.SphereGeometry(0.24, 18, 14);
    backGeo.scale(1.38, 0.92, 0.92);
    const backMesh = new THREE.Mesh(backGeo, whiteMat);
    backMesh.position.set(0, 0.02, 0);
    this.bodyGroup.add(backMesh);

    // 2. Prego-style Swelling Belly (visibly grows round & glows warmly when pregnant!)
    this.bellyGroup.position.set(0.04, -0.07, 0);
    this.bodyGroup.add(this.bellyGroup);

    const bellyGeo = new THREE.SphereGeometry(0.21, 20, 16);
    bellyGeo.scale(1.18, 0.95, 0.96);
    const bellyMesh = new THREE.Mesh(bellyGeo, this.bellyMat);
    this.bellyGroup.add(bellyMesh);

    // Soft pearl-cream chest bib
    const bibGeo = new THREE.SphereGeometry(0.18, 16, 14);
    bibGeo.scale(0.95, 1.02, 0.88);
    const bib = new THREE.Mesh(bibGeo, pearlMat);
    bib.position.set(0.20, 0.03, 0);
    this.bodyGroup.add(bib);

    // 3. Graceful Dove Head, Crown, Rose-Gold Beak & Rosy Cheeks
    this.headGroup.position.set(0.30, 0.22, 0);
    this.bodyGroup.add(this.headGroup);

    const skullGeo = new THREE.SphereGeometry(0.165, 18, 16);
    skullGeo.scale(1.1, 1.0, 0.96);
    this.headGroup.add(new THREE.Mesh(skullGeo, whiteMat));

    // Delicate dove crest tuft
    const crestGeo = new THREE.ConeGeometry(0.05, 0.13, 8);
    crestGeo.rotateZ(0.45);
    const crest = new THREE.Mesh(crestGeo, pearlMat);
    crest.position.set(-0.07, 0.17, 0);
    this.headGroup.add(crest);

    // Gentle dove beak
    const beakGeo = new THREE.ConeGeometry(0.048, 0.15, 10);
    beakGeo.rotateZ(-Math.PI * 0.54);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0.20, -0.02, 0);
    this.headGroup.add(beak);

    // Expressive eyes + rosy cheeks
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), eyeMat);
      eye.position.set(0.09, 0.04, side * 0.125);
      this.headGroup.add(eye);

      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), shineMat);
      shine.position.set(0.118, 0.056, side * 0.145);
      this.headGroup.add(shine);

      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), cheekMat);
      cheek.scale.set(0.7, 0.6, 1.0);
      cheek.position.set(0.08, -0.035, side * 0.142);
      this.headGroup.add(cheek);
    }

    // 4. Broad Multi-Layered Dove Wings
    for (const side of [-1, 1]) {
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(0.04, 0.11, side * 0.18);
      this.bodyGroup.add(wGroup);

      const innerWingGeo = new THREE.BoxGeometry(0.32, 0.036, 0.44);
      const innerWing = new THREE.Mesh(innerWingGeo, whiteMat);
      innerWing.position.set(-0.02, 0, side * 0.22);
      wGroup.add(innerWing);

      const outerWingGeo = new THREE.BoxGeometry(0.26, 0.028, 0.42);
      const outerWing = new THREE.Mesh(outerWingGeo, pearlMat);
      outerWing.position.set(-0.07, 0, side * 0.56);
      outerWing.rotation.y = side * -0.18;
      wGroup.add(outerWing);

      // Feathered primary tips
      for (let f = 0; f < 3; f++) {
        const tipGeo = new THREE.ConeGeometry(0.042, 0.22, 6);
        tipGeo.rotateX(side * Math.PI * 0.5);
        const tip = new THREE.Mesh(tipGeo, wingTipMat);
        tip.position.set(-0.02 - f * 0.065, 0, side * (0.76 + f * 0.02));
        tip.rotation.y = side * (-0.12 - f * 0.12);
        wGroup.add(tip);
      }
    }

    // 5. Fanned 5-Feather Dove Tail
    this.tailGroup.position.set(-0.32, 0.02, 0);
    this.bodyGroup.add(this.tailGroup);
    for (let i = -2; i <= 2; i++) {
      const tGeo = new THREE.BoxGeometry(0.32, 0.022, 0.085);
      const tMesh = new THREE.Mesh(tGeo, i % 2 === 0 ? whiteMat : pearlMat);
      tMesh.position.set(-0.14, 0, i * 0.048);
      tMesh.rotation.y = i * 0.12;
      this.tailGroup.add(tMesh);
    }

    // 6. Coral-Pink Dove Feet
    for (const side of [-1, 1]) {
      const leg = side < 0 ? this.legL : this.legR;
      leg.position.set(0.02, -0.20, side * 0.09);
      this.bodyGroup.add(leg);

      const shank = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.10, 6, 6), footMat);
      shank.position.y = -0.05;
      leg.add(shank);

      const toes = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.06), footMat);
      toes.position.set(0.03, -0.11, 0);
      leg.add(toes);
    }
  }

  syncFromGame(state: MamaSyncState, dt: number) {
    this.clock += dt;
    const t = this.clock;
    const dir = (state.dir ?? 1) >= 0 ? 1 : -1;
    const vy = state.vy ?? 0;
    const mState = state.mamaState ?? 'fly';
    const preg = THREE.MathUtils.clamp(state.pregnancy ?? 0, 0, 1);

    // Face flight direction (+X / -X) angled slightly toward camera (+Z)
    this.root.rotation.y = dir >= 0 ? -0.18 : Math.PI + 0.18;

    // ---- Prego-style Belly Pregnancy Animation! ----
    // Belly starts slim (1.0) and swells noticeably round (up to ~1.78x height/width/depth)
    // with a gentle pulsing heartbeat when full-term (preg > 0.65)!
    const nearFull = Math.max(0, (preg - 0.6) / 0.4);
    const heartbeat = nearFull * Math.sin(t * 10) * 0.065;
    const bellyScaleX = 1.0 + preg * 0.52 + heartbeat;
    const bellyScaleY = 1.0 + preg * 0.78 + heartbeat * 1.25;
    const bellyScaleZ = 1.0 + preg * 0.62 + heartbeat;
    this.bellyGroup.scale.set(bellyScaleX, bellyScaleY, bellyScaleZ);
    // Drop belly center slightly downward as it gets heavier & rounder
    this.bellyGroup.position.set(0.05 + preg * 0.03, -0.07 - preg * 0.10, 0);

    // Warm golden glow on her belly as she's about to lay/birth
    this.bellyMat.emissiveIntensity = nearFull * (0.28 + Math.sin(t * 8) * 0.14);

    if (mState === 'perch') {
      // Perched calmly on a branch: wings folded neatly down at sides, gentle head look
      this.bodyGroup.position.y = 0.0 + Math.sin(t * 2.8) * 0.015;
      this.bodyGroup.rotation.z = 0.06;
      this.wingL.rotation.x = 1.18;
      this.wingR.rotation.x = -1.18;
      this.wingL.rotation.z = -0.35;
      this.wingR.rotation.z = -0.35;
      this.headGroup.rotation.y = Math.sin(t * 2.1) * 0.22;
      this.headGroup.rotation.z = Math.sin(t * 3.4) * 0.05;
      this.tailGroup.rotation.z = -0.12 + Math.sin(t * 3.0) * 0.04;
      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
      return;
    }

    // Flying or descending to lay egg in nest: graceful dove wing-beats!
    const flapSpeed = mState === 'layEgg' ? 16 : 12.5;
    const flap = Math.sin(t * flapSpeed) * 0.82;
    this.wingL.rotation.x = flap;
    this.wingR.rotation.x = -flap;
    this.wingL.rotation.z = 0;
    this.wingR.rotation.z = 0;

    this.bodyGroup.position.y = Math.cos(t * flapSpeed) * -0.06;
    const pitch = THREE.MathUtils.clamp((-vy / 220) * 0.35, -0.35, 0.35);
    this.bodyGroup.rotation.z = pitch;
    this.headGroup.rotation.y = Math.sin(t * 2.5) * 0.08;
    this.headGroup.rotation.z = -pitch * 0.4;
    this.tailGroup.rotation.z = 0.08 + Math.sin(t * 6) * 0.06;

    // Feet tucked back in flight (extended down when landing on nest)
    const footAngle = mState === 'layEgg' ? 0.15 : -0.65;
    this.legL.rotation.z = footAngle;
    this.legR.rotation.z = footAngle;
  }
}
