import * as THREE from 'three';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function matteMat(color: number, roughness = 0.78, sheen = 0.25): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.0,
    sheen,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffffff).lerp(new THREE.Color(color), 0.55),
  });
}

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

export class Vulture3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly neckGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly lowerJaw = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly eyeL: THREE.Mesh;
  private readonly eyeR: THREE.Mesh;
  private readonly lidL: THREE.Mesh;
  private readonly lidR: THREE.Mesh;
  private readonly shieldMesh: THREE.Mesh;

  private time = Math.random() * 10;
  private flapPhase = Math.random() * Math.PI * 2;
  private currentYaw = 0;

  constructor(opts: { scale?: number } = {}) {
    this.group.add(this.root);
    this.root.scale.setScalar(opts.scale ?? 0.82);
    this.root.add(this.bodyPivot);

    const plumDark = matteMat(0x2a1d17, 0.80, 0.26);
    const plumMid = matteMat(0x463126, 0.78, 0.28);
    const plumTip = matteMat(0x140e0b, 0.82, 0.18);
    const ruffMat = matteMat(0xf4efe1, 0.88, 0.24);
    const skinMat = matteMat(0xd96b78, 0.68, 0.30);
    const skinDark = matteMat(0xb84a5a, 0.72, 0.25);
    const beakMat = matteMat(0xf5e6a8, 0.52, 0.20);
    const beakTipMat = matteMat(0x3b2f2f, 0.45, 0.15);
    const legMat = matteMat(0x9ca3af, 0.72, 0.15);
    const chefHatMat = matteMat(0xfafaf9, 0.84, 0.22);
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x111827, roughness: 0.15, clearcoat: 0.8 });
    const irisMat = matteMat(0xf59e0b, 0.55, 0.15);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
    const handleMat = matteMat(0x1e293b, 0.65, 0.15);
    const rivetMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8 });

    // 1. Hunched vulture torso
    const torso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), plumMid));
    torso.scale.set(1.32, 0.92, 0.86);
    torso.rotation.z = -0.22;
    this.bodyPivot.add(torso);

    const chest = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), plumDark));
    chest.scale.set(1.1, 0.95, 0.88);
    chest.position.set(0.32, 0.08, 0);
    this.bodyPivot.add(chest);

    // 2. Fanned dark tail
    this.tailGroup.position.set(-0.72, -0.06, 0);
    this.bodyPivot.add(this.tailGroup);
    for (let i = -2; i <= 2; i++) {
      const feather = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 5, 8), i % 2 === 0 ? plumTip : plumDark));
      feather.rotation.z = Math.PI / 2 - 0.18;
      feather.rotation.y = i * 0.14;
      feather.scale.set(0.45, 1.0, 1.35);
      feather.position.set(-0.34, 0.02, i * 0.11);
      this.tailGroup.add(feather);
    }

    // 3. Fluffy cream feather neck ruff
    const ruffGroup = new THREE.Group();
    ruffGroup.position.set(0.56, 0.28, 0);
    ruffGroup.rotation.z = -0.55;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const puff = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), ruffMat));
      puff.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
      ruffGroup.add(puff);
    }
    this.bodyPivot.add(ruffGroup);

    // 4. Long S-curved bare vulture neck + bald head + chef toque
    this.neckGroup.position.set(0.60, 0.30, 0);
    this.bodyPivot.add(this.neckGroup);

    const neckLower = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 6, 10), skinDark));
    neckLower.rotation.z = -0.78;
    neckLower.position.set(0.16, 0.12, 0);
    this.neckGroup.add(neckLower);

    const neckUpper = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.30, 6, 10), skinMat));
    neckUpper.rotation.z = 0.22;
    neckUpper.position.set(0.28, 0.30, 0);
    this.neckGroup.add(neckUpper);

    this.headGroup.position.set(0.28, 0.44, 0);
    this.neckGroup.add(this.headGroup);

    // Bald elongated vulture skull + brow ridge
    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), skinMat));
    skull.scale.set(1.25, 0.92, 0.84);
    skull.position.set(0.08, 0.04, 0);
    this.headGroup.add(skull);

    // Long hooked vulture beak with smooth curved raptor tip
    const upperBeak = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.40, 12), beakMat));
    upperBeak.rotation.z = -Math.PI / 2 - 0.12;
    upperBeak.scale.set(0.95, 1.0, 0.72);
    upperBeak.position.set(0.40, 0.02, 0);
    this.headGroup.add(upperBeak);

    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.48, 0.045, 0),
      new THREE.Vector3(0.58, 0.025, 0),
      new THREE.Vector3(0.63, -0.025, 0),
      new THREE.Vector3(0.60, -0.095, 0),
    ]);
    const hookTip = shadow(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 10, 0.036, 10, false), beakTipMat));
    hookTip.scale.set(1.0, 1.0, 0.65);
    this.headGroup.add(hookTip);
    const hookPoint = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 8), beakTipMat));
    hookPoint.rotation.z = Math.PI - 0.35;
    hookPoint.position.set(0.59, -0.11, 0);
    this.headGroup.add(hookPoint);

    this.lowerJaw.position.set(0.22, -0.05, 0);
    this.headGroup.add(this.lowerJaw);
    const jawMesh = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 8), beakMat));
    jawMesh.rotation.z = -Math.PI / 2 + 0.06;
    jawMesh.scale.set(0.75, 1.0, 0.65);
    jawMesh.position.set(0.15, -0.02, 0);
    this.lowerJaw.add(jawMesh);

    // Sharp eyes + eyelids
    const makeEye = (side: number) => {
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), irisMat);
      iris.position.set(0.18, 0.08, side * 0.16);
      this.headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), eyeMat);
      pupil.position.set(0.20, 0.08, side * 0.18);
      this.headGroup.add(pupil);

      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinDark);
      lid.position.set(0.18, 0.09, side * 0.165);
      lid.scale.set(1.0, 0.3, 1.0);
      lid.visible = false;
      this.headGroup.add(lid);
      return { pupil, lid };
    };
    const lEye = makeEye(1);
    const rEye = makeEye(-1);
    this.eyeL = lEye.pupil;
    this.eyeR = rEye.pupil;
    this.lidL = lEye.lid;
    this.lidR = rEye.lid;

    // Puffy white Chef's Hat (Toque Blanche)
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0.02, 0.22, 0);
    hatGroup.rotation.z = 0.14;
    const hatBand = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.16, 14), chefHatMat));
    hatBand.position.y = 0.08;
    hatGroup.add(hatBand);
    for (const [ox, oy, oz, r] of [
      [0, 0.25, 0, 0.22],
      [0.10, 0.24, 0.09, 0.16],
      [-0.10, 0.24, 0.09, 0.16],
      [0.10, 0.24, -0.09, 0.16],
      [-0.10, 0.24, -0.09, 0.16],
    ] as const) {
      const puff = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), chefHatMat));
      puff.position.set(ox, oy, oz);
      hatGroup.add(puff);
    }
    this.headGroup.add(hatGroup);

    // 5. Broad sweeping vulture wings
    const buildWing = (side: number, wingGroup: THREE.Group) => {
      wingGroup.position.set(0.08, 0.24, side * 0.44);
      this.bodyPivot.add(wingGroup);

      const innerWing = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), plumMid));
      innerWing.scale.set(1.35, 0.20, 1.95);
      innerWing.position.set(-0.08, 0, side * 0.62);
      wingGroup.add(innerWing);

      const outerWing = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.40, 14, 10), plumDark));
      outerWing.scale.set(1.15, 0.16, 2.2);
      outerWing.position.set(-0.20, 0.02, side * 1.45);
      outerWing.rotation.y = side * -0.18;
      wingGroup.add(outerWing);

      for (let f = 0; f < 4; f++) {
        const finger = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 6), plumTip));
        finger.rotation.x = Math.PI / 2;
        finger.rotation.y = side * (-0.12 - f * 0.12);
        finger.position.set(-0.34 - f * 0.08, 0.01, side * (2.05 - f * 0.14));
        wingGroup.add(finger);
      }
    };
    buildWing(1, this.wingL);
    buildWing(-1, this.wingR);

    // 6. Taloned legs gripping Chef Knives!
    const buildTalonAndKnife = (side: number, legGroup: THREE.Group) => {
      legGroup.position.set(0.05, -0.44, side * 0.24);
      this.bodyPivot.add(legGroup);

      const thigh = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 8), plumDark));
      thigh.position.set(0, -0.10, 0);
      legGroup.add(thigh);

      const shin = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 6, 8), legMat));
      shin.rotation.z = -0.25;
      shin.position.set(0.06, -0.32, 0);
      legGroup.add(shin);

      // Gripping toes wrapped around the knife handle
      for (const tz of [-0.05, 0, 0.05]) {
        const toe = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.10, 4, 6), legMat));
        toe.rotation.z = 0.6;
        toe.position.set(0.14, -0.46, tz);
        legGroup.add(toe);
      }

      // Gleaming Chef Knife held in the foot!
      const knifeGroup = new THREE.Group();
      knifeGroup.position.set(0.15, -0.48, 0);
      knifeGroup.rotation.z = -0.34;
      knifeGroup.rotation.y = side * 0.20;
      knifeGroup.rotation.x = side * 0.10;

      const handle = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.052), handleMat));
      handle.position.set(-0.04, 0, 0);
      knifeGroup.add(handle);

      for (const rx of [-0.10, 0.02]) {
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.060, 8), rivetMat);
        rivet.rotation.x = Math.PI / 2;
        rivet.position.set(rx, 0, 0);
        knifeGroup.add(rivet);
      }

      // Compact curved chef knife blade
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0.08, 0.042);
      bladeShape.lineTo(0.56, 0.036);
      bladeShape.quadraticCurveTo(0.62, -0.02, 0.52, -0.12);
      bladeShape.quadraticCurveTo(0.28, -0.15, 0.08, -0.12);
      bladeShape.closePath();
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.016, bevelEnabled: false });
      bladeGeo.translate(0, 0, -0.008);
      const blade = shadow(new THREE.Mesh(bladeGeo, bladeMat));
      knifeGroup.add(blade);

      legGroup.add(knifeGroup);
    };
    buildTalonAndKnife(1, this.legL);
    buildTalonAndKnife(-1, this.legR);

    // 7. Translucent icy-blue dormant shield bubble
    const shieldGeo = new THREE.SphereGeometry(1.55, 20, 16);
    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.visible = false;
    this.root.add(this.shieldMesh);
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      dormant: boolean;
      lunging: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    const targetYaw = state.dir >= 0 ? -0.18 : -Math.PI + 0.18;
    // Shortest-angle yaw lerp
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 10);
    this.root.rotation.y = this.currentYaw;

    const dormant = state.dormant;
    this.lidL.visible = dormant;
    this.lidR.visible = dormant;
    this.eyeL.visible = !dormant;
    this.eyeR.visible = !dormant;

    this.shieldMesh.visible = dormant;
    if (dormant) {
      const mat = this.shieldMesh.material as THREE.MeshPhysicalMaterial;
      mat.opacity = 0.20 + 0.07 * Math.sin(this.time * 4.5);
      this.shieldMesh.rotation.y += dt * 0.6;
    }

    if (dormant) {
      // Folded wings, drooped sleepy head, lowered knives
      this.wingL.rotation.z = lerp(this.wingL.rotation.z, -1.05, clamp01(dt * 7));
      this.wingR.rotation.z = lerp(this.wingR.rotation.z, -1.05, clamp01(dt * 7));
      this.wingL.rotation.x = lerp(this.wingL.rotation.x, 0.85, clamp01(dt * 7));
      this.wingR.rotation.x = lerp(this.wingR.rotation.x, -0.85, clamp01(dt * 7));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0.12 + Math.sin(this.time * 2) * 0.04, clamp01(dt * 6));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.45, clamp01(dt * 6));
      this.lowerJaw.rotation.z = lerp(this.lowerJaw.rotation.z, 0, clamp01(dt * 10));
      this.legL.rotation.z = lerp(this.legL.rotation.z, -0.45, clamp01(dt * 6));
      this.legR.rotation.z = lerp(this.legR.rotation.z, -0.45, clamp01(dt * 6));
    } else {
      // Active menacing soar & knife-brandishing lunge
      this.flapPhase += dt * (state.lunging ? 15 : 10);
      const flap = Math.sin(this.flapPhase);
      this.wingL.rotation.x = lerp(this.wingL.rotation.x, flap * 0.65, clamp01(dt * 14));
      this.wingR.rotation.x = lerp(this.wingR.rotation.x, -flap * 0.65, clamp01(dt * 14));
      this.wingL.rotation.z = lerp(this.wingL.rotation.z, 0.08, clamp01(dt * 10));
      this.wingR.rotation.z = lerp(this.wingR.rotation.z, 0.08, clamp01(dt * 10));

      const targetBodyPitch = state.lunging ? -0.26 : -0.06;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, targetBodyPitch, clamp01(dt * 8));
      this.bodyPivot.position.y = Math.sin(this.flapPhase) * -0.06;

      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, state.lunging ? 0.18 : 0.02, clamp01(dt * 10));
      const jawOpen = state.lunging ? -0.52 - Math.abs(Math.sin(this.time * 14)) * 0.18 : -0.08;
      this.lowerJaw.rotation.z = lerp(this.lowerJaw.rotation.z, jawOpen, clamp01(dt * 14));

      // Brandish chef knives forward & alternating slash motion when lunging!
      const slashL = state.lunging ? 0.42 + Math.sin(this.time * 12) * 0.35 : 0.14 + Math.sin(this.time * 3) * 0.08;
      const slashR = state.lunging ? 0.42 - Math.sin(this.time * 12) * 0.35 : 0.14 - Math.sin(this.time * 3) * 0.08;
      this.legL.rotation.z = lerp(this.legL.rotation.z, slashL, clamp01(dt * 12));
      this.legR.rotation.z = lerp(this.legR.rotation.z, slashR, clamp01(dt * 12));
    }
  }
}
