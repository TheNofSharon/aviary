import * as THREE from 'three';

export interface SpiderPalette {
  carapace: number;
  carapaceDark: number;
  abdomen: number;
  abdomenPattern: number;
  legSegment: number;
  legJoint: number;
  fangs: number;
  fangTips: number;
  eyeMain: number;
  eyeSecondary: number;
  silk: number;
}

export const SPIDER_PALETTES: Record<string, SpiderPalette> = {
  weaver: {
    carapace: 0x1f1f23,        // Deep Midnight Chitin
    carapaceDark: 0x09090b,    // Pitch Obsidian
    abdomen: 0x27272a,         // Charcoal Velvet Abdomen
    abdomenPattern: 0x9333ea,  // Glowing Violet Arachnid Sigil
    legSegment: 0x18181b,      // Dark Chitin
    legJoint: 0x7c3aed,        // Violet Articulation Rings
    fangs: 0x27272a,           // Chelicerae Base
    fangTips: 0xf8fafc,        // Needle-sharp Porcelain Fang Tips
    eyeMain: 0xef4444,         // Radiant Ruby Median Eyes
    eyeSecondary: 0xf43f5e,    // Glowing Rose Lateral Eyes
    silk: 0xffffff,
  },
  tarantula: {
    carapace: 0x292524,
    carapaceDark: 0x1c1917,
    abdomen: 0x44403c,
    abdomenPattern: 0xd97706,  // Amber Tiger Striping
    legSegment: 0x292524,
    legJoint: 0xb45309,
    fangs: 0x1c1917,
    fangTips: 0xfef08a,
    eyeMain: 0xf59e0b,         // Piercing Amber Eyes
    eyeSecondary: 0xfbbf24,
    silk: 0xf1f5f9,
  },
  widow: {
    carapace: 0x09090b,
    carapaceDark: 0x000000,
    abdomen: 0x18181b,
    abdomenPattern: 0xdc2626,  // Crimson Hourglass
    legSegment: 0x09090b,
    legJoint: 0x991b1b,
    fangs: 0x09090b,
    fangTips: 0xffffff,
    eyeMain: 0xff0033,         // Malicious Red Eyes
    eyeSecondary: 0xe11d48,
    silk: 0xffffff,
  },
};

export interface SpiderLegJoints {
  coxa: THREE.Group;
  femur: THREE.Group;
  tibia: THREE.Group;
  tarsus: THREE.Group;
  baseAngle: number;
  baseReach: number;
  side: 1 | -1; // 1 = right, -1 = left
  pairIndex: number; // 0 (front) to 3 (rear)
}

export class Spider3D {
  public group = new THREE.Group();
  public root = new THREE.Group();
  public bodyGroup = new THREE.Group();
  public prosomaGroup = new THREE.Group();
  public opisthosomaGroup = new THREE.Group();
  public headGroup = new THREE.Group();
  public fangsGroup = new THREE.Group();
  public pedipalpsGroup = new THREE.Group();

  // Fangs
  public fangL = new THREE.Group();
  public fangR = new THREE.Group();

  // 8 Articulated Legs
  public legs: SpiderLegJoints[] = [];

  // Pedipalps
  public palpL = new THREE.Group();
  public palpR = new THREE.Group();

  // 8 Eyes
  public eyes: THREE.Mesh[] = [];

  // Silk Thread line for Spider-Man swinging
  public silkLine: THREE.Line;
  public silkLineGeo: THREE.BufferGeometry;

  // Materials
  private carapaceMat: THREE.MeshStandardMaterial;
  private abdomenMat: THREE.MeshStandardMaterial;
  private patternMat: THREE.MeshStandardMaterial;
  private legMat: THREE.MeshStandardMaterial;
  private jointMat: THREE.MeshStandardMaterial;
  private fangMat: THREE.MeshStandardMaterial;
  private tipMat: THREE.MeshStandardMaterial;
  private eyeMainMat: THREE.MeshStandardMaterial;
  private eyeSecMat: THREE.MeshStandardMaterial;
  private silkMat: THREE.LineBasicMaterial;

  // Animation state
  public walkPhase = 0;
  public walkSpeed = 0;
  public fangsPinch = 0;
  public rearUp = 0;
  public swingProgress = 0;
  public isSwinging = false;
  public isShooting = false;
  public threadAnchor?: THREE.Vector3;

  constructor(options: { palette?: string; scale?: number } = {}) {
    const p = SPIDER_PALETTES[options.palette ?? 'weaver'] ?? SPIDER_PALETTES.weaver;
    const scale = options.scale ?? 1.0;

    this.group.name = 'Spider3D';
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    // Initialize materials
    this.carapaceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.18,
    });
    this.abdomenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.06,
    });
    this.patternMat = new THREE.MeshStandardMaterial({
      color: p.abdomenPattern,
      roughness: 0.36,
      metalness: 0.12,
      emissive: new THREE.Color(p.abdomenPattern).multiplyScalar(0.18),
    });
    this.legMat = new THREE.MeshStandardMaterial({
      color: p.legSegment,
      roughness: 0.44,
      metalness: 0.14,
    });
    this.jointMat = new THREE.MeshStandardMaterial({
      color: p.legJoint,
      roughness: 0.48,
      metalness: 0.18,
      emissive: new THREE.Color(p.legJoint).multiplyScalar(0.03),
    });
    this.fangMat = new THREE.MeshStandardMaterial({
      color: p.fangs,
      roughness: 0.28,
      metalness: 0.24,
    });
    this.tipMat = new THREE.MeshStandardMaterial({
      color: p.fangTips,
      roughness: 0.18,
      metalness: 0.12,
    });
    this.eyeMainMat = new THREE.MeshStandardMaterial({
      color: p.eyeMain,
      roughness: 0.08,
      metalness: 0.15,
      emissive: new THREE.Color(p.eyeMain).multiplyScalar(0.32),
    });
    this.eyeSecMat = new THREE.MeshStandardMaterial({
      color: p.eyeSecondary,
      roughness: 0.1,
      metalness: 0.12,
      emissive: new THREE.Color(p.eyeSecondary).multiplyScalar(0.22),
    });

    this.silkMat = new THREE.LineBasicMaterial({
      color: p.silk,
      transparent: true,
      opacity: 0.85,
      linewidth: 2,
    });

    this.silkLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    this.silkLine = new THREE.Line(this.silkLineGeo, this.silkMat);
    this.silkLine.visible = false;
    this.group.add(this.silkLine);

    this.buildProsoma(p);
    this.buildOpisthosoma(p);
    this.buildCheliceraeAndFangs();
    this.build8Eyes();
    this.buildPedipalps();
    this.build8ArticulatedLegs();

    this.bodyGroup.add(
      this.prosomaGroup,
      this.opisthosomaGroup,
      this.headGroup,
      this.fangsGroup,
      this.pedipalpsGroup
    );

    this.group.scale.setScalar(scale);
  }

  // ---------------------------------------------------------------- Anatomy
  /** Builds the sculpted cephalothorax (prosoma) carapace, ocular brow, and pedicel waist */
  private buildProsoma(p: SpiderPalette) {
    const geo = new THREE.SphereGeometry(0.29, 24, 18);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(p.carapace);
    const darkCol = new THREE.Color(p.carapaceDark);
    const accentCol = new THREE.Color(p.legJoint);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Pear-shaped carapace: wider thoracic flanks in back, narrower raised ocular head in front
      const nx = x / 0.29; // -1 rear .. +1 front
      const widthScale = nx > 0 ? 0.86 - nx * 0.26 : 0.86 + Math.abs(nx) * 0.08;
      z *= widthScale;
      x *= 1.12;
      y *= y > 0 ? 0.56 : 0.36;

      // Subtle dorsal fovea dimple in mid-thorax and raised ocular brow in front
      if (y > 0.05) {
        const fovea = Math.exp(-((nx + 0.12) * (nx + 0.12) * 14 + (z / 0.14) * (z / 0.14) * 6));
        y -= fovea * 0.028;
        if (nx > 0.35) {
          y += (nx - 0.35) * 0.055;
        }
      }

      pos.setXYZ(i, x, y, z);

      // Vertex shading: darker underbelly & fovea, subtle chitin sheen/edge highlight
      const dorsal = THREE.MathUtils.clamp((y + 0.08) / 0.24, 0, 1);
      tmp.copy(darkCol).lerp(baseCol, dorsal * 0.9);
      if (y > 0.08 && Math.abs(z) < 0.07 && nx > -0.45 && nx < 0.45) {
        tmp.lerp(accentCol, 0.14);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const carapace = new THREE.Mesh(geo, this.carapaceMat);
    carapace.position.set(0.05, 0.11, 0);
    carapace.castShadow = true;
    carapace.receiveShadow = true;
    this.prosomaGroup.add(carapace);

    // Slender pedicel waist linking prosoma to opisthosoma
    const waistGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12);
    waistGeo.rotateZ(Math.PI / 2);
    const waist = new THREE.Mesh(waistGeo, this.legMat);
    waist.position.set(-0.22, 0.11, 0);
    this.prosomaGroup.add(waist);
  }

  /** Builds the sculpted teardrop abdomen (opisthosoma) with vertex-painted arachnid sigil and spinnerets */
  private buildOpisthosoma(p: SpiderPalette) {
    this.opisthosomaGroup.position.set(-0.42, 0.19, 0);

    const geo = new THREE.SphereGeometry(0.39, 28, 22);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(p.abdomen);
    const darkCol = new THREE.Color(p.carapaceDark);
    const patCol = new THREE.Color(p.abdomenPattern);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const nx = x / 0.39; // -1 rear tip .. +1 front waist
      // Taper gently toward rear spinneret tip and slightly toward front pedicel
      const taper = 1.0 - Math.max(0, -nx - 0.15) * 0.36 - Math.max(0, nx - 0.5) * 0.28;
      z *= 0.84 * taper;
      y *= 0.86 * taper;
      x *= 1.18;
      // Slight upward tilt toward rear
      y += -nx * 0.045;

      pos.setXYZ(i, x, y, z);

      // Paint dorsal arachnid chevron / hourglass sigil directly into vertex colors
      const dorsal = THREE.MathUtils.clamp((y + 0.25) / 0.58, 0, 1);
      tmp.copy(darkCol).lerp(baseCol, dorsal);

      if (y > 0.06) {
        const absZ = Math.abs(z);
        // Hourglass / diamond + 3 subtle dorsal chevrons
        const hourglassWidth = 0.055 + 0.065 * Math.pow(Math.sin(nx * Math.PI * 1.4), 2);
        const inCenterSigil = nx > -0.62 && nx < 0.45 && absZ < hourglassWidth;
        const chevronWave = Math.sin((nx * 10.5) - absZ * 14.0);
        const inChevron = nx > -0.72 && nx < 0.48 && absZ < 0.22 && chevronWave > 0.55;

        if (inCenterSigil || inChevron) {
          const blend = THREE.MathUtils.clamp((y - 0.06) / 0.18, 0.25, 0.92);
          tmp.lerp(patCol, blend);
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const abdomen = new THREE.Mesh(geo, this.abdomenMat);
    abdomen.castShadow = true;
    abdomen.receiveShadow = true;
    this.opisthosomaGroup.add(abdomen);

    // Sculpted 2-segment spinnerets at rear tip (where webs shoot from!)
    const spinBaseGeo = new THREE.CylinderGeometry(0.032, 0.048, 0.09, 10);
    spinBaseGeo.rotateZ(Math.PI * 0.58);
    const spinTipGeo = new THREE.ConeGeometry(0.028, 0.09, 10);
    spinTipGeo.rotateZ(Math.PI * 0.58);
    for (const zOff of [-0.042, 0.042]) {
      const sBase = new THREE.Mesh(spinBaseGeo, this.legMat);
      sBase.position.set(-0.44, 0.01, zOff);
      const sTip = new THREE.Mesh(spinTipGeo, this.jointMat);
      sTip.position.set(-0.51, -0.01, zOff * 0.85);
      this.opisthosomaGroup.add(sBase, sTip);
    }
  }

  /** Chelicerae (muscular jaws) and curved sickle poison fangs */
  private buildCheliceraeAndFangs() {
    this.fangsGroup.position.set(0.30, 0.07, 0);

    const makeFang = (isRight: boolean) => {
      const grp = new THREE.Group();
      const zSign = isRight ? 1 : -1;
      grp.position.set(0.02, 0.01, zSign * 0.072);

      // Muscular rounded chelicera base angled downward-forward
      const baseGeo = new THREE.SphereGeometry(0.062, 14, 12);
      baseGeo.scale(0.95, 1.45, 0.82);
      const base = new THREE.Mesh(baseGeo, this.fangMat);
      base.rotation.z = -0.35;
      base.position.set(0.02, -0.04, 0);
      grp.add(base);

      // Curved sickle venom fang using TubeGeometry
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.04, -0.10, 0),
        new THREE.Vector3(0.08, -0.16, -zSign * 0.012),
        new THREE.Vector3(0.04, -0.21, -zSign * 0.036),
      ]);
      const fangGeo = new THREE.TubeGeometry(curve, 10, 0.018, 8, false);
      // Taper the tube tip
      const fPos = fangGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fPos.count; i++) {
        const ringIdx = Math.floor(i / 9);
        const t = ringIdx / 10;
        if (t > 0.4) {
          const pPt = curve.getPoint(Math.min(1, t));
          const shrink = Math.max(0.08, 1 - (t - 0.4) * 1.55);
          fPos.setXYZ(
            i,
            pPt.x + (fPos.getX(i) - pPt.x) * shrink,
            pPt.y + (fPos.getY(i) - pPt.y) * shrink,
            pPt.z + (fPos.getZ(i) - pPt.z) * shrink
          );
        }
      }
      fangGeo.computeVertexNormals();
      const fang = new THREE.Mesh(fangGeo, this.tipMat);
      grp.add(fang);

      return grp;
    };

    this.fangR = makeFang(true);
    this.fangL = makeFang(false);
    this.fangsGroup.add(this.fangR, this.fangL);
  }

  /**
   * 8 Recessed Arachnid Eyes arranged in the natural 2-row ocular cluster:
   * - 2 Anterior Median Eyes (AME) facing directly forward
   * - 2 Anterior Lateral Eyes (ALE)
   * - 2 Posterior Median Eyes (PME)
   * - 2 Posterior Lateral Eyes (PLE)
   */
  private build8Eyes() {
    this.headGroup.position.set(0.24, 0.16, 0);

    const eyeConfigs = [
      // 2 Anterior Median Eyes (embedded in front face)
      { x: 0.105, y: 0.005, z: 0.046, r: 0.030, main: true },
      { x: 0.105, y: 0.005, z: -0.046, r: 0.030, main: true },
      // 2 Anterior Lateral Eyes
      { x: 0.090, y: 0.000, z: 0.095, r: 0.020, main: false },
      { x: 0.090, y: 0.000, z: -0.095, r: 0.020, main: false },
      // 2 Posterior Median Eyes (upper row)
      { x: 0.068, y: 0.036, z: 0.042, r: 0.022, main: false },
      { x: 0.068, y: 0.036, z: -0.042, r: 0.022, main: false },
      // 2 Posterior Lateral Eyes (outer upper row)
      { x: 0.042, y: 0.032, z: 0.088, r: 0.019, main: false },
      { x: 0.042, y: 0.032, z: -0.088, r: 0.019, main: false },
    ];

    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    eyeConfigs.forEach((cfg) => {
      const geo = new THREE.SphereGeometry(cfg.r, 12, 10);
      const mesh = new THREE.Mesh(geo, cfg.main ? this.eyeMainMat : this.eyeSecMat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      this.headGroup.add(mesh);
      this.eyes.push(mesh);

      // Crisp specular glint
      const glintGeo = new THREE.SphereGeometry(cfg.r * 0.24, 6, 4);
      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(cfg.x + cfg.r * 0.78, cfg.y + cfg.r * 0.45, cfg.z + (cfg.z >= 0 ? cfg.r * 0.18 : -cfg.r * 0.18));
      this.headGroup.add(glint);
    });
  }

  /** Front sensory pedipalps (articulated feelers with rounded club tips) */
  private buildPedipalps() {
    this.pedipalpsGroup.position.set(0.26, 0.06, 0);

    const makePalp = (isRight: boolean) => {
      const grp = new THREE.Group();
      const zSign = isRight ? 1 : -1;
      grp.position.set(0.03, 0, zSign * 0.125);

      const seg1Geo = new THREE.CylinderGeometry(0.020, 0.026, 0.14, 10);
      seg1Geo.rotateZ(-Math.PI * 0.28);
      seg1Geo.rotateY(zSign * 0.32);
      const s1 = new THREE.Mesh(seg1Geo, this.legMat);
      s1.position.set(0.05, 0.01, zSign * 0.025);
      grp.add(s1);

      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.jointMat);
      joint.position.set(0.10, 0.03, zSign * 0.05);
      grp.add(joint);

      const seg2Geo = new THREE.CylinderGeometry(0.014, 0.020, 0.13, 10);
      seg2Geo.rotateZ(-Math.PI * 0.62);
      seg2Geo.rotateY(zSign * 0.12);
      const s2 = new THREE.Mesh(seg2Geo, this.legMat);
      s2.position.set(0.15, -0.02, zSign * 0.06);
      grp.add(s2);

      const club = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), this.jointMat);
      club.scale.set(1.3, 0.9, 0.9);
      club.position.set(0.20, -0.06, zSign * 0.065);
      grp.add(club);

      return grp;
    };

    this.palpR = makePalp(true);
    this.palpL = makePalp(false);
    this.pedipalpsGroup.add(this.palpR, this.palpL);
  }

  /**
   * 8 Articulated Spider Legs (4 pairs) with rounded joint knuckles and tapered claws
   */
  private build8ArticulatedLegs() {
    const legConfigs = [
      { x: 0.19, angle: Math.PI * 0.22, femur: 0.42, tibia: 0.46, tarsus: 0.28, reach: 0.78 }, // Pair 1 (Front)
      { x: 0.10, angle: Math.PI * 0.42, femur: 0.45, tibia: 0.48, tarsus: 0.30, reach: 0.85 }, // Pair 2 (Mid-front)
      { x: 0.01, angle: Math.PI * 0.60, femur: 0.47, tibia: 0.50, tarsus: 0.32, reach: 0.88 }, // Pair 3 (Mid-rear)
      { x: -0.08, angle: Math.PI * 0.77, femur: 0.50, tibia: 0.54, tarsus: 0.34, reach: 0.94 }, // Pair 4 (Rear, clears abdomen)
    ];

    for (let pair = 0; pair < 4; pair++) {
      const cfg = legConfigs[pair];

      for (const side of [1, -1] as (1 | -1)[]) {
        const coxa = new THREE.Group();
        coxa.position.set(cfg.x, 0.075, side * 0.165);

        // Coxa / Trochanter socket & joint ball
        const coxaGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.09, 10);
        coxaGeo.rotateX(side * Math.PI * 0.32);
        const coxaMesh = new THREE.Mesh(coxaGeo, this.legMat);
        coxa.add(coxaMesh);

        const coxaBall = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 8), this.jointMat);
        coxaBall.position.set(0, 0, side * 0.055);
        coxa.add(coxaBall);

        // Femur (High arched upper leg)
        const femur = new THREE.Group();
        femur.position.set(0, 0, side * 0.06);
        const femurGeo = new THREE.CylinderGeometry(0.025, 0.038, cfg.femur, 10);
        femurGeo.translate(0, cfg.femur * 0.5, 0);
        const femurMesh = new THREE.Mesh(femurGeo, this.legMat);
        femurMesh.castShadow = true;
        femur.add(femurMesh);

        // Patella knee joint ball
        const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), this.jointMat);
        kneeBall.position.set(0, cfg.femur, 0);
        femur.add(kneeBall);
        coxa.add(femur);

        // Tibia (Downward sloping lower leg)
        const tibia = new THREE.Group();
        tibia.position.set(0, cfg.femur, 0);
        const tibiaGeo = new THREE.CylinderGeometry(0.017, 0.025, cfg.tibia, 10);
        tibiaGeo.translate(0, -cfg.tibia * 0.5, 0);
        const tibiaMesh = new THREE.Mesh(tibiaGeo, this.legMat);
        tibiaMesh.castShadow = true;
        tibia.add(tibiaMesh);

        // Ankle joint ball
        const ankleBall = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), this.jointMat);
        ankleBall.position.set(0, -cfg.tibia, 0);
        tibia.add(ankleBall);
        femur.add(tibia);

        // Tarsus (Tapered chitinous claw tip)
        const tarsus = new THREE.Group();
        tarsus.position.set(0, -cfg.tibia, 0);
        const tarsusGeo = new THREE.CylinderGeometry(0.004, 0.017, cfg.tarsus, 10);
        tarsusGeo.translate(0, -cfg.tarsus * 0.5, 0);
        const tarsusMesh = new THREE.Mesh(tarsusGeo, this.legMat);
        tarsusMesh.castShadow = true;
        tarsus.add(tarsusMesh);
        tibia.add(tarsus);

        this.bodyGroup.add(coxa);

        this.legs.push({
          coxa,
          femur,
          tibia,
          tarsus,
          baseAngle: cfg.angle,
          baseReach: cfg.reach,
          side,
          pairIndex: pair,
        });
      }
    }
  }

  // ---------------------------------------------------------------- Animation & Sync
  /**
   * Updates spider articulated gait, fangs pinching, eye glow, and web swinging line.
   */
  public update(dt: number) {
    // 1. Walk cycle gait: Alternating Tetrapod Gait
    // Group A: Left 1, Right 2, Left 3, Right 4
    // Group B: Right 1, Left 2, Right 3, Left 4
    if (this.walkSpeed > 0.01) {
      this.walkPhase += dt * (this.walkSpeed * 7.5);
    }

    const t = this.walkPhase;

    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i];
      const isGroupA = (leg.side === -1 && (leg.pairIndex === 0 || leg.pairIndex === 2)) ||
                       (leg.side === 1 && (leg.pairIndex === 1 || leg.pairIndex === 3));
      
      const phaseOffset = isGroupA ? 0 : Math.PI;
      const legT = t + phaseOffset;

      // Forward/backward swing
      const swingAngle = Math.sin(legT) * (this.walkSpeed > 0.01 ? 0.38 : 0.06);
      // High arched lift when stepping forward
      const stepLift = Math.max(0, Math.sin(legT)) * (this.walkSpeed > 0.01 ? 0.42 : 0.04);

      // Orient coxa outward around yaw: +X rotated by -side*baseAngle points outward to side*Z
      const yaw = -leg.side * leg.baseAngle + swingAngle * (leg.side === 1 ? -1 : 1);
      leg.coxa.rotation.y = yaw;

      // Femur raises high (characteristic arch)
      leg.femur.rotation.z = -0.55 - stepLift * 0.6;
      leg.femur.rotation.x = Math.cos(legT) * 0.12 * leg.side;

      // Tibia angles sharply downward to meet the climbing surface
      leg.tibia.rotation.z = 1.35 + stepLift * 0.4;

      // Tarsus flexes slightly to grip
      leg.tarsus.rotation.z = -0.35 + stepLift * 0.2;
    }

    // 2. Sensory Pedipalps & Chelicerae Fangs twitching
    const palpTwitch = Math.sin(t * 1.8) * 0.18;
    this.palpR.rotation.x = 0.15 + palpTwitch;
    this.palpL.rotation.x = 0.15 - palpTwitch;

    // Fangs pinch/menace
    const pinch = Math.sin(t * 3.2) * 0.15 + this.fangsPinch;
    this.fangR.rotation.y = pinch;
    this.fangL.rotation.y = -pinch;

    // 3. Body bobbing & rearing
    this.bodyGroup.position.y = Math.sin(t * 2.0) * (this.walkSpeed > 0.01 ? 0.04 : 0.01) + this.rearUp * 0.15;
    this.bodyGroup.rotation.z = Math.sin(t * 1.0) * 0.04 + this.rearUp * 0.45;

    // Abdomen breathing sway
    this.opisthosomaGroup.rotation.z = Math.sin(t * 1.2) * 0.08 - this.rearUp * 0.25;

    // 4. Update Spider-Man Silk Line
    if (this.isSwinging && this.threadAnchor) {
      this.silkLine.visible = true;
      const localAnchor = this.group.worldToLocal(this.threadAnchor.clone());
      const spinneretPos = new THREE.Vector3(-0.4, 0.2, 0); // spinneret local pos
      const positions = new Float32Array([
        spinneretPos.x, spinneretPos.y, spinneretPos.z,
        localAnchor.x, localAnchor.y, localAnchor.z,
      ]);
      this.silkLineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.silkLineGeo.attributes.position.needsUpdate = true;
    } else {
      this.silkLine.visible = false;
    }
  }

  /**
   * Synchronizes spider transform and behavior from Phaser 2D game state.
   */
  public syncFromGame(
    data: {
      worldPos: THREE.Vector3;
      dir: number; // 1 = right, -1 = left
      isClimbingVertical?: boolean;
      climbPitch?: number; // radians
      walkSpeed?: number;
      isSwinging?: boolean;
      threadAnchor?: THREE.Vector3;
      rearUp?: number;
      isShootingWeb?: boolean;
      forward?: THREE.Vector3;
      normal?: THREE.Vector3;
    },
    dt: number
  ) {
    this.group.position.copy(data.worldPos);
    this.walkSpeed = data.walkSpeed ?? 1.0;
    this.isSwinging = !!data.isSwinging;
    this.threadAnchor = data.threadAnchor;
    this.rearUp = data.rearUp ?? 0;
    this.isShooting = !!data.isShootingWeb;

    if (data.forward && data.normal && data.forward.lengthSq() > 1e-6 && data.normal.lengthSq() > 1e-6) {
      const xAxis = data.forward.clone().normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, data.normal);
      if (zAxis.lengthSq() > 1e-6) {
        zAxis.normalize();
        const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
        const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
        const targetQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
        this.root.quaternion.slerp(targetQuat, Math.min(1, dt * 14));
      }
    } else {
      // Fallback: 2D +Y is down, 3D +Y is up -> negate climbPitch and apply YXZ order
      this.root.rotation.order = 'YXZ';
      const targetPitch = -(data.climbPitch ?? 0);
      this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, targetPitch, dt * 10);
      const targetYaw = data.dir < 0 ? Math.PI : 0;
      this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, targetYaw, dt * 12);
    }

    this.update(dt);
  }
}
