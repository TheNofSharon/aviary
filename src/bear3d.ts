import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface BearPalette {
  fur: number;
  furDark: number;
  muzzle: number;
  nose: number;
  claws: number;
  eye: number;
  innerEar: number;
  tongue: number;
}

export const BEAR_PALETTES: Record<string, BearPalette> = {
  black_bear: {
    fur: 0x292524,      // Rich Charcoal-Black Fur (shows 3D shading clearly)
    furDark: 0x171412,  // Deep Espresso Shadow Fur
    muzzle: 0xb48a64,   // Warm Tan Snout
    nose: 0x09090b,     // Wet Obsidian Nose
    claws: 0xd6d3d1,    // Ivory Claws
    eye: 0x78350f,      // Warm Amber-Brown Eyes
    innerEar: 0x7c5840, // Muted Cinnamon Ear
    tongue: 0xe11d48,
  },
  grizzly: {
    fur: 0x5c3a21,
    furDark: 0x3b2313,
    muzzle: 0xc29b75,
    nose: 0x111111,
    claws: 0xe7e5e4,
    eye: 0x78350f,
    innerEar: 0x8c6244,
    tongue: 0xe11d48,
  },
};

interface BearLimb {
  hip: THREE.Group;
  knee: THREE.Group;
  paw: THREE.Group;
}

export class Bear3D {
  public group = new THREE.Group();
  public root = new THREE.Group();

  // Hip pivot lets the entire upper body rear up smoothly onto 2 hind legs
  private hipPivot = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private bellyMesh!: THREE.Mesh;
  private headGroup = new THREE.Group();
  private jawGroup = new THREE.Group();

  private hindL!: BearLimb;
  private hindR!: BearLimb;
  private armL!: BearLimb;
  private armR!: BearLimb;

  private walkPhase = 0;
  private standBlend = 0;
  private swipeTimer = 0;
  private chompTimer = 0;
  private yawCurrent = 0;
  private yawTarget = 0;
  private time = 0;

  constructor(options: { palette?: string; scale?: number } = {}) {
    const p = BEAR_PALETTES[options.palette ?? 'black_bear'] ?? BEAR_PALETTES.black_bear;
    const scale = options.scale ?? 1.0;

    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    const furMat = new THREE.MeshStandardMaterial({ color: p.fur, roughness: 0.88, metalness: 0.02 });
    const furVertexMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
    });
    const furDarkMat = new THREE.MeshStandardMaterial({ color: p.furDark, roughness: 0.9, metalness: 0.02 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: p.muzzle, roughness: 0.82 });
    const noseMat = new THREE.MeshStandardMaterial({ color: p.nose, roughness: 0.22, metalness: 0.12 });
    const clawMat = new THREE.MeshStandardMaterial({ color: p.claws, roughness: 0.38 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1008, roughness: 0.08, metalness: 0.15 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: p.innerEar, roughness: 0.85 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: p.tongue, roughness: 0.5 });

    // Hip pivot sits over the hind quarters (~0.62m above ground)
    this.hipPivot.position.set(-0.34, 0.62, 0);
    this.root.add(this.hipPivot);

    // Torso extends forward (+X) from hipPivot
    this.hipPivot.add(this.torsoGroup);

    // Single sculpted, vertex-colored bear torso (rump -> barrel ribcage -> shoulder hump -> thick neck)
    const torsoGeo = new THREE.SphereGeometry(0.50, 28, 22);
    const tPos = torsoGeo.attributes.position as THREE.BufferAttribute;
    const tCol = new Float32Array(tPos.count * 3);
    const baseFur = new THREE.Color(p.fur);
    const darkFur = new THREE.Color(p.furDark);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < tPos.count; i++) {
      const ox = tPos.getX(i);
      const oy = tPos.getY(i);
      const oz = tPos.getZ(i);
      const u = (ox + 0.50) / 1.0; // 0 = rump, 1 = front chest/neck

      // Map x from -0.42 (rump) to +0.92 (front shoulders)
      const x = lerp(-0.44, 0.92, u);
      const humpBoost = Math.exp(-Math.pow((u - 0.78) * 5.2, 2)) * 0.18;
      const neckTaper = u > 0.82 ? 1.0 - (u - 0.82) * 1.4 : 1.0;
      const girthY = (0.86 + Math.sin(u * Math.PI) * 0.20) * neckTaper;
      const girthZ = (0.84 + Math.sin(u * Math.PI) * 0.16) * neckTaper;

      const y = oy * girthY + (oy > 0 ? humpBoost : 0);
      const z = oz * girthZ;
      tPos.setXYZ(i, x, y, z);

      // Darker underbelly & shoulder hump shading
      const dorsal = clamp01((y + 0.40) / 0.85);
      tmpCol.copy(darkFur).lerp(baseFur, 0.35 + dorsal * 0.65);
      if (u > 0.68 && y > 0.15) tmpCol.lerp(darkFur, 0.35);
      tCol[i * 3] = tmpCol.r;
      tCol[i * 3 + 1] = tmpCol.g;
      tCol[i * 3 + 2] = tmpCol.b;
    }
    torsoGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    torsoGeo.computeVertexNormals();
    const torsoMesh = new THREE.Mesh(torsoGeo, furVertexMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torsoGroup.add(torsoMesh);

    // Stubby bear tail
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), furDarkMat);
    tail.scale.set(1.1, 0.95, 0.9);
    tail.position.set(-0.44, 0.12, 0);
    tail.castShadow = true;
    this.torsoGroup.add(tail);

    // Expandable glutton belly tucked smoothly under the torso
    this.bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), furMat);
    this.bellyMesh.scale.set(1.18, 0.95, 1.0);
    this.bellyMesh.position.set(0.28, -0.14, 0);
    this.bellyMesh.castShadow = true;
    this.bellyMesh.receiveShadow = true;
    this.torsoGroup.add(this.bellyMesh);

    // Neck & Head
    this.headGroup.position.set(0.92, 0.16, 0);
    this.torsoGroup.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.30, 22, 18), furMat);
    cranium.scale.set(1.06, 0.94, 1.02);
    cranium.position.set(0.10, 0.06, 0);
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    // Rounded Cupped Bear Ears + Keen Visible Eyes with Glint
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), furDarkMat);
      ear.scale.set(0.58, 1.0, 0.95);
      ear.position.set(0.05, 0.30, side * 0.21);
      ear.castShadow = true;
      this.headGroup.add(ear);

      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), innerEarMat);
      inner.scale.set(0.45, 0.82, 0.82);
      inner.position.set(0.085, 0.295, side * 0.205);
      this.headGroup.add(inner);

      // Subtle brow tuft
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), furDarkMat);
      brow.scale.set(1.1, 0.55, 0.9);
      brow.position.set(0.32, 0.18, side * 0.135);
      this.headGroup.add(brow);

      // Eyes placed clearly on the outer face surface + specular glint
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), eyeMat);
      eye.position.set(0.355, 0.135, side * 0.145);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), glintMat);
      glint.position.set(0.382, 0.148, side * 0.155);
      this.headGroup.add(glint);
    }

    // Sculpted Upper Snout (smooth tapered tan muzzle + wet obsidian nose)
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), muzzleMat);
    muzzle.scale.set(1.42, 0.72, 0.84);
    muzzle.position.set(0.38, 0.025, 0);
    muzzle.castShadow = true;
    this.headGroup.add(muzzle);

    // Subtle dark nose-bridge blend
    const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), furMat);
    bridge.scale.set(1.35, 0.58, 0.78);
    bridge.position.set(0.31, 0.095, 0);
    this.headGroup.add(bridge);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), noseMat);
    nose.scale.set(0.88, 0.72, 1.08);
    nose.position.set(0.58, 0.052, 0);
    this.headGroup.add(nose);

    // Articulated Rounded Lower Jaw + Tongue
    this.jawGroup.position.set(0.28, -0.055, 0);
    this.headGroup.add(this.jawGroup);

    const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), muzzleMat);
    jawMesh.scale.set(1.32, 0.42, 0.72);
    jawMesh.position.set(0.13, -0.015, 0);
    this.jawGroup.add(jawMesh);

    const tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), tongueMat);
    tongueMesh.scale.set(1.35, 0.25, 0.62);
    tongueMesh.position.set(0.13, 0.018, 0);
    this.jawGroup.add(tongueMesh);

    // Build 4 articulated limbs
    const buildLimb = (isArm: boolean): BearLimb => {
      const hip = new THREE.Group();
      const upperLen = isArm ? 0.34 : 0.32;
      const lowerLen = isArm ? 0.30 : 0.28;
      const upperR = isArm ? 0.145 : 0.16;
      const lowerR = isArm ? 0.115 : 0.12;

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(upperR, upperLen * 0.65, 6, 10), furMat);
      upper.position.y = -upperLen * 0.45;
      upper.castShadow = true;
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(0, -upperLen * 0.88, 0);
      hip.add(knee);

      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(lowerR, lowerLen * 0.65, 6, 10), furDarkMat);
      lower.position.y = -lowerLen * 0.42;
      lower.castShadow = true;
      knee.add(lower);

      const paw = new THREE.Group();
      paw.position.set(0.04, -lowerLen * 0.88, 0);
      knee.add(paw);

      const pawPad = new THREE.Mesh(new THREE.SphereGeometry(isArm ? 0.125 : 0.13, 12, 10), furDarkMat);
      pawPad.scale.set(1.35, 0.58, 1.05);
      pawPad.castShadow = true;
      paw.add(pawPad);

      // 4 front claws per paw
      for (let c = -1.5; c <= 1.5; c += 1.0) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 6), clawMat);
        claw.rotation.z = -Math.PI * 0.45;
        claw.position.set(0.15, -0.01, c * 0.042);
        paw.add(claw);
      }

      return { hip, knee, paw };
    };

    // Hind legs attach at hipPivot (stay anchored to ground even when standing!)
    this.hindL = buildLimb(false);
    this.hindL.hip.position.set(-0.34, 0.62, 0.25);
    this.root.add(this.hindL.hip);

    this.hindR = buildLimb(false);
    this.hindR.hip.position.set(-0.34, 0.62, -0.25);
    this.root.add(this.hindR.hip);

    // Forearms attach to torsoGroup shoulders (lift into the air when bear stands!)
    this.armL = buildLimb(true);
    this.armL.hip.position.set(0.74, -0.02, 0.28);
    this.torsoGroup.add(this.armL.hip);

    this.armR = buildLimb(true);
    this.armR.hip.position.set(0.74, -0.02, -0.28);
    this.torsoGroup.add(this.armR.hip);
  }

  public syncFromGame(
    state: {
      dir: number;
      vx: number;
      standing: boolean;
      swiping: boolean;
      chomping: boolean;
      fullnessRatio: number; // 0..1
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    this.yawTarget = state.dir >= 0 ? 0 : Math.PI;
    this.yawCurrent = lerp(this.yawCurrent, this.yawTarget, clamp01(dt * 10));
    this.root.rotation.y = this.yawCurrent;

    // Stand up on 2 hind legs vs walk on all 4s
    const targetStand = state.standing ? 1 : 0;
    this.standBlend = lerp(this.standBlend, targetStand, clamp01(dt * 9));

    if (state.swiping) {
      this.swipeTimer += dt * 11;
    } else {
      this.swipeTimer = 0;
    }

    if (state.chomping) {
      this.chompTimer = Math.min(1, this.chompTimer + dt * 10);
    } else {
      this.chompTimer = Math.max(0, this.chompTimer - dt * 8);
    }

    // Belly swells smoothly with foods eaten
    const bloat = 1 + clamp01(state.fullnessRatio) * 0.45;
    this.bellyMesh.scale.set(1.18 * (1 + clamp01(state.fullnessRatio) * 0.15), 0.95 * bloat, 1.0 * bloat);

    // Hip pitch: 0 when on all 4s, +1.05 rad (~60 deg) upright when standing on 2 legs
    this.hipPivot.rotation.z = this.standBlend * 1.04;
    this.hipPivot.position.y = lerp(0.62, 0.66, this.standBlend);
    // Keep head looking forward/up toward prey instead of staring at the sky when standing
    this.headGroup.rotation.z = -this.standBlend * 0.88 + Math.sin(this.time * 2.5) * 0.04;

    // Jaw opens on roar/standing or chomp/swipe
    const jawOpen = Math.max(
      this.standBlend * 0.35,
      state.swiping ? 0.55 : 0,
      Math.sin(this.chompTimer * Math.PI) * 0.65
    );
    this.jawGroup.rotation.z = -jawOpen;

    // Walk cycle speed
    const moveSpd = Math.min(2.4, Math.abs(state.vx) / 70);
    if (moveSpd > 0.06) {
      this.walkPhase += dt * (4.5 + moveSpd * 3.0);
    }
    const stride = moveSpd > 0.06 ? Math.min(1, moveSpd) : 0;

    // Hind legs: quadruped gait when standBlend=0, planted bipedal stance when standBlend=1
    const hSwingL = Math.sin(this.walkPhase) * 0.42 * stride * (1 - this.standBlend * 0.65);
    const hSwingR = Math.sin(this.walkPhase + Math.PI) * 0.42 * stride * (1 - this.standBlend * 0.65);
    this.hindL.hip.rotation.z = hSwingL + this.standBlend * 0.14;
    this.hindR.hip.rotation.z = hSwingR + this.standBlend * 0.14;
    this.hindL.knee.rotation.z = -this.standBlend * 0.22 - Math.max(0, -hSwingL) * 0.4;
    this.hindR.knee.rotation.z = -this.standBlend * 0.22 - Math.max(0, -hSwingR) * 0.4;

    // Front arms: quadruped walk when standBlend=0, raised boxing/clawing + swipe attacks when standing!
    const qArmL = Math.sin(this.walkPhase + Math.PI) * 0.45 * stride;
    const qArmR = Math.sin(this.walkPhase) * 0.45 * stride;

    const swipeWaveL = state.swiping ? Math.sin(this.swipeTimer) * 0.95 : 0;
    const swipeWaveR = state.swiping ? Math.sin(this.swipeTimer + Math.PI) * 0.95 : 0;

    // When standing, torso is pitched +1.04 rad; counter-rotate arms so paws point forward to swipe!
    const standArmBase = -0.35;
    this.armL.hip.rotation.z = lerp(qArmL, standArmBase + swipeWaveL, this.standBlend);
    this.armR.hip.rotation.z = lerp(qArmR, standArmBase + swipeWaveR, this.standBlend);
    this.armL.hip.rotation.x = lerp(0, 0.18 + (state.swiping ? Math.cos(this.swipeTimer) * 0.25 : 0), this.standBlend);
    this.armR.hip.rotation.x = lerp(0, -0.18 - (state.swiping ? Math.cos(this.swipeTimer + Math.PI) * 0.25 : 0), this.standBlend);

    this.armL.knee.rotation.z = lerp(Math.max(0, -qArmL) * 0.35, 0.55 + Math.max(0, swipeWaveL) * 0.4, this.standBlend);
    this.armR.knee.rotation.z = lerp(Math.max(0, -qArmR) * 0.35, 0.55 + Math.max(0, swipeWaveR) * 0.4, this.standBlend);

    // Subtle lumbering body sway
    this.torsoGroup.rotation.x = Math.sin(this.walkPhase) * 0.05 * stride * (1 - this.standBlend * 0.5);
  }
}
