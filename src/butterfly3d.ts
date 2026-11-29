import * as THREE from 'three';

export interface ButterflyPalette {
  core: number;      // Luminous diamond pearl / pale pink
  inner: number;     // Radiant orchid / magenta
  body: number;      // Iridescent electric violet / royal purple
  border: number;    // Midnight indigo margin
  dots: number;      // Shimmering white / cyan margin sparkles
  thorax: number;    // Velvet deep amethyst
  abdomen: number;   // Violet segmented body
  eyes: number;      // Glossy onyx compound eyes
  antennaGold: number; // Golden club tips
}

export const BUTTERFLY_PALETTES: Record<string, ButterflyPalette> = {
  flutter: {
    core: 0xfdf4ff,
    inner: 0xf472b6,
    body: 0x9333ea,
    border: 0x1e1b4b,
    dots: 0x67e8f9,
    thorax: 0x3b0764,
    abdomen: 0x581c87,
    eyes: 0x090a0f,
    antennaGold: 0xfde047,
  },
  emerald: {
    core: 0xf0fdf4,
    inner: 0x34d399,
    body: 0x059669,
    border: 0x064e3b,
    dots: 0xa7f3d0,
    thorax: 0x022c22,
    abdomen: 0x065f46,
    eyes: 0x090a0f,
    antennaGold: 0xfef08a,
  },
  sunfire: {
    core: 0xfffbeb,
    inner: 0xfbbf24,
    body: 0xf97316,
    border: 0x7c2d12,
    dots: 0xffedd5,
    thorax: 0x431407,
    abdomen: 0x9a3412,
    eyes: 0x090a0f,
    antennaGold: 0xffe4e6,
  },
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Builds a parametric, double-sided 3D wing mesh with organic camber curvature
 * and per-vertex stained-glass radial gradient matching Flutter's iconic look.
 */
function buildWingGeometry(
  type: 'fore' | 'hind',
  side: 'left' | 'right',
  palette: ButterflyPalette
): THREE.BufferGeometry {
  const isLeft = side === 'left';
  const segU = 16;
  const segV = 16;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const colorCore = new THREE.Color(palette.core);
  const colorInner = new THREE.Color(palette.inner);
  const colorBody = new THREE.Color(palette.body);
  const colorBorder = new THREE.Color(palette.border);
  const colorDot = new THREE.Color(palette.dots);

  // Generate grid vertices: u along wing length (0 = base root, 1 = distal tip),
  // v across wing chord (0 = leading edge, 1 = trailing edge).
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;

      let x = 0;
      let y = 0;
      let z = 0;

      if (type === 'fore') {
        // Forewing: sweeps forward/upward and outward into an elegant monarch/morpho lobe
        const span = 0.85;
        const width = 0.52 * Math.sin(u * Math.PI * 0.95);
        const sweep = 0.38 * (u * u);

        x = (isLeft ? -1 : 1) * (u * span);
        y = sweep + (1 - v) * width - width * 0.32;
        // Natural aerodynamic 3D camber (slight convex dome arch)
        z = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.055;
      } else {
        // Hindwing: rounded teardrop lower lobe with delicate trailing notch
        const span = 0.62;
        const width = 0.44 * Math.sin(u * Math.PI * 0.92);
        const sweep = -0.32 * (u * 0.9);

        x = (isLeft ? -1 : 1) * (u * span);
        y = sweep + (1 - v) * width - width * 0.48;
        // Subtle concave lower air scoop
        z = -Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.038;
      }

      positions.push(x, y, z);
      uvs.push(u, v);
      normals.push(0, 0, 1);

      // Color mapping: Stained-glass radial gradient
      // Distance from wing root (u=0, v=0.5)
      const dist = Math.hypot(u, (v - 0.45) * 1.2);
      const c = new THREE.Color();

      if (dist < 0.28) {
        c.copy(colorCore).lerp(colorInner, dist / 0.28);
      } else if (dist < 0.65) {
        c.copy(colorInner).lerp(colorBody, (dist - 0.28) / 0.37);
      } else if (dist < 0.88) {
        c.copy(colorBody).lerp(colorBorder, (dist - 0.65) / 0.23);
      } else {
        // Outer dark margin with starry edge spots
        const isNearEdge = u > 0.84 || v < 0.12 || v > 0.88;
        const isSpot = isNearEdge && Math.sin(u * 28 + v * 22) > 0.65;
        if (isSpot) {
          c.copy(colorDot);
        } else {
          c.copy(colorBorder);
        }
      }

      colors.push(c.r, c.g, c.b);
    }
  }

  // Generate quad indices
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;

      if (isLeft) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return geo;
}

/**
 * Procedural 3D Model of Flutter the Butterfly
 * Features iridescent stained-glass physical wings, segmented body, curling golden antennae,
 * and delicate fluttering figure-8 aerodynamics.
 */
export class Butterfly3D {
  group = new THREE.Group();
  root = new THREE.Group();

  // Anatomy Groups
  body = new THREE.Group();
  thorax!: THREE.Mesh;
  abdomen = new THREE.Group();
  head = new THREE.Group();
  antennae = {
    left: new THREE.Group(),
    right: new THREE.Group(),
  };

  // Wings (Root pivots on thorax shoulders)
  wingL = new THREE.Group();
  wingR = new THREE.Group();
  forewingL!: THREE.Mesh;
  hindwingL!: THREE.Mesh;
  forewingR!: THREE.Mesh;
  hindwingR!: THREE.Mesh;

  // Particle Sparkle Dust
  private sparklePoints!: THREE.Points;
  private sparkleGeo!: THREE.BufferGeometry;
  private sparklePositions: Float32Array = new Float32Array(30 * 3);
  private sparkleAlphas: Float32Array = new Float32Array(30);

  palette: ButterflyPalette;
  private time = 0;
  private flapPhase = 0;
  private flapFreq = 12.0; // Base fluttering Hz
  private yawCurrent = 0;
  private yawTarget = 0;
  private rollCurrent = 0;
  private pitchCurrent = 0;

  constructor(options: { palette?: string; scale?: number } = {}) {
    this.palette = BUTTERFLY_PALETTES[options.palette ?? 'flutter'] ?? BUTTERFLY_PALETTES.flutter;
    this.group.add(this.root);

    this.buildBody();
    this.buildWings();
    this.buildSparkles();

    if (options.scale) {
      this.group.scale.setScalar(options.scale);
    }
  }

  // ------------------------------------------------------------- Construction
  private buildBody() {
    const p = this.palette;

    // 1. Thorax (Fuzzy egg-shaped center)
    const thoraxGeo = new THREE.SphereGeometry(0.12, 16, 12);
    thoraxGeo.scale(0.85, 1.25, 0.95);
    const thoraxMat = new THREE.MeshStandardMaterial({
      color: p.thorax,
      roughness: 0.85,
      metalness: 0.1,
    });
    this.thorax = new THREE.Mesh(thoraxGeo, thoraxMat);
    this.body.add(this.thorax);

    // 2. Abdomen (Slender segmented tail that flexes)
    const abdomenMat = new THREE.MeshStandardMaterial({
      color: p.abdomen,
      roughness: 0.65,
      metalness: 0.25,
    });
    const segCount = 6;
    let prevSeg: THREE.Object3D = this.abdomen;
    for (let i = 0; i < segCount; i++) {
      const u = i / (segCount - 1);
      const r = lerp(0.09, 0.035, u);
      const len = 0.075;
      const segGeo = new THREE.CylinderGeometry(r * 0.9, r, len, 12);
      const ringMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? p.abdomen : p.body,
        roughness: 0.55,
        metalness: 0.3,
      });
      const segMesh = new THREE.Mesh(segGeo, ringMat);
      segMesh.position.y = -len * 0.5;

      const segGroup = new THREE.Group();
      segGroup.position.y = i === 0 ? -0.12 : -len;
      segGroup.add(segMesh);
      prevSeg.add(segGroup);
      prevSeg = segGroup;
    }
    this.body.add(this.abdomen);

    // 3. Head & Compound Eyes
    const headGeo = new THREE.SphereGeometry(0.08, 14, 12);
    const headMat = new THREE.MeshStandardMaterial({
      color: p.thorax,
      roughness: 0.7,
      metalness: 0.2,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.set(0, 0.14, 0.02);
    this.head.add(headMesh);

    // Glossy compound eyes
    const eyeGeo = new THREE.SphereGeometry(0.042, 12, 10);
    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: p.eyes,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.055, 0.16, 0.045);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.055, 0.16, 0.045);
    this.head.add(eyeL, eyeR);

    // 4. Graceful Curving Antennae with Golden Club Tips
    const makeAntenna = (isLeft: boolean) => {
      const antGroup = new THREE.Group();
      const curvePts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(isLeft ? -0.04 : 0.04, 0.10, 0.04),
        new THREE.Vector3(isLeft ? -0.10 : 0.10, 0.22, 0.08),
        new THREE.Vector3(isLeft ? -0.16 : 0.16, 0.28, 0.06),
      ];
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.009, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: p.border,
        roughness: 0.4,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      antGroup.add(tube);

      // Golden teardrop club tip
      const clubGeo = new THREE.SphereGeometry(0.022, 10, 8);
      clubGeo.scale(1.0, 1.8, 1.0);
      const clubMat = new THREE.MeshStandardMaterial({
        color: p.antennaGold,
        emissive: p.antennaGold,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.8,
      });
      const club = new THREE.Mesh(clubGeo, clubMat);
      club.position.copy(curvePts[3]);
      club.rotation.z = isLeft ? -0.4 : 0.4;
      antGroup.add(club);

      antGroup.position.set(isLeft ? -0.03 : 0.03, 0.18, 0.05);
      return antGroup;
    };

    this.antennae.left = makeAntenna(true);
    this.antennae.right = makeAntenna(false);
    this.head.add(this.antennae.left, this.antennae.right);

    // 5. Delicate insect legs tucked under thorax
    const legsGroup = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: p.border, roughness: 0.6 });
    for (let k = 0; k < 3; k++) {
      const yOff = 0.04 - k * 0.05;
      for (const side of [-1, 1]) {
        const legGeo = new THREE.CylinderGeometry(0.005, 0.004, 0.10, 6);
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(side * 0.06, yOff, -0.04);
        leg.rotation.z = side * 0.55;
        leg.rotation.x = -0.35;
        legsGroup.add(leg);
      }
    }
    this.body.add(legsGroup);

    this.body.add(this.head);
    this.root.add(this.body);
  }

  private buildWings() {
    const p = this.palette;

    // Morpho Stained-Glass Physical Material
    const wingMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: true,
    });

    // Left Wing Group (anchored on left shoulder)
    this.wingL.position.set(-0.065, 0.06, 0.02);
    this.forewingL = new THREE.Mesh(buildWingGeometry('fore', 'left', p), wingMat);
    this.hindwingL = new THREE.Mesh(buildWingGeometry('hind', 'left', p), wingMat);
    this.hindwingL.position.set(0, -0.04, -0.015);
    this.wingL.add(this.forewingL, this.hindwingL);

    // Right Wing Group (anchored on right shoulder)
    this.wingR.position.set(0.065, 0.06, 0.02);
    this.forewingR = new THREE.Mesh(buildWingGeometry('fore', 'right', p), wingMat);
    this.hindwingR = new THREE.Mesh(buildWingGeometry('hind', 'right', p), wingMat);
    this.hindwingR.position.set(0, -0.04, -0.015);
    this.wingR.add(this.forewingR, this.hindwingR);

    this.body.add(this.wingL, this.wingR);
  }

  private buildSparkles() {
    // Shimmering fairy dust particle system
    const count = 30;
    this.sparkleGeo = new THREE.BufferGeometry();
    for (let i = 0; i < count; i++) {
      this.sparklePositions[i * 3 + 0] = (Math.random() - 0.5) * 0.4;
      this.sparklePositions[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
      this.sparklePositions[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
      this.sparkleAlphas[i] = Math.random();
    }
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(this.sparklePositions, 3));

    const sparkleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.055,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparklePoints = new THREE.Points(this.sparkleGeo, sparkleMat);
    this.root.add(this.sparklePoints);
  }

  // ------------------------------------------------------------- Animation & Game Sync
  /**
   * Drives Flutter directly from game loop with authentic butterfly kinematics:
   * Pure side-profile orientation (facing left or right), gentle slow fluttering in flight,
   * folded-wing sun-basking & nectar-sipping when perched on meadow flowers.
   */
  syncFromGame(
    state: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facingLeft: boolean;
      isCollecting?: boolean;
      isPerched?: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 1 / 20);
    this.time += dt;

    const vx = state.vx ?? 0;
    const vy = state.vy ?? 0;
    const speed = Math.hypot(vx, vy);
    const isPerched = !!state.isPerched;

    if (isPerched) {
      // ---------------------------------------------------------
      // Perched on a meadow flower: sipping nectar & flutter-basking
      // ---------------------------------------------------------
      this.flapFreq = lerp(this.flapFreq, 0.8, dt * 4);

      // Resting wing dihedral: folded nearly upright together above back
      const baseFold = 1.32;
      const breathe = Math.sin(this.time * 2.4) * 0.05;
      // Periodic slow basking wing opening every ~3 seconds
      const baskCycle = Math.sin(this.time * 1.5) - 0.45;
      const bask = Math.max(0, baskCycle) * 0.42;
      const wingAngle = THREE.MathUtils.clamp(baseFold - bask + breathe, 0.28, 1.42);

      this.wingL.rotation.y = wingAngle;
      this.wingR.rotation.y = -wingAngle;
      this.wingL.rotation.x = 0;
      this.wingR.rotation.x = 0;
      this.hindwingL.rotation.y = 0;
      this.hindwingR.rotation.y = 0;

      // Nectar sipping head & proboscis bob into flower cup
      this.head.position.y = 0.13 + Math.sin(this.time * 4.8) * 0.012;
      this.head.rotation.x = 0.22 + Math.sin(this.time * 3.6) * 0.06;
      this.thorax.position.y = 0;
      this.abdomen.rotation.x = 0.06 + Math.sin(this.time * 2.2) * 0.03;

      // Antennae twitching with interest
      this.antennae.left.rotation.z = Math.sin(this.time * 5.2) * 0.07;
      this.antennae.right.rotation.z = -Math.sin(this.time * 5.2) * 0.07;

      // Perched side profile orientation: tilted slightly down into flower
      const targetPitch = -0.16;
      this.pitchCurrent = lerp(this.pitchCurrent, targetPitch, dt * 6.0);
    } else {
      // ---------------------------------------------------------
      // In flight: calm, graceful butterfly flutter cadence
      // ~2.8 Hz cruising, scaling to ~4.4 Hz when actively darting for coins
      // ---------------------------------------------------------
      const targetFreq = state.isCollecting || speed > 130 ? 4.4 : 2.8;
      this.flapFreq = lerp(this.flapFreq, targetFreq, dt * 5);
      this.flapPhase += dt * this.flapFreq * (Math.PI * 2);

      // Wings flap with a gentle glide curve, lingering slightly at the top of the stroke
      const sinP = Math.sin(this.flapPhase);
      const cosP = Math.cos(this.flapPhase);
      const strokeShape = Math.sign(sinP) * Math.pow(Math.abs(sinP), 0.82);

      // Dihedral baseline: wings rest in an upward V (~20 deg)
      const baseDihedral = 0.35;
      const flapAmp = 1.05;
      const stroke = strokeShape * flapAmp;

      // Left and Right wing stroke
      this.wingL.rotation.y = baseDihedral + stroke;
      this.wingR.rotation.y = -baseDihedral - stroke;

      // Wing chord twist: downstroke leads with leading edge
      const wingPitch = cosP * 0.14;
      this.wingL.rotation.x = wingPitch;
      this.wingR.rotation.x = wingPitch;

      // Organic hindwing flex
      const hindPhaseLag = Math.sin(this.flapPhase - 0.32) * 0.15;
      this.hindwingL.rotation.y = hindPhaseLag;
      this.hindwingR.rotation.y = -hindPhaseLag;

      // Body bobbing: floaty lift on downstroke
      const downstrokeLift = Math.max(0, -sinP) * 0.035;
      this.thorax.position.y = downstrokeLift;
      this.abdomen.rotation.x = 0.12 + Math.sin(this.flapPhase) * 0.08;
      this.head.position.y = 0.14;
      this.head.rotation.x = 0;

      // Antennae gentle spring
      const antWave = Math.sin(this.time * 3.8) * 0.05;
      this.antennae.left.rotation.z = -antWave;
      this.antennae.right.rotation.z = antWave;

      // Dynamic flight pitch: tilt head up when climbing, down when diving
      const targetPitch = THREE.MathUtils.clamp(-vy / 180, -0.62, 0.62);
      this.pitchCurrent = lerp(this.pitchCurrent, targetPitch, dt * 6.5);
    }

    // -------------------------------------------------------------
    // Pure Side-Profile 3D Heading Orientation:
    // Flutter is ALWAYS seen from the side (never top-down dorsal view).
    // Head leads forward horizontally (or pitched in climb/dive), dorsal back points UP,
    // with a subtle 20-degree tilt toward the camera so both wings are visibly layered.
    // -------------------------------------------------------------
    const dirX = state.facingLeft ? -1 : 1;
    const pitch = this.pitchCurrent;

    // Forward vector (direction of head):
    const forward = new THREE.Vector3(
      dirX * Math.cos(pitch),
      Math.sin(pitch),
      0
    ).normalize();

    // Raw upright back vector (perpendicular to forward in 2D plane):
    const rawUp = new THREE.Vector3(
      -dirX * Math.sin(pitch),
      Math.cos(pitch),
      0
    ).normalize();

    // Tilt dorsal back ~20 degrees toward camera (+Z) for clear double-wing silhouette
    const tiltAngle = 0.35; // radians (~20 deg)
    const up = new THREE.Vector3()
      .copy(rawUp)
      .multiplyScalar(Math.cos(tiltAngle))
      .add(new THREE.Vector3(0, 0, Math.sin(tiltAngle)))
      .normalize();

    // Construct right-handed basis:
    const targetRight = new THREE.Vector3().crossVectors(forward, up).normalize();
    const targetActualUp = new THREE.Vector3().crossVectors(targetRight, forward).normalize();

    const m = new THREE.Matrix4().makeBasis(targetRight, forward, targetActualUp);
    const targetQuat = new THREE.Quaternion().setFromRotationMatrix(m);

    this.root.quaternion.slerp(targetQuat, Math.min(1, dt * 8.0));

    // -------------------------------------------------------------
    // Shimmering Fairy Dust Trail & Flower Nectar Sparkles
    // -------------------------------------------------------------
    const pos = this.sparklePositions;
    for (let i = 0; i < 30; i++) {
      if (isPerched) {
        // When perched on flower: gentle pollen aura floating upward
        pos[i * 3 + 1] += dt * 0.12;
        pos[i * 3 + 0] += (Math.random() - 0.5) * dt * 0.06;
        if (pos[i * 3 + 1] > 0.35) {
          pos[i * 3 + 0] = (Math.random() - 0.5) * 0.22;
          pos[i * 3 + 1] = -0.12;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 0.18;
        }
      } else {
        // In flight: drift gently downward behind Flutter
        pos[i * 3 + 1] -= dt * 0.15;
        pos[i * 3 + 0] += (Math.random() - 0.5) * dt * 0.08;
        if (pos[i * 3 + 1] < -0.35) {
          pos[i * 3 + 0] = (Math.random() - 0.5) * 0.25;
          pos[i * 3 + 1] = 0.05 + Math.random() * 0.15;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
        }
      }
    }
    this.sparkleGeo.attributes.position.needsUpdate = true;
  }
}
