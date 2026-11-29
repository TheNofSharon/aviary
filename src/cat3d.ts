import * as THREE from 'three';

export type CatAction = 'prowl' | 'crouch' | 'pounce' | 'hiss' | 'scratch' | 'turn';

export interface CatPalette {
  body: number;
  bodyDark: number;
  belly: number;
  innerEar: number;
  nose: number;
  eyes: number;
  eyeRight?: number;
  splitBody?: number;
  patchColor?: number;
  pupil: number;
  claws: number;
}

export const CAT_PALETTES: Record<string, CatPalette> = {
  chimera: {
    body: 0x1a1c24,       // Sleek Obsidian Left Half
    splitBody: 0xd97706,  // Rich Ginger-Tabby Right Half (Chimera split!)
    bodyDark: 0x0b0c12,   // Deep Midnight Shadow
    belly: 0xfaf5ee,      // Warm Cream Bib & Paws
    innerEar: 0xf472b6,   // Soft Rose Pink
    nose: 0xe11d48,       // Split-rose Nose
    eyes: 0x38bdf8,       // Sapphire Blue Left Eye (Heterochromia!)
    eyeRight: 0x10b981,   // Emerald Green Right Eye
    pupil: 0x050508,
    claws: 0xf8fafc,
  },
  calico: {
    body: 0xfaf5ee,       // Warm Cream Base
    patchColor: 0xd97706, // Ginger Patches
    bodyDark: 0x1e2430,   // Charcoal Tortie Patches
    belly: 0xffffff,
    innerEar: 0xfb7185,
    nose: 0xf472b6,
    eyes: 0xf59e0b,       // Golden Amber
    pupil: 0x050508,
    claws: 0xf8fafc,
  },
  alley: {
    body: 0x242d3d,       // Sleek Charcoal Slate
    bodyDark: 0x0f141f,   // Deep Midnight Shadow
    belly: 0x8b9bb4,      // Pale Muted Chest Bib
    innerEar: 0xe07a9b,   // Dusty Rose Pink
    nose: 0x1a202c,       // Slate Nose Pad
    eyes: 0xa3e635,       // Piercing Emerald Lime
    pupil: 0x050508,
    claws: 0xf1f5f9,
  },
  panther: {
    body: 0x141418,       // Velvety Obsidian
    bodyDark: 0x07070a,   // Pitch Shadow
    belly: 0x27272e,      // Charcoal Ash Bib
    innerEar: 0x474752,
    nose: 0x09090b,
    eyes: 0xf59e0b,       // Glowing Amber Topaz
    pupil: 0x050508,
    claws: 0xd4d4d8,
  },
  tabby: {
    body: 0xd97706,       // Warm Ginger
    bodyDark: 0x78350f,   // Russet Stripe
    belly: 0xfef3c7,      // Cream Underbelly
    innerEar: 0xfb7185,
    nose: 0xf43f5e,
    eyes: 0x10b981,       // Jade Green
    pupil: 0x050508,
    claws: 0xffedd5,
  },
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Constructs a single, seamless, sculpted feline torso mesh.
 * Smoothly transitions from neck through deep chest, slender waist, to muscular rump.
 * Eliminates disjointed spheres and separated seams.
 */
function buildSeamlessTorsoGeometry(p: CatPalette) {
  // Cross-sections along the spine from neck (+X) to rump (-X)
  // Each profile has: x, yCenter, radiusY (height/depth), radiusZ (width)
  const slices = [
    { x: 0.62, y: 0.88, ry: 0.24, rz: 0.22 }, // Neck base
    { x: 0.42, y: 0.84, ry: 0.34, rz: 0.30 }, // Deep shoulder & chest
    { x: 0.20, y: 0.84, ry: 0.33, rz: 0.29 }, // Mid ribcage
    { x: -0.05, y: 0.86, ry: 0.28, rz: 0.26 }, // Waist start
    { x: -0.25, y: 0.88, ry: 0.25, rz: 0.25 }, // Athletic flank tuck-up
    { x: -0.46, y: 0.90, ry: 0.33, rz: 0.31 }, // Muscular hips / pelvis
    { x: -0.64, y: 0.88, ry: 0.27, rz: 0.26 }, // Round feline rump
    { x: -0.72, y: 0.84, ry: 0.20, rz: 0.19 }, // Buttock curve
    { x: -0.76, y: 0.81, ry: 0.04, rz: 0.04 }, // Closed rear cap
  ];

  const radialSegs = 24;
  const numSlices = slices.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBody = new THREE.Color(p.body);
  const cBelly = new THREE.Color(p.belly);
  const cDark = new THREE.Color(p.bodyDark);
  const cSplit = p.splitBody !== undefined ? new THREE.Color(p.splitBody) : null;
  const cPatch = p.patchColor !== undefined ? new THREE.Color(p.patchColor) : null;

  for (let s = 0; s < numSlices; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta); // Y direction (-1 bottom, +1 top)
      const sinT = Math.sin(theta); // Z direction (-1 right, +1 left)

      // Slight feline back flattening on top and deep keel on bottom
      let ry = sl.ry;
      if (cosT < 0) {
        // Belly / chest keel
        ry *= 1.1;
      } else {
        // Spine ridge
        ry *= 0.95;
      }

      const px = sl.x;
      const py = sl.y + cosT * ry;
      const pz = sinT * sl.rz;

      positions.push(px, py, pz);

      // Vertex color: chimera split-coat, calico patches, or sleek shading
      const isBottom = cosT < -0.3 && sl.x > -0.15;
      let col = cBody.clone();
      if (cSplit) {
        // Chimera coat: sharp-ish split along spine/shoulder + organic blotch wave
        const splitLine = 0.04 * Math.sin(sl.x * 5.0);
        if (pz < splitLine) {
          col.copy(cSplit);
          // Subtle tabby striping on the ginger chimera side
          if (Math.sin(sl.x * 16) > 0.45 && cosT > -0.1) col.lerp(cDark, 0.38);
        } else if (Math.sin(sl.x * 9 + pz * 8) > 0.72) {
          col.lerp(cSplit, 0.75);
        }
      } else if (cPatch) {
        const patchNoise = Math.sin(sl.x * 5.5 + pz * 4.2) + Math.cos(sl.x * 3.1 - pz * 6.0);
        if (patchNoise > 0.65) col.copy(cPatch);
        else if (patchNoise < -0.55) col.copy(cDark);
      }

      if (isBottom) {
        col.lerp(cBelly, Math.min(1, (-cosT - 0.3) * 1.5));
      } else if (cosT > 0.5 && !cPatch) {
        col.lerp(cDark, (cosT - 0.5) * 0.55);
      }
      colors.push(col.r, col.g, col.b);
    }
  }

  // Generate quad indices
  for (let s = 0; s < numSlices - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * (radialSegs + 1) + r;
      const b = (s + 1) * (radialSegs + 1) + r;
      const c = (s + 1) * (radialSegs + 1) + (r + 1);
      const d = s * (radialSegs + 1) + (r + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ------------------------------------------------------------- Kinematic Curves

/**
 * Computes authentic feline front leg stride kinematics:
 * Stance (65%): foot plants and moves linearly back to push.
 * Swing (35%): paw lifts, elbow flexes backward to clear ground, leg reaches forward to plant.
 */
function frontLegWalk(u: number) {
  if (u < 0.65) {
    const s = u / 0.65; // 0 to 1
    // Stance: shoulder sweeps from forward (+0.56) to back (-0.56); elbow & wrist keep paw planted level
    const sRot = lerp(0.56, -0.56, s);
    const eRot = -0.16 - 0.08 * Math.sin(s * Math.PI);
    const wRot = -sRot - eRot;
    return { shoulder: sRot, elbow: eRot, wrist: wRot };
  } else {
    const w = (u - 0.65) / 0.35; // 0 to 1
    const lift = Math.sin(w * Math.PI);
    const sRot = lerp(-0.56, 0.56, w);
    const eRot = -0.16 - 0.52 * lift;  // Elbow flexes BACKWARD to lift paw cleanly
    const wRot = lerp(0.72, -0.40, w) - 0.40 * lift; // Wrist tucks paw under chest, then reaches forward
    return { shoulder: sRot, elbow: eRot, wrist: wRot };
  }
}

/**
 * Computes authentic feline hind leg stride kinematics:
 * Stance (65%): hip moves back, knee & hock provide steady spring support.
 * Swing (35%): knee folds forward, hock flexes up, paw reaches forward to plant.
 */
function hindLegWalk(u: number) {
  if (u < 0.65) {
    const s = u / 0.65;
    const hRot = lerp(0.68, -0.48, s);
    const kRot = -0.78 + 0.14 * Math.sin(s * Math.PI);
    const oRot = 0.52 + 0.08 * Math.sin(s * Math.PI);
    return { hip: hRot, knee: kRot, hock: oRot };
  } else {
    const w = (u - 0.65) / 0.35;
    const lift = Math.sin(w * Math.PI);
    const hRot = lerp(-0.48, 0.68, w);
    const kRot = -0.78 - 0.45 * lift; // Knee folds forward
    const oRot = 0.52 + 0.42 * lift;  // Hock flexes up
    return { hip: hRot, knee: kRot, hock: oRot };
  }
}

/**
 * ProwlingCat3D:
 * Anatomically authentic 3D feline predator.
 * Features:
 * - Single continuous seamless torso (no floating disconnected spheres).
 * - True quadruped limb kinematics:
 *   - Front legs: elbow bends BACKWARDS toward ribcage, wrist flexes forward.
 *   - Hind legs: classic digitigrade Z-fold (femur forward, tibia backward, metatarsus upright).
 * - Joint-overlapping sockets (guarantees zero gaps during movement).
 * - Realistic feline gaits:
 *   - Prowl Walk: 4-beat diagonal quadruped gait with fluid shoulder and hip sway.
 *   - Stealth Crouch: drops flush to branch, elbows tuck tightly back, hind springs coil.
 *   - Ambush Pounce: true ballistic leap, hind legs launch backward, paws reach forward to catch prey.
 */
export class ProwlingCat3D {
  group = new THREE.Group();
  root = new THREE.Group();

  // Torso & Head
  torsoMesh!: THREE.Mesh;
  neck = new THREE.Group();
  head = new THREE.Group();
  jaw = new THREE.Group();
  earL = new THREE.Group();
  earR = new THREE.Group();

  // Front Left Leg (Joint chain)
  shoulderFL = new THREE.Group();
  elbowFL = new THREE.Group();
  wristFL = new THREE.Group();
  pawFL = new THREE.Group();

  // Front Right Leg
  shoulderFR = new THREE.Group();
  elbowFR = new THREE.Group();
  wristFR = new THREE.Group();
  pawFR = new THREE.Group();

  // Hind Left Leg (Digitigrade chain)
  hipBL = new THREE.Group();
  kneeBL = new THREE.Group();
  hockBL = new THREE.Group();
  pawBL = new THREE.Group();

  // Hind Right Leg
  hipBR = new THREE.Group();
  kneeBR = new THREE.Group();
  hockBR = new THREE.Group();
  pawBR = new THREE.Group();

  // Sinuous Spline Tail
  tailSegments: THREE.Group[] = [];
  props = new THREE.Group();

  palette: CatPalette;

  private time = 0;
  private walkPhase = 0;
  private walkSpeed = 0;
  private targetSpeed = 0;
  private yawTarget = 0;
  private yawCurrent = 0;
  private isViewer = true;
  private isGrabbing = false;
  private isShaking = false;
  private isClimbing = false;
  private isGrooming = false;
  private isClinging = false;
  private slopePitch = 0;
  private leapVy = 0;
  private action?: { name: CatAction; t: number; duration: number };

  constructor(options: { palette?: string; scale?: number; props?: boolean } = {}) {
    this.palette = CAT_PALETTES[options.palette ?? 'chimera'] ?? CAT_PALETTES.chimera;
    this.isViewer = options.props !== false;
    this.group.add(this.root);
    this.group.add(this.props);
    this.buildCat();
    if (options.props !== false) {
      this.buildBranch();
    }
    if (options.scale) {
      this.group.scale.setScalar(options.scale);
    }
  }

  private buildCat() {
    const p = this.palette;

    // Materials
    const bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.04,
    });
    const furMat = new THREE.MeshStandardMaterial({
      color: p.body,
      roughness: 0.82,
      metalness: 0.04,
    });
    const splitFurMat = new THREE.MeshStandardMaterial({
      color: p.splitBody ?? p.patchColor ?? p.body,
      roughness: 0.82,
      metalness: 0.04,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: p.bodyDark,
      roughness: 0.88,
    });
    const earMat = new THREE.MeshStandardMaterial({
      color: p.innerEar,
      roughness: 0.65,
    });
    const eyeMatL = new THREE.MeshStandardMaterial({
      color: p.eyes,
      roughness: 0.15,
      metalness: 0.2,
      emissive: new THREE.Color(p.eyes),
      emissiveIntensity: 0.28,
    });
    const eyeMatR = new THREE.MeshStandardMaterial({
      color: p.eyeRight ?? p.eyes,
      roughness: 0.15,
      metalness: 0.2,
      emissive: new THREE.Color(p.eyeRight ?? p.eyes),
      emissiveIntensity: 0.28,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: p.pupil });
    const noseMat = new THREE.MeshStandardMaterial({ color: p.nose, roughness: 0.5 });
    const clawMat = new THREE.MeshStandardMaterial({ color: p.claws, roughness: 0.3 });

    // 1. Unified Seamless Torso
    const torsoGeo = buildSeamlessTorsoGeometry(p);
    this.torsoMesh = new THREE.Mesh(torsoGeo, bodyMat);
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.root.add(this.torsoMesh);

    // 2. Head & Neck
    this.root.add(this.neck);
    this.neck.position.set(0.62, 0.88, 0);

    const neckGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.32, 16);
    neckGeo.rotateZ(-Math.PI / 3.8);
    const neckMesh = new THREE.Mesh(neckGeo, furMat);
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    this.neck.add(this.head);
    this.head.position.set(0.24, 0.18, 0);

    // Cranium (vertex-colored for chimera split-face or calico patches)
    const headGeo = new THREE.SphereGeometry(0.28, 20, 16);
    headGeo.scale(1.05, 0.95, 1.0);
    if (p.splitBody !== undefined || p.patchColor !== undefined) {
      const hPos = headGeo.attributes.position as THREE.BufferAttribute;
      const hCol = new Float32Array(hPos.count * 3);
      const cA = new THREE.Color(p.body);
      const cB = new THREE.Color(p.splitBody ?? p.patchColor ?? p.body);
      const cD = new THREE.Color(p.bodyDark);
      for (let i = 0; i < hPos.count; i++) {
        const hx = hPos.getX(i);
        const hy = hPos.getY(i);
        const hz = hPos.getZ(i);
        let c = cA;
        if (p.splitBody !== undefined) {
          c = hz < 0 ? cB : cA;
        } else if (Math.sin(hx * 11 + hz * 9) > 0.2) {
          c = cB;
        } else if (hy > 0.1 && hz > 0.04) {
          c = cD;
        }
        hCol[i * 3] = c.r;
        hCol[i * 3 + 1] = c.g;
        hCol[i * 3 + 2] = c.b;
      }
      headGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    }
    const headMesh = new THREE.Mesh(
      headGeo,
      p.splitBody !== undefined || p.patchColor !== undefined ? bodyMat : furMat
    );
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // Muzzle & Whisker Pads (also chimera split-colored if applicable)
    const muzzleGeo = new THREE.SphereGeometry(0.16, 16, 12);
    muzzleGeo.scale(1.2, 0.75, 1.15);
    if (p.splitBody !== undefined || p.patchColor !== undefined) {
      const mPos = muzzleGeo.attributes.position as THREE.BufferAttribute;
      const mCol = new Float32Array(mPos.count * 3);
      const cA = new THREE.Color(p.body);
      const cB = new THREE.Color(p.splitBody ?? p.patchColor ?? p.body);
      const cBl = new THREE.Color(p.belly);
      for (let i = 0; i < mPos.count; i++) {
        const mz = mPos.getZ(i);
        const c = p.splitBody !== undefined ? (mz < 0 ? cB : cA) : cBl;
        mCol[i * 3] = c.r;
        mCol[i * 3 + 1] = c.g;
        mCol[i * 3 + 2] = c.b;
      }
      muzzleGeo.setAttribute('color', new THREE.BufferAttribute(mCol, 3));
    }
    const muzzleMesh = new THREE.Mesh(
      muzzleGeo,
      p.splitBody !== undefined || p.patchColor !== undefined ? bodyMat : furMat
    );
    muzzleMesh.position.set(0.18, -0.08, 0);
    muzzleMesh.castShadow = true;
    this.head.add(muzzleMesh);

    // Nose
    const noseGeo = new THREE.ConeGeometry(0.045, 0.04, 3);
    noseGeo.rotateZ(Math.PI);
    noseGeo.rotateY(Math.PI / 2);
    const noseMesh = new THREE.Mesh(noseGeo, noseMat);
    noseMesh.position.set(0.33, -0.045, 0);
    this.head.add(noseMesh);

    // Eyes with vertical slit pupils
    const eyeGeo = new THREE.SphereGeometry(0.075, 14, 10);
    const pupilGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.11, 8);
    pupilGeo.rotateZ(Math.PI / 2);

    for (const side of [-1, 1]) {
      const eyeMount = new THREE.Group();
      eyeMount.position.set(0.16, 0.04, side * 0.16);
      eyeMount.rotation.y = side * 0.32;
      eyeMount.rotation.x = -side * 0.1;

      const eyeGlobe = new THREE.Mesh(eyeGeo, side > 0 ? eyeMatL : eyeMatR);
      eyeGlobe.scale.set(0.7, 1.0, 1.0);
      eyeGlobe.userData = { isEye: true };

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0.062, 0, 0);
      pupil.scale.set(1, 1.25, 0.32);
      pupil.userData = { isEye: true };

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(0.068, 0.025, side * 0.022);

      eyeMount.add(eyeGlobe);
      eyeMount.add(pupil);
      eyeMount.add(glint);
      this.head.add(eyeMount);

      // Sleek feline whiskers (3 per cheek)
      const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      for (const wIdx of [-1, 0, 1]) {
        const wGeo = new THREE.CylinderGeometry(0.003, 0.005, 0.24, 5);
        wGeo.rotateX(Math.PI / 2);
        const w = new THREE.Mesh(wGeo, whiskerMat);
        w.position.set(0.24, -0.075 + wIdx * 0.02, side * 0.14);
        w.rotation.y = side * (0.35 + wIdx * 0.12);
        w.rotation.z = wIdx * 0.14;
        this.head.add(w);
      }
    }

    // Pointed feline ears
    const earGeo = new THREE.ConeGeometry(0.12, 0.25, 4);
    earGeo.scale(0.8, 1, 0.38);
    const earInnerGeo = new THREE.ConeGeometry(0.09, 0.18, 3);
    earInnerGeo.scale(0.7, 1, 0.25);

    for (const [side, earGrp] of [[-1, this.earR], [1, this.earL]] as const) {
      earGrp.position.set(-0.02, 0.24, side * 0.15);
      earGrp.rotation.set(0.2 * side, side * -0.15, -0.18);

      const earMesh = new THREE.Mesh(earGeo, side < 0 && p.splitBody !== undefined ? splitFurMat : darkMat);
      earMesh.castShadow = true;
      const innerMesh = new THREE.Mesh(earInnerGeo, earMat);
      innerMesh.position.set(0.015, -0.02, 0);

      earGrp.add(earMesh);
      earGrp.add(innerMesh);
      this.head.add(earGrp);
    }

    // Hinged Rounded Jaw
    this.head.add(this.jaw);
    this.jaw.position.set(0.1, -0.13, 0);
    const jawGeo = new THREE.SphereGeometry(0.095, 12, 10);
    jawGeo.scale(1.35, 0.42, 0.92);
    const jawMesh = new THREE.Mesh(jawGeo, furMat);
    jawMesh.position.set(0.06, -0.015, 0);
    this.jaw.add(jawMesh);

    // ----------------------------------------------------------------- Limbs
    // Helper to create joint spheres that overlap and bridge bones seamlessly
    const makeJointSphere = (radius: number, mat: THREE.Material = furMat) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), mat);
      m.castShadow = true;
      return m;
    };

    // --- FRONT LEGS (Elbow bends backward, wrist forward)
    const buildFrontLeg = (
      side: number,
      shoulder: THREE.Group,
      elbow: THREE.Group,
      wrist: THREE.Group,
      paw: THREE.Group
    ) => {
      shoulder.position.set(0.44, 0.82, side * 0.23);
      this.root.add(shoulder);

      // Scapula / Shoulder Joint Sphere (tucked smoothly into ribcage)
      shoulder.add(makeJointSphere(0.115));

      // Upper arm bone (Humerus): from shoulder (0,0,0) down to elbow
      const humLen = 0.38;
      const armGeo = new THREE.CylinderGeometry(0.08, 0.07, humLen, 10);
      const armMesh = new THREE.Mesh(armGeo, furMat);
      armMesh.position.set(0, -humLen / 2, 0);
      armMesh.castShadow = true;
      shoulder.add(armMesh);

      // Elbow Joint at base of humerus
      shoulder.add(elbow);
      elbow.position.set(0, -humLen, 0);
      elbow.add(makeJointSphere(0.09));

      // Forearm bone (Radius/Ulna): from elbow (0,0,0) down to wrist
      const radLen = 0.36;
      const foreGeo = new THREE.CylinderGeometry(0.07, 0.06, radLen, 10);
      const foreMesh = new THREE.Mesh(foreGeo, furMat);
      foreMesh.position.set(0, -radLen / 2, 0);
      foreMesh.castShadow = true;
      elbow.add(foreMesh);

      // Wrist Joint
      elbow.add(wrist);
      wrist.position.set(0, -radLen, 0);
      wrist.add(makeJointSphere(0.075));

      // Padded Paw
      wrist.add(paw);
      paw.position.set(0.04, -0.04, 0);
      const pawGeo = new THREE.SphereGeometry(0.095, 12, 8);
      pawGeo.scale(1.4, 0.65, 1.1);
      const pawMesh = new THREE.Mesh(pawGeo, darkMat);
      pawMesh.position.set(0.04, 0, 0);
      pawMesh.castShadow = true;
      paw.add(pawMesh);

      // Claws
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 4), clawMat);
        claw.rotation.z = -Math.PI / 2.2;
        claw.position.set(0.14, -0.015, c * 0.035);
        paw.add(claw);
      }
    };

    buildFrontLeg(1, this.shoulderFL, this.elbowFL, this.wristFL, this.pawFL);
    buildFrontLeg(-1, this.shoulderFR, this.elbowFR, this.wristFR, this.pawFR);

    // --- HIND LEGS (Classic digitigrade Z-fold: Femur forward, Tibia backward, Metatarsus forward)
    const buildHindLeg = (
      side: number,
      hip: THREE.Group,
      knee: THREE.Group,
      hock: THREE.Group,
      paw: THREE.Group
    ) => {
      hip.position.set(-0.44, 0.86, side * 0.21);
      this.root.add(hip);

      // Hip Joint Sphere (tucked smoothly into pelvis)
      hip.add(makeJointSphere(0.145));

      // Thigh bone (Femur): slopes DOWN and FORWARD
      const femLen = 0.40;
      const thighGeo = new THREE.CylinderGeometry(0.13, 0.09, femLen, 12);
      const thighMesh = new THREE.Mesh(thighGeo, furMat);
      thighMesh.position.set(0, -femLen / 2, 0);
      thighMesh.castShadow = true;
      hip.add(thighMesh);

      // Knee Joint (Stifle)
      hip.add(knee);
      knee.position.set(0, -femLen, 0);
      knee.add(makeJointSphere(0.10));

      // Shin bone (Tibia): slopes DOWN and BACKWARD to hock
      const tibLen = 0.38;
      const shinGeo = new THREE.CylinderGeometry(0.085, 0.065, tibLen, 10);
      const shinMesh = new THREE.Mesh(shinGeo, furMat);
      shinMesh.position.set(0, -tibLen / 2, 0);
      shinMesh.castShadow = true;
      knee.add(shinMesh);

      // Hock Joint (Ankle / Calcaneus)
      knee.add(hock);
      hock.position.set(0, -tibLen, 0);
      hock.add(makeJointSphere(0.075));

      // Metatarsus / Cannon bone: slopes DOWN and FORWARD to paw
      const metLen = 0.20;
      const metGeo = new THREE.CylinderGeometry(0.065, 0.055, metLen, 8);
      const metMesh = new THREE.Mesh(metGeo, furMat);
      metMesh.position.set(0, -metLen / 2, 0);
      metMesh.castShadow = true;
      hock.add(metMesh);

      // Hind Paw
      hock.add(paw);
      paw.position.set(0.03, -metLen, 0);
      const pawGeo = new THREE.SphereGeometry(0.10, 12, 8);
      pawGeo.scale(1.4, 0.7, 1.1);
      const pawMesh = new THREE.Mesh(pawGeo, darkMat);
      pawMesh.position.set(0.05, 0, 0);
      pawMesh.castShadow = true;
      paw.add(pawMesh);
    };

    buildHindLeg(1, this.hipBL, this.kneeBL, this.hockBL, this.pawBL);
    buildHindLeg(-1, this.hipBR, this.kneeBR, this.hockBR, this.pawBR);

    // ------------------------------------------------------------- Buttocks / Rear Anatomy
    // Two plump, muscular feline gluteal cheeks framing the tail cleft
    const cheekGeo = new THREE.SphereGeometry(0.16, 14, 12);
    cheekGeo.scale(1.15, 1.1, 0.9);
    for (const side of [-1, 1]) {
      const cheekMesh = new THREE.Mesh(cheekGeo, furMat);
      cheekMesh.position.set(-0.64, 0.83, side * 0.12);
      cheekMesh.rotation.y = side * 0.12;
      cheekMesh.castShadow = true;
      this.root.add(cheekMesh);
    }

    // Stylized cute cat rear detail (*) right underneath the tail root
    const buttDetail = new THREE.Group();
    buttDetail.position.set(-0.75, 0.82, 0);
    const tuft = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshStandardMaterial({ color: p.innerEar, roughness: 0.7 })
    );
    tuft.scale.set(0.4, 1, 1);
    buttDetail.add(tuft);

    const crossMat = new THREE.MeshBasicMaterial({ color: p.bodyDark });
    for (const angle of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.038, 0.01), crossMat);
      bar.rotation.x = angle;
      bar.position.set(-0.008, 0, 0);
      buttDetail.add(bar);
    }
    this.root.add(buttDetail);

    // ------------------------------------------------------------- Sinuous Tail
    let parentTail: THREE.Group = this.root;
    const segLen = 0.20;
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Group();
      if (i === 0) {
        seg.position.set(-0.68, 0.90, 0);
      } else {
        seg.position.set(-segLen, 0.015, 0);
      }
      parentTail.add(seg);
      this.tailSegments.push(seg);

      const r = 0.068 * (1 - 0.095 * i) + 0.016;
      const tailMat = i > 4 ? darkMat : furMat;
      const tailMeshGeo = new THREE.CylinderGeometry(r * 0.88, r, segLen * 1.15, 12);
      tailMeshGeo.rotateZ(Math.PI / 2);
      const tailMesh = new THREE.Mesh(tailMeshGeo, tailMat);
      tailMesh.position.set(-segLen / 2, 0, 0);
      tailMesh.castShadow = true;
      seg.add(tailMesh);

      const tailJoint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.94, 10, 8), tailMat);
      seg.add(tailJoint);
      if (i === 6) {
        const tailTip = new THREE.Mesh(new THREE.SphereGeometry(r * 0.88, 10, 8), tailMat);
        tailTip.position.set(-segLen, 0, 0);
        seg.add(tailTip);
      }

      parentTail = seg;
    }
  }

  private buildBranch() {
    const bg = new THREE.CylinderGeometry(0.26, 0.32, 10, 24);
    bg.rotateZ(Math.PI / 2);
    const branchMat = new THREE.MeshStandardMaterial({
      color: 0x4a2e18,
      roughness: 0.94,
    });
    const branch = new THREE.Mesh(bg, branchMat);
    branch.position.set(0, -0.22, 0);
    branch.castShadow = true;
    branch.receiveShadow = true;
    this.props.add(branch);

    for (let i = -3; i <= 3; i += 1.8) {
      const moss = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x3d6e24, roughness: 0.98 })
      );
      moss.scale.set(1.4, 0.45, 0.9);
      moss.position.set(i + Math.sin(i) * 0.3, -0.06, Math.cos(i) * 0.12);
      this.props.add(moss);
    }
  }

  // ------------------------------------------------------------- Kinematic Controller

  trigger(action: CatAction) {
    let duration = 1.0;
    if (action === 'pounce') duration = 1.4;
    if (action === 'crouch') duration = 2.0;
    if (action === 'hiss') duration = 1.2;
    if (action === 'scratch') duration = 1.1;
    this.action = { name: action, t: 0, duration };
  }

  setSpeed(speed: number) {
    this.targetSpeed = clamp01(speed);
  }

  setYaw(yaw: number) {
    this.yawTarget = yaw;
  }

  update(dtRaw: number) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    this.yawCurrent = lerp(this.yawCurrent, this.yawTarget, dt * 10);
    this.root.rotation.y = this.yawCurrent;
    this.walkSpeed = lerp(this.walkSpeed, this.targetSpeed, Math.min(1, dt * 16));

    let isCrouching = false;
    let isPouncing = false;
    let isHissing = false;

    if (this.action) {
      this.action.t += dt;
      if (this.action.name === 'crouch') isCrouching = true;
      else if (this.action.name === 'pounce') isPouncing = true;
      else if (this.action.name === 'hiss') isHissing = true;

      if (this.action.t >= this.action.duration) {
        this.action = undefined;
      }
    }

    // Default neutral standing angles (natural feline digitigrade spring):
    // Front leg: shoulder angled slightly forward (-0.15), elbow bent back (+0.35), wrist forward (-0.20)
    let sFL = -0.15;
    let eFL = 0.35;
    let wFL = -0.20;

    let sFR = -0.15;
    let eFR = 0.35;
    let wFR = -0.20;

    // Hind leg: hip angled forward (+0.42), knee bent backward (-0.80), hock bent forward (+0.55)
    let hBL = 0.42;
    let kBL = -0.80;
    let oBL = 0.55;

    let hBR = 0.42;
    let kBR = -0.80;
    let oBR = 0.55;

    let rootY = 0;
    let rootPitch = 0;
    let rootRoll = 0;
    let rootYawTwist = 0;
    let grabSpreadL = 0;
    let grabSpreadR = 0;
    let headPitch = 0;
    let earBack = 0;
    let jawOpen = 0;
    let tailWave = Math.sin(this.time * 2.5) * 0.15;

    // 1. PROWL WALK CYCLE (Natural Feline Stance & Swing Quadruped Kinematics)
    if (this.walkSpeed > 0.02 && !isPouncing && !isCrouching && !this.isShaking && !this.isGrooming && !this.isClinging) {
      const freq = this.isClimbing ? 25.0 : 22.5;
      this.walkPhase += dt * (freq * this.walkSpeed);
      const P = this.walkPhase;

      // True feline 4-beat lateral sequence:
      // LH (0.00) -> LF (0.25) -> RH (0.50) -> RF (0.75)
      const uLH = ((P / (Math.PI * 2)) + 0.00) % 1.0;
      const uLF = ((P / (Math.PI * 2)) + 0.25) % 1.0;
      const uRH = ((P / (Math.PI * 2)) + 0.50) % 1.0;
      const uRF = ((P / (Math.PI * 2)) + 0.75) % 1.0;

      const animLF = frontLegWalk(uLF >= 0 ? uLF : uLF + 1);
      const animRF = frontLegWalk(uRF >= 0 ? uRF : uRF + 1);
      const animLH = hindLegWalk(uLH >= 0 ? uLH : uLH + 1);
      const animRH = hindLegWalk(uRH >= 0 ? uRH : uRH + 1);

      // Blend from neutral stance to animated stride by walkSpeed
      sFL = lerp(sFL, animLF.shoulder, this.walkSpeed);
      eFL = lerp(eFL, animLF.elbow, this.walkSpeed);
      wFL = lerp(wFL, animLF.wrist, this.walkSpeed);

      sFR = lerp(sFR, animRF.shoulder, this.walkSpeed);
      eFR = lerp(eFR, animRF.elbow, this.walkSpeed);
      wFR = lerp(wFR, animRF.wrist, this.walkSpeed);

      hBL = lerp(hBL, animLH.hip, this.walkSpeed);
      kBL = lerp(kBL, animLH.knee, this.walkSpeed);
      oBL = lerp(oBL, animLH.hock, this.walkSpeed);

      hBR = lerp(hBR, animRH.hip, this.walkSpeed);
      kBR = lerp(kBR, animRH.knee, this.walkSpeed);
      oBR = lerp(oBR, animRH.hock, this.walkSpeed);

      // Feline stealth body dynamics routed cleanly through rootRoll/rootYawTwist/rootPitch:
      rootRoll = Math.sin(P) * 0.03 * this.walkSpeed;
      rootYawTwist = Math.sin(P + Math.PI * 0.5) * 0.04 * this.walkSpeed;
      rootPitch = this.slopePitch + Math.sin(P * 2) * 0.015 * this.walkSpeed;
      rootY = Math.abs(Math.sin(P * 2)) * 0.016 * this.walkSpeed;

      // Gyro-stabilized head: keeps eyes level on prey even on sloped branches
      headPitch = -this.slopePitch * 0.55 - Math.sin(P * 2) * 0.015 * this.walkSpeed;
      this.neck.rotation.x = lerp(this.neck.rotation.x, -rootRoll, Math.min(1, dt * 16));

      // Calm, steady prowling tail sway
      tailWave = Math.sin(this.time * 2.2) * 0.11;
    } else if (!isPouncing && !isCrouching && !this.isShaking && !this.isGrooming && !this.isClinging) {
      this.neck.rotation.x = lerp(this.neck.rotation.x, 0, dt * 8);
    }

    // 2. STEALTH CROUCH (Authentic hunting crouch: chest sinks, elbows fold BACK, haunches sink)
    else if (isCrouching) {
      rootY = -0.38; // Whole body drops low to the branch
      rootPitch = -0.05;
      headPitch = -0.15;
      earBack = 0.85; // Ears flattened back against skull

      // Front elbows tuck TIGHTLY BACKWARDS along ribcage!
      sFL = -0.65;
      eFL = 1.35;  // Deep backward elbow flexion!
      wFL = -0.70; // Wrist flat forward

      sFR = -0.65;
      eFR = 1.35;
      wFR = -0.70;

      // Hind legs coil tight like an accordion spring
      hBL = 0.85;  // Thigh folded forward under belly
      kBL = -1.45; // Knee tightly folded backward
      oBL = 0.75;  // Hock grounded

      hBR = 0.85;
      kBR = -1.45;
      oBR = 0.75;

      // Subtle hunting tail-tip twitch
      tailWave = Math.sin(this.time * 8) * 0.18;
    }

    // 3. AMBUSH POUNCE (True ballistic leap + mid-air paw-grab + feline righting twist!)
    else if (isPouncing && this.action) {
      const u = this.action.t / this.action.duration;

      if (u < 0.2) {
        // Phase A: Coiled spring wind-up
        const w = u / 0.2;
        rootY = this.isViewer ? -0.42 * w : -0.15 * w;
        rootPitch = -0.12 * w;
        sFL = -0.6 * w;
        eFL = 1.2 * w;
        hBL = 0.9 * w;
        kBL = -1.5 * w;
        sFR = sFL; eFR = eFL; hBR = hBL; kBR = kBL;
      } else if (u < 0.78) {
        // Phase B: Explosive ballistic airborne leap + vertical-to-horizontal twist & paw-grab!
        const leap = (u - 0.2) / 0.58;
        if (this.isViewer) {
          rootY = Math.sin(leap * Math.PI) * 1.65;
          this.root.position.x = (leap - 0.5) * 1.8;
          rootPitch = 0.95 * (1 - leap); // Vertical at launch -> horizontal as it twists to land
        } else {
          rootY = 0;
          this.root.position.x = 0;
          // In-game: vertical (+1.05) while leaping up, twists to horizontal (0) on grab/descent!
          const ascendRatio = clamp01(-this.leapVy / 450);
          rootPitch = this.isGrabbing ? ascendRatio * 0.45 : ascendRatio * 1.05;
        }

        // Acrobatic mid-air feline twist & righting-reflex barrel roll!
        const twistWave = this.isGrabbing ? Math.sin(this.time * 10) * 0.95 : Math.sin(leap * Math.PI) * 0.85;
        rootRoll = twistWave;
        rootYawTwist = Math.sin(leap * Math.PI * 1.5) * 0.36;

        // Front paws REACH FORWARD & CLASP/GRAB mid-air with claws bared!
        const grabSwat = this.isGrabbing ? Math.sin(this.time * 18) * 0.12 : Math.sin(this.time * 24) * 0.24;
        sFL = 1.25 + grabSwat;
        eFL = this.isGrabbing ? 0.45 : 0.12;
        wFL = -0.35 - Math.max(0, grabSwat) * 0.3;
        grabSpreadL = this.isGrabbing ? 0.08 : 0.22;

        sFR = 1.25 - grabSwat;
        eFR = this.isGrabbing ? 0.45 : 0.12;
        wFR = -0.35 - Math.max(0, -grabSwat) * 0.3;
        grabSpreadR = this.isGrabbing ? -0.08 : -0.22;

        // Hind legs THRUST BACKWARD in full launch extension!
        hBL = -0.75;
        kBL = 0.15;
        oBL = -0.20;

        hBR = -0.70;
        kBR = 0.18;
        oBR = -0.18;

        jawOpen = 0.75;
        earBack = 0.35;
      } else {
        // Phase C: Landing compression & righting recovery onto all 4 paws
        const land = (u - 0.78) / 0.22;
        rootY = (1 - land) * -0.22;
        this.root.position.x = 0;
        rootPitch = 0;
        sFL = (1 - land) * 0.3;
        sFR = (1 - land) * 0.3;
      }
    }

    // 4. SHAKE IT OFF (after landing with caught prey)
    else if (this.isShaking) {
      rootRoll = Math.sin(this.time * 42) * 0.32;
      rootYawTwist = Math.sin(this.time * 36) * 0.18;
      this.head.rotation.x = Math.sin(this.time * 46) * 0.42;
      earBack = 0.55;
      tailWave = Math.sin(this.time * 26) * 0.5;
    }

    // 4b. GROOMING / LICKING PAW EASTER EGG
    else if (this.isGrooming) {
      const lick = Math.sin(this.time * 7.5);
      rootY = -0.18;
      rootPitch = 0.24;
      // Plant right front paw, sit haunches low
      sFR = -0.12;
      eFR = 0.12;
      wFR = -0.02;
      hBL = 0.92;
      kBL = -1.55;
      oBL = 0.82;
      hBR = 0.92;
      kBR = -1.55;
      oBR = 0.82;
      // Lift left front paw to muzzle and lick!
      sFL = 1.05 + lick * 0.08;
      eFL = -1.35 - lick * 0.10;
      wFL = -0.35;
      headPitch = -0.55 + lick * 0.14;
      this.head.rotation.y = lerp(this.head.rotation.y, 0.24, Math.min(1, dt * 10));
      jawOpen = 0.22 + 0.28 * Math.max(0, lick);
      tailWave = Math.sin(this.time * 1.8) * 0.10;
    }

    // 4c. CLINGING TO CURSOR EASTER EGG
    else if (this.isClinging) {
      const kick = Math.sin(this.time * 22);
      rootY = -0.25;
      rootPitch = 1.12;
      rootRoll = Math.sin(this.time * 18) * 0.22;
      rootYawTwist = Math.sin(this.time * 14) * 0.14;
      // Both paws clasping the cursor
      sFL = 1.42;
      eFL = 0.35;
      wFL = -0.35;
      grabSpreadL = 0.10;
      sFR = 1.42;
      eFR = 0.35;
      wFR = -0.35;
      grabSpreadR = -0.10;
      // Hind legs kicking wildly
      hBL = -0.45 + kick * 0.35;
      kBL = -0.35;
      hBR = -0.45 - kick * 0.35;
      kBR = -0.35;
      jawOpen = 0.85;
      earBack = 0.95;
      tailWave = Math.sin(this.time * 24) * 0.45;
    }

    // 5. HISS / ARCH BACK
    else if (isHissing) {
      rootPitch = -0.15;
      rootY = 0.18;
      jawOpen = 0.85;
      earBack = 1.0;
      headPitch = 0.25;
      sFL = 0.1;
      sFR = 0.1;
    }

    // 5. NATURAL IDLE BREATHING
    else {
      const breath = Math.sin(this.time * 2.2) * 0.025;
      rootY = breath;
      rootPitch = this.slopePitch;
      headPitch = -this.slopePitch * 0.5 + Math.sin(this.time * 0.9) * 0.06;
      this.head.rotation.y = Math.sin(this.time * 0.7) * 0.12;
      this.root.position.x = 0;
    }

    // Apply Root Transforms (Smooth unified body positioning + mid-air twist)
    const blendRate = Math.min(1, dt * 24);
    this.root.position.y = lerp(this.root.position.y, rootY, blendRate);
    this.root.rotation.z = lerp(this.root.rotation.z, rootPitch, blendRate);
    this.root.rotation.x = lerp(this.root.rotation.x, rootRoll, blendRate);
    this.torsoMesh.rotation.y = lerp(this.torsoMesh.rotation.y, rootYawTwist, blendRate);
    this.shoulderFL.rotation.y = lerp(this.shoulderFL.rotation.y, grabSpreadL, blendRate);
    this.shoulderFR.rotation.y = lerp(this.shoulderFR.rotation.y, grabSpreadR, blendRate);

    // Apply Front Left Joint Angles
    this.shoulderFL.rotation.z = lerp(this.shoulderFL.rotation.z, sFL, blendRate);
    this.elbowFL.rotation.z = lerp(this.elbowFL.rotation.z, eFL, blendRate);
    this.wristFL.rotation.z = lerp(this.wristFL.rotation.z, wFL, blendRate);

    // Apply Front Right Joint Angles
    this.shoulderFR.rotation.z = lerp(this.shoulderFR.rotation.z, sFR, blendRate);
    this.elbowFR.rotation.z = lerp(this.elbowFR.rotation.z, eFR, blendRate);
    this.wristFR.rotation.z = lerp(this.wristFR.rotation.z, wFR, blendRate);

    // Apply Hind Left Joint Angles
    this.hipBL.rotation.z = lerp(this.hipBL.rotation.z, hBL, blendRate);
    this.kneeBL.rotation.z = lerp(this.kneeBL.rotation.z, kBL, blendRate);
    this.hockBL.rotation.z = lerp(this.hockBL.rotation.z, oBL, blendRate);

    // Apply Hind Right Joint Angles
    this.hipBR.rotation.z = lerp(this.hipBR.rotation.z, hBR, blendRate);
    this.kneeBR.rotation.z = lerp(this.kneeBR.rotation.z, kBR, blendRate);
    this.hockBR.rotation.z = lerp(this.hockBR.rotation.z, oBR, blendRate);

    // Head, Jaw, Ears
    this.neck.rotation.z = lerp(this.neck.rotation.z, headPitch, blendRate);
    this.jaw.rotation.z = lerp(this.jaw.rotation.z, jawOpen * 0.45, Math.min(1, dt * 20));
    this.earL.rotation.y = lerp(this.earL.rotation.y, 0.15 + earBack * 0.8, blendRate);
    this.earR.rotation.y = lerp(this.earR.rotation.y, -0.15 - earBack * 0.8, blendRate);
    this.earL.rotation.z = lerp(this.earL.rotation.z, -0.18 - earBack * 0.4, blendRate);
    this.earR.rotation.z = lerp(this.earR.rotation.z, 0.18 + earBack * 0.4, blendRate);

    // Sinuous Tail Chain Waving (calm, low feline balance)
    for (let i = 0; i < this.tailSegments.length; i++) {
      const seg = this.tailSegments[i];
      const curl = isCrouching ? -0.14 : 0.04;
      seg.rotation.y = tailWave * (0.14 + i * 0.05);
      seg.rotation.z = curl + Math.sin(this.time * 1.8 - i * 0.35) * 0.03;
    }
  }

  /**
   * Synchronizes 3D cat directly from live in-game Predator entity.
   */
  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      isLeaping: boolean;
      isCrouching: boolean;
      isGrabbing?: boolean;
      isShaking?: boolean;
      isClimbing?: boolean;
      isGrooming?: boolean;
      isClinging?: boolean;
      slopePitch?: number;
    },
    dt: number
  ) {
    this.setYaw(state.dir > 0 ? 0 : Math.PI);
    this.leapVy = state.vy;
    this.isGrabbing = !!state.isGrabbing;
    this.isShaking = !!state.isShaking;
    this.isClimbing = !!state.isClimbing;
    this.isGrooming = !!state.isGrooming;
    this.isClinging = !!state.isClinging;
    this.slopePitch = state.slopePitch ?? 0;

    if (state.isLeaping) {
      if (!this.action || this.action.name !== 'pounce') {
        this.trigger('pounce');
      }
    } else if (state.isCrouching) {
      if (!this.action || this.action.name !== 'crouch') {
        this.trigger('crouch');
      }
    } else {
      const speedVal = this.isClimbing ? Math.hypot(state.vx, state.vy) : Math.abs(state.vx);
      const speed = clamp01(speedVal / 145);
      this.setSpeed(speed);
      if (this.action && (this.action.name === 'crouch' || this.action.name === 'pounce')) {
        this.action = undefined;
      }
    }

    this.update(dt);
  }
}
