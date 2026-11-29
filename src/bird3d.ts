// @ts-nocheck
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const SONGBIRD_PALETTE = {
    back: 0x13b9a5,
    crown: 0x0a8f86,
    belly: 0xffdf8a,
    wing: 0xf47a34,
    wingTip: 0x7a2a12,
    beak: 0xffa31a,
    beakTip: 0xffd98a,
    cheek: 0xff8fa3,
    leg: 0xf5a03f,
};
export const SPECIES_PALETTES = {
    sparrow: SONGBIRD_PALETTE,
    s0: {
        back: 0x2dd4bf,
        crown: 0x14b8a6,
        belly: 0xffe89e,
        wing: 0xfb923c,
        wingTip: 0x9a3412,
        beak: 0xffb732,
        beakTip: 0xffe6a3,
        cheek: 0xff9eb5,
        leg: 0xf5a03f,
    },
    s1: {
        back: 0x14b8a6,
        crown: 0x0d9488,
        belly: 0xffdf8a,
        wing: 0xf47a34,
        wingTip: 0x7a2a12,
        beak: 0xffa31a,
        beakTip: 0xffd98a,
        cheek: 0xff8fa3,
        leg: 0xf5a03f,
    },
    s2: SONGBIRD_PALETTE,
    s3: {
        back: 0x00cbb5,
        crown: 0x0a8f86,
        belly: 0xffe066,
        wing: 0xff7b1a,
        wingTip: 0x7c2d12,
        beak: 0xffaa00,
        beakTip: 0xffe599,
        cheek: 0xff8fa3,
        leg: 0xf59e0b,
    },
    canary: {
        back: 0xfacc15,
        crown: 0xeab308,
        belly: 0xfef08a,
        wing: 0xf59e0b,
        wingTip: 0x92400e,
        beak: 0xf97316,
        beakTip: 0xfed7aa,
        cheek: 0xfb7185,
        leg: 0xf97316,
    },
    mama: {
        back: 0xf472b6,
        crown: 0xdb2777,
        belly: 0xfff1f2,
        wing: 0xe11d48,
        wingTip: 0x881337,
        beak: 0xfbbf24,
        beakTip: 0xfef08a,
        cheek: 0xfda4af,
        leg: 0xf43f5e,
    },
    nightingale: {
        back: 0x8b5cf6,
        crown: 0x6d28d9,
        belly: 0xf5f3ff,
        wing: 0x7c3aed,
        wingTip: 0x2e1065,
        beak: 0xfbbf24,
        beakTip: 0xfde68a,
        cheek: 0xf472b6,
        leg: 0xd97706,
    },
    piranha_finch: {
        back: 0x475569,
        crown: 0x1e293b,
        belly: 0xfef3c7,
        wing: 0x334155,
        wingTip: 0x0f172a,
        beak: 0xfbbf24,
        beakTip: 0x1e293b,
        cheek: 0xe2e8f0,
        leg: 0xeab308,
    },
    falcon: {
        back: 0x475569,
        crown: 0x1e293b,
        belly: 0xfef3c7,
        wing: 0x334155,
        wingTip: 0x0f172a,
        beak: 0xfbbf24,
        beakTip: 0x1e293b,
        cheek: 0xe2e8f0,
        leg: 0xeab308,
    },
    forest_falcon: {
        back: 0x2b3a4a,
        crown: 0x16202a,
        belly: 0xfef3c7,
        wing: 0x1e293b,
        wingTip: 0x0f172a,
        beak: 0xf59e0b,
        beakTip: 0x1e293b,
        cheek: 0xd97706,
        leg: 0xeab308,
    },
    phoenix: {
        back: 0xef4444,
        crown: 0xb91c1c,
        belly: 0xfde047,
        wing: 0xf97316,
        wingTip: 0xfef08a,
        beak: 0xfacc15,
        beakTip: 0xffffff,
        cheek: 0xfbbf24,
        leg: 0xf59e0b,
    },
    owl: {
        back: 0x854d0e,
        crown: 0x451a03,
        belly: 0xfef3c7,
        wing: 0x713f12,
        wingTip: 0x271408,
        beak: 0xd97706,
        beakTip: 0x451a03,
        cheek: 0xfde68a,
        leg: 0xb45309,
    },
    toucan: {
        back: 0x0a0a0e,
        crown: 0x0a0a0e,
        belly: 0xffffff,
        wing: 0x0e0e14,
        wingTip: 0x08080c,
        beak: 0xff6f00,
        beakTip: 0x0a0a0e,
        cheek: 0xff9e00,
        leg: 0x47789e,
    },
    hummingbird: {
        back: 0x10b981,
        crown: 0x047857,
        belly: 0xecfdf5,
        wing: 0x6366f1,
        wingTip: 0x312e81,
        beak: 0x1e293b,
        beakTip: 0x0f172a,
        cheek: 0xf43f5e,
        leg: 0x334155,
    },
    pelican: {
        back: 0xe2e8f0,
        crown: 0xcbd5e1,
        belly: 0xffffff,
        wing: 0x94a3b8,
        wingTip: 0x334155,
        beak: 0xf97316,
        beakTip: 0xfacc15,
        cheek: 0xfda4af,
        leg: 0xf97316,
    },
    penguin: {
        back: 0x1e293b,
        crown: 0x0f172a,
        belly: 0xf8fafc,
        wing: 0x0f172a,
        wingTip: 0x020617,
        beak: 0xf97316,
        beakTip: 0xfbbf24,
        cheek: 0xfda4af,
        leg: 0xf97316,
    },
    hawk: {
        back: 0x6b4226,
        crown: 0x3e2412,
        belly: 0xe8dcc8,
        wing: 0x4a2c18,
        wingTip: 0x1c0f06,
        beak: 0xfacc15,
        beakTip: 0x1e293b,
        cheek: 0xd6c4b0,
        leg: 0xeab308,
    },
    crow: {
        back: 0x1e1b2e,
        crown: 0x0f0d1a,
        belly: 0x312e43,
        wing: 0x252136,
        wingTip: 0x09080d,
        beak: 0x64748b,
        beakTip: 0x1e293b,
        cheek: 0x475569,
        leg: 0x334155,
    },
    tree_creeper: {
        back: 0x6d4c41,
        crown: 0x4e342e,
        belly: 0xf5ebe0,
        wing: 0x5d4037,
        wingTip: 0x3e2723,
        beak: 0x8d6e63,
        beakTip: 0x3e2723,
        cheek: 0xd7ccc8,
        leg: 0x795548,
    },
    infiltrator: {
        back: 0xe67e22,
        crown: 0xd35400,
        belly: 0xfdebd0,
        wing: 0xb9770e,
        wingTip: 0x784212,
        beak: 0xf4d03f,
        beakTip: 0xd35400,
        cheek: 0xfad7a0,
        leg: 0xe67e22,
    },
    vulture: {
        back: 0x3f2e21,
        crown: 0xe11d48,
        belly: 0x785a46,
        wing: 0x291d15,
        wingTip: 0x0c0907,
        beak: 0xfef08a,
        beakTip: 0x78350f,
        cheek: 0xf43f5e,
        leg: 0x9ca3af,
    },
    bat: {
        back: 0x4c1d95,
        crown: 0x2e1065,
        belly: 0x6d28d9,
        wing: 0x3b0764,
        wingTip: 0x140326,
        beak: 0xef4444,
        beakTip: 0xffffff,
        cheek: 0xf43f5e,
        leg: 0x4c1d95,
    },
    wyvern: {
        back: 0x7f1d1d,
        crown: 0x450a0a,
        belly: 0xf97316,
        wing: 0x991b1b,
        wingTip: 0x1c0606,
        beak: 0xfacc15,
        beakTip: 0x450a0a,
        cheek: 0xef4444,
        leg: 0x7f1d1d,
    },
};
export function getSpeciesPalette(speciesKey, stage = 2) {
    if (speciesKey === 'sparrow') {
        if (stage === 0)
            return SPECIES_PALETTES.s0;
        if (stage === 1)
            return SPECIES_PALETTES.s1;
        if (stage === 3)
            return SPECIES_PALETTES.s3;
    }
    return SPECIES_PALETTES[speciesKey] ?? SONGBIRD_PALETTE;
}
// ------------------------------------------------------------------ helpers
const C = (h) => new THREE.Color(h);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
};
const ramp = (t, a, b) => sstep(a, b, t);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
};
function catmull(a, b, c, d, t) {
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}
function sampleKeys(keys, u) {
    const n = keys.length - 1;
    const f = Math.min(n - 1e-6, Math.max(0, u * n));
    const i = Math.floor(f);
    const t = f - i;
    return catmull(keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(n, i + 2)], t);
}
class Spring {
    k;
    d;
    x = 0;
    v = 0;
    constructor(k = 90, d = 12) {
        this.k = k;
        this.d = d;
    }
    step(target, dt) {
        const n = Math.max(1, Math.ceil(dt / 0.008));
        const h = dt / n;
        for (let i = 0; i < n; i++) {
            const a = this.k * (target - this.x) - this.d * this.v;
            this.v += a * h;
            this.x += this.v * h;
        }
        return this.x;
    }
}
const featherMat = (rough = 0.8) => new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rough,
    metalness: 0,
});
const solid = (color, rough = 0.5, extra: any = {}) => {
    const { sheen, sheenRoughness, sheenColor, clearcoat, clearcoatRoughness, ...rest } = extra || {};
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...rest });
};
function shadow(o, cast = true, recv = true) {
    o.traverse((m) => {
        if (m.isMesh) {
            m.castShadow = cast;
            m.receiveShadow = recv;
        }
    });
    return o;
}
function colorize(geo, fn) {
    const pos = geo.getAttribute('position');
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
        const c = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
        arr[i * 3] = c.r;
        arr[i * 3 + 1] = c.g;
        arr[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}
const geoCache = new Map();
function cachedGeo(key, build) {
    let g = geoCache.get(key);
    if (!g) {
        if (typeof build !== 'function') {
            console.warn(`cachedGeo: missing builder for ${key}`);
            return new THREE.BufferGeometry();
        }
        g = build();
        geoCache.set(key, g);
    }
    return g;
}
// ------------------------------------------------------------ body geometry
const BODY_SPINE = [
    new THREE.Vector3(-1.95, 1.35, 0),
    new THREE.Vector3(-1.2, 1.5, 0),
    new THREE.Vector3(-0.35, 1.62, 0),
    new THREE.Vector3(0.35, 1.82, 0),
    new THREE.Vector3(0.85, 2.05, 0),
];
const BODY_R = [0.02, 0.2, 0.5, 0.8, 0.95, 1.0, 0.96, 0.84, 0.6];
function buildBodyGeometry(p, toucan = false) {
    return cachedGeo(`body_${p.back}_${p.belly}_${p.wing}_${toucan}`, () => {
        const N = 20;
        const M = 16;
        const spine = new THREE.CatmullRomCurve3(BODY_SPINE);
        const pos = [];
        const col = [];
        const idx = [];
        const cBack = C(p.back);
        const cBelly = C(p.belly);
        const cWing = C(p.wing);
        const tmp = new THREE.Color();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const P = spine.getPointAt(u);
            const T = spine.getTangentAt(u);
            const nx = -T.y;
            const ny = T.x;
            const capA = u < 0.1 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.1, 2))) : 1;
            const capB = u > 0.9 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.9) / 0.1, 2))) : 1;
            const r = sampleKeys(BODY_R, u) * capA * capB;
            for (let j = 0; j < M; j++) {
                const th = (j / M) * Math.PI * 2;
                const a = Math.cos(th);
                const b = Math.sin(th);
                const fy = a > 0 ? 0.97 : 1.1;
                const fz = 0.93;
                const tri = 1 - Math.abs((((u * 62 + (j & 1) * 0.5) % 1) * 2) - 1);
                const rr = r * (1 + 0.011 * tri);
                pos.push(P.x + nx * rr * a * fy, P.y + ny * rr * a * fy, rr * b * fz);
                const thresh = 0.12 + 0.5 * sstep(0.55, 0.95, u);
                const wb = sstep(thresh, thresh - 0.55, a);
                tmp.copy(cBack).lerp(cBelly, wb);
                tmp.lerp(cWing, 0.55 * (1 - sstep(0.0, 0.32, u)) * (1 - wb));
                if (toucan) {
                    // Jet-black plumage, creamy-yellow chest bib, and the toucan's signature crimson undertail coverts
                    tmp.copy(cBack);
                    tmp.lerp(cBelly, wb * sstep(0.8, 0.93, u));
                    tmp.lerp(new THREE.Color(0xe11d2e), wb * (1 - sstep(0.1, 0.24, u)));
                    tmp.lerp(new THREE.Color(0x3a3a48), 0.22 * (1 - wb) * sstep(0.2, 0.7, u));
                }
                tmp.multiplyScalar(0.95 + 0.07 * hash(i, j) + 0.04 * a);
                col.push(tmp.r, tmp.g, tmp.b);
            }
        }
        for (let i = 0; i < N; i++) {
            for (let j = 0; j < M; j++) {
                const a = i * M + j;
                const b = i * M + ((j + 1) % M);
                const c = (i + 1) * M + j;
                const d = (i + 1) * M + ((j + 1) % M);
                idx.push(a, b, c, b, d, c);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    });
}
// ------------------------------------------------------------- head geometry
const HEAD_R = 0.86;
function headShape(x, y, z, out = new THREE.Vector3()) {
    const hx = x * 0.9;
    const hy = y > 0 ? y * 0.85 : y * 0.76;
    const cheek = sstep(0.25, -0.35, y) * sstep(-0.6, 0.25, x);
    const hz = z * 0.9 * (1 + 0.15 * cheek);
    return out.set(hx * HEAD_R, hy * HEAD_R, hz * HEAD_R);
}
function buildHeadGeometry(p, toucan = false) {
    return cachedGeo(`head_${p.back}_${p.crown}_${p.belly}_${p.cheek}_${toucan}`, () => {
        const g = new THREE.SphereGeometry(1, 18, 14);
        const pos = g.getAttribute('position');
        const cBack = C(p.back);
        const cCrown = C(p.crown);
        const cBelly = C(p.belly);
        const cCheek = C(p.cheek);
        const col = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            if (toucan) {
                toucanHeadShape(x, y, z, v);
            }
            else {
                headShape(x, y, z, v);
            }
            pos.setXYZ(i, v.x, v.y, v.z);
            if (toucan) {
                tmp.setHex(0x121216);
                // Crisp pure ivory-yellow bib on face, chin, and cheeks
                const faceBib = Math.max(sstep(-0.02, -0.48, y) * sstep(-0.25, 0.55, x), sstep(0.32, 0.82, x) * sstep(0.22, -0.38, y));
                const cheekPatch = Math.exp(-Math.pow((x - 0.26) / 0.38, 2) - Math.pow((y + 0.08) / 0.34, 2)) * sstep(0.25, 0.85, Math.abs(z));
                const bib = clamp01(Math.max(faceBib, cheekPatch * 1.25));
                tmp.lerp(new THREE.Color(0xfff7c4), bib);
                // Red transition band at lower throat collar
                const redBand = sstep(-0.38, -0.52, y) * (1 - sstep(-0.52, -0.65, y)) * sstep(-0.15, 0.55, x);
                tmp.lerp(new THREE.Color(0xdc2626), redBand * 0.92);
            }
            else {
                tmp.copy(cBack).lerp(cCrown, sstep(0.3, 0.85, y) * 0.9);
                const wb = Math.max(sstep(-0.05, -0.55, y), sstep(0.6, 0.92, x) * sstep(0.2, -0.25, y) * 0.9);
                tmp.lerp(cBelly, wb);
                const blush = Math.exp(-(Math.pow((x - 0.38) / 0.3, 2) + Math.pow((y + 0.06) / 0.2, 2))) * sstep(0.4, 0.85, Math.abs(z));
                tmp.lerp(cCheek, blush * 0.9);
            }
            tmp.multiplyScalar(0.96 + 0.06 * hash(i, 3));
            col[i * 3] = tmp.r;
            col[i * 3 + 1] = tmp.g;
            col[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
    });
}
// ------------------------------------------------------------ beak geometry
function buildBeakGeometry(len, base, p, upper, hooked = false) {
    return cachedGeo(`beak_${len.toFixed(2)}_${base.toFixed(2)}_${p.beak}_${p.beakTip}_${upper}_${hooked}`, () => {
        const pts = [];
        const S = 12;
        for (let i = 0; i <= S; i++) {
            const t = i / S;
            const r = base * Math.pow(Math.max(0, 1 - Math.pow(t, 1.7)), 0.62) + 0.004;
            pts.push(new THREE.Vector2(r, t * len));
        }
        const g = new THREE.LatheGeometry(pts, 18);
        g.rotateZ(-Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            let y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp01(x / len);
            y *= upper ? (y > 0 ? 0.9 : 0.55) : y < 0 ? 0.7 : 0.45;
            const hookDrop = upper ? (hooked ? 0.19 * Math.pow(t, 2.6) : 0.07 * t * t) : 0.0;
            y -= hookDrop * len;
            pos.setXYZ(i, x, y, z * 0.95);
        }
        const cB = C(p.beak);
        const cT = C(p.beakTip);
        colorize(g, (x) => cB.clone().lerp(cT, sstep(0.55, 1.0, x / len) * 0.75));
        g.computeVertexNormals();
        return g;
    });
}
/** Authentic Toco Toucan (Ramphastos toco) bill:
 * Massive, banana-curved, laterally flattened, golden-orange with large black tip spot and black base collar. */
function buildToucanBeakGeometry(len: number, base: number, upper: boolean) {
    return cachedGeo(`toucan_beak_v6_${len.toFixed(2)}_${base.toFixed(2)}_${upper}`, () => {
        const pts = [];
        const S = 56;
        // Closed base cap so the bill is solid against the skull
        pts.push(new THREE.Vector2(0.001, 0));
        for (let i = 0; i <= S; i++) {
            const t = i / S;
            // High arched culmen maintaining deep profile for 72% of length before tapering
            const profile = Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.42);
            const r = base * profile * (1 - 0.16 * t) + 0.008;
            pts.push(new THREE.Vector2(r, t * len));
        }
        // Closed tip cap
        pts.push(new THREE.Vector2(0.001, len));
        const g = new THREE.LatheGeometry(pts, 44);
        g.rotateZ(-Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            let y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp01(x / len);
            if (upper) {
                // High knife-like arched culmen ridge on top, proud forward projection with gentle downward banana curve
                y *= y > 0 ? 1.12 : 0.60;
                y -= 0.12 * len * Math.pow(t, 1.7);
            } else {
                // Lower mandible: flatter tomium on top, deep gonys angle underneath tapering to tip
                y *= y < 0 ? 0.70 : 0.42;
                y -= 0.10 * len * Math.pow(t, 1.7);
            }
            // Extreme lateral compression (thin knife / surfboard blade profile)
            pos.setXYZ(i, x, y, z * 0.38);
        }
        const cLemon = new THREE.Color(0xffeb3b); // Luminous golden lemon-yellow culmen
        const cOrange = new THREE.Color(0xff6f00); // Rich fiery saffron-orange flanks
        const cRed = new THREE.Color(0xd90429); // Deep vermilion red tomium
        const cBlack = new THREE.Color(0x0a0a0e); // Jet black
        colorize(g, (x, y) => {
            const t = clamp01(x / len);
            if (upper) {
                // 1. Basal band: Jet black vertical band (first 6% of bill)
                if (t < 0.06) {
                    return cBlack.clone().lerp(cLemon, sstep(0.035, 0.06, t));
                }
                // 2. Distal Tip: Iconic large oval JET-BLACK PATCH on outer 26% of upper mandible
                if (t > 0.72) {
                    const tipBlend = sstep(0.71, 0.78, t);
                    return cOrange.clone().lerp(cBlack, tipBlend);
                }
                // 3. Bill Body: Golden yellow culmen ridge blending into glowing orange flanks
                const isCulmen = sstep(-0.02, 0.22, y);
                const c = cOrange.clone().lerp(cLemon, isCulmen * 0.95);
                // Subtle vermilion margin on lower tomium edge
                const tomium = sstep(0.02, -0.12, y) * sstep(0.1, 0.65, t);
                c.lerp(cRed, tomium * 0.65);
                return c;
            }
            // Lower mandible:
            // Black basal band
            if (t < 0.07) {
                return cBlack.clone().lerp(cOrange, sstep(0.04, 0.07, t));
            }
            // Black tip
            if (t > 0.78) {
                return cOrange.clone().lerp(cBlack, sstep(0.76, 0.86, t));
            }
            // Body: Vermilion red underside with fiery orange flanks
            const c = cOrange.clone().lerp(cRed, sstep(0.0, -0.15, y) * 0.8);
            return c;
        });
        g.computeVertexNormals();
        return g;
    });
}
// --------------------------------------------------- toucan body & head geometry
const TOUCAN_SPINE = [
    new THREE.Vector3(-0.48, 0.65, 0), // 0: tail base / vent
    new THREE.Vector3(-0.34, 0.88, 0), // 1: lower belly
    new THREE.Vector3(-0.16, 1.18, 0), // 2: mid belly
    new THREE.Vector3(-0.02, 1.50, 0), // 3: chest
    new THREE.Vector3(0.10, 1.82, 0),  // 4: shoulders / base of neck
    new THREE.Vector3(0.20, 2.18, 0),  // 5: mid cervical neck
    new THREE.Vector3(0.28, 2.52, 0),  // 6: upper neck / throat
];
// Sleek, upright columnar torso tapering into a distinct, slender avian neck
const TOUCAN_R = [0.08, 0.28, 0.50, 0.68, 0.72, 0.56, 0.38, 0.30];
function buildToucanBodyGeometry(p: any) {
    return cachedGeo(`toucan_body_v8_${p.back}_${p.belly}`, () => {
        const N = 28;
        const M = 20;
        const spine = new THREE.CatmullRomCurve3(TOUCAN_SPINE);
        const pos: number[] = [];
        const col: number[] = [];
        const idx: number[] = [];
        const cBlack = new THREE.Color(0x0a0a0e); // Sleek jet black plumage
        const cWhiteBib = new THREE.Color(0xffffff); // Pure snow-white upper chest bib
        const cRed = new THREE.Color(0xdc2626); // Scarlet collar band & undertail coverts
        const cWhiteRump = new THREE.Color(0xf8fafc); // Crisp white rump (uppertail coverts)
        const tmp = new THREE.Color();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const P = spine.getPointAt(u);
            const T = spine.getTangentAt(u);
            const nx = -T.y;
            const ny = T.x;
            const capA = u < 0.08 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.08, 2))) : 1;
            const capB = u > 0.92 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.92) / 0.08, 2))) : 1;
            const r = sampleKeys(TOUCAN_R, u) * capA * capB;
            // Muscular upright chest and sleek flanks
            const chestD = 0.92 + 0.20 * sstep(0.40, 0.70, u);
            const shoulderW = 0.88 + 0.12 * sstep(0.40, 0.70, u);
            for (let j = 0; j < M; j++) {
                const th = (j / M) * Math.PI * 2;
                const a = Math.cos(th); // +1 dorsal back, -1 ventral belly/breast
                const b = Math.sin(th); // +/-1 lateral flanks
                const fy = a > 0 ? 0.92 : chestD;
                const fz = shoulderW * 0.94;
                pos.push(P.x + nx * r * a * fy, P.y + ny * r * a * fy, r * b * fz);

                // Default plumage is JET BLACK
                tmp.copy(cBlack);

                const isVentral = sstep(-0.15, -0.65, a); // 1 on front chest/belly/neck, 0 on sides/back
                const isDorsal = sstep(-0.1, 0.45, a); // 1 on upper back/nape

                // 1. Pure white chest & throat bib: covers front neck (u > 0.50) down to upper chest
                if (u > 0.50) {
                    const bibU = sstep(0.50, 0.58, u);
                    tmp.lerp(cWhiteBib, isVentral * bibU * 0.98);

                    // Scarlet ribbon collar right at the lower edge of the white bib (u in [0.44..0.52])
                    const redRibbon = isVentral * (1 - sstep(0.50, 0.56, u)) * sstep(0.44, 0.50, u);
                    tmp.lerp(cRed, redRibbon * 0.95);
                } else if (u < 0.26) {
                    // 2. Undertail coverts (crissum): Lush scarlet-red patch under tail base
                    const redVent = isVentral * (1 - sstep(0.04, 0.26, u));
                    tmp.lerp(cRed, redVent * 0.96);

                    // 3. Uppertail coverts (rump): Crisp snow-white patch on upper back at tail base
                    const whiteRump = isDorsal * (1 - sstep(0.04, 0.24, u));
                    tmp.lerp(cWhiteRump, whiteRump * 0.96);
                }
                // (All other areas remain velvety jet black!)

                col.push(tmp.r, tmp.g, tmp.b);
            }
        }
        for (let i = 0; i < N; i++) {
            for (let j = 0; j < M; j++) {
                const a = i * M + j;
                const b = i * M + ((j + 1) % M);
                const c = (i + 1) * M + j;
                const d = (i + 1) * M + ((j + 1) % M);
                idx.push(a, b, c, b, d, c);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    });
}
function buildToucanHeadGeometry(p: any) {
    return cachedGeo(`toucan_head_v7_${p.back}_${p.belly}`, () => {
        const g = new THREE.SphereGeometry(1, 24, 18);
        const pos = g.getAttribute('position');
        const cBlack = new THREE.Color(0x08080a); // Velvety jet-black crown, nape, and back of head
        const cWhiteBib = new THREE.Color(0xffffff); // Pure snow-white chin and throat under bill
        const cOrangeFace = new THREE.Color(0xff9e00); // Luminous golden-orange bare orbital skin
        const col = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            toucanHeadShape(x, y, z, v);
            pos.setXYZ(i, v.x, v.y, v.z);

            // Default plumage: Sleek jet black
            tmp.copy(cBlack);

            // 1. Crisp snow-white bib on chin & throat directly beneath bill
            const isThroat = sstep(0.10, -0.45, y) * sstep(-0.30, 0.65, x);
            const isChin = sstep(0.30, 0.72, x) * sstep(0.15, -0.35, y);
            const bibAmount = clamp01(Math.max(isThroat, isChin));
            if (bibAmount > 0) {
                tmp.lerp(cWhiteBib, bibAmount);
            }

            // 2. Bare facial skin surrounding the eye (vibrant golden-orange mask)
            // On unit sphere, the lateral eye region is around x ~ 0.42, y ~ 0.14, |z| ~ 0.82
            const eyeDist = Math.sqrt(
                Math.pow((x - 0.42) / 0.40, 2) +
                Math.pow((y - 0.14) / 0.32, 2) +
                Math.pow((Math.abs(z) - 0.80) / 0.30, 2)
            );
            if (eyeDist < 1.05 && Math.abs(z) > 0.40 && y > -0.25) {
                // Sharp, clean edge framing the bare skin
                const skinBlend = 1 - sstep(0.85, 1.05, eyeDist);
                tmp.lerp(cOrangeFace, skinBlend * 0.98);
            }

            col[i * 3] = tmp.r;
            col[i * 3 + 1] = tmp.g;
            col[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
    });
}
/** Stiff, rounded paddle tail characteristic of Ramphastidae (toucans) with ball-joint hinge. */
function buildToucanTail(p: any) {
    const g = new THREE.Group();
    const mat = featherMat(0.82);
    const feathers: THREE.Mesh[] = [];
    const cBlack = 0x0a0a0e;
    const cRed = 0xdc2626;
    const cWhite = 0xf8fafc;
    // 10 overlapping graduated rectrices forming a long paddle
    for (let i = -4; i <= 4; i++) {
        const len = 1.85 - Math.abs(i) * 0.08;
        const w = 0.22;
        const m = new THREE.Mesh(featherGeometry(len, w, cBlack, cBlack, 0.02), mat);
        m.position.set(0, -Math.abs(i) * 0.006, i * 0.022);
        m.rotation.x = Math.PI / 2;
        m.rotation.order = 'YXZ';
        m.rotation.y = 0;
        const holder = new THREE.Group();
        holder.rotation.y = i * 0.055;
        holder.rotation.z = 0.03 + Math.abs(i) * 0.01;
        holder.add(m);
        g.add(holder);
        feathers.push(m);
    }
    g.userData.feathers = feathers;
    return g;
}
function buildToucanWing(p: any) {
    const g = new THREE.Group();
    const innerWing = new THREE.Group();
    const handPivot = new THREE.Group();
    g.add(innerWing);
    innerWing.add(handPivot);
    const mat = featherMat(0.72);
    const posedFeathers: any[] = [];
    const cBlack = 0x0a0a0e;
    const cCharcoal = 0x14141a;
    const cap = new THREE.Mesh(buildWingCapGeometry({ ...p, wing: cBlack, belly: cBlack }), mat);
    innerWing.add(cap);
    const addFeather = (parent: any, len: number, w: number, c0: number, c1: number, camber: number, foldPos: number[], openPos: number[], foldRy: number, openRy: number, foldRz: number, openRz: number, uSpan: number, isPrimary: boolean) => {
        const m = new THREE.Mesh(wingFeatherGeometry(len, w, c0, c1, camber, isPrimary ? 0.22 : 0.16), mat);
        m.rotation.order = 'YZX';
        parent.add(m);
        posedFeathers.push({
            mesh: m,
            foldPos: new THREE.Vector3(...foldPos),
            openPos: new THREE.Vector3(...openPos),
            foldRy,
            openRy,
            foldRz,
            openRz,
            uSpan,
            isPrimary,
        });
        return m;
    };
    // 1. Coverts along inner wing
    for (let r = 0; r < 2; r++) {
        const n = 5 + r;
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            const len = (0.50 + r * 0.18) * (1 - 0.08 * u);
            const w = 0.20 + r * 0.02;
            addFeather(innerWing, len, w, cBlack, cCharcoal, 0.06, [0.02 - r * 0.08 - u * 0.20, 0.06 - r * 0.016 + i * 0.002, 0.02 + u * (0.22 + r * 0.03)], [0.06 - r * 0.04 - u * 0.02, 0.05 - r * 0.014 + i * 0.0015, 0.04 + u * (0.55 + r * 0.04)], 0.01 + u * 0.06, 0.18 + u * 0.36, 0.0, -0.01, u * 0.48, false);
        }
    }
    // 2. Secondaries
    const numSec = 6;
    for (let i = 0; i < numSec; i++) {
        const u = i / (numSec - 1);
        const len = lerp(0.88, 1.05, Math.sin(u * Math.PI * 0.65));
        addFeather(innerWing, len, 0.22, cBlack, cCharcoal, 0.05, [-0.06 - u * 0.20, 0.02 + i * 0.002, 0.03 + u * 0.24], [0.03 + u * 0.10, 0.02 + i * 0.002, 0.06 + u * 0.60], 0.01 + u * 0.04, 0.22 + u * 0.40, 0.0, -0.01, u * 0.45, false);
    }
    // 3. Primaries on handPivot
    handPivot.position.set(-0.06, 0.03, 0.24);
    const numPrim = 8;
    for (let i = 0; i < numPrim; i++) {
        const u = i / (numPrim - 1);
        const len = lerp(1.10, 0.95, u);
        addFeather(handPivot, len, 0.20, cBlack, cCharcoal, 0.05, [-0.04 - u * 0.16, -0.01 + i * 0.0015, 0.02 + u * 0.06], [0.02 + u * 0.08, -0.01 + i * 0.0015, 0.03 + u * 0.48], 0.02 + u * 0.05, 0.24 + u * 0.35, 0.0, -0.01, 0.45 + u * 0.55, true);
    }
    g.userData.cap = cap;
    g.userData.posedFeathers = posedFeathers;
    g.userData.innerWing = innerWing;
    g.userData.handPivot = handPivot;
    return g;
}
// --------------------------------------------------- falcon body & head geometry
const FALCON_SPINE = [
    new THREE.Vector3(-1.32, 0.84, 0),
    new THREE.Vector3(-0.96, 1.02, 0),
    new THREE.Vector3(-0.56, 1.24, 0),
    new THREE.Vector3(-0.20, 1.50, 0),
    new THREE.Vector3(0.08, 1.82, 0),
    new THREE.Vector3(0.28, 2.16, 0),
    new THREE.Vector3(0.44, 2.48, 0),
    new THREE.Vector3(0.52, 2.74, 0),
    new THREE.Vector3(0.56, 2.92, 0),
];
const FALCON_R = [0.08, 0.32, 0.56, 0.72, 0.80, 0.86, 0.82, 0.68, 0.48];
function buildVultureBodyGeometry(p) {
    return cachedGeo(`vulture_body_v1_${p.back}_${p.belly}_${p.wing}`, () => {
        const N = 28;
        const M = 20;
        const VULTURE_SPINE = [
            new THREE.Vector3(-1.32, 0.84, 0),
            new THREE.Vector3(-0.96, 1.02, 0),
            new THREE.Vector3(-0.56, 1.24, 0),
            new THREE.Vector3(-0.18, 1.52, 0),
            new THREE.Vector3(0.14, 1.86, 0),
            new THREE.Vector3(0.42, 2.22, 0),
            new THREE.Vector3(0.68, 2.48, 0),
            new THREE.Vector3(0.76, 2.66, 0),
            new THREE.Vector3(0.78, 2.80, 0),
        ];
        const VULTURE_R = [0.08, 0.34, 0.58, 0.78, 0.88, 0.90, 0.62, 0.34, 0.28];
        const spine = new THREE.CatmullRomCurve3(VULTURE_SPINE);
        const pos = [];
        const col = [];
        const idx = [];
        const cMantle = C(p.back);
        const cDark = C(p.wingTip);
        const cBelly = C(p.belly);
        const cRuff = new THREE.Color(0xf4efe1);
        const cNeck = new THREE.Color(0xd96b78);
        const cNeckDark = new THREE.Color(0xb84a5a);
        const tmp = new THREE.Color();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const P = spine.getPointAt(u);
            const T = spine.getTangentAt(u);
            const nx = -T.y;
            const ny = T.x;
            const capA = u < 0.06 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.06, 2))) : 1;
            const capB = u > 0.94 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.94) / 0.06, 2))) : 1;
            // Fluffy protruding cream feather collar around u in [0.76..0.88]
            const ruffBump = 0.20 * Math.exp(-Math.pow((u - 0.82) / 0.045, 2));
            const r = (sampleKeys(VULTURE_R, u) + ruffBump) * capA * capB;
            const shoulderWidening = 0.88 + 0.32 * sstep(0.36, 0.72, u) * (1 - 0.45 * sstep(0.80, 0.95, u));
            for (let j = 0; j < M; j++) {
                const th = (j / M) * Math.PI * 2;
                const a = Math.cos(th);
                const b = Math.sin(th);
                const fy = a > 0 ? 0.88 : 1.02;
                const fz = 0.94 * shoulderWidening;
                const featherRow = u < 0.88 ? 1 - Math.abs((((u * 52 + (j & 1) * 0.5) % 1) * 2) - 1) : 0;
                const ruffWave = ruffBump > 0.02 ? 0.05 * Math.sin(j * 0.65 + u * 40) : 0;
                const rr = r * (1 + 0.014 * featherRow + ruffWave);
                pos.push(P.x + nx * rr * a * fy, P.y + ny * rr * a * fy, rr * b * fz);
                if (u >= 0.88) {
                    // Bare rose-crimson vulture neck
                    tmp.copy(cNeckDark).lerp(cNeck, 0.55 + 0.35 * a);
                } else if (u >= 0.76) {
                    // Fluffy cream-white neck ruff
                    const ruffBlend = sstep(0.76, 0.81, u);
                    tmp.copy(cMantle).lerp(cRuff, ruffBlend);
                } else {
                    const isVentral = sstep(0.08, -0.36, a);
                    const scallop = 0.5 + 0.5 * Math.sin(u * 120 + Math.abs(b) * 8);
                    tmp.copy(cMantle).lerp(cDark, 0.24 * scallop);
                    tmp.lerp(cBelly, isVentral * 0.85);
                }
                tmp.multiplyScalar(0.95 + 0.06 * hash(i, j) + 0.04 * a);
                col.push(tmp.r, tmp.g, tmp.b);
            }
        }
        for (let i = 0; i < N; i++) {
            for (let j = 0; j < M; j++) {
                const a = i * M + j;
                const b = i * M + ((j + 1) % M);
                const c = (i + 1) * M + j;
                const d = (i + 1) * M + ((j + 1) % M);
                idx.push(a, b, c, b, d, c);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    });
}
function buildVultureHeadGeometry() {
    return cachedGeo('vulture_head_v1', () => {
        const g = new THREE.SphereGeometry(1, 24, 18);
        const pos = g.getAttribute('position');
        const cSkin = new THREE.Color(0xde6d7b);
        const cDarkSkin = new THREE.Color(0xb84a5a);
        const cCrown = new THREE.Color(0xe11d48);
        const col = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            falconHeadShape(x, y, z, v);
            v.multiplyScalar(0.86);
            pos.setXYZ(i, v.x, v.y, v.z);
            tmp.copy(cDarkSkin).lerp(cSkin, sstep(-0.4, 0.4, x) * 0.7 + sstep(-0.2, 0.5, y) * 0.3);
            tmp.lerp(cCrown, sstep(0.25, 0.7, y) * 0.45);
            tmp.multiplyScalar(0.96 + 0.04 * hash(i, 7));
            col[i * 3] = tmp.r;
            col[i * 3 + 1] = tmp.g;
            col[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
    });
}
function buildFalconBodyGeometry(p) {
    return cachedGeo(`falcon_body_v3_${p.back}_${p.belly}_${p.wing}`, () => {
        const N = 28;
        const M = 20;
        const spine = new THREE.CatmullRomCurve3(FALCON_SPINE);
        const pos = [];
        const col = [];
        const idx = [];
        const cMantle = C(p.back); // deep slate-blue back
        const cDark = C(p.wingTip); // charcoal-black
        const cBib = new THREE.Color(0xfcf8f0); // clean warm ivory upper breast bib
        const cBuff = C(p.belly); // warm buff lower breast
        const cBar = new THREE.Color(0x232b35); // dark horizontal raptor barring
        const tmp = new THREE.Color();
        for (let i = 0; i <= N; i++) {
            const u = i / N;
            const P = spine.getPointAt(u);
            const T = spine.getTangentAt(u);
            const nx = -T.y;
            const ny = T.x;
            const capA = u < 0.06 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.06, 2))) : 1;
            const capB = u > 0.91 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.91) / 0.09, 2))) : 1;
            const r = sampleKeys(FALCON_R, u) * capA * capB;
            // Broad, squared-off raptor shoulders high up at u in [0.55..0.85], sleek tapered waist below
            const shoulderWidening = 0.84 + 0.34 * sstep(0.36, 0.75, u) * (1 - 0.3 * sstep(0.84, 1.0, u));
            // Athletic V-taper: connected lower belly over hips, proud muscular pectoral keel high up at u in [0.55..0.82]
            const chestProjection = 0.86 + 0.26 * sstep(0.45, 0.76, u) * (1 - 0.65 * sstep(0.82, 0.98, u));
            for (let j = 0; j < M; j++) {
                const th = (j / M) * Math.PI * 2;
                const a = Math.cos(th); // +1 dorsal back, -1 ventral breast
                const b = Math.sin(th); // +/-1 lateral shoulders/flanks
                // Pectoral keel ridge & flat muscular back
                const keel = a < 0 ? 1 + 0.09 * Math.exp(-Math.pow(b / 0.38, 2)) * (-a) * sstep(0.45, 0.75, u) : 1;
                const fy = a > 0 ? 0.84 : chestProjection * keel;
                // Squared-off high shoulder profile on the dorsal-lateral quarters
                const shoulderSquare = a > -0.2 ? 1 + 0.1 * Math.pow(Math.abs(b), 1.4) * sstep(0.5, 0.78, u) : 1;
                const fz = 0.9 * shoulderWidening * shoulderSquare;
                const featherRow = 1 - Math.abs((((u * 56 + (j & 1) * 0.5) % 1) * 2) - 1);
                const rr = r * (1 + 0.012 * featherRow);
                pos.push(P.x + nx * rr * a * fy, P.y + ny * rr * a * fy, rr * b * fz);
                // Peregrine Falcon Plumage Patterning:
                // Ventral vs Dorsal boundary
                const thresh = 0.05 + 0.35 * sstep(0.62, 0.95, u);
                const isVentral = sstep(thresh, thresh - 0.42, a);
                // 1. Dorsal Mantle: Slate-blue with subtle darker slate feather scalloping
                const scallop = 0.5 + 0.5 * Math.sin(u * 130 + Math.abs(b) * 8);
                tmp.copy(cMantle).lerp(cDark, 0.22 * scallop + 0.25 * (1 - sstep(0.0, 0.28, u)));
                // 2. Ventral Breast: Clean ivory bib on upper chest (u > 0.68), barred buff-cream on belly/flanks (u <= 0.68)
                const bibBlend = sstep(0.64, 0.76, u);
                const ventColor = cBuff.clone().lerp(cBib, bibBlend);
                // Crisp dark horizontal raptor bars & chevrons across lower breast, belly, and flanks
                const barZone = (1 - bibBlend) * sstep(0.10, 0.22, u);
                const barWave = Math.sin((u * 46 - Math.abs(b) * 1.2) * Math.PI);
                const barStrength = sstep(0.28, 0.75, barWave) * barZone * (0.75 + 0.25 * Math.abs(b));
                ventColor.lerp(cBar, barStrength * 0.85);
                tmp.lerp(ventColor, isVentral);
                tmp.multiplyScalar(0.95 + 0.06 * hash(i, j) + 0.04 * a);
                col.push(tmp.r, tmp.g, tmp.b);
            }
        }
        for (let i = 0; i < N; i++) {
            for (let j = 0; j < M; j++) {
                const a = i * M + j;
                const b = i * M + ((j + 1) % M);
                const c = (i + 1) * M + j;
                const d = (i + 1) * M + ((j + 1) % M);
                idx.push(a, b, c, b, d, c);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    });
}
const FALCON_HEAD_R = 0.78;
function falconHeadShape(x, y, z, out = new THREE.Vector3()) {
    // Falcons have a sleek, flat-crowned, broad-browed aerodynamic skull (not a round ball)
    const hx = x > 0 ? x * 1.06 : x * 0.94;
    // Flattened top crown shelf above y > 0.25
    const flatCrown = y > 0 ? Math.pow(y, 0.76) * 0.68 : y * 0.72;
    // Supraorbital brow widening above the eyes (x in [0.05..0.65], y in [0.1..0.55])
    const browShelf = Math.exp(-Math.pow((x - 0.34) / 0.34, 2) - Math.pow((y - 0.30) / 0.22, 2));
    const jowl = sstep(0.15, -0.35, y) * sstep(-0.45, 0.25, x);
    const hz = z * (0.86 + 0.18 * browShelf + 0.08 * jowl);
    return out.set(hx * FALCON_HEAD_R, flatCrown * FALCON_HEAD_R, hz * FALCON_HEAD_R);
}
const TOUCAN_HEAD_R = 0.64;
function toucanHeadShape(x, y, z, out = new THREE.Vector3()) {
    // Steeper anterior face that aligns with the tall base of the bill, flat forehead into culmen, sleek rounded nape
    const hx = x > 0 ? (x > 0.4 ? 0.36 + (x - 0.4) * 0.55 : x * 0.92) : x * 0.96;
    // Tucked lower throat & chin so skull connects cleanly to cervical neck without sagging
    const hy = y > 0 ? (x > 0.15 ? y * 0.88 : y * 0.94) : y * 0.58;
    const hz = z * 0.78;
    return out.set(hx * TOUCAN_HEAD_R, hy * TOUCAN_HEAD_R, hz * TOUCAN_HEAD_R);
}
function buildFalconHeadGeometry(p) {
    return cachedGeo(`falcon_head_v2_${p.back}_${p.crown}_${p.belly}`, () => {
        const g = new THREE.SphereGeometry(1, 24, 18);
        const pos = g.getAttribute('position');
        const cHelmet = C(p.crown); // dark slate-black helmet
        const cMantle = C(p.back); // slate blue-grey nape
        const cWhite = new THREE.Color(0xfcfaf2); // stark white cheek & throat
        const cMalar = new THREE.Color(0x0f141e); // jet-black Peregrine malar tear-streak
        const col = new Float32Array(pos.count * 3);
        const tmp = new THREE.Color();
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            falconHeadShape(x, y, z, v);
            pos.setXYZ(i, v.x, v.y, v.z);
            // Base dark helmet & slate nape
            tmp.copy(cMantle).lerp(cHelmet, sstep(-0.2, 0.45, y) * 0.92 + sstep(-0.1, 0.5, x) * 0.5);
            // White chin, throat & clean cheek patch behind the malar stripe
            const throat = sstep(0.05, -0.38, y) * sstep(-0.15, 0.55, x);
            const cheekPatch = Math.exp(-Math.pow((x + 0.05) / 0.28, 2) - Math.pow((y + 0.22) / 0.28, 2)) *
                sstep(0.35, 0.78, Math.abs(z));
            const whiteMask = clamp01(Math.max(throat, cheekPatch * 1.18));
            tmp.lerp(cWhite, whiteMask);
            // Iconic Peregrine Falcon Black Malar Stripe ("Tear-Streak" / Moustache) beneath the eye!
            const malar = Math.exp(-Math.pow((x - 0.34) / 0.18, 2) - Math.pow((y + 0.22) / 0.36, 2)) *
                sstep(0.40, 0.74, Math.abs(z));
            tmp.lerp(cMalar, clamp01(malar * 1.45));
            tmp.multiplyScalar(0.96 + 0.05 * hash(i, 3));
            col[i * 3] = tmp.r;
            col[i * 3 + 1] = tmp.g;
            col[i * 3 + 2] = tmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
    });
}
function buildFalconBeakGeometry(len, base, upper) {
    return cachedGeo(`falcon_beak_v2_${len.toFixed(2)}_${base.toFixed(2)}_${upper}`, () => {
        const pts = [];
        const S = 32;
        for (let i = 0; i <= S; i++) {
            const t = i / S;
            // Deep, powerful raptorial culmen that tapers to a razor-sharp hooked point
            const r = base * Math.pow(Math.max(0, 1 - Math.pow(t, 1.45)), 0.54) + 0.003;
            pts.push(new THREE.Vector2(r, t * len));
        }
        const g = new THREE.LatheGeometry(pts, 32);
        g.rotateZ(-Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            let y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp01(x / len);
            if (upper) {
                // High arched culmen on top, concave cutting edge underneath with tomial tooth notch & deep terminal hook!
                y *= y > 0 ? 1.16 * (1 - 0.22 * t) : 0.36;
                const tomialTooth = y < 0 ? 0.044 * Math.exp(-Math.pow((t - 0.60) / 0.11, 2)) : 0;
                const hookDrop = 0.56 * Math.pow(t, 2.15);
                y -= hookDrop * len + tomialTooth;
            }
            else {
                // Stout lower mandible fitting cleanly inside the hooked upper beak
                y *= y < 0 ? 0.68 : 0.30;
                y -= 0.05 * t * t * len;
            }
            // Laterally compressed raptorial blade profile
            pos.setXYZ(i, x, y, z * 0.78);
        }
        // Authentic Peregrine Beak Colors: Bright golden-yellow cere/base -> Slate-blue horn mid -> Jet-black hooked tip
        const cCereGold = new THREE.Color(0xf5b800);
        const cHornGrey = new THREE.Color(0x64748b);
        const cBlackTip = new THREE.Color(0x0c1017);
        colorize(g, (x) => {
            const t = clamp01(x / len);
            if (t < 0.38) {
                return cCereGold.clone().lerp(cHornGrey, sstep(0.18, 0.38, t));
            }
            return cHornGrey.clone().lerp(cBlackTip, sstep(0.44, 0.82, t));
        });
        g.computeVertexNormals();
        return g;
    });
}
// ----------------------------------------------------------- feather geometry
function featherGeometry(len, w, c0, c1, bend = 0.1) {
    return cachedGeo(`f_${len.toFixed(2)}_${w.toFixed(2)}_${c0}_${c1}_${bend.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.bezierCurveTo(-len * 0.15, w * 1.0, -len * 0.6, w * 0.95, -len, w * 0.05);
        s.bezierCurveTo(-len * 0.62, -w * 0.8, -len * 0.18, -w * 1.0, 0, 0);
        const g = new THREE.ExtrudeGeometry(s, {
            depth: 0.022,
            bevelEnabled: false,
            curveSegments: 5,
        });
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const t = clamp01(-pos.getX(i) / len);
            pos.setZ(i, pos.getZ(i) + bend * len * t * t);
        }
        const a = C(c0);
        const b = C(c1);
        colorize(g, (x, y) => {
            const t = clamp01(-x / len);
            const edge = Math.abs(y) / Math.max(0.001, w);
            return a.clone().lerp(b, Math.pow(t, 1.4)).multiplyScalar(1 - 0.12 * clamp01(edge));
        });
        g.computeVertexNormals();
        return g;
    });
}
/**
 * Horizontal cambered 3D flight/covert feather in wing local space:
 * - Shaft runs along -X from 0 (quill root) to -len (tip).
 * - Vane width lies in Z (+Z leading edge, -Z trailing vane).
 * - Thickness & dorsal airfoil camber arch along +Y.
 */
function wingFeatherGeometry(len, w, c0, c1, camber = 0.06, asym = 0.24) {
    return cachedGeo(`wf_${len.toFixed(2)}_${w.toFixed(2)}_${c0}_${c1}_${camber.toFixed(2)}_${asym.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        const wLead = w * (1 - asym * 0.6);
        const wTrail = w * (1 + asym);
        // Start with a rounded calamus/vane base so adjacent fanned feathers overlap with zero comb gaps
        s.moveTo(len * 0.05, 0);
        // leading vane (+Z after rotation)
        s.bezierCurveTo(-len * 0.04, wLead * 1.12, -len * 0.68, wLead * 1.05, -len, w * 0.05);
        // trailing vane (-Z after rotation)
        s.bezierCurveTo(-len * 0.68, -wTrail * 1.08, -len * 0.06, -wTrail * 1.15, len * 0.05, 0);
        const g = new THREE.ExtrudeGeometry(s, {
            depth: 0.022,
            bevelEnabled: false,
            curveSegments: 5,
        });
        // Rotate +90° around X so shape Y becomes +Z (vane width) and extrude Z becomes -Y/+Y (thickness)
        g.rotateX(Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp01(-x / len);
            // Chordwise & spanwise dorsal camber (+Y arch)
            const chord = 1 - Math.min(1, Math.pow(z / Math.max(0.001, w * 1.1), 2));
            const arch = camber * len * Math.sin(t * Math.PI * 0.88) + 0.014 * chord * (1 - t * 0.45);
            const shaft = y > 0 ? 0.008 * Math.exp(-Math.pow(z / (w * 0.2), 2)) * (1 - t * 0.65) : 0;
            pos.setY(i, y + arch + shaft);
        }
        const a = C(c0);
        const b = C(c1);
        const isDark = a.getHex() < 0x222222;
        const ventralTint = isDark ? a.clone().multiplyScalar(0.85) : a.clone().lerp(C(0xe8eef5), 0.22);
        colorize(g, (x, y, z) => {
            const t = clamp01(-x / len);
            const edge = Math.abs(z) / Math.max(0.001, w * 1.3);
            const barb = 0.97 + 0.03 * Math.sin(t * 50 + Math.abs(z) * 16);
            const base = y < 0 ? ventralTint : a;
            // Keep vibrant orange across main feather body, transitioning to rich dark tip on outer 32%
            const tipMix = sstep(0.58, 0.96, t);
            return base.clone().lerp(b, tipMix).multiplyScalar((1 - 0.08 * clamp01(edge)) * barb);
        });
        g.computeVertexNormals();
        return g;
    });
}
/** Sculpted 3D shoulder & leading-edge covert cushion in warm wing plumage colors. */
function buildWingCapGeometry(p) {
    return cachedGeo(`wcap_${p.wing}_${p.belly}`, () => {
        const g = new THREE.SphereGeometry(1, 16, 12);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            let x = pos.getX(i);
            let y = pos.getY(i);
            let z = pos.getZ(i);
            const u = (z + 1) * 0.5; // 0 at shoulder, 1 toward wrist
            const taper = 1 - 0.4 * u;
            x = (x * 0.28 - 0.14 - 0.06 * u) * taper;
            y = (y > 0 ? y * 0.105 : y * 0.055) * (1 - 0.25 * u) + 0.03 * Math.sin(u * Math.PI);
            z = u * 0.62 - 0.02;
            pos.setXYZ(i, x, y, z);
        }
        const isToucan = p.back === 0x16161a;
        const cLight = isToucan ? new THREE.Color(0x222228) : C(p.wing).lerp(C(p.belly), 0.32);
        const cMain = isToucan ? new THREE.Color(0x18181e) : C(p.wing);
        colorize(g, (x, _y, z) => {
            const t = clamp01(z / 0.6);
            const backBlend = clamp01((-x - 0.05) / 0.35);
            return cLight.clone().lerp(cMain, clamp01(t * 0.5 + backBlend * 0.6));
        });
        g.computeVertexNormals();
        return g;
    });
}
function buildWing(p) {
    const g = new THREE.Group();
    const innerWing = new THREE.Group();
    const handPivot = new THREE.Group();
    g.add(innerWing);
    innerWing.add(handPivot);
    const mat = featherMat(0.72);
    const posedFeathers = [];
    // Sculpted shoulder & propatagium leading-edge cushion
    const cap = new THREE.Mesh(buildWingCapGeometry(p), mat);
    innerWing.add(cap);
    const isToucan = p.back === 0x16161a;
    const light = isToucan ? 0x222228 : new THREE.Color(p.wing).lerp(new THREE.Color(p.belly), 0.32).getHex();
    const midOrange = isToucan ? 0x1a1a20 : new THREE.Color(p.wing).lerp(new THREE.Color(0xffffff), 0.1).getHex();
    const midTip = isToucan ? 0x0f0f13 : new THREE.Color(p.wing).lerp(new THREE.Color(p.wingTip), 0.38).getHex();
    const addFeather = (parent, len, w, c0, c1, camber, foldPos, openPos, foldRy, openRy, foldRz, openRz, uSpan, isPrimary) => {
        const m = new THREE.Mesh(wingFeatherGeometry(len, w, c0, c1, camber, isPrimary ? 0.24 : 0.16), mat);
        m.rotation.order = 'YZX';
        parent.add(m);
        posedFeathers.push({
            mesh: m,
            foldPos: new THREE.Vector3(...foldPos),
            openPos: new THREE.Vector3(...openPos),
            foldRy,
            openRy,
            foldRz,
            openRz,
            uSpan,
            isPrimary,
        });
        return m;
    };
    // 1. Lesser & median secondary coverts (2 plush overlapping rows on innerWing)
    for (let r = 0; r < 2; r++) {
        const n = 6 + r;
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            const len = (0.54 + r * 0.2) * (1 - 0.08 * u);
            const w = 0.22 + r * 0.02;
            const c0 = r === 0 ? light : midOrange;
            const c1 = r === 0 ? p.wing : midTip;
            const m = addFeather(innerWing, len, w, c0, c1, 0.075, [0.02 - r * 0.08 - u * 0.2, 0.07 - r * 0.018 + i * 0.002, 0.02 + u * (0.25 + r * 0.03)], [0.08 - r * 0.05 - u * 0.02, 0.062 - r * 0.016 + i * 0.0015, 0.05 + u * (0.64 + r * 0.04)], 0.01 + u * 0.06, 0.18 + u * 0.36, 0.0, -0.01, u * 0.48, false);
            m.userData.isCovert = true;
        }
    }
    // 2. Secondary flight feathers (7 broad overlapping airfoil feathers along the ulna / inner wing)
    const numSec = 7;
    for (let i = 0; i < numSec; i++) {
        const u = i / (numSec - 1);
        const len = lerp(0.98, 1.18, Math.sin(u * Math.PI * 0.75));
        addFeather(innerWing, len, 0.26, p.wing, p.wingTip, 0.06, [-0.08 - u * 0.22, 0.03 + i * 0.0025, 0.04 + u * 0.26], [0.02 - u * 0.02, 0.024 + i * 0.002, 0.08 + u * 0.68], 0.01 + u * 0.06, 0.16 + u * 0.38, 0.0, -0.01, u * 0.48, false);
    }
    // 3. Primary coverts + alula on the wrist joint (handPivot)
    const numPCov = 6;
    for (let i = 0; i < numPCov; i++) {
        const v = i / (numPCov - 1);
        const len = 0.65 - v * 0.1;
        const m = addFeather(handPivot, len, 0.21, light, p.wing, 0.065, [-0.01 - v * 0.07, 0.038 - i * 0.002, v * 0.05], [0.02 + v * 0.04, 0.034 - i * 0.0015, 0.01 + v * 0.18], 0.02 + v * 0.04, 0.54 + v * 0.80, 0.0, -0.01, 0.5 + v * 0.5, true);
        m.userData.isCovert = true;
    }
    // 4. Primary flight feathers (8 long, wide fanning feathers on handPivot)
    // i = 0 is innermost primary (bridging smoothly from secondary #6), i = 7 is leading-edge wingtip primary
    const priLens = [1.20, 1.30, 1.40, 1.48, 1.54, 1.55, 1.46, 1.30];
    const numPri = priLens.length;
    for (let i = 0; i < numPri; i++) {
        const v = i / (numPri - 1);
        const len = priLens[i];
        addFeather(handPivot, len, 0.24 - v * 0.025, p.wing, p.wingTip, 0.052, [-0.04 - v * 0.14, 0.016 - i * 0.0024, -0.02 + v * 0.06], [0.01 + v * 0.06, 0.016 - i * 0.002, 0.01 + v * 0.22], 0.01 + v * 0.04, 0.55 + v * 0.86, 0.0, -0.01, 0.5 + v * 0.5, true);
    }
    g.userData.innerWing = innerWing;
    g.userData.handPivot = handPivot;
    g.userData.posedFeathers = posedFeathers;
    g.userData.cap = cap;
    return g;
}
function buildTail(p) {
    const g = new THREE.Group();
    const mat = featherMat();
    const tailGeo = cachedGeo(`tail_merged_${p.back}_${p.wing}_${p.wingTip}`, () => {
        const parts = [];
        const dummy = new THREE.Object3D();
        for (let i = -3; i <= 3; i++) {
            const len = 1.35 - Math.abs(i) * 0.07;
            const fg = featherGeometry(len, 0.2, i % 2 ? p.back : p.wing, p.wingTip, 0.0).clone();
            const m = new THREE.Object3D();
            m.rotation.order = 'YXZ';
            m.rotation.set(Math.PI / 2, 0, 0.08 + Math.abs(i) * 0.015);
            m.position.set(0, -Math.abs(i) * 0.005, i * 0.025);
            dummy.rotation.set(0, i * 0.12, 0.06 + Math.abs(i) * 0.012);
            dummy.updateMatrix();
            m.updateMatrix();
            fg.applyMatrix4(new THREE.Matrix4().multiplyMatrices(dummy.matrix, m.matrix));
            parts.push(fg);
        }
        return mergeGeometries(parts, false);
    });
    g.add(new THREE.Mesh(tailGeo, mat));
    return g;
}
/**
 * Sculpted 3D Raptor Scimitar Wing Feather:
 * - Wide overlapping base so the airfoil is solid, tapering into a sharp, swept-back knife-point tip.
 * - Dorsal (+Y) is sleek dark slate-blue to jet-black; Ventral (-Y) has authentic Peregrine silver-buff & dark slate barring!
 */
function falconWingFeatherGeometry(len, w, c0, c1, camber = 0.05, isPrimary = false) {
    return cachedGeo(`fwf_${len.toFixed(2)}_${w.toFixed(2)}_${c0}_${c1}_${camber.toFixed(2)}_${isPrimary}`, () => {
        const s = new THREE.Shape();
        const wLead = isPrimary ? w * 0.52 : w * 0.78;
        const wTrail = isPrimary ? w * 1.28 : w * 1.15;
        const tipSweep = isPrimary ? -w * 0.22 : -w * 0.06;
        s.moveTo(len * 0.06, 0);
        // Sleek, stiff leading vane sweeping into a sharp pointed scimitar tip
        s.bezierCurveTo(-len * 0.05, wLead * 1.15, -len * 0.52, wLead * (isPrimary ? 0.68 : 0.92), -len, tipSweep);
        // Tapered trailing vane meeting at the sharp point
        s.bezierCurveTo(-len * 0.58, -wTrail * (isPrimary ? 0.62 : 0.95), -len * 0.08, -wTrail * 1.18, len * 0.06, 0);
        const g = new THREE.ExtrudeGeometry(s, {
            depth: 0.02,
            bevelEnabled: false,
            curveSegments: 5,
        });
        g.rotateX(Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const t = clamp01(-x / len);
            const chord = 1 - Math.min(1, Math.pow(z / Math.max(0.001, w * 1.1), 2));
            const arch = camber * len * Math.sin(t * Math.PI * 0.85) + 0.012 * chord * (1 - t * 0.5);
            const shaft = y > 0 ? 0.009 * Math.exp(-Math.pow(z / (w * 0.18), 2)) * (1 - t * 0.6) : 0;
            // Subtle backward scimitar curve along outer primaries
            const scimitarCurve = isPrimary ? -0.09 * len * Math.pow(t, 2.1) : 0;
            pos.setXYZ(i, x, y + arch + shaft, z + scimitarCurve);
        }
        const cDorsalBase = C(c0);
        const cDorsalTip = C(c1);
        const cUnderPale = new THREE.Color(0xeae2d2);
        const cUnderBar = new THREE.Color(0x222b38);
        colorize(g, (x, y, z) => {
            const t = clamp01(-x / len);
            const edge = Math.abs(z) / Math.max(0.001, w * 1.3);
            const barb = 0.97 + 0.03 * Math.sin(t * 55 + Math.abs(z) * 16);
            if (y < 0) {
                // Authentic Peregrine barred underwing lining & flight feathers!
                const barWave = 0.5 + 0.5 * Math.sin(t * Math.PI * (isPrimary ? 11 : 7));
                const barMix = sstep(0.35, 0.75, barWave) * 0.72 + sstep(0.68, 0.95, t) * 0.65;
                return cUnderPale.clone().lerp(cUnderBar, clamp01(barMix)).multiplyScalar(barb);
            }
            const tipMix = sstep(isPrimary ? 0.35 : 0.52, 0.94, t);
            return cDorsalBase.clone().lerp(cDorsalTip, tipMix).multiplyScalar((1 - 0.07 * clamp01(edge)) * barb);
        });
        g.computeVertexNormals();
        return g;
    });
}
function buildFalconWing(p) {
    const g = new THREE.Group();
    const innerWing = new THREE.Group();
    const handPivot = new THREE.Group();
    g.add(innerWing);
    innerWing.add(handPivot);
    const mat = featherMat(0.75);
    const posedFeathers = [];
    const slateLight = new THREE.Color(p.back).lerp(new THREE.Color(0xcbd5e1), 0.28).getHex();
    const slateMid = p.back;
    const darkSlate = p.wing;
    const charcoalTip = p.wingTip;
    // Slate-blue shoulder & leading-edge propatagium cushion matching lesser coverts seamlessly
    const cap = new THREE.Mesh(buildWingCapGeometry({ ...p, wing: slateLight, belly: slateLight }), mat);
    innerWing.add(cap);
    const addFeather = (parent, len, w, c0, c1, camber, foldPos, openPos, foldRy, openRy, foldRz, openRz, uSpan, isPrimary) => {
        const m = new THREE.Mesh(falconWingFeatherGeometry(len, w, c0, c1, camber, isPrimary), mat);
        m.rotation.order = 'YZX';
        parent.add(m);
        posedFeathers.push({
            mesh: m,
            foldPos: new THREE.Vector3(...foldPos),
            openPos: new THREE.Vector3(...openPos),
            foldRy,
            openRy,
            foldRz,
            openRz,
            uSpan,
            isPrimary,
        });
        return m;
    };
    // 1. Lesser & median secondary coverts (sleek, tight slate-blue mantle coverts along forearm)
    for (let r = 0; r < 2; r++) {
        const n = 6 + r;
        for (let i = 0; i < n; i++) {
            const u = i / (n - 1);
            const len = (0.58 + r * 0.22) * (1 - 0.08 * u);
            const w = 0.22 + r * 0.02;
            const c0 = r === 0 ? slateLight : slateMid;
            const c1 = r === 0 ? slateMid : darkSlate;
            addFeather(innerWing, len, w, c0, c1, 0.06, [0.02 - r * 0.09 - u * 0.22, 0.072 - r * 0.018 + i * 0.002, 0.02 + u * (0.28 + r * 0.03)], 
            // Forearm sweeps slightly forward (+X) to the prominent falcon carpal wrist!
            [0.08 + u * 0.12 - r * 0.05, 0.062 - r * 0.016 + i * 0.0015, 0.05 + u * (0.72 + r * 0.04)], 0.01 + u * 0.04, 0.22 + u * 0.42, 0.0, -0.01, u * 0.45, false);
        }
    }
    // 2. Secondary flight feathers (shorter chord than songbird so inner wing is high-aspect-ratio, tapering into wrist)
    const numSec = 7;
    for (let i = 0; i < numSec; i++) {
        const u = i / (numSec - 1);
        const len = lerp(1.00, 1.16, Math.sin(u * Math.PI * 0.65));
        addFeather(innerWing, len, 0.24, slateMid, darkSlate, 0.052, [-0.08 - u * 0.24, 0.03 + i * 0.0025, 0.04 + u * 0.28], [0.04 + u * 0.12, 0.024 + i * 0.002, 0.08 + u * 0.76], 0.01 + u * 0.04, 0.24 + u * 0.44, 0.0, -0.01, u * 0.45, false);
    }
    // 3. Primary coverts + prominent raptor alula on the carpal wrist joint (handPivot)
    const numPCov = 6;
    for (let i = 0; i < numPCov; i++) {
        const v = i / (numPCov - 1);
        const len = 0.78 - v * 0.08;
        addFeather(handPivot, len, 0.20, slateMid, darkSlate, 0.055, [-0.01 - v * 0.09, 0.038 - i * 0.002, v * 0.05], [0.04 + v * 0.04, 0.034 - i * 0.0015, 0.02 + v * 0.24], 0.01 + v * 0.03, 0.66 + v * 0.74, 0.0, -0.01, 0.48 + v * 0.52, true);
    }
    // 4. Iconic Peregrine Scimitar Primary Flight Feathers (9 long, pointed primaries extending outward along +Z span
    // with a swept-back scimitar trailing edge and a razor-sharp pointed wingtip!)
    const priLens = [1.18, 1.32, 1.48, 1.64, 1.80, 1.96, 2.10, 2.20, 2.08];
    const numPri = priLens.length;
    for (let i = 0; i < numPri; i++) {
        const v = i / (numPri - 1);
        const len = priLens[i];
        addFeather(handPivot, len, 0.22 - v * 0.045, darkSlate, charcoalTip, 0.042, [-0.05 - v * 0.22, 0.016 - i * 0.0022, -0.02 + v * 0.06], [0.04 + v * 0.05, 0.016 - i * 0.0018, 0.02 + v * 0.28], 0.005 + v * 0.025, 
        // Extends straight outward along +Z (with ryOpen=0.18, outermost primary reaches ~1.63 rad, sweeping back at tip!)
        0.68 + v * 0.77, 0.0, -0.012 * v, 0.48 + v * 0.52, true);
    }
    g.userData.innerWing = innerWing;
    g.userData.handPivot = handPivot;
    g.userData.posedFeathers = posedFeathers;
    g.userData.cap = cap;
    return g;
}
function falconTailFeatherGeometry(len, w, p) {
    return cachedGeo(`ftail_${len.toFixed(2)}_${w.toFixed(2)}_${p.back}_${p.wingTip}`, () => {
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.bezierCurveTo(-len * 0.15, w * 0.98, -len * 0.75, w * 0.92, -len, w * 0.12);
        s.bezierCurveTo(-len * 0.75, -w * 0.92, -len * 0.15, -w * 0.98, 0, 0);
        const g = new THREE.ExtrudeGeometry(s, {
            depth: 0.018,
            bevelEnabled: true,
            bevelThickness: 0.01,
            bevelSize: 0.012,
            bevelSegments: 2,
            curveSegments: 12,
        });
        const cSlate = C(p.back);
        const cBand = C(p.wingTip);
        const cWhiteTip = new THREE.Color(0xf8fafc);
        colorize(g, (x, y) => {
            const t = clamp01(-x / len);
            const edge = Math.abs(y) / Math.max(0.001, w);
            // Crisp white terminal tip band on the outer 7% of the tail
            if (t > 0.92) {
                return cBand.clone().lerp(cWhiteTip, sstep(0.92, 0.96, t));
            }
            // Broad dark subterminal band + 4 horizontal raptor bars along the tail
            const subTerm = sstep(0.76, 0.82, t);
            const barWave = 0.5 + 0.5 * Math.sin(t * 34);
            const barMix = Math.max(subTerm * 0.92, sstep(0.45, 0.75, barWave) * 0.75);
            return cSlate.clone().lerp(cBand, barMix).multiplyScalar(1 - 0.1 * clamp01(edge));
        });
        g.computeVertexNormals();
        return g;
    });
}
function buildFalconTail(p) {
    const g = new THREE.Group();
    const mat = featherMat(0.72);
    const feathers = [];
    for (let i = -3; i <= 3; i++) {
        const len = 1.66 - Math.abs(i) * 0.055;
        const m = new THREE.Mesh(falconTailFeatherGeometry(len, 0.19, p), mat);
        m.position.set(0, -Math.abs(i) * 0.005, i * 0.024);
        m.rotation.x = Math.PI / 2;
        m.rotation.order = 'YXZ';
        m.rotation.y = 0;
        const holder = new THREE.Group();
        holder.rotation.y = i * 0.085;
        holder.rotation.z = 0.04 + Math.abs(i) * 0.01;
        holder.add(m);
        g.add(holder);
        feathers.push(m);
    }
    g.userData.feathers = feathers;
    return g;
}
export function buildTwig() {
    const pts = [
        new THREE.Vector3(-0.8, 0, 0),
        new THREE.Vector3(-0.3, 0.05, 0.02),
        new THREE.Vector3(0.25, -0.03, 0),
        new THREE.Vector3(0.8, 0.04, -0.02),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = cachedGeo('twig_tube', () => {
        const tg = new THREE.TubeGeometry(curve, 20, 0.045, 8, false);
        colorize(tg, (x) => C(0x6b4423).lerp(C(0x9a6a3a), 0.5 + 0.5 * Math.sin(x * 9)));
        return tg;
    });
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    const grp = new THREE.Group();
    grp.add(mesh);
    const leafGeo = cachedGeo('twig_leaf', () => new THREE.SphereGeometry(1, 16, 12));
    const leafMat = solid(0x4caf50, 0.6);
    for (const [x, s] of [[-0.35, 1], [0.1, -1], [0.5, 1]]) {
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.scale.set(0.2, 0.05, 0.1);
        leaf.position.set(x, 0.07, s * 0.1);
        leaf.rotation.y = s * 0.7;
        grp.add(leaf);
    }
    return shadow(grp);
}
export function buildCrown3D() {
    const grp = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffcf40,
        roughness: 0.25,
        metalness: 0.65,
    });
    const rimMat = new THREE.MeshStandardMaterial({
        color: 0xe69b10,
        roughness: 0.3,
        metalness: 0.7,
    });
    const rubyMat = new THREE.MeshPhysicalMaterial({
        color: 0xff2244,
        roughness: 0.12,
        clearcoat: 1,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.16, 20), goldMat);
    grp.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.032, 10, 24), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.07;
    grp.add(rim);
    const numSpikes = 5;
    for (let i = 0; i < numSpikes; i++) {
        const a = (i / numSpikes) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), goldMat);
        spike.position.set(Math.cos(a) * 0.28, 0.16, Math.sin(a) * 0.28);
        grp.add(spike);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), rubyMat);
        pearl.position.set(Math.cos(a) * 0.29, 0.26, Math.sin(a) * 0.29);
        grp.add(pearl);
    }
    return shadow(grp);
}
/** Sculpted 3D woven twig nest (stage 1..6). */
export function buildNest3D(stage, nestStyle = 'twig_cup') {
    const st = Math.max(1, Math.min(6, Math.round(stage)));
    const grp = new THREE.Group();
    const twigCounts = [0, 6, 13, 20, 28, 38, 52];
    const count = twigCounts[st] || 24;

    const palettes = {
        twig_cup: { dark: 0x5b3b1e, light: 0x9c7444, moss: 0x6da847, leaf: 0x52b048, bud: 0xff8eb8, tall: 1.0 },
        moss_cradle: { dark: 0x166534, light: 0x4ade80, moss: 0x86efac, leaf: 0x22c55e, bud: 0xfef08a, tall: 0.85 },
        blossom_bowl: { dark: 0x6b2f2a, light: 0xa85544, moss: 0xfbcfe8, leaf: 0xf472b6, bud: 0xfff1f2, tall: 0.95 },
        woven_basket: { dark: 0x92400e, light: 0xfbbf24, moss: 0xfde68a, leaf: 0xd97706, bud: 0x38bdf8, tall: 1.32 },
        bark_hollow: { dark: 0x292524, light: 0x57534e, moss: 0xf59e0b, leaf: 0x84cc16, bud: 0xf97316, tall: 1.15 },
    };
    const pal = palettes[nestStyle] || palettes.twig_cup;

    // Inner soft moss & woven straw bowl for stage >= 3
    if (st >= 3) {
        const fillScale = 0.55 + (st - 3) * 0.14;
        const cupGeo = cachedGeo(`nest_cup_${st}_${nestStyle}`, () => {
            const g = new THREE.SphereGeometry(1.15, 28, 18, 0, Math.PI * 2, Math.PI * 0.38, Math.PI * 0.62);
            const pos = g.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const y = pos.getY(i);
                const z = pos.getZ(i);
                const n = 1 + 0.05 * Math.sin(x * 9 + z * 7);
                pos.setXYZ(i, x * n, y * 0.52 * pal.tall, z * n);
            }
            colorize(g, (_x, y) => C(pal.dark).lerp(C(pal.light), clamp01((y + 0.6) / 0.6)));
            g.computeVertexNormals();
            return g;
        });
        const cup = new THREE.Mesh(cupGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
        cup.scale.set(fillScale * 1.15, fillScale * 0.85, fillScale * 0.95);
        cup.position.y = 0.1;
        grp.add(shadow(cup));
        if (st >= 5) {
            const moss = new THREE.Mesh(cachedGeo('nest_moss', () => new THREE.SphereGeometry(0.88, 22, 14)), solid(pal.moss, 0.88, { sheen: 0.5, sheenColor: C(0xd4ff9a) }));
            moss.scale.set(1.05, 0.25, 0.88);
            moss.position.y = -0.08;
            grp.add(moss);
        }
    }
    // Woven 3D twigs / reeds / bark rim arranged in a ring/bowl
    const stickGeo = cachedGeo(`nest_stick_${nestStyle}`, () => {
        const g = new THREE.CylinderGeometry(0.052, 0.068, 1.18, 8, 6);
        g.rotateZ(Math.PI / 2);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            pos.setY(i, pos.getY(i) + 0.05 * Math.sin(x * 4.5));
            pos.setZ(i, pos.getZ(i) + 0.04 * Math.cos(x * 3.8));
        }
        colorize(g, (x) => C(pal.dark).lerp(C(pal.light), 0.5 + 0.5 * Math.sin(x * 7)));
        g.computeVertexNormals();
        return g;
    });
    const stickMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    const leafGeo = cachedGeo('twig_leaf', () => new THREE.SphereGeometry(1, 12, 10));
    const leafMat = solid(pal.leaf, 0.62);
    for (let i = 0; i < count; i++) {
        const layer = Math.floor(i / 10);
        const a = (i * 2.39996) + layer * 0.4;
        const rad = 0.55 + Math.min(layer, 3) * 0.16 + (i % 3) * 0.06;
        const stick = new THREE.Mesh(stickGeo, stickMat);
        const y = (-0.22 + layer * 0.095 + Math.sin(i * 1.7) * 0.03) * pal.tall;
        stick.position.set(Math.cos(a) * rad * 1.18, y, Math.sin(a) * rad * 0.88);
        stick.rotation.y = -a + Math.PI / 2 + ((i % 5) - 2) * 0.12;
        stick.rotation.z = ((i % 2 === 0 ? 1 : -1) * 0.14) + layer * 0.04;
        stick.scale.set(0.85 + (i % 4) * 0.12, 1, 1);
        grp.add(stick);
        if (st >= 3 && i % 5 === 0) {
            const lf = new THREE.Mesh(leafGeo, leafMat);
            lf.scale.set(0.22, 0.06, 0.13);
            lf.position.set(Math.cos(a) * (rad * 1.25), y + 0.05, Math.sin(a) * (rad * 0.95));
            lf.rotation.y = a;
            lf.rotation.z = 0.25;
            grp.add(lf);
        }
    }
    if (st >= 5) {
        const budGeo = cachedGeo('nest_bud', () => new THREE.SphereGeometry(0.10, 12, 10));
        const budMat = solid(pal.bud, 0.45, { sheen: 0.6, sheenColor: C(0xffffff) });
        const budCount = nestStyle === 'blossom_bowl' ? 8 : 5;
        for (let b = 0; b < budCount; b++) {
            const ba = b * ((Math.PI * 2) / budCount) + 0.4;
            const bud = new THREE.Mesh(budGeo, budMat);
            bud.position.set(Math.cos(ba) * 1.18, 0.18 * pal.tall, Math.sin(ba) * 0.88);
            grp.add(bud);
        }
    }
    return shadow(grp);
}
/** Sculpted 3D egg (standard speckled, golden, or glowing Phoenix egg). */
export function buildEgg3D(isGolden = false, isPhoenix = false) {
    const grp = new THREE.Group();
    const eggGeo = cachedGeo(`egg_${isGolden}_${isPhoenix}`, () => {
        const g = new THREE.SphereGeometry(0.55, 32, 24);
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const taper = y > 0 ? 1 - 0.28 * (y / 0.55) : 1 + 0.06 * (-y / 0.55);
            pos.setXYZ(i, x * taper, y * 1.28, z * taper);
        }
        if (isPhoenix) {
            colorize(g, (x, y, z) => {
                const t = clamp01((y + 0.7) / 1.4);
                const swirl = 0.5 + 0.5 * Math.sin(x * 8 + y * 6 + z * 8);
                return C(0xb81d13).lerp(C(0xff8c1a), t).lerp(C(0xffe066), swirl * 0.45);
            });
        }
        else if (isGolden) {
            colorize(g, (_x, y) => C(0xd48817).lerp(C(0xfff099), clamp01((y + 0.7) / 1.4)));
        }
        else {
            colorize(g, (x, y, z) => {
                const base = C(0xfdf6e4).lerp(C(0xe6d5b8), clamp01((0.6 - y) / 1.3));
                const sp = Math.sin(x * 19 + y * 13) * Math.cos(z * 17 - y * 11);
                return sp > 0.68 ? base.clone().lerp(C(0x9c7a54), 0.55) : base;
            });
        }
        g.computeVertexNormals();
        return g;
    });
    const mat = isGolden
        ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.55})
        : isPhoenix
            ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, emissive: new THREE.Color(0xff4500), emissiveIntensity: 0.35})
            : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32});
    const mesh = new THREE.Mesh(eggGeo, mat);
    mesh.position.y = 0.35;
    grp.add(shadow(mesh));
    return grp;
}
/** Sculpted 3D food item ('crumb_0'..'crumb_5' | 'seed' | 'grub_leaf' | 'grub_dandelion' | 'corn' | 'berry' | 'cinder_acorn'). */
export function buildFood3D(type) {
    const grp = new THREE.Group();
    const t = typeof type === 'string' ? type : 'crumb_0';

    // 1. DIVERSE 3D BREADCRUMB SHAPES (Tier 1)
    if (t === 'crumb_1') {
        // crumb_1: Curved Pretzel Twist Ring with Salt Crystals
        const pretGeo = cachedGeo('food_crumb_1_pretzel', () => new THREE.TorusGeometry(0.20, 0.065, 8, 16, Math.PI * 1.55));
        const pretMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35});
        const pretMesh = new THREE.Mesh(pretGeo, pretMat);
        pretMesh.rotation.x = Math.PI * 0.45;
        grp.add(pretMesh);
        // Coarse white salt crystals
        const saltMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const saltGeo = cachedGeo('food_salt_dot', () => new THREE.BoxGeometry(0.035, 0.035, 0.035));
        for (let i = 0; i < 4; i++) {
            const sm = new THREE.Mesh(saltGeo, saltMat);
            const a = 0.4 + i * 0.9;
            sm.position.set(Math.cos(a) * 0.20, Math.sin(a) * 0.20 * 0.2 + 0.04, Math.sin(a) * 0.20);
            grp.add(sm);
        }
    }
    else if (t === 'crumb_2') {
        // crumb_2: Round Golden Brioche Bun Morsel (soft spherical golden muffin crumb)
        const briocheGeo = cachedGeo('food_crumb_2_brioche', () => {
            const g = new THREE.SphereGeometry(0.22, 16, 14);
            const pos = g.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
                const py = pos.getY(i);
                pos.setY(i, py * 0.85); // slightly squished round bun
            }
            colorize(g, (_x, y) => C(0xfde047).lerp(C(0xd97706), clamp01((y + 0.18) / 0.36)));
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(briocheGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45}));
        grp.add(m);
    }
    else if (t === 'crumb_3') {
        // crumb_3: Crisp Flatbread Triangle Shard (sharp geometric triangle cracker)
        const pitaGeo = cachedGeo('food_crumb_3_pita', () => {
            const g = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 3);
            g.rotateZ(Math.PI * 0.5);
            colorize(g, (x, y) => {
                const blister = Math.sin(x * 15 + y * 12) > 0.65 ? C(0x451a03) : C(0xfde68a);
                return blister.lerp(C(0xd97706), 0.3);
            });
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(pitaGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
        grp.add(m);
    }
    else if (t === 'crumb_4') {
        // crumb_4: Airy Rustic Loaf Bubble Cluster (3 overlapping porous bubbles)
        const bubMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 });
        const crustMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 });
        const b1 = new THREE.Mesh(cachedGeo('food_crumb_bub1', () => new THREE.SphereGeometry(0.14, 10, 8)), bubMat);
        b1.position.set(-0.11, 0, 0);
        grp.add(b1);
        const b2 = new THREE.Mesh(cachedGeo('food_crumb_bub2', () => new THREE.SphereGeometry(0.15, 10, 8)), crustMat);
        b2.position.set(0.08, 0.04, 0.02);
        grp.add(b2);
        const b3 = new THREE.Mesh(cachedGeo('food_crumb_bub3', () => new THREE.SphereGeometry(0.12, 10, 8)), bubMat);
        b3.position.set(0, -0.07, 0.06);
        grp.add(b3);
    }
    else if (t === 'crumb_5') {
        // crumb_5: Dark Rye Pumpernickel Shard (faceted dark caraway rye flake)
        const ryeGeo = cachedGeo('food_crumb_5_rye', () => {
            const g = new THREE.DodecahedronGeometry(0.20, 0);
            g.scale(1.35, 0.65, 0.85);
            colorize(g, (_x, y) => C(0x271408).lerp(C(0x5c3317), clamp01((y + 0.15) / 0.3)));
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(ryeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
        grp.add(m);
    }
    else if (t === 'crumb_0' || t === 'crumb' || t.startsWith('crumb')) {
        // crumb_0: Chunky Baguette Crust Block (rectangular blocky crust on top, cream sourdough below)
        const bagGeo = cachedGeo('food_crumb_0_baguette', () => {
            const g = new THREE.BoxGeometry(0.44, 0.24, 0.28);
            colorize(g, (_x, y) => (y > 0.04 ? C(0x451a03) : C(0xfef9c3).lerp(C(0xd97706), 0.25)));
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(bagGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55}));
        grp.add(m);
    }

    // 2. TIER 2: 3D MAPLE SAMARA (HELICOPTER SEED WITH REAL AERODYNAMIC WING)
    else if (t === 'seed') {
        // Plump spherical/ellipsoid woody nutlet pod at one end (-X)
        const podGeo = cachedGeo('food_maple_pod', () => {
            const g = new THREE.SphereGeometry(0.17, 16, 12);
            g.scale(1.15, 0.9, 0.7);
            return g;
        });
        const podMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.45});
        const pod = new THREE.Mesh(podGeo, podMat);
        pod.position.set(-0.30, 0, 0);
        grp.add(pod);

        // Prominent aerodynamic curved samara wing extending out (+X)
        const wingGeo = cachedGeo('food_maple_wing', () => {
            const shape = new THREE.Shape();
            // Wing root at pod
            shape.moveTo(-0.24, -0.04);
            // Curved lower trailing edge
            shape.quadraticCurveTo(0.05, -0.16, 0.46, -0.05);
            // Rounded curved tip
            shape.quadraticCurveTo(0.52, 0.06, 0.45, 0.12);
            // Thickened straight/arched leading edge spar
            shape.quadraticCurveTo(0.10, 0.13, -0.22, 0.05);
            shape.closePath();

            const extrudeSettings = { depth: 0.018, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.006, bevelThickness: 0.006 };
            const g = new THREE.ExtrudeGeometry(shape, extrudeSettings);
            g.center();
            colorize(g, (x, y) => C(0x854d0e).lerp(C(0xfef08a), clamp01((x + 0.3) / 0.75)));
            g.computeVertexNormals();
            return g;
        });
        const wingMat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.35,
            transparent: true,
            opacity: 0.94,
            side: THREE.DoubleSide
        });
        const wing = new THREE.Mesh(wingGeo, wingMat);
        wing.position.set(0.10, 0, 0);
        grp.add(wing);

        // Leading edge thick structural spar ridge
        const sparGeo = cachedGeo('food_maple_spar', () => {
            const g = new THREE.CylinderGeometry(0.022, 0.016, 0.65, 8);
            g.rotateZ(Math.PI * 0.5);
            return g;
        });
        const spar = new THREE.Mesh(sparGeo, podMat);
        spar.position.set(0.08, 0.06, 0);
        grp.add(spar);
    }

    // 3. TIER 3: LIFELIKE GOLDEN GRUBS & CATERPILLARS (LEAF GLIDER BOAT & DANDELION PUFF PARASOL)
    else if (t === 'grub_leaf' || t === 'grub') {
        // Vibrant curved forest leaf boat
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.28, side: THREE.DoubleSide });
        const leafGeo = cachedGeo('food_grub_leaf_boat_lifelike', () => {
            const g = new THREE.CylinderGeometry(0.50, 0.38, 0.035, 18, 1, false, 0, Math.PI);
            g.rotateZ(Math.PI * 0.5);
            g.scale(1.45, 0.50, 0.78);
            colorize(g, (x, y) => C(0x86efac).lerp(C(0x14532d), clamp01((y + 0.2) / 0.5)));
            g.computeVertexNormals();
            return g;
        });
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.y = -0.06;
        grp.add(leaf);

        // Gossamer suspension silk lines
        const silkMat = new THREE.MeshBasicMaterial({ color: 0xdcfce7, transparent: true, opacity: 0.85 });
        const silkGeo = cachedGeo('food_silk_line_lg', () => new THREE.CylinderGeometry(0.007, 0.007, 0.48, 4));
        const silk1 = new THREE.Mesh(silkGeo, silkMat);
        silk1.position.set(-0.28, 0.17, 0);
        silk1.rotation.z = -0.28;
        grp.add(silk1);
        const silk2 = new THREE.Mesh(silkGeo, silkMat);
        silk2.position.set(0.28, 0.17, 0);
        silk2.rotation.z = 0.28;
        grp.add(silk2);

        // --- LIFELIKE ANATOMICAL INSECT GRUB (C-CURVED CHITIN CUTICLE) ---
        const grubBodyMat = new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            roughness: 0.25,
        });
        const chitinHeadMat = new THREE.MeshStandardMaterial({
            color: 0x78350f,
            roughness: 0.16,

        });
        const creaseMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.4 });
        const mandibleMat = new THREE.MeshStandardMaterial({ color: 0x3b1204, roughness: 0.25 });
        const legMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35});
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
        const spiracleMat = new THREE.MeshBasicMaterial({ color: 0x78350f });

        // 7 graduated body segments forming an anatomical C-curve
        const segs = [
            { x: -0.25, y: 0.07, z: 0.02, rx: 0.065, ry: 0.070, rz: 0.065 }, // 0: tapered tail
            { x: -0.19, y: 0.02, z: 0.03, rx: 0.085, ry: 0.092, rz: 0.085 }, // 1: posterior abdomen
            { x: -0.11, y: -0.015, z: 0.025, rx: 0.105, ry: 0.115, rz: 0.110 }, // 2: lower mid
            { x: -0.02, y: -0.030, z: 0.010, rx: 0.120, ry: 0.130, rz: 0.125 }, // 3: plump center
            { x: 0.07,  y: -0.018, z: -0.010, rx: 0.115, ry: 0.125, rz: 0.120 }, // 4: anterior abdomen
            { x: 0.16,  y: 0.020, z: -0.020, rx: 0.105, ry: 0.112, rz: 0.105 }, // 5: metathorax
            { x: 0.23,  y: 0.065, z: -0.020, rx: 0.095, ry: 0.100, rz: 0.095 }, // 6: prothorax
        ];

        for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            const segGeo = cachedGeo(`food_grub_seg_${i}`, () => {
                const g = new THREE.SphereGeometry(1, 14, 12);
                g.scale(s.rx, s.ry, s.rz);
                return g;
            });
            const m = new THREE.Mesh(segGeo, grubBodyMat);
            m.position.set(s.x, s.y, s.z);
            grp.add(m);

            // Transverse intersegmental crease ring
            if (i < segs.length - 1) {
                const crGeo = cachedGeo(`food_grub_cr_${i}`, () => new THREE.TorusGeometry(s.ry * 0.96, 0.010, 6, 16));
                const cr = new THREE.Mesh(crGeo, creaseMat);
                cr.position.set(s.x + (segs[i + 1].x - s.x) * 0.5, s.y + (segs[i + 1].y - s.y) * 0.5, s.z);
                cr.rotation.y = Math.PI * 0.5;
                grp.add(cr);
            }

            // Lateral breathing spiracles (tiny pores on flanks)
            if (i >= 1 && i <= 5) {
                const spGeo = cachedGeo('food_grub_spiracle', () => new THREE.SphereGeometry(0.014, 6, 6));
                const spL = new THREE.Mesh(spGeo, spiracleMat);
                spL.position.set(s.x, s.y + 0.01, s.z + s.rz * 0.88);
                grp.add(spL);
                const spR = new THREE.Mesh(spGeo, spiracleMat);
                spR.position.set(s.x, s.y + 0.01, s.z - s.rz * 0.88);
                grp.add(spR);
            }
        }

        // 3 pairs of jointed claw legs reaching forward from thoracic segments 4, 5, 6
        const legGeo = cachedGeo('food_grub_leg', () => {
            const g = new THREE.CylinderGeometry(0.013, 0.007, 0.08, 6);
            g.translate(0, -0.04, 0);
            return g;
        });
        const clawGeo = cachedGeo('food_grub_claw', () => {
            const g = new THREE.ConeGeometry(0.009, 0.035, 6);
            g.rotateX(Math.PI);
            return g;
        });
        const legPositions = [
            { x: 0.10, y: -0.01, z: 0.09, rotZ: -0.4, rotX: 0.5 },
            { x: 0.17, y: 0.02,  z: 0.08, rotZ: -0.5, rotX: 0.4 },
            { x: 0.23, y: 0.06,  z: 0.07, rotZ: -0.6, rotX: 0.3 },
            { x: 0.10, y: -0.01, z: -0.09, rotZ: -0.4, rotX: -0.5 },
            { x: 0.17, y: 0.02,  z: -0.08, rotZ: -0.5, rotX: -0.4 },
            { x: 0.23, y: 0.06,  z: -0.07, rotZ: -0.6, rotX: -0.3 },
        ];
        for (const lp of legPositions) {
            const legHolder = new THREE.Group();
            legHolder.position.set(lp.x, lp.y, lp.z);
            legHolder.rotation.z = lp.rotZ;
            legHolder.rotation.x = lp.rotX;
            const legMesh = new THREE.Mesh(legGeo, legMat);
            legHolder.add(legMesh);
            const clawMesh = new THREE.Mesh(clawGeo, mandibleMat);
            clawMesh.position.set(0, -0.08, 0.01);
            legHolder.add(clawMesh);
            grp.add(legHolder);
        }

        // Hard chestnut chitinous head capsule
        const headGeo = cachedGeo('food_grub_head', () => {
            const g = new THREE.SphereGeometry(0.085, 14, 12);
            g.scale(1.15, 1.0, 1.05);
            return g;
        });
        const head = new THREE.Mesh(headGeo, chitinHeadMat);
        head.position.set(0.30, 0.11, -0.02);
        grp.add(head);

        // Dark biting mandibles / pincers
        const mandGeo = cachedGeo('food_grub_mandible', () => {
            const g = new THREE.ConeGeometry(0.018, 0.06, 6);
            g.rotateZ(Math.PI * 0.7);
            return g;
        });
        const mandL = new THREE.Mesh(mandGeo, mandibleMat);
        mandL.position.set(0.36, 0.08, 0.02);
        grp.add(mandL);
        const mandR = new THREE.Mesh(mandGeo, mandibleMat);
        mandR.position.set(0.36, 0.08, -0.06);
        mandR.rotation.y = Math.PI;
        grp.add(mandR);

        // Glossy stemmata eyes
        const eyeGeo = cachedGeo('food_grub_eye', () => new THREE.SphereGeometry(0.016, 8, 8));
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(0.34, 0.14, 0.06);
        grp.add(eyeL);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(0.34, 0.14, -0.10);
        grp.add(eyeR);
    }
    else if (t === 'grub_dandelion') {
        // Fluffy white radial dandelion seed parasol canopy
        const parasolMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
        const stemMat = solid(0x4ade80, 0.6);
        const stem = new THREE.Mesh(cachedGeo('food_dandelion_stem_lifelike', () => new THREE.CylinderGeometry(0.018, 0.016, 0.44, 6)), stemMat);
        stem.position.y = 0.16;
        grp.add(stem);

        // Radial puff parasol dome
        const tuftGeo = cachedGeo('food_dandelion_tuft_lifelike', () => new THREE.SphereGeometry(0.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58));
        const tuft = new THREE.Mesh(tuftGeo, parasolMat);
        tuft.position.y = 0.35;
        grp.add(tuft);

        // 16 radiating white filament lines with feathery tufts at tips
        const rayGeo = cachedGeo('food_dand_ray_lifelike', () => new THREE.CylinderGeometry(0.005, 0.005, 0.38, 3));
        const tipStarGeo = cachedGeo('food_dand_tip_star', () => new THREE.SphereGeometry(0.024, 6, 6));
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            const r = new THREE.Mesh(rayGeo, parasolMat);
            r.position.set(Math.cos(a) * 0.18, 0.38, Math.sin(a) * 0.18);
            r.rotation.x = Math.sin(a) * 0.55;
            r.rotation.z = -Math.cos(a) * 0.55;
            grp.add(r);

            const star = new THREE.Mesh(tipStarGeo, parasolMat);
            star.position.set(Math.cos(a) * 0.36, 0.46, Math.sin(a) * 0.36);
            grp.add(star);
        }

        // --- LIFELIKE WRIGGLING CATERPILLAR / GRUB CLINGING TO DANDELION STEM ---
        const grubBodyMat = new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            roughness: 0.25,
        });
        const chitinHeadMat = new THREE.MeshStandardMaterial({
            color: 0x78350f,
            roughness: 0.16,

        });
        const mandibleMat = new THREE.MeshStandardMaterial({ color: 0x3b1204, roughness: 0.25 });
        const legMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35});
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
        const spiracleMat = new THREE.MeshBasicMaterial({ color: 0x78350f });

        // Sinuous S-curved wriggling caterpillar body
        const dSegs = [
            { x: -0.07, y: -0.32, z: 0.02, rx: 0.060, ry: 0.065, rz: 0.060 }, // tail curled back
            { x: -0.04, y: -0.25, z: 0.03, rx: 0.080, ry: 0.085, rz: 0.080 }, // lower abdomen
            { x: 0.02,  y: -0.18, z: 0.02, rx: 0.098, ry: 0.105, rz: 0.100 }, // abdomen
            { x: 0.06,  y: -0.10, z: -0.01, rx: 0.105, ry: 0.115, rz: 0.110 },// mid body
            { x: 0.05,  y: -0.02, z: -0.02, rx: 0.095, ry: 0.105, rz: 0.100 },// metathorax
            { x: 0.02,  y: 0.05,  z: 0.00,  rx: 0.085, ry: 0.092, rz: 0.085 }, // prothorax clutching stem
        ];

        for (let i = 0; i < dSegs.length; i++) {
            const s = dSegs[i];
            const segGeo = cachedGeo(`food_dand_seg_${i}`, () => {
                const g = new THREE.SphereGeometry(1, 14, 12);
                g.scale(s.rx, s.ry, s.rz);
                return g;
            });
            const m = new THREE.Mesh(segGeo, grubBodyMat);
            m.position.set(s.x, s.y, s.z);
            grp.add(m);

            // Lateral spiracle dots
            if (i >= 1 && i <= 4) {
                const spGeo = cachedGeo('food_grub_spiracle', () => new THREE.SphereGeometry(0.014, 6, 6));
                const sp = new THREE.Mesh(spGeo, spiracleMat);
                sp.position.set(s.x + s.rx * 0.9, s.y, s.z);
                grp.add(sp);
            }
        }

        // 3 pairs of jointed claw legs wrapped clutching around the green stem
        const legClingGeo = cachedGeo('food_grub_leg_cling', () => {
            const g = new THREE.CylinderGeometry(0.012, 0.007, 0.07, 6);
            g.translate(0, -0.035, 0);
            return g;
        });
        const clingY = [-0.01, 0.03, 0.07];
        for (const cy of clingY) {
            const legL = new THREE.Mesh(legClingGeo, legMat);
            legL.position.set(0.03, cy, 0.04);
            legL.rotation.z = 0.8;
            legL.rotation.x = -0.4;
            grp.add(legL);

            const legR = new THREE.Mesh(legClingGeo, legMat);
            legR.position.set(0.03, cy, -0.04);
            legR.rotation.z = 0.8;
            legR.rotation.x = 0.4;
            grp.add(legR);
        }

        // Chitinous head capsule clutching near stem
        const headGeo = cachedGeo('food_dand_head', () => {
            const g = new THREE.SphereGeometry(0.08, 14, 12);
            g.scale(1.1, 1.0, 1.0);
            return g;
        });
        const head = new THREE.Mesh(headGeo, chitinHeadMat);
        head.position.set(-0.01, 0.12, 0.01);
        grp.add(head);

        // Mandibles biting toward stem
        const mandGeo = cachedGeo('food_grub_mandible', () => {
            const g = new THREE.ConeGeometry(0.018, 0.06, 6);
            g.rotateZ(Math.PI * 0.7);
            return g;
        });
        const mand = new THREE.Mesh(mandGeo, mandibleMat);
        mand.position.set(-0.01, 0.17, 0.01);
        mand.rotation.z = Math.PI * 0.8;
        grp.add(mand);

        // Stemmata eyes
        const eyeGeo = cachedGeo('food_grub_eye', () => new THREE.SphereGeometry(0.016, 8, 8));
        const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
        eyeL.position.set(0.04, 0.14, 0.06);
        grp.add(eyeL);
        const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
        eyeR.position.set(0.04, 0.14, -0.06);
        grp.add(eyeR);
    }
    else if (t === 'berry') {
        // Plump glossy crimson-magenta forest berry with tiny green calyx leaves
        const berryMat = new THREE.MeshStandardMaterial({ color: 0xe01e5a, roughness: 0.18});
        const main = new THREE.Mesh(cachedGeo('food_berry_main', () => new THREE.SphereGeometry(0.32, 24, 18)), berryMat);
        main.scale.set(1.0, 1.12, 1.0);
        grp.add(main);
        // Drupelet bumps
        const bumpGeo = cachedGeo('food_berry_bump', () => new THREE.SphereGeometry(0.11, 12, 10));
        for (let i = 0; i < 12; i++) {
            const phi = Math.acos(1 - (2 * (i + 0.5)) / 12);
            const theta = Math.PI * (1 + Math.sqrt(5)) * i;
            const b = new THREE.Mesh(bumpGeo, berryMat);
            b.position.set(0.24 * Math.sin(phi) * Math.cos(theta), 0.26 * Math.cos(phi), 0.24 * Math.sin(phi) * Math.sin(theta));
            grp.add(b);
        }
        const leafMat = solid(0x3ca842, 0.55);
        for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2;
            const lf = new THREE.Mesh(bumpGeo, leafMat);
            lf.scale.set(1.3, 0.35, 0.7);
            lf.position.set(Math.cos(a) * 0.12, 0.34, Math.sin(a) * 0.12);
            lf.rotation.y = -a;
            grp.add(lf);
        }
    }
    else if (type === 'corn') {
        // Golden kernel corn cob segment
        const cobGeo = cachedGeo('food_corn', () => {
            const g = new THREE.SphereGeometry(0.32, 24, 18);
            const pos = g.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
                const y = pos.getY(i);
                const taper = y > 0 ? 1 - 0.3 * (y / 0.32) : 1 + 0.15 * (-y / 0.32);
                pos.setX(i, pos.getX(i) * taper * 0.95);
                pos.setY(i, y * 1.25);
                pos.setZ(i, pos.getZ(i) * 0.65);
            }
            colorize(g, (_x, y) => C(0xf59e0b).lerp(C(0xffe566), clamp01((y + 0.4) / 0.8)));
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(cobGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22}));
        grp.add(m);
    }
    else if (type === 'cinder_acorn') {
        // Glowing volcanic ember acorn for Phoenix / Piranha Finch
        const nut = new THREE.Mesh(cachedGeo('food_acorn_nut', () => new THREE.SphereGeometry(0.28, 22, 16)), new THREE.MeshStandardMaterial({ color: 0xff4500, emissive: new THREE.Color(0xff2200), emissiveIntensity: 0.45, roughness: 0.25}));
        nut.scale.set(0.95, 1.2, 0.95);
        nut.position.y = -0.05;
        grp.add(nut);
        const cap = new THREE.Mesh(cachedGeo('food_acorn_cap', () => new THREE.SphereGeometry(0.31, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)), solid(0x4a2511, 0.85));
        cap.position.y = 0.06;
        grp.add(cap);
    }
    else {
        // Classic golden sunflower/millet seed teardrop
        const seedGeo = cachedGeo('food_seed', () => {
            const g = new THREE.SphereGeometry(0.28, 22, 16);
            const pos = g.getAttribute('position');
            for (let i = 0; i < pos.count; i++) {
                const y = pos.getY(i);
                const taper = y > 0 ? 1 - 0.42 * (y / 0.28) : 1;
                pos.setX(i, pos.getX(i) * taper * 0.85);
                pos.setY(i, y * 1.25);
                pos.setZ(i, pos.getZ(i) * 0.62);
            }
            colorize(g, (x, y) => C(0xc29238).lerp(C(0xf7d87c), clamp01((y + 0.35) / 0.7 + 0.15 * Math.cos(x * 18))));
            g.computeVertexNormals();
            return g;
        });
        const m = new THREE.Mesh(seedGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3}));
        grp.add(m);
    }
    return shadow(grp);
}
/** Sculpted 3D feather drop (silver, gold, or exotic plume). */
export function buildFeather3D(c0, c1, accent) {
    const grp = new THREE.Group();
    const geo = featherGeometry(1.15, 0.28, c0, c1, 0.08);
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.15,
        side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0.55, 0, 0);
    mesh.rotation.z = -0.35;
    grp.add(shadow(mesh));
    return grp;
}
/** Sculpted 3D faceted crystal gem. */
export function buildGem3D(color = 0x38bdf8) {
    const grp = new THREE.Group();
    const geo = cachedGeo('gem_octa', () => new THREE.OctahedronGeometry(0.42, 1));
    const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.08,
        metalness: 0.2,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.22,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(0.95, 1.25, 0.75);
    grp.add(shadow(m));
    return grp;
}
/** Sculpted 3D Orchid Moth (dropped by Orchid Mantis, eaten by Canopy Chameleon). */
export function buildOrchidMoth3D() {
    const grp = new THREE.Group();
    const creamMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.35,
    });
    const wingMat = new THREE.MeshStandardMaterial({
        color: 0xf9a8d4,
        roughness: 0.16,
        
        
        emissive: new THREE.Color(0xf472b6),
        emissiveIntensity: 0.16,
        side: THREE.DoubleSide,
    });
    const goldEdgeMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        roughness: 0.18,
        metalness: 0.65,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        roughness: 0.08,
    });

    // Fuzzy moth body (thorax + tapered abdomen)
    const bodyGeo = cachedGeo('moth_body', () => new THREE.CapsuleGeometry(0.11, 0.36, 8, 12));
    const body = new THREE.Mesh(bodyGeo, creamMat);
    body.rotation.x = Math.PI / 2;
    grp.add(shadow(body));

    const headGeo = cachedGeo('moth_head', () => new THREE.SphereGeometry(0.10, 12, 10));
    const head = new THREE.Mesh(headGeo, creamMat);
    head.position.set(0, 0.02, 0.25);
    grp.add(shadow(head));

    // Twin feathery golden antennae & dark eyes
    const eyeGeo = cachedGeo('moth_eye', () => new THREE.SphereGeometry(0.036, 8, 8));
    const antGeo = cachedGeo('moth_ant', () => new THREE.ConeGeometry(0.03, 0.22, 6));
    for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.075, 0.04, 0.30);
        grp.add(eye);

        const ant = new THREE.Mesh(antGeo, goldEdgeMat);
        ant.position.set(side * 0.08, 0.14, 0.34);
        ant.rotation.x = 0.65;
        ant.rotation.z = side * -0.42;
        grp.add(ant);
    }

    // Broad sculpted forewings & hindwings with golden-pearl spots
    const foreGeo = cachedGeo('moth_forewing', () => new THREE.SphereGeometry(0.34, 16, 12));
    const hindGeo = cachedGeo('moth_hindwing', () => new THREE.SphereGeometry(0.24, 14, 10));
    const spotGeo = cachedGeo('moth_spot', () => new THREE.SphereGeometry(0.08, 10, 8));
    for (const side of [-1, 1]) {
        const fw = new THREE.Mesh(foreGeo, wingMat);
        fw.scale.set(1.25, 0.06, 0.82);
        fw.position.set(side * 0.34, 0.14, 0.06);
        fw.rotation.z = side * 0.32;
        fw.rotation.y = side * -0.22;
        grp.add(shadow(fw));

        const spot = new THREE.Mesh(spotGeo, goldEdgeMat);
        spot.scale.set(1.0, 0.35, 1.0);
        spot.position.set(side * 0.42, 0.18, 0.08);
        grp.add(spot);

        const hw = new THREE.Mesh(hindGeo, wingMat);
        hw.scale.set(1.05, 0.06, 0.92);
        hw.position.set(side * 0.24, 0.08, -0.18);
        hw.rotation.z = side * 0.22;
        hw.rotation.y = side * 0.18;
        grp.add(shadow(hw));
    }

    return grp;
}
/** Sculpted 3D translucent golden Sun Amber gem with a suspended emerald fern core (dropped by Canopy Chameleon). */
export function buildSunAmber3D() {
    const grp = new THREE.Group();
    const amberMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.06,
        metalness: 0.08,
        
        transparent: true,
        opacity: 0.92,
        emissive: new THREE.Color(0xd97706),
        emissiveIntensity: 0.24,
    });
    const coreMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        roughness: 0.2,
        metalness: 0.3,
        emissive: new THREE.Color(0x10b981),
        emissiveIntensity: 0.35,
    });
    const rimGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        roughness: 0.12,
        metalness: 0.85,
    });

    // Faceted teardrop / cabochon Sun Amber body
    const gemGeo = cachedGeo('sun_amber_gem', () => new THREE.OctahedronGeometry(0.42, 1));
    const gem = new THREE.Mesh(gemGeo, amberMat);
    gem.scale.set(0.95, 1.24, 0.72);
    grp.add(shadow(gem));

    // Suspended emerald leaf-sparkle inclusion inside the amber
    const coreGeo = cachedGeo('sun_amber_core', () => new THREE.OctahedronGeometry(0.14, 0));
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.scale.set(0.85, 1.35, 0.55);
    core.rotation.z = 0.25;
    grp.add(core);

    // Delicate golden filigree orbit ring
    const ringGeo = cachedGeo('sun_amber_ring', () => new THREE.TorusGeometry(0.32, 0.024, 8, 22));
    const ring = new THREE.Mesh(ringGeo, rimGoldMat);
    ring.rotation.x = Math.PI * 0.38;
    ring.rotation.y = 0.35;
    grp.add(ring);

    return grp;
}
/** Sculpted 3D iridescent Forest Pearl cradled in an emerald-gold leaf cup (dropped by Canopy Chameleon). */
export function buildPearl3D() {
    const grp = new THREE.Group();
    const pearlMat = new THREE.MeshStandardMaterial({
        color: 0xfefce8,
        roughness: 0.06,
        metalness: 0.12,
        
        
        emissive: new THREE.Color(0xa7f3d0),
        emissiveIntensity: 0.22,
    });
    const leafMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.22,
        metalness: 0.35,
        emissive: new THREE.Color(0x047857),
        emissiveIntensity: 0.14,
    });
    const rimGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        roughness: 0.16,
        metalness: 0.8,
    });

    // Iridescent Forest Pearl orb
    const orbGeo = cachedGeo('forest_pearl_orb', () => new THREE.SphereGeometry(0.36, 22, 18));
    const orb = new THREE.Mesh(orbGeo, pearlMat);
    orb.position.set(0, 0.08, 0);
    grp.add(shadow(orb));

    // Cradling emerald leaf-shell petals at the base
    const petalGeo = cachedGeo('forest_pearl_petal', () => new THREE.SphereGeometry(0.28, 12, 10));
    for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, leafMat);
        petal.scale.set(1.05, 0.35, 1.35);
        petal.position.set(Math.sin(ang) * 0.22, -0.18, Math.cos(ang) * 0.22);
        petal.rotation.y = ang;
        petal.rotation.x = 0.42;
        grp.add(shadow(petal));
    }

    // Golden calyx ring under the pearl
    const ringGeo = cachedGeo('forest_pearl_ring', () => new THREE.TorusGeometry(0.24, 0.04, 8, 18));
    const ring = new THREE.Mesh(ringGeo, rimGoldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, -0.16, 0);
    grp.add(ring);

    return grp;
}
const REST_P = { x: 0.1, y: 0.5 };
export class Songbird3D {
    group = new THREE.Group();
    root = new THREE.Group();
    props = new THREE.Group();
    onChirp;
    autoplay = true;
    time = 0;
    isFalcon;
    isVulture = false;
    isToucan;
    palette;
    speciesKey;
    stageNum;
    pivot = new THREE.Group();
    inner = new THREE.Group();
    head = new THREE.Group();
    upperJaw = new THREE.Group();
    lowerJaw = new THREE.Group();
    beakTip = new THREE.Object3D();
    throatMesh;
    crownMesh;
    carriedTwig;
    eyes: { lid: THREE.Mesh; pupil?: THREE.Mesh; basePos?: THREE.Vector3 }[] = [];
    crest = [];
    wings = [];
    tail = new THREE.Group();
    legs = [];
    thighs = [];
    hipL = new THREE.Object3D();
    hipR = new THREE.Object3D();
    ledgeTop = 0;
    twig;
    twigRest = new THREE.Vector3(2.0, 0.5, 0);
    twigVel = new THREE.Vector3();
    twigFalling = false;
    seed;
    notes = [];
    gulpTimer = 0;
    S = {
        yaw: new Spring(70, 11),
        bodyY: new Spring(160, 15),
        bodyPitch: new Spring(80, 11),
        bodyRoll: new Spring(60, 9),
        squash: new Spring(220, 14),
        headYaw: new Spring(60, 9),
        headPitch: new Spring(70, 9),
        headRoll: new Spring(60, 9),
        lunge: new Spring(90, 11),
        jaw: new Spring(420, 26),
        wingSpread: new Spring(140, 16),
        wingFlap: new Spring(180, 18),
        tailPitch: new Spring(55, 5),
        tailYaw: new Spring(55, 5),
        grip: new Spring(260, 20),
        footLift: new Spring(300, 24),
        crest: new Spring(40, 4),
        throat: new Spring(200, 14),
        squint: new Spring(160, 18),
    };
    action = null;
    yawTarget = 0;
    blinkT = -1;
    blinkNext = 2 + Math.random() * 2;
    blinkDouble = false;
    gazeNext = 1.2;
    gaze = { yaw: 0, pitch: 0, roll: 0 };
    wagNext = 3;
    wagT = -1;
    flutterNext = 7;
    flutterT = -1;
    autoNext = 6;
    headPrev = 0;
    headVel = 0;
    flapPhase = -0.35;
    wasFlying = false;
    birdMaterials: {
        mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
        origColor: THREE.Color;
        origEmissive: THREE.Color;
        origEmissiveIntensity: number;
        origRoughness: number;
        origMetalness: number;
    }[] = [];
    hunger = 0;
    targetHunger = 0;
    constructor(opts: any = {}) {
        this.speciesKey = opts.species ?? 'sparrow';
        this.stageNum = opts.stage ?? 2;
        this.isVulture = this.speciesKey === 'vulture';
        this.isFalcon = ['falcon', 'piranha_finch', 'hawk', 'wyvern', 'forest_falcon'].includes(this.speciesKey);
        this.isToucan = this.speciesKey === 'toucan';
        // Raptors turn slowly and deliberately, like a hunter, instead of snapping around
        if (this.isFalcon || this.isVulture)
            this.S.yaw = new Spring(14, 7.2);
        this.palette = opts.palette ?? getSpeciesPalette(this.speciesKey, this.stageNum);
        const p = this.palette;
        this.group.add(this.root, this.props);
        this.root.add(this.pivot);
        this.pivot.position.set(REST_P.x, REST_P.y, 0);
        this.inner.position.set(-REST_P.x, -REST_P.y, 0);
        this.pivot.add(this.inner);
        // ---- body
        const bodyGeo = this.isVulture ? buildVultureBodyGeometry(p) : this.isToucan ? buildToucanBodyGeometry(p) : this.isFalcon ? buildFalconBodyGeometry(p) : buildBodyGeometry(p);
        const bMat = this.isToucan
            ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, sheen: 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x22222e) })
            : featherMat(0.82);
        const body = new THREE.Mesh(bodyGeo, bMat);
        this.inner.add(shadow(body));
        // hips (soft feathered thighs / raptor trousers) + hip anchors
        if (this.isFalcon) {
            // Smooth sculpted teardrop feathered raptor "trousers" (tibiotarsus feather flags) with dark horizontal barring
            const trouserGeo = cachedGeo(`falcon_trouser_v3_${p.belly.toString(16)}`, () => {
                const g = new THREE.SphereGeometry(1, 28, 22);
                const pos = g.getAttribute('position');
                for (let i = 0; i < pos.count; i++) {
                    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                    const u = (y + 1) * 0.5; // 0 at ankle cuff, 1 at hip inside belly
                    const flare = Math.sin(u * Math.PI * 0.85) * 0.65 + 0.35 * u;
                    const ruff = (1 - u) * 0.05 * Math.sin(Math.atan2(z, x) * 7);
                    pos.setXYZ(i, x * (0.28 * flare + ruff), y * 0.46, z * (0.23 * flare + ruff));
                }
                colorize(g, (x, y) => {
                    const base = C(0xf2e4cc).lerp(C(p.belly), 0.35);
                    const bar = Math.pow(0.5 + 0.5 * Math.sin(y * 34 + x * 4), 2.8);
                    return base.lerp(C(0x1e2530), 0.6 * bar);
                });
                g.computeVertexNormals();
                return g;
            });
            for (const s of [1, -1]) {
                const tr = new THREE.Mesh(trouserGeo, featherMat(0.84));
                tr.position.set(-0.04, 1.02, s * 0.36);
                tr.rotation.z = 0.04;
                this.inner.add(shadow(tr));
                this.thighs.push(tr);
                const hip = s > 0 ? this.hipL : this.hipR;
                hip.position.set(0.0, 0.68, s * 0.42);
                this.inner.add(hip);
            }
        }
        else {
            const thighMat = solid(this.isToucan ? 0x0a0a0e : p.belly, 0.85, { sheen: 0.2, sheenColor: C(0x22222e), sheenRoughness: 0.6 });
            const thighGeo = cachedGeo('bird_thigh', () => new THREE.SphereGeometry(1, 16, 12));
            for (const s of [1, -1]) {
                const th = new THREE.Mesh(thighGeo, thighMat);
                if (this.isToucan) {
                    th.scale.set(0.24, 0.28, 0.22);
                    th.position.set(-0.02, 0.70, s * 0.36);
                } else {
                    th.scale.set(0.34, 0.4, 0.26);
                    th.position.set(0.0, 0.85, s * 0.5);
                }
                this.inner.add(shadow(th));
                this.thighs.push(th);
                const hip = s > 0 ? this.hipL : this.hipR;
                hip.position.set(this.isToucan ? -0.02 : 0.0, this.isToucan ? 0.58 : 0.7, s * (this.isToucan ? 0.36 : 0.46));
                this.inner.add(hip);
            }
        }
        // ---- head, with neck pivot
        if (this.isToucan) {
            this.head.position.set(0.30, 2.68, 0);
            this.inner.add(this.head);
            const hMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, sheen: 0.2, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x22222e) });
            this.head.add(shadow(new THREE.Mesh(buildToucanHeadGeometry(p), hMat)));
        }
        else if (this.isVulture) {
            this.head.position.set(0.78, 2.74, 0);
            this.inner.add(this.head);
            const vHeadMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.68, metalness: 0, sheen: 0.25, sheenRoughness: 0.6 });
            this.head.add(shadow(new THREE.Mesh(buildVultureHeadGeometry(), vHeadMat)));
        }
        else if (this.isFalcon) {
            this.head.position.set(0.54, 2.86, 0);
            this.inner.add(this.head);
            this.head.add(shadow(new THREE.Mesh(buildFalconHeadGeometry(p), featherMat(0.82))));
        }
        else {
            this.head.position.set(0.82, 2.3, 0);
            this.inner.add(this.head);
            this.head.add(shadow(new THREE.Mesh(buildHeadGeometry(p, this.isToucan), featherMat(0.82))));
        }
        this.buildFace();
        this.buildBeak();
        this.buildCrest();
        if (this.isVulture) {
            // Pleated Gourmet Chef Toque Blanche perched on the vulture's bald crown
            const hatMat = solid(0xfafaf9, 0.82, { sheen: 0.22 });
            const hatGroup = new THREE.Group();
            hatGroup.position.set(-0.02, 0.50, 0);
            hatGroup.rotation.z = 0.14;
            const band = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 18), hatMat));
            band.position.y = 0.12;
            hatGroup.add(band);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const puff = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), hatMat));
                puff.position.set(Math.cos(a) * 0.14, 0.34, Math.sin(a) * 0.14);
                hatGroup.add(puff);
            }
            const topPuff = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), hatMat));
            topPuff.position.set(0, 0.42, 0);
            hatGroup.add(topPuff);
            this.head.add(hatGroup);
        }
        // ---- royal crown (for stage 3 King Songbird or Royal birds)
        this.crownMesh = buildCrown3D();
        this.crownMesh.position.set(-0.02, this.isFalcon ? 0.56 : 0.65, 0);
        this.crownMesh.rotation.z = 0.08;
        this.crownMesh.visible = !!(opts.isRoyal || this.stageNum === 3);
        this.head.add(this.crownMesh);
        // ---- carried twig (attached to upperJaw for in-game nest building)
        this.carriedTwig = buildTwig();
        this.carriedTwig.position.set(0.42, -0.1, 0);
        this.carriedTwig.rotation.set(0, Math.PI / 2, 0.1);
        this.carriedTwig.scale.setScalar(0.85);
        this.carriedTwig.visible = false;
        this.upperJaw.add(this.carriedTwig);
        // ---- wings (mirrored pair)
        for (const s of [1, -1]) {
            const mount = new THREE.Group();
            if (this.isFalcon || this.isVulture) {
                mount.position.set(0.14, 2.26, s * 0.72);
            }
            else if (this.isToucan) {
                mount.position.set(0.06, 1.82, s * 0.52);
            }
            else {
                mount.position.set(0.08, 1.84, s * 0.72);
            }
            mount.scale.z = s;
            const wing = this.isToucan ? buildToucanWing(p) : (this.isFalcon || this.isVulture) ? buildFalconWing(p) : buildWing(p);
            mount.add(wing);
            shadow(wing);
            this.inner.add(mount);
            this.wings.push(wing);
        }
        // ---- tail
        if (this.isToucan) {
            this.tail.position.set(-0.48, 0.65, 0);
        }
        else if (this.isFalcon || this.isVulture) {
            this.tail.position.set(-1.26, 0.86, 0);
        }
        else {
            this.tail.position.set(-1.78, 1.38, 0);
        }
        const tail = this.isToucan ? buildToucanTail(p) : this.isFalcon ? buildFalconTail(p) : buildTail(p);
        shadow(tail);
        this.tail.add(tail);
        this.tail.userData.fan = tail;
        this.inner.add(this.tail);
        // ---- legs (live under root so feet stay planted)
        this.buildLegs();
        // ---- species & growth stage anatomical morphs
        if (this.stageNum === 0) {
            // Cute baby chick: bigger head, stubby tail, compact wings
            this.head.scale.setScalar(1.2);
            this.tail.scale.setScalar(0.6);
            this.wings.forEach((w) => w.parent?.scale.set(0.82, 0.82, w.parent.scale.z * 0.85));
        }
        else if (this.stageNum === 1) {
            this.head.scale.setScalar(1.08);
            this.tail.scale.setScalar(0.82);
        }
        if (this.speciesKey === 'phoenix') {
            this.tail.scale.set(1.38, 1.15, 1.2);
        }
        else if (this.speciesKey === 'hummingbird') {
            this.tail.scale.set(0.85, 0.9, 0.9);
        }
        else if (this.speciesKey === 'owl') {
            this.tail.scale.set(0.72, 0.8, 0.85);
            this.head.scale.multiply(new THREE.Vector3(1.06, 1.08, 1.24));
            // Feathered ear tufts (plumicorns) on top of the owl's broad head
            const tuftGeo = cachedGeo('owl_ear_tuft', () => new THREE.ConeGeometry(0.11, 0.34, 8));
            const tuftMat = solid(this.palette.back, 0.85, { sheen: 0.45 });
            for (const s of [1, -1]) {
                const tuft = new THREE.Mesh(tuftGeo, tuftMat);
                tuft.position.set(0.10, 0.72, s * 0.42);
                tuft.rotation.x = s * 0.42;
                tuft.rotation.z = -0.22;
                this.head.add(tuft);
            }
            // Subtle warm-brown speckled chest barring on the belly
            const fleckGeo = cachedGeo('owl_chest_fleck', () => new THREE.SphereGeometry(0.06, 8, 6));
            const fleckMat = solid(0x6d4c41, 0.9);
            const flecks: [number, number, number][] = [
                [0.77, 0.14, 0.0], [0.75, -0.02, 0.18], [0.75, -0.02, -0.18],
                [0.71, -0.18, 0.11], [0.71, -0.18, -0.11], [0.73, 0.06, 0.28], [0.73, 0.06, -0.28],
            ];
            for (const [fx, fy, fz] of flecks) {
                const fl = new THREE.Mesh(fleckGeo, fleckMat);
                fl.scale.set(0.16, 1.35, 0.9);
                fl.position.set(fx, fy + 1.55, fz);
                this.inner.add(fl);
            }
        }
        else if (this.speciesKey === 'penguin') {
            this.tail.scale.set(0.72, 0.8, 0.85);
        }
        this.buildTwigAndProps(opts.props !== false);
        this.calibrateTwig();
        this.applyChannels(this.idleChannels());
        this.recordMaterials();
        if (opts.hungry) {
            this.setHungry(true);
        }
    }
    // ------------------------------------------------------------- construction
    buildFace() {
        const isPredatorOrFierce = ['piranha_finch', 'falcon', 'hawk', 'crow', 'vulture', 'wyvern'].includes(this.speciesKey);
        const isOwl = this.speciesKey === 'owl';
        // Peregrine falcons have deep dark obsidian-brown eyes; toucans have dark hazel/black eyes in a blue orbital ring
        const irisColor = this.isToucan ? 0x221810 : this.isFalcon ? 0x2a1408 : isOwl ? 0xf59e0b : isPredatorOrFierce ? 0xd9381e : this.speciesKey === 'phoenix' ? 0xffaa00 : 0x5a2a10;
        const eyeScale = this.isToucan ? 0.52 : this.isVulture ? 0.80 : this.isFalcon ? 1.02 : isOwl ? 1.30 : this.stageNum === 0 ? 1.14 : 1.0;
        const eyeDir = (s) => (this.isFalcon || this.isVulture)
            ? new THREE.Vector3(0.58, 0.12, 0.78 * s).normalize()
            : isOwl
            ? new THREE.Vector3(0.78, 0.22, 0.52 * s).normalize()
            : this.isToucan
            ? new THREE.Vector3(0.48, 0.16, 0.85 * s).normalize()
            : new THREE.Vector3(0.52, 0.2, 0.82 * s).normalize();
        for (const s of [1, -1]) {
            const d = eyeDir(s);
            const surf = this.isVulture
                ? falconHeadShape(d.x, d.y, d.z).multiplyScalar(0.86)
                : this.isFalcon
                ? falconHeadShape(d.x, d.y, d.z)
                : this.isToucan
                ? toucanHeadShape(d.x, d.y, d.z)
                : headShape(d.x, d.y, d.z);
            const eye = new THREE.Group();
            eye.position.copy(surf).multiplyScalar(this.isFalcon ? 0.96 : 0.97);
            eye.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
            eye.scale.setScalar(eyeScale);
            // Authentic Toco Toucan Eye Anatomy:
            // Vivid cobalt-blue fleshy orbital ring directly encircling the eyeball, nested in the golden-orange bare skin
            if (this.isToucan) {
                const blueRing = new THREE.Mesh(
                    cachedGeo('toucan_blue_ring_v5', () => new THREE.TorusGeometry(0.18, 0.035, 16, 32)),
                    solid(0x1976d2, 0.35, { clearcoat: 0.35 })
                );
                blueRing.position.z = 0.045;
                blueRing.scale.set(1.0, 0.96, 0.7);
                eye.add(blueRing);
            }
            // Golden-yellow bare orbital eye ring characteristic of Peregrine Falcons
            if (isOwl) {
                const disc = new THREE.Mesh(
                    cachedGeo('owl_facial_disc', () => new THREE.TorusGeometry(0.24, 0.055, 12, 24)),
                    solid(0xe7dcc8, 0.85, { sheen: 0.4 })
                );
                disc.position.z = 0.01;
                disc.scale.set(1.05, 1.05, 0.5);
                eye.add(disc);
            }
            if (this.isFalcon) {
                const orbitalRing = new THREE.Mesh(cachedGeo('falcon_orbital_ring_v2', () => new THREE.TorusGeometry(0.19, 0.028, 14, 32)), solid(0xf5b800, 0.42, { clearcoat: 0.35 }));
                orbitalRing.position.z = 0.045;
                orbitalRing.scale.set(1.06, 0.96, 0.7);
                eye.add(orbitalRing);
            }
            const ball = new THREE.Mesh(cachedGeo('eye_ball', () => new THREE.SphereGeometry(0.205, 18, 14)), solid(0x1b0f0a, 0.08, { clearcoat: 1, clearcoatRoughness: 0.04 }));
            ball.scale.z = 0.85;
            ball.userData.isEye = true;
            const iris = new THREE.Mesh(cachedGeo('eye_iris', () => new THREE.SphereGeometry(0.15, 14, 10)), solid(irisColor, 0.2, { clearcoat: 1 }));
            iris.position.z = 0.06;
            iris.scale.z = 0.5;
            iris.userData.isEye = true;
            const pupil = new THREE.Mesh(cachedGeo('eye_pupil', () => new THREE.SphereGeometry(0.098, 12, 10)), solid(0x020202, 0.05, { clearcoat: 1 }));
            pupil.position.z = 0.1;
            pupil.scale.z = 0.5;
            pupil.userData.isEye = true;
            const glint = new THREE.Mesh(cachedGeo(this.isToucan ? 'eye_glint_toucan' : 'eye_glint1', () => new THREE.SphereGeometry(this.isToucan ? 0.035 : 0.055, 14, 12)), new THREE.MeshBasicMaterial({ color: 0xffffff }));
            glint.position.set(-0.05, 0.065, 0.165);
            glint.userData.isEye = true;
            eye.add(ball, iris, pupil, glint);
            if (!this.isToucan) {
                const glint2 = new THREE.Mesh(cachedGeo('eye_glint2', () => new THREE.SphereGeometry(0.026, 10, 8)), new THREE.MeshBasicMaterial({ color: 0xcfe9ff }));
                glint2.position.set(0.065, -0.07, 0.17);
                glint2.userData.isEye = true;
                glint2.userData.lodDetail = true;
                eye.add(glint2);
            }
            iris.userData.lodDetail = true;
            pupil.userData.lodDetail = true;
            // eyelid dome
            const lidColor = this.isVulture ? 0xb84a5a : this.isFalcon ? 0x161c26 : this.palette.back;
            const lidMat = solid(lidColor, 0.8, { sheen: 0.7, sheenColor: C(0xffffff) });
            const lid = new THREE.Mesh(cachedGeo('eye_lid', () => new THREE.SphereGeometry(0.222, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), lidMat);
            lid.rotation.x = -Math.PI / 2;
            lid.scale.set(1, 1.0, 1.0);
            lid.userData.lodDetail = true;
            eye.add(lid);
            // Fierce horizontal supraorbital brow ridge (heavy sculpted overhang giving raptors their intense glare)
            if (this.isFalcon || this.isVulture) {
                const browGeo = cachedGeo('falcon_brow_v2', () => {
                    const g = new THREE.CapsuleGeometry(0.054, 0.34, 8, 16);
                    // Rotate 90 deg so the capsule's long axis runs horizontally along X across the top of the eye!
                    g.rotateZ(Math.PI / 2);
                    g.scale(1.0, 0.75, 1.35);
                    return g;
                });
                const brow = new THREE.Mesh(browGeo, solid(0x111722, 0.8));
                // Positioned across the upper-front rim of the eye, angled downward toward the beak for a fierce glare
                brow.position.set(0.02, 0.145, 0.125);
                brow.rotation.z = s * -0.26;
                brow.rotation.y = s * -0.14;
                eye.add(brow);
                if (this.speciesKey === 'shrike') {
                    // Iconic Shrike black bandit mask extending from beak past eye
                    const maskGeo = cachedGeo('shrike_bandit_mask', () => {
                        const g = new THREE.CapsuleGeometry(0.095, 0.56, 8, 14);
                        g.rotateZ(Math.PI / 2);
                        g.scale(1.0, 0.85, 0.72);
                        return g;
                    });
                    const mask = new THREE.Mesh(maskGeo, solid(0x0b0d12, 0.85));
                    mask.position.set(-0.08, -0.01, -0.02);
                    mask.rotation.y = s * 0.22;
                    eye.add(mask);
                }
            }
            else if (isPredatorOrFierce) {
                const brow = new THREE.Mesh(cachedGeo('eye_brow', () => {
                    const g = new THREE.CapsuleGeometry(0.048, 0.28, 6, 12);
                    g.rotateZ(Math.PI / 2);
                    return g;
                }), solid(this.palette.wingTip, 0.75));
                brow.position.set(0.02, 0.15, 0.12);
                brow.rotation.z = s * -0.25;
                eye.add(brow);
            }
            this.head.add(eye);
            this.eyes.push({ lid, pupil, basePos: pupil.position.clone() });
        }
        // chin/throat pouch for gulping & singing
        const throatColor = this.isFalcon ? 0xfbf7ef : this.palette.belly;
        this.throatMesh = new THREE.Mesh(cachedGeo('throat_pouch', () => new THREE.SphereGeometry(1, 24, 18)), solid(throatColor, 0.8));
        this.throatMesh.position.set(0.3, -0.5, 0);
        this.throatMesh.scale.setScalar(0.001);
        this.head.add(this.throatMesh);
    }
    buildBeak() {
        const p = this.palette;
        const mount = new THREE.Group();
        mount.position.set((this.isFalcon || this.isVulture) ? 0.56 : 0.62, (this.isFalcon || this.isVulture) ? -0.02 : -0.08, 0);
        if (this.isToucan) {
            mount.position.set(0.18, -0.05, 0);
        }
        else if (this.speciesKey === 'pelican') {
            mount.scale.set(1.65, 1.15, 1.25);
        }
        else if (this.speciesKey === 'hummingbird') {
            mount.scale.set(1.85, 0.52, 0.52);
        }
        else if (this.stageNum === 0) {
            mount.scale.set(0.82, 0.9, 0.92);
        }
        const isHooked = ['piranha_finch', 'falcon', 'hawk', 'crow', 'vulture', 'wyvern', 'owl', 'phoenix'].includes(this.speciesKey);
        this.head.add(mount);
        const upperGeo = this.isToucan ? buildToucanBeakGeometry(2.70, 0.54, true) : this.isVulture ? buildFalconBeakGeometry(0.84, 0.24, true) : this.isFalcon ? buildFalconBeakGeometry(0.72, 0.26, true) : buildBeakGeometry(0.62, 0.22, p, true, isHooked);
        const upper = new THREE.Mesh(upperGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }));
        this.upperJaw.add(shadow(upper));
        this.upperJaw.position.set(0, 0.02, 0);
        mount.add(this.upperJaw);
        // Prominent fleshy golden-yellow raptor cere saddle at the base of the upper mandible
        if (this.isFalcon) {
            const cereGeo = cachedGeo('falcon_cere_v2', () => {
                const g = new THREE.SphereGeometry(0.23, 24, 18);
                g.scale(0.78, 0.88, 0.96);
                return g;
            });
            const cere = new THREE.Mesh(cereGeo, solid(0xf5b800, 0.36, { clearcoat: 0.45 }));
            cere.position.set(0.08, 0.07, 0);
            this.upperJaw.add(shadow(cere));
        }
        const lowerGeo = this.isToucan ? buildToucanBeakGeometry(2.35, 0.38, false) : this.isVulture ? buildFalconBeakGeometry(0.56, 0.16, false) : this.isFalcon ? buildFalconBeakGeometry(0.46, 0.17, false) : buildBeakGeometry(0.46, 0.16, p, false, false);
        const lower = new THREE.Mesh(lowerGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }));
        this.lowerJaw.add(shadow(lower));
        this.lowerJaw.position.set(0.02, this.isToucan ? -0.16 : (this.isFalcon || this.isVulture) ? -0.045 : -0.07, 0);
        mount.add(this.lowerJaw);
        // mouth interior (dark red) + tongue, tucked cleanly inside lower jaw so it only shows when jaw opens
        const mouth = new THREE.Mesh(cachedGeo('mouth_in', () => new THREE.SphereGeometry(1, 20, 14)), solid(0x6a0f1a, 0.6));
        mouth.scale.set(this.isFalcon ? 0.22 : 0.3, 0.06, 0.11);
        mouth.position.set(this.isFalcon ? 0.20 : 0.28, this.isFalcon ? -0.02 : -0.045, 0);
        this.lowerJaw.add(mouth);
        const tongue = new THREE.Mesh(cachedGeo('mouth_tongue', () => new THREE.SphereGeometry(1, 18, 12)), solid(0xff6b7a, 0.5));
        tongue.scale.set(this.isFalcon ? 0.16 : 0.2, 0.035, 0.075);
        tongue.position.set(this.isFalcon ? 0.22 : 0.3, -0.01, 0);
        this.lowerJaw.add(tongue);
        // nostrils (round tubercular falcon nostrils in the golden cere vs oval songbird nostrils)
        const nostrilGeo = cachedGeo('beak_nostril', () => new THREE.SphereGeometry(0.032, 12, 10));
        for (const s of [1, -1]) {
            if (this.isToucan)
                continue;
            const n = new THREE.Mesh(nostrilGeo, solid(this.isFalcon ? 0x1a1408 : 0x5a2d06, 0.45));
            if (this.isFalcon) {
                n.scale.set(1.0, 1.0, 0.85);
                n.position.set(0.14, 0.10, s * 0.16);
            }
            else {
                n.scale.set(1.5, 0.8, 0.8);
                n.position.set(0.12, 0.1, s * 0.12);
            }
            this.upperJaw.add(n);
        }
        this.beakTip.position.set(this.isToucan ? 2.68 : this.isFalcon ? 0.62 : 0.55, this.isToucan ? -0.32 : this.isFalcon ? -0.18 : -0.02, 0);
        this.upperJaw.add(this.beakTip);
    }
    buildCrest() {
        // Falcons have a sleek, flat, aerodynamic crown with no songbird feather tuft
        if (this.isFalcon || this.isToucan)
            return;
        const mat = featherMat(0.8);
        const defs = [
            { len: 0.6, w: 0.1, rot: 1.25, z: 0, x: 0.1 },
            { len: 0.5, w: 0.085, rot: 1.6, z: 0.07, x: -0.08 },
            { len: 0.5, w: 0.085, rot: 1.6, z: -0.07, x: -0.08 },
        ];
        for (const d of defs) {
            const g = featherGeometry(d.len, d.w, this.palette.wing, this.palette.wingTip, 0.12);
            const m = new THREE.Mesh(g, mat);
            m.position.set(d.x, 0.58, d.z);
            m.rotation.set(0, 0, d.rot);
            m.userData.base = d.rot;
            m.userData.zr = d.z;
            this.head.add(shadow(m));
            this.crest.push(m);
        }
    }
    buildLegs() {
        const legColor = this.isFalcon ? 0xf5b400 : this.palette.leg;
        const legMat = solid(legColor, 0.45, { sheen: 0.3, sheenColor: C(0xffe0b0) });
        const clawMat = solid(this.isFalcon ? 0x11151c : 0x3a2a1a, 0.25, { clearcoat: 0.7 });
        const tarsusR1 = this.isFalcon ? 0.068 : 0.052;
        const tarsusR2 = this.isFalcon ? 0.082 : 0.062;
        const ankleR = this.isFalcon ? 0.095 : 0.075;
        const toeR1 = this.isFalcon ? 0.052 : 0.04;
        const toeR2 = this.isFalcon ? 0.044 : 0.034;
        const clawR = this.isFalcon ? 0.044 : 0.03;
        const clawLen = this.isFalcon ? 0.165 : 0.1;
        for (const s of [1, -1]) {
            const hip = s > 0 ? this.hipL : this.hipR;
            const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(tarsusR1, tarsusR2, 1, 14), legMat);
            const ankle = new THREE.Mesh(new THREE.SphereGeometry(ankleR, 14, 12), legMat);
            const foot = new THREE.Group();
            foot.position.set(0.04, 0, s * (this.isFalcon ? 0.44 : this.isToucan ? 0.36 : 0.4));
            this.root.add(shadow(tarsus), shadow(ankle), foot);
            const toes = [];
            const addToe = (yaw, back) => {
                const root = new THREE.Group();
                root.rotation.y = yaw + (back ? Math.PI : 0);
                const len1 = back ? (this.isFalcon ? 0.18 : 0.15) : (this.isFalcon ? 0.23 : 0.2);
                const len2 = back ? (this.isFalcon ? 0.15 : 0.12) : (this.isFalcon ? 0.19 : 0.17);
                const mk = (L, r) => {
                    const gg = new THREE.CapsuleGeometry(r, L, 6, 12);
                    gg.rotateZ(Math.PI / 2);
                    gg.translate(L / 2 + r * 0.4, 0, 0);
                    return shadow(new THREE.Mesh(gg, legMat));
                };
                const s1 = new THREE.Group();
                s1.add(mk(len1, toeR1));
                const s2 = new THREE.Group();
                s2.position.x = len1 + 0.03;
                s2.add(mk(len2, toeR2));
                const s3 = new THREE.Group();
                s3.position.x = len2 + 0.03;
                const claw = new THREE.Mesh(new THREE.ConeGeometry(clawR, clawLen, 10), clawMat);
                claw.rotation.z = this.isFalcon ? -Math.PI / 2 - 0.32 : -Math.PI / 2;
                claw.position.set(clawLen * 0.45, this.isFalcon ? -0.018 : 0, 0);
                s3.add(claw);
                s2.add(s3);
                s1.add(s2);
                root.add(s1);
                foot.add(root);
                toes.push({ root, s1, s2, s3 });
            };
            if (this.isToucan) {
                // True Zygodactyl climbing feet (Toes II & III forward, I & IV backward) with stout curved bark-gripping claws!
                addToe(-0.24, false);
                addToe(0.24, false);
                addToe(-0.24, true);
                addToe(0.24, true);
            }
            else {
                addToe(-0.34, false);
                addToe(0, false);
                addToe(0.34, false);
                addToe(0, true);
            }
            if (this.isVulture) {
                // Gleaming silver Chef Knife gripped in the vulture's taloned foot!
                const knifeGroup = new THREE.Group();
                knifeGroup.position.set(0.14, -0.05, 0);
                knifeGroup.rotation.set(s * 0.14, 0, -0.18);
                const handleMat = solid(0x1e293b, 0.55, { sheen: 0.15 });
                const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.88 });
                const rivetMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.82 });

                const handle = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.06), handleMat));
                handle.position.set(-0.04, 0, 0);
                knifeGroup.add(handle);

                for (const rx of [-0.12, 0.03]) {
                    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.072, 8), rivetMat);
                    rivet.rotation.x = Math.PI / 2;
                    rivet.position.set(rx, 0, 0);
                    knifeGroup.add(rivet);
                }

                const bladeShape = new THREE.Shape();
                bladeShape.moveTo(0.12, 0.055);
                bladeShape.lineTo(0.95, 0.048);
                bladeShape.quadraticCurveTo(1.06, -0.03, 0.90, -0.17);
                bladeShape.quadraticCurveTo(0.46, -0.22, 0.12, -0.16);
                bladeShape.closePath();
                const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.018, bevelEnabled: false });
                bladeGeo.translate(0, 0, -0.009);
                const blade = shadow(new THREE.Mesh(bladeGeo, bladeMat));
                knifeGroup.add(blade);

                foot.add(knifeGroup);
            }
            this.legs.push({ side: s, hip, tarsus, ankle, foot, toes });
        }
    }
    buildTwigAndProps(withProps) {
        if (!withProps)
            return;
        // perch branch (along Z) with bark relief
        const bg = new THREE.CylinderGeometry(0.2, 0.24, 7, 36, 40);
        const bp = bg.getAttribute('position');
        for (let i = 0; i < bp.count; i++) {
            const a = Math.atan2(bp.getZ(i), bp.getX(i));
            const n = 1 + 0.06 * Math.sin(a * 7 + bp.getY(i) * 3.1) + 0.04 * Math.sin(a * 13 - bp.getY(i) * 5.3);
            bp.setX(i, bp.getX(i) * n);
            bp.setZ(i, bp.getZ(i) * n);
        }
        colorize(bg, (x, y, z) => C(0x5b3a1e).lerp(C(0x8b5e34), 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 5 + y * 2.0)));
        bg.computeVertexNormals();
        const branch = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
        branch.rotation.x = Math.PI / 2;
        branch.position.y = -0.2;
        this.props.add(shadow(branch));
        // Falcons do not gather twigs or weave songbird nests — only create the twig & mossy ledge for nest-building songbirds!
        if (!this.isFalcon) {
            this.ledgeTop = -0.05;
            const ledge = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), solid(0x4f8a3a, 0.95, { sheen: 0.6, sheenColor: C(0xc8ff9a) }));
            ledge.scale.set(0.8, 0.5, 1.0);
            ledge.position.set(0, 0, 0);
            ledge.name = 'ledge';
            this.props.add(shadow(ledge));
            this.twig = buildTwig();
            this.twig.scale.setScalar(0.85);
            this.props.add(this.twig);
        }
        // morsel / seed for feeding
        const foodColor = this.isFalcon ? 0xc83e3b : 0xd9b45a;
        this.seed = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), solid(foodColor, 0.5, { clearcoat: 0.5 }));
        this.seed.scale.set(0.16, 0.1, 0.1);
        this.seed.visible = false;
        this.props.add(shadow(this.seed));
    }
    /** Poses the bird at the twig-grab instant and records where the beak is so the twig is reachable. */
    calibrateTwig() {
        if (!this.twig)
            return;
        const ch = this.idleChannels();
        Object.assign(ch, this.grabPickPose());
        this.applyChannels(ch);
        this.group.updateMatrixWorld(true);
        const tip = new THREE.Vector3();
        this.beakTip.getWorldPosition(tip);
        this.twigRest.copy(tip);
        this.twigRest.x += 0.05;
        this.twigRest.y += 0.02;
        const ledge = this.props.getObjectByName('ledge');
        if (ledge) {
            ledge.position.set(this.twigRest.x, this.twigRest.y - 0.5 * 0.5 - 0.02, 0);
            this.ledgeTop = this.twigRest.y - 0.12;
        }
        this.placeTwigAtRest();
    }
    placeTwigAtRest() {
        if (!this.twig)
            return;
        this.props.attach(this.twig);
        this.twig.position.copy(this.twigRest).setY(this.ledgeTop + 0.07);
        this.twig.rotation.set(0, Math.PI / 2 - 0.15, 0.04);
    }
    // ------------------------------------------------------------------ channels
    idleChannels() {
        return {
            yaw: this.yawTarget,
            bodyY: 0,
            bodyPitch: 0,
            bodyRoll: 0,
            squash: 0,
            breath: 0,
            headYaw: 0,
            headPitch: 0,
            headRoll: 0,
            lunge: 0,
            jaw: 0,
            squint: 0,
            wingSpread: 0,
            wingFlap: 0,
            flapFreq: 20,
            tailPitch: 0,
            tailYaw: 0,
            grip: 1,
            footLift: 0,
            throat: 0,
        };
    }
    grabPickPose() {
        return { bodyPitch: -0.52, headPitch: -0.95, lunge: 0.35, jaw: 0.25, bodyY: -0.1, tailPitch: 0.25 };
    }
    // ---------------------------------------------------------------- public API
    trigger(name) {
        if (this.action && name !== 'flap' && this.action.name !== 'flap')
            return;
        this.action = { name, t: 0, flags: {}, yaw0: this.yawTarget };
    }
    get busy() {
        return !!this.action;
    }
    // -------------------------------------------------------------------- update
    update(dtRaw) {
        const dt = Math.min(dtRaw, 1 / 20);
        this.time += dt;
        if (Math.abs(this.hunger - this.targetHunger) > 0.001 || this.hunger > 0.85) {
            this.hunger = THREE.MathUtils.lerp(this.hunger, this.targetHunger, Math.min(1, dt * 6));
            this.applyHunger();
        }
        const ch = this.idleChannels();
        this.idle(dt, ch);
        this.runAction(dt, ch);
        this.updateProps(dt);
        const S = this.S;
        ch.yaw = this.yawTarget;
        const live = {
            ...ch,
            yaw: S.yaw.step(ch.yaw, dt),
            bodyY: S.bodyY.step(ch.bodyY, dt),
            bodyPitch: S.bodyPitch.step(ch.bodyPitch, dt),
            bodyRoll: S.bodyRoll.step(ch.bodyRoll, dt),
            squash: S.squash.step(ch.squash, dt),
            headYaw: S.headYaw.step(ch.headYaw, dt),
            headPitch: S.headPitch.step(ch.headPitch, dt),
            headRoll: S.headRoll.step(ch.headRoll, dt),
            lunge: S.lunge.step(ch.lunge, dt),
            jaw: clamp01(S.jaw.step(ch.jaw, dt)),
            wingSpread: clamp01(S.wingSpread.step(ch.wingSpread, dt)),
            wingFlap: clamp01(S.wingFlap.step(ch.wingFlap, dt)),
            tailPitch: S.tailPitch.step(ch.tailPitch, dt),
            tailYaw: S.tailYaw.step(ch.tailYaw, dt),
            grip: S.grip.step(ch.grip, dt),
            footLift: Math.max(0, S.footLift.step(ch.footLift, dt)),
            throat: Math.max(0, S.throat.step(ch.throat, dt)),
            squint: clamp01(S.squint.step(ch.squint, dt)),
        };
        this.headVel = (live.headPitch - this.headPrev) / Math.max(dt, 1e-4);
        this.headPrev = live.headPitch;
        this.applyChannels(live, dt);
    }
    hungerUniform = { value: 0 };
    recordMaterials() {
        this.birdMaterials = [];
        this.root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                if (m.userData?.isEye || m.name === 'pupil' || m.name === 'branch') return;
                let mat = m.material as THREE.MeshStandardMaterial;
                if (mat && mat.color) {
                    if (!mat.userData?.isCloned) {
                        mat = mat.clone();
                        mat.userData = { ...mat.userData, isCloned: true };
                        mat.onBeforeCompile = (shader) => {
                            shader.uniforms.uHunger = this.hungerUniform;
                            shader.fragmentShader = 'uniform float uHunger;\n' + shader.fragmentShader.replace(
                                '#include <color_fragment>',
                                `#include <color_fragment>
                                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.82, 0.12), clamp(uHunger, 0.0, 1.0) * 0.76);`
                            );
                        };
                        mat.customProgramCacheKey = () => 'bird_hunger_tint';
                        mat.needsUpdate = true;
                        m.material = mat;
                    }
                    this.birdMaterials.push({
                        mat,
                        origColor: mat.color.clone(),
                        origEmissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
                        origEmissiveIntensity: mat.emissiveIntensity ?? 0,
                        origRoughness: mat.roughness ?? 0.8,
                        origMetalness: mat.metalness ?? 0.1,
                    });
                }
            }
        });
    }
    setHungry(hungry: boolean | number) {
        this.targetHunger = typeof hungry === 'number' ? clamp01(hungry) : hungry ? 1.0 : 0.0;
        if (typeof hungry !== 'number' && hungry) {
            this.hunger = Math.max(this.hunger, 0.45);
        }
        this.applyHunger();
    }
    get isHungry() {
        return this.targetHunger > 0.01 || this.hunger > 0.01;
    }
    applyHunger() {
        const h = this.hunger;
        if (this.hungerUniform) {
            this.hungerUniform.value = h;
        }
        for (const entry of this.birdMaterials) {
            if (entry.mat.emissive) {
                entry.mat.emissive.copy(entry.origEmissive);
                entry.mat.emissiveIntensity = entry.origEmissiveIntensity;
            }
            if (h <= 0.001) {
                entry.mat.color.copy(entry.origColor);
            } else {
                entry.mat.color.copy(entry.origColor).lerp(new THREE.Color(0x84cc16), h * 0.4);
            }
        }
    }
    currentVariant?: string;
    applyVisualVariant(variant?: string, isDisco?: boolean, isDerp?: boolean, dt: number = 0.016) {
        this.currentVariant = variant;

        // 1. Derp Googly Eyes handling
        if (isDerp) {
            for (let i = 0; i < this.eyes.length; i++) {
                const e = this.eyes[i];
                if (e.pupil && e.basePos) {
                    const wobX = Math.sin(this.time * (6.5 + i * 2.1)) * 0.038;
                    const wobY = Math.cos(this.time * (7.2 + i * 1.8)) * 0.038;
                    e.pupil.position.set(e.basePos.x + wobX, e.basePos.y + wobY, e.basePos.z);
                    e.pupil.scale.set(1.4, 1.4, 0.5);
                }
            }
        } else {
            for (const e of this.eyes) {
                if (e.pupil && e.basePos) {
                    e.pupil.position.copy(e.basePos);
                    e.pupil.scale.set(1.0, 1.0, 0.5);
                }
            }
        }

        // 2. Disco Mode
        if (isDisco) {
            this._lastVisualKey = '';
            for (let i = 0; i < this.birdMaterials.length; i++) {
                const entry = this.birdMaterials[i];
                const mat = entry.mat;
                const discoHue = (this.time * 2.2 + i * 0.08) % 1.0;
                mat.transparent = false;
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.roughness = 0.3;
                mat.metalness = 0.4;
                mat.color.setHSL(discoHue, 1.0, 0.55);
                if (mat.emissive) {
                    mat.emissive.copy(mat.color);
                    mat.emissiveIntensity = 0.5;
                }
            }
            return;
        }

        // 3. Color Variants (translucent, rainbow, golden, sapphire, emerald, ruby, amethyst, inverted)
        if (!variant || variant === 'normal') {
            const key = this.hunger <= 0.001 ? 'normal_fed' : 'normal_hungry';
            if (this._lastVisualKey === key && key === 'normal_fed') return;
            this._lastVisualKey = key;
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.roughness = entry.origRoughness;
                mat.metalness = entry.origMetalness;
                if (this.hunger <= 0.001) {
                    mat.color.copy(entry.origColor);
                    if (mat.emissive) {
                        mat.emissive.copy(entry.origEmissive);
                        mat.emissiveIntensity = entry.origEmissiveIntensity;
                    }
                }
            }
            return;
        }
        this._lastVisualKey = variant;

        if (variant === 'translucent') {
            // Semi-transparent ethereal crystalline ghost body with pulsing aura!
            const pulse = 0.52 + Math.sin(this.time * 3.5) * 0.12;
            const etherealBlue = new THREE.Color(0x93c5fd);
            const etherealGlow = new THREE.Color(0x38bdf8);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (!mat.transparent) {
                    mat.transparent = true;
                    mat.needsUpdate = true;
                }
                mat.opacity = pulse;
                mat.depthWrite = false;
                mat.roughness = 0.08;
                mat.metalness = 0.22;
                mat.color.copy(entry.origColor).lerp(etherealBlue, 0.65);
                if (mat.emissive) {
                    mat.emissive.copy(etherealGlow);
                    mat.emissiveIntensity = 0.38;
                }
            }
        } else if (variant === 'rainbow') {
            // Prismatic rainbow spectrum wave cycling across plumage!
            for (let i = 0; i < this.birdMaterials.length; i++) {
                const entry = this.birdMaterials[i];
                const mat = entry.mat;
                const hue = (this.time * 0.22 + i * 0.04) % 1.0;
                const rainbowColor = new THREE.Color().setHSL(hue, 0.90, 0.56);
                mat.transparent = false;
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.roughness = 0.32;
                mat.metalness = 0.28;
                mat.color.copy(rainbowColor);
                if (mat.emissive) {
                    mat.emissive.copy(rainbowColor).multiplyScalar(0.3);
                    mat.emissiveIntensity = 0.32;
                }
            }
        } else if (variant === 'golden') {
            // Gleaming molten gold metallic plumage
            const goldCol = new THREE.Color(0xffd700);
            const amberGlow = new THREE.Color(0xd97706);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.metalness = 0.88;
                mat.roughness = 0.22;
                mat.color.copy(goldCol);
                if (mat.emissive) {
                    mat.emissive.copy(amberGlow);
                    mat.emissiveIntensity = 0.24;
                }
            }
        } else if (variant === 'sapphire') {
            // Radiant sapphire gemstone
            const sapphireCol = new THREE.Color(0x0284c7);
            const glow = new THREE.Color(0x0369a1);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.metalness = 0.80;
                mat.roughness = 0.18;
                mat.color.copy(sapphireCol);
                if (mat.emissive) {
                    mat.emissive.copy(glow);
                    mat.emissiveIntensity = 0.30;
                }
            }
        } else if (variant === 'emerald') {
            // Brilliant emerald gemstone
            const emeraldCol = new THREE.Color(0x16a34a);
            const glow = new THREE.Color(0x15803d);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.metalness = 0.75;
                mat.roughness = 0.20;
                mat.color.copy(emeraldCol);
                if (mat.emissive) {
                    mat.emissive.copy(glow);
                    mat.emissiveIntensity = 0.26;
                }
            }
        } else if (variant === 'ruby') {
            // Deep ruby crimson gemstone
            const rubyCol = new THREE.Color(0xe11d48);
            const glow = new THREE.Color(0x9f1239);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.metalness = 0.78;
                mat.roughness = 0.18;
                mat.color.copy(rubyCol);
                if (mat.emissive) {
                    mat.emissive.copy(glow);
                    mat.emissiveIntensity = 0.28;
                }
            }
        } else if (variant === 'amethyst') {
            // Mystical glowing amethyst purple
            const amethystCol = new THREE.Color(0x9333ea);
            const glow = new THREE.Color(0x6b21a8);
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.metalness = 0.75;
                mat.roughness = 0.22;
                mat.color.copy(amethystCol);
                if (mat.emissive) {
                    mat.emissive.copy(glow);
                    mat.emissiveIntensity = 0.28;
                }
            }
        } else if (variant === 'inverted') {
            for (const entry of this.birdMaterials) {
                const mat = entry.mat;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.roughness = 0.3;
                mat.metalness = 0.35;
                mat.color.setRGB(1.0 - entry.origColor.r, 1.0 - entry.origColor.g, 1.0 - entry.origColor.b);
                if (mat.emissive) {
                    mat.emissive.copy(mat.color);
                    mat.emissiveIntensity = 0.32;
                }
            }
        }
    }
    /**
     * Drives this 3D sculpted bird directly from a live game entity (Bird, Pet, or Predator)
     * with full 3D turning, multi-joint wing flapping, beak opening, blinking, and perched/flight poses.
     */
    setDetailLod(low) {
        if (this._detailLod === low) return;
        this._detailLod = low;
        for (const w of this.wings) {
            const pf = w?.userData?.posedFeathers;
            if (pf) {
                let flightIdx = 0;
                for (let i = 0; i < pf.length; i++) {
                    const m = pf[i].mesh;
                    if (!m) continue;
                    if (m.userData?.isCovert) {
                        m.visible = !low;
                    } else {
                        const skip = low && (flightIdx % 4) !== 0;
                        m.visible = !skip;
                        m.scale.z = low ? 2.6 : 1.0;
                        flightIdx++;
                    }
                }
            }
        }
        for (let i = 0; i < this.legs.length; i++) {
            if (this.legs[i].foot) this.legs[i].foot.visible = !low;
        }
        for (let i = 0; i < this.thighs.length; i++) {
            this.thighs[i].visible = !low;
        }
        if (this.throatMesh) this.throatMesh.visible = !low;
        this.head.traverse((o) => {
            if (o.userData?.lodDetail) o.visible = !low;
        });
    }
    syncFromGame(state, dtRaw) {
        this.autoplay = false;
        const dt = Math.min(Math.max(dtRaw, 0.001), 1 / 20);
        this.time += dt;
        this.applyVisualVariant((state as any).colorVariant, (state as any).isDisco, (state as any).isDerp, dt);
        if (state.hungry !== undefined) {
            this.targetHunger = state.hungry
                ? (state.fullness !== undefined && state.fullness <= 0 ? 1.0 : 0.85)
                : 0.0;
        }
        if (Math.abs(this.hunger - this.targetHunger) > 0.001 || this.hunger > 0.85) {
            this.hunger = THREE.MathUtils.lerp(this.hunger, this.targetHunger, Math.min(1, dt * 6));
            this.applyHunger();
        }
        // Update royal crown & carried twig visibility
        if (this.crownMesh) {
            this.crownMesh.visible = !!(state.isRoyal || state.stage === 3);
        }
        if (this.carriedTwig) {
            this.carriedTwig.visible = !!state.carryingTwig;
        }
        // Update stage proportions if growth stage changed
        if (state.stage !== undefined && state.stage !== this.stageNum) {
            this.stageNum = state.stage;
            if (this.stageNum === 0) {
                this.head.scale.setScalar(1.2);
                this.tail.scale.setScalar(0.6);
            }
            else if (this.stageNum === 1) {
                this.head.scale.setScalar(1.08);
                this.tail.scale.setScalar(0.82);
            }
            else {
                this.head.scale.setScalar(1.0);
                this.tail.scale.setScalar(1.0);
            }
        }
        // 3D yaw: dir=1 faces right (-0.22 rad so 3/4 chest & both eyes show), dir=-1 faces left (-PI + 0.22 rad)
        // Rotating between -0.22 and -PI + 0.22 sweeps through -PI/2 (facing camera!)
        this.yawTarget = (state as any).yaw !== undefined ? (state as any).yaw : (state.dir >= 0 ? -0.22 : -Math.PI + 0.22);
        const ch = this.idleChannels();
        this.idle(dt, ch);
        this.runAction(dt, ch);
        this.updateProps(dt);
        const vx = state.vx ?? 0;
        const vy = state.vy ?? 0;
        const speed = Math.hypot(vx, vy);
        if (state.isFlying) {
            if (this.isFalcon) {
                // Falcons soar/glide across the upper sky in a streamlined horizontal posture:
                // head straight forward, legs tucked straight backward under the tail, and scimitar wings level with the body!
                const isDiving = vy > 65;
                const glideCycle = Math.sin(this.time * 1.9);
                const flapIntensity = isDiving ? 0.32 : vy < -45 ? 0.92 : glideCycle > 0.35 ? 0.85 : 0.12;
                ch.wingSpread = Math.max(ch.wingSpread, isDiving ? 0.78 : 1.0);
                ch.wingFlap = Math.max(ch.wingFlap, flapIntensity);
                ch.flapFreq = (state.flapSpeed ?? 1) * 14;
                // Streamlined horizontal flight pitch (-0.82 rad brings the upright ~48° falcon spine completely horizontal!)
                const diveOffset = clamp01((-vy + 180) / 360) * 0.44 - 0.22;
                ch.bodyPitch += -0.82 + diveOffset;
                // Head points straight forward along the horizontal flight path while scanning slightly side-to-side
                ch.headPitch += 0.04;
                ch.headYaw += Math.sin(this.time * 2.1) * 0.22;
                ch.bodyRoll += Math.sin(this.time * 1.4) * 0.06;
                // Tuck legs all the way backward under the tail!
                ch.footLift = Math.max(ch.footLift, 0.98);
                ch.grip = 0.95;
                const thrust = Math.sin(this.flapPhase) * flapIntensity;
                ch.bodyY += 0.32 + 0.06 * thrust;
                ch.tailPitch += 0.04 * thrust;
            }
            else {
                ch.wingSpread = Math.max(ch.wingSpread, 0.98);
                ch.wingFlap = Math.max(ch.wingFlap, 0.96);
                ch.flapFreq = (state.flapSpeed ?? 1) * (this.speciesKey === 'hummingbird' ? 34 : 20);
                // Aerodynamic flight pitch & banking
                const climbPitch = clamp01((-vy + 180) / 360) * 0.44 - 0.18;
                ch.bodyPitch += -0.32 + climbPitch + 0.08 * Math.min(1, speed / 180);
                ch.headPitch += -climbPitch * 0.45 + 0.06;
                // Tuck feet neatly backward under belly while airborne
                ch.footLift = Math.max(ch.footLift, 0.85);
                ch.grip = 0.9;
                // Subtle body hover bob coupled to wing downstroke
                const thrust = Math.sin(this.flapPhase);
                ch.bodyY += 0.18 + 0.08 * thrust;
                ch.tailPitch += 0.2 + 0.06 * thrust;
            }
        }
        else {
            // Perched on a branch or nest or foraging on the ground
            ch.grip = state.flatFeet ? 0.04 : 1.0;
            ch.footLift = 0;
            // Snappy touchdown transition: immediately eliminate steep flight dive pitch!
            if (this.wasFlying) {
                this.S.bodyPitch.pos = 0;
                this.S.bodyPitch.vel = 0;
                this.S.bodyRoll.pos = 0;
                this.S.bodyRoll.vel = 0;
            }
        }
        this.wasFlying = !!state.isFlying;

        // Approaching food or prey in flight: lean forward & open hinged beak
        if (state.isFlying) {
            const approach = clamp01(state.eatApproach ?? (state.mouthOpen ? 1 : 0));
            if (approach > 0.01 || state.mouthOpen) {
                const a = state.mouthOpen ? Math.max(0.75, approach) : approach;
                ch.jaw = Math.max(ch.jaw, 0.88 * a + 0.08 * Math.sin(this.time * 16));
                ch.lunge += 0.42 * a;
                ch.headPitch -= 0.72 * a;
                ch.bodyPitch -= 0.48 * a;
                ch.bodyY -= 0.08 * a;
                ch.tailPitch += 0.38 * a;
            }
        }
        else if ((state.eatApproach ?? 0) > 0.01) {
            // Perched / foraging peck: visibly duck head & body down toward seeds!
            const a = clamp01(state.eatApproach);
            ch.bodyPitch -= 0.58 * a;
            ch.headPitch -= 0.65 * a;
            ch.lunge += 0.32 * a;
            ch.bodyY -= 0.14 * a;
            ch.tailPitch += 0.45 * a;
            ch.jaw = Math.max(ch.jaw, state.mouthOpen ? 0.72 * a : 0.18 * a);
        }
        // Carrying twig in beak: keep beak slightly parted around the twig
        if (state.carryingTwig) {
            ch.jaw = Math.max(ch.jaw, 0.24);
        }
        // Sleepy / dormant boss state (e.g. Gourmet Vulture dormant shell)
        if ((state as any).sleepy) {
            ch.squint = Math.max(ch.squint, 0.96);
            ch.headPitch += 0.34;
            ch.bodyPitch += 0.14;
            ch.bodyY += 0.16 + Math.sin(this.time * 2.2) * 0.06;
        }
        // Just swallowed food: gulp throat pouch & happy squint
        if (state.justAte) {
            this.gulpTimer = 0.65;
        }
        if (this.gulpTimer > 0) {
            this.gulpTimer = Math.max(0, this.gulpTimer - dt);
            const g = Math.sin((this.gulpTimer / 0.65) * Math.PI);
            ch.throat = Math.max(ch.throat, 1.25 * g);
            ch.squint = Math.max(ch.squint, 0.95 * g);
            ch.headPitch += 0.35 * g;
            ch.bodyPitch += 0.12 * g;
        }
        // Singing / chirping
        if (state.isSinging) {
            const singWave = 0.5 + 0.5 * Math.sin(this.time * 14);
            ch.jaw = Math.max(ch.jaw, 0.55 * singWave + 0.15);
            ch.throat = Math.max(ch.throat, 0.7 * singWave + 0.2);
            ch.headPitch += 0.28;
            ch.squint = Math.max(ch.squint, 0.35);
        }
        // Fighting / food squabble: wing-spread intimidation, open-beak threat, lunge
        if (state.isFighting) {
            const fightWave = Math.sin(this.time * 18);
            ch.wingSpread = Math.max(ch.wingSpread, 0.92);
            ch.wingFlap = Math.max(ch.wingFlap, 0.7 + 0.25 * fightWave);
            ch.flapFreq = 22;
            ch.jaw = Math.max(ch.jaw, 0.85 + 0.12 * fightWave);
            ch.lunge += 0.42;
            ch.headPitch += 0.12;
            ch.bodyPitch -= 0.35;
            ch.tailPitch += 0.45;
            ch.throat += 0.9;
        }
        // Hopping / skipping inside bowl: cute air lift, foot retraction & balancing wing flutter
        if (state.isHopping) {
            const hopPhase = state.hopPhase ?? 0;
            const air = Math.sin(hopPhase * Math.PI);
            ch.bodyY += 0.65 * air;
            ch.squash += 0.22 * air - 0.15 * (1 - air);
            ch.footLift += 0.95 * air;
            ch.grip = air > 0.05 ? 0 : 1;
            ch.tailPitch += 0.25 * air;
            ch.wingSpread += 0.32 * air;
        }
        // Pecking at ground seeds: head dips downward, beak nibbles (body stands upright on feet!)
        if (state.isPecking) {
            const pPhase = state.peckPhase ?? 0;
            const dip = Math.sin(pPhase * Math.PI);
            ch.headPitch -= 0.72 * dip;
            ch.jaw = Math.max(ch.jaw, 0.65 * dip);
            ch.lunge += 0.16 * dip;
        }
        const S = this.S;
        ch.yaw = this.yawTarget;
        const live = {
            ...ch,
            yaw: S.yaw.step(ch.yaw, dt),
            bodyY: S.bodyY.step(ch.bodyY, dt),
            bodyPitch: S.bodyPitch.step(ch.bodyPitch, dt),
            bodyRoll: S.bodyRoll.step(ch.bodyRoll, dt),
            squash: S.squash.step(ch.squash, dt),
            headYaw: S.headYaw.step(ch.headYaw, dt),
            headPitch: S.headPitch.step(ch.headPitch, dt),
            headRoll: S.headRoll.step(ch.headRoll, dt),
            lunge: S.lunge.step(ch.lunge, dt),
            jaw: clamp01(S.jaw.step(ch.jaw, dt)),
            wingSpread: clamp01(S.wingSpread.step(ch.wingSpread, dt)),
            wingFlap: clamp01(S.wingFlap.step(ch.wingFlap, dt)),
            tailPitch: S.tailPitch.step(ch.tailPitch, dt),
            tailYaw: S.tailYaw.step(ch.tailYaw, dt),
            grip: S.grip.step(ch.grip, dt),
            footLift: Math.max(0, S.footLift.step(ch.footLift, dt)),
            throat: Math.max(0, S.throat.step(ch.throat, dt)),
            squint: clamp01(S.squint.step(ch.squint, dt)),
        };
        this.headVel = (live.headPitch - this.headPrev) / Math.max(dt, 1e-4);
        this.headPrev = live.headPitch;
        this.applyChannels(live, dt);
    }
    idle(dt, ch) {
        const t = this.time;
        if (this.hunger > 0.05) {
            ch.squint = Math.max(ch.squint, this.hunger * 0.32);
            ch.bodyY -= this.hunger * 0.05;
            ch.headPitch -= this.hunger * 0.08;
        }
        ch.breath = Math.sin(t * 2.3) * 0.5 + 0.5;
        ch.headYaw += Math.sin(t * 0.55) * 0.04;
        ch.headRoll += Math.sin(t * 0.4 + 1) * 0.025;
        ch.tailPitch += Math.sin(t * 1.1) * 0.03;
        ch.bodyRoll += Math.sin(t * 0.7) * 0.01;
        // look around
        this.gazeNext -= dt;
        if (this.gazeNext <= 0 && !this.action) {
            this.gazeNext = 1.4 + Math.random() * 2.6;
            const r = Math.random();
            if (r < 0.5)
                this.gaze = { yaw: (Math.random() - 0.5) * 1.3, pitch: (Math.random() - 0.4) * 0.35, roll: (Math.random() - 0.5) * 0.2 };
            else if (r < 0.75)
                this.gaze = { yaw: (Math.random() < 0.5 ? -1 : 1) * 0.35, pitch: 0.1, roll: (Math.random() < 0.5 ? -1 : 1) * 0.42 }; // curious tilt
            else
                this.gaze = { yaw: 0, pitch: 0, roll: 0 };
        }
        ch.headYaw += this.gaze.yaw;
        ch.headPitch += this.gaze.pitch;
        ch.headRoll += this.gaze.roll;
        // tail wag
        this.wagNext -= dt;
        if (this.wagNext <= 0) {
            this.wagNext = 3 + Math.random() * 5;
            this.wagT = 0;
        }
        if (this.wagT >= 0) {
            this.wagT += dt;
            ch.tailYaw += Math.sin(this.wagT * 22) * 0.28 * (1 - ramp(this.wagT, 0.3, 0.8));
            ch.tailPitch += 0.12 * Math.sin(this.wagT * 11);
            if (this.wagT > 0.9)
                this.wagT = -1;
        }
        // wing adjust flutter
        this.flutterNext -= dt;
        if (this.flutterNext <= 0 && !this.action) {
            this.flutterNext = 8 + Math.random() * 8;
            this.flutterT = 0;
        }
        if (this.flutterT >= 0) {
            this.flutterT += dt;
            const e = Math.sin(clamp01(this.flutterT / 0.85) * Math.PI);
            ch.wingSpread += 0.36 * e;
            ch.wingFlap += 0.28 * e;
            ch.flapFreq = 22;
            ch.squash += 0.04 * e;
            if (this.flutterT > 0.85)
                this.flutterT = -1;
        }
        // blinking (sometimes a quick double blink)
        this.blinkNext -= dt;
        if (this.blinkNext <= 0 && this.blinkT < 0) {
            this.blinkT = 0;
            this.blinkNext = 2.2 + Math.random() * 3.2;
            this.blinkDouble = Math.random() < 0.25;
        }
        if (this.blinkT >= 0) {
            this.blinkT += dt;
            const dur = 0.17;
            if (this.blinkT > dur) {
                if (this.blinkDouble) {
                    this.blinkDouble = false;
                    this.blinkT = -0.12;
                }
                else
                    this.blinkT = -1;
            }
        }
        // autoplay: random chirps, hops, turns
        if (this.autoplay && !this.action) {
            this.autoNext -= dt;
            if (this.autoNext <= 0) {
                this.autoNext = 5 + Math.random() * 6;
                const r = Math.random();
                this.trigger(r < 0.55 ? 'chirp' : r < 0.8 ? 'turn' : r < 0.9 ? 'feed' : 'hop');
            }
        }
    }
    spawnNote(i) {
        this.onChirp?.(i);
        const cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        const c = cv.getContext('2d');
        c.font = 'bold 48px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 6;
        c.strokeStyle = '#0b3d4a';
        c.fillStyle = ['#fff3a6', '#ffd1f0', '#b6f2ff'][i % 3];
        const ch = i % 2 ? '♫' : '♪';
        c.strokeText(ch, 32, 34);
        c.fillText(ch, 32, 34);
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
        const tip = new THREE.Vector3();
        this.beakTip.getWorldPosition(tip);
        spr.position.copy(tip).add(new THREE.Vector3(0.2, 0.2, 0.1));
        spr.scale.setScalar(0.5);
        this.props.add(spr);
        this.notes.push({ spr, age: 0 });
    }
    runAction(dt, ch) {
        const a = this.action;
        if (!a)
            return;
        a.t += dt;
        const t = a.t;
        switch (a.name) {
            case 'chirp': {
                const dur = 2.5;
                const env = ramp(t, 0, 0.3) * (1 - ramp(t, 2.1, 2.5));
                ch.headPitch += 0.38 * env;
                ch.bodyPitch += 0.1 * env;
                ch.headYaw += Math.sin(t * 2.2) * 0.25 * env;
                ch.lunge -= 0.05 * env;
                const notes = [0.3, 0.75, 1.2, 1.55];
                let j = 0;
                notes.forEach((n, i) => {
                    const lt = (t - n) / 0.3;
                    if (lt >= 0 && lt <= 1)
                        j = Math.max(j, Math.sin(lt * Math.PI));
                    const key = 'n' + i;
                    if (t >= n && !a.flags[key]) {
                        a.flags[key] = true;
                        this.spawnNote(i);
                    }
                });
                ch.jaw += 0.75 * j;
                ch.throat += 0.8 * j;
                ch.breath += 0.8 * env;
                ch.tailPitch += 0.18 * j - 0.1 * env;
                ch.squint += 0.25 * env;
                ch.wingSpread += 0.16 * j;
                ch.wingFlap += 0.08 * j;
                if (t > dur)
                    this.action = null;
                break;
            }
            case 'feed': {
                if (this.isToucan) {
                    // Iconic Toucan Berry-Toss: Grabs berry with distal beak tip, flips head back throwing berry upward in arc, catches into deep throat!
                    const dur = 4.2;
                    const reach = ramp(t, 0.05, 0.45) * (1 - ramp(t, 0.85, 1.15));
                    const toss = ramp(t, 1.15, 1.45) * (1 - ramp(t, 2.3, 2.7));
                    const catchT = ramp(t, 1.8, 2.05) * (1 - ramp(t, 2.6, 2.9));
                    ch.headPitch += 0.55 * reach - 0.95 * toss;
                    ch.bodyPitch += 0.18 * reach - 0.28 * toss;
                    ch.lunge += 0.25 * reach - 0.15 * toss;
                    ch.jaw += 0.7 * ramp(t, 0.2, 0.5) * (1 - ramp(t, 0.8, 1.0)) + 0.85 * ramp(t, 1.5, 1.85) * (1 - ramp(t, 2.1, 2.35));
                    ch.tailPitch += 0.35 * toss;
                    ch.wingSpread += 0.22 * toss;
                    if (this.seed) {
                        const mouth = new THREE.Vector3();
                        this.beakTip.getWorldPosition(mouth);
                        if (t >= 0.1 && t < 0.95) {
                            this.seed.visible = true;
                            const f = ramp(t, 0.1, 0.85);
                            const start = new THREE.Vector3(mouth.x + 0.6, mouth.y + 3.8, 0.3);
                            this.seed.position.lerpVectors(start, mouth, f * f);
                        }
                        else if (t >= 0.95 && t < 1.3) {
                            // Held in tip of giant bill
                            this.seed.visible = true;
                            this.seed.position.copy(mouth);
                        }
                        else if (t >= 1.3 && t < 2.0) {
                            // Airborne berry toss arc!
                            this.seed.visible = true;
                            const arc = (t - 1.3) / 0.7; // 0..1
                            const arcY = Math.sin(arc * Math.PI) * 1.45;
                            this.seed.position.set(mouth.x - arc * 0.45, mouth.y + arcY + 0.3, mouth.z);
                            this.seed.rotation.z = t * 14;
                        }
                        else if (t >= 2.0) {
                            this.seed.visible = false;
                        }
                    }
                    if (t >= 2.05 && !a.flags.gulp) {
                        a.flags.gulp = true;
                        ch.jaw = 0;
                        this.S.jaw.v = -8;
                    }
                    const gulp = ramp(t, 2.05, 2.3) * (1 - ramp(t, 2.8, 3.2));
                    ch.throat += 1.3 * gulp;
                    const happy = ramp(t, 2.6, 2.9) * (1 - ramp(t, 3.7, 4.1));
                    ch.squint += 0.85 * happy;
                    ch.tailYaw += Math.sin(t * 18) * 0.4 * happy;
                    ch.bodyY += Math.abs(Math.sin(t * 8)) * 0.12 * happy;
                    if (t > dur) {
                        if (this.seed)
                            this.seed.visible = false;
                        this.action = null;
                    }
                    break;
                }
                const dur = 4.0;
                const beg = ramp(t, 0, 0.35) * (1 - ramp(t, 1.35, 1.6));
                ch.headPitch += 0.62 * beg;
                ch.bodyPitch += 0.12 * beg;
                ch.jaw += (0.95 + 0.1 * Math.sin(t * 14)) * beg;
                ch.wingSpread += 0.62 * beg;
                ch.wingFlap += 0.52 * beg;
                ch.flapFreq = 25;
                ch.lunge -= 0.1 * beg;
                ch.tailPitch += 0.2 * beg;
                if (this.seed) {
                    if (t >= 0.1 && t < 1.4) {
                        this.seed.visible = true;
                        const f = ramp(t, 0.1, 1.35);
                        const mouth = new THREE.Vector3();
                        this.beakTip.getWorldPosition(mouth);
                        mouth.x -= 0.18;
                        const start = new THREE.Vector3(mouth.x + 0.9, mouth.y + 4.2, 0.5);
                        this.seed.position.lerpVectors(start, mouth, f * f);
                        this.seed.rotation.z = t * 9;
                    }
                    else if (t >= 1.4)
                        this.seed.visible = false;
                }
                if (t >= 1.5 && !a.flags.gulp) {
                    a.flags.gulp = true;
                    ch.jaw = 0;
                    this.S.jaw.v = -6;
                }
                const gulp = ramp(t, 1.45, 1.6) * (1 - ramp(t, 2.1, 2.5));
                ch.throat += 1.1 * gulp;
                ch.headPitch -= 0.18 * gulp;
                const happy = ramp(t, 1.9, 2.3) * (1 - ramp(t, 3.4, 3.9));
                ch.squint += 0.9 * happy;
                ch.bodyY += Math.abs(Math.sin(t * 9)) * 0.1 * happy;
                ch.tailYaw += Math.sin(t * 20) * 0.3 * happy;
                ch.wingSpread += 0.42 * happy;
                ch.wingFlap += 0.32 * happy;
                ch.breath += happy;
                if (t > dur) {
                    if (this.seed)
                        this.seed.visible = false;
                    this.action = null;
                }
                break;
            }
            case 'hop':
            case 'turn': {
                const turn = a.name === 'turn';
                const dur = 1.0;
                if (turn && !a.flags.started) {
                    a.flags.started = true;
                    this.yawTarget = a.yaw0 + Math.PI;
                }
                const crouch = ramp(t, 0, 0.18) * (1 - ramp(t, 0.18, 0.24));
                const v = clamp01((t - 0.2) / 0.5);
                const air = v > 0 && v < 1 ? Math.sin(v * Math.PI) : 0;
                const land = ramp(t, 0.7, 0.78) * (1 - ramp(t, 0.78, 1.0));
                ch.bodyY += -0.3 * crouch + 1.1 * air - 0.2 * land;
                ch.squash += -0.2 * crouch + 0.08 * air - 0.16 * land;
                ch.bodyPitch += -0.15 * crouch + 0.12 * air - 0.1 * land;
                ch.footLift += 1.05 * air;
                ch.grip = air > 0.03 ? 0 : 1;
                ch.wingSpread += 0.96 * ramp(t, 0.15, 0.26) * (1 - ramp(t, 0.65, 0.78));
                ch.wingFlap += 0.95 * (air > 0.02 ? 1 : 0);
                ch.flapFreq = 26;
                ch.tailPitch += 0.35 * air - 0.2 * land;
                ch.headPitch += 0.1 * air;
                if (t > dur)
                    this.action = null;
                break;
            }
            case 'flap': {
                const dur = 1.8;
                const env = ramp(t, 0, 0.2) * (1 - ramp(t, 1.45, dur));
                ch.wingSpread += 1.0 * env;
                ch.wingFlap += 1.0 * env;
                ch.flapFreq = this.isFalcon ? 16 : 18;
                const thrust = Math.sin(this.flapPhase);
                if (this.isFalcon) {
                    // Streamlined horizontal flight posture: head forward, legs tucked backward, wings level with body!
                    ch.bodyY += (0.85 + 0.08 * thrust) * env;
                    ch.bodyPitch += (-0.82 - 0.04 * thrust) * env;
                    ch.headPitch += (0.06 + 0.03 * thrust) * env;
                    ch.tailPitch += (0.04 * thrust) * env;
                    ch.footLift += 0.98 * env;
                    ch.grip = env > 0.15 ? 0.95 : 1.0;
                }
                else {
                    ch.bodyY += (0.38 + 0.07 * thrust) * env;
                    ch.bodyPitch += (-0.28 - 0.04 * thrust) * env;
                    ch.headPitch += (-0.04 + 0.03 * thrust) * env;
                    ch.tailPitch += (0.24 + 0.06 * thrust) * env;
                    ch.footLift += 0.85 * env;
                    ch.grip = env > 0.15 ? 0.9 : 1.0;
                }
                if (t > dur)
                    this.action = null;
                break;
            }
            case 'grab': {
                if (this.isFalcon) {
                    // Falcons do NOT gather twigs — they launch into a streamlined horizontal glide on outstretched scimitar wings,
                    // head forward, legs tucked straight backward under the tail, scanning for prey before stooping!
                    const dur = 5.5;
                    const airEnv = ramp(t, 0.15, 0.65) * (1 - ramp(t, 4.7, 5.35));
                    const launchFlap = ramp(t, 0.05, 0.3) * (1 - ramp(t, 1.1, 1.6));
                    const stoop = ramp(t, 3.4, 3.9) * (1 - ramp(t, 4.5, 5.0));
                    const landFlap = ramp(t, 4.4, 4.75) * (1 - ramp(t, 5.1, 5.45));
                    ch.wingSpread += (1.0 - 0.18 * stoop) * airEnv;
                    ch.wingFlap += Math.max(0.10 * airEnv, 0.92 * Math.max(launchFlap, landFlap));
                    ch.flapFreq = 15;
                    ch.bodyY += (1.15 + 0.12 * Math.sin(t * 2.2) - 0.45 * stoop) * airEnv;
                    // Streamlined horizontal flight posture (-0.82 rad brings the torso spine 100% horizontal!), pitching steeper on the stoop
                    ch.bodyPitch += (-0.82 - 0.26 * stoop) * airEnv;
                    ch.bodyRoll += Math.sin(t * 1.9) * 0.04 * airEnv;
                    // Head points straight forward along the body while scanning slightly side-to-side for prey
                    ch.headPitch += (0.06 - 0.12 * stoop) * airEnv;
                    ch.headYaw += Math.sin(t * 2.8) * 0.28 * airEnv * (1 - stoop);
                    ch.tailPitch += (-0.06 * stoop) * airEnv;
                    ch.tailYaw += Math.sin(t * 1.9) * 0.14 * airEnv;
                    // Legs tucked straight backward under the tail!
                    ch.footLift += 0.98 * airEnv;
                    ch.grip = airEnv > 0.1 ? 0.95 : 1.0;
                    if (t >= 3.55 && !a.flags.screech) {
                        a.flags.screech = true;
                        this.spawnNote(0);
                    }
                    ch.jaw += 0.65 * stoop;
                    if (t > dur)
                        this.action = null;
                    break;
                }
                const dur = 8.0;
                const pick = this.grabPickPose();
                const lean1 = ramp(t, 0.2, 1.6) * (1 - ramp(t, 2.1, 3.0));
                const lean2 = ramp(t, 5.4, 6.6) * (1 - ramp(t, 7.0, 7.9));
                const lean = Math.max(lean1, lean2);
                ch.bodyPitch += pick.bodyPitch * lean;
                ch.headPitch += pick.headPitch * lean;
                ch.lunge += pick.lunge * lean;
                ch.bodyY += pick.bodyY * lean;
                ch.tailPitch += pick.tailPitch * lean;
                // open beak on approach, snap shut on twig
                const open1 = ramp(t, 0.8, 1.4) * (1 - ramp(t, 1.75, 1.85));
                const open2 = ramp(t, 6.2, 6.5) * (1 - ramp(t, 7.4, 7.7));
                ch.jaw += pick.jaw * Math.max(open1, open2) + 0.04;
                if (t >= 1.85 && !a.flags.picked && this.twig) {
                    a.flags.picked = true;
                    this.upperJaw.attach(this.twig);
                    this.twig.position.set(0.42, -0.1, 0);
                    this.twig.rotation.set(0, Math.PI / 2, 0.1);
                    this.twig.scale.setScalar(0.85);
                }
                // proud carry: head up, look around, little wing wiggle
                const carry = ramp(t, 2.6, 3.2) * (1 - ramp(t, 5.0, 5.5));
                ch.headPitch += 0.22 * carry;
                ch.headYaw += Math.sin(t * 1.8) * 0.5 * carry;
                ch.wingSpread += 0.25 * ramp(t, 2.4, 2.8) * (1 - ramp(t, 3.3, 3.8));
                ch.wingFlap += 0.15 * ramp(t, 2.4, 2.8) * (1 - ramp(t, 3.3, 3.8));
                ch.tailYaw += Math.sin(t * 9) * 0.12 * carry;
                ch.squint += 0.4 * carry;
                if (t >= 6.55 && !a.flags.dropped && this.twig) {
                    a.flags.dropped = true;
                    this.props.attach(this.twig);
                    this.twigVel.set(0.1, -0.3, 0);
                    this.twigFalling = true;
                }
                if (t > dur) {
                    this.placeTwigAtRest();
                    this.twigFalling = false;
                    this.action = null;
                }
                break;
            }
        }
    }
    updateProps(dt) {
        if (this.twig && this.twigFalling) {
            this.twigVel.y -= 9 * dt;
            this.twig.position.addScaledVector(this.twigVel, dt);
            this.twig.rotation.z += 0.8 * dt;
            if (this.twig.position.y <= this.ledgeTop + 0.07) {
                this.twig.position.y = this.ledgeTop + 0.07;
                this.twigFalling = false;
            }
        }
        for (let i = this.notes.length - 1; i >= 0; i--) {
            const n = this.notes[i];
            n.age += dt;
            n.spr.position.y += dt * 0.8;
            n.spr.position.x += dt * 0.3 + Math.sin(n.age * 6) * dt * 0.3;
            const m = n.spr.material;
            m.opacity = 1 - ramp(n.age, 0.6, 1.5);
            n.spr.scale.setScalar(0.4 + 0.2 * Math.sin(clamp01(n.age / 0.3) * Math.PI * 0.5));
            if (n.age > 1.5) {
                this.props.remove(n.spr);
                m.map?.dispose();
                m.dispose();
                this.notes.splice(i, 1);
            }
        }
    }
    // --------------------------------------------------------------------- apply
    applyChannels(c, dt = 0) {
        const t = this.time;
        const open = clamp01(c.wingSpread);
        const flap = clamp01(c.wingFlap);
        this.root.rotation.y = c.yaw;
        // body: rotates/squashes about the feet-level pivot, so everything moves together
        this.pivot.position.set(REST_P.x, REST_P.y + c.bodyY, 0);
        this.pivot.rotation.set(c.bodyRoll, 0, c.bodyPitch);
        const breath = 1 + 0.02 * c.breath;
        this.pivot.scale.set(1 + c.squash * -0.5 + 0.01 * c.breath, (1 + c.squash) * breath, 1 + c.squash * -0.5 + 0.01 * c.breath);
        // head on neck joint: when pitched forward in flight (c.bodyPitch < 0, open > 0), counter-rotate headPitch
        // so the head points straight forward along the streamlined horizontal body!
        const headBaseX = this.isFalcon ? 0.54 : this.isToucan ? 0.30 : 0.82;
        const headBaseY = this.isFalcon ? 2.86 : this.isToucan ? 2.68 : 2.3;
        const flightHeadComp = -Math.min(0, c.bodyPitch) * open * (this.isFalcon ? 1.0 : 0.82);
        this.head.position.set(headBaseX + c.lunge * 0.55 + open * (this.isFalcon ? 0.18 : 0.06), headBaseY - c.lunge * 0.25 - open * (this.isFalcon ? 0.12 : 0.04), 0);
        this.head.rotation.order = 'YZX';
        this.head.rotation.set(c.headRoll, c.headYaw, c.headPitch + flightHeadComp);
        const th = c.throat;
        this.throatMesh.scale.set(0.16 + 0.1 * th, 0.001 + 0.2 * th, 0.2 + 0.1 * th);
        this.throatMesh.visible = th > 0.01;
        // jaw: lower swings open, upper lifts a touch
        this.lowerJaw.rotation.z = -c.jaw * 0.62;
        this.upperJaw.rotation.z = c.jaw * 0.12;
        // blink + squint
        const bl = this.blinkT >= 0 ? Math.sin(clamp01(this.blinkT / 0.17) * Math.PI) : 0;
        const closed = Math.max(bl, c.squint * 0.62);
        for (const e of this.eyes)
            e.lid.rotation.x = lerp(-Math.PI / 2, Math.PI / 2, closed);
        // crest: soft overlap following head motion
        const cs = this.S.crest.step(c.headPitch, dt || 0.016);
        this.crest.forEach((m, i) => {
            const lag = (cs - c.headPitch) * 1.4;
            m.rotation.z = m.userData.base + lag + Math.sin(t * 2.4 + i) * 0.04 - c.jaw * 0.08;
        });
        // wings: multi-joint avian unfolding + figure-8 flapping kinematics
        if (flap > 0.01) {
            this.flapPhase += (dt || 0.016) * c.flapFreq;
        }
        else {
            this.flapPhase = -0.35;
        }
        const strokeAmp = flap * (0.2 + 0.8 * open);
        const s = Math.sin(this.flapPhase);
        const co = Math.cos(this.flapPhase);
        // co > 0 is downstroke (power stroke), co < 0 is upstroke (recovery stroke)
        const downVel = Math.max(0, co) * strokeAmp;
        const upVel = Math.max(0, -co) * strokeAmp;
        // Shoulder orientation:
        // Folded (open=0): rolled around X so dorsal (+Y) faces outward (+Z) hugging flank,
        // with downward slope (ryFold) and slight inward taper (rzFold) along the torso contour.
        // Open (open=1): horizontal airfoil aligned with the streamlined horizontal body!
        const rxFold = this.isFalcon ? 1.38 : 1.32;
        const ryFold = this.isFalcon ? 0.42 : 0.15;
        const rzFold = this.isFalcon ? 0.14 : 0.145;
        const rxOpen = 0.0;
        const ryOpen = this.isFalcon ? 0.18 : 0.20;
        const rzOpen = 0.0;
        // Figure-8 flap stroke: sweeps down & forward on downstroke, lifts up & back with nose-up supination on upstroke
        const rxStroke = strokeAmp * (0.76 * s - 0.04);
        const ryStroke = strokeAmp * (0.22 * s + 0.10 * downVel);
        const rzStroke = -0.14 * downVel + 0.28 * upVel;
        // Carpal/wrist flexion: during the recovery upstroke, the outer primaries tuck slightly while the elbow leads upward
        const openHand = clamp01(open * (1 - 0.16 * upVel));
        this.wings.forEach((w) => {
            // Keep the wing mount level with the streamlined flight path when open (counter-rotating c.bodyPitch)!
            if (w.parent) {
                w.parent.rotation.z = -c.bodyPitch * open * (this.isFalcon ? 0.96 : 0.85);
            }
            // At rest (open=0), sit flush on the outer plump torso surface; when open (open=1), anchor deep in shoulder
            w.position.set(lerp(this.isFalcon ? -0.04 : -0.06, 0.0, open), lerp(this.isFalcon ? 0.04 : 0.08, 0.0, open), lerp(this.isFalcon ? 0.14 : 0.165, 0.0, open));
            w.rotation.order = 'XYZ';
            w.rotation.set(lerp(rxFold, rxOpen, open) + rxStroke, lerp(ryFold, ryOpen, open) + ryStroke, lerp(rzFold, rzOpen, open) + rzStroke);
            const cap = w.userData.cap;
            cap.position.set(lerp(-0.08, 0.02, open), lerp(0.018, 0.036, open), 0);
            cap.scale.set(lerp(0.82, 1.0, open), 1.0, lerp(0.45, 1.0, open));
            const handPivot = w.userData.handPivot;
            handPivot.position.set(lerp(-0.24, this.isFalcon ? 0.16 : 0.04, open), lerp(0.01, 0.015, open), lerp(this.isFalcon ? 0.30 : 0.28, this.isFalcon ? 0.84 : 0.76, open));
            // Keep handPivot coplanar with innerWing so there is never a seam between secondaries and primaries
            handPivot.rotation.set(0, 0, 0);
            const posed = w.userData.posedFeathers;
            for (const fp of posed) {
                const u = fp.uSpan;
                const uOpen = lerp(open, openHand, u);
                fp.mesh.position.lerpVectors(fp.foldPos, fp.openPos, uOpen);
                const baseRy = lerp(fp.foldRy, fp.openRy, uOpen);
                const baseRz = lerp(fp.foldRz, fp.openRz, uOpen);
                const phase = this.flapPhase - u * 2.2;
                const wave = Math.sin(phase);
                const coWave = Math.cos(phase);
                // Smooth spanwise aeroelastic bend & supination twist from shoulder (u=0) to wingtip (u=1)
                fp.mesh.rotation.y = baseRy + strokeAmp * 0.03 * u * wave;
                fp.mesh.rotation.z = baseRz + strokeAmp * (0.04 + 0.1 * u) * coWave;
                fp.mesh.rotation.x = strokeAmp * (0.02 + 0.06 * u) * coWave;
            }
        });
        // tail hinge: Toucans feature a unique ball-and-socket vertebral joint allowing the stiff paddle tail to cock upright (+0.75 rad)!
        const tailFlightPitch = -Math.min(0, c.bodyPitch) * (this.isFalcon ? 1.0 : this.isToucan ? 0.95 : 0.85);
        const toucanPerchPitch = 0.44; // Slopes naturally downward trailing behind the body at rest
        const tailBasePitch = this.isFalcon
            ? lerp(0.44, tailFlightPitch, open)
            : this.isToucan
                ? lerp(toucanPerchPitch, tailFlightPitch, open)
                : lerp(-0.1, tailFlightPitch, open);
        this.tail.rotation.set(0, c.tailYaw, tailBasePitch + c.tailPitch * (1 - 0.65 * open));
        const fan = this.tail.userData.fan;
        fan.children.forEach((h, i) => {
            const k = i - 3;
            h.rotation.y = k * ((this.isFalcon ? 0.065 : 0.1) + 0.05 * Math.max(0, c.tailPitch + c.wingSpread * 0.2));
        });
        // legs: when perched (footLift=0), tarsus plants vertically on the branch;
        // when flying/gliding (footLift>0), thighs, tarsus, and curled talons swing backward and tuck horizontally under the tail!
        const tuck = clamp01(c.footLift / 0.85);
        for (const th of this.thighs) {
            th.rotation.z = lerp(this.isFalcon ? 0.04 : 0, this.isFalcon ? -0.92 : -0.72, tuck);
            th.position.x = lerp(this.isFalcon ? -0.04 : this.isToucan ? -0.02 : 0, this.isFalcon ? -0.34 : -0.24, tuck);
            th.position.y = lerp(this.isFalcon ? 1.02 : this.isToucan ? 0.66 : 0.85, this.isFalcon ? 0.98 : 0.82, tuck);
        }
        for (const leg of this.legs) {
            leg.hip.position.set(lerp(this.isToucan ? -0.02 : 0.0, this.isFalcon ? -0.56 : -0.40, tuck), lerp(this.isFalcon ? 0.68 : this.isToucan ? 0.58 : 0.7, this.isFalcon ? 0.86 : 0.78, tuck), leg.side * lerp(this.isFalcon ? 0.42 : this.isToucan ? 0.36 : 0.46, this.isFalcon ? 0.22 : 0.24, tuck));
        }
        this.group.updateMatrixWorld(true);
        const hipW = new THREE.Vector3();
        const dir = new THREE.Vector3();
        const up = new THREE.Vector3(0, 1, 0);
        for (const leg of this.legs) {
            leg.hip.getWorldPosition(hipW);
            this.root.worldToLocal(hipW);
            const footX = lerp(0.04, hipW.x - (this.isFalcon ? 0.56 : 0.46), tuck);
            const footY = lerp(0, hipW.y + (this.isFalcon ? 0.05 : 0.04), tuck);
            const footZ = leg.side * lerp(this.isFalcon ? 0.44 : this.isToucan ? 0.36 : 0.4, this.isFalcon ? 0.20 : 0.22, tuck);
            leg.foot.position.set(footX, footY, footZ);
            leg.foot.rotation.z = -1.75 * tuck;
            const ankle = leg.foot.position;
            dir.copy(hipW).sub(ankle);
            const len = Math.max(0.1, dir.length());
            dir.normalize();
            leg.tarsus.position.copy(ankle).addScaledVector(dir, len / 2);
            leg.tarsus.quaternion.setFromUnitVectors(up, dir);
            leg.tarsus.scale.set(1, len, 1);
            leg.ankle.position.copy(ankle);
            const g = c.grip;
            leg.toes.forEach((toe, i) => {
                const hallux = i === 3;
                const openToe = hallux ? 0.15 : 0.1;
                const curl = lerp(openToe, hallux ? 1.05 : 1.0, g);
                toe.s1.rotation.z = -curl * 0.55;
                toe.s2.rotation.z = -curl * 0.95;
                toe.s3.rotation.z = -curl * 0.6;
            });
        }
    }
}
// ---------------------------------------------------------------- studio utils
export function makeStudio(width, height, transparent = true) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparent, preserveDrawingBuffer: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x7a6a45, 1.15));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.8);
    sun.position.set(-4, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -5;
    sun.shadow.camera.right = 5;
    sun.shadow.camera.top = 5;
    sun.shadow.camera.bottom = -5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbfd9ff, 0.8);
    fill.position.set(6, 2, 4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xa6e0ff, 1.4);
    rim.position.set(4, 4, -6);
    scene.add(rim);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.6;
    ground.receiveShadow = true;
    scene.add(ground);
    const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 100);
    camera.position.set(4, 3, 11);
    camera.lookAt(0, 1.7, 0);
    return { renderer, scene, camera };
}
/** Renders a real-3D turntable (yaw 0..2π) of a model into canvases usable as Phaser textures. */
export function renderTurntable(model, frames = 24, size = 256) {
    const { renderer, scene, camera } = makeStudio(size, size);
    const holder = new THREE.Group();
    holder.add(model);
    scene.add(holder);
    camera.position.set(0, 2.4, 11.5);
    camera.lookAt(0, 1.7, 0);
    const out = [];
    for (let i = 0; i < frames; i++) {
        holder.rotation.y = (i / frames) * Math.PI * 2;
        renderer.render(scene, camera);
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(renderer.domElement, 0, 0, size, size);
        out.push(c);
    }
    renderer.dispose();
    return out;
}

/**
 * Universal 3D color-variant / mutation shader helper for non-Songbird3D 3D rigs
 * (HornedFrog3D, Mantis3D, Chameleon3D, TreeMonitor3D, etc.) so Translucent, Rainbow,
 * Golden, Sapphire, Emerald, Ruby, Amethyst, and Inverted look identical across all creatures!
 */
export function apply3DColorVariant(group, variant, time = 0) {
    if (!group) return;
    const v = variant || 'normal';
    let entries = group.userData.__variantMats;
    if (!entries) {
        entries = [];
        const clonedMap = new Map();
        group.traverse((obj) => {
            if (!obj.isMesh || !obj.material) return;
            const origMat = obj.material;
            // Skip pure specular white eye glints (MeshBasicMaterial)
            if (origMat.isMeshBasicMaterial) return;
            if (!obj.userData.__origMat) obj.userData.__origMat = origMat;
            let cMat = clonedMap.get(origMat);
            if (!cMat) {
                cMat = origMat.clone();
                clonedMap.set(origMat, cMat);
                entries.push({
                    mat: cMat,
                    origColor: cMat.color ? cMat.color.clone() : new THREE.Color(0xffffff),
                    origEmissive: cMat.emissive ? cMat.emissive.clone() : new THREE.Color(0x000000),
                    origEmissiveIntensity: cMat.emissiveIntensity ?? 0,
                    origRoughness: cMat.roughness ?? 0.5,
                    origMetalness: cMat.metalness ?? 0,
                    origTransparent: !!cMat.transparent,
                    origOpacity: cMat.opacity ?? 1,
                });
            }
            obj.userData.__variantMat = cMat;
            obj.material = cMat;
        });
        group.userData.__variantMats = entries;
    }

    if (v === 'normal' && group.userData.__lastVariant === 'normal') return;
    const prevVariant = group.userData.__lastVariant;
    group.userData.__lastVariant = v;

    if (v === 'normal') {
        group.traverse((obj) => {
            if (obj.isMesh && obj.userData.__origMat) {
                obj.material = obj.userData.__origMat;
            }
        });
        return;
    }
    if (prevVariant === 'normal') {
        group.traverse((obj) => {
            if (obj.isMesh && obj.userData.__variantMat) {
                obj.material = obj.userData.__variantMat;
            }
        });
    }

    const setTransparency = (mat, wantTrans, opacity) => {
        if (mat.transparent !== wantTrans) {
            mat.transparent = wantTrans;
            mat.needsUpdate = true;
        }
        mat.opacity = opacity;
        mat.depthWrite = !wantTrans;
    };

    if (v === 'translucent') {
        const pulse = 0.44 + Math.sin(time * 3.5) * 0.10;
        const etherealBlue = new THREE.Color(0x93c5fd);
        const etherealGlow = new THREE.Color(0x38bdf8);
        for (const e of entries) {
            setTransparency(e.mat, true, pulse);
            e.mat.roughness = 0.08;
            e.mat.metalness = 0.22;
            if (e.mat.color) e.mat.color.copy(e.origColor).lerp(etherealBlue, 0.65);
            if (e.mat.emissive) {
                e.mat.emissive.copy(etherealGlow);
                e.mat.emissiveIntensity = 0.40;
            }
        }
    } else if (v === 'rainbow') {
        for (let i = 0; i < entries.length; i++) {
            const e = entries[i];
            const hue = (time * 0.22 + i * 0.06) % 1.0;
            const col = new THREE.Color().setHSL(hue, 0.90, 0.56);
            setTransparency(e.mat, false, 1.0);
            e.mat.roughness = 0.30;
            e.mat.metalness = 0.28;
            if (e.mat.color) e.mat.color.copy(col);
            if (e.mat.emissive) {
                e.mat.emissive.copy(col).multiplyScalar(0.3);
                e.mat.emissiveIntensity = 0.32;
            }
        }
    } else if (v === 'inverted') {
        for (const e of entries) {
            setTransparency(e.mat, false, 1.0);
            e.mat.roughness = 0.30;
            e.mat.metalness = 0.35;
            if (e.mat.color) e.mat.color.setRGB(1 - e.origColor.r, 1 - e.origColor.g, 1 - e.origColor.b);
            if (e.mat.emissive && e.mat.color) {
                e.mat.emissive.copy(e.mat.color);
                e.mat.emissiveIntensity = 0.32;
            }
        }
    } else {
        const presets = {
            golden: [0xffd700, 0xd97706, 0.88, 0.22, 0.24],
            sapphire: [0x0284c7, 0x0369a1, 0.80, 0.18, 0.30],
            emerald: [0x16a34a, 0x15803d, 0.75, 0.20, 0.26],
            ruby: [0xe11d48, 0x9f1239, 0.78, 0.18, 0.28],
            amethyst: [0x9333ea, 0x6b21a8, 0.75, 0.22, 0.28],
        };
        const p = presets[v];
        if (!p) return;
        const mainCol = new THREE.Color(p[0]);
        const glowCol = new THREE.Color(p[1]);
        for (const e of entries) {
            setTransparency(e.mat, false, 1.0);
            e.mat.metalness = p[2];
            e.mat.roughness = p[3];
            if (e.mat.color) e.mat.color.copy(mainCol);
            if (e.mat.emissive) {
                e.mat.emissive.copy(glowCol);
                e.mat.emissiveIntensity = p[4];
            }
        }
    }
}
