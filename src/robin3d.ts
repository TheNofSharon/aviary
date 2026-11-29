import * as THREE from 'three';

export interface RobinSyncState {
  vx: number;
  vy?: number;
  dir: number;
  isSinging?: boolean;
  isFlying?: boolean;
}

/**
 * Robin3D ("Rusty" - Dawn Herald):
 * Sculpted Redbreast Robin with puffed-out fiery orange-vermilion breast,
 * warm olive-russet crown & back, dark slate wings with white wing-bars,
 * perky cocked tail feathers, and an animated Dawn Chorus singing aura
 * with floating 3D golden sunrise notes & acoustic rings.
 */
export class Robin3D {
  group = new THREE.Group();
  root = new THREE.Group();

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private breastMesh: THREE.Mesh;
  private lowerBeak: THREE.Mesh;
  private tailGroup = new THREE.Group();
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();

  private chorusGroup = new THREE.Group();
  private chorusRings: THREE.Mesh[] = [];
  private chorusNotes: THREE.Group[] = [];

  private time = 0;
  private hopPhase = 0;
  private facing = 1;
  private currentYaw = 0;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.add(this.bodyGroup);
    this.group.add(this.chorusGroup);

    const oliveBackMat = new THREE.MeshStandardMaterial({
      color: 0x6b533b,
      roughness: 0.55,
      metalness: 0.08,
    });
    const redBreastMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0x9a3412,
      emissiveIntensity: 0.25,
      roughness: 0.42,
      metalness: 0.12,
    });
    const creamBellyMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.58,
    });
    const slateWingMat = new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      roughness: 0.48,
    });
    const whiteBarMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.4,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.3,
    });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.5,
    });
    const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 1. Plump Round Robin Body, Puffed Orange-Red Breast & Cream Belly
    const torsoGeo = new THREE.SphereGeometry(0.24, 18, 16);
    torsoGeo.scale(1.16, 0.98, 0.92);
    const torso = new THREE.Mesh(torsoGeo, oliveBackMat);
    torso.position.set(-0.02, 0.27, 0);
    this.bodyGroup.add(torso);

    const breastGeo = new THREE.SphereGeometry(0.205, 18, 16);
    breastGeo.scale(1.04, 1.05, 0.88);
    this.breastMesh = new THREE.Mesh(breastGeo, redBreastMat);
    this.breastMesh.position.set(0.11, 0.29, 0);
    this.bodyGroup.add(this.breastMesh);

    const bellyGeo = new THREE.SphereGeometry(0.175, 14, 12);
    bellyGeo.scale(1.06, 0.72, 0.82);
    const belly = new THREE.Mesh(bellyGeo, creamBellyMat);
    belly.position.set(0.02, 0.18, 0);
    this.bodyGroup.add(belly);

    // 2. Head, Redbreast Face Patch, Articulated Singing Beak & Eyes
    this.headGroup.position.set(0.14, 0.45, 0);
    this.bodyGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), oliveBackMat);
    skull.scale.set(1.06, 0.98, 0.94);
    this.headGroup.add(skull);

    const faceBib = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), redBreastMat);
    faceBib.position.set(0.045, -0.02, 0);
    this.headGroup.add(faceBib);

    // Upper & Lower Mandibles (opens wide during Dawn Chorus!)
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 8), beakMat);
    upperBeak.rotation.z = -Math.PI / 2 - 0.06;
    upperBeak.position.set(0.19, 0.015, 0);
    this.headGroup.add(upperBeak);

    this.lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 8), beakMat);
    this.lowerBeak.rotation.z = -Math.PI / 2 + 0.06;
    this.lowerBeak.position.set(0.18, -0.012, 0);
    this.headGroup.add(this.lowerBeak);

    for (const side of [-1, 1]) {
      // Crisp white eye-ring arc
      const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 6, 12), whiteBarMat);
      eyeRing.position.set(0.065, 0.032, side * 0.125);
      this.headGroup.add(eyeRing);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), beakMat);
      eye.position.set(0.068, 0.032, side * 0.128);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), eyeHighlightMat);
      glint.position.set(0.082, 0.042, side * 0.144);
      this.headGroup.add(glint);
    }

    // 3. Perky Cocked Tail Feathers
    this.tailGroup.position.set(-0.24, 0.30, 0);
    this.bodyGroup.add(this.tailGroup);
    for (let i = -1; i <= 1; i++) {
      const tf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), slateWingMat);
      tf.scale.set(1.0, 0.13, 0.26);
      tf.position.set(-0.10, 0.07, i * 0.038);
      tf.rotation.z = -0.48;
      tf.rotation.y = i * 0.16;
      this.tailGroup.add(tf);
    }

    // 4. Wings with Crisp White Wing-Bars
    const buildWing = (side: number) => {
      const wg = new THREE.Group();
      wg.position.set(0.0, 0.30, side * 0.20);
      const wingMain = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), slateWingMat);
      wingMain.scale.set(1.32, 0.58, 0.28);
      wingMain.position.set(-0.04, -0.02, side * 0.02);
      wg.add(wingMain);

      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.11, 4, 8), whiteBarMat);
      bar.rotation.z = Math.PI / 2 + 0.22;
      bar.position.set(-0.02, 0.0, side * 0.055);
      wg.add(bar);
      return wg;
    };
    this.wingL = buildWing(1);
    this.wingR = buildWing(-1);
    this.bodyGroup.add(this.wingL, this.wingR);

    // 5. Slender Songbird Legs
    const buildLeg = (side: number) => {
      const lg = new THREE.Group();
      lg.position.set(0.01, 0.14, side * 0.08);
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.14, 6), legMat);
      shank.position.y = -0.07;
      lg.add(shank);
      for (const tOff of [-0.014, 0, 0.014]) {
        const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.048, 4, 6), legMat);
        toe.rotation.z = Math.PI / 2;
        toe.rotation.y = tOff * 6;
        toe.position.set(0.022, -0.135, tOff);
        lg.add(toe);
      }
      return lg;
    };
    this.legL = buildLeg(1);
    this.legR = buildLeg(-1);
    this.root.add(this.legL, this.legR);

    // 6. 3D Dawn Chorus Musical Notes & Sunrise Acoustic Rings
    const noteMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 2; i++) {
      const rGeo = new THREE.RingGeometry(0.26, 0.33, 28);
      rGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(rGeo, i === 0 ? ringMat1.clone() : ringMat2.clone());
      ring.position.y = 0.04;
      this.chorusRings.push(ring);
      this.chorusGroup.add(ring);
    }

    for (let i = 0; i < 4; i++) {
      const ng = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), noteMat);
      head.scale.set(1.25, 0.9, 0.6);
      ng.add(head);
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.12, 0.014), noteMat);
      stem.position.set(0.038, 0.055, 0);
      ng.add(stem);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.014), noteMat);
      flag.position.set(0.06, 0.105, 0);
      flag.rotation.z = -0.35;
      ng.add(flag);
      this.chorusNotes.push(ng);
      this.chorusGroup.add(ng);
    }
    this.chorusGroup.visible = false;
  }

  syncFromGame(state: RobinSyncState, dt: number) {
    this.time += dt;
    const speed = Math.hypot(state.vx, state.vy ?? 0);
    if (state.dir !== 0) {
      this.facing = state.dir >= 0 ? 1 : -1;
    }

    const targetYaw = this.facing > 0 ? 0.16 : Math.PI - 0.16;
    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, targetYaw, Math.min(1, dt * 11));
    this.root.rotation.y = this.currentYaw;

    const isFlying = !!state.isFlying;
    const isSinging = !!state.isSinging;

    if (isFlying) {
      const flap = Math.sin(this.time * 34) * 0.95;
      this.wingL.rotation.x = flap;
      this.wingR.rotation.x = -flap;
      this.wingL.rotation.z = 0.28;
      this.wingR.rotation.z = 0.28;
      this.bodyGroup.position.y = 0.08 + Math.sin(this.time * 14) * 0.035;
      const pitch = THREE.MathUtils.clamp(-(state.vy ?? 0) * 0.0022, -0.38, 0.38);
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, pitch, Math.min(1, dt * 10));
      this.tailGroup.rotation.z = -0.15 + Math.sin(this.time * 18) * 0.12;
      this.legL.rotation.z = -0.65;
      this.legR.rotation.z = -0.65;
    } else if (speed > 6) {
      // Bouncy robin hop-scuttle on branch
      this.hopPhase += dt * (9.5 + speed * 0.06);
      const hop = Math.abs(Math.sin(this.hopPhase));
      this.bodyGroup.position.y = hop * 0.09;
      this.bodyGroup.rotation.z = Math.sin(this.hopPhase) * 0.08;
      this.tailGroup.rotation.z = -hop * 0.22;
      this.wingL.rotation.x = hop * 0.18;
      this.wingR.rotation.x = -hop * 0.18;
      this.wingL.rotation.z = 0;
      this.wingR.rotation.z = 0;
      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
    } else {
      this.bodyGroup.position.y = Math.sin(this.time * 3.2) * 0.012;
      this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, 0, Math.min(1, dt * 10));
      this.tailGroup.rotation.z = Math.sin(this.time * 2.5) * 0.09;
      this.wingL.rotation.x = THREE.MathUtils.lerp(this.wingL.rotation.x, 0, Math.min(1, dt * 10));
      this.wingR.rotation.x = THREE.MathUtils.lerp(this.wingR.rotation.x, 0, Math.min(1, dt * 10));
      this.wingL.rotation.z = 0;
      this.wingR.rotation.z = 0;
      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
    }

    // Dawn Chorus Singing Pose & 3D Sunrise Aura
    this.chorusGroup.visible = isSinging;
    const breastMat = this.breastMesh.material as THREE.MeshStandardMaterial;
    if (isSinging) {
      // Tilt head up, vibrate open beak, puff chest & flutter wings
      this.headGroup.rotation.z = 0.34 + Math.sin(this.time * 18) * 0.06;
      this.lowerBeak.rotation.z = -Math.PI / 2 - 0.32 - Math.abs(Math.sin(this.time * 24)) * 0.25;
      const puff = 1.12 + Math.sin(this.time * 16) * 0.06;
      this.breastMesh.scale.set(1.04 * puff, 1.05 * puff, 0.88 * puff);
      breastMat.emissiveIntensity = 0.65;

      const singFlutter = Math.abs(Math.sin(this.time * 22)) * 0.45;
      this.wingL.rotation.x = singFlutter;
      this.wingR.rotation.x = -singFlutter;

      // Animate expanding sunrise rings & rising musical notes
      for (let i = 0; i < this.chorusRings.length; i++) {
        const phase = (this.time * 1.3 + i * 0.5) % 1;
        const ring = this.chorusRings[i];
        ring.scale.setScalar(0.8 + phase * 1.8);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * (1 - phase));
      }
      for (let i = 0; i < this.chorusNotes.length; i++) {
        const nPhase = (this.time * 0.85 + i * 0.25) % 1;
        const angle = this.time * 2.2 + (i * Math.PI) / 2;
        const radius = 0.28 + nPhase * 0.26;
        const note = this.chorusNotes[i];
        note.position.set(Math.cos(angle) * radius, 0.38 + nPhase * 0.65, Math.sin(angle) * radius);
        note.scale.setScalar(1 - nPhase * 0.35);
      }
    } else {
      this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0, Math.min(1, dt * 10));
      this.lowerBeak.rotation.z = -Math.PI / 2 + 0.06;
      this.breastMesh.scale.set(1.04, 1.05, 0.88);
      breastMat.emissiveIntensity = 0.25;
    }
  }
}
