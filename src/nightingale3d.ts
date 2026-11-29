import * as THREE from 'three';

export interface Nightingale3DOptions {
  scale?: number;
}

export interface NightingaleSyncState {
  vx?: number;
  vy?: number;
  dir?: number;
  isSinging?: boolean;
  babyState?: 'awake' | 'singing' | 'sleeping';
  phaseProgress?: number; // 0..1 progress within current awake/singing/sleeping phase
}

function makeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    88, 88, 102, 255,
    164, 164, 182, 255,
    232, 232, 245, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const GRADIENT_MAP = makeToonGradient();

function mat(
  color: number,
  opts: {
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  } = {}
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: GRADIENT_MAP,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
  });
}

/**
 * 3D Melody & Baby Joey ("Mother Koala & Baby Koala")
 * Built facing +Z (directly toward the camera!) so both Mother Koala's face and
 * Baby Joey cradled in her front lap/arms are 100% visible at all times!
 * - 'awake': Baby Joey opens its big eyes wide, stretches its little arms up, yawns, and wiggles its ears.
 * - 'singing': Mother Koala sways and sings a sweet lullaby while Baby Joey's eyelids visibly droop shut.
 * - 'sleeping': Baby Joey's eyes close tight with sleeping arcs, its head tilts onto Mama's chest, and sleep bubbles rise!
 */
export class Nightingale3D {
  readonly group = new THREE.Group();

  private bodyGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private earL = new THREE.Group();
  private earR = new THREE.Group();
  private mamaArmL = new THREE.Group();
  private mamaArmR = new THREE.Group();
  private mouthMesh!: THREE.Mesh;

  // Baby Koala (Joey) cradled right in front (+Z) of Mother Koala so the player sees every detail!
  private babyGroup = new THREE.Group();
  private babyHead = new THREE.Group();
  private babyEarL = new THREE.Group();
  private babyEarR = new THREE.Group();
  private babyArmL = new THREE.Group();
  private babyArmR = new THREE.Group();
  private babyOpenEyeL!: THREE.Group;
  private babyOpenEyeR!: THREE.Group;
  private babyClosedEyeL!: THREE.Mesh;
  private babyClosedEyeR!: THREE.Mesh;
  private babyEyelidL!: THREE.Mesh;
  private babyEyelidR!: THREE.Mesh;
  private babyMouth!: THREE.Mesh;
  private sleepBubbles: THREE.Mesh[] = [];

  private ariaRings: THREE.Mesh[] = [];
  private ringMat: THREE.MeshToonMaterial;

  private clock = 0;
  private baseScale = 0.92;

  constructor(options: Nightingale3DOptions = {}) {
    this.baseScale = options.scale ?? 0.92;
    this.group.scale.setScalar(this.baseScale);
    this.ringMat = mat(0xf0abfc, {
      emissive: 0xd946ef,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });
    this.buildMotherAndBabyKoala();
  }

  private buildMotherAndBabyKoala() {
    this.bodyGroup.position.y = 0.26;
    this.group.add(this.bodyGroup);

    const koalaGrey = mat(0x828c9c);
    const koalaDarkGrey = mat(0x566070);
    const babyGrey = mat(0x9aa6b8);
    const koalaWhite = mat(0xf8fafc, { emissive: 0xe2e8f0, emissiveIntensity: 0.1 });
    const noseBlack = mat(0x1e293b);
    const blushPink = mat(0xfda4af, { emissive: 0xf43f5e, emissiveIntensity: 0.22 });
    const mouthPink = mat(0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 0.2 });
    const sleepBubbleMat = mat(0xbae6fd, {
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.85,
    });

    // =========================================================================
    // 1. MOTHER KOALA (Facing +Z toward the camera, sitting/clinging on the tree)
    // =========================================================================
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), koalaGrey);
    torso.scale.set(1.04, 1.15, 0.94);
    this.bodyGroup.add(torso);

    // Fluffy White Chest & Belly Patch on the front (+Z)
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), koalaWhite);
    belly.scale.set(0.92, 1.04, 0.75);
    belly.position.set(0, -0.02, 0.14);
    this.bodyGroup.add(belly);

    // Mother Koala Legs sitting/gripping the branch below
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), koalaGrey);
      thigh.scale.set(0.95, 0.85, 1.15);
      thigh.position.set(side * 0.24, -0.24, 0.08);
      this.bodyGroup.add(thigh);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), koalaDarkGrey);
      foot.scale.set(0.9, 0.65, 1.25);
      foot.position.set(side * 0.22, -0.29, 0.20);
      this.bodyGroup.add(foot);
    }

    // Mother Koala Head (Facing +Z straight toward the camera!)
    this.headGroup.position.set(0, 0.50, 0.06);
    this.bodyGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), koalaGrey);
    skull.scale.set(1.08, 0.96, 0.98);
    this.headGroup.add(skull);

    // Chubby Cheeks & Rosy Blush on +Z face
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), koalaGrey);
      cheek.position.set(side * 0.22, -0.07, 0.12);
      this.headGroup.add(cheek);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), blushPink);
      blush.scale.set(1.1, 0.72, 0.55);
      blush.position.set(side * 0.21, -0.05, 0.29);
      this.headGroup.add(blush);
    }

    // White Muzzle Chin on +Z
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), koalaWhite);
    chin.scale.set(0.95, 0.68, 0.82);
    chin.position.set(0, -0.11, 0.20);
    this.headGroup.add(chin);

    // Mother's Iconic Big Black Vertical Oval Rubbery Koala Nose on +Z!
    const koalaNose = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), noseBlack);
    koalaNose.scale.set(0.84, 1.38, 0.78);
    koalaNose.position.set(0, 0.02, 0.34);
    this.headGroup.add(koalaNose);

    const noseShine = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), koalaWhite);
    noseShine.position.set(0.03, 0.07, 0.41);
    this.headGroup.add(noseShine);

    // Mother's Singing Mouth on +Z
    this.mouthMesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mouthPink);
    this.mouthMesh.position.set(0, -0.12, 0.31);
    this.mouthMesh.scale.set(0.8, 0.3, 0.6);
    this.headGroup.add(this.mouthMesh);

    // Mother's Expressive Eyes on +Z
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), noseBlack);
      eye.position.set(side * 0.16, 0.07, 0.29);
      this.headGroup.add(eye);

      const eyeShine = new THREE.Mesh(new THREE.SphereGeometry(0.020, 6, 6), koalaWhite);
      eyeShine.position.set(side * 0.15 + 0.015, 0.088, 0.335);
      this.headGroup.add(eyeShine);

      // Gentle loving upper eyelid
      const eyelid = new THREE.Mesh(
        new THREE.SphereGeometry(0.060, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
        koalaDarkGrey
      );
      eyelid.position.set(side * 0.16, 0.076, 0.292);
      eyelid.rotation.x = 0.22;
      this.headGroup.add(eyelid);
    }

    // Mother's Huge Round Fluffy Koala Ears sticking out on Left (-X) and Right (+X)
    const buildEar = (side: number, container: THREE.Group, rScale: number, earMat: THREE.Material) => {
      container.position.set(side * 0.35 * rScale, 0.16 * rScale, -0.02 * rScale);
      container.rotation.y = -side * 0.22;

      const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.23 * rScale, 14, 12), earMat);
      outerEar.scale.set(1.08, 1.08, 0.48);
      container.add(outerEar);

      const innerFluff = new THREE.Mesh(new THREE.SphereGeometry(0.17 * rScale, 12, 10), koalaWhite);
      innerFluff.scale.set(0.88, 0.88, 0.52);
      innerFluff.position.set(0, -0.01 * rScale, 0.04 * rScale);
      container.add(innerFluff);

      for (let t = -1; t <= 1; t++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055 * rScale, 0.15 * rScale, 7), koalaWhite);
        tuft.position.set(side * 0.17 * rScale, t * 0.07 * rScale, 0.03 * rScale);
        tuft.rotation.z = -side * (1.2 + t * 0.25);
        container.add(tuft);
      }
    };
    buildEar(-1, this.earL, 1.0, koalaGrey);
    buildEar(1, this.earR, 1.0, koalaGrey);
    this.headGroup.add(this.earL);
    this.headGroup.add(this.earR);

    // Mother Koala Arms cradling Baby Joey in front (+Z)
    const buildMamaArm = (side: number, armContainer: THREE.Group) => {
      armContainer.position.set(side * 0.28, 0.12, 0.06);
      const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 8, 10), koalaGrey);
      armMesh.position.set(-side * 0.06, -0.08, 0.14);
      armMesh.rotation.x = Math.PI * 0.34;
      armMesh.rotation.z = side * 0.42;
      armContainer.add(armMesh);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), koalaDarkGrey);
      paw.position.set(-side * 0.12, -0.14, 0.26);
      armContainer.add(paw);
      this.bodyGroup.add(armContainer);
    };
    buildMamaArm(-1, this.mamaArmL);
    buildMamaArm(1, this.mamaArmR);

    // =========================================================================
    // 2. BABY KOALA (JOEY) — Cradled Right in Front (+Z) Facing the Camera!
    // =========================================================================
    this.babyGroup.position.set(0, -0.06, 0.26);
    this.bodyGroup.add(this.babyGroup);

    const babyTorso = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), babyGrey);
    babyTorso.scale.set(1.02, 1.08, 0.92);
    this.babyGroup.add(babyTorso);

    const babyBelly = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), koalaWhite);
    babyBelly.scale.set(0.92, 0.98, 0.75);
    babyBelly.position.set(0, -0.01, 0.09);
    this.babyGroup.add(babyBelly);

    // Baby Joey's Little Arms (raise up and stretch when waking up!)
    const buildBabyArm = (side: number, armContainer: THREE.Group) => {
      armContainer.position.set(side * 0.16, 0.06, 0.06);
      const bArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 8), babyGrey);
      bArm.position.set(side * 0.04, 0.04, 0.05);
      bArm.rotation.z = -side * 0.45;
      armContainer.add(bArm);

      const bPaw = new THREE.Mesh(new THREE.SphereGeometry(0.050, 8, 8), koalaDarkGrey);
      bPaw.position.set(side * 0.07, 0.10, 0.08);
      armContainer.add(bPaw);
      this.babyGroup.add(armContainer);
    };
    buildBabyArm(-1, this.babyArmL);
    buildBabyArm(1, this.babyArmR);

    // Baby Joey's Big Expressive Head Facing +Z Straight at the Camera!
    this.babyHead.position.set(0, 0.24, 0.06);
    this.babyGroup.add(this.babyHead);

    const bSkull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), babyGrey);
    bSkull.scale.set(1.08, 0.98, 0.96);
    this.babyHead.add(bSkull);

    // Baby Koala Nose on +Z
    const bNose = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), noseBlack);
    bNose.scale.set(0.82, 1.32, 0.78);
    bNose.position.set(0, 0.01, 0.23);
    this.babyHead.add(bNose);

    const bNoseShine = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), koalaWhite);
    bNoseShine.position.set(0.02, 0.045, 0.28);
    this.babyHead.add(bNoseShine);

    // Baby Koala Rosy Cheeks
    for (const side of [-1, 1]) {
      const bBlush = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), blushPink);
      bBlush.scale.set(1.1, 0.72, 0.55);
      bBlush.position.set(side * 0.15, -0.03, 0.20);
      this.babyHead.add(bBlush);
    }

    // Baby Koala Yawning / Sleeping Mouth on +Z
    this.babyMouth = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), mouthPink);
    this.babyMouth.position.set(0, -0.085, 0.215);
    this.babyMouth.scale.set(0.6, 0.25, 0.5);
    this.babyHead.add(this.babyMouth);

    // Baby Koala Eyes:
    // - Open Eye Group (big glossy black eye + big white sparkle when awake/singing)
    // - Drooping Eyelid Cap (slides down over the eye during singing)
    // - Closed Sleep Arc Mesh (curved '︶' sleeping eye line when asleep!)
    const buildBabyEye = (side: number) => {
      const openGroup = new THREE.Group();
      openGroup.position.set(side * 0.115, 0.05, 0.205);

      const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), noseBlack);
      openGroup.add(bEye);

      const bShine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), koalaWhite);
      bShine.position.set(0.014, 0.016, 0.038);
      openGroup.add(bShine);

      this.babyHead.add(openGroup);

      // Eyelid cap that rotates down in X to cover the eye as the baby gets sleepy
      const bLid = new THREE.Mesh(
        new THREE.SphereGeometry(0.051, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
        koalaDarkGrey
      );
      bLid.position.set(side * 0.115, 0.05, 0.206);
      this.babyHead.add(bLid);

      // Distinct Curved Closed-Eye Sleep Line ('︶') on +Z when fast asleep!
      const closedArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.042, 0.012, 6, 12, Math.PI),
        noseBlack
      );
      closedArc.position.set(side * 0.115, 0.055, 0.228);
      closedArc.rotation.z = Math.PI; // curves downward like a peaceful sleeping eye '︶'
      closedArc.visible = false;
      this.babyHead.add(closedArc);

      return { openGroup, bLid, closedArc };
    };
    const eyeL = buildBabyEye(-1);
    const eyeR = buildBabyEye(1);
    this.babyOpenEyeL = eyeL.openGroup;
    this.babyOpenEyeR = eyeR.openGroup;
    this.babyEyelidL = eyeL.bLid;
    this.babyEyelidR = eyeR.bLid;
    this.babyClosedEyeL = eyeL.closedArc;
    this.babyClosedEyeR = eyeR.closedArc;

    // Baby Koala Fluffy Round Ears
    buildEar(-1, this.babyEarL, 0.72, babyGrey);
    buildEar(1, this.babyEarR, 0.72, babyGrey);
    this.babyHead.add(this.babyEarL);
    this.babyHead.add(this.babyEarR);

    // Floating 3D Sleep Bubbles above Baby Koala when sleeping!
    for (let i = 0; i < 3; i++) {
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.048 + i * 0.022, 10, 10),
        sleepBubbleMat
      );
      bubble.visible = false;
      this.babyHead.add(bubble);
      this.sleepBubbles.push(bubble);
    }

    // Soft Lullaby Soundwave Rings around Mother Koala when singing
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45 + i * 0.22, 0.020, 8, 28), this.ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.visible = false;
      this.group.add(ring);
      this.ariaRings.push(ring);
    }
  }

  syncFromGame(state: NightingaleSyncState, dt: number) {
    this.clock += dt;
    const t = this.clock;

    // Keep group facing +Z (toward the camera!) so Mother Koala & Baby Joey NEVER face backward into the tree!
    const slightTurn = (state.dir ?? 1) >= 0 ? 0.14 : -0.14;
    this.group.rotation.y += (slightTurn - this.group.rotation.y) * Math.min(1, dt * 8);

    const babyState = state.babyState ?? (state.isSinging ? 'singing' : 'sleeping');
    const isSinging = babyState === 'singing' || !!state.isSinging;
    const phaseProgress = Math.max(0, Math.min(1, state.phaseProgress ?? 0.5));

    // 1. Mother Koala Animation (rocking Baby Joey gently in her arms when singing)
    this.bodyGroup.position.y = 0.26 + Math.sin(t * (isSinging ? 4.0 : 2.0)) * 0.02;
    this.bodyGroup.rotation.z = isSinging ? Math.sin(t * 3.2) * 0.08 : Math.sin(t * 1.5) * 0.02;
    this.headGroup.rotation.z = isSinging ? Math.sin(t * 3.2) * 0.09 : Math.sin(t * 1.6) * 0.03;
    this.headGroup.rotation.x = isSinging ? 0.12 + Math.sin(t * 2.8) * 0.05 : 0.08; // looking lovingly down at Baby Joey
    this.earL.rotation.z = Math.sin(t * 3.0) * 0.07;
    this.earR.rotation.z = -Math.sin(t * 3.0 + 1) * 0.07;

    // Mother's arms rock the baby
    const armRock = isSinging ? Math.sin(t * 3.2) * 0.10 : 0;
    this.mamaArmL.rotation.z = armRock;
    this.mamaArmR.rotation.z = armRock;

    if (isSinging) {
      const singOpen = 0.5 + 0.5 * Math.sin(t * 10);
      this.mouthMesh.scale.set(0.85, 0.45 + singOpen * 0.75, 0.7);
    } else {
      this.mouthMesh.scale.set(0.65, 0.22, 0.55);
    }

    // 2. Baby Koala (Joey) Expressive Wake / Sing-Droop / Sleep Animation!
    if (babyState === 'awake') {
      // Wide-awake Baby Koala! Eyes wide open, big yawn & arm stretch!
      this.babyOpenEyeL.visible = true;
      this.babyOpenEyeR.visible = true;
      this.babyClosedEyeL.visible = false;
      this.babyClosedEyeR.visible = false;
      this.babyEyelidL.visible = false;
      this.babyEyelidR.visible = false;

      // Big cute yawn & stretch!
      const yawnWave = Math.sin(phaseProgress * Math.PI);
      this.babyMouth.scale.set(0.85 + yawnWave * 0.5, 0.35 + yawnWave * 0.95, 0.6);
      this.babyHead.position.y = 0.25 + Math.abs(Math.sin(t * 6.5)) * 0.03;
      this.babyHead.rotation.z = Math.sin(t * 5.2) * 0.18;
      this.babyHead.rotation.x = -0.10 * yawnWave;
      this.babyEarL.rotation.z = Math.sin(t * 8.5) * 0.18;
      this.babyEarR.rotation.z = -Math.sin(t * 8.5) * 0.18;

      // Little arms stretch up high when waking up!
      const stretch = 0.4 + yawnWave * 0.85 + Math.sin(t * 7.0) * 0.18;
      this.babyArmL.rotation.z = stretch;
      this.babyArmR.rotation.z = -stretch;
    } else if (babyState === 'singing') {
      // Mother is singing! Watch Baby Koala's eyelids slowly droop down over its eyes!
      this.babyOpenEyeL.visible = true;
      this.babyOpenEyeR.visible = true;
      this.babyClosedEyeL.visible = phaseProgress > 0.82;
      this.babyClosedEyeR.visible = phaseProgress > 0.82;
      this.babyEyelidL.visible = true;
      this.babyEyelidR.visible = true;

      // Eyelids slide down from open (-0.7) to closed (+0.65) as Mother sings!
      const lidAngle = -0.65 + phaseProgress * 1.35 + Math.sin(t * 4.0) * 0.12;
      this.babyEyelidL.rotation.x = lidAngle;
      this.babyEyelidR.rotation.x = lidAngle;

      this.babyMouth.scale.set(0.6, 0.25, 0.5);
      this.babyHead.position.y = 0.24 - phaseProgress * 0.03;
      this.babyHead.rotation.z = Math.sin(t * 3.2) * 0.12 + phaseProgress * 0.22;
      this.babyHead.rotation.x = phaseProgress * 0.14;
      this.babyArmL.rotation.z = (1 - phaseProgress) * 0.35;
      this.babyArmR.rotation.z = -(1 - phaseProgress) * 0.35;
    } else {
      // 'sleeping': Baby Koala's eyes are closed ('︶ ︶'), head tilted asleep against Mama's chest!
      this.babyOpenEyeL.visible = false;
      this.babyOpenEyeR.visible = false;
      this.babyEyelidL.visible = true;
      this.babyEyelidR.visible = true;
      this.babyEyelidL.rotation.x = 0.75;
      this.babyEyelidR.rotation.x = 0.75;
      this.babyClosedEyeL.visible = true;
      this.babyClosedEyeR.visible = true;

      const sleepBreath = Math.sin(t * 2.2);
      this.babyGroup.scale.set(1 + sleepBreath * 0.03, 1 - sleepBreath * 0.03, 1);
      this.babyMouth.scale.set(0.55, 0.22 + Math.max(0, sleepBreath) * 0.2, 0.5);
      this.babyHead.position.y = 0.21 + sleepBreath * 0.008;
      this.babyHead.rotation.z = 0.28; // tilted sideways fast asleep on Mama's chest!
      this.babyHead.rotation.x = 0.12;
      this.babyArmL.rotation.z = -0.15;
      this.babyArmR.rotation.z = 0.15;
    }

    // Floating 3D Sleep Bubbles when Baby Koala is sleeping
    const showSleepBubbles = babyState === 'sleeping';
    for (let i = 0; i < this.sleepBubbles.length; i++) {
      const b = this.sleepBubbles[i];
      b.visible = showSleepBubbles;
      if (showSleepBubbles) {
        const cycle = (t * 0.65 + i * 0.33) % 1;
        b.position.set(
          0.12 + Math.sin(t * 2.5 + i) * 0.05,
          0.22 + cycle * 0.38,
          0.22
        );
        const s = Math.sin(cycle * Math.PI);
        b.scale.setScalar(Math.max(0.05, s));
      }
    }

    // Lullaby rings when Mother Koala sings
    for (let i = 0; i < this.ariaRings.length; i++) {
      const ring = this.ariaRings[i];
      ring.visible = isSinging;
      if (isSinging) {
        const pulse = (t * 1.3 + i * 0.5) % 1;
        ring.scale.setScalar(0.55 + pulse * 1.25);
        ring.position.y = 0.35 + Math.sin(pulse * Math.PI) * 0.12;
      }
    }
  }
}
