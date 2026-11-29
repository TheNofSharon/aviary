import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Hoot the Night Sentry Owl (3-4):
 * Plump upright perched owl with heart-shaped facial discs, huge golden-amber eyes,
 * feathered ear tufts, hooked beak, layered folded wings, and sentry head-swivel + radar rings.
 */
export class Owl3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly tuftL = new THREE.Group();
  private readonly tuftR = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly irisMat: THREE.MeshStandardMaterial;
  private readonly radarRings: THREE.Mesh[] = [];

  private time = Math.random() * 10;
  private headYaw = 0;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.15;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);
    this.root.add(this.bodyPivot);

    const umberMat = new THREE.MeshStandardMaterial({ color: 0x855832, roughness: 0.78 });
    const russetMat = new THREE.MeshStandardMaterial({ color: 0xa86f3e, roughness: 0.75 });
    const chestMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.80 });
    const speckleMat = new THREE.MeshStandardMaterial({ color: 0x5c3616, roughness: 0.82 });
    const discMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.80 });
    const discRimMat = new THREE.MeshStandardMaterial({ color: 0x5c2c0c, roughness: 0.80 });
    this.irisMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.18,
    });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.10 });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 });
    const talonMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });

    // 1. Plump Upright Owl Torso + Speckled Cream Breast
    const torso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), umberMat));
    torso.scale.set(0.95, 1.24, 0.94);
    torso.position.set(0, 0.28, 0);
    this.bodyPivot.add(torso);

    const breast = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), chestMat));
    breast.scale.set(0.75, 1.15, 0.86);
    breast.position.set(0.08, 0.27, 0);
    this.bodyPivot.add(breast);

    // Breast feather chevrons
    for (let row = 0; row < 3; row++) {
      for (let col = -1; col <= 1; col++) {
        if (row === 2 && Math.abs(col) === 1) continue;
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), speckleMat);
        sp.scale.set(0.5, 1.2, 1.1);
        sp.position.set(0.24 - row * 0.025, 0.36 - row * 0.09, col * 0.075);
        this.bodyPivot.add(sp);
      }
    }

    // Layered Tail Fan tucked behind perch
    for (let i = -1; i <= 1; i++) {
      const tf = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), i === 0 ? russetMat : umberMat));
      tf.scale.set(1.4, 0.28, 0.72);
      tf.position.set(-0.20, 0.04, i * 0.06);
      tf.rotation.z = 0.65;
      tf.rotation.y = i * 0.14;
      this.bodyPivot.add(tf);
    }

    // Perched Talons
    for (const side of [-1, 1]) {
      for (let t = -1; t <= 1; t++) {
        const toe = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 6), talonMat));
        toe.rotation.z = Math.PI / 2 - 0.25;
        toe.position.set(0.08, -0.02, side * 0.10 + t * 0.028);
        this.bodyPivot.add(toe);
      }
    }

    // 2. Folded Layered Owl Wings
    const makeWing = (side: number) => {
      const w = new THREE.Group();
      w.position.set(-0.02, 0.36, side * 0.22);
      const covert = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), russetMat));
      covert.scale.set(1.05, 1.45, 0.42);
      covert.position.set(-0.04, -0.08, side * 0.02);
      covert.rotation.z = -0.18;
      w.add(covert);

      const primary = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), umberMat));
      primary.scale.set(1.15, 1.35, 0.35);
      primary.position.set(-0.10, -0.20, side * 0.01);
      primary.rotation.z = -0.35;
      w.add(primary);
      return w;
    };
    this.wingL = makeWing(-1);
    this.wingR = makeWing(1);
    this.bodyPivot.add(this.wingL, this.wingR);

    // 3. Round Swiveling Owl Head with Facial Discs, Big Golden Eyes & Ear Tufts
    this.headGroup.position.set(0.03, 0.60, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.225, 20, 16), umberMat));
    skull.scale.set(0.98, 0.94, 1.08);
    this.headGroup.add(skull);

    // Twin Facial Discs + Huge Golden Owl Eyes
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.022, 18), discRimMat);
      rim.rotation.z = Math.PI / 2;
      rim.rotation.y = side * -0.18;
      rim.position.set(0.18, 0.01, side * 0.095);
      this.headGroup.add(rim);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 18), discMat);
      disc.rotation.z = Math.PI / 2;
      disc.rotation.y = side * -0.18;
      disc.position.set(0.185, 0.01, side * 0.095);
      this.headGroup.add(disc);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), this.irisMat);
      iris.scale.set(0.55, 1.0, 1.0);
      iris.position.set(0.195, 0.015, side * 0.095);
      this.headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), pupilMat);
      pupil.scale.set(0.6, 1.0, 1.0);
      pupil.position.set(0.212, 0.015, side * 0.095);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), catchMat);
      glint.position.set(0.226, 0.032, side * 0.082);
      this.headGroup.add(glint);
    }

    // Hooked Obsidian Owl Beak
    const beak = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.10, 8), beakMat));
    beak.rotation.z = -Math.PI / 2 - 0.35;
    beak.position.set(0.22, -0.025, 0);
    this.headGroup.add(beak);

    // Feathered Ear Tufts ("Horns")
    const makeTuft = (side: number) => {
      const g = new THREE.Group();
      g.position.set(0.05, 0.16, side * 0.13);
      const f = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 7), discRimMat));
      f.rotation.z = 0.42;
      f.rotation.x = side * -0.36;
      f.position.set(-0.03, 0.06, side * 0.03);
      g.add(f);
      return g;
    };
    this.tuftL = makeTuft(-1);
    this.tuftR = makeTuft(1);
    this.headGroup.add(this.tuftL, this.tuftR);

    // 4. Night Sentry Radar Rings around Hoot
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.016, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.65;
      ring.visible = false;
      this.root.add(ring);
      this.radarRings.push(ring);
    }
  }

  syncFromGame(
    state: {
      dir: number;
      alert: boolean;
      waveWarning: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    // Owl head swivels expressively to scan & lock onto threats
    const targetHeadYaw = (state.dir >= 0 ? -0.25 : -Math.PI + 0.25) + Math.sin(this.time * (state.alert ? 2.4 : 1.0)) * (state.alert ? 0.38 : 0.22);
    let diff = targetHeadYaw - this.headYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.headYaw += diff * clamp01(dt * 8);
    this.headGroup.rotation.y = this.headYaw;
    this.headGroup.rotation.z = Math.sin(this.time * 1.7) * 0.06;

    // Ear tufts perk up & eyes glow brighter when alerting!
    const perk = state.alert ? 0.25 : 0;
    this.tuftL.rotation.z = lerp(this.tuftL.rotation.z, -perk, clamp01(dt * 10));
    this.tuftR.rotation.z = lerp(this.tuftR.rotation.z, -perk, clamp01(dt * 10));
    this.irisMat.emissiveIntensity = state.alert ? 0.85 + Math.sin(this.time * 8) * 0.25 : 0.25;

    // Gentle wing tuck breathing
    const breath = Math.sin(this.time * 2.2) * 0.03;
    this.wingL.rotation.x = -breath;
    this.wingR.rotation.x = breath;

    // Pulsing 3D radar rings when wave warning or predator is active
    for (let i = 0; i < this.radarRings.length; i++) {
      const ring = this.radarRings[i];
      ring.visible = state.alert;
      if (state.alert) {
        const p = (this.time * 0.9 + i * 0.5) % 1;
        ring.scale.setScalar(0.7 + p * 2.1);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.setHex(state.waveWarning ? 0xfbbf24 : 0x38bdf8);
        mat.opacity = (1 - p) * 0.75;
      }
    }
  }
}
