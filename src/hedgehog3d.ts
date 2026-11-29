import * as THREE from 'three';

export type HedgehogAction = 'scuttle' | 'sniff' | 'boop' | 'ball';

export interface HedgehogPalette {
  body: number;        // Soft fawn / warm peach belly & muzzle
  bellyUnder: number;   // Pale cream chest
  quillBase: number;   // Dark espresso brown
  quillMid: number;    // Warm chestnut
  quillTip: number;    // Cream / parchment tip
  nose: number;        // Glossy onyx black
  eyes: number;        // Shiny dark button eyes
  earsInner: number;   // Rosy blush pink
  paws: number;        // Soft tan / beige paws
}

export const HEDGEHOG_PALETTES: Record<string, HedgehogPalette> = {
  spike: {
    body: 0xf3d5ad,       // Warm peach / fawn
    bellyUnder: 0xfff8eb, // Soft cream
    quillBase: 0x3e2723,  // Espresso
    quillMid: 0x6d4c41,   // Chestnut
    quillTip: 0xfef3c7,   // Cream quill tips
    nose: 0x18181b,       // Glossy black
    eyes: 0x090a0f,       // Onyx
    earsInner: 0xfda4af,  // Rosy pink
    paws: 0xd7b38c,       // Light tan
  },
  albino: {
    body: 0xffedd5,
    bellyUnder: 0xffffff,
    quillBase: 0xfde047,
    quillMid: 0xfef08a,
    quillTip: 0xffffff,
    nose: 0xfb7185,       // Pink nose
    eyes: 0xdc2626,       // Ruby eyes
    earsInner: 0xfecdd3,
    paws: 0xfbbf24,
  },
  shadow: {
    body: 0x334155,
    bellyUnder: 0x64748b,
    quillBase: 0x090a0f,
    quillMid: 0x1e293b,
    quillTip: 0x93c5fd,   // Mystic cyan tips
    nose: 0x020617,
    eyes: 0x38bdf8,
    earsInner: 0x64748b,
    paws: 0x1e293b,
  },
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Body torso cross-section slices from neck collar (+X) to rump (-X).
 */
const BODY_SLICES = [
  { x: 0.22, ry: 0.15, rz: 0.17, yOff: 0.22 }, // Neck collar where head emerges
  { x: 0.10, ry: 0.22, rz: 0.28, yOff: 0.23 }, // Shoulders & chest
  { x: -0.12, ry: 0.25, rz: 0.34, yOff: 0.24 }, // Plump roly-poly abdomen
  { x: -0.34, ry: 0.21, rz: 0.28, yOff: 0.22 }, // Hips & haunches
  { x: -0.52, ry: 0.13, rz: 0.16, yOff: 0.18 }, // Rump & tail base
];

/**
 * Samples the exact dorsal skin surface of the hedgehog body.
 * Guarantees every quill is rooted directly on his skin with zero air gap!
 */
function getBodyDorsal(u: number, theta: number) {
  // u in [0, 1] along back: x from 0.18 down to -0.50
  const x = lerp(0.18, -0.50, u);
  let s = 0;
  for (let i = 0; i < BODY_SLICES.length - 1; i++) {
    if (x <= BODY_SLICES[i].x && x >= BODY_SLICES[i + 1].x) {
      s = i;
      break;
    }
  }
  const sl0 = BODY_SLICES[s];
  const sl1 = BODY_SLICES[s + 1];
  const t = (sl0.x - x) / (sl0.x - sl1.x);

  const ry = lerp(sl0.ry, sl1.ry, t);
  const rz = lerp(sl0.rz, sl1.rz, t);
  const yOff = lerp(sl0.yOff, sl1.yOff, t);

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  return {
    bx: x,
    by: yOff + cosT * ry,
    bz: sinT * rz,
    normalOut: new THREE.Vector3(0, cosT, sinT).normalize(),
    cosT,
    sinT,
  };
}

interface QuillEntry {
  baseStart: number;
  bx: number;
  by: number;
  bz: number;
  dirFlat: THREE.Vector3;
  dirFlare: THREE.Vector3;
  lenFlat: number;
  lenFlare: number;
}

/**
 * Builds the dense layered hedgehog quill mantle.
 * - Flat state: quills lie smooth and soft along his back like a sleek coat.
 * - Flared state: quills erect radially into a spiky defensive ball when threatened.
 */
function buildQuillMantleGeometry(p: HedgehogPalette): { geo: THREE.BufferGeometry; quillData: QuillEntry[] } {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const quillData: QuillEntry[] = [];

  const cBase = new THREE.Color(p.quillBase);
  const cTip = new THREE.Color(p.quillTip);

  const rings = 12;
  let quillCount = 0;

  for (let r = 1; r <= rings; r++) {
    const v = r / (rings + 1);
    const quillsInRing = Math.round(lerp(8, 22, Math.sin(v * Math.PI * 0.85)));

    for (let q = 0; q < quillsInRing; q++) {
      const u = (q + (r % 2) * 0.5) / quillsInRing;
      const theta = lerp(-Math.PI * 0.44, Math.PI * 0.44, u);
      const surface = getBodyDorsal(v, theta);

      const baseStart = quillCount * 5;
      const normalOut = surface.normalOut;

      // Flat direction: sleek, smooth, soft coat lying back along spine (-X)
      const dirFlat = new THREE.Vector3(-0.90, normalOut.y * 0.20, normalOut.z * 0.45).normalize();
      // Flare direction: erect radial spikes during threat / defensive ball
      const dirFlare = new THREE.Vector3(-0.25, normalOut.y * 0.88, normalOut.z * 0.92).normalize();

      const lenFlat = lerp(0.09, 0.14, surface.cosT * Math.sin(v * Math.PI));
      const lenFlare = lerp(0.14, 0.22, surface.cosT * Math.sin(v * Math.PI));

      // Construct base quad (CCW winding for outward normals)
      const qRadius = 0.012;
      const perp1 = new THREE.Vector3().crossVectors(dirFlare, new THREE.Vector3(0, 1, 0)).normalize();
      if (perp1.lengthSq() < 0.001) perp1.set(0, 0, 1);
      const perp2 = new THREE.Vector3().crossVectors(dirFlare, perp1).normalize();

      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const offX = surface.bx + (perp1.x * Math.cos(ang) + perp2.x * Math.sin(ang)) * qRadius;
        const offY = surface.by + (perp1.y * Math.cos(ang) + perp2.y * Math.sin(ang)) * qRadius;
        const offZ = surface.bz + (perp1.z * Math.cos(ang) + perp2.z * Math.sin(ang)) * qRadius;

        positions.push(offX, offY, offZ);
        normals.push(normalOut.x, normalOut.y, normalOut.z);
        colors.push(cBase.r, cBase.g, cBase.b);
      }

      // Initial tip (quillErection = 0 -> soft flat coat hugging back)
      const tipX = surface.bx + dirFlat.x * lenFlat;
      const tipY = surface.by + dirFlat.y * lenFlat;
      const tipZ = surface.bz + dirFlat.z * lenFlat;

      positions.push(tipX, tipY, tipZ);
      normals.push(dirFlat.x, dirFlat.y, dirFlat.z);
      colors.push(cTip.r, cTip.g, cTip.b);

      const tipIdx = baseStart + 4;
      for (let k = 0; k < 4; k++) {
        const kNext = (k + 1) % 4;
        indices.push(baseStart + k, baseStart + kNext, tipIdx);
      }

      quillData.push({
        baseStart,
        bx: surface.bx,
        by: surface.by,
        bz: surface.bz,
        dirFlat,
        dirFlare,
        lenFlat,
        lenFlare,
      });

      quillCount++;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return { geo, quillData };
}

/**
 * Builds the smooth, plump underbelly and flanks of the hedgehog.
 */
function buildBodyUnderbellyGeometry(p: HedgehogPalette) {
  const slices = BODY_SLICES;
  const radialSegs = 18;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBelly = new THREE.Color(p.body);
  const cUnder = new THREE.Color(p.bellyUnder);
  const cBase = new THREE.Color(p.quillBase);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = sl.x;
      const py = sl.yOff + cosT * sl.ry;
      const pz = sinT * sl.rz;
      positions.push(px, py, pz);

      let col = cBelly.clone();
      if (cosT < -0.3) {
        col.lerp(cUnder, 0.85); // Cream tummy
      } else if (cosT > 0.4) {
        col.lerp(cBase, 0.7); // Dark skin under quills
      }
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let s = 0; s < slices.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * (radialSegs + 1) + r;
      const b = (s + 1) * (radialSegs + 1) + r;
      const c = (s + 1) * (radialSegs + 1) + (r + 1);
      const d = s * (radialSegs + 1) + (r + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap front chest (outward normal +X)
  const frontIdx = positions.length / 3;
  positions.push(0.24, 0.22, 0.0);
  colors.push(cUnder.r, cUnder.g, cUnder.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(frontIdx, r, r + 1);
  }

  // Cap rear rump (outward normal -X)
  const backIdx = positions.length / 3;
  positions.push(-0.54, 0.18, 0.0);
  colors.push(cBelly.r, cBelly.g, cBelly.b);
  const backOffset = (slices.length - 1) * (radialSegs + 1);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backIdx, backOffset + r + 1, backOffset + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the soft, tapered hedgehog head and pointed snout.
 * Sits clearly ahead of the chest and quills so the ears and cheeks never clip!
 */
function buildHeadGeometry(p: HedgehogPalette) {
  const slices = [
    { x: 0.30, ry: 0.035, rz: 0.040, yOff: 0.00 }, // Snout tip
    { x: 0.22, ry: 0.065, rz: 0.080, yOff: 0.01 }, // Muzzle & whiskers
    { x: 0.12, ry: 0.105, rz: 0.135, yOff: 0.025 }, // Cheeks & button eyes
    { x: 0.02, ry: 0.135, rz: 0.165, yOff: 0.035 }, // Forehead & ears
    { x: -0.06, ry: 0.150, rz: 0.170, yOff: 0.035 }, // Neck junction matching chest collar
  ];

  const radialSegs = 18;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBelly = new THREE.Color(p.body);
  const cUnder = new THREE.Color(p.bellyUnder);
  const cQuills = new THREE.Color(p.quillBase);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = sl.x;
      const py = sl.yOff + cosT * sl.ry;
      const pz = sinT * sl.rz;
      positions.push(px, py, pz);

      let col = cBelly.clone();
      if (cosT < -0.2) {
        col.lerp(cUnder, 0.9); // Cream chin
      } else if (cosT > 0.4 && sl.x < 0.05) {
        col.lerp(cQuills, 0.7); // Dark fur bordering mantle
      }
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let s = 0; s < slices.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * (radialSegs + 1) + r;
      const b = (s + 1) * (radialSegs + 1) + r;
      const c = (s + 1) * (radialSegs + 1) + (r + 1);
      const d = s * (radialSegs + 1) + (r + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap snout tip (outward normal +X)
  const snoutApex = positions.length / 3;
  positions.push(0.32, 0.005, 0.0);
  colors.push(cUnder.r, cUnder.g, cUnder.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(snoutApex, r, r + 1);
  }

  // Cap back of head
  const backApex = positions.length / 3;
  positions.push(-0.08, 0.035, 0.0);
  colors.push(cQuills.r, cQuills.g, cQuills.b);
  const backOffset = (slices.length - 1) * (radialSegs + 1);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backApex, backOffset + r + 1, backOffset + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Spike the Hedgehog:
 * Ground Coin Collector pet featuring:
 * - Plump, rounded roly-poly body with cream-tipped quills rooted snugly on back
 * - Soft, sleek quill coat when calm, erecting into a spiky defensive ball when threatened
 * - Clear head & neck emergence so ears and cheeks never clip inside the body
 * - Authentic shoulder & hip leg pivots for natural quadruped pattering walk
 * - Coin scoop / boop animation
 * - Sniffing idle animation
 * - Defensive ball / curl animation
 */
export class Hedgehog3D {
  group = new THREE.Group();
  root = new THREE.Group();

  // Anatomy Groups
  body = new THREE.Group();
  head = new THREE.Group();
  snout = new THREE.Group();
  nose = new THREE.Mesh();
  tail = new THREE.Mesh();

  // Dynamic Quill Mantle
  private quillMesh!: THREE.Mesh;
  private quillGeo!: THREE.BufferGeometry;
  private quillData: QuillEntry[] = [];
  private quillErection = 0; // 0 = soft/sleek, 1 = flared spiky ball
  private lastQuillErection = -1;
  private isThreatened = false;

  // 4 Paws (hanging from shoulders & hips)
  paws: {
    fl: THREE.Group;
    fr: THREE.Group;
    bl: THREE.Group;
    br: THREE.Group;
  };

  props = new THREE.Group();
  palette: HedgehogPalette;

  private time = 0;
  private walkPhase = 0;
  private speed = 0;
  private targetSpeed = 0;
  private yawTarget = 0;
  private yawCurrent = 0;
  private action?: { name: HedgehogAction; t: number; duration: number };

  // Idle state
  private sniffTimer = 0;
  private isSniffing = false;
  private ballBlend = 0; // 0 = uncurled, 1 = curled into ball

  constructor(options: { palette?: string; scale?: number; props?: boolean } = {}) {
    this.palette = HEDGEHOG_PALETTES[options.palette ?? 'spike'] ?? HEDGEHOG_PALETTES.spike;
    this.group.add(this.root);
    this.group.add(this.props);

    this.paws = {
      fl: new THREE.Group(),
      fr: new THREE.Group(),
      bl: new THREE.Group(),
      br: new THREE.Group(),
    };

    this.buildBody();
    this.buildHead();
    this.buildPaws();

    if (options.props !== false) {
      this.buildFloorGround();
    }
    if (options.scale) {
      this.group.scale.setScalar(options.scale);
    }
  }

  // ------------------------------------------------------------- Construction
  private buildBody() {
    const p = this.palette;

    // 1. Plump Underbelly Mesh
    const underMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.02,
    });
    const underGeo = buildBodyUnderbellyGeometry(p);
    const underMesh = new THREE.Mesh(underGeo, underMat);
    underMesh.castShadow = true;
    underMesh.receiveShadow = true;
    this.body.add(underMesh);

    // 2. Dense Layered Quill Mantle (rooted directly on body skin)
    const quillMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.08,
    });
    const mantle = buildQuillMantleGeometry(p);
    this.quillGeo = mantle.geo;
    this.quillData = mantle.quillData;
    this.quillMesh = new THREE.Mesh(this.quillGeo, quillMat);
    this.quillMesh.castShadow = true;
    this.body.add(this.quillMesh);

    // 3. Stubby Hedgehog Tail
    const tailMat = new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.85 });
    const tailGeo = new THREE.ConeGeometry(0.024, 0.08, 6);
    tailGeo.rotateX(-Math.PI / 2);
    this.tail = new THREE.Mesh(tailGeo, tailMat);
    this.tail.position.set(-0.52, 0.16, 0);
    this.body.add(this.tail);

    this.root.add(this.body);
  }

  private buildHead() {
    const p = this.palette;

    const headMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.02,
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: p.nose,
      roughness: 0.12,
      metalness: 0.35,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: p.eyes,
      roughness: 0.08,
      metalness: 0.45,
    });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const earOuterMat = new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.85 });
    const earInnerMat = new THREE.MeshStandardMaterial({ color: p.earsInner, roughness: 0.90 });
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.65 });

    // Pivot at neck collar where head emerges from chest
    this.head.position.set(0.24, 0.22, 0);
    this.body.add(this.head);

    // Sculpted Head & Snout
    const headGeo = buildHeadGeometry(p);
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // Glossy Button Nose (at snout tip)
    this.snout.position.set(0.32, 0.005, 0);
    this.head.add(this.snout);

    const noseGeo = new THREE.SphereGeometry(0.034, 10, 8);
    noseGeo.scale(1.2, 0.9, 1.1);
    this.nose = new THREE.Mesh(noseGeo, noseMat);
    this.nose.castShadow = true;
    this.snout.add(this.nose);

    // Nostril indentations
    for (const side of [-1, 1]) {
      const nares = new THREE.Mesh(
        new THREE.SphereGeometry(0.007, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x090a0f })
      );
      nares.position.set(0.025, -0.005, side * 0.012);
      this.snout.add(nares);
    }

    // Big Cute Obsidian Button Eyes with Reflection Catchlights
    const eyeRadius = 0.038;
    for (const side of [-1, 1]) {
      const eyeMount = new THREE.Group();
      eyeMount.position.set(0.12, 0.055, side * 0.125);
      eyeMount.rotation.y = side * 0.55;
      eyeMount.rotation.x = -side * 0.12;

      // Eye Globe
      const eyeGlobe = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 14, 12), eyeMat);
      eyeMount.add(eyeGlobe);

      // Studio Highlight Catchlight (symmetrically on outer surface for both eyes)
      const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), catchMat);
      catchLight.position.set(eyeRadius * 0.65, eyeRadius * 0.45, side * eyeRadius * 0.65);
      eyeMount.add(catchLight);

      // Subtle lower secondary twinkle
      const twinkle = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), catchMat);
      twinkle.position.set(eyeRadius * 0.35, -eyeRadius * 0.45, side * eyeRadius * 0.75);
      eyeMount.add(twinkle);

      // Rosy Cheek Blush
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), cheekMat);
      blush.position.set(0.11, -0.020, side * 0.130);
      blush.scale.set(1.2, 0.7, 0.4);
      this.head.add(blush);

      this.head.add(eyeMount);
    }

    // Adorable Rounded Ears (positioned forward on crown, completely clear of quills!)
    const earRadius = 0.048;
    for (const side of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(0.04, 0.14, side * 0.135);
      earGroup.rotation.y = side * 0.35;
      earGroup.rotation.z = -0.15;
      earGroup.rotation.x = side * 0.25;

      // Outer ear shell
      const earOuterGeo = new THREE.SphereGeometry(earRadius, 10, 8, 0, Math.PI);
      earOuterGeo.rotateY(Math.PI / 2);
      earOuterGeo.scale(0.35, 1.1, 1.0);
      const earOuter = new THREE.Mesh(earOuterGeo, earOuterMat);
      earGroup.add(earOuter);

      // Inner pink shell
      const earInnerGeo = new THREE.SphereGeometry(earRadius * 0.75, 8, 6, 0, Math.PI);
      earInnerGeo.rotateY(Math.PI / 2);
      earInnerGeo.scale(0.35, 1.1, 1.0);
      const earInner = new THREE.Mesh(earInnerGeo, earInnerMat);
      earInner.position.set(0.004, 0, 0);
      earGroup.add(earInner);

      this.head.add(earGroup);
    }
  }

  private buildPaws() {
    const p = this.palette;
    const pawMat = new THREE.MeshStandardMaterial({ color: p.paws, roughness: 0.88 });

    // Creates an articulated leg hanging from the shoulder / hip socket
    const createPaw = (x: number, y: number, z: number, isFront: boolean) => {
      const pawGroup = new THREE.Group();
      pawGroup.position.set(x, y, z);

      // Upper limb (thigh/shoulder stub) hanging down from pivot
      const upperLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.024, 0.07, 8),
        pawMat
      );
      upperLeg.position.set(0, -0.035, 0);
      pawGroup.add(upperLeg);

      // Lower leg stub
      const lowerLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.022, 0.06, 8),
        pawMat
      );
      lowerLeg.position.set(isFront ? 0.01 : -0.01, -0.085, 0);
      pawGroup.add(lowerLeg);

      // Foot pad resting near the floor
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), pawMat);
      foot.position.set(isFront ? 0.025 : -0.015, -0.125, 0);
      foot.scale.set(1.3, 0.65, 1.0);
      pawGroup.add(foot);

      // 3 padded toes
      for (let i = -1; i <= 1; i++) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.010, 6, 6), pawMat);
        toe.position.set(isFront ? 0.052 : 0.012, -0.128, i * 0.013);
        toe.scale.set(1.2, 0.8, 0.8);
        pawGroup.add(toe);
      }

      this.body.add(pawGroup);
      return pawGroup;
    };

    // Shoulder & hip sockets at torso level (y = 0.14)
    this.paws.fl = createPaw(0.14, 0.14, 0.16, true);
    this.paws.fr = createPaw(0.14, 0.14, -0.16, true);
    this.paws.bl = createPaw(-0.28, 0.14, 0.17, false);
    this.paws.br = createPaw(-0.28, 0.14, -0.17, false);
  }

  private buildFloorGround() {
    // Forest soil ground disk
    const groundGeo = new THREE.CylinderGeometry(2.4, 2.5, 0.15, 32);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x271911,
      roughness: 0.98,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(0, -0.075, 0);
    ground.receiveShadow = true;
    this.props.add(ground);

    // Golden Ground Coins that Spike scoops
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.85,
      roughness: 0.22,
    });
    for (const [cx, cz] of [[0.95, 0.35], [1.3, -0.4], [0.65, -0.7]]) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), coinMat);
      coin.position.set(cx, 0.01, cz);
      coin.rotation.y = Math.random() * Math.PI;
      coin.castShadow = true;
      this.props.add(coin);
    }
  }

  // ------------------------------------------------------------- Kinematics
  trigger(action: HedgehogAction) {
    let duration = 1.0;
    if (action === 'scuttle') {
      this.setSpeed(1.0);
      return;
    }
    if (action === 'sniff') duration = 1.5;
    if (action === 'boop') duration = 0.9;
    if (action === 'ball') duration = 2.2;
    this.action = { name: action, t: 0, duration };
  }

  setSpeed(speed: number) {
    this.targetSpeed = clamp01(speed);
  }

  setYaw(yaw: number) {
    this.yawTarget = yaw;
  }

  setThreatened(threat: boolean) {
    this.isThreatened = threat;
  }

  getThreatened(): boolean {
    return this.isThreatened;
  }

  update(dtRaw: number) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    this.yawCurrent = lerp(this.yawCurrent, this.yawTarget, dt * 10);
    this.root.rotation.y = this.yawCurrent;
    this.speed = lerp(this.speed, this.targetSpeed, dt * 8);

    let isBooping = false;
    let isBalling = false;
    let isSniffing = false;

    if (this.action) {
      this.action.t += dt;
      if (this.action.name === 'boop') isBooping = true;
      else if (this.action.name === 'ball') isBalling = true;
      else if (this.action.name === 'sniff') isSniffing = true;

      if (this.action.t >= this.action.duration) {
        this.action = undefined;
      }
    }

    // Periodic idle sniffing when stopped
    if (this.speed < 0.05 && !this.action) {
      this.sniffTimer += dt;
      if (this.sniffTimer > 2.8) {
        this.isSniffing = Math.sin(this.time * 3.0) > 0.3;
      }
    } else {
      this.sniffTimer = 0;
      this.isSniffing = false;
    }

    // --------------------------------------------------------- Dynamic Quills
    // Smooth, soft coat when calm; erects into defensive spikes when balling or threatened
    const targetErection = isBalling ? 1.0 : this.isThreatened ? 0.85 : 0.0;
    this.quillErection = lerp(this.quillErection, targetErection, dt * 6.0);

    if (Math.abs(this.quillErection - this.lastQuillErection) > 0.003) {
      const e = this.quillErection;
      const pos = this.quillGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.quillData.length; i++) {
        const qd = this.quillData[i];
        const dirX = lerp(qd.dirFlat.x, qd.dirFlare.x, e);
        const dirY = lerp(qd.dirFlat.y, qd.dirFlare.y, e);
        const dirZ = lerp(qd.dirFlat.z, qd.dirFlare.z, e);
        const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
        const qLen = lerp(qd.lenFlat, qd.lenFlare, e);
        const tipX = qd.bx + (dirX / dLen) * qLen;
        const tipY = qd.by + (dirY / dLen) * qLen;
        const tipZ = qd.bz + (dirZ / dLen) * qLen;
        pos.setXYZ(qd.baseStart + 4, tipX, tipY, tipZ);
      }
      pos.needsUpdate = true;
      this.quillGeo.computeVertexNormals();
      this.lastQuillErection = this.quillErection;
    }

    // --------------------------------------------------------- Paws Walk Cycle
    // Authentic quadruped pendulum swing from the shoulder & hip sockets
    const isMoving = this.speed > 0.05;
    if (isMoving && !isBalling) {
      this.walkPhase += dt * (18.0 * this.speed); // Rapid cute scuttle patter
      const P = this.walkPhase;

      const maxSwing = 0.36 * this.speed;
      const maxLift = 0.032 * this.speed;

      // Leg stride kinematics:
      // Stance (60%): foot on ground, rotates from +maxSwing (forward) to -maxSwing (backward)
      // Swing (40%): paw lifts up, rotates from -maxSwing (backward) to +maxSwing (forward)
      const getLegStride = (phase: number) => {
        const pNorm = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const u = pNorm / (Math.PI * 2);
        if (u < 0.6) {
          const s = u / 0.6;
          const rotZ = maxSwing * (1 - 2 * s);
          return { rotZ, liftY: 0 };
        } else {
          const w = (u - 0.6) / 0.4;
          const rotZ = -maxSwing + 2 * maxSwing * w;
          const liftY = Math.sin(w * Math.PI) * maxLift;
          return { rotZ, liftY };
        }
      };

      // Pair 1: Front Left & Back Right
      const stride1 = getLegStride(P);
      this.paws.fl.rotation.z = stride1.rotZ;
      this.paws.fl.position.y = 0.14 + stride1.liftY;
      this.paws.br.rotation.z = stride1.rotZ;
      this.paws.br.position.y = 0.14 + stride1.liftY;

      // Pair 2: Front Right & Back Left (Antiphase)
      const stride2 = getLegStride(P + Math.PI);
      this.paws.fr.rotation.z = stride2.rotZ;
      this.paws.fr.position.y = 0.14 + stride2.liftY;
      this.paws.bl.rotation.z = stride2.rotZ;
      this.paws.bl.position.y = 0.14 + stride2.liftY;

      // Body waddle & pitter-patter bob
      this.body.position.y = Math.abs(Math.sin(P * 2.0)) * 0.008 * this.speed;
      this.body.rotation.z = Math.sin(P) * 0.022 * this.speed; // Subtle roll
      this.body.rotation.y = Math.cos(P) * 0.016 * this.speed; // Subtle yaw
      this.head.rotation.z = -Math.sin(P * 2.0) * 0.03 * this.speed; // Subtle snout bob
    } else if (!isBalling) {
      // Resting paws
      this.paws.fl.position.set(0.14, 0.14, 0.16);
      this.paws.fr.position.set(0.14, 0.14, -0.16);
      this.paws.bl.position.set(-0.28, 0.14, 0.17);
      this.paws.br.position.set(-0.28, 0.14, -0.17);
      this.paws.fl.rotation.set(0, 0, 0);
      this.paws.fr.rotation.set(0, 0, 0);
      this.paws.bl.rotation.set(0, 0, 0);
      this.paws.br.rotation.set(0, 0, 0);
      this.body.position.y = lerp(this.body.position.y, 0, dt * 8);
      this.body.rotation.set(0, 0, 0);
    }

    // --------------------------------------------------------- Head & Nose Kinematics
    // 1. Sniffing idle (snout twitches up & down, head bobs)
    if (isSniffing || this.isSniffing) {
      const twitch = Math.sin(this.time * 28.0) * 0.008;
      this.snout.position.y = 0.005 + Math.abs(twitch);
      this.head.rotation.x = Math.sin(this.time * 14.0) * 0.06;
      this.head.rotation.y = Math.sin(this.time * 6.0) * 0.08;
    } else {
      this.snout.position.y = lerp(this.snout.position.y, 0.005, dt * 10);
    }

    // 2. Coin Scoop / Snout Boop
    if (isBooping && this.action) {
      const u = this.action.t / this.action.duration;
      // Head stays firmly attached to the neck collar (0.24, 0.22, 0)
      this.head.position.set(0.24, 0.22, 0);

      let pitchZ = 0;
      if (u < 0.45) {
        // Dip snout down to the coin on the floor
        const s = u / 0.45;
        pitchZ = -0.38 * Math.sin(s * Math.PI * 0.5);
      } else {
        // Scoop upward and swallow
        const s = (u - 0.45) / 0.55;
        pitchZ = lerp(-0.38, 0.14 * (1 - s), s);
      }
      this.head.rotation.z = pitchZ;

      // Eager snout flare & nose twitch
      const flare = Math.sin(u * Math.PI);
      this.snout.position.y = 0.005 + flare * 0.012;
      this.snout.scale.set(1 + flare * 0.15, 1 + flare * 0.15, 1);

      // Subtle front chest dip
      this.body.position.y = -flare * 0.012;
      this.body.rotation.z = -flare * 0.04;
    } else if (!isBalling) {
      this.head.position.set(0.24, 0.22, 0);
      this.snout.scale.set(1, 1, 1);
    }

    // 3. Defensive Spiky Ball Curl
    const targetBall = isBalling ? 1.0 : 0.0;
    this.ballBlend = lerp(this.ballBlend, targetBall, dt * 7);

    if (this.ballBlend > 0.01) {
      const b = this.ballBlend;
      // Head tucks under chest
      this.head.position.x = lerp(0.24, 0.04, b);
      this.head.position.y = lerp(0.22, 0.06, b);
      this.head.rotation.z = lerp(0, -1.2, b);

      // Paws pull up into belly
      this.paws.fl.position.y = lerp(0.14, 0.20, b);
      this.paws.fr.position.y = lerp(0.14, 0.20, b);
      this.paws.bl.position.y = lerp(0.14, 0.20, b);
      this.paws.br.position.y = lerp(0.14, 0.20, b);

      // Body drops down and arches into compact ball
      this.body.position.y = lerp(this.body.position.y, -0.06, b);
      this.body.scale.set(lerp(1, 0.92, b), lerp(1, 1.08, b), lerp(1, 0.95, b));
    }
  }

  /**
   * Synchronizes 3D Hedgehog directly from live Aviary pet entity.
   */
  syncFromGame(state: { x: number; y: number; vx: number; isCollecting?: boolean; isThreatened?: boolean }, dt: number) {
    const spd = clamp01(Math.abs(state.vx) / 115);
    this.setSpeed(spd > 0.05 ? spd : (state.isCollecting ? 0.8 : 0));

    if (Math.abs(state.vx) > 5) {
      this.setYaw(state.vx > 0 ? 0 : Math.PI);
    }

    if (state.isThreatened) {
      this.setThreatened(true);
    } else {
      this.setThreatened(false);
    }

    if (state.isCollecting) {
      if (!this.action || this.action.name !== 'boop') {
        this.trigger('boop');
      }
    }

    this.update(dt);
  }
}
