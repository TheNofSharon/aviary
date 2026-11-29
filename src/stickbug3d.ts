import * as THREE from 'three';

export interface StickBug3DOptions {
  scale?: number;
  barkColor?: number;
  barkHighlight?: number;
  leafColor?: number;
}

export class StickBug3D {
  group = new THREE.Group();
  root = new THREE.Group();
  swayGroup = new THREE.Group();
  bodyGroup = new THREE.Group();
  headGroup = new THREE.Group();
  eyesGroup = new THREE.Group();
  legsGroup = new THREE.Group();

  // Individual limbs for animation
  legs: {
    hip: THREE.Group;
    knee: THREE.Group;
    baseRot: THREE.Euler;
    isLeft: boolean;
    pair: 'front' | 'mid' | 'rear';
  }[] = [];
  antennaL = new THREE.Group();
  antennaR = new THREE.Group();

  // Materials
  barkMat!: THREE.MeshStandardMaterial;
  barkKnotMat!: THREE.MeshStandardMaterial;
  leafMat!: THREE.MeshStandardMaterial;
  eyeWhiteMat!: THREE.MeshStandardMaterial;
  eyePupilMat!: THREE.MeshBasicMaterial;

  // Animation State
  time = 0;
  isDancing = false;
  danceTimer = 0;
  dancePhase = 0;
  eyeOpen = 0.0; // 0 = closed/camouflaged, 1 = wide open O_O
  clicksCount = 0;

  constructor(options: StickBug3DOptions = {}) {
    this.group.name = 'StickBug3D';
    this.group.add(this.root);
    this.root.add(this.swayGroup);
    this.swayGroup.add(this.bodyGroup);

    this.initMaterials(options);
    this.buildBody();
    this.buildHeadAndEyes();
    this.buildLegs();

    const scale = options.scale ?? 1.0;
    this.group.scale.setScalar(scale);
  }

  private initMaterials(options: StickBug3DOptions) {
    const baseColor = options.barkColor ?? 0x784a28; // Warm woodland twig bark
    const knotColor = options.barkHighlight ?? 0x442610; // Dark weathered bark knots

    this.barkMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: 0.88,
      metalness: 0.04,
    });

    this.barkKnotMat = new THREE.MeshStandardMaterial({
      color: knotColor,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Fresh tiny leaf sprout bud on thorax (visible on player-facing side)
    this.leafMat = new THREE.MeshStandardMaterial({
      color: options.leafColor ?? 0x22c55e, // Bright leaf sprout bud
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    this.eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.08,
    });

    this.eyePupilMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
    });
  }

  // ---------------------------------------------------------------- Anatomy
  private buildBody() {
    // 1. Thorax & Abdomen: slender, segmented woody cylinder with subtle bark knots
    // Sits parallel to Z axis (tail at -Z, head at +Z)
    const segments = [
      // [radius, length, zOffset, yOffset, rx, ry]
      { r: 0.085, len: 0.36, z: 0.35, y: 0.038, rx: 0.02, ry: 0.01 }, // Prothorax
      { r: 0.100, len: 0.44, z: -0.04, y: 0.045, rx: -0.03, ry: -0.02 }, // Mesothorax (sturdy mid-body)
      { r: 0.092, len: 0.42, z: -0.45, y: 0.040, rx: 0.04, ry: 0.02 }, // Metathorax
      { r: 0.082, len: 0.40, z: -0.84, y: 0.030, rx: -0.02, ry: -0.01 }, // Abdomen 1
      { r: 0.070, len: 0.38, z: -1.20, y: 0.020, rx: 0.03, ry: 0.02 }, // Abdomen 2
      { r: 0.056, len: 0.32, z: -1.52, y: 0.010, rx: -0.04, ry: -0.02 }, // Abdomen tip (tapered tail)
    ];

    segments.forEach((seg, idx) => {
      const geo = new THREE.CylinderGeometry(seg.r * 0.92, seg.r, seg.len, 10);
      geo.rotateX(Math.PI / 2); // align along Z
      const mesh = new THREE.Mesh(geo, idx % 2 === 0 ? this.barkMat : this.barkKnotMat);
      mesh.position.set(0, seg.y, seg.z);
      mesh.rotation.set(seg.rx, seg.ry, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.bodyGroup.add(mesh);

      // Bark Ring Knots / Joint Nodes
      const ringGeo = new THREE.TorusGeometry(seg.r * 1.06, 0.018, 6, 12);
      const ring = new THREE.Mesh(ringGeo, this.barkKnotMat);
      ring.position.set(0, seg.y, seg.z + seg.len * 0.48);
      this.bodyGroup.add(ring);
    });

    // 2. Tiny Leaf Bud Sprout on Metathorax (Camouflage decoy on player-facing side)
    const leafGeo = new THREE.SphereGeometry(0.09, 10, 8);
    leafGeo.scale(0.35, 0.12, 1.2);
    const leaf = new THREE.Mesh(leafGeo, this.leafMat);
    leaf.position.set(-0.08, 0.11, -0.22);
    leaf.rotation.set(0.3, -0.4, 0.3);
    this.bodyGroup.add(leaf);
  }

  private buildHeadAndEyes() {
    this.headGroup.position.set(0, 0.050, 0.65);

    // Tapered twig head
    const headGeo = new THREE.ConeGeometry(0.075, 0.24, 10);
    headGeo.rotateX(Math.PI / 2);
    const headMesh = new THREE.Mesh(headGeo, this.barkMat);
    this.headGroup.add(headMesh);

    // Slender Wire Antennae
    const makeAntenna = (isLeft: boolean) => {
      const grp = new THREE.Group();
      grp.position.set(isLeft ? -0.042 : 0.042, 0.025, 0.12);

      const antGeo = new THREE.CylinderGeometry(0.010, 0.016, 0.46, 6);
      antGeo.rotateX(Math.PI / 2);
      antGeo.translate(0, 0, 0.23);
      const mesh = new THREE.Mesh(antGeo, this.barkKnotMat);
      grp.add(mesh);

      grp.rotation.y = isLeft ? 0.20 : -0.20;
      grp.rotation.x = -0.15;
      return grp;
    };
    this.antennaL = makeAntenna(true);
    this.antennaR = makeAntenna(false);
    this.headGroup.add(this.antennaL, this.antennaR);

    // Hilarious Cartoon Peeking Eyes (Hidden by default, pops open O_O facing the player/camera!)
    this.eyesGroup.position.set(-0.03, 0.08, 0.06);
    this.eyesGroup.rotation.y = -Math.PI * 0.42; // rotated to face player/camera directly
    this.eyesGroup.rotation.x = -0.15;
    this.eyesGroup.scale.set(0.001, 0.001, 0.001); // invisible while camouflaged

    const makeEye = (isLeft: boolean) => {
      const eyeGrp = new THREE.Group();
      eyeGrp.position.set(isLeft ? -0.065 : 0.065, 0, 0);

      // White Sclera
      const scleraGeo = new THREE.SphereGeometry(0.068, 14, 12);
      const sclera = new THREE.Mesh(scleraGeo, this.eyeWhiteMat);
      eyeGrp.add(sclera);

      // Deep Black Pupil
      const pupilGeo = new THREE.SphereGeometry(0.038, 12, 10);
      const pupil = new THREE.Mesh(pupilGeo, this.eyePupilMat);
      pupil.position.set(0, 0, 0.044);
      eyeGrp.add(pupil);

      // Specular Glint
      const glintGeo = new THREE.SphereGeometry(0.014, 6, 6);
      const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(0.015, 0.015, 0.066);
      eyeGrp.add(glint);

      return eyeGrp;
    };

    this.eyesGroup.add(makeEye(true));
    this.eyesGroup.add(makeEye(false));
    this.headGroup.add(this.eyesGroup);

    this.bodyGroup.add(this.headGroup);
  }

  private buildLegs() {
    this.bodyGroup.add(this.legsGroup);

    // 6 Multi-Jointed Spindly Twig Limbs hugging the branch from above
    const legDefs: { pair: 'front' | 'mid' | 'rear'; isLeft: boolean; z: number; hipAngleY: number; kneeAngle: number }[] = [
      // Front Pair: reach forward along branch
      { pair: 'front', isLeft: true, z: 0.28, hipAngleY: 0.45, kneeAngle: -0.85 },
      { pair: 'front', isLeft: false, z: 0.28, hipAngleY: -0.45, kneeAngle: -0.85 },
      // Mid Pair: reach outward
      { pair: 'mid', isLeft: true, z: -0.15, hipAngleY: 0.10, kneeAngle: -0.95 },
      { pair: 'mid', isLeft: false, z: -0.15, hipAngleY: -0.10, kneeAngle: -0.95 },
      // Rear Pair: reach backward along branch
      { pair: 'rear', isLeft: true, z: -0.65, hipAngleY: -0.55, kneeAngle: -0.80 },
      { pair: 'rear', isLeft: false, z: -0.65, hipAngleY: 0.55, kneeAngle: -0.80 },
    ];

    legDefs.forEach((def) => {
      const hip = new THREE.Group();
      const xSign = def.isLeft ? -1 : 1;
      hip.position.set(xSign * 0.075, 0.035, def.z);

      // Upper Leg (Femur)
      const femurLen = def.pair === 'mid' ? 0.36 : 0.44;
      const femurGeo = new THREE.CylinderGeometry(0.016, 0.024, femurLen, 6);
      femurGeo.translate(0, -femurLen * 0.5, 0);
      const femurMesh = new THREE.Mesh(femurGeo, this.barkMat);
      hip.add(femurMesh);

      // Knee Joint
      const knee = new THREE.Group();
      knee.position.set(0, -femurLen, 0);
      hip.add(knee);

      // Lower Leg (Tibia & Tarsus Claw)
      const tibiaLen = def.pair === 'mid' ? 0.38 : 0.46;
      const tibiaGeo = new THREE.CylinderGeometry(0.012, 0.016, tibiaLen, 6);
      tibiaGeo.translate(0, -tibiaLen * 0.5, 0);
      const tibiaMesh = new THREE.Mesh(tibiaGeo, this.barkKnotMat);
      knee.add(tibiaMesh);

      // Splay leg outward to the side, knee bending down to hug bark
      hip.rotation.y = def.hipAngleY;
      hip.rotation.z = xSign * 1.20;
      knee.rotation.z = xSign * def.kneeAngle;

      this.legsGroup.add(hip);
      this.legs.push({
        hip,
        knee,
        baseRot: hip.rotation.clone(),
        isLeft: def.isLeft,
        pair: def.pair,
      });
    });
  }

  // ---------------------------------------------------------------- Actions & Animation
  /**
   * Called when player clicks on the Stick Bug!
   * Triggers the hilarious Stick Bug wiggle dance, eyes popping open, and coins bursting!
   */
  triggerDance() {
    this.isDancing = true;
    this.danceTimer = 3.6; // dance for 3.6 seconds
    this.clicksCount++;
  }

  update(dtRaw: number) {
    const dt = Math.min(dtRaw, 0.05);
    this.time += dt;

    if (this.isDancing) {
      this.danceTimer -= dt;
      this.dancePhase += dt * 14.0; // upbeat energetic wiggle dance rhythm!
      this.eyeOpen = THREE.MathUtils.lerp(this.eyeOpen, 1.0, dt * 14.0);

      // 1. The Iconic Stick Bug Dance: Exaggerated rhythmic side-to-side body rock!
      const danceRock = Math.sin(this.dancePhase) * 0.45;
      const dancePitch = Math.cos(this.dancePhase * 0.5) * 0.18;
      const danceBounce = Math.abs(Math.sin(this.dancePhase)) * 0.08;

      this.swayGroup.rotation.z = danceRock;
      this.swayGroup.rotation.x = dancePitch;
      this.swayGroup.position.y = danceBounce;

      // 2. Enthusiastic Head Bob & Antenna Jiggle
      this.headGroup.rotation.y = Math.sin(this.dancePhase * 1.5) * 0.25;
      this.antennaL.rotation.z = Math.sin(this.dancePhase * 2.0) * 0.35;
      this.antennaR.rotation.z = -Math.sin(this.dancePhase * 2.0) * 0.35;

      // 3. Groovy Leg Stepping Routine
      this.legs.forEach((leg, i) => {
        const xSign = leg.isLeft ? -1 : 1;
        const phaseOffset = i * 0.6;
        const legStep = Math.sin(this.dancePhase + phaseOffset) * 0.35;
        leg.hip.rotation.z = leg.baseRot.z + xSign * legStep;
        leg.knee.rotation.z = -xSign * (0.6 + Math.abs(legStep) * 0.5);
      });

      if (this.danceTimer <= 0) {
        this.isDancing = false;
      }
    } else {
      // 1. Camouflage Idle: Organic "Twig-in-the-Wind" gentle rocking reflex
      this.eyeOpen = THREE.MathUtils.lerp(this.eyeOpen, 0.0, dt * 6.0);
      this.swayGroup.position.set(0, 0, 0);

      // Subtle breeze sway mimicking forest branches
      const breezeSway =
        Math.sin(this.time * 1.6) * 0.06 +
        Math.sin(this.time * 3.2 + 1.0) * 0.035;
      this.swayGroup.rotation.z = THREE.MathUtils.lerp(this.swayGroup.rotation.z, breezeSway, dt * 4);
      this.swayGroup.rotation.x = THREE.MathUtils.lerp(this.swayGroup.rotation.x, 0.0, dt * 4);

      // Restful antennae
      this.headGroup.rotation.y = Math.sin(this.time * 0.8) * 0.06;
      this.antennaL.rotation.z = 0;
      this.antennaR.rotation.z = 0;

      // Return legs smoothly to snug branch-gripping posture
      this.legs.forEach((leg) => {
        leg.hip.rotation.z = THREE.MathUtils.lerp(leg.hip.rotation.z, leg.baseRot.z, dt * 5);
      });
    }

    // Scale eyes based on eyeOpen (0 = hidden, 1 = wide open cartoon eyes O_O)
    const eyeScale = Math.max(0.001, this.eyeOpen * 1.15);
    this.eyesGroup.scale.set(eyeScale, eyeScale, eyeScale);
  }
}
