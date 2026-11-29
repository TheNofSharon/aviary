import * as THREE from 'three';
import type { BranchDef, FoliageType, TreeDef } from './LevelDesignData';

export interface TreeStyleColors {
  barkDark: number;
  barkMid: number;
  barkLight: number;
  leafDark: number;
  leafMid: number;
  leafLight: number;
  leafRim: number;
}

export interface BuiltTree3DResult {
  group: THREE.Group;
  trunkCurve: THREE.CatmullRomCurve3;
  trunkRadiusAt: (u: number) => number;
  branchCurves: THREE.QuadraticBezierCurve3[];
  branchRadiusAt: (bIdx: number, u: number) => number;
  baseY: number;
  topY: number;
}

let cachedVolumetricLeafGeo: THREE.BufferGeometry | null = null;
let cachedPineNeedleBoughGeo: THREE.BufferGeometry | null = null;
let cachedCrystalShardGeo: THREE.BufferGeometry | null = null;
let cachedSakuraPetalGeo: THREE.BufferGeometry | null = null;

/**
 * High-resolution parametric 3D botanical leaf blade with:
 * - Smooth ovate/teardrop silhouette (16 length subdivisions × 12 width subdivisions)
 * - True lenticular cross-section: raised central midrib vein tapering smoothly to a sharp botanical leaf margin (zero blunt extruded side walls!)
 * - Subtle herringbone lateral veins, gentle V-cup, and S-curve drip-tip arch
 * - Rich internal vertex-color shading (deep forest petiole base -> vibrant mid-lamina -> warm sunlit tip)
 */
function getVolumetricLeafGeo(): THREE.BufferGeometry {
  if (cachedVolumetricLeafGeo) return cachedVolumetricLeafGeo;

  // 10x6 subdivisions keeps the leaf silhouette/arch/cup intact while cutting each blade
  // from 768 to 240 triangles; foliage is the heaviest part of the whole scene.
  const segU = 10; // along length (0 = petiole base -> 1 = pointed tip)
  const segV = 6; // across width (-1 = left margin -> 0 = midrib -> +1 = right margin)
  const verts: number[] = [];
  const cols: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(0.58, 0.68, 0.54);
  const cMid = new THREE.Color(0.88, 0.94, 0.82);
  const cTip = new THREE.Color(1.02, 1.04, 0.92);
  const cVein = new THREE.Color(0.96, 1.02, 0.78);
  const tmp = new THREE.Color();

  // Build upper and lower leaf cuticles meeting cleanly at the margin
  for (let side = 0; side < 2; side++) {
    const isTop = side === 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 .. 1
      // Ovate botanical leaf width profile: narrow petiole at u=0, widest at u=0.38, acuminate drip-tip at u=1
      const bladeU = THREE.MathUtils.clamp((u - 0.06) / 0.94, 0, 1);
      const widthProfile =
        u < 0.06
          ? 0.028
          : Math.sin(Math.pow(bladeU, 0.68) * Math.PI) * (1 - 0.18 * bladeU) * 0.36;

      // Graceful longitudinal arch + downward drip tip
      const archY = Math.sin(u * Math.PI * 0.86) * 0.11 - Math.pow(u, 2.3) * 0.13;

      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * 2 - 1; // -1 .. +1
        const absV = Math.abs(v);
        const x = v * widthProfile;
        const z = u;

        // Margin wave (subtle organic serration/undulation)
        const marginWave =
          u > 0.08 ? Math.sin(u * 22) * 0.012 * Math.pow(absV, 1.5) * Math.sin(bladeU * Math.PI) : 0;

        // Raised midrib along v=0 + herringbone lateral veins
        const midrib = 0.022 * Math.exp(-Math.pow(v / 0.16, 2)) * (1 - 0.65 * u);
        const latVein =
          u > 0.08
            ? 0.0075 *
              Math.pow(Math.max(0, Math.cos((u * 18 - absV * 5.5) * Math.PI)), 2) *
              (1 - absV * 0.7) *
              Math.sin(bladeU * Math.PI)
            : 0;

        // Lenticular thickness tapering to 0 at margins (|v|=1) and tip (u=1)
        const lenticular = 0.014 * (1 - v * v) * Math.sin(u * Math.PI);
        const cupY = Math.pow(absV, 1.45) * 0.052 * Math.sin(bladeU * Math.PI);

        const surfaceOffset = isTop
          ? lenticular + midrib + latVein
          : -lenticular * 0.6 - midrib * 0.5;

        const y = archY + cupY + marginWave + surfaceOffset;
        verts.push(x, y, z);

        // Smooth botanical vertex coloring (deep at stem, rich across lamina, highlighted along midrib & tip)
        tmp.copy(cBase).lerp(cMid, Math.min(1, u * 1.45)).lerp(cTip, Math.pow(u, 1.8) * 0.55);
        const veinMix = Math.exp(-Math.pow(v / 0.14, 2)) * (1 - u * 0.5) * 0.35;
        tmp.lerp(cVein, veinMix);
        if (!isTop) tmp.multiplyScalar(0.82);
        cols.push(tmp.r, tmp.g, tmp.b);
      }
    }
  }

  const rowStride = segV + 1;
  const sideStride = (segU + 1) * rowStride;
  for (let side = 0; side < 2; side++) {
    const base = side * sideStride;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = base + iu * rowStride + iv;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        if (side === 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  cachedVolumetricLeafGeo = g;
  return g;
}

function getPineNeedleBoughGeo(): THREE.BufferGeometry {
  if (cachedPineNeedleBoughGeo) return cachedPineNeedleBoughGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.14, 0.12, 0.22, 0.45, 0.16, 0.78);
  shape.lineTo(0.0, 1.0);
  shape.lineTo(-0.16, 0.78);
  shape.bezierCurveTo(-0.22, 0.45, -0.14, 0.12, 0, 0);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 12,
    steps: 1,
  });
  g.rotateX(Math.PI / 2);
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = THREE.MathUtils.clamp(z, 0, 1);
    const archY = Math.sin(u * Math.PI) * 0.08 + u * u * 0.09; // pine needles curve slightly upward at tips
    const ridge = 0.014 * Math.cos(x * 38);
    pos.setXYZ(i, x, y + archY + ridge, z);
    const shade = 0.72 + 0.35 * u;
    col[i * 3] = shade;
    col[i * 3 + 1] = shade;
    col[i * 3 + 2] = shade;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  cachedPineNeedleBoughGeo = g;
  return g;
}

function getCrystalShardGeo(): THREE.BufferGeometry {
  if (cachedCrystalShardGeo) return cachedCrystalShardGeo;
  const g = new THREE.ConeGeometry(0.22, 0.95, 6);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, 0.44);
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const u = THREE.MathUtils.clamp(pos.getZ(i), 0, 1);
    const s = 0.75 + 0.35 * u;
    col[i * 3] = s;
    col[i * 3 + 1] = s;
    col[i * 3 + 2] = s;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  cachedCrystalShardGeo = g;
  return g;
}

function getSakuraPetalGeo(): THREE.BufferGeometry {
  if (cachedSakuraPetalGeo) return cachedSakuraPetalGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.18, 0.12, 0.26, 0.55, 0.12, 0.88);
  shape.lineTo(0.03, 0.78); // classic sakura petal cleft notch
  shape.lineTo(-0.03, 0.78);
  shape.lineTo(-0.12, 0.88);
  shape.bezierCurveTo(-0.26, 0.55, -0.18, 0.12, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  cachedSakuraPetalGeo = g;
  return g;
}

export function colorizeBarkGeo3D(
  g: THREE.BufferGeometry,
  cDark: number,
  cMid: number,
  cLight: number,
  isBirch = false,
  isBasalt = false
) {
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const dark = new THREE.Color(cDark);
  const mid = new THREE.Color(cMid);
  const light = new THREE.Color(cLight);
  const birchLenticel = new THREE.Color(0x1e293b);
  const magma = new THREE.Color(0xf97316);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ridge = 0.5 + 0.5 * Math.sin(x * 8.5 + y * 5.2 + z * 8.0);
    const topLight = Math.max(0, Math.min(1, (y + 0.8) * 0.55 + (z + 0.6) * 0.55));
    tmp.copy(dark).lerp(mid, ridge).lerp(light, topLight * 0.68);

    if (isBirch) {
      const band = Math.sin(y * 19.0 + Math.sin(x * 6.0) * 1.5);
      if (band > 0.86) {
        tmp.lerp(birchLenticel, 0.78);
      }
    } else if (isBasalt) {
      const vein = Math.sin(x * 11.0 + y * 7.5) * Math.cos(z * 9.0);
      if (vein > 0.84) {
        tmp.lerp(magma, 0.75);
      }
    }

    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/**
 * Builds a lush, high-craft 3D botanical leaf spray cluster composed of overlapping
 * volumetric extruded 3D leaves with raised midrib veins, smooth normals, and 4-tone canopy shading.
 */
let sharedBarkMat: THREE.MeshStandardMaterial | null = null;
/** Bark colour is baked into vertex colours, so every trunk/branch can share one material (enables merging). */
function getBarkMat(): THREE.MeshStandardMaterial {
  return (sharedBarkMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
}

const leafMatCache = new Map<string, THREE.MeshStandardMaterial>();
/** Shared leaf materials: identical settings reuse one instance so static foliage can be merged per material. */
function getLeafMat(color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  let m = leafMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness, metalness });
    leafMatCache.set(key, m);
  }
  return m;
}

export function buildLeafSprayCluster3D(
  rxPx: number,
  ryPx: number,
  colors: TreeStyleColors,
  pxPerUnit: number,
  foliageType?: FoliageType,
  style?: string,
  seedOffset = 0
): THREE.Group {
  const grp = new THREE.Group();
  if (foliageType === 'none') return grp;

  const rx = rxPx / pxPerUnit;
  const ry = ryPx / pxPerUnit;
  const rz = Math.min(rx, ry) * 0.9;

  const isPine = foliageType === 'pine_needles' || style === 'pine';
  const isBlossom = foliageType === 'blossoms' || style === 'sakura';
  const isVine = foliageType === 'moss_vines' || style === 'mangrove' || style === 'kapok';
  const isBasalt = style === 'basalt' && (!foliageType || foliageType === 'default');

  const matDark = getLeafMat(colors.leafDark, 0.54, 0.02);
  const matMid = getLeafMat(colors.leafMid, 0.48, 0.03);
  const matLight = getLeafMat(colors.leafLight, 0.44, 0.04);
  const matRim = getLeafMat(colors.leafRim, 0.4, 0.05);

  const bladeGeo = isBasalt
    ? getCrystalShardGeo()
    : isPine
      ? getPineNeedleBoughGeo()
      : getVolumetricLeafGeo();

  // If this is a large crown canopy bough (rxPx > 68), compose it from 6 overlapping botanical sub-bouquets
  // so every individual leaf on the crown has the same crisp, proportional leaf size as the branch sprays!
  if (rxPx > 68 && !isBasalt) {
    const subBouquets: [number, number, number, number][] = [
      [0, 0.14, 0.08, 0.56],
      [-0.44, -0.06, 0.04, 0.5],
      [0.44, -0.06, 0.04, 0.5],
      [-0.24, 0.22, -0.1, 0.48],
      [0.24, 0.22, -0.1, 0.48],
      [0, -0.16, 0.14, 0.46],
    ];
    subBouquets.forEach(([ox, oy, oz, sc], idx) => {
      const sub = buildLeafSprayCluster3D(
        Math.min(62, rxPx * sc),
        Math.min(46, ryPx * sc),
        colors,
        pxPerUnit,
        foliageType,
        style,
        seedOffset * 11 + idx * 5 + 1
      );
      sub.position.set(ox * rx, oy * ry, oz * rz);
      grp.add(sub);
    });
    return grp;
  }

  // Layered botanical shingle arrangement (3 concentric tiers: lower shade skirt, middle fullness fan, upper sunlit rosette)
  const leafCount = isBasalt ? 16 : isPine ? 30 : 36;
  const goldenAngle = 2.3999632;

  for (let i = 0; i < leafCount; i++) {
    const t = i / (leafCount - 1); // 0 (bottom shade tier) -> 1 (top crown rosette)
    const theta = i * goldenAngle + seedOffset * 1.73;

    // Dome profile: broad umbrella spread in the middle, shingled inward at the crown apex
    const domeU = Math.pow(t, 0.78);
    const ringR = Math.sin(domeU * Math.PI * 0.86 + 0.22) * (1 - 0.18 * t);
    const dx = Math.cos(theta) * ringR;
    const dz = Math.sin(theta) * ringR;
    const dy = (domeU - 0.42) * 0.88;

    const mat =
      t > 0.8 ? matRim : t > 0.48 ? matLight : t > 0.2 ? matMid : matDark;

    const leaf = new THREE.Mesh(bladeGeo, mat);
    // Anchor leaf petiole inside the bough so blades shingle outward naturally like real tree foliage
    leaf.position.set(dx * rx * 0.42, dy * ry * 0.46, dz * rz * 0.42);

    const outYaw = Math.atan2(dx, dz);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = outYaw + Math.sin(i * 2.3 + seedOffset) * 0.14;
    // Pitch leaf slightly toward camera (+Z) & outward so the broad upper lamina faces the viewer instead of edge-on
    const camFacingBias = (dz + 1.0) * 0.14;
    leaf.rotation.x = isPine
      ? -0.05 - t * 0.22
      : 0.52 - domeU * 0.58 + camFacingBias + Math.cos(i * 1.7) * 0.06;
    leaf.rotation.z = Math.sin(i * 1.9 + seedOffset) * 0.16;

    const baseLeafUnit = Math.min(1.15, Math.max(0.55, Math.max(rx, ry) * 0.82));
    const bladeLen = (0.58 + (1 - t * 0.28) * 0.34) * baseLeafUnit;
    const bladeWid = bladeLen * (isBlossom ? 1.18 : isPine ? 0.88 : 1.12);
    leaf.scale.set(bladeWid, bladeLen * 0.75, bladeLen);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    grp.add(leaf);
  }

  // Sakura / Blossom clusters get sculpted 5-petal 3D cherry blossom flowers with golden stamens
  if (isBlossom) {
    const petalGeo = getSakuraPetalGeo();
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xfff1f2,
      emissive: 0xf472b6,
      emissiveIntensity: 0.12,
      roughness: 0.38,
    });
    const stamenMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const stamenGeo = new THREE.SphereGeometry(0.036, 8, 6);

    for (let f = 0; f < 6; f++) {
      const fa = f * goldenAngle + seedOffset + 0.5;
      const ft = 0.28 + (f / 6) * 0.62;
      const flowerGrp = new THREE.Group();
      const fx = Math.cos(fa) * rx * 0.68 * Math.sqrt(1 - ft * 0.35);
      const fy = (ft - 0.25) * ry * 0.76 + 0.06;
      const fz = Math.sin(fa) * rz * 0.68 + 0.12;
      flowerGrp.position.set(fx, fy, fz);
      flowerGrp.lookAt(fx * 1.8, fy + 0.6, fz + 0.9);

      const fScale = 0.14 * Math.max(0.75, Math.min(1.25, rx));
      for (let p = 0; p < 5; p++) {
        const pMesh = new THREE.Mesh(petalGeo, petalMat);
        pMesh.rotation.y = (p / 5) * Math.PI * 2;
        pMesh.rotation.x = -0.22;
        pMesh.scale.setScalar(fScale);
        flowerGrp.add(pMesh);
      }
      const center = new THREE.Mesh(stamenGeo, stamenMat);
      center.scale.setScalar(fScale * 5.2);
      flowerGrp.add(center);
      grp.add(flowerGrp);
    }
  }

  // Mangrove / Kapok / Moss-Vines get hanging 3D leaf-draped liana tendrils
  if (isVine) {
    const vineCount = 3;
    for (let v = 0; v < vineCount; v++) {
      const vx = ((v - 1) * 0.46 + Math.sin(seedOffset + v) * 0.12) * rx;
      const vz = Math.cos(seedOffset + v * 2.1) * 0.25 * rz - 0.1;
      const vineLen = ry * (0.95 + (v % 2) * 0.35);
      const vCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(vx, -ry * 0.12, vz),
        new THREE.Vector3(
          vx + Math.sin(v + seedOffset) * 0.08,
          -ry * 0.12 - vineLen * 0.5,
          vz + 0.04
        ),
        new THREE.Vector3(vx - Math.cos(v + seedOffset) * 0.06, -ry * 0.12 - vineLen, vz),
      ]);
      const vGeo = new THREE.TubeGeometry(vCurve, 10, 0.024, 6, false);
      const vMesh = new THREE.Mesh(
        vGeo,
        new THREE.MeshStandardMaterial({ color: colors.leafDark, roughness: 0.7 })
      );
      grp.add(vMesh);

      for (let vl = 1; vl <= 5; vl++) {
        const u = vl / 5.2;
        const pt = vCurve.getPointAt(u);
        const vLeaf = new THREE.Mesh(bladeGeo, vl % 2 === 0 ? matLight : matMid);
        vLeaf.position.copy(pt);
        vLeaf.rotation.set(0.55, (vl % 2 === 0 ? 1 : -1) * 1.15, 0);
        vLeaf.scale.setScalar(0.28 * Math.min(rx, 1.2));
        grp.add(vLeaf);
      }
    }
  }

  return grp;
}

/**
 * Builds a complete, organic 3D Tree with:
 * - Flared 3D root buttresses & furrowed bark trunk
 * - True 3D (X, Y, Z) branches sprouting around the 3D trunk cylinder at their azimuth angle
 * - Welded 3D bark socket collars so `u = 0` starts right on the outer trunk surface (zero trunk clipping for climbing animals!)
 * - Sub-branches & forked offshoot twigs carrying volumetric 3D leaf sprays behind/around the walkable boughs
 * - Y-fork 3D nest cradles under every nest spot
 */
export function buildProceduralTree3D(
  tree: TreeDef,
  cols: TreeStyleColors,
  getFoliageCols: (style: string, isBirch?: boolean, foliageType?: FoliageType) => TreeStyleColors,
  toWorld: (x: number, y: number, z?: number) => THREE.Vector3,
  pxPerUnit: number,
  screenW: number
): BuiltTree3DResult {
  const group = new THREE.Group();
  const tx = tree.trunkX;
  const baseY = tree.trunkY ?? 622;
  const topY = tree.topY ?? 185;
  const sc = tree.scale ?? 1.0;
  const girth = tree.trunkWidth ?? 1.0;
  const flareMult = tree.rootFlare ?? 1.0;
  const lean = tree.trunkLean ?? 0;
  const curveOffset = tree.trunkCurve ?? 0;
  const bw = 90 * sc * girth;
  const isBirchTree = tree.style === 'birch';
  const isBasaltTree = tree.style === 'basalt';

  const TRUNK_Z = -0.85;
  const pBot = toWorld(tx, baseY + 14, TRUNK_Z);
  const pMid1 = toWorld(
    tx + curveOffset * 0.55 + (tx < screenW / 2 ? 10 : -10),
    baseY - (baseY - topY) * 0.35,
    TRUNK_Z
  );
  const pMid2 = toWorld(
    tx + curveOffset * 0.85 + lean * 0.48 + (tx < screenW / 2 ? -6 : 6),
    baseY - (baseY - topY) * 0.7,
    TRUNK_Z
  );
  const pTop = toWorld(tx + lean, topY + 34, TRUNK_Z - 0.18);
  const trunkCurve = new THREE.CatmullRomCurve3([pBot, pMid1, pMid2, pTop]);

  const trunkRadiusAt = (u: number): number => {
    const clampedU = THREE.MathUtils.clamp(u, 0, 1);
    const rootFlare =
      clampedU < 0.24
        ? 1 + 0.58 * flareMult * Math.pow(1 - clampedU / 0.24, 2) * 0.85
        : 1;
    const crownTaper =
      clampedU > 0.8
        ? 1 - 0.62 * Math.pow((clampedU - 0.8) / 0.2, 1.35)
        : 1;
    const taper = (1 - 0.56 * Math.pow(clampedU, 0.85)) * rootFlare * crownTaper;
    return ((bw * 0.5) / pxPerUnit) * taper;
  };

  // 1. Main Sculpted Trunk Mesh
  const trunkSegs = 32;
  const radSegs = 22;
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, trunkSegs, 1, radSegs, false);
  const pos = trunkGeo.getAttribute('position');
  const centerPt = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = Math.min(1, Math.max(0, Math.floor(i / (radSegs + 1)) / trunkSegs));
    trunkCurve.getPointAt(u, centerPt);
    const vx = pos.getX(i) - centerPt.x;
    const vy = pos.getY(i) - centerPt.y;
    const vz = pos.getZ(i) - centerPt.z;
    const angle = Math.atan2(vz, vx);
    const baseR = trunkRadiusAt(u);
    const rootLobe =
      u < 0.24 ? 1 + 0.22 * flareMult * Math.pow(1 - u / 0.24, 2) * Math.cos(angle * 5) : 1;
    const barkGroove =
      1 + 0.055 * Math.sin(angle * 8 + u * 14) + 0.028 * Math.cos(angle * 13 - u * 9);
    const rWorld = baseR * rootLobe * barkGroove;
    pos.setXYZ(
      i,
      centerPt.x + vx * rWorld,
      centerPt.y + vy * rWorld,
      centerPt.z + vz * rWorld
    );
  }
  colorizeBarkGeo3D(trunkGeo, cols.barkDark, cols.barkMid, cols.barkLight, isBirchTree, isBasaltTree);
  trunkGeo.computeVertexNormals();
  const barkMat = getBarkMat();
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // 1b. Sculpted 3D Root Buttresses splaying into the soil
  const rootAngles = [-2.5, -1.65, -0.75, 0.15, 0.95, 2.05];
  for (let rIdx = 0; rIdx < rootAngles.length; rIdx++) {
    const ang = rootAngles[rIdx];
    const rStart = trunkCurve.getPointAt(0.16);
    const rad0 = trunkRadiusAt(0.16);
    const dirX = Math.cos(ang);
    const dirZ = Math.sin(ang);
    const spread = rad0 * (1.85 + (rIdx % 2) * 0.45) * Math.min(1.8, flareMult);
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rStart.x + dirX * rad0 * 0.45, rStart.y, rStart.z + dirZ * rad0 * 0.45),
      new THREE.Vector3(
        pBot.x + dirX * spread * 0.65,
        pBot.y + 0.22,
        pBot.z + dirZ * spread * 0.55
      ),
      new THREE.Vector3(
        pBot.x + dirX * spread,
        pBot.y - 0.12,
        pBot.z + dirZ * spread * 0.85
      ),
    ]);
    const rGeo = new THREE.TubeGeometry(rCurve, 12, 1, 10, false);
    const rPos = rGeo.getAttribute('position');
    const rC = new THREE.Vector3();
    for (let i = 0; i < rPos.count; i++) {
      const u = Math.min(1, Math.max(0, Math.floor(i / 11) / 12));
      rCurve.getPointAt(u, rC);
      const vx = rPos.getX(i) - rC.x;
      const vy = rPos.getY(i) - rC.y;
      const vz = rPos.getZ(i) - rC.z;
      const rr = rad0 * 0.46 * (1 - 0.68 * u);
      rPos.setXYZ(i, rC.x + vx * rr, rC.y + vy * rr, rC.z + vz * rr);
    }
    colorizeBarkGeo3D(rGeo, cols.barkDark, cols.barkMid, cols.barkLight, isBirchTree, isBasaltTree);
    rGeo.computeVertexNormals();
    const rootMesh = new THREE.Mesh(rGeo, barkMat);
    rootMesh.castShadow = true;
    rootMesh.receiveShadow = true;
    group.add(rootMesh);
  }

  // 1c. Crown Y-Fork Boughs (supporting the upper canopy)
  const crownDirections = tree.forkTrunk ? [-1, 1] : [tx < screenW / 2 ? -1 : 1];
  for (const dirFork of crownDirections) {
    const pForkBot = trunkCurve.getPointAt(0.62);
    const pForkMid = toWorld(
      tx + lean * 0.65 + dirFork * 52 * sc,
      baseY - (baseY - topY) * 0.82,
      TRUNK_Z - 0.15
    );
    const pForkTop = toWorld(
      tx + lean * 0.9 + dirFork * 95 * sc,
      topY + 22,
      TRUNK_Z - 0.25
    );
    const forkCurve = new THREE.CatmullRomCurve3([pForkBot, pForkMid, pForkTop]);
    const forkGeo = new THREE.TubeGeometry(forkCurve, 16, 1, 12, false);
    const forkPos = forkGeo.getAttribute('position');
    const forkCPt = new THREE.Vector3();
    for (let i = 0; i < forkPos.count; i++) {
      const u = Math.min(1, Math.max(0, Math.floor(i / 13) / 16));
      forkCurve.getPointAt(u, forkCPt);
      const vx = forkPos.getX(i) - forkCPt.x;
      const vy = forkPos.getY(i) - forkCPt.y;
      const vz = forkPos.getZ(i) - forkCPt.z;
      const rWorld = trunkRadiusAt(0.62) * (0.78 - 0.46 * u);
      forkPos.setXYZ(i, forkCPt.x + vx * rWorld, forkCPt.y + vy * rWorld, forkCPt.z + vz * rWorld);
    }
    colorizeBarkGeo3D(forkGeo, cols.barkDark, cols.barkMid, cols.barkLight, isBirchTree, isBasaltTree);
    forkGeo.computeVertexNormals();
    const forkMesh = new THREE.Mesh(forkGeo, barkMat);
    forkMesh.castShadow = true;
    forkMesh.receiveShadow = true;
    group.add(forkMesh);
  }

  // 2. Lush Layered 3D Leaf Crown Canopy (built from high-res volumetric 3D leaf rosettes!)
  const canX = tree.canopyX ?? tx + lean;
  const canY = tree.canopyY ?? topY + 18;
  const canR = (tree.canopyRadius ?? 182) * sc * (tree.leafDensity ?? 1.0);
  const crownBoughs: [number, number, number, number, number, number][] = [
    [canX, canY - 12, canR * 0.74, canR * 0.5, TRUNK_Z - 0.95, 1],
    [canX - canR * 0.54, canY + 26, canR * 0.6, canR * 0.44, TRUNK_Z - 0.7, 2],
    [canX + canR * 0.54, canY + 26, canR * 0.6, canR * 0.44, TRUNK_Z - 0.7, 3],
    [canX - canR * 0.28, canY - 26, canR * 0.64, canR * 0.46, TRUNK_Z - 0.45, 4],
    [canX + canR * 0.28, canY - 26, canR * 0.64, canR * 0.46, TRUNK_Z - 0.45, 5],
    [canX, canY + 16, canR * 0.56, canR * 0.4, TRUNK_Z - 0.3, 6],
  ];
  for (const [cx, cy, rx, ry, cz, seed] of crownBoughs) {
    const spray = buildLeafSprayCluster3D(rx, ry, cols, pxPerUnit, undefined, tree.style, seed);
    spray.position.copy(toWorld(cx, cy, cz));
    group.add(spray);
  }

  // 3. True 3D (X, Y, Z) Hierarchical Branches, Welded Collars, Sub-Branches & Nest Cradles
  const spanY = Math.max(40, baseY + 14 - topY);
  const branchCurveMap = new Map<number, THREE.QuadraticBezierCurve3>();
  const branchCollarEmbedMap = new Map<number, THREE.Vector3>();

  // Deterministic 3D Z-reach defaults when `b.depth` is not explicitly set so every branch has genuine 3D X-Z angle
  const defaultZReachPattern = [0.52, -0.38, 0.68, -0.48, 0.34, -0.26, 0.58];

  const getCurveForBranch = (idx: number): THREE.QuadraticBezierCurve3 => {
    if (branchCurveMap.has(idx)) return branchCurveMap.get(idx)!;
    const curB = tree.branches[idx];
    const zReach =
      curB.depth !== undefined && Math.abs(curB.depth) > 0.01
        ? curB.depth
        : defaultZReachPattern[idx % defaultZReachPattern.length];
    const endZ = TRUNK_Z + zReach;
    const endPt = toWorld(curB.x, curB.y + 8, endZ);
    let startPt: THREE.Vector3;

    if (
      curB.parentBranchIndex !== undefined &&
      curB.parentBranchIndex !== idx &&
      tree.branches[curB.parentBranchIndex]
    ) {
      const parentCurve = getCurveForBranch(curB.parentBranchIndex);
      const t = Math.min(0.92, Math.max(0.12, curB.tSocket ?? 0.58));
      const parentCenter = parentCurve.getPointAt(t);
      const pW =
        tree.branches[curB.parentBranchIndex].startW +
        (tree.branches[curB.parentBranchIndex].endW -
          tree.branches[curB.parentBranchIndex].startW) *
          t;
      const pRad = (pW * 0.54) / pxPerUnit;
      const dirXZ = new THREE.Vector2(endPt.x - parentCenter.x, endPt.z - parentCenter.z);
      if (dirXZ.lengthSq() < 1e-5) dirXZ.set(1, 0.3);
      dirXZ.normalize();
      // Start walkable sub-branch curve on the parent branch outer surface
      startPt = new THREE.Vector3(
        parentCenter.x + dirXZ.x * pRad * 0.72,
        parentCenter.y,
        parentCenter.z + dirXZ.y * pRad * 0.72
      );
      branchCollarEmbedMap.set(idx, parentCenter.clone());
    } else {
      // Snap start socket to the outer 3D cylindrical surface of the trunk along the branch's 3D (X, Z) azimuth!
      const uTrunk = THREE.MathUtils.clamp((baseY + 14 - curB.from[1]) / spanY, 0.05, 0.95);
      const trunkCenter = trunkCurve.getPointAt(uTrunk);
      const tRad = trunkRadiusAt(uTrunk);
      const dirXZ = new THREE.Vector2(endPt.x - trunkCenter.x, endPt.z - trunkCenter.z);
      if (dirXZ.lengthSq() < 1e-5) dirXZ.set(endPt.x >= trunkCenter.x ? 1 : -1, 0.25);
      dirXZ.normalize();

      // Walkable branch curve (u = 0) starts right on the outer 3D trunk surface so animals never clip inside the trunk!
      startPt = new THREE.Vector3(
        trunkCenter.x + dirXZ.x * tRad * 0.9,
        trunkCenter.y,
        trunkCenter.z + dirXZ.y * tRad * 0.9
      );
      // Deep root anchor inside trunk for the welded 3D bark socket collar
      branchCollarEmbedMap.set(
        idx,
        new THREE.Vector3(
          trunkCenter.x + dirXZ.x * tRad * 0.25,
          trunkCenter.y - tRad * 0.08,
          trunkCenter.z + dirXZ.y * tRad * 0.25
        )
      );
    }

    const dx = endPt.x - startPt.x;
    const dy = endPt.y - startPt.y;
    const len = Math.hypot(dx, dy) || 0.01;
    const cOffWorld = ((curB.curve ?? 0) / pxPerUnit) * 0.85;
    const midPt = new THREE.Vector3(
      (startPt.x + endPt.x) * 0.5 - (dy / len) * cOffWorld,
      (startPt.y + endPt.y) * 0.5 + 10 / pxPerUnit + (dx / len) * cOffWorld,
      startPt.z + (endPt.z - startPt.z) * 0.58
    );

    const curve = new THREE.QuadraticBezierCurve3(startPt, midPt, endPt);
    branchCurveMap.set(idx, curve);
    return curve;
  };

  const branchCurves: THREE.QuadraticBezierCurve3[] = [];
  const branchRadii: Array<{ startW: number; endW: number }> = [];

  const branchRadiusAt = (bIdx: number, u: number): number => {
    const br = branchRadii[bIdx];
    if (!br) return 0.14;
    const clampedU = THREE.MathUtils.clamp(u, 0, 1);
    const collarFlare = clampedU < 0.14 ? 1 + 0.28 * Math.pow(1 - clampedU / 0.14, 2) : 1;
    const wPx = br.startW + (br.endW - br.startW) * clampedU;
    return ((wPx * 0.54) / pxPerUnit) * collarFlare;
  };

  for (let bIdx = 0; bIdx < tree.branches.length; bIdx++) {
    const b = tree.branches[bIdx];
    const curve = getCurveForBranch(bIdx);
    branchCurves.push(curve);
    branchRadii.push({ startW: b.startW, endW: b.endW });

    const foliageType = b.foliageType ?? (b.leaves === false ? 'none' : 'default');
    const bCols = getFoliageCols(tree.style, b.isBirch, foliageType);
    const isBirchB = Boolean(b.isBirch || isBirchTree);
    const bMat = getBarkMat();

    // 3a. Welded 3D Bark Socket Collar bridging trunk/parent interior to u = 0
    const embedPt = branchCollarEmbedMap.get(bIdx);
    if (embedPt) {
      const collarEnd = curve.getPointAt(0.12);
      const collarCurve = new THREE.LineCurve3(embedPt, collarEnd);
      const cGeo = new THREE.TubeGeometry(collarCurve, 6, 1, 12, false);
      const cPos = cGeo.getAttribute('position');
      const cCenter = new THREE.Vector3();
      const r0 = branchRadiusAt(bIdx, 0) * 1.28;
      const r1 = branchRadiusAt(bIdx, 0.12);
      for (let i = 0; i < cPos.count; i++) {
        const u = Math.min(1, Math.max(0, Math.floor(i / 13) / 6));
        collarCurve.getPointAt(u, cCenter);
        const vx = cPos.getX(i) - cCenter.x;
        const vy = cPos.getY(i) - cCenter.y;
        const vz = cPos.getZ(i) - cCenter.z;
        const rr = r0 + (r1 - r0) * u;
        cPos.setXYZ(i, cCenter.x + vx * rr, cCenter.y + vy * rr, cCenter.z + vz * rr);
      }
      colorizeBarkGeo3D(cGeo, bCols.barkDark, bCols.barkMid, bCols.barkLight, isBirchB, isBasaltTree);
      cGeo.computeVertexNormals();
      const collarMesh = new THREE.Mesh(cGeo, bMat);
      collarMesh.castShadow = true;
      collarMesh.receiveShadow = true;
      group.add(collarMesh);
    }

    // 3b. Main 3D Branch Tube (u = 0 on outer trunk bark -> u = 1 at 3D X-Z tip)
    const segs = 24;
    const rSegs = 14;
    const bGeo = new THREE.TubeGeometry(curve, segs, 1, rSegs, false);
    const bPos = bGeo.getAttribute('position');
    const cPt = new THREE.Vector3();
    for (let i = 0; i < bPos.count; i++) {
      const u = Math.min(1, Math.max(0, Math.floor(i / (rSegs + 1)) / segs));
      curve.getPointAt(u, cPt);
      const vx = bPos.getX(i) - cPt.x;
      const vy = bPos.getY(i) - cPt.y;
      const vz = bPos.getZ(i) - cPt.z;
      const angle = Math.atan2(vz, vx);
      const bark = 1 + 0.045 * Math.sin(angle * 7 + u * 12);
      const rWorld = branchRadiusAt(bIdx, u) * bark;
      bPos.setXYZ(i, cPt.x + vx * rWorld, cPt.y + vy * rWorld, cPt.z + vz * rWorld);
    }
    colorizeBarkGeo3D(bGeo, bCols.barkDark, bCols.barkMid, bCols.barkLight, isBirchB, isBasaltTree);
    bGeo.computeVertexNormals();
    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    // 3c. Secondary forked offshoot twigs carrying volumetric 3D leaf sprays
    const subCount = b.subBranchCount ?? 2;
    const fScale = b.foliageScale ?? 1.0;

    for (let sIdx = 0; sIdx < subCount; sIdx++) {
      const uTwig = 0.44 + (sIdx / Math.max(1, subCount)) * 0.42;
      const twigStart = curve.getPointAt(uTwig);
      const tan = curve.getTangentAt(uTwig).normalize();
      const side = sIdx % 2 === 0 ? 1 : -1;
      const twigLen = (0.68 + (sIdx % 2) * 0.24) * sc;
      // Twigs sprout outward/downward/backward so the top walking spine of the branch is 100% clear!
      const twigEnd = new THREE.Vector3(
        twigStart.x + tan.x * twigLen * 0.85,
        twigStart.y - (0.14 + (sIdx % 2) * 0.12) * twigLen,
        twigStart.z + tan.z * twigLen * 0.65 - 0.34 - (sIdx % 2) * 0.16
      );
      const twigMid = new THREE.Vector3(
        (twigStart.x + twigEnd.x) * 0.5,
        (twigStart.y + twigEnd.y) * 0.5 + side * 0.05,
        (twigStart.z + twigEnd.z) * 0.5
      );
      const twigCurve = new THREE.QuadraticBezierCurve3(twigStart, twigMid, twigEnd);
      const tGeo = new THREE.TubeGeometry(twigCurve, 10, 1, 8, false);
      const tPos = tGeo.getAttribute('position');
      const tC = new THREE.Vector3();
      const baseTwigR = branchRadiusAt(bIdx, uTwig) * 0.58;
      for (let i = 0; i < tPos.count; i++) {
        const u = Math.min(1, Math.max(0, Math.floor(i / 9) / 10));
        twigCurve.getPointAt(u, tC);
        const vx = tPos.getX(i) - tC.x;
        const vy = tPos.getY(i) - tC.y;
        const vz = tPos.getZ(i) - tC.z;
        const rr = baseTwigR * (1 - 0.58 * u);
        tPos.setXYZ(i, tC.x + vx * rr, tC.y + vy * rr, tC.z + vz * rr);
      }
      colorizeBarkGeo3D(tGeo, bCols.barkDark, bCols.barkMid, bCols.barkLight, isBirchB, isBasaltTree);
      tGeo.computeVertexNormals();
      const twigMesh = new THREE.Mesh(tGeo, bMat);
      twigMesh.castShadow = true;
      twigMesh.receiveShadow = true;
      group.add(twigMesh);

      if (b.leaves !== false && foliageType !== 'none') {
        const twigSpray = buildLeafSprayCluster3D(
          42 * fScale,
          30 * fScale,
          bCols,
          pxPerUnit,
          foliageType,
          tree.style,
          bIdx * 7 + sIdx + 10
        );
        twigSpray.position.copy(twigEnd);
        group.add(twigSpray);
      }
    }

    // Tip fork & terminal leaf spray (extended along 3D branch tangent & slightly below/behind perch so birds stand on clear wood!)
    const pEnd = curve.getPointAt(1);
    const endTan = curve.getTangentAt(1).normalize();
    const tipTwigEnd = pEnd
      .clone()
      .add(new THREE.Vector3(endTan.x * 0.42, endTan.y * 0.22 - 0.08, endTan.z * 0.35 - 0.28));
    const tipTwigCurve = new THREE.LineCurve3(pEnd, tipTwigEnd);
    const tipTwigGeo = new THREE.TubeGeometry(
      tipTwigCurve,
      6,
      branchRadiusAt(bIdx, 1) * 0.65,
      8,
      false
    );
    colorizeBarkGeo3D(tipTwigGeo, bCols.barkDark, bCols.barkMid, bCols.barkLight, isBirchB, isBasaltTree);
    tipTwigGeo.computeVertexNormals();
    group.add(new THREE.Mesh(tipTwigGeo, bMat));

    if (b.leaves !== false && foliageType !== 'none') {
      const tipSpray = buildLeafSprayCluster3D(
        50 * fScale,
        36 * fScale,
        bCols,
        pxPerUnit,
        foliageType,
        tree.style,
        bIdx * 13 + 1
      );
      tipSpray.position.copy(tipTwigEnd);
      group.add(tipSpray);
    }

    // 3d. Sculpted 3D Y-Fork Nest Cradle right under the nest spot!
    if (b.nest) {
      const nx = b.nestX ?? b.x;
      const ny = b.nestY ?? b.y;
      const nestTarget = toWorld(nx, ny + 8, pEnd.z);
      let bestU = 0.88;
      let bestDist = Infinity;
      const samplePt = new THREE.Vector3();
      for (let s = 2; s <= 20; s++) {
        const u = s / 20;
        curve.getPointAt(u, samplePt);
        const d = Math.hypot(samplePt.x - nestTarget.x, samplePt.y - nestTarget.y);
        if (d < bestDist) {
          bestDist = d;
          bestU = u;
        }
      }
      const cradleCenter = curve.getPointAt(bestU);
      const rAtNest = branchRadiusAt(bIdx, bestU);
      for (const zSide of [-1, 1] as const) {
        const cForkCurve = new THREE.QuadraticBezierCurve3(
          cradleCenter.clone().add(new THREE.Vector3(-0.18, -rAtNest * 0.2, 0)),
          cradleCenter.clone().add(new THREE.Vector3(0, rAtNest * 0.85, zSide * 0.24)),
          cradleCenter.clone().add(new THREE.Vector3(0.22, rAtNest * 1.15, zSide * 0.28))
        );
        const cfGeo = new THREE.TubeGeometry(cForkCurve, 8, rAtNest * 0.36, 7, false);
        colorizeBarkGeo3D(cfGeo, bCols.barkDark, bCols.barkMid, bCols.barkLight, isBirchB, isBasaltTree);
        cfGeo.computeVertexNormals();
        const cfMesh = new THREE.Mesh(cfGeo, bMat);
        cfMesh.castShadow = true;
        group.add(cfMesh);
      }
    }
  }

  return {
    group,
    trunkCurve,
    trunkRadiusAt,
    branchCurves,
    branchRadiusAt,
    baseY,
    topY,
  };
}
