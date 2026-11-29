import * as THREE from 'three';

export interface GoldenHenSyncState {
  vx: number;
  vy?: number;
  dir: number;
  isLaying?: boolean;
  hasDecoy?: boolean;
  decoyPulse?: number;
}

/**
 * GoldenHen3D ("Goldie" - Golden Decoy Layer):
 * Plump, regal Buff-Orpington / Aurum Hen with layered golden-amber plumage,
 * crimson scalloped comb & wattles, arched fan-tail feathers, classic chicken
 * head-bobbing walk cycle, and a radiant 3D Golden Decoy Egg mesh that lures
 * and flash-stuns predators.
 */
export class GoldenHen3D {
  group = new THREE.Group();
  root = new THREE.Group();

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private combGroup = new THREE.Group();
  private tailGroup = new THREE.Group();
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private auraRing: THREE.Mesh;

  // Standalone 3D Golden Decoy Egg group (positioned in world space by Stage3D when active)
  decoyGroup = new THREE.Group();
  private decoyEggMesh: THREE.Mesh;
  private decoyHaloRing: THREE.Mesh;
  private decoyOuterRing: THREE.Mesh;
  private decoySparkles: THREE.Mesh[] = [];

  private time = 0;
  private walkPhase = 0;
  private facing = 1;
  private currentYaw = 0;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    const goldPlumageMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.18,
      roughness: 0.42,
      metalness: 0.22,
    });
    const brightGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.35,
    });
    const creamBreastMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0x92400e,
      emissiveIntensity: 0.15,
      roughness: 0.48,
      metalness: 0.15,
    });
    const bronzeFeatherMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.45,
      metalness: 0.25,
    });
    const combRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25,
      roughness: 0.38,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.3,
      metalness: 0.2,
    });
    const eyeDarkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.15,
    });
    const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.5,
    });

    // 1. Plump Hen Body & Breast
    const torsoGeo = new THREE.SphereGeometry(0.32, 20, 16);
    torsoGeo.scale(1.22, 0.96, 0.92);
    const torso = new THREE.Mesh(torsoGeo, goldPlumageMat);
    torso.position.set(0, 0.34, 0);
    this.bodyGroup.add(torso);

    const breastGeo = new THREE.SphereGeometry(0.25, 16, 14);
    breastGeo.scale(1.05, 1.02, 0.88);
    const breast = new THREE.Mesh(breastGeo, creamBreastMat);
    breast.position.set(0.18, 0.33, 0);
    this.bodyGroup.add(breast);

    // Fluffy golden neck hackle collar
    const hackleGeo = new THREE.ConeGeometry(0.22, 0.28, 14);
    const hackle = new THREE.Mesh(hackleGeo, brightGoldMat);
    hackle.position.set(0.20, 0.52, 0);
    hackle.rotation.z = -0.25;
    this.bodyGroup.add(hackle);

    // 2. Head, Comb, Wattles, Beak & Eyes
    this.headGroup.position.set(0.24, 0.62, 0);
    this.bodyGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), brightGoldMat);
    skull.scale.set(1.08, 1.0, 0.94);
    this.headGroup.add(skull);

    // 5-Point Royal Scalloped Crimson Comb
    this.combGroup.position.set(0.01, 0.15, 0);
    this.headGroup.add(this.combGroup);
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) * 0.052;
      const h = 0.095 - Math.abs(i - 2) * 0.014;
      const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.036, h, 8), combRedMat);
      lobe.position.set(t, h * 0.35, 0);
      lobe.rotation.z = -(i - 2) * 0.14;
      this.combGroup.add(lobe);
    }

    // Dual Crimson Wattles under chin
    for (const side of [-1, 1]) {
      const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), combRedMat);
      wattle.scale.set(0.85, 1.45, 0.55);
      wattle.position.set(0.11, -0.11, side * 0.036);
      this.headGroup.add(wattle);
    }

    // Beak
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.15, 10), beakMat);
    upperBeak.rotation.z = -Math.PI / 2 - 0.12;
    upperBeak.position.set(0.21, -0.01, 0);
    this.headGroup.add(upperBeak);

    // Eyes + Specular shine
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeDarkMat);
      eye.position.set(0.08, 0.035, side * 0.135);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyeHighlightMat);
      glint.position.set(0.098, 0.048, side * 0.152);
      this.headGroup.add(glint);
    }

    // 3. Arched Golden Fan-Tail Feathers
    this.tailGroup.position.set(-0.30, 0.44, 0);
    this.bodyGroup.add(this.tailGroup);
    for (let i = 0; i < 7; i++) {
      const frac = (i - 3) / 3;
      const feather = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 10, 8),
        i % 2 === 0 ? brightGoldMat : bronzeFeatherMat
      );
      feather.scale.set(1.0, 0.34, 0.10);
      feather.position.set(-0.10, 0.10 + (1 - Math.abs(frac)) * 0.08, frac * 0.11);
      feather.rotation.z = -0.62 - (1 - Math.abs(frac)) * 0.25;
      feather.rotation.y = frac * 0.35;
      this.tailGroup.add(feather);
    }

    // 4. Sculpted Layered Wings
    const buildWing = (side: number) => {
      const wg = new THREE.Group();
      wg.position.set(0.02, 0.38, side * 0.27);
      const mainWing = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), bronzeFeatherMat);
      mainWing.scale.set(1.28, 0.68, 0.32);
      mainWing.position.set(-0.04, -0.02, side * 0.03);
      wg.add(mainWing);

      const coverts = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), brightGoldMat);
      coverts.scale.set(1.15, 0.58, 0.36);
      coverts.position.set(0.01, 0.02, side * 0.045);
      wg.add(coverts);
      return wg;
    };
    this.wingL = buildWing(1);
    this.wingR = buildWing(-1);
    this.bodyGroup.add(this.wingL, this.wingR);

    // 5. Legs & Three-Toed Claws
    const buildLeg = (side: number) => {
      const lg = new THREE.Group();
      lg.position.set(0.0, 0.18, side * 0.11);
      const drumstick = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 8), goldPlumageMat);
      drumstick.rotation.x = Math.PI;
      drumstick.position.y = -0.03;
      lg.add(drumstick);

      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.16, 8), legMat);
      shank.position.y = -0.10;
      lg.add(shank);

      for (let tIdx = -1; tIdx <= 1; tIdx++) {
        const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.11, 6), legMat);
        toe.rotation.z = Math.PI / 2;
        toe.rotation.y = tIdx * 0.35;
        toe.position.set(0.045, -0.17, tIdx * 0.025);
        lg.add(toe);
      }
      return lg;
    };
    this.legL = buildLeg(1);
    this.legR = buildLeg(-1);
    this.root.add(this.legL, this.legR);

    // Subtle ground golden shimmer ring under Goldie
    const auraGeo = new THREE.RingGeometry(0.24, 0.34, 24);
    auraGeo.rotateX(-Math.PI / 2);
    this.auraRing = new THREE.Mesh(
      auraGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    this.auraRing.position.y = 0.02;
    this.group.add(this.auraRing);

    // 6. Standalone 3D Golden Decoy Egg Mesh + Lure Beacon Rings
    const eggMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.85,
    });
    const eggGeo = new THREE.SphereGeometry(0.24, 20, 18);
    eggGeo.scale(0.82, 1.18, 0.82);
    this.decoyEggMesh = new THREE.Mesh(eggGeo, eggMat);
    this.decoyEggMesh.position.y = 0.28;
    this.decoyGroup.add(this.decoyEggMesh);

    // Cozy golden straw nest pad under the decoy egg
    const nestPad = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.055, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
    );
    nestPad.rotation.x = Math.PI / 2;
    nestPad.position.y = 0.05;
    this.decoyGroup.add(nestPad);

    const haloGeo = new THREE.RingGeometry(0.32, 0.46, 28);
    haloGeo.rotateX(-Math.PI / 2);
    this.decoyHaloRing = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    this.decoyHaloRing.position.y = 0.03;
    this.decoyGroup.add(this.decoyHaloRing);

    const outerGeo = new THREE.RingGeometry(0.55, 0.64, 32);
    outerGeo.rotateX(-Math.PI / 2);
    this.decoyOuterRing = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    this.decoyOuterRing.position.y = 0.025;
    this.decoyGroup.add(this.decoyOuterRing);

    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), sparkMat);
      this.decoySparkles.push(sp);
      this.decoyGroup.add(sp);
    }
    this.decoyGroup.visible = false;
  }

  syncFromGame(state: GoldenHenSyncState, dt: number) {
    this.time += dt;
    const speed = Math.abs(state.vx);
    if (state.dir !== 0) {
      this.facing = state.dir >= 0 ? 1 : -1;
    }

    const targetYaw = this.facing > 0 ? 0.18 : Math.PI - 0.18;
    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, targetYaw, Math.min(1, dt * 10));
    this.root.rotation.y = this.currentYaw;

    if (speed > 4) {
      this.walkPhase += dt * (7.5 + speed * 0.08);
      const stride = Math.sin(this.walkPhase);
      const bounce = Math.abs(Math.cos(this.walkPhase));

      this.bodyGroup.position.y = bounce * 0.045;
      this.bodyGroup.rotation.z = Math.sin(this.walkPhase * 2) * 0.05;

      // Signature chicken head-thrust bobbing!
      this.headGroup.position.x = 0.24 + Math.sin(this.walkPhase * 2) * 0.042;
      this.headGroup.rotation.z = Math.sin(this.walkPhase * 2) * 0.12;

      this.legL.rotation.z = stride * 0.55;
      this.legR.rotation.z = -stride * 0.55;
      this.tailGroup.rotation.z = Math.sin(this.walkPhase * 2) * 0.08;
    } else {
      // Gentle pecking / clucking idle
      const idleBob = Math.sin(this.time * 3.8);
      this.bodyGroup.position.y = Math.sin(this.time * 2.4) * 0.015;
      this.headGroup.position.x = 0.24 + Math.max(0, idleBob) * 0.025;
      this.headGroup.rotation.z = -Math.max(0, idleBob) * 0.18;
      this.legL.rotation.z = THREE.MathUtils.lerp(this.legL.rotation.z, 0, Math.min(1, dt * 10));
      this.legR.rotation.z = THREE.MathUtils.lerp(this.legR.rotation.z, 0, Math.min(1, dt * 10));
    }

    // Wing flutter when laying a Golden Decoy Egg
    if (state.isLaying) {
      const flap = Math.abs(Math.sin(this.time * 26)) * 0.85;
      this.wingL.rotation.x = flap;
      this.wingR.rotation.x = -flap;
      this.bodyGroup.position.y += 0.06;
    } else {
      this.wingL.rotation.x = THREE.MathUtils.lerp(this.wingL.rotation.x, 0, Math.min(1, dt * 10));
      this.wingR.rotation.x = THREE.MathUtils.lerp(this.wingR.rotation.x, 0, Math.min(1, dt * 10));
    }

    const pulse = 1 + Math.sin(this.time * 4.5) * 0.08;
    this.auraRing.scale.setScalar(pulse);

    // Animate the 3D Golden Decoy Egg if active
    this.decoyGroup.visible = !!state.hasDecoy;
    if (state.hasDecoy) {
      const urgency = state.decoyPulse ?? 1.0;
      const wobble = Math.sin(this.time * (9 + urgency * 12)) * (0.14 + urgency * 0.16);
      this.decoyEggMesh.rotation.z = wobble;
      this.decoyEggMesh.position.y = 0.28 + Math.abs(Math.sin(this.time * 6)) * 0.05;

      const rScale = 1 + ((this.time * 1.8) % 1) * 0.95;
      this.decoyOuterRing.scale.setScalar(rScale);
      (this.decoyOuterRing.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.65 * (1 - ((this.time * 1.8) % 1))
      );

      for (let i = 0; i < this.decoySparkles.length; i++) {
        const a = this.time * 3.4 + (i * Math.PI * 2) / this.decoySparkles.length;
        const r = 0.34 + Math.sin(this.time * 5 + i) * 0.06;
        this.decoySparkles[i].position.set(
          Math.cos(a) * r,
          0.22 + ((this.time * 0.6 + i * 0.17) % 0.45),
          Math.sin(a) * r
        );
        this.decoySparkles[i].rotation.y = a;
      }
    }
  }
}
