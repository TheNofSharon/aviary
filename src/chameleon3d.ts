import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

export class Chameleon3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private bodyPivot = new THREE.Group();
  private headGroup = new THREE.Group();
  private lowerJaw = new THREE.Group();
  private eyeL = new THREE.Group();
  private eyeR = new THREE.Group();
  private tailGroup = new THREE.Group();
  private tongueGroup = new THREE.Group();
  private tongueShaft: THREE.Mesh;
  private tongueTip: THREE.Mesh;
  private legs: { hip: THREE.Group; knee: THREE.Group; isFront: boolean; side: number }[] = [];
  private bodyMat: THREE.MeshPhysicalMaterial;
  private bandMat: THREE.MeshPhysicalMaterial;

  private time = Math.random() * 10;
  private stridePhase = 0;
  private smoothSpd = 0;
  private stopTimer = 0;
  private targetBodyCol = new THREE.Color(0x22c55e);
  private targetBandCol = new THREE.Color(0x0f766e);
  private hunger = 0;

  constructor(opts: { scale?: number } = {}) {
    const scale = opts.scale ?? 1.05;
    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    // Matte, velvety storybook-3D materials matching Songbird3D (no shiny plastic clearcoat on skin)
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x22c55e,
      roughness: 0.78,
      metalness: 0,
      sheen: 0.28,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xd9f99d),
    });
    this.bandMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      roughness: 0.80,
      metalness: 0,
      sheen: 0.22,
    });
    const bellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9f99d,
      roughness: 0.82,
      metalness: 0,
    });
    const crestMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      roughness: 0.72,
      metalness: 0,
    });
    const eyeConeMat = new THREE.MeshPhysicalMaterial({
      color: 0x4ade80,
      roughness: 0.74,
      metalness: 0,
    });
    const pupilMat = new THREE.MeshPhysicalMaterial({
      color: 0x09090b,
      roughness: 0.06,
      clearcoat: 1.0,
    });
    const tongueMat = new THREE.MeshPhysicalMaterial({
      color: 0xfb7185,
      roughness: 0.35,
      metalness: 0,
      emissive: new THREE.Color(0xe11d48),
      emissiveIntensity: 0.16,
    });

    this.bodyPivot.position.set(0, 0.14, 0);
    this.root.add(this.bodyPivot);

    // Sculpted segmented chameleon body (arched back + ribcage + haunches + ventral keel)
    const midTorso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), this.bodyMat));
    midTorso.scale.set(1.25, 0.96, 0.56);
    midTorso.position.set(0, 0.02, 0);
    this.bodyPivot.add(midTorso);

    const chest = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12), this.bodyMat));
    chest.scale.set(1.05, 0.95, 0.58);
    chest.position.set(0.28, 0.03, 0);
    this.bodyPivot.add(chest);

    const rump = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), this.bodyMat));
    rump.scale.set(1.05, 0.88, 0.54);
    rump.position.set(-0.28, -0.01, 0);
    this.bodyPivot.add(rump);

    // Pale lime-cream ventral belly keel
    const belly = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 12), bellyMat));
    belly.scale.set(1.38, 0.52, 0.44);
    belly.position.set(0.02, -0.16, 0);
    this.bodyPivot.add(belly);

    // Distinct bold saddle stripes wrapping clearly around the ribs
    for (let i = 0; i < 4; i++) {
      const bx = -0.24 + i * 0.16;
      const saddle = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 10), this.bandMat));
      saddle.scale.set(1.05, 1.15, 3.35);
      saddle.rotation.z = -0.12;
      saddle.position.set(bx, 0.03, 0);
      this.bodyPivot.add(saddle);
    }

    // Crisp golden-amber dorsal spine crest spikes along the arched back
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const sx = -0.36 + t * 0.72;
      const sy = 0.36 - Math.pow((t - 0.5) * 2, 2) * 0.14;
      const h = 0.11 - Math.abs(t - 0.5) * 0.035;
      const spine = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.036, h, 6), crestMat));
      spine.position.set(sx, sy, 0);
      this.bodyPivot.add(spine);
    }

    // Chunky, sculpted curled spiral prehensile tail (with dorsal bumps)
    this.tailGroup.position.set(-0.46, -0.02, 0);
    this.bodyPivot.add(this.tailGroup);
    const tailSegs = 22;
    for (let i = 0; i < tailSegs; i++) {
      const u = i / (tailSegs - 1);
      const ang = u * Math.PI * 2.2;
      const spiralR = 0.24 * (1 - u * 0.68);
      const segR = 0.088 * (1 - u * 0.76);
      const tx = -0.14 - Math.sin(ang) * spiralR * (1 - u * 0.15) - u * 0.04;
      const ty = 0.05 - (1 - Math.cos(ang)) * spiralR * 0.90;
      const seg = shadow(new THREE.Mesh(new THREE.SphereGeometry(segR, 10, 8), i % 4 === 0 ? this.bandMat : this.bodyMat));
      seg.position.set(tx, ty, 0);
      this.tailGroup.add(seg);
    }

    // Expressive Storybook Chameleon Head + Tall Helmet Casque + Throat Dewlap
    this.headGroup.position.set(0.50, 0.16, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), this.bodyMat));
    skull.scale.set(1.24, 0.92, 0.72);
    this.headGroup.add(skull);

    // Distinct angular snout
    const snout = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 8), this.bodyMat));
    snout.rotation.z = -Math.PI / 2;
    snout.scale.set(0.85, 1.0, 0.75);
    snout.position.set(0.24, 0.01, 0);
    this.headGroup.add(snout);

    // Bold Veiled Chameleon helmet casque
    const casque = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.36, 7), this.bandMat));
    casque.scale.set(1.05, 1.0, 0.52);
    casque.rotation.z = 0.56;
    casque.position.set(-0.10, 0.23, 0);
    this.headGroup.add(casque);

    // Golden-yellow brow & casque rim
    for (const side of [-1, 1]) {
      const brow = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.18, 4, 6), crestMat));
      brow.rotation.z = Math.PI / 2 - 0.18;
      brow.position.set(0.10, 0.12, side * 0.11);
      this.headGroup.add(brow);
    }

    // Articulated lower jaw + gular throat crest
    this.lowerJaw.position.set(0.06, -0.09, 0);
    this.headGroup.add(this.lowerJaw);
    const jawMesh = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bellyMat));
    jawMesh.scale.set(1.55, 0.45, 0.65);
    jawMesh.position.set(0.12, -0.02, 0);
    this.lowerJaw.add(jawMesh);

    // Big expressive turret eyes
    for (const side of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(0.09, 0.06, side * 0.145);

      const turret = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.12, 12), eyeConeMat));
      turret.rotation.x = side * (Math.PI / 2);
      turret.position.set(0, 0, side * 0.035);
      eg.add(turret);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), crestMat);
      iris.position.set(0.01, 0, side * 0.075);
      eg.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), pupilMat);
      pupil.position.set(0.016, 0, side * 0.095);
      eg.add(pupil);

      this.headGroup.add(eg);
      if (side > 0) this.eyeL = eg;
      else this.eyeR = eg;
    }

    // Long extendable sticky tongue
    this.tongueGroup.position.set(0.28, -0.04, 0);
    this.tongueGroup.visible = false;
    this.headGroup.add(this.tongueGroup);

    const shaftGeo = new THREE.CylinderGeometry(0.025, 0.032, 1.0, 8);
    shaftGeo.rotateZ(-Math.PI / 2);
    shaftGeo.translate(0.5, 0, 0);
    this.tongueShaft = new THREE.Mesh(shaftGeo, tongueMat);
    this.tongueGroup.add(this.tongueShaft);

    this.tongueTip = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), tongueMat);
    this.tongueTip.scale.set(1.35, 0.95, 0.95);
    this.tongueTip.position.set(1.0, 0, 0);
    this.tongueGroup.add(this.tongueTip);

    // 4 chunky, clearly visible 2-jointed legs with zygodactyl mitten claws
    for (const [lx, side, isFront] of [
      [0.26, 1, true],
      [0.26, -1, true],
      [-0.24, 1, false],
      [-0.24, -1, false],
    ] as const) {
      const hip = new THREE.Group();
      hip.position.set(lx, -0.14, side * 0.16);

      const upper = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.18, 6, 8), this.bodyMat));
      upper.rotation.z = isFront ? -0.38 : 0.38;
      upper.rotation.x = side * 0.22;
      upper.position.set(isFront ? 0.04 : -0.04, -0.09, side * 0.02);
      hip.add(upper);

      const knee = new THREE.Group();
      knee.position.set(isFront ? 0.08 : -0.08, -0.18, side * 0.04);
      hip.add(knee);

      const lower = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.18, 6, 8), this.bandMat));
      lower.rotation.z = isFront ? 0.30 : -0.30;
      lower.position.set(0, -0.09, 0);
      knee.add(lower);

      for (const padDir of [-1, 1]) {
        const pad = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), crestMat));
        pad.scale.set(1.45, 0.55, 0.72);
        pad.position.set(padDir * 0.036, -0.19, 0);
        pad.rotation.z = padDir * -0.25;
        knee.add(pad);
      }

      this.bodyPivot.add(hip);
      this.legs.push({ hip, knee, isFront, side });
    }
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      eatApproach: number;
      hanging?: boolean;
      tongueAiming?: boolean;
      tongueTargetWorld?: THREE.Vector3;
      tongueProgress?: number;
      surfaceBodyHex?: number;
      surfaceBandHex?: number;
      forward?: THREE.Vector3;
      normal?: THREE.Vector3;
      hungry?: boolean;
      fullness?: number;
    },
    dt: number
  ) {
    this.time += dt;
    const targetHunger = state.hungry ? (state.fullness !== undefined && state.fullness <= 20 ? 1.0 : 0.85) : 0.0;
    this.hunger = lerp(this.hunger, targetHunger, clamp01(dt * 6));
    this.bodyPivot.scale.set(1, 1 - this.hunger * 0.18, 1 - this.hunger * 0.18);

    if (state.forward && state.normal) {
      const xAxis = state.forward.clone().normalize();
      const yAxis = state.normal.clone().normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      if (zAxis.lengthSq() > 1e-6) {
        zAxis.normalize();
        const orthoY = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
        const mat = new THREE.Matrix4().makeBasis(xAxis, orthoY, zAxis);
        const targetQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
        this.root.quaternion.slerp(targetQuat, clamp01(dt * 12));
      }
      const hangPitch = state.hanging ? -1.28 + Math.sin(this.time * 1.5) * 0.045 : 0;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, hangPitch, clamp01(dt * 7));
      const leanX = state.tongueAiming || (state.tongueProgress ?? 0) > 0 ? 0.14 : 0;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, leanX, clamp01(dt * 6));
    } else {
      const targetYaw = state.dir >= 0 ? 0 : Math.PI;
      const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, targetYaw, 0));
      this.root.quaternion.slerp(targetQuat, clamp01(dt * 8));
      const climbing = Math.abs(state.vy) > 25 && Math.abs(state.vy) > Math.abs(state.vx) * 2.0;
      const targetPitch = state.hanging
        ? -1.28 + Math.sin(this.time * 1.5) * 0.045
        : climbing
          ? state.vy < 0
            ? 1.15
            : -1.15
          : 0;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, targetPitch, clamp01(dt * 8));
    }

    const rawSpd = Math.hypot(state.vx, state.vy);
    this.smoothSpd = lerp(this.smoothSpd, rawSpd, clamp01(dt * 10));
    const isMoving = this.smoothSpd > 10;

    if (isMoving) {
      // Slow deliberate stride rate
      this.stridePhase += dt * 4.2;
      this.stopTimer = Math.max(0, this.stopTimer - dt * 2.0);
    } else {
      this.stopTimer += dt;
    }

    // Camouflage color shift when calm & fed; when hungry, displays bold vibrant warning stripes (coral-magenta + electric yellow)
    if (this.hunger > 0.05) {
      const urgent = state.fullness !== undefined && state.fullness < 25;
      const pulse = urgent ? 0.5 + 0.5 * Math.sin(this.time * 7.5) : 0.35;
      const stripeBody = new THREE.Color(0xff1e6e).lerp(new THREE.Color(0xff5500), pulse * 0.45);
      const stripeBand = new THREE.Color(0xffe600).lerp(new THREE.Color(0x00f0ff), pulse * 0.30);
      this.bodyMat.color.lerp(stripeBody, clamp01(dt * 5.0 * this.hunger));
      this.bandMat.color.lerp(stripeBand, clamp01(dt * 5.0 * this.hunger));
    } else if (this.stopTimer >= 1.5 && state.surfaceBodyHex !== undefined) {
      this.targetBodyCol.setHex(state.surfaceBodyHex);
      this.targetBandCol.setHex(state.surfaceBandHex ?? state.surfaceBodyHex);
      const blend = clamp01(dt * 1.5);
      this.bodyMat.color.lerp(this.targetBodyCol, blend);
      this.bandMat.color.lerp(this.targetBandCol, blend);
    } else {
      // Return to natural green when moving/fed after hunger
      this.bodyMat.color.lerp(this.targetBodyCol, clamp01(dt * 2.0));
      this.bandMat.color.lerp(this.targetBandCol, clamp01(dt * 2.0));
    }

    // Prominent alternating diagonal leg stepping when walking; tucked when hanging; smoothly planted when perched
    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i];
      const diagOffset = (leg.isFront ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
      let targetHip = 0;
      let targetKnee = 0;
      if (state.hanging) {
        targetHip = leg.isFront ? 0.28 : -0.22;
        targetKnee = -0.35;
      } else if (isMoving) {
        const p = this.stridePhase + diagOffset;
        const swing = Math.sin(p) * 0.62;
        const lift = Math.max(0, Math.cos(p)) * 0.58;
        targetHip = swing;
        targetKnee = -swing * 0.45 + lift;
      }
      leg.hip.rotation.z = lerp(leg.hip.rotation.z, targetHip, clamp01(dt * 10));
      leg.knee.rotation.z = lerp(leg.knee.rotation.z, targetKnee, clamp01(dt * 10));
    }

    // Movable head: aims directly at moth target in 3D space, or scans curiously when idle
    this.root.updateMatrixWorld(true);
    let targetHeadYaw = isMoving ? 0 : Math.sin(this.time * 0.55) * 0.16;
    let targetHeadPitch = isMoving ? 0 : Math.cos(this.time * 0.42) * 0.08;
    if (state.tongueTargetWorld) {
      const localTarget = state.tongueTargetWorld.clone();
      this.bodyPivot.worldToLocal(localTarget);
      const aimDir = localTarget.sub(this.headGroup.position);
      if (aimDir.lengthSq() > 1e-5) {
        targetHeadYaw = THREE.MathUtils.clamp(Math.atan2(-aimDir.z, aimDir.x), -1.45, 1.45);
        const horiz = Math.hypot(aimDir.x, aimDir.z);
        targetHeadPitch = THREE.MathUtils.clamp(Math.atan2(aimDir.y, horiz), -1.35, 1.35);
      }
    }
    const headSpeed = state.tongueAiming ? 5.5 : state.tongueTargetWorld ? 16 : 3.5;
    this.headGroup.rotation.y = lerp(this.headGroup.rotation.y, targetHeadYaw, clamp01(dt * headSpeed));
    this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, targetHeadPitch - this.hunger * 0.22, clamp01(dt * headSpeed));
    this.headGroup.updateMatrixWorld(true);

    // Independent turret eye swiveling
    this.eyeL.rotation.y = Math.sin(this.time * 2.2) * 0.45;
    this.eyeL.rotation.z = Math.cos(this.time * 1.6) * 0.25;
    this.eyeR.rotation.y = Math.cos(this.time * 1.8 + 1.2) * 0.45;
    this.eyeR.rotation.z = Math.sin(this.time * 2.0) * 0.25;

    // Whip-fast long sticky tongue that reaches all the way to the target moth and reels it back
    const tp = state.tongueProgress ?? 0;
    let tongueExt = 0;
    if (tp > 0) {
      if (tp < 0.36) tongueExt = tp / 0.36;
      else if (tp < 0.47) tongueExt = 1.0;
      else tongueExt = Math.max(0, 1 - (tp - 0.47) / 0.53);
    }

    // Lower jaw opens slightly while aiming, wide as tongue fires (parts weakly when hungry)
    const jawOpen = tp > 0 ? 1.0 : state.tongueAiming ? 0.38 : Math.max(clamp01(state.eatApproach * 1.2), this.hunger * 0.24);
    this.lowerJaw.rotation.z = -jawOpen * 0.44;

    if (tongueExt > 0.02 && state.tongueTargetWorld) {
      this.tongueGroup.visible = true;
      const tipLocal = state.tongueTargetWorld.clone();
      this.headGroup.worldToLocal(tipLocal);
      const mouthLocal = this.tongueGroup.position;
      const distInHead = tipLocal.distanceTo(mouthLocal);
      const len = Math.max(0.25, distInHead * tongueExt);
      this.tongueShaft.scale.set(len, 1, 1);
      this.tongueTip.position.set(len, 0, 0);
    } else {
      const tStretch = clamp01((state.eatApproach - 0.15) / 0.75);
      if (tStretch > 0.04) {
        this.tongueGroup.visible = true;
        const len = 0.25 + tStretch * 4.4;
        this.tongueShaft.scale.set(len, 1, 1);
        this.tongueTip.position.set(len, 0, 0);
      } else {
        this.tongueGroup.visible = false;
      }
    }

    const targetTailZ = (state.hanging ? -0.22 : isMoving ? Math.sin(this.stridePhase) * 0.06 : 0) - this.hunger * 0.28;
    this.tailGroup.rotation.z = lerp(this.tailGroup.rotation.z, targetTailZ, clamp01(dt * 8));
  }
}
