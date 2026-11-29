import * as THREE from 'three';

export type SnakeAction = 'slither' | 'coil' | 'strike' | 'hiss' | 'flick';

export interface SnakePalette {
  body: number;
  pattern: number;
  belly: number;
  eyes: number;
  pupil: number;
  tongue: number;
  fangs: number;
}

export const SNAKE_PALETTES: Record<string, SnakePalette> = {
  tree_viper: {
    body: 0x16a34a,     // Vibrant Rainforest Emerald
    pattern: 0x0f3e1b,  // Deep Jungle Diamond Chevrons
    belly: 0xd9f99d,    // Pale Chartreuse Ventral Plates
    eyes: 0xfacc15,     // Radiant Topaz Gold
    pupil: 0x090a0f,    // Vertical Predator Slit
    tongue: 0xef4444,   // Crimson Forked Tongue
    fangs: 0xf8fafc,    // Porcelain White Fangs
  },
  magma_viper: {
    body: 0x1c1917,     // Volcanic Obsidian
    pattern: 0xea580c,  // Molten Magma Chevrons
    belly: 0x7c2d12,    // Scorched Cinder
    eyes: 0xf97316,     // Fiery Amber
    pupil: 0x090a0f,
    tongue: 0xdc2626,
    fangs: 0xfef08a,
  },
  coral: {
    body: 0xdc2626,     // Scarlet Coral
    pattern: 0x0f172a,  // Midnight Black Bands
    belly: 0xfacc15,    // Golden Yellow Bands
    eyes: 0x0f172a,
    pupil: 0xfacc15,
    tongue: 0x1e293b,
    fangs: 0xffffff,
  },
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Builds a smooth, organic arrowhead viper cranium with broad venom gland lobes,
 * sculpted brow arches, and narrow rostral snout.
 */
function buildViperSkullGeometry(p: SnakePalette) {
  // Profiles along head from snout tip (+X) to slender neck collar (-X)
  const slices = [
    { x: 0.50, ry: 0.045, rz: 0.070, yOff: 0.005 }, // Snout tip / rostrum
    { x: 0.42, ry: 0.070, rz: 0.120, yOff: 0.018 }, // Nostrils & canthus rostralis
    { x: 0.30, ry: 0.095, rz: 0.170, yOff: 0.030 }, // Loreal pit region
    { x: 0.18, ry: 0.110, rz: 0.220, yOff: 0.035 }, // Orbits & supraocular brow
    { x: 0.06, ry: 0.120, rz: 0.260, yOff: 0.025 }, // Broad venom glands (temporal swell)
    { x: -0.06, ry: 0.090, rz: 0.170, yOff: 0.010 }, // Posterior cranium taper
    { x: -0.16, ry: 0.072, rz: 0.095, yOff: 0.000 }, // Slender neck collar
  ];

  const radialSegs = 20;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBody = new THREE.Color(p.body);
  const cPattern = new THREE.Color(p.pattern);
  const cBelly = new THREE.Color(p.belly);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta); // Y
      const sinT = Math.sin(theta); // Z

      // Flatten bottom for palate/jaw, arch top for skull dome
      const ry = cosT < 0 ? sl.ry * 0.72 : sl.ry;
      const rz = sl.rz;

      const px = sl.x;
      const py = sl.yOff + cosT * ry;
      const pz = sinT * rz;

      positions.push(px, py, pz);

      // Coloration: pale on underside, emerald on sides, dark markings on crown
      let col = cBody.clone();
      if (cosT < -0.3) {
        col.lerp(cBelly, 0.75);
      } else if (cosT > 0.45 && Math.abs(sinT) < 0.6) {
        col.lerp(cPattern, 0.65); // Dark crown spear mark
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

  // Cap front snout apex (solid nose cone)
  const frontApexIndex = positions.length / 3;
  positions.push(0.53, 0.01, 0.0);
  colors.push(cBody.r, cBody.g, cBody.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(frontApexIndex, r, r + 1);
  }

  // Cap back neck collar
  const backCenterIndex = positions.length / 3;
  positions.push(-0.17, 0.0, 0.0);
  colors.push(cBody.r, cBody.g, cBody.b);
  const backOffset = (slices.length - 1) * (radialSegs + 1);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(backCenterIndex, backOffset + r + 1, backOffset + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds matching lower jaw for the viper with hinge at x = 0.
 */
function buildViperJawGeometry(p: SnakePalette) {
  // Profiles in local jaw space where hinge is at x = 0, tip is at x = 0.58
  const slices = [
    { x: 0.58, ry: 0.022, rz: 0.06 }, // Chin / lower symphysis tip
    { x: 0.44, ry: 0.034, rz: 0.11 }, // Anterior dentary
    { x: 0.28, ry: 0.040, rz: 0.16 }, // Mid jaw ramus
    { x: 0.12, ry: 0.038, rz: 0.18 }, // Broad posterior jaw
    { x: 0.00, ry: 0.028, rz: 0.11 }, // Articular hinge near quadrate
  ];

  const radialSegs = 16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBelly = new THREE.Color(p.belly);
  const cBody = new THREE.Color(p.body);

  for (let s = 0; s < slices.length; s++) {
    const sl = slices[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = sl.x;
      const py = cosT * sl.ry * 0.85;
      const pz = sinT * sl.rz;

      positions.push(px, py, pz);
      const col = cosT < 0 ? cBelly.clone() : cBody.clone();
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

  // Cap front chin tip
  const chinApexIndex = positions.length / 3;
  positions.push(0.60, 0.0, 0.0);
  colors.push(cBelly.r, cBelly.g, cBelly.b);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(chinApexIndex, r, r + 1);
  }

  // Cap hinge back
  const hingeIndex = positions.length / 3;
  positions.push(-0.01, 0.0, 0.0);
  colors.push(cBelly.r, cBelly.g, cBelly.b);
  const backOffset = (slices.length - 1) * (radialSegs + 1);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(hingeIndex, backOffset + r + 1, backOffset + r);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds authentic curved hypodermic venom fangs that curve backward toward the throat.
 */
function buildCurvedFangGeometry() {
  const points = [
    { x: 0.000, y: 0.000, r: 0.015 },  // Maxillary root
    { x: -0.006, y: -0.032, r: 0.012 }, // Upper shaft
    { x: -0.018, y: -0.065, r: 0.009 }, // Curving backward
    { x: -0.034, y: -0.098, r: 0.006 }, // Needle taper
    { x: -0.052, y: -0.128, r: 0.001 }, // Sharp backward-hooked needle tip
  ];

  const radialSegs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < points.length; s++) {
    const pt = points[s];
    for (let r = 0; r <= radialSegs; r++) {
      const theta = (r / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = pt.x + cosT * pt.r * 0.75;
      const py = pt.y;
      const pz = sinT * pt.r;
      positions.push(px, py, pz);
    }
  }

  for (let s = 0; s < points.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * (radialSegs + 1) + r;
      const b = (s + 1) * (radialSegs + 1) + r;
      const c = (s + 1) * (radialSegs + 1) + (r + 1);
      const d = s * (radialSegs + 1) + (r + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * TreeViper3D:
 * A sculpted, organic 3D Tree Viper predator with:
 * - Seamless parametric sinuous serpent spine on dynamic Catmull-Rom spline.
 * - Arrowhead/diamond viper skull with defined heat-sensing loreal pits.
 * - Articulated jaw with erectable curved venom fangs.
 * - Flickering forked crimson tongue that quivers in & out.
 * - Sinuous kinematics:
 *   - Slither: traveling serpentine wave along the branch.
 *   - S-Coil Stalk: compresses into a tight, coiled spring against bark.
 *   - Venom Strike: explosive lightning lunge forward with 80° open jaws.
 *   - Hiss & Gape: defensive threat display.
 */
export class TreeViper3D {
  group = new THREE.Group();
  root = new THREE.Group();

  // Head and Features
  headGroup = new THREE.Group();
  jaw = new THREE.Group();
  tongue = new THREE.Group();
  fangsGroup = new THREE.Group();

  // Dynamic Seamless Spine Mesh
  private spineMesh!: THREE.Mesh;
  private spineGeo!: THREE.BufferGeometry;
  private spinePoints: THREE.Vector3[] = [];
  public readonly NUM_SPINE_NODES = 38;
  private readonly RADIAL_SEGS = 20;

  props = new THREE.Group();
  palette: SnakePalette;

  private time = 0;
  private slitherPhase = 0;
  private speed = 0;
  private targetSpeed = 0;
  private yawTarget = 0;
  private useExternalQuat = false;
  private yawCurrent = 0;
  private action?: { name: SnakeAction; t: number; duration: number };

  // Tongue state
  private tongueT = 0;
  private jawGapeTarget = 0;
  private jawGape = 0;
  private baseSpineY = 0.34;
  private spineLength = 2.8;
  private junctionBend?: { uOnBranch: number; trunkLocalDir: THREE.Vector3 };
  private customSpinePoints?: THREE.Vector3[];
  private customSpineNormals?: THREE.Vector3[];

  constructor(options: { palette?: string; scale?: number; props?: boolean } = {}) {
    this.palette = SNAKE_PALETTES[options.palette ?? 'tree_viper'] ?? SNAKE_PALETTES.tree_viper;
    this.group.add(this.root);
    this.group.add(this.props);
    if (options.props === false) {
      this.baseSpineY = 0.055;
      this.spineLength = 2.05;
    }

    this.initSpineGeometry();
    this.buildHead();
    if (options.props !== false) {
      this.buildBranch();
    }
    if (options.scale) {
      this.group.scale.setScalar(options.scale);
    }
  }

  // ------------------------------------------------------------- Head & Anatomy
  private buildHead() {
    const p = this.palette;

    const scaleMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: p.pattern,
      roughness: 0.78,
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: p.body,
      roughness: 0.65,
      metalness: 0.05,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: p.eyes,
      roughness: 0.15,
      metalness: 0.25,
      emissive: new THREE.Color(p.eyes),
      emissiveIntensity: 0.35,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: p.pupil });
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }); // Dark fleshy pink mouth interior
    const fangMat = new THREE.MeshStandardMaterial({ color: p.fangs, roughness: 0.2, metalness: 0.1 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: p.tongue, roughness: 0.35 });

    this.root.add(this.headGroup);

    // 1. Sculpted Organic Viper Skull
    const skullGeo = buildViperSkullGeometry(p);
    const skull = new THREE.Mesh(skullGeo, scaleMat);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Paired Nostrils (Nares) with dark aperture and raised scale rim
    for (const side of [-1, 1]) {
      const nostrilMount = new THREE.Group();
      nostrilMount.position.set(0.44, 0.024, side * 0.092);
      nostrilMount.rotation.y = side * 0.75;
      nostrilMount.rotation.x = -side * 0.18;

      const nareGeo = new THREE.CylinderGeometry(0.010, 0.010, 0.025, 8);
      nareGeo.rotateZ(Math.PI / 2);
      const nare = new THREE.Mesh(nareGeo, darkMat);
      nostrilMount.add(nare);

      const rimGeo = new THREE.TorusGeometry(0.013, 0.004, 6, 12);
      rimGeo.rotateY(Math.PI / 2);
      const rim = new THREE.Mesh(rimGeo, bodyMat);
      nostrilMount.add(rim);

      this.headGroup.add(nostrilMount);
    }

    // Loreal Pits (Heat-sensing organs between nostril and eye)
    for (const side of [-1, 1]) {
      const pitGeo = new THREE.SphereGeometry(0.018, 8, 8);
      const pit = new THREE.Mesh(pitGeo, darkMat);
      pit.position.set(0.33, 0.016, side * 0.145);
      pit.scale.set(0.8, 1.1, 0.5);
      this.headGroup.add(pit);
    }

    // Reptilian Amber Eyes with Vertical Slits & Supraocular Brow
    const eyeRadius = 0.056;
    const eyeGeo = new THREE.SphereGeometry(eyeRadius, 16, 14);
    // Vertical slit pupil: tall along Y, narrow in X, depth in Z
    const pupilGeo = new THREE.BoxGeometry(0.012, 0.072, 0.016);
    // Supraocular brow arch (True UPPER hooded visor overhanging the top of the eye)
    const browGeo = new THREE.TorusGeometry(eyeRadius * 1.05, 0.020, 8, 16, Math.PI * 0.88);
    browGeo.rotateZ(Math.PI * 0.06); // symmetric over top (+Y)
    browGeo.rotateX(Math.PI * 0.34); // tilt outward over upper cornea (+Z)

    for (const side of [-1, 1]) {
      const eyeMount = new THREE.Group();
      // Recessed into orbital socket on lateral skull
      eyeMount.position.set(0.20, 0.040, side * 0.172);

      // Point outward (side) and angled slightly forward (+X)
      // For side = +1: points to +Z (right) and forward
      // For side = -1: points to -Z (left) and forward
      eyeMount.rotation.y = side > 0 ? 0.38 : Math.PI - 0.38;
      eyeMount.rotation.x = -side * 0.06;

      const eyeGlobe = new THREE.Mesh(eyeGeo, eyeMat);
      eyeGlobe.scale.set(0.85, 1.0, 1.0);
      eyeGlobe.userData = { isEye: true };
      eyeMount.add(eyeGlobe);

      // Pupil sits directly on outward surface of eyeball
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0, 0, eyeRadius * 0.92);
      pupil.userData = { isEye: true };
      eyeMount.add(pupil);

      // Supraocular viper brow arch (Overhanging the TOP of the eye)
      const brow = new THREE.Mesh(browGeo, bodyMat);
      brow.position.set(0, eyeRadius * 0.20, eyeRadius * 0.15);
      eyeMount.add(brow);

      this.headGroup.add(eyeMount);
    }

    // 2. Sculpted Lower Jaw (Hinged at posterior cranium)
    this.headGroup.add(this.jaw);
    this.jaw.position.set(-0.10, -0.03, 0);

    const jawGeo = buildViperJawGeometry(p);
    const jawMesh = new THREE.Mesh(jawGeo, scaleMat);
    this.jaw.add(jawMesh);

    // Mouth Interior Floor
    const mouthFloor = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.020, 0.15), mouthMat);
    mouthFloor.position.set(0.26, 0.01, 0);
    this.jaw.add(mouthFloor);

    // 3. Erectable Curved Venom Fangs (Attached at anterior maxilla at front of mouth)
    this.headGroup.add(this.fangsGroup);
    this.fangsGroup.position.set(0.38, 0.015, 0);

    const fangGeo = buildCurvedFangGeometry();
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(fangGeo, fangMat);
      fang.position.set(0, 0, side * 0.082);
      fang.rotation.z = -Math.PI * 0.42; // Folded flat against palate at rest
      fang.rotation.x = side * 0.10;
      fang.castShadow = true;
      this.fangsGroup.add(fang);
    }

    // 4. Flickering Forked Crimson Tongue
    // Mounted on headGroup at rostral notch height so it shoots directly forward through the snout notch
    this.headGroup.add(this.tongue);
    this.tongue.position.set(0.40, -0.02, 0);

    const tongueShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 6), tongueMat);
    tongueShaft.rotateZ(Math.PI / 2);
    tongueShaft.position.set(0.11, 0, 0);
    this.tongue.add(tongueShaft);

    // Forked tines
    for (const side of [-1, 1]) {
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.11, 4), tongueMat);
      tine.rotateZ(Math.PI / 2);
      tine.position.set(0.25, 0, side * 0.025);
      tine.rotation.y = side * 0.35;
      this.tongue.add(tine);
    }
  }

  // ------------------------------------------------------------- Seamless Spine Mesh
  private initSpineGeometry() {
    const N = this.NUM_SPINE_NODES;
    const R = this.RADIAL_SEGS;

    this.spinePoints = [];
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      this.spinePoints.push(new THREE.Vector3(-u * 2.8, 0.34, 0));
    }

    const numVerts = N * (R + 1) + 2;
    const positions = new Float32Array(numVerts * 3);
    const normals = new Float32Array(numVerts * 3);
    const colors = new Float32Array(numVerts * 3);
    const indices: number[] = [];

    // Triangulation (CCW outward winding)
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < R; j++) {
        const a = i * (R + 1) + j;
        const b = (i + 1) * (R + 1) + j;
        const c = (i + 1) * (R + 1) + (j + 1);
        const d = i * (R + 1) + (j + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    // Neck cap apex (node 0)
    const neckApexIndex = N * (R + 1);
    for (let j = 0; j < R; j++) {
      indices.push(neckApexIndex, j + 1, j);
    }

    // Tail cap apex (node N - 1, solid closed prehensile tail tip)
    const tailApexIndex = N * (R + 1) + 1;
    const tailOffset = (N - 1) * (R + 1);
    for (let j = 0; j < R; j++) {
      indices.push(tailApexIndex, tailOffset + j, tailOffset + j + 1);
    }

    this.spineGeo = new THREE.BufferGeometry();
    this.spineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.spineGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    this.spineGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.spineGeo.setIndex(indices);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.05,
    });

    this.spineMesh = new THREE.Mesh(this.spineGeo, mat);
    this.spineMesh.castShadow = true;
    this.spineMesh.receiveShadow = true;
    this.root.add(this.spineMesh);

    this.updateSpineMesh();
  }

  /**
   * Reconstructs the seamless 3D serpent body along the dynamic spine nodes.
   * Incorporates dorsal scales, pale belly scutes, and diamond chevron pattern.
   */
  private updateSpineMesh() {
    const N = this.NUM_SPINE_NODES;
    const R = this.RADIAL_SEGS;
    const pos = this.spineGeo.getAttribute('position') as THREE.BufferAttribute;
    const col = this.spineGeo.getAttribute('color') as THREE.BufferAttribute;

    const cBody = new THREE.Color(this.palette.body);
    const cPattern = new THREE.Color(this.palette.pattern);
    const cBelly = new THREE.Color(this.palette.belly);

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const curr = this.spinePoints[i];

      // Tangent direction along spine
      const prev = this.spinePoints[Math.max(0, i - 1)];
      const next = this.spinePoints[Math.min(N - 1, i + 1)];
      const tangent = next.clone().sub(prev).normalize();
      if (tangent.lengthSq() < 0.001) tangent.set(1, 0, 0);

      // Normal and binormal reference vectors (align belly scutes with bark normal when encircling a 3D tree!)
      const up = this.customSpineNormals?.[i] ?? new THREE.Vector3(0, 1, 0);
      let binormal = new THREE.Vector3().crossVectors(tangent, up);
      if (binormal.lengthSq() < 0.001) {
        binormal.crossVectors(tangent, new THREE.Vector3(0, 0, 1));
      }
      if (binormal.lengthSq() < 0.001) binormal.set(0, 0, 1);
      else binormal.normalize();
      const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();

      // Slender arboreal canopy tree viper profile:
      let radius: number;
      if (u < 0.08) {
        // Slender neck matching the skull collar cross-section exactly:
        radius = lerp(0.085, 0.095, u / 0.08);
      } else if (u < 0.35) {
        // Smooth expansion to athletic midbody:
        radius = lerp(0.095, 0.150, (u - 0.08) / 0.27);
      } else if (u < 0.65) {
        // Muscular torso:
        radius = lerp(0.150, 0.135, (u - 0.35) / 0.30);
      } else {
        // Graceful prehensile tail taper:
        radius = lerp(0.135, 0.025, (u - 0.65) / 0.35);
      }

      for (let j = 0; j <= R; j++) {
        const theta = (j / R) * Math.PI * 2;
        const cosT = Math.cos(theta); // Vertical (Y)
        const sinT = Math.sin(theta); // Horizontal (Z)

        // Oval/triangular cross-section (flat ventral scutes on bottom):
        const rY = cosT < 0 ? radius * 0.85 : radius * 0.95;
        const rZ = radius * 1.10;

        const vx = curr.x + (normal.x * cosT * rY + binormal.x * sinT * rZ);
        const vy = curr.y + (normal.y * cosT * rY + binormal.y * sinT * rZ);
        const vz = curr.z + (normal.z * cosT * rY + binormal.z * sinT * rZ);

        const vIdx = i * (R + 1) + j;
        pos.setXYZ(vIdx, vx, vy, vz);

        // Scaled color pattern:
        let vertColor: THREE.Color;
        if (cosT < -0.2) {
          vertColor = cBelly.clone();
        } else {
          // Diamond chevron frequency along spine
          const chevron = Math.sin(u * 28 + sinT * 4.0);
          vertColor = chevron > 0.35 ? cPattern.clone() : cBody.clone();
        }
        col.setXYZ(vIdx, vertColor.r, vertColor.g, vertColor.b);
      }
    }

    // Position neck cap apex
    const neckApexIndex = N * (R + 1);
    const tNeck = this.spinePoints[0].clone().sub(this.spinePoints[1]).normalize();
    const neckApex = this.spinePoints[0].clone().addScaledVector(tNeck, 0.05);
    pos.setXYZ(neckApexIndex, neckApex.x, neckApex.y, neckApex.z);
    col.setXYZ(neckApexIndex, cBody.r, cBody.g, cBody.b);

    // Position tail cap apex (smooth tapered prehensile tip)
    const tailApexIndex = N * (R + 1) + 1;
    const tTail = this.spinePoints[N - 1].clone().sub(this.spinePoints[N - 2]).normalize();
    const tailApex = this.spinePoints[N - 1].clone().addScaledVector(tTail, 0.08);
    pos.setXYZ(tailApexIndex, tailApex.x, tailApex.y, tailApex.z);
    col.setXYZ(tailApexIndex, cBody.r, cBody.g, cBody.b);

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.spineGeo.computeVertexNormals();
  }

  private buildBranch() {
    const bg = new THREE.CylinderGeometry(0.26, 0.32, 11, 24);
    bg.rotateZ(Math.PI / 2);
    const branchMat = new THREE.MeshStandardMaterial({
      color: 0x3e2714,
      roughness: 0.95,
    });
    const branch = new THREE.Mesh(bg, branchMat);
    branch.position.set(0, -0.06, 0);
    branch.castShadow = true;
    branch.receiveShadow = true;
    this.props.add(branch);

    // Rainforest foliage & moss on branch
    for (let i = -4; i <= 4; i += 1.6) {
      const moss = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x1b4314, roughness: 0.95 })
      );
      moss.scale.set(1.5, 0.4, 0.9);
      moss.position.set(i + Math.sin(i) * 0.2, 0.08, Math.cos(i) * 0.1);
      this.props.add(moss);
    }
  }

  // ------------------------------------------------------------- Kinematic Controller

  trigger(action: SnakeAction) {
    let duration = 1.0;
    if (action === 'strike') duration = 1.25;
    if (action === 'coil') duration = 2.0;
    if (action === 'hiss') duration = 1.4;
    if (action === 'flick') duration = 0.8;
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
    if (!this.useExternalQuat) {
      this.root.rotation.y = this.yawCurrent;
    }
    this.speed = lerp(this.speed, this.targetSpeed, dt * 8);

    let isCoiling = false;
    let isStriking = false;
    let isHissing = false;
    let isFlicking = false;

    if (this.action) {
      this.action.t += dt;
      if (this.action.name === 'coil') isCoiling = true;
      else if (this.action.name === 'strike') isStriking = true;
      else if (this.action.name === 'hiss') isHissing = true;
      else if (this.action.name === 'flick') isFlicking = true;

      if (this.action.t >= this.action.duration) {
        this.action = undefined;
      }
    }

    // Tongue scenting rhythm (periodic quick double-flick)
    this.tongueT += dt;
    const isTongueFlick = isFlicking || (!isStriking && Math.sin(this.tongueT * 2.2) > 0.85);
    if (isTongueFlick) {
      const f = Math.sin(this.time * 26);
      this.tongue.visible = true;
      this.tongue.scale.set(1.4, 1, 1);
      this.tongue.rotation.y = f * 0.35;
      this.tongue.rotation.z = Math.sin(this.time * 18) * 0.15;
    } else {
      this.tongue.visible = false;
      this.tongue.scale.set(0.01, 1, 1);
    }

    // Jaw Gape & Fang Erection
    if (isStriking && this.action) {
      const u = this.action.t / this.action.duration;
      // Mouth opens wide during forward lightning lunge (u: 0.20 to 0.48)
      // and snaps shut on prey impact (u: 0.48 to 0.62)
      if (u >= 0.20 && u < 0.48) {
        this.jawGapeTarget = 1.0;
      } else if (u >= 0.48 && u < 0.62) {
        this.jawGapeTarget = 0.12; // Snaps shut on prey!
      } else {
        this.jawGapeTarget = 0;
      }
    } else if (isHissing) {
      this.jawGapeTarget = 0.75;
    } else {
      this.jawGapeTarget = 0;
    }

    this.jawGape = lerp(this.jawGape, this.jawGapeTarget, dt * 18);
    // Lower jaw drops DOWN: negative rotation around Z
    this.jaw.rotation.z = -this.jawGape * 0.52;
    // Fangs swing down and forward into striking pose
    this.fangsGroup.rotation.z = this.jawGape * 1.30;

    // --------------------------------------------------------- Spine Deformation
    const N = this.NUM_SPINE_NODES;

    // Baseline Spine Calculation (Slither wave or Idle wave)
    const basePoints: THREE.Vector3[] = [];
    if (this.speed > 0.05 && !isStriking && !isCoiling) {
      this.slitherPhase += dt * (7.2 * this.speed);
    }
    const P = this.slitherPhase;

    for (let i = 0; i < N; i++) {
      const s = i / (N - 1);
      let x = -s * this.spineLength;
      let y = this.baseSpineY;
      let z = 0;
      if (this.speed > 0.05) {
        const waveAmp = (0.12 + 0.32 * Math.sin(s * Math.PI)) * Math.max(0.45, this.speed);
        z = Math.sin(P - s * 7.2) * waveAmp;
        y = this.baseSpineY + Math.abs(Math.cos(P - s * 7.2)) * 0.035;
      } else {
        // Poised arboreal S-curve drape with subtle raised neck
        z = Math.sin(this.time * 1.1 - s * 5.2) * 0.24 * Math.sin(s * Math.PI);
        y = this.baseSpineY + Math.max(0, 1 - s * 4.5) * 0.075;
      }

      // Smoothly wrap rear body around trunk-to-branch corner so tail never clips inside the tree trunk!
      if (this.junctionBend && this.junctionBend.uOnBranch < 0.72) {
        const cornerS = THREE.MathUtils.clamp(this.junctionBend.uOnBranch / 0.72, 0.02, 0.98);
        if (s > cornerS) {
          const overDist = (s - cornerS) * this.spineLength;
          const td = this.junctionBend.trunkLocalDir;
          x = -cornerS * this.spineLength + td.x * overDist;
          y += td.y * overDist;
          z += td.z * overDist + 0.08 * Math.sin(((s - cornerS) / (1 - cornerS)) * Math.PI);
        }
      }
      basePoints.push(new THREE.Vector3(x, y, z));
    }

    // 1. S-COIL STALK (Smooth ease into compressed camouflage)
    if (isCoiling && this.action) {
      const u = this.action.t / this.action.duration;
      const blend = u < 0.30 ? (u / 0.30) : (u > 0.85 ? (1 - (u - 0.85) / 0.15) : 1.0);
      const ease = 0.5 - 0.5 * Math.cos(blend * Math.PI);

      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const coilAngle = s * Math.PI * 3.2;
        const coilR = 0.30 * Math.sin(s * Math.PI * 0.85) + 0.05;
        const coilX = -s * 1.35;
        const coilY = this.baseSpineY + Math.cos(coilAngle) * (coilR * 0.38);
        const coilZ = Math.sin(coilAngle) * coilR;

        const bp = basePoints[i];
        this.spinePoints[i].set(
          lerp(bp.x, coilX, ease),
          lerp(bp.y, coilY, ease),
          lerp(bp.z, coilZ, ease)
        );
      }
    }

    // 2. VENOM STRIKE (Smooth C^1 continuous kinematic spring release - ZERO teleportation)
    else if (isStriking && this.action) {
      const u = this.action.t / this.action.duration; // 0 to 1

      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const reachFactor = Math.pow(1 - s, 1.25); // Anterior reaches, tail remains anchored
        let dx = 0;
        let dy = 0;
        let dz = 0;

        // Phase A: Wind-Up / Pre-Strike S-Tension (u in [0, 0.22])
        if (u < 0.22) {
          const p = u / 0.22;
          const curve = Math.sin(p * Math.PI * 0.5); // 0 -> 1 smoothly
          const tension = curve * curve; // C1 at 0
          dx = -0.32 * tension * reachFactor;
          dz = Math.sin(s * Math.PI * 3.2) * 0.32 * tension * reachFactor;
          dy = tension * 0.06 * reachFactor;
        }
        // Phase B: Explosive Lightning Lunge & Snap (u in [0.22, 0.58])
        else if (u < 0.58) {
          const l = (u - 0.22) / 0.36; // 0 -> 1
          const lungeReach = Math.sin(l * Math.PI); // 0 -> 1 -> 0

          // Smoothly continuous from -0.32 at l=0 to +1.65 at peak, to 0 at l=1
          const forwardX = lerp(-0.32 * (1 - l), 1.65, lungeReach);
          dx = forwardX * reachFactor;
          dy = Math.sin(l * Math.PI) * 0.34 * reachFactor;
          dz = Math.sin(s * Math.PI * 2.2) * 0.08 * (1 - l) * reachFactor;
        }
        // Phase C: Smooth Damped Recoil & Settle (u in [0.58, 1.0])
        else {
          const r = (u - 0.58) / 0.42; // 0 -> 1
          const damp = Math.sin(r * Math.PI) * (1 - r); // 0 -> peak -> 0 smoothly
          dx = -0.18 * damp * reachFactor;
          dy = damp * 0.04 * reachFactor;
          dz = Math.sin(s * Math.PI * 2.4) * 0.12 * damp * reachFactor;
        }

        const bp = basePoints[i];
        this.spinePoints[i].set(bp.x + dx, bp.y + dy, bp.z + dz);
      }
    }

    // 3. BASELINE (Idle Drift, Slither, or 3D Bark-Encircling Spine)
    if (this.customSpinePoints && this.customSpinePoints.length === N) {
      for (let i = 0; i < N; i++) {
        this.spinePoints[i].copy(this.customSpinePoints[i]);
      }
    } else if (!isCoiling && !isStriking) {
      for (let i = 0; i < N; i++) {
        this.spinePoints[i].copy(basePoints[i]);
      }
    }

    // Update Head Position & Tangent Alignment
    const pHead = this.spinePoints[0];
    const pNeck = this.spinePoints[1];
    this.headGroup.position.copy(pHead);

    const dir = pHead.clone().sub(pNeck).normalize();
    if (this.customSpineNormals && this.customSpineNormals.length > 0 && dir.lengthSq() > 1e-6) {
      const upRef = this.customSpineNormals[0].clone().normalize();
      const xAxis = dir.clone();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, upRef);
      if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
      else zAxis.normalize();
      const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
      const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
      this.headGroup.quaternion.setFromRotationMatrix(mat);
      if (Math.abs(this.jawGape) > 0.01) {
        this.headGroup.rotateZ(this.jawGape * 0.32);
      }
    } else {
      const yaw = Math.atan2(dir.z, dir.x);
      const pitch = -Math.asin(clamp01(dir.y));
      const threatTilt = pitch + this.jawGape * 0.32;
      this.headGroup.rotation.set(0, -yaw, threatTilt);
    }

    this.updateSpineMesh();
  }

  /**
   * Synchronizes 3D Tree Viper directly from live Aviary predator entity.
   */
  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      snakeState?: string;
      rattle?: boolean;
      climbPitch?: number;
      forward?: THREE.Vector3;
      normal?: THREE.Vector3;
      junctionBend?: { uOnBranch: number; trunkLocalDir: THREE.Vector3 };
      customSpinePoints?: THREE.Vector3[];
      customSpineNormals?: THREE.Vector3[];
    },
    dt: number
  ) {
    this.junctionBend = state.junctionBend;
    this.customSpinePoints = state.customSpinePoints;
    this.customSpineNormals = state.customSpineNormals;

    if (state.customSpinePoints && state.customSpinePoints.length === this.NUM_SPINE_NODES) {
      this.useExternalQuat = true;
      this.root.quaternion.identity();
      this.root.rotation.set(0, 0, 0);
    } else if (state.forward && state.normal && state.forward.lengthSq() > 1e-6 && state.normal.lengthSq() > 1e-6) {
      this.useExternalQuat = true;
      const xAxis = state.forward.clone().normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, state.normal);
      if (zAxis.lengthSq() > 1e-6) {
        zAxis.normalize();
        const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
        const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
        const targetQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
        this.root.quaternion.slerp(targetQuat, clamp01(dt * 9.5));
      }
    } else {
      this.useExternalQuat = false;
      this.root.rotation.order = 'YXZ';
      this.setYaw(state.dir > 0 ? 0 : Math.PI);
      if (state.climbPitch !== undefined) {
        const targetRoll = -(state.climbPitch);
        this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, targetRoll, clamp01(dt * 10));
      } else {
        this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, 0, clamp01(dt * 10));
      }
    }

    if (state.snakeState === 'strike') {
      if (!this.action || this.action.name !== 'strike') {
        this.trigger('strike');
      }
    } else if (state.snakeState === 'hide' || state.snakeState === 'coil_aim') {
      if (!this.action || this.action.name !== 'coil') {
        this.trigger('coil');
      }
    } else {
      const spd = clamp01(Math.hypot(state.vx, state.vy) / 95);
      this.setSpeed(spd > 0.05 ? spd : 0.4);
      if (this.action && (this.action.name === 'strike' || this.action.name === 'coil')) {
        this.action = undefined;
      }
    }

    this.update(dt);
  }
}
