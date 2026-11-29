import * as THREE from 'three';

export interface FireflyPalette {
  head: number;
  collar: number;
  elytra: number;
  abdomenTop: number;
  lantern: number;
  lanternEmissive: number;
  wing: number;
  eye: number;
}

export const FIREFLY_PALETTE: FireflyPalette = {
  head: 0x1e293b,           // Deep midnight slate
  collar: 0xf97316,         // Classic lightning-bug warm orange pronotum
  elytra: 0x334155,         // Dark charcoal-indigo wing covers
  abdomenTop: 0x475569,     // Upper abdomen segments
  lantern: 0xfef08a,        // Warm cream-yellow bioluminescent tail
  lanternEmissive: 0xfacc15,// Bright golden-solar glow
  wing: 0xfef9c3,           // Delicate translucent pale-gold flight wings
  eye: 0x090a0f,            // Glossy onyx eyes
};

export interface Firefly3DOptions {
  scale?: number;
  palette?: Partial<FireflyPalette>;
}

/**
 * Firefly3D:
 * 3D model of Sparky the Solar Energizer Firefly.
 * Features a classic lightning-bug orange collar, lifted elytra wing covers,
 * rapid translucent flight wings, cute antennae, and a pulsing bioluminescent
 * lantern abdomen with a real Three.js PointLight that illuminates nearby canopy!
 */
export class Firefly3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly leftElytron = new THREE.Group();
  private readonly rightElytron = new THREE.Group();
  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();
  private readonly leftAntenna = new THREE.Group();
  private readonly rightAntenna = new THREE.Group();
  private readonly lanternMat: THREE.MeshStandardMaterial;
  private readonly lanternLight: THREE.PointLight;
  private readonly haloMesh: THREE.Mesh;
  private readonly haloMat: THREE.MeshBasicMaterial;

  private animT = Math.random() * 10;
  private facing = 1;

  constructor(opts: Firefly3DOptions = {}) {
    const p: FireflyPalette = { ...FIREFLY_PALETTE, ...(opts.palette ?? {}) };
    const scale = opts.scale ?? 1.0;

    const headMat = new THREE.MeshStandardMaterial({ color: p.head, roughness: 0.35, metalness: 0.15 });
    const collarMat = new THREE.MeshStandardMaterial({ color: p.collar, roughness: 0.38, metalness: 0.08 });
    const elytraMat = new THREE.MeshStandardMaterial({ color: p.elytra, roughness: 0.32, metalness: 0.2 });
    const abdMat = new THREE.MeshStandardMaterial({ color: p.abdomenTop, roughness: 0.45, metalness: 0.1 });
    this.lanternMat = new THREE.MeshStandardMaterial({
      color: p.lantern,
      emissive: p.lanternEmissive,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.05,
    });
    const wingMat = new THREE.MeshBasicMaterial({
      color: p.wing,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const eyeMat = new THREE.MeshStandardMaterial({ color: p.eye, roughness: 0.1, metalness: 0.3 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });

    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    // 1. Pronotum Collar + Thorax (+X is forward)
    const collar = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), collarMat);
    collar.scale.set(0.14, 0.11, 0.14);
    collar.position.set(0.14, 0.05, 0);
    collar.castShadow = true;
    this.bodyGroup.add(collar);

    const thorax = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), headMat);
    thorax.scale.set(0.13, 0.11, 0.12);
    thorax.position.set(0.03, 0.03, 0);
    this.bodyGroup.add(thorax);

    // 2. Plump Abdomen + Glowing Bioluminescent Lantern Tail (-X)
    const upperAbd = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), abdMat);
    upperAbd.scale.set(0.16, 0.115, 0.125);
    upperAbd.position.set(-0.12, 0.01, 0);
    this.bodyGroup.add(upperAbd);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 14), this.lanternMat);
    lantern.scale.set(0.17, 0.125, 0.13);
    lantern.position.set(-0.26, -0.02, 0);
    this.bodyGroup.add(lantern);

    // Soft additive-like glow halo around the lantern
    this.haloMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), this.haloMat);
    this.haloMesh.position.set(-0.26, -0.02, 0);
    this.bodyGroup.add(this.haloMesh);

    // Real PointLight illuminating nearby canopy & birds!
    this.lanternLight = new THREE.PointLight(0xfde047, 1.8, 7.5, 1.6);
    this.lanternLight.position.set(-0.28, -0.02, 0.25);
    this.bodyGroup.add(this.lanternLight);

    // 3. Head + Big Glossy Eyes + Curved Antennae
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), headMat);
    head.position.set(0.24, 0.04, 0);
    this.bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eyeMat);
      eye.position.set(0.28, 0.055, side * 0.072);
      this.bodyGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), glintMat);
      glint.position.set(0.305, 0.068, side * 0.085);
      this.bodyGroup.add(glint);

      const antGrp = side < 0 ? this.leftAntenna : this.rightAntenna;
      antGrp.position.set(0.28, 0.09, side * 0.035);
      this.bodyGroup.add(antGrp);

      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.18, 6), headMat);
      ant.position.set(0.05, 0.07, side * 0.03);
      ant.rotation.z = -0.55;
      ant.rotation.x = side * 0.3;
      antGrp.add(ant);
    }

    // 4. Lifted Elytra (Wing Covers) & Translucent Flight Wings
    for (const side of [-1, 1]) {
      const elyGrp = side < 0 ? this.leftElytron : this.rightElytron;
      elyGrp.position.set(0.08, 0.11, side * 0.05);
      this.bodyGroup.add(elyGrp);

      const ely = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), elytraMat);
      ely.scale.set(1.0, 0.1, 0.34);
      ely.position.set(-0.16, 0.01, side * 0.04);
      ely.rotation.y = side * -0.22;
      ely.rotation.z = -0.22;
      elyGrp.add(ely);

      const wingGrp = side < 0 ? this.leftWing : this.rightWing;
      wingGrp.position.set(0.06, 0.10, side * 0.06);
      this.bodyGroup.add(wingGrp);

      const wing = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), wingMat);
      wing.scale.set(0.55, 1.35, 1.0);
      wing.rotation.x = -Math.PI / 2;
      wing.rotation.z = side * 0.35;
      wing.position.set(-0.08, 0.01, side * 0.22);
      wingGrp.add(wing);
    }

    // 5. Tucked 6 Tiny Legs
    for (const [lx, side] of [
      [0.10, -1],
      [0.10, 1],
      [0.01, -1],
      [0.01, 1],
      [-0.08, -1],
      [-0.08, 1],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.006, 0.11, 5), headMat);
      leg.position.set(lx, -0.09, side * 0.08);
      leg.rotation.z = -0.35;
      leg.rotation.x = side * 0.3;
      this.bodyGroup.add(leg);
    }

    this.root.scale.setScalar(scale);
  }

  public syncFromGame(
    opts: {
      vx?: number;
      vy?: number;
      dir?: number;
      charging?: boolean;
    },
    dt: number
  ) {
    this.animT += dt;
    const vx = opts.vx ?? 0;
    if (Math.abs(vx) > 6) {
      this.facing = vx > 0 ? 1 : -1;
    } else if (opts.dir !== undefined && opts.dir !== 0) {
      this.facing = opts.dir > 0 ? 1 : -1;
    }

    const targetRotY = this.facing > 0 ? 0 : Math.PI;
    this.root.rotation.y += (targetRotY - this.root.rotation.y) * Math.min(1, dt * 14);

    const t = this.animT;
    const charging = !!opts.charging;

    // Gentle hover bob & flight pitch
    this.bodyGroup.position.y = Math.sin(t * 5.2) * 0.04;
    this.bodyGroup.rotation.z = 0.16 + Math.sin(t * 4.1) * 0.06;

    // Lifted elytra + rapid translucent underwing buzz
    this.leftElytron.rotation.x = -0.32;
    this.leftElytron.rotation.y = -0.38;
    this.rightElytron.rotation.x = 0.32;
    this.rightElytron.rotation.y = 0.38;

    const flap = Math.sin(t * 44) * 0.65;
    this.leftWing.rotation.x = flap;
    this.rightWing.rotation.x = -flap;

    this.leftAntenna.rotation.z = Math.sin(t * 6.0) * 0.14;
    this.rightAntenna.rotation.z = Math.cos(t * 6.0) * 0.14;

    // Bioluminescent lantern pulse (flares bright when energizing a bird!)
    const pulse = 0.5 + 0.5 * Math.sin(t * (charging ? 14 : 4.2));
    this.lanternMat.emissiveIntensity = charging ? 2.2 + pulse * 1.4 : 0.9 + pulse * 0.9;
    this.lanternLight.intensity = charging ? 3.2 + pulse * 1.6 : 1.4 + pulse * 1.0;
    const haloScale = charging ? 1.35 + pulse * 0.45 : 0.9 + pulse * 0.25;
    this.haloMesh.scale.setScalar(haloScale);
    this.haloMat.opacity = charging ? 0.35 + pulse * 0.18 : 0.14 + pulse * 0.12;
  }
}
