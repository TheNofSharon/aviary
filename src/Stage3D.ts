import Phaser from 'phaser';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AviaryScene, Bird, Predator, Pet } from './AviaryScene';
import type { BranchDef, FoliageType, TreeDef, LevelLayoutDef } from './LevelDesignData';
import { getWorldAndStage } from './data';
import {
  Songbird3D,
  apply3DColorVariant,
  buildEgg3D,
  buildFeather3D,
  buildFood3D,
  buildGem3D,
  buildNest3D,
  buildOrchidMoth3D,
  buildPearl3D,
  buildSunAmber3D,
} from './bird3d';
import { ProwlingCat3D } from './cat3d';
import { TreeViper3D } from './snake3d';
import { HornedFrog3D } from './hornedFrog3d';
import { TreeMonitor3D } from './treeMonitor3d';
import { Titanoraptor3D } from './titanoraptor3d';
import { Hedgehog3D } from './hedgehog3d';
import { Squirrel3D } from './squirrel3d';
import { Woodpecker3D, WoodpeckerHouse3D } from './woodpecker3d';
import { Butterfly3D } from './butterfly3d';
import { Snail3D } from './snail3d';
import { StickBug3D } from './stickbug3d';
import { Spider3D } from './spider3d';
import { Bear3D } from './bear3d';
import { Weasel3D } from './weasel3d';
import { Mantis3D } from './mantis3d';
import { Chameleon3D } from './chameleon3d';
import { Kitsune3D } from './kitsune3d';
import { PhoenixChick3D } from './phoenix3d';
import { Dragonfly3D } from './dragonfly3d';
import { Scarab3D } from './scarab3d';
import { Badger3D } from './badger3d';
import { Porcupine3D } from './porcupine3d';
import { Pelican3D } from './pelican3d';
import { Mole3D } from './mole3d';
import { Hound3D } from './hound3d';
import { Owl3D } from './owl3d';
import { Cricket3D } from './cricket3d';
import { Frog3D } from './frog3d';
import { Hummingbird3D } from './hummingbird3d';
import { Firefly3D } from './firefly3d';
import { Ferret3D } from './ferret3d';
import { GoldenHen3D } from './hen3d';
import { SugarGlider3D } from './sugarGlider3d';
import { CinderGecko3D } from './cinderGecko3d';
import { Robin3D } from './robin3d';
import { Magpie3D } from './magpie3d';
import { Nightingale3D } from './nightingale3d';
import { AerialPredator3D, AerialPredatorKind } from './aerialPredators3d';
import { buildLeafSprayCluster3D, buildProceduralTree3D } from './tree3d';
import type { NestStyle } from './LevelDesignData';

const W = 1280;
const H = 720;
const CAM_FOV = 26;
const CAM_Z = 42;
// Visible height at z=0: 2 * CAM_Z * tan(FOV/2)
const VISIBLE_H_AT_ZERO = 2 * CAM_Z * Math.tan((CAM_FOV * Math.PI) / 360);
const PX_PER_UNIT = H / VISIBLE_H_AT_ZERO;

/** Converts Phaser screen coordinates (px, py) to Three.js world coordinates at depth wz. */
function toWorld(px: number, py: number, wz = 0): THREE.Vector3 {
  const scaleAtZ = (CAM_Z - wz) / CAM_Z;
  const wx = ((px - W / 2) / PX_PER_UNIT) * scaleAtZ;
  const wy = ((H / 2 - py) / PX_PER_UNIT) * scaleAtZ;
  return new THREE.Vector3(wx, wy, wz);
}

/** Converts Three.js world coordinates to Phaser screen coordinates (px, py). */
export function toScreen(pos: THREE.Vector3): { x: number; y: number } {
  const scaleAtZ = (CAM_Z - pos.z) / CAM_Z;
  const px = W / 2 + (pos.x * PX_PER_UNIT) / scaleAtZ;
  const py = H / 2 - (pos.y * PX_PER_UNIT) / scaleAtZ;
  return { x: px, y: py };
}

let sharedRenderer: THREE.WebGLRenderer | null = null;
export function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (sharedRenderer) return sharedRenderer;
  try {
    const r = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    r.setSize(W, H, false);
    r.setPixelRatio(1);
    // Many 3D widgets share this renderer and call setSize()/setPixelRatio() every
    // frame. Three.js reassigns canvas.width/height on every call, which reallocates
    // and clears the drawing buffer even if the size did not change. Profiling showed
    // this was ~60% of CPU time with 100 birds, so skip no-op resizes.
    const origSetSize = r.setSize.bind(r);
    let lastKey = '';
    r.setSize = (w: number, h: number, updateStyle?: boolean) => {
      const key = `${w}x${h}@${r.getPixelRatio()}|${updateStyle !== false}`;
      if (key === lastKey) return;
      lastKey = key;
      origSetSize(w, h, updateStyle);
    };
    const origSetPixelRatio = r.setPixelRatio.bind(r);
    r.setPixelRatio = (v: number) => {
      if (v === r.getPixelRatio()) return;
      origSetPixelRatio(v);
    };
    r.shadowMap.enabled = false;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.localClippingEnabled = true;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    sharedRenderer = r;
    return r;
  } catch {
    return null;
  }
}

interface BirdEntry {
  model: Songbird3D;
  shieldMesh?: THREE.Mesh;
  hasUpdatedOnce?: boolean;
  prevX: number;
  prevY: number;
  prevFullness: number;
  speciesKey: string;
  stage: number;
}

interface SpotEntry {
  group: THREE.Group;
  nestMesh?: THREE.Group;
  nestStage: number;
  nestStyle?: string;
  nestScale?: number;
  eggMesh?: THREE.Group;
  hasEgg: boolean;
}

interface TreeStyleColors {
  barkDark: number;
  barkMid: number;
  barkLight: number;
  leafDark: number;
  leafMid: number;
  leafLight: number;
  leafRim: number;
}

function getTreeStyleColors(style: string, isBirch?: boolean): TreeStyleColors {
  if (isBirch || style === 'birch') {
    return {
      barkDark: 0x64748b,
      barkMid: 0xcbd5e1,
      barkLight: 0xf8fafc,
      leafDark: 0x15803d,
      leafMid: 0x22c55e,
      leafLight: 0x86efac,
      leafRim: 0xd9f99d,
    };
  }
  if (style === 'sakura') {
    return {
      barkDark: 0x3b1d1a,
      barkMid: 0x5c2d27,
      barkLight: 0x8a4b40,
      leafDark: 0xbe185d,
      leafMid: 0xf472b6,
      leafLight: 0xfbcfe8,
      leafRim: 0xfff1f2,
    };
  }
  if (style === 'pine') {
    return {
      barkDark: 0x271c15,
      barkMid: 0x433226,
      barkLight: 0x6b513e,
      leafDark: 0x064e3b,
      leafMid: 0x047857,
      leafLight: 0x34d399,
      leafRim: 0xa7f3d0,
    };
  }
  if (style === 'mangrove' || style === 'kapok') {
    return {
      barkDark: 0x1f2918,
      barkMid: 0x3f4f2e,
      barkLight: 0x6b824a,
      leafDark: 0x14532d,
      leafMid: 0x16a34a,
      leafLight: 0x4ade80,
      leafRim: 0xbbf7d0,
    };
  }
  if (style === 'basalt') {
    return {
      barkDark: 0x18181b,
      barkMid: 0x27272a,
      barkLight: 0x52525b,
      leafDark: 0x7c2d12,
      leafMid: 0xea580c,
      leafLight: 0xfbbf24,
      leafRim: 0xfef08a,
    };
  }
  // Default lush oak
  return {
    barkDark: 0x3e2210,
    barkMid: 0x6e4222,
    barkLight: 0x9e663a,
    leafDark: 0x166534,
    barkMid2: 0x6e4222,
    leafMid: 0x22c55e,
    leafLight: 0x86efac,
    leafRim: 0xd9f99d,
  } as TreeStyleColors;
}

function colorizeBarkGeo(g: THREE.BufferGeometry, cDark: number, cMid: number, cLight: number) {
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const dark = new THREE.Color(cDark);
  const mid = new THREE.Color(cMid);
  const light = new THREE.Color(cLight);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ridge = 0.5 + 0.5 * Math.sin(x * 7 + y * 5 + z * 7);
    const topLight = Math.max(0, Math.min(1, (y + 0.5) * 0.7 + (z + 0.4) * 0.5));
    tmp.copy(dark).lerp(mid, ridge).lerp(light, topLight * 0.65);
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

let sharedFoliagePuffGeo: THREE.BufferGeometry | null = null;
function getFoliagePuffGeo(): THREE.BufferGeometry {
  if (sharedFoliagePuffGeo) return sharedFoliagePuffGeo;
  const g = new THREE.SphereGeometry(1, 24, 18);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Sculpted organic leaf-clump lobes
    const lobe =
      1 +
      0.12 * Math.sin(x * 4.2 + y * 3.5) * Math.cos(z * 4.0) +
      0.07 * Math.cos(x * 7.5 - y * 6.0);
    pos.setXYZ(i, x * lobe, y * (y > 0 ? 0.88 : 0.72) * lobe, z * 0.78 * lobe);
  }
  g.computeVertexNormals();
  sharedFoliagePuffGeo = g;
  return g;
}

function getFoliageColors(style: string, isBirch?: boolean, foliageType?: FoliageType): TreeStyleColors {
  if (foliageType === 'blossoms') {
    return {
      barkDark: 0x3b1d1a,
      barkMid: 0x5c2d27,
      barkLight: 0x8a4b40,
      leafDark: 0xbe185d,
      leafMid: 0xf472b6,
      leafLight: 0xfbcfe8,
      leafRim: 0xfff1f2,
    };
  }
  if (foliageType === 'pine_needles') {
    return {
      barkDark: 0x271c15,
      barkMid: 0x453327,
      barkLight: 0x6e523f,
      leafDark: 0x064e3b,
      leafMid: 0x14532d,
      leafLight: 0x166534,
      leafRim: 0x86efac,
    };
  }
  if (foliageType === 'moss_vines') {
    return {
      barkDark: 0x141a0b,
      barkMid: 0x273318,
      barkLight: 0x485e2c,
      leafDark: 0x064e3b,
      leafMid: 0x059669,
      leafLight: 0x34d399,
      leafRim: 0xa7f3d0,
    };
  }
  if (foliageType === 'leaves') {
    return {
      barkDark: 0x3b1d11,
      barkMid: 0x613019,
      barkLight: 0x8f4d2a,
      leafDark: 0x14532d,
      leafMid: 0x16a34a,
      leafLight: 0x4ade80,
      leafRim: 0xbbf7d0,
    };
  }
  return getTreeStyleColors(style, isBirch);
}

function buildFoliageCluster3D(rxPx: number, ryPx: number, colors: TreeStyleColors, foliageType?: FoliageType): THREE.Group {
  return buildLeafSprayCluster3D(rxPx, ryPx, colors, PX_PER_UNIT, foliageType);
}

export class Stage3D {
  private static _sharedShieldGeo?: THREE.SphereGeometry;
  private static _sharedShieldMat?: THREE.Material;
  private perfFrameIdx = 0;
  private scene: AviaryScene;
  private threeScene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private envGroup = new THREE.Group();
  private spotsGroup = new THREE.Group();
  private entitiesGroup = new THREE.Group();

  private canvasTex?: Phaser.Textures.CanvasTexture;
  private displayImage?: Phaser.GameObjects.Image;

  private birdMap = new Map<Bird, BirdEntry>();
  private petMap = new Map<Pet, BirdEntry>();
  private mantisMap = new Map<Bird, { model: Mantis3D; prevX: number; prevY: number }>();
  private chameleonMap = new Map<Bird, { model: Chameleon3D; prevX: number; prevY: number }>();
  private hornedFrogMap = new Map<Bird, { model: HornedFrog3D; prevX: number; prevY: number }>();
  private treeMonitorMap = new Map<Bird, { model: TreeMonitor3D; prevX: number; prevY: number }>();
  private predMap = new Map<Predator, { model: AerialPredator3D | Songbird3D; isSongbird: boolean; prevX: number; prevY: number }>();
  private catMap = new Map<Predator, { model: ProwlingCat3D; prevX: number; prevY: number; smoothVx: number; smoothVy: number; z: number }>();
  private snakeMap = new Map<Predator, { model: TreeViper3D; prevX: number; prevY: number }>();
  private spiderMap = new Map<Predator, { model: Spider3D; prevX: number; prevY: number }>();
  private bearMap = new Map<Predator, { model: Bear3D; prevX: number; prevY: number }>();
  private weaselMap = new Map<Predator, { model: Weasel3D; prevX: number; prevY: number }>();
  private scarabMap = new Map<Predator, { model: Scarab3D; prevX: number; prevY: number }>();
  private aerialPredPool = new Map<string, AerialPredator3D[]>();
  private catPool: ProwlingCat3D[] = [];
  private snakePool: TreeViper3D[] = [];
  private spiderPool: Spider3D[] = [];
  private bearPool: Bear3D[] = [];
  private weaselPool: Weasel3D[] = [];
  private scarabPool: Scarab3D[] = [];
  private treeGeomMeta: {
    trunkCurve: THREE.CatmullRomCurve3;
    trunkRadiusAt: (u: number) => number;
    branchCurves: THREE.QuadraticBezierCurve3[];
    branchRadiusAt: (bIdx: number, u: number) => number;
    baseY: number;
    topY: number;
    treeDef: TreeDef;
  }[] = [];
  private hedgehogMap = new Map<Pet, { model: Hedgehog3D; prevX: number; prevY: number }>();
  private squirrelMap = new Map<Pet, { model: Squirrel3D; prevX: number; prevY: number; lastTimer: number }>();
  private woodpeckerMap = new Map<Pet, { model: Woodpecker3D; houseModel: WoodpeckerHouse3D; prevX: number; prevY: number }>();
  private butterflyMap = new Map<Pet, { model: Butterfly3D; prevX: number; prevY: number }>();
  private snailMap = new Map<Pet, { model: Snail3D; prevX: number; prevY: number }>();
  private badgerMap = new Map<Pet, { model: Badger3D; prevX: number; prevY: number }>();
  private porcupineMap = new Map<Pet, { model: Porcupine3D; prevX: number; prevY: number }>();
  private pelicanMap = new Map<Pet, { model: Pelican3D; prevX: number; prevY: number }>();
  private moleMap = new Map<Pet, { model: Mole3D }>();
  private houndMap = new Map<Pet, { model: Hound3D; prevX: number }>();
  private owlMap = new Map<Pet, { model: Owl3D }>();
  private cricketMap = new Map<Pet, { model: Cricket3D; prevX: number }>();
  private frogMap = new Map<Pet, { model: Frog3D; prevX: number; prevY: number }>();
  private hummingbirdMap = new Map<Pet, { model: Hummingbird3D; prevX: number; prevY: number }>();
  private fireflyMap = new Map<Pet, { model: Firefly3D; prevX: number; prevY: number }>();
  private ferretMap = new Map<Pet, { model: Ferret3D; prevX: number; prevY: number }>();
  private petChameleonMap = new Map<Pet, { model: Kitsune3D; prevX: number; prevY: number }>();
  private phoenixChickMap = new Map<Pet, { model: PhoenixChick3D; prevX: number; prevY: number }>();
  private dragonflyMap = new Map<Pet, { model: Dragonfly3D; prevX: number; prevY: number }>();
  private henMap = new Map<Pet, { model: GoldenHen3D; prevX: number; prevY: number }>();
  private robinMap = new Map<Pet, { model: Robin3D; prevX: number; prevY: number }>();
  private magpieMap = new Map<Pet, { model: Magpie3D; prevX: number; prevY: number }>();
  private nightingaleMap = new Map<Pet, { model: Nightingale3D; prevX: number; prevY: number }>();
  private gliderMap = new Map<any, { model: SugarGlider3D; prevX: number; prevY: number }>();
  private geckoMap = new Map<any, { model: CinderGecko3D; prevX: number; prevY: number }>();
  public stickBug?: StickBug3D;
  public stickBugScreenPos?: { x: number; y: number };
  private bossModel?: Titanoraptor3D;
  private spotMap = new Map<any, SpotEntry>();
  private foodMap = new Map<any, THREE.Group>();
  private coinMap = new Map<any, THREE.Group>();
  private readonly occlusionRaycaster = new THREE.Raycaster();

  private isOccludedByEnv(worldPos: THREE.Vector3): boolean {
    if (worldPos.z >= -0.05) return false;
    for (const meta of this.treeGeomMeta) {
      const span = Math.max(0.01, meta.topY - meta.baseY);
      const u = THREE.MathUtils.clamp((worldPos.y - meta.baseY) / span, 0, 1);
      const trunkPt = meta.trunkCurve.getPoint(u);
      if (worldPos.z < trunkPt.z - 0.05) {
        const r = meta.trunkRadiusAt(u);
        if (Math.abs(worldPos.x - trunkPt.x) < r * 0.95) return true;
      }
    }
    return false;
  }

  constructor(scene: AviaryScene) {
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(CAM_FOV, W / H, 0.1, 200);
    this.camera.position.set(0, 0, CAM_Z);
    this.camera.lookAt(0, 0, 0);

    // Studio & Sunlight Rig matching bird3d showcase
    this.threeScene.add(new THREE.HemisphereLight(0xeaf6ff, 0x6e5d3c, 1.2));
    const sun = new THREE.DirectionalLight(0xfff1d2, 2.75);
    sun.position.set(-8, 16, 18);
    sun.castShadow = false;
    this.threeScene.add(sun);

    const fill = new THREE.DirectionalLight(0xc2dcff, 0.85);
    fill.position.set(12, 4, 12);
    this.threeScene.add(fill);

    const rim = new THREE.DirectionalLight(0xa8e4ff, 1.35);
    rim.position.set(6, 10, -14);
    this.threeScene.add(rim);

    this.threeScene.add(this.envGroup, this.spotsGroup, this.entitiesGroup);

    const rtW = 960;
    const rtH = 540;
    const texKey = '__aviary_stage3d_rt';
    if (scene.textures.exists(texKey)) {
      const existing = scene.textures.get(texKey) as Phaser.Textures.CanvasTexture;
      if (existing.width !== rtW || existing.height !== rtH) {
        scene.textures.remove(texKey);
        this.canvasTex = scene.textures.createCanvas(texKey, rtW, rtH) ?? undefined;
      } else {
        this.canvasTex = existing;
      }
    } else {
      this.canvasTex = scene.textures.createCanvas(texKey, rtW, rtH) ?? undefined;
    }

    if (this.canvasTex) {
      this.displayImage = scene.add
        .image(W / 2, H / 2, texKey)
        .setDisplaySize(W, H)
        .setDepth(14.5);
    }

    this.rebuildEnvironment();
    this.prewarmPredators();
  }

  /** Pre-creates and shader-compiles common predator 3D models at stage load to prevent spawn-time frame hitches. */
  private prewarmPredators() {
    const prewarmKinds: AerialPredatorKind[] = ['bat', 'crow', 'hawk'];
    const spawnedGroups: THREE.Object3D[] = [];

    for (const kind of prewarmKinds) {
      const m = new AerialPredator3D(kind);
      this.entitiesGroup.add(m.group);
      spawnedGroups.push(m.group);
      const list = this.aerialPredPool.get(kind) ?? [];
      list.push(m);
      this.aerialPredPool.set(kind, list);
    }

    const cat = new ProwlingCat3D({ props: false, palette: 'tabby', scale: 1.15 });
    this.entitiesGroup.add(cat.group);
    spawnedGroups.push(cat.group);
    this.catPool.push(cat);

    const snake = new TreeViper3D({ props: false, palette: 'tree_viper', scale: 0.92 });
    this.entitiesGroup.add(snake.group);
    spawnedGroups.push(snake.group);
    this.snakePool.push(snake);

    const sp = new Spider3D({ palette: 'weaver', scale: 0.82 });
    this.entitiesGroup.add(sp.group);
    spawnedGroups.push(sp.group);
    this.spiderPool.push(sp);

    const renderer = getSharedRenderer();
    if (renderer) {
      renderer.shadowMap.enabled = false;
      renderer.compile(this.threeScene, this.camera);
    }
    for (const g of spawnedGroups) {
      g.visible = false;
    }
  }

  /** Rebuilds 3D sculpted trees, trunks, curved branches, and foliage canopies from `scene.currentLayout`. */
  rebuildEnvironment() {
    while (this.envGroup.children.length > 0) {
      this.envGroup.remove(this.envGroup.children[0]);
    }
    this.spotMap.clear();
    this.treeGeomMeta = [];
    while (this.spotsGroup.children.length > 0) {
      this.spotsGroup.remove(this.spotsGroup.children[0]);
    }

    const layout = this.scene.currentLayout;
    if (!layout) return;

    const worldId = getWorldAndStage(this.scene.level).worldId;
    this.buildGroundAndBackdrop3D(worldId);

    // Hide the flat 2D tree graphics so our sculpted 3D trees & branches take center stage
    const anyScene = this.scene as any;
    if (anyScene.treeTrunkGfx) anyScene.treeTrunkGfx.setVisible(false);
    if (anyScene.treeCanopyGfx) anyScene.treeCanopyGfx.setVisible(false);
    if (anyScene.treeFgGfx) anyScene.treeFgGfx.setVisible(false);

    for (const tree of layout.trees) {
      this.buildSingleTree3D(tree);
    }

    // Standalone leaf clusters
    const defaultStyle = layout.trees[0]?.style || 'oak';
    const styleCols = getTreeStyleColors(defaultStyle);
    if (layout.leafClusters) {
      for (const lc of layout.leafClusters) {
        const sc = lc.scale ?? 1;
        const cluster = buildFoliageCluster3D(58 * sc, 42 * sc, styleCols);
        cluster.position.copy(toWorld(lc.x, lc.y, -2.2));
        this.envGroup.add(cluster);
      }
    }
    if (layout.freePerches) {
      for (const fp of layout.freePerches) {
        // Sculpted 3D perch branch stub
        const p0 = toWorld(fp.x - 42, fp.y + 8, -0.8);
        const p1 = toWorld(fp.x, fp.y + 4, -0.4);
        const p2 = toWorld(fp.x + 42, fp.y + 6, -0.8);
        const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
        const geo = new THREE.TubeGeometry(curve, 16, 10 / PX_PER_UNIT, 12, false);
        colorizeBarkGeo(geo, styleCols.barkDark, styleCols.barkMid, styleCols.barkLight);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.envGroup.add(mesh);

        if (fp.leaves) {
          const cluster = buildFoliageCluster3D(44, 32, styleCols);
          cluster.position.copy(toWorld(fp.x, fp.y + 6, -1.2));
          this.envGroup.add(cluster);
        }
      }
    }

    // Collapse thousands of static foliage/bark/flower meshes into a handful of draw calls.
    this.mergeStaticEnvironment();

    // Mount the interactive Camouflaged 3D Stick Bug Easter Egg onto a scenic branch!
    this.mountStickBug(layout);
  }

  /**
   * Bakes every static, non-instanced mesh in `envGroup` into one merged mesh per
   * (material, shadow flags, attribute layout). The environment is never animated,
   * and profiling showed it accounted for ~4,500 draw calls / 3M triangles even with
   * only two birds, so this is the single biggest rendering saving.
   */
  private mergeStaticEnvironment() {
    this.envGroup.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.envGroup.matrixWorld).invert();
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; geos: THREE.BufferGeometry[] }>();
    const consumed: THREE.Mesh[] = [];
    const rel = new THREE.Matrix4();

    this.envGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as any).isInstancedMesh || (m as any).isSkinnedMesh) return;
      if (Array.isArray(m.material) || !m.geometry?.attributes?.position) return;
      const g = m.geometry;
      const sig = Object.keys(g.attributes).sort().join(',') + (g.index ? '|i' : '|n');
      const key = `${m.material.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}|${sig}`;
      let b = buckets.get(key);
      if (!b) {
        b = { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, geos: [] };
        buckets.set(key, b);
      }
      const c = g.clone();
      rel.multiplyMatrices(inv, m.matrixWorld);
      c.applyMatrix4(rel);
      b.geos.push(c);
      consumed.push(m);
    });
    if (consumed.length === 0) return;

    const merged: THREE.Mesh[] = [];
    for (const b of buckets.values()) {
      let geo: THREE.BufferGeometry | null = null;
      try {
        geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      } catch {
        geo = null;
      }
      if (!geo) return; // leave the environment untouched if anything is incompatible
      for (const cg of b.geos) {
        if (cg !== geo) cg.dispose();
      }
      const mesh = new THREE.Mesh(geo, b.mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      merged.push(mesh);
    }

    const geosToFree = new Set<THREE.BufferGeometry>();
    for (const m of consumed) {
      geosToFree.add(m.geometry);
      m.parent?.remove(m);
    }
    geosToFree.forEach((g) => g.dispose());
    for (const mesh of merged) this.envGroup.add(mesh);
  }

  private buildGroundAndBackdrop3D(worldId: number) {
    const palettes: Record<
      number,
      {
        turfLight: number;
        turfMid: number;
        turfDark: number;
        soilTop: number;
        soilBot: number;
        hillNear: number;
        hillMid: number;
        hillFar: number;
        flowerA: number;
        flowerB: number;
        stone: number;
      }
    > = {
      1: {
        turfLight: 0x86efac,
        turfMid: 0x4ade80,
        turfDark: 0x16a34a,
        soilTop: 0x7c4d2b,
        soilBot: 0x4a2c16,
        hillNear: 0x4ade80,
        hillMid: 0x6ee7b7,
        hillFar: 0xa7f3d0,
        flowerA: 0xfde047,
        flowerB: 0xfb7185,
        stone: 0x94a3b8,
      },
      2: {
        turfLight: 0x5eead4,
        turfMid: 0x14b8a6,
        turfDark: 0x0f766e,
        soilTop: 0x5c3d28,
        soilBot: 0x362115,
        hillNear: 0x0d9488,
        hillMid: 0x2dd4bf,
        hillFar: 0x99f6e4,
        flowerA: 0xf97316,
        flowerB: 0xfacc15,
        stone: 0x64748b,
      },
      3: {
        turfLight: 0xf9a8d4,
        turfMid: 0x7e6b9e,
        turfDark: 0x584678,
        soilTop: 0x5e3b56,
        soilBot: 0x3b2238,
        hillNear: 0xd8b4fe,
        hillMid: 0xfbcfe8,
        hillFar: 0xfde6f3,
        flowerA: 0xf472b6,
        flowerB: 0xffffff,
        stone: 0xa78bfa,
      },
      4: {
        turfLight: 0x94a3b8,
        turfMid: 0x64748b,
        turfDark: 0x334155,
        soilTop: 0x44403c,
        soilBot: 0x292524,
        hillNear: 0x475569,
        hillMid: 0x64748b,
        hillFar: 0x94a3b8,
        flowerA: 0xf97316,
        flowerB: 0x38bdf8,
        stone: 0x475569,
      },
      5: {
        turfLight: 0x6366f1,
        turfMid: 0x3730a3,
        turfDark: 0x1e1b4b,
        soilTop: 0x27272a,
        soilBot: 0x09090b,
        hillNear: 0x312e81,
        hillMid: 0x4338ca,
        hillFar: 0x6366f1,
        flowerA: 0xc084fc,
        flowerB: 0x38bdf8,
        stone: 0x3f3f46,
      },
    };
    const pal = palettes[worldId] ?? palettes[1];
    const groundY = toWorld(0, 616, 0).y;

    // 1. 3D Sculpted Grassy Ground Shelf
    const gGeo = new THREE.PlaneGeometry(46, 5.6, 56, 10);
    gGeo.rotateX(-Math.PI / 2);
    const gPos = gGeo.attributes.position;
    const gCols = new Float32Array(gPos.count * 3);
    const cLight = new THREE.Color(pal.turfLight);
    const cMid = new THREE.Color(pal.turfMid);
    const cDark = new THREE.Color(pal.turfDark);
    const tmp = new THREE.Color();

    for (let i = 0; i < gPos.count; i++) {
      const vx = gPos.getX(i);
      const vz = gPos.getZ(i);
      // Gentle rolling meadow undulation (flattened near z=0.65 so pets & holes sit cleanly)
      const pathFlatten = Math.min(1, Math.abs(vz - 0.65) / 1.4);
      const h = (Math.sin(vx * 0.38) * 0.10 + Math.cos(vx * 0.85 + vz * 0.6) * 0.05) * (0.25 + 0.75 * pathFlatten);
      gPos.setY(i, groundY + h);

      const tShade = Math.max(0, Math.min(1, 0.55 + h * 3.0 - vz * 0.08));
      if (tShade > 0.5) {
        tmp.copy(cMid).lerp(cLight, (tShade - 0.5) * 2);
      } else {
        tmp.copy(cDark).lerp(cMid, tShade * 2);
      }
      gCols[i * 3] = tmp.r;
      gCols[i * 3 + 1] = tmp.g;
      gCols[i * 3 + 2] = tmp.b;
    }
    gGeo.setAttribute('color', new THREE.BufferAttribute(gCols, 3));
    gGeo.computeVertexNormals();

    const groundMesh = new THREE.Mesh(
      gGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.01 })
    );
    groundMesh.position.set(0, 0, -0.55);
    groundMesh.receiveShadow = true;
    this.envGroup.add(groundMesh);

    // 2. 3D Earth / Soil Lip along the front edge
    const lipGeo = new THREE.PlaneGeometry(46, 1.35, 48, 2);
    const lPos = lipGeo.attributes.position;
    const lCols = new Float32Array(lPos.count * 3);
    const sTop = new THREE.Color(pal.soilTop);
    const sBot = new THREE.Color(pal.soilBot);
    for (let i = 0; i < lPos.count; i++) {
      const ly = lPos.getY(i);
      const frac = (ly + 0.675) / 1.35;
      tmp.copy(sBot).lerp(sTop, frac);
      lCols[i * 3] = tmp.r;
      lCols[i * 3 + 1] = tmp.g;
      lCols[i * 3 + 2] = tmp.b;
    }
    lipGeo.setAttribute('color', new THREE.BufferAttribute(lCols, 3));
    lipGeo.computeVertexNormals();
    const lipMesh = new THREE.Mesh(
      lipGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })
    );
    lipMesh.position.set(0, groundY - 0.66, 2.25);
    lipMesh.receiveShadow = true;
    this.envGroup.add(lipMesh);

    // 3. Instanced 3D Grass Blades, Stones & Wildflowers
    const bladeCount = 140;
    const bladeGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
    bladeGeo.translate(0, 0.14, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: pal.turfLight, roughness: 0.85 });
    const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
    const dummy = new THREE.Object3D();

    // Deterministic pseudo-random helper so terrain stays consistent per world
    let seed = worldId * 9173 + 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < bladeCount; i++) {
      const bx = (rand() - 0.5) * 34;
      const bz = -2.6 + rand() * 4.4;
      // Keep foreground lane slightly clearer right in front of pets while framing the edges
      const scaleH = 0.65 + rand() * 0.85;
      dummy.position.set(bx, groundY - 0.02, bz);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI, (rand() - 0.5) * 0.32);
      dummy.scale.set(0.8 + rand() * 0.5, scaleH, 0.8 + rand() * 0.5);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);
    }
    blades.instanceMatrix.needsUpdate = true;
    this.envGroup.add(blades);

    // Small 3D Meadow Stones & Wildflowers
    const stoneGeo = new THREE.DodecahedronGeometry(0.14, 1);
    const stoneMat = new THREE.MeshStandardMaterial({ color: pal.stone, roughness: 0.88 });
    for (let i = 0; i < 12; i++) {
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set((rand() - 0.5) * 32, groundY + 0.01, -2.2 + rand() * 3.6);
      st.scale.set(0.9 + rand() * 0.8, 0.45 + rand() * 0.35, 0.8 + rand() * 0.6);
      st.rotation.y = rand() * Math.PI;
      st.castShadow = true;
      st.receiveShadow = true;
      this.envGroup.add(st);
    }

    const flowerGeo = new THREE.SphereGeometry(0.065, 7, 6);
    const flowerMatA = new THREE.MeshStandardMaterial({ color: pal.flowerA, roughness: 0.6 });
    const flowerMatB = new THREE.MeshStandardMaterial({ color: pal.flowerB, roughness: 0.6 });
    for (let i = 0; i < 22; i++) {
      const fl = new THREE.Mesh(flowerGeo, i % 2 === 0 ? flowerMatA : flowerMatB);
      fl.position.set((rand() - 0.5) * 33, groundY + 0.10 + rand() * 0.06, -2.4 + rand() * 4.0);
      fl.scale.set(1.1, 0.65, 1.1);
      this.envGroup.add(fl);
    }

    // 3b. Sculpted 3D Nectar Flowers for Flutter (at exact `scene.getGroundFlowers()` coordinates!)
    const nectarFlowers = this.scene.getGroundFlowers();
    const stemMat = new THREE.MeshStandardMaterial({ color: pal.turfDark, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: pal.turfMid, roughness: 0.8 });
    const centerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.18,
      roughness: 0.5,
    });
    const petalGeo = new THREE.SphereGeometry(0.16, 10, 8);
    petalGeo.scale(1.15, 0.36, 0.72);
    const leafGeo = new THREE.SphereGeometry(0.13, 8, 6);
    leafGeo.scale(1.4, 0.28, 0.65);

    for (let idx = 0; idx < nectarFlowers.length; idx++) {
      const nf = nectarFlowers[idx];
      const topPos = toWorld(nf.x, nf.y, 0.42);
      const stemH = Math.max(0.28, topPos.y - (groundY - 0.04));

      const fGroup = new THREE.Group();
      fGroup.position.set(topPos.x, groundY - 0.04, topPos.z);

      // Curved stem
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(idx % 2 === 0 ? 0.05 : -0.05, stemH * 0.5, 0.02),
        new THREE.Vector3(0, stemH, 0),
      ]);
      const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.032, 6, false), stemMat);
      stemMesh.castShadow = true;
      fGroup.add(stemMesh);

      // Pair of stem leaves
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(side * 0.11, stemH * (side > 0 ? 0.42 : 0.58), 0);
        leaf.rotation.z = side * 0.45;
        fGroup.add(leaf);
      }

      // 6-petal 3D blossom head tilted slightly toward camera
      const head = new THREE.Group();
      head.position.set(0, stemH, 0);
      head.rotation.x = 0.38;
      const petalMat = new THREE.MeshStandardMaterial({
        color: nf.color ?? 0xff7aa2,
        roughness: 0.52,
        metalness: 0.04,
      });
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.position.set(Math.cos(ang) * 0.16, 0, Math.sin(ang) * 0.16);
        petal.rotation.y = -ang;
        petal.rotation.z = 0.18;
        petal.castShadow = true;
        head.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), centerMat);
      center.scale.set(1.0, 0.65, 1.0);
      center.position.y = 0.03;
      head.add(center);

      fGroup.add(head);
      this.envGroup.add(fGroup);
    }

    // 4. Layered 3D Rolling Hills Backdrop (receives sunlight while keeping 2D sky & sunbeams visible above)
    const hillLayers = [
      { z: -6.5, baseY: groundY - 0.5, amp: 1.55, freq: 0.22, phase: 0.4, col: pal.hillNear },
      { z: -10.5, baseY: groundY + 0.1, amp: 2.35, freq: 0.17, phase: 2.1, col: pal.hillMid },
      { z: -15.5, baseY: groundY + 0.7, amp: 3.10, freq: 0.13, phase: 4.0, col: pal.hillFar },
    ];

    for (const hl of hillLayers) {
      const shape = new THREE.Shape();
      const span = 52;
      const segs = 48;
      shape.moveTo(-span / 2, -6);
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const hx = -span / 2 + u * span;
        const hy =
          hl.baseY +
          Math.sin(hx * hl.freq + hl.phase) * hl.amp +
          Math.cos(hx * hl.freq * 1.9 - hl.phase) * (hl.amp * 0.35);
        shape.lineTo(hx, hy);
      }
      shape.lineTo(span / 2, -6);
      shape.closePath();

      const hGeo = new THREE.ShapeGeometry(shape);
      const hMat = new THREE.MeshStandardMaterial({
        color: hl.col,
        roughness: 0.95,
        metalness: 0.0,
      });
      const hMesh = new THREE.Mesh(hGeo, hMat);
      hMesh.position.set(0, 0, hl.z);
      this.envGroup.add(hMesh);
    }
  }

  private buildSingleTree3D(tree: TreeDef) {
    const cols = getTreeStyleColors(tree.style);
    const res = buildProceduralTree3D(
      tree,
      cols,
      (style, isBirch, foliageType) => getFoliageColors(style, isBirch, foliageType),
      toWorld,
      PX_PER_UNIT,
      W
    );
    this.envGroup.add(res.group);
    this.treeGeomMeta.push({
      trunkCurve: res.trunkCurve,
      trunkRadiusAt: res.trunkRadiusAt,
      branchCurves: res.branchCurves,
      branchRadiusAt: res.branchRadiusAt,
      baseY: res.baseY,
      topY: res.topY,
      treeDef: tree,
    });
  }

  /**
   * Samples the nearest 3D tree branch or trunk surface for a given 2D gameplay coordinate (px, py)
   * so animals, birds, and nests attach flush to the sculpted 3D bark without floating or clipping.
   */
  public sampleTreeSurface(
    px: number,
    py: number,
    mode: 'branch' | 'trunk' | 'any' = 'any',
    maxDistPx = 65
  ): {
    spinePt: THREE.Vector3;
    surfacePt: THREE.Vector3;
    radius: number;
    tangent: THREE.Vector3;
    normal: THREE.Vector3;
    branchDef?: BranchDef;
    treeIdx: number;
    branchIdx: number;
    u: number;
    isTrunk: boolean;
  } | null {
    let bestDistSq = maxDistPx * maxDistPx;
    let best: {
      spinePt: THREE.Vector3;
      surfacePt: THREE.Vector3;
      radius: number;
      tangent: THREE.Vector3;
      normal: THREE.Vector3;
      branchDef?: BranchDef;
      treeIdx: number;
      branchIdx: number;
      u: number;
      isTrunk: boolean;
    } | null = null;

    for (let tIdx = 0; tIdx < this.treeGeomMeta.length; tIdx++) {
      const meta = this.treeGeomMeta[tIdx];

      if (mode === 'branch' || mode === 'any') {
        for (let bIdx = 0; bIdx < meta.branchCurves.length; bIdx++) {
          const curve = meta.branchCurves[bIdx];
          const brDef = meta.treeDef.branches[bIdx];
          const samples = 14;
          for (let s = 0; s <= samples; s++) {
            const u = s / samples;
            const pt = curve.getPointAt(u);
            const scr = toScreen(pt);
            const dSq = (scr.x - px) * (scr.x - px) + (scr.y - py) * (scr.y - py);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              const r = meta.branchRadiusAt(bIdx, u);
              const tan = curve.getTangentAt(u).normalize();
              const normal = new THREE.Vector3(-tan.y * 0.25, Math.abs(tan.x) + 0.35, 0.25).normalize();
              const surfacePt = pt.clone().addScaledVector(normal, r * 1.04);
              // Enforce absolute outer trunk surface so branch points near the socket never sit inside the trunk cylinder
              const botPt = meta.trunkCurve.getPointAt(0);
              const topPt = meta.trunkCurve.getPointAt(1);
              const uTr = THREE.MathUtils.clamp((surfacePt.y - botPt.y) / Math.max(0.5, topPt.y - botPt.y), 0, 1);
              const trCenter = meta.trunkCurve.getPointAt(uTr);
              const minTrR = meta.trunkRadiusAt(uTr) * 1.05;
              const dxTr = surfacePt.x - trCenter.x;
              const dzTr = surfacePt.z - trCenter.z;
              const dTr = Math.hypot(dxTr, dzTr);
              if (dTr < minTrR) {
                const inv = dTr > 1e-4 ? minTrR / dTr : 1;
                surfacePt.x = trCenter.x + (dTr > 1e-4 ? dxTr * inv : 0);
                surfacePt.z = trCenter.z + (dTr > 1e-4 ? dzTr * inv : minTrR);
              }
              best = {
                spinePt: pt,
                surfacePt,
                radius: r,
                tangent: tan,
                normal,
                branchDef: brDef,
                treeIdx: tIdx,
                branchIdx: bIdx,
                u,
                isTrunk: false,
              };
            }
          }
        }
      }

      if (mode === 'trunk' || mode === 'any') {
        const samples = 18;
        for (let s = 0; s <= samples; s++) {
          const u = s / samples;
          const pt = meta.trunkCurve.getPointAt(u);
          const scr = toScreen(pt);
          const dSq = (scr.x - px) * (scr.x - px) + (scr.y - py) * (scr.y - py);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            const r = meta.trunkRadiusAt(u);
            const tan = meta.trunkCurve.getTangentAt(u).normalize();
            const sideX = px >= scr.x ? 0.55 : -0.55;
            const normal = new THREE.Vector3(sideX, 0, 0.84).normalize();
            const surfacePt = pt.clone().addScaledVector(normal, r * 1.04);
            best = {
              spinePt: pt,
              surfacePt,
              radius: r,
              tangent: tan,
              normal,
              treeIdx: tIdx,
              branchIdx: -1,
              u,
              isTrunk: true,
            };
          }
        }
      }
    }

    return best;
  }

  private mountStickBug(layout: LevelLayoutDef) {
    if (this.stickBug) {
      this.envGroup.remove(this.stickBug.group);
      this.stickBug = undefined;
      this.stickBugScreenPos = undefined;
    }

    // 82% spawn chance per level/game (100% in Level 1 and Sandbox)
    const shouldSpawn = this.scene.sandbox || this.scene.level === 1 || Math.random() < 0.82;
    if (!shouldSpawn) {
      if (this.scene.frogmouth) {
        this.scene.frogmouth.destroy();
        this.scene.frogmouth = undefined;
      }
      return;
    }

    const candidates: { tree: TreeDef; bIdx: number; b: BranchDef }[] = [];
    for (const tree of layout.trees) {
      for (let bIdx = 0; bIdx < tree.branches.length; bIdx++) {
        const b = tree.branches[bIdx];
        if (b.startW >= 10 && b.y >= 140 && b.y <= 520) {
          candidates.push({ tree, bIdx, b });
        }
      }
    }
    if (candidates.length === 0) return;

    // Pick a candidate branch randomly from ANY tree in the scene layout!
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    // Dynamic tree-specific camouflage coloring based on the exact host tree!
    const style = chosen.tree.style;
    const isBirch = chosen.b.isBirch || style === 'birch';
    let barkColor = 0x784a28; // Woodland oak/default twig brown
    let knotColor = 0x442610; // Weathered dark knots
    let leafColor = 0x22c55e; // Spring green leaf bud

    if (isBirch) {
      barkColor = 0xd8e0e8; // Silvery white birch bark
      knotColor = 0x334155; // Slate gray birch lenticel nodes
      leafColor = 0x4ade80;
    } else if (style === 'sakura') {
      barkColor = 0x8a4545; // Vibrant cherry rosewood
      knotColor = 0x4f1f28; // Deep rich knot
      leafColor = 0xf472b6; // Sakura cherry blossom petal bud!
    } else if (style === 'pine') {
      barkColor = 0x3e281b; // Rugged dark pine bark
      knotColor = 0x221309;
      leafColor = 0x10b981; // Pine needle green
    } else if (style === 'mangrove' || style === 'kapok') {
      barkColor = 0x4d552c; // Mossy rainforest bark
      knotColor = 0x283014;
      leafColor = 0x16a34a;
    } else if (style === 'basalt') {
      barkColor = 0x27272a; // Dark volcanic slate
      knotColor = 0x09090b;
      leafColor = 0xf59e0b; // Fiery ember sprout bud!
    }

    this.stickBug = new StickBug3D({
      scale: 1.15,
      barkColor,
      barkHighlight: knotColor,
      leafColor,
    });

    const b = chosen.b;
    const tIdx = layout.trees.indexOf(chosen.tree);
    const bIdx = chosen.tree.branches.indexOf(b);
    const meta = this.treeGeomMeta[tIdx] ?? this.treeGeomMeta[0];
    let curve: THREE.QuadraticBezierCurve3;
    if (meta && meta.branchCurves[bIdx]) {
      curve = meta.branchCurves[bIdx];
    } else {
      const zDepth = b.depth ?? 0;
      const p0 = toWorld(b.from[0], b.from[1], -0.85 + zDepth);
      const p1 = toWorld(b.x, b.y + 6, -0.73 + zDepth);
      const pMid = toWorld((b.from[0] + b.x) / 2, (b.from[1] + b.y + 6) / 2 - 12, -0.79 + zDepth);
      curve = new THREE.QuadraticBezierCurve3(p0, pMid, p1);
    }

    // Varied hidden positions along the branch:
    // Avoid the moss cushion at t ~ 0.50 and end foliage at t ~ 1.0.
    // Pick randomly between inner bough (0.24 - 0.40) or outer bough (0.64 - 0.78)!
    const pickOuter = Math.random() < 0.45;
    const t = pickOuter ? 0.64 + Math.random() * 0.12 : 0.25 + Math.random() * 0.14;

    const branchPt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();

    // Branch thickness at t
    const wPx = b.startW + (b.endW - b.startW) * t;
    const branchRadius = (wPx * 0.52) / PX_PER_UNIT;

    // Normal perpendicular to branch curve pointing upwards
    const branchNormal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    if (branchNormal.y < 0) branchNormal.negate();

    // Place stick bug right on top surface of branch with forward camera nudge
    const surfacePt = branchPt.clone().add(branchNormal.clone().multiplyScalar(branchRadius + 0.05));
    surfacePt.z = Math.max(0.85, surfacePt.z + 0.65); // safely in front of any sakura trunk/foliage meshes in all worlds!
    this.stickBug.group.position.copy(surfacePt);

    // Full 3D frame: Z along branch, Y up from surface, X perpendicular
    // Local -X contains the eyes and leaf bud sprout.
    // Local -X in world space is -xAxis.
    // For the eyes and bud to face towards the player/camera (+Z_world), we need -xAxis.z > 0 => xAxis.z < 0.
    // If xAxis.z > 0, negate xAxis and zAxis so it faces the camera!
    let zAxis = tangent.clone().normalize();
    let yAxis = branchNormal.clone().normalize();
    let xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
    if (xAxis.z > 0) {
      xAxis.negate();
      zAxis.negate();
    }
    const rotMatrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    this.stickBug.group.quaternion.setFromRotationMatrix(rotMatrix);

    // Compute exact screen coordinate for interactive click box
    const screenPos = toScreen(surfacePt);
    this.stickBugScreenPos = screenPos;

    this.envGroup.add(this.stickBug.group);
    this.scene.setupStickBugInteraction(screenPos.x, screenPos.y);
  }

  /** Updates all live 3D birds, pets, predators, nests, eggs, food, and coins, then renders to Phaser. */
  update(dtRaw: number, realDtRaw: number = dtRaw) {
    const renderer = getSharedRenderer();
    if (!renderer || !this.canvasTex) return;

    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    const realDt = Math.min(Math.max(realDtRaw, 0.001), 0.05);

    // Keep flat 2D tree graphics hidden in case LevelDesigner redrew them
    const anyScene = this.scene as any;
    if (anyScene.treeTrunkGfx?.visible) {
      this.rebuildEnvironment();
    }

    this.syncSpots();
    this.syncBirds(dt);
    this.syncPets(dt, realDt);
    this.syncGliders(dt);
    this.syncGeckos(dt);
    this.syncPredators(dt);
    this.syncFoods(dt);
    this.syncCoins(dt);
    this.stickBug?.update(dt);

    const rw = this.canvasTex.width;
    const rh = this.canvasTex.height;
    renderer.setSize(rw, rh, false);
    renderer.setPixelRatio(1);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, rw, rh);
    renderer.setClearColor(0x000000, 0);
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
    }
    renderer.render(this.threeScene, this.camera);

    const glRenderer = this.scene.game.renderer as any;
    const src = this.canvasTex.source[0];
    if (glRenderer?.canvasToTexture && src?.glTexture) {
      glRenderer.canvasToTexture(renderer.domElement, src.glTexture, true, src.flipY);
    } else {
      const ctx = this.canvasTex.context;
      ctx.clearRect(0, 0, rw, rh);
      ctx.drawImage(renderer.domElement, 0, 0, rw, rh);
      this.canvasTex.refresh();
    }
  }

  private syncSpots() {
    const activeSpots = new Set<any>(this.scene.spots);
    for (const [sp, entry] of this.spotMap.entries()) {
      if (!activeSpots.has(sp)) {
        this.spotsGroup.remove(entry.group);
        this.spotMap.delete(sp);
      }
    }

    for (const sp of this.scene.spots) {
      let entry = this.spotMap.get(sp);
      if (!entry) {
        const surf = this.sampleTreeSurface(sp.x, sp.y, 'branch', 95);
        const nestPos = surf
          ? new THREE.Vector3(
              surf.spinePt.x,
              surf.spinePt.y + surf.radius * 0.72,
              surf.spinePt.z + 0.08
            )
          : toWorld(sp.x, sp.y + 4, -0.68);
        const brDef = surf?.branchDef;
        const initStyle: NestStyle = (brDef?.nestStyle as NestStyle) ?? 'twig_cup';
        const initScale = 0.82 * (brDef?.nestScale ?? 1.0);
        const grp = new THREE.Group();
        grp.position.copy(nestPos);
        this.spotsGroup.add(grp);
        entry = { group: grp, nestStage: -1, nestStyle: initStyle, nestScale: initScale, hasEgg: false };
        this.spotMap.set(sp, entry);
      }
      const nestStyle = (entry.nestStyle as NestStyle) ?? 'twig_cup';
      const nestScale = entry.nestScale ?? 0.82;

      // Sync 3D woven twig nest stage & style
      const stage = sp.nest ? Math.max(0, Math.min(6, sp.nestStage ?? 0)) : 0;
      if (sp.nestImg) {
        sp.nestImg.setAlpha(0.001);
      }
      if (stage !== entry.nestStage) {
        if (entry.nestMesh) {
          entry.group.remove(entry.nestMesh);
          entry.nestMesh = undefined;
        }
        entry.nestStage = stage;
        if (stage > 0) {
          const nest3d = buildNest3D(stage, nestStyle);
          nest3d.scale.setScalar(nestScale);
          entry.group.add(nest3d);
          entry.nestMesh = nest3d;
        }
      }

      // Sync 3D egg in nest
      const hasEgg = !!sp.egg;
      if (sp.egg) {
        sp.egg.setAlpha(0.001);
      }
      if (hasEgg !== entry.hasEgg) {
        if (entry.eggMesh) {
          entry.group.remove(entry.eggMesh);
          entry.eggMesh = undefined;
        }
        entry.hasEgg = hasEgg;
        if (hasEgg) {
          const isPhoenix = sp.eggMother?.species.key === 'phoenix';
          const egg3d = buildEgg3D(false, isPhoenix);
          egg3d.scale.setScalar(0.68);
          egg3d.position.set(0, 0.08, 0.05);
          entry.group.add(egg3d);
          entry.eggMesh = egg3d;
        }
      }
      if (entry.eggMesh && sp.egg) {
        entry.eggMesh.rotation.z = -sp.egg.rotation * 1.4;
      }
    }
  }

  private syncBirds(dt: number) {
    const allBirds = [...this.scene.birds, ...this.scene.dyingBirds];
    const active = new Set<Bird>(allBirds);
    for (const [b, entry] of this.birdMap.entries()) {
      if (!active.has(b)) {
        this.entitiesGroup.remove(entry.model.group);
        this.birdMap.delete(b);
      }
    }
    for (const [b, entry] of this.mantisMap.entries()) {
      if (!active.has(b)) {
        this.entitiesGroup.remove(entry.model.group);
        this.mantisMap.delete(b);
      }
    }
    for (const [b, entry] of this.chameleonMap.entries()) {
      if (!active.has(b)) {
        this.entitiesGroup.remove(entry.model.group);
        this.chameleonMap.delete(b);
      }
    }
    for (const [b, entry] of this.hornedFrogMap.entries()) {
      if (!active.has(b)) {
        this.entitiesGroup.remove(entry.model.group);
        this.hornedFrogMap.delete(b);
      }
    }
    for (const [b, entry] of this.treeMonitorMap.entries()) {
      if (!active.has(b)) {
        this.entitiesGroup.remove(entry.model.group);
        this.treeMonitorMap.delete(b);
      }
    }

    this.perfFrameIdx = (this.perfFrameIdx + 1) & 1;
    const staggerAnim = allBirds.length > 25;
    for (let i = 0; i < allBirds.length; i++) {
      const b = allBirds[i];
      if (b.dead && !this.scene.dyingBirds.includes(b)) continue;

      if (b.species.key === 'tree_monitor') {
        let entry = this.treeMonitorMap.get(b);
        if (!entry) {
          const model = new TreeMonitor3D();
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: b.spr.x, prevY: b.spr.y };
          this.treeMonitorMap.set(b, entry);
        }
        b.body.setAlpha(0.001);
        b.wing.setAlpha(0.001);
        b.wingBack?.setAlpha(0.001);
        b.crown.setAlpha(0.001);
        b.eyelid.setAlpha(0.001);
        b.beakTwig.setAlpha(0.001);

        entry.model.group.visible = !b.hidden && b.spr.visible;
        if (!entry.model.group.visible) continue;

        const mWz = 0.65 + (i % 16) * 0.65;
        const mScale = (CAM_Z - mWz) / CAM_Z;
        if (b.dead) {
          const fade = Math.max(0.02, b.spr.alpha);
          entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 18, mWz));
          entry.model.group.scale.setScalar(0.85 * b.scale * fade * mScale);
          entry.model.root.rotation.z = -b.spr.rotation;
          continue;
        }
        entry.model.root.rotation.z = 0;
        entry.model.root.rotation.x = 0;

        const vx = (b.spr.x - entry.prevX) / dt;
        const vy = (b.spr.y - entry.prevY) / dt;
        entry.prevX = b.spr.x;
        entry.prevY = b.spr.y;
        entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 15, mWz));
        entry.model.group.scale.setScalar(0.85 * b.scale * mScale);
        entry.model.syncFromGame({ dir: b.dir, vx, vy }, dt);
        if ((b.colorVariant && b.colorVariant !== 'normal') || entry.model.group.userData.__lastVariant) {
          apply3DColorVariant(entry.model.group, b.colorVariant, this.scene.time.now * 0.001);
        }
        continue;
      }

      if (b.species.key === 'horned_frog') {
        let entry = this.hornedFrogMap.get(b);
        if (!entry) {
          const model = new HornedFrog3D();
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: b.spr.x, prevY: b.spr.y };
          this.hornedFrogMap.set(b, entry);
        }
        b.body.setAlpha(0.001);
        b.wing.setAlpha(0.001);
        b.wingBack?.setAlpha(0.001);
        b.crown.setAlpha(0.001);
        b.eyelid.setAlpha(0.001);
        b.beakTwig.setAlpha(0.001);

        entry.model.group.visible = !b.hidden && b.spr.visible;
        if (!entry.model.group.visible) continue;

        const anyB = b as any;
        const fState = anyB.hfState ?? 'idle';
        let fWz = 0.65 + (i % 6) * 0.22;
        if (fState !== 'leap' && b.spr.y < 580) {
          const surf = this.sampleTreeSurface(b.spr.x, b.spr.y, 'branch', 65);
          if (surf) {
            fWz = surf.spinePt.z + 0.12;
          }
        }
        const fScale = (CAM_Z - fWz) / CAM_Z;
        if (b.dead) {
          const fade = Math.max(0.02, b.spr.alpha);
          entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 18, fWz));
          entry.model.group.scale.setScalar(0.85 * b.scale * fade * fScale);
          entry.model.root.rotation.z = -b.spr.rotation;
          continue;
        }
        entry.model.root.rotation.z = 0;
        entry.model.root.rotation.x = 0;

        const vx = (b.spr.x - entry.prevX) / dt;
        const vy = (b.spr.y - entry.prevY) / dt;
        entry.prevX = b.spr.x;
        entry.prevY = b.spr.y;

        const worldPos = toWorld(b.spr.x, b.spr.y + 14, fWz);
        entry.model.group.position.copy(worldPos);
        const modelScale = 0.85 * b.scale * fScale;
        entry.model.group.scale.setScalar(modelScale);

        let tongueDx = 0;
        let tongueDy = 0;
        const tongueExt = anyB.hfTongueExt ?? 0;
        if (tongueExt > 0.01 && anyB.hfTongueTx !== undefined && anyB.hfTongueTy !== undefined) {
          const tWorld = toWorld(anyB.hfTongueTx, anyB.hfTongueTy, fWz);
          tongueDx = (tWorld.x - worldPos.x) / modelScale;
          tongueDy = (tWorld.y - worldPos.y) / modelScale;
        }

        entry.model.syncFromGame(
          {
            dir: b.dir,
            vx,
            vy,
            isSnapping: fState === 'tongue' || b.state === 'seek',
            frogState: fState,
            tongueDx,
            tongueDy,
            tongueExt,
          },
          dt,
        );
        if ((b.colorVariant && b.colorVariant !== 'normal') || entry.model.group.userData.__lastVariant) {
          apply3DColorVariant(entry.model.group, b.colorVariant, this.scene.time.now * 0.001);
        }
        continue;
      }

      if (b.species.key === 'mantis') {
        let entry = this.mantisMap.get(b);
        if (!entry) {
          const model = new Mantis3D();
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: b.spr.x, prevY: b.spr.y };
          this.mantisMap.set(b, entry);
        }
        b.body.setAlpha(0.001);
        b.wing.setAlpha(0.001);
        b.wingBack?.setAlpha(0.001);
        b.crown.setAlpha(0.001);
        b.eyelid.setAlpha(0.001);
        b.beakTwig.setAlpha(0.001);

        entry.model.group.visible = !b.hidden && b.spr.visible;
        if (!entry.model.group.visible) continue;

        const mWz = 0.70 + (i % 16) * 0.65;
        const mScale = (CAM_Z - mWz) / CAM_Z;
        if (b.dead) {
          const fade = Math.max(0.02, b.spr.alpha);
          entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 18, mWz));
          entry.model.group.scale.setScalar(0.85 * b.scale * fade * mScale);
          entry.model.root.rotation.z = -b.spr.rotation;
          continue;
        }
        entry.model.root.rotation.z = 0;
        entry.model.root.rotation.x = 0;

        const vx = (b.spr.x - entry.prevX) / dt;
        const vy = (b.spr.y - entry.prevY) / dt;
        entry.prevX = b.spr.x;
        entry.prevY = b.spr.y;

        let eatApproach = 0;
        if (b.state === 'seek') {
          let minDist = 999;
          for (const prey of this.scene.birds) {
            if (prey === b || prey.dead) continue;
            if (prey.stage === 0) {
              const d = Math.hypot(prey.spr.x - b.spr.x, prey.spr.y - b.spr.y);
              if (d < minDist) minDist = d;
            }
          }
          if (minDist < 150) {
            eatApproach = Math.max(0, Math.min(1, 1 - (minDist - 24) / 126));
          }
        }

        entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 18, mWz));
        entry.model.group.scale.setScalar(0.85 * b.scale * mScale);
        entry.model.syncFromGame(
          {
            dir: b.dir,
            flying: Math.hypot(vx, vy) > 35 && b.spr.y < 510,
            eatApproach,
            hungry: b.fullness < 50,
            fullness: b.fullness,
          },
          dt,
        );
        if ((b.colorVariant && b.colorVariant !== 'normal') || entry.model.group.userData.__lastVariant) {
          apply3DColorVariant(entry.model.group, b.colorVariant, this.scene.time.now * 0.001);
        }
        continue;
      }

      if (b.species.key === 'chameleon') {
        let entry = this.chameleonMap.get(b);
        if (!entry) {
          const model = new Chameleon3D();
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: b.spr.x, prevY: b.spr.y };
          this.chameleonMap.set(b, entry);
        }
        b.body.setAlpha(0.001);
        b.wing.setAlpha(0.001);
        b.wingBack?.setAlpha(0.001);
        b.crown.setAlpha(0.001);
        b.eyelid.setAlpha(0.001);
        b.beakTwig.setAlpha(0.001);

        entry.model.group.visible = !b.hidden && b.spr.visible;
        if (!entry.model.group.visible) continue;

        if (b.dead) {
          const fade = Math.max(0.02, b.spr.alpha);
          entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y + 18, 0.55));
          entry.model.group.scale.setScalar(0.90 * b.scale * fade);
          entry.model.root.rotation.z = -b.spr.rotation;
          continue;
        }
        entry.model.root.rotation.z = 0;
        entry.model.root.rotation.x = 0;

        const vx = (b.spr.x - entry.prevX) / dt;
        const vy = (b.spr.y - entry.prevY) / dt;
        entry.prevX = b.spr.x;
        entry.prevY = b.spr.y;

        let eatApproach = 0;
        if (b.state === 'seek') {
          const beetle = this.scene.nearestBeetle(b.spr.x, b.spr.y);
          if (beetle) {
            const d = Math.hypot(beetle.img.x - b.spr.x, beetle.img.y - b.spr.y);
            if (d < 340) {
              eatApproach = Math.max(0, Math.min(1, 1 - (d - 225) / 115));
            }
          }
        }

        const chamSurface = b.chamSurface ?? 'branch';
        const chamState =
          chamSurface === 'trunk'
            ? 'climb_trunk'
            : chamSurface === 'ground'
              ? 'ground_scuttle'
              : 'crawl_branch';

        const pose = this.computeArborealSurfacePose({
          kind: 'weasel',
          state: chamState,
          treeIdx: b.chamTreeIdx ?? 0,
          branchIdx: b.chamBranchIdx ?? 0,
          branchU: b.chamBranchU ?? 0.45,
          branchDir: b.chamBranchDir ?? b.dir,
          dir: b.dir,
          x: b.spr.x,
          y: b.spr.y,
          vx,
          vy,
          climbDir: b.chamClimbDir,
          surfaceOffset: 0.06,
          surfaceAngle:
            chamSurface === 'trunk'
              ? (b.chamTongueTimer ?? 0) > 0
                ? b.dir >= 0
                  ? 0.58
                  : -0.58
                : b.dir >= 0
                  ? 0.32
                  : -0.32
              : 0.0,
        });

        let surfaceBodyHex = 0x22c55e;
        let surfaceBandHex = 0x0f766e;
        const trees = this.scene.currentLayout?.trees ?? [];

        if (chamSurface === 'ground') {
          const wid = (this.scene as any).level ?? 1;
          if (wid === 3) {
            surfaceBodyHex = 0x7c5b9e;
            surfaceBandHex = 0x4c1d95;
          } else if (wid === 4) {
            surfaceBodyHex = 0x57534e;
            surfaceBandHex = 0x292524;
          } else if (wid === 5) {
            surfaceBodyHex = 0x0f766e;
            surfaceBandHex = 0x115e59;
          } else {
            surfaceBodyHex = 0x4d7c0f;
            surfaceBandHex = 0x365314;
          }
        } else if (trees.length > 0) {
          const tr = trees[b.chamTreeIdx ?? 0] ?? trees[0];
          const style = tr.style ?? 'oak';
          const br = tr.branches[b.chamBranchIdx ?? 0] ?? tr.branches[0];
          const cols = getFoliageColors(style, br?.isBirch, br?.foliageType);
          if (chamSurface === 'trunk') {
            surfaceBodyHex = cols.barkMid;
            surfaceBandHex = cols.barkDark;
          } else if (br && br.foliageType !== 'none' && (b.chamBranchU ?? 0) > 0.35) {
            surfaceBodyHex = cols.leafMid;
            surfaceBandHex = cols.leafDark;
          } else {
            // Hugging the wooden branch stem near the trunk
            surfaceBodyHex = cols.barkMid;
            surfaceBandHex = cols.barkDark;
          }
        }

        const isHanging = chamSurface === 'branch' && !!b.chamHanging;
        if (isHanging) {
          pose.worldPos.addScaledVector(pose.normal, -0.82);
        }

        const tongueTimer = b.chamTongueTimer ?? 0;
        const tongueAiming = tongueTimer > 0 && tongueTimer < 0.65;
        const strikeDur = b.chamTongueCaught ? 0.33 : 0.23;
        const tongueProgress = tongueTimer >= 0.65 ? Math.min(1, (tongueTimer - 0.65) / strikeDur) : 0;
        let tongueTargetWorld: THREE.Vector3 | undefined;
        if (tongueTimer > 0) {
          tongueTargetWorld = toWorld(b.chamTongueX ?? b.spr.x, b.chamTongueY ?? b.spr.y, 0);
        } else {
          const nearbyMoth = this.scene.nearestBeetle(b.spr.x, b.spr.y);
          if (nearbyMoth) {
            tongueTargetWorld = toWorld(nearbyMoth.img.x, nearbyMoth.img.y, 0);
          }
        }

        entry.model.group.position.copy(pose.worldPos);
        entry.model.group.scale.setScalar(0.90 * b.scale);
        entry.model.syncFromGame(
          {
            dir: b.dir,
            vx,
            vy,
            eatApproach,
            hanging: isHanging,
            tongueAiming,
            tongueTargetWorld,
            tongueProgress,
            surfaceBodyHex,
            surfaceBandHex,
            forward: pose.forward,
            normal: pose.normal,
            hungry: b.fullness < 50,
            fullness: b.fullness,
          },
          dt,
        );
        if ((b.colorVariant && b.colorVariant !== 'normal') || entry.model.group.userData.__lastVariant) {
          apply3DColorVariant(entry.model.group, b.colorVariant, this.scene.time.now * 0.001);
        }
        continue;
      }

      const spKey = b.mama && b.species.key !== 'phoenix' ? 'mama' : b.species.key;
      let entry = this.birdMap.get(b);
      if (!entry || entry.speciesKey !== spKey) {
        if (entry) {
          this.entitiesGroup.remove(entry.model.group);
        }
        const model = new Songbird3D({
          props: false,
          species: spKey,
          stage: b.stage,
          isRoyal: b.isRoyal || b.stage === 3,
        });
        const shieldMesh = new THREE.Mesh(
          (Stage3D._sharedShieldGeo ??= new THREE.SphereGeometry(0.92, 16, 12)),
          (Stage3D._sharedShieldMat ??= new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.28,
            roughness: 0.15,
            metalness: 0.05,
            transparent: true,
            opacity: 0.30,
            depthWrite: false,
          }))
        );
        shieldMesh.visible = false;
        model.group.add(shieldMesh);
        this.entitiesGroup.add(model.group);
        entry = {
          model,
          shieldMesh,
          prevX: b.spr.x,
          prevY: b.spr.y,
          prevFullness: b.fullness,
          speciesKey: spKey,
          stage: b.stage,
        };
        this.birdMap.set(b, entry);
      }

      // Hide flat 2D sprites while keeping Phaser container hitboxes interactive
      b.body.setAlpha(0.001);
      b.wing.setAlpha(0.001);
      b.wingBack?.setAlpha(0.001);
      b.crown.setAlpha(0.001);
      b.eyelid.setAlpha(0.001);
      b.beakTwig.setAlpha(0.001);

      entry.model.group.visible = !b.hidden && b.spr.visible;
      if (!entry.model.group.visible) continue;

      const hasShield = ((b as any).shield ?? 0) > 0;
      if (entry.shieldMesh) {
        entry.shieldMesh.visible = hasShield;
        if (hasShield) {
          const pulse = 1.0 + Math.sin(performance.now() * 0.005 + i) * 0.05;
          entry.shieldMesh.scale.setScalar(pulse);
        }
      }

      const isFalcon = entry.model.isFalcon || spKey === 'piranha_finch' || spKey === 'falcon' || spKey === 'forest_falcon';
      const falconMult = isFalcon ? 1.25 : 1.0;
      const bScale = b.scale * falconMult;

      if (b.dead) {
        // Starved ragdoll fall & limp ground-bounce animation in 3D (matches live bird scale)
        const fade = Math.max(0.02, b.spr.alpha);
        entry.model.group.position.copy(toWorld(b.spr.x, b.spr.y, 0.45));
        entry.model.group.scale.setScalar(0.40 * bScale * fade);
        entry.model.root.rotation.z = -b.spr.rotation;
        entry.model.root.rotation.x = Math.sin(b.spr.rotation * 1.4) * 0.32;
        continue;
      }
      entry.model.root.rotation.z = 0;
      entry.model.root.rotation.x = 0;

      const vx = (b.spr.x - entry.prevX) / dt;
      const vy = (b.spr.y - entry.prevY) / dt;
      entry.prevX = b.spr.x;
      entry.prevY = b.spr.y;

      const justAte = b.fullness > entry.prevFullness + 4;
      entry.prevFullness = b.fullness;

      // Calculate food approach so the 3D beak opens wide as the bird swoops in to eat!
      let eatApproach = 0;
      if (b.state === 'seek') {
        let minDist = 999;
        for (const f of this.scene.foods) {
          if (!f.eaten) {
            const d = Math.hypot(f.img.x - b.spr.x, f.img.y - b.spr.y);
            if (d < minDist) minDist = d;
          }
        }
        if (spKey === 'piranha_finch') {
          for (const other of this.scene.birds) {
            if (other !== b && !other.dead && other.stage === 0) {
              const d = Math.hypot(other.spr.x - b.spr.x, other.spr.y - b.spr.y);
              if (d < minDist) minDist = d;
            }
          }
        } else if (spKey === 'toucan') {
          const beetle = this.scene.nearestBeetle(b.spr.x, b.spr.y);
          if (beetle) {
            const d = Math.hypot(beetle.img.x - b.spr.x, beetle.img.y - b.spr.y);
            if (d < minDist) minDist = d;
          }
        }
        eatApproach = Math.max(0, Math.min(1, 1 - (minDist - 18) / 135));
      }

      let wz = 1.45 + (i % 14) * 0.45;
      const footOffsetPx = (isFalcon ? 30 : 25) * b.scale;
      let birdWorldPos = toWorld(b.spr.x, b.spr.y + footOffsetPx, wz);
      let perchedBranchYaw: number | undefined;
      if (b.state === 'rest' && b.spot) {
        const surf = this.sampleTreeSurface(b.spot.x, b.spot.y, 'branch', 95);
        if (surf) {
          wz = Math.max(surf.surfacePt.z, surf.spinePt.z + surf.radius * 0.45 + 0.08);
          const nestLift = b.spot.nest ? 0.08 : 0.0;
          birdWorldPos.set(
            surf.surfacePt.x,
            surf.spinePt.y + surf.radius * 1.02 + nestLift,
            wz
          );
          // Turn bird parallel to the 3D (X, Z) direction of the branch it is standing on!
          const tan = surf.tangent;
          const faceSign = (tan.x >= 0 ? 1 : -1) * (b.dir >= 0 ? 1 : -1);
          const fx = tan.x * faceSign;
          const fz = tan.z * faceSign;
          // Slight camera bias (+0.18 in Z) so 3/4 profile stays readable while clearly parallel to the 3D X-Z branch
          perchedBranchYaw = Math.atan2(-(fz + 0.18), fx);
        }
      }
      entry.model.group.position.copy(birdWorldPos);
      entry.model.group.scale.setScalar(0.40 * bScale * ((CAM_Z - wz) / CAM_Z));

      if (staggerAnim && (i & 1) !== this.perfFrameIdx && entry.hasUpdatedOnce) {
        continue;
      }
      entry.hasUpdatedOnce = true;
      entry.model.setDetailLod(staggerAnim);

      const isGround = b.state === 'groundForage';
      entry.model.syncFromGame(
        {
          dir: b.dir,
          yaw: perchedBranchYaw,
          turnProgress: b.turnProgress,
          isFlying: b.state !== 'rest' && !isGround,
          vx,
          vy,
          eatApproach: isGround ? 0 : eatApproach,
          mouthOpen: isGround ? false : eatApproach > 0.25,
          isPecking: isGround && b.isPecking,
          peckPhase: b.peckProgress,
          isHopping: isGround && b.isHopping,
          hopPhase: b.hopProgress,
          justAte,
          carryingTwig: b.state === 'buildNest',
          isSinging: b.species.behavior === 'singer' && b.songT < 2.0,
          stage: b.stage,
          isRoyal: b.isRoyal || (b.stage === 3 && !b.mama && !b.isFeeder),
          hungry: b.fullness < 50,
          fullness: b.fullness,
          sick: b.sick,
          colorVariant: b.colorVariant,
          isDisco: (this.scene as any).discoMode,
          isDerp: (this.scene as any).derpMode || (b.googly1?.visible ?? false),
        },
        dt
      );
    }
  }

  private syncGliders(dt: number) {
    const gliders = ((this.scene as any).gliders ?? []) as any[];
    const active = new Set<any>(gliders);
    for (const [g, entry] of this.gliderMap.entries()) {
      if (!active.has(g)) {
        this.entitiesGroup.remove(entry.model.group);
        this.gliderMap.delete(g);
      }
    }

    for (const g of gliders) {
      let entry = this.gliderMap.get(g);
      if (!entry) {
        const model = new SugarGlider3D({ scale: 1.32 });
        this.entitiesGroup.add(model.group);
        entry = { model, prevX: g.spr.x, prevY: g.spr.y };
        this.gliderMap.set(g, entry);
      }

      if (g.body) {
        g.body.setVisible(false);
        g.body.setAlpha(0.001);
      }
      if (g.shadow) {
        g.shadow.setVisible(false);
        g.shadow.setAlpha(0.001);
      }

      const px = g.spr.x;
      const py = g.spr.y;
      const vx = (px - entry.prevX) / dt;
      const vy = (py - entry.prevY) / dt;
      entry.prevX = px;
      entry.prevY = py;

      let wz = 0.45;
      const pos = toWorld(px, py, wz);
      let branchYaw = 0;
      let onTrunk = false;
      let dir = g.dir ?? 1;

      if (g.state === 'perch') {
        const surf = (g.state !== 'fall' && py < 575)
        ? this.sampleTreeSurface(px, py + 8, 'any', 95)
        : null;
        if (surf) {
          if (surf.isTrunk) {
            onTrunk = true;
            wz = surf.spinePt.z + surf.radius + 0.06;
            pos.copy(toWorld(px, py, wz));
            const sideSign = pos.x < surf.spinePt.x ? -1 : 1;
            pos.x = surf.spinePt.x + sideSign * (surf.radius + 0.02);
            // Face belly toward the trunk bark
            dir = sideSign < 0 ? 1 : -1;
          } else {
            wz = surf.spinePt.z + 0.06;
            pos.copy(toWorld(px, py, wz));
            pos.y = surf.spinePt.y + surf.radius * 0.88;
            branchYaw = Math.atan2(-surf.tangent.z, Math.abs(surf.tangent.x) || 0.5) * 0.55;
          }
        }
      }

      entry.model.group.position.copy(pos);
      entry.model.group.rotation.y = branchYaw;
      entry.model.group.scale.setScalar((CAM_Z - wz) / CAM_Z);
      entry.model.syncFromGame(
        {
          dir,
          vx,
          vy,
          gliding: g.state === 'glide',
          pitch: g.flip?.rotation ?? 0,
          onTrunk,
        },
        dt
      );
    }
  }

  private syncGeckos(dt: number) {
    const geckos = ((this.scene as any).geckos ?? []) as any[];
    const active = new Set<any>(geckos);
    for (const [g, entry] of this.geckoMap.entries()) {
      if (!active.has(g)) {
        this.entitiesGroup.remove(entry.model.group);
        this.geckoMap.delete(g);
      }
    }

    for (const g of geckos) {
      let entry = this.geckoMap.get(g);
      if (!entry) {
        const model = new CinderGecko3D({ scale: 1.35 });
        this.entitiesGroup.add(model.group);
        entry = { model, prevX: g.spr.x, prevY: g.spr.y };
        this.geckoMap.set(g, entry);
      }

      if (g.body) {
        g.body.setVisible(false);
        g.body.setAlpha(0.001);
      }
      if (g.shadow) {
        g.shadow.setVisible(false);
        g.shadow.setAlpha(0.001);
      }
      if (g.tongueGfx) {
        g.tongueGfx.setVisible(false);
      }

      const px = g.spr.x;
      const py = g.spr.y;
      const vx = (px - entry.prevX) / dt;
      const vy = (py - entry.prevY) / dt;
      entry.prevX = px;
      entry.prevY = py;

      let wz = 0.45;
      const pos = toWorld(px, py, wz);
      let branchYaw = 0;
      let onTrunk = false;
      const isStriking = g.state === 'strike';
      const isChewing = (g.chewingTimer ?? 0) > 0;
      let dir = g.dir ?? 1;

      const surf = (g.state !== 'fall' && py < 575)
        ? this.sampleTreeSurface(px, py + 8, 'any', 95)
        : null;
      if (surf) {
        if (surf.isTrunk) {
          onTrunk = true;
          wz = surf.spinePt.z + surf.radius + 0.06;
          pos.copy(toWorld(px, py, wz));
          const sideSign = pos.x < surf.spinePt.x ? -1 : 1;
          pos.x = surf.spinePt.x + sideSign * (surf.radius + 0.02);
          if (!isStriking && !isChewing) {
            dir = sideSign < 0 ? 1 : -1;
          }
        } else {
          wz = surf.spinePt.z + 0.06;
          pos.copy(toWorld(px, py, wz));
          pos.y = surf.spinePt.y + surf.radius * 0.88;
          branchYaw = Math.atan2(-surf.tangent.z, Math.abs(surf.tangent.x) || 0.5) * 0.55;
        }
      }

      let tongueLength = 0;
      let tongueTargetWorld: THREE.Vector3 | undefined;
      let tongueProgress = 0;
      if (isStriking && g.targetChick?.spr) {
        const chickModel = this.birdMap.get(g.targetChick);
        tongueTargetWorld = chickModel
          ? chickModel.model.group.position.clone()
          : toWorld(g.targetChick.spr.x, g.targetChick.spr.y, wz);
        const strikeDur = 0.38;
        const pullDur = 0.28;
        const st = g.strikeTimer ?? 0;
        tongueProgress = st <= strikeDur
          ? Math.min(1, st / strikeDur)
          : Math.max(0, 1 - (st - strikeDur) / pullDur);
        const worldDist = pos.distanceTo(tongueTargetWorld);
        tongueLength = Math.max(0.15, (worldDist / 1.35) * tongueProgress);
      }

      entry.model.group.position.copy(pos);
      entry.model.group.rotation.y = branchYaw;
      entry.model.group.scale.setScalar((CAM_Z - wz) / CAM_Z);
      entry.model.syncFromGame(
        {
          dir,
          vx,
          vy,
          crawling: g.state === 'crawl' && (g.scurryPauseTimer ?? 0) <= 0,
          striking: isStriking,
          tongueLength,
          tongueTargetWorld,
          tongueProgress,
          chewing: isChewing,
          onTrunk: onTrunk && !isStriking && !isChewing,
        },
        dt
      );
    }
  }

  private syncPets(dt: number, realDt: number = dt) {
    const birdPetSpecies: Record<string, { sp: string; st: number }> = {
      mama: { sp: 'mama', st: 2 },
      quail: { sp: 'mama', st: 2 },
      owl: { sp: 'owl', st: 2 },
      hummingbird: { sp: 'hummingbird', st: 2 },
      woodpecker: { sp: 'piranha_finch', st: 1 },
      magpie: { sp: 'crow', st: 2 },
      robin: { sp: 'sparrow', st: 1 },
      hen: { sp: 'mama', st: 2 },
      phoenix_chick: { sp: 'phoenix', st: 0 },
      nightingale: { sp: 'nightingale', st: 2 },
    };

    const active = new Set<Pet>(this.scene.pets);
    for (const [p, entry] of this.petMap.entries()) {
      if (!active.has(p)) {
        this.entitiesGroup.remove(entry.model.group);
        this.petMap.delete(p);
      }
    }
    for (const [p, entry] of this.hedgehogMap.entries()) {
      if (!active.has(p)) {
        this.entitiesGroup.remove(entry.model.group);
        this.hedgehogMap.delete(p);
      }
    }
    for (const [p, entry] of this.squirrelMap.entries()) {
      if (!active.has(p)) {
        this.entitiesGroup.remove(entry.model.group);
        this.squirrelMap.delete(p);
      }
    }
    for (const [p, entry] of this.woodpeckerMap.entries()) {
      if (!active.has(p)) {
        this.entitiesGroup.remove(entry.houseModel.group);
        this.entitiesGroup.remove(entry.model.group);
        this.woodpeckerMap.delete(p);
      }
    }
    const activeKey = (p: Pet) => (p as any).morphedKey ?? p.key;
    for (const [p, entry] of this.butterflyMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'butterfly') {
        this.entitiesGroup.remove(entry.model.group);
        this.butterflyMap.delete(p);
      }
    }
    for (const [p, entry] of this.snailMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'snail') {
        this.entitiesGroup.remove(entry.model.group);
        this.snailMap.delete(p);
      }
    }
    for (const [p, entry] of this.badgerMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'badger') {
        this.entitiesGroup.remove(entry.model.group);
        this.badgerMap.delete(p);
      }
    }
    for (const [p, entry] of this.porcupineMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'porcupine') {
        this.entitiesGroup.remove(entry.model.group);
        this.porcupineMap.delete(p);
      }
    }
    for (const [p, entry] of this.pelicanMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'otter') {
        this.entitiesGroup.remove(entry.model.group);
        this.pelicanMap.delete(p);
      }
    }
    for (const [p, entry] of this.moleMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'mole') {
        this.entitiesGroup.remove(entry.model.group);
        this.moleMap.delete(p);
      }
    }
    for (const [p, entry] of this.houndMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'hound') {
        this.entitiesGroup.remove(entry.model.group);
        this.houndMap.delete(p);
      }
    }
    for (const [p, entry] of this.owlMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'owl') {
        this.entitiesGroup.remove(entry.model.group);
        this.owlMap.delete(p);
      }
    }
    for (const [p, entry] of this.cricketMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'cricket') {
        this.entitiesGroup.remove(entry.model.group);
        this.cricketMap.delete(p);
      }
    }
    for (const [p, entry] of this.frogMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'frog') {
        this.entitiesGroup.remove(entry.model.group);
        this.frogMap.delete(p);
      }
    }
    for (const [p, entry] of this.hummingbirdMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'hummingbird') {
        this.entitiesGroup.remove(entry.model.group);
        this.hummingbirdMap.delete(p);
      }
    }
    for (const [p, entry] of this.fireflyMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'firefly') {
        this.entitiesGroup.remove(entry.model.group);
        this.fireflyMap.delete(p);
      }
    }
    for (const [p, entry] of this.ferretMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'ferret') {
        this.entitiesGroup.remove(entry.model.group);
        this.ferretMap.delete(p);
      }
    }
    for (const [p, entry] of this.petChameleonMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'chameleon') {
        this.entitiesGroup.remove(entry.model.group);
        this.petChameleonMap.delete(p);
      }
    }
    for (const [p, entry] of this.phoenixChickMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'phoenix_chick') {
        this.entitiesGroup.remove(entry.model.group);
        this.phoenixChickMap.delete(p);
      }
    }
    for (const [p, entry] of this.dragonflyMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'dragonfly') {
        this.entitiesGroup.remove(entry.model.group);
        this.dragonflyMap.delete(p);
      }
    }
    for (const [p, entry] of this.henMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'hen') {
        this.entitiesGroup.remove(entry.model.group);
        this.entitiesGroup.remove(entry.model.decoyGroup);
        this.henMap.delete(p);
      }
    }
    for (const [p, entry] of this.robinMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'robin') {
        this.entitiesGroup.remove(entry.model.group);
        this.robinMap.delete(p);
      }
    }
    for (const [p, entry] of this.magpieMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'magpie') {
        this.entitiesGroup.remove(entry.model.group);
        this.entitiesGroup.remove(entry.model.illusionGroup);
        this.magpieMap.delete(p);
      }
    }
    for (const [p, entry] of this.nightingaleMap.entries()) {
      if (!active.has(p) || activeKey(p) !== 'nightingale') {
        this.entitiesGroup.remove(entry.model.group);
        this.nightingaleMap.delete(p);
      }
    }

    let petLayer = 0;
    for (const p of this.scene.pets) {
      const pKey = (p as any).morphedKey ?? p.key;
      const petWz = 11.4 + ((petLayer++) % 8) * 0.85;
      const petZScale = (CAM_Z - petWz) / CAM_Z;
      if (pKey === 'magpie') {
        let entry = this.magpieMap.get(p);
        if (!entry) {
          const model = new Magpie3D({ scale: 0.92 });
          this.entitiesGroup.add(model.group);
          this.entitiesGroup.add(model.illusionGroup);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.magpieMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const getMagpieWorldPos = (gx: number, gy: number): THREE.Vector3 => {
          if (gy >= 585) {
            return toWorld(gx, gy + 4, petWz);
          }
          const surf = this.sampleTreeSurface(gx, gy, 'branch', 280);
          if (surf) {
            const wz = surf.spinePt.z + 0.14;
            const pos = toWorld(gx, gy + 4, wz);
            pos.x = surf.spinePt.x;
            pos.y = surf.spinePt.y + surf.radius * 0.96;
            pos.z = wz;
            return pos;
          }
          return toWorld(gx, gy + 4, petWz);
        };

        let magpiePos: THREE.Vector3;
        if (anyP.magpieState === 'jump') {
          const pFrom = getMagpieWorldPos(anyP.magpieFromX ?? px, anyP.magpieFromY ?? py);
          const pTo = getMagpieWorldPos(anyP.magpieToX ?? px, anyP.magpieToY ?? py);
          const u = Math.max(0, Math.min(1, anyP.magpieJumpProgress ?? 0));
          magpiePos = new THREE.Vector3().lerpVectors(pFrom, pTo, u);
          const dist3D = pFrom.distanceTo(pTo);
          const arc3D = Math.min(2.6, Math.max(0.95, dist3D * 0.25));
          magpiePos.y += 4 * arc3D * u * (1 - u);
        } else {
          magpiePos = getMagpieWorldPos(px, py);
        }
        const magpieWz = magpiePos.z;
        const magpieZScale = (CAM_Z - magpieWz) / CAM_Z;
        entry.model.group.position.copy(magpiePos);
        entry.model.group.scale.setScalar(0.92 * magpieZScale);

        const rawClones: any[] = anyP.magpieClones ?? [];
        const cloneRenderStates = [];
        for (let i = 0; i < 3; i++) {
          const rc = rawClones[i];
          const slot = entry.model.cloneSlots[i];
          if (rc && slot && (rc.active || (rc.smokePoofT ?? 0) > 0)) {
            const cx = rc.x ?? px;
            const cy = rc.y ?? py;
            const cloneWz = petWz + 0.16 + i * 0.08;
            const clonePos = toWorld(cx, cy + 4, cloneWz);
            slot.group.position.copy(clonePos);
            slot.group.scale.setScalar(0.86 * ((CAM_Z - cloneWz) / CAM_Z));
            cloneRenderStates.push({
              active: !!rc.active,
              x: cx,
              y: cy,
              vx: rc.vx ?? 0,
              vy: rc.vy ?? 0,
              dir: rc.dir ?? 1,
              smokePoofT: Math.max(0, rc.smokePoofT ?? 0),
            });
          } else {
            cloneRenderStates.push({ active: false, smokePoofT: 0 });
          }
        }

        const castT = anyP.magpieCastT ?? 0;
        const castDur = anyP.magpieCastDuration || 1.25;
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: p.img.flipX ? -1 : 1,
            isCasting: castT > 0,
            castProgress: castT > 0 ? 1 - castT / castDur : 0,
            isJumping: anyP.magpieState === 'jump',
            jumpProgress: anyP.magpieJumpProgress ?? 0,
            clones: cloneRenderStates,
          },
          dt
        );
        continue;
      }

      if (pKey === 'nightingale') {
        let entry = this.nightingaleMap.get(p);
        if (!entry) {
          const model = new Nightingale3D({ scale: 0.92 });
          this.entitiesGroup.add(model.group);
          const initX = p.flyer ? p.flyer.spr.x : p.img.x;
          const initY = p.flyer ? p.flyer.spr.y : p.img.y;
          entry = { model, prevX: initX, prevY: initY };
          this.nightingaleMap.set(p, entry);
        }

        if (p.flyer) {
          p.flyer.body.setAlpha(0.001);
          p.flyer.wing.setAlpha(0.001);
          p.flyer.wingBack?.setAlpha(0.001);
        }
        if (p.img) {
          if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
          p.img.setAlpha(0.001);
        }

        const anyP = p as any;
        const px = p.img ? p.img.x : (p.flyer?.spr.x ?? 640);
        const py = p.img ? p.img.y : (p.flyer?.spr.y ?? 240);
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        let koalaWz = petWz;
        let koalaPos = toWorld(px, py + 4, koalaWz);
        const theta: number = anyP.koalaTrunkAngle ?? ((anyP.koalaTrunkSide ?? -1) * 0.65);
        const koalaDir = theta >= 0 ? 1 : -1;
        const surf = this.sampleTreeSurface(px, py, 'trunk', 360);
        if (surf) {
          // Attach anywhere around the front/sides of the 3D tree TRUNK cylinder (never branches!)
          koalaPos = toWorld(px, py + 4, surf.spinePt.z);
          koalaPos.x = surf.spinePt.x + Math.sin(theta) * (surf.radius + 0.30);
          koalaWz = surf.spinePt.z + Math.cos(theta) * (surf.radius + 0.32) + 0.16;
          koalaPos.z = koalaWz;
        }
        const koalaZScale = (CAM_Z - koalaWz) / CAM_Z;
        entry.model.group.position.copy(koalaPos);
        entry.model.group.scale.setScalar(0.92 * koalaZScale);
        const phaseDur = anyP.koalaPhaseDur || 3.4;
        const phaseProgress = Math.max(0, Math.min(1, 1 - (anyP.koalaPhaseT ?? 0) / phaseDur));
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: koalaDir,
            isSinging: anyP.koalaBabyState === 'singing' || (anyP.sirenAriaT ?? 0) > 0,
            babyState: anyP.koalaBabyState ?? 'sleeping',
            phaseProgress,
          },
          dt
        );
        continue;
      }
      if (pKey === 'hen') {
        let entry = this.henMap.get(p);
        if (!entry) {
          const model = new GoldenHen3D({ scale: 1.38 });
          this.entitiesGroup.add(model.group);
          this.entitiesGroup.add(model.decoyGroup);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.henMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py + 4, petWz));
        entry.model.group.scale.setScalar(1.38 * petZScale);

        const decoyActive = !!(anyP.decoyEggActive && anyP.decoyEggTimer > 0);
        if (decoyActive) {
          const dx = anyP.decoyEggX ?? px;
          const dy = anyP.decoyEggY ?? 616;
          entry.model.decoyGroup.position.copy(toWorld(dx, dy + 4, petWz + 0.25));
          entry.model.decoyGroup.scale.setScalar(1.32 * petZScale);
        }

        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: p.img.flipX ? -1 : 1,
            isLaying: (anyP.henLayAnimT ?? 0) > 0,
            hasDecoy: decoyActive,
            decoyPulse: decoyActive ? Math.max(0, 1 - (anyP.decoyEggTimer ?? 6) / 6.5) : 0,
          },
          dt
        );
        continue;
      }

      if (pKey === 'robin') {
        let entry = this.robinMap.get(p);
        if (!entry) {
          const model = new Robin3D({ scale: 1.32 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.robinMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const rState = anyP.robinState ?? 'fly';
        const isRobinFlying = rState === 'fly';
        let robinWz = petWz;
        let robinPos = toWorld(px, py + 4, robinWz);
        if (!isRobinFlying && py < 575) {
          const surf = this.sampleTreeSurface(px, py, 'branch', 95);
          if (surf) {
            robinWz = surf.spinePt.z + 0.08;
            robinPos = toWorld(px, py + 4, robinWz);
            robinPos.y = surf.spinePt.y + surf.radius * 0.98;
          }
        }
        const robinZScale = (CAM_Z - robinWz) / CAM_Z;
        entry.model.group.position.copy(robinPos);
        entry.model.group.scale.setScalar(1.32 * robinZScale);
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: p.img.flipX ? -1 : 1,
            isSinging: rState === 'sing' || (anyP.robinSingT ?? 0) > 0,
            isFlying: isRobinFlying,
          },
          dt
        );
        continue;
      }
      if (pKey === 'badger') {
        let entry = this.badgerMap.get(p);
        if (!entry) {
          const model = new Badger3D({ scale: 1.48 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.badgerMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.baseY - 14;
        const vx = (px - entry.prevX) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.48 * petZScale);
        entry.model.syncFromGame(
          {
            vx,
            badgerState: (p as any).badgerState ?? 'roam',
          },
          dt
        );
        continue;
      }

      if (pKey === 'dragonfly') {
        let entry = this.dragonflyMap.get(p);
        if (!entry) {
          const model = new Dragonfly3D({ scale: 1.3 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.dragonflyMap.set(p, entry);
        }

        if (p.key === 'chameleon') {
          p.img.setVisible(true);
          p.img.setAlpha(0.001);
        } else {
          p.img.setVisible(false);
          p.img.setAlpha(0.001);
        }

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.3 * petZScale);
        entry.model.syncFromGame(
          {
            dir: p.dir,
            vx,
            vy,
            dashing: Boolean((p as any).dfDashing),
          },
          dt
        );
        continue;
      }

      if (pKey === 'phoenix_chick') {
        let entry = this.phoenixChickMap.get(p);
        if (!entry) {
          const model = new PhoenixChick3D({ scale: 1.25 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.phoenixChickMap.set(p, entry);
        }

        if (p.key === 'chameleon') {
          p.img.setVisible(true);
          p.img.setAlpha(0.001);
        } else {
          p.img.setVisible(false);
          p.img.setAlpha(0.001);
        }

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.25 * petZScale);
        entry.model.syncFromGame(
          {
            dir: p.dir,
            vx,
            vy,
            casting: ((p as any).phoenixCastTimer ?? 0) > 0,
          },
          dt
        );
        continue;
      }

      if (pKey === 'chameleon') {
        let entry = this.petChameleonMap.get(p);
        if (!entry) {
          const model = new Kitsune3D({ scale: 1.32 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.petChameleonMap.set(p, entry);
        }

        // Keep visible at 0.001 alpha so Echo stays clickable in Phaser!
        p.img.setVisible(true);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y - 14;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.32 * petZScale);
        entry.model.syncFromGame(
          {
            dir: p.dir,
            vx,
            vy,
            kitsuneState: (p as any).kitsuneState ?? 'roam',
            hopArc: Math.max(0, (p.baseY - p.img.y) / 48),
          },
          dt
        );
        continue;
      }

      if (pKey === 'owl') {
        let entry = this.owlMap.get(p);
        if (!entry) {
          const model = new Owl3D({ scale: 1.15 });
          this.entitiesGroup.add(model.group);
          entry = { model };
          this.owlMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const alert = this.scene.waveWarning || this.scene.predators.some((pr) => !pr.dying && !pr.gone);
        const owlSurf = this.sampleTreeSurface(p.img.x, p.img.y + 26, 'branch', 95);
        if (owlSurf) {
          const owlWz = owlSurf.spinePt.z + 0.08;
          entry.model.group.position.set(
            owlSurf.spinePt.x,
            owlSurf.spinePt.y + owlSurf.radius * 0.85,
            owlWz
          );
          entry.model.group.rotation.y = Math.atan2(-owlSurf.tangent.z * 0.65, Math.abs(owlSurf.tangent.x) || 0.5);
          entry.model.group.scale.setScalar(1.15 * ((CAM_Z - owlWz) / CAM_Z));
        } else {
          entry.model.group.position.copy(toWorld(p.img.x, p.img.y + 30, petWz));
          entry.model.group.rotation.y = 0;
          entry.model.group.scale.setScalar(1.15 * ((CAM_Z - petWz) / CAM_Z));
        }
        entry.model.syncFromGame(
          {
            dir: p.dir,
            alert,
            waveWarning: this.scene.waveWarning,
          },
          dt
        );
        continue;
      }

      if (pKey === 'cricket') {
        let entry = this.cricketMap.get(p);
        if (!entry) {
          const model = new Cricket3D({ scale: 1.05 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x };
          this.cricketMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = (p.baseY ?? p.img.y) + 6;
        const vx = (px - entry.prevX) / dt;
        entry.prevX = px;

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.05 * petZScale);
        entry.model.syncFromGame(
          {
            vx,
            dir: anyP.turnToDir ?? p.dir,
            cricketState: anyP.cricketState ?? 'walk',
            hopY: anyP.cricketHopY ?? 0,
          },
          dt
        );
        continue;
      }

      if (pKey === 'frog') {
        let entry = this.frogMap.get(p);
        if (!entry) {
          const model = new Frog3D({ scale: 1.25 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.frogMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y + 6;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        let frogWz = petWz;
        if (p.img.y < 580 && (anyP.frogState ?? 'idle') !== 'leap') {
          const surf = this.sampleTreeSurface(px, p.img.y, 'branch', 60);
          if (surf) {
            frogWz = surf.spinePt.z + 0.14;
          }
        }
        const frogZScale = (CAM_Z - frogWz) / CAM_Z;
        const worldPos = toWorld(px, py, frogWz);
        entry.model.group.position.copy(worldPos);
        const frogScale = 1.25 * frogZScale;
        entry.model.group.scale.setScalar(frogScale);

        let tongueDx = 0;
        let tongueDy = 0;
        const tongueExt = anyP.frogTongueExt ?? 0;
        if (tongueExt > 0.01 && anyP.frogTongueTx !== undefined && anyP.frogTongueTy !== undefined) {
          const targetWorld = toWorld(anyP.frogTongueTx, anyP.frogTongueTy, frogWz);
          tongueDx = (targetWorld.x - worldPos.x) / frogScale;
          tongueDy = (targetWorld.y - worldPos.y) / frogScale;
        }

        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: anyP.frogDir ?? p.dir,
            frogState: anyP.frogState ?? 'idle',
            tongueDx,
            tongueDy,
            tongueExt,
          },
          dt
        );
        continue;
      }

      if (pKey === 'hummingbird') {
        let entry = this.hummingbirdMap.get(p);
        if (!entry) {
          const model = new Hummingbird3D({ scale: 0.92 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.hummingbirdMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py + 12, petWz));
        entry.model.group.scale.setScalar(0.92 * petZScale);
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: p.dir,
            blowing: (anyP.blowingT ?? 0) > 0,
          },
          dt
        );
        continue;
      }

      if (pKey === 'firefly') {
        let entry = this.fireflyMap.get(p);
        if (!entry) {
          const model = new Firefly3D({ scale: 1.15 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.fireflyMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        entry.model.group.position.copy(toWorld(px, py + 12, petWz));
        entry.model.group.scale.setScalar(1.15 * petZScale);
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: p.dir,
            charging: (anyP.chargingT ?? 0) > 0,
          },
          dt
        );
        continue;
      }

      if (pKey === 'ferret') {
        let entry = this.ferretMap.get(p);
        if (!entry) {
          const model = new Ferret3D({ scale: 1.2 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.ferretMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const px = p.img.x;
        const py = p.img.y + 8;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        let ferretWz = petWz;
        let ferretPos = toWorld(px, py, ferretWz);
        let ferretBranchYaw = 0;
        if (p.img.y < 580) {
          const fSurf = this.sampleTreeSurface(px, p.img.y, 'any', 90);
          if (fSurf) {
            if (fSurf.isTrunk) {
              ferretWz = fSurf.spinePt.z + fSurf.radius + 0.08;
              ferretPos = toWorld(px, py, ferretWz);
              ferretPos.x = THREE.MathUtils.lerp(ferretPos.x, fSurf.surfacePt.x, 0.72);
            } else {
              ferretWz = fSurf.spinePt.z + 0.08;
              ferretPos = toWorld(px, py, ferretWz);
              ferretPos.y = fSurf.spinePt.y + fSurf.radius * 0.85;
              ferretBranchYaw = Math.atan2(-fSurf.tangent.z, Math.abs(fSurf.tangent.x) || 0.5) * 0.65;
            }
          }
        }
        const ferretZScale = (CAM_Z - ferretWz) / CAM_Z;
        entry.model.group.position.copy(ferretPos);
        entry.model.group.rotation.y = ferretBranchYaw;
        entry.model.group.scale.setScalar(1.2 * ferretZScale);
        entry.model.syncFromGame(
          {
            vx,
            vy,
            dir: anyP.turnToDir ?? p.dir,
            ferretState: anyP.ferretState ?? 'patrol',
          },
          dt
        );
        continue;
      }

      if (pKey === 'hound') {
        let entry = this.houndMap.get(p);
        if (!entry) {
          const model = new Hound3D({ scale: 1.25 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x };
          this.houndMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        entry.prevX = px;

        const anyP = p as any;
        const hasEnemy = this.scene.predators.some(
          (pr) => !pr.dying && !pr.gone && !(pr.kind === 'vulture' && pr.vultureState === 'dormant')
        );
        const barking = (anyP.houndBarkT ?? 0) > 0;
        const attacking = hasEnemy;
        const wallPitch = anyP.houndWallPitch ?? 0;
        const alert = hasEnemy;
        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.25 * petZScale);
        entry.model.syncFromGame(
          { dir: p.dir, vx, barking, alert, attacking, wallPitch },
          dt
        );
        continue;
      }

      if (pKey === 'mole') {
        let entry = this.moleMap.get(p);
        if (!entry) {
          const model = new Mole3D({ scale: 1.25 });
          this.entitiesGroup.add(model.group);
          entry = { model };
          this.moleMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const anyP = p as any;
        const mState = (anyP.moleBurrowT ?? 0) > 0 ? 'burrowed' : (anyP.moleThrowT ?? 0) > 0 ? 'throw' : 'peek';
        const prepRatio = Math.max(0, Math.min(1, 1 - (p.timer ?? 12) / 12));
        entry.model.group.position.copy(toWorld(p.img.x, p.img.y, petWz));
        entry.model.group.scale.setScalar(1.25 * petZScale);
        entry.model.syncFromGame(
          {
            dir: p.dir,
            moleState: mState,
            prepRatio,
          },
          dt
        );
        continue;
      }

      if (pKey === 'otter') {
        let entry = this.pelicanMap.get(p);
        if (!entry) {
          const model = new Pelican3D({ scale: 1.48 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.pelicanMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const anyP = p as any;
        const pVx = anyP.pelicanVx ?? vx;
        const pVy = anyP.pelicanVy ?? vy;
        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.48 * petZScale);
        entry.model.syncFromGame(
          {
            vx: pVx,
            vy: pVy,
            pelicanState: anyP.pelicanState ?? 'patrol',
            heldCount: (anyP.pelicanSheltered?.length ?? 0) as number,
          },
          dt
        );
        continue;
      }

      if (pKey === 'porcupine') {
        let entry = this.porcupineMap.get(p);
        if (!entry) {
          const model = new Porcupine3D({ scale: 1.38 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.porcupineMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.baseY - 14;
        const vx = (px - entry.prevX) / dt;
        entry.prevX = px;
        entry.prevY = py;

        let isBristling = ((p as any).porcupineBristleT ?? 0) > 0;
        if (!isBristling) {
          for (const pr of this.scene.predators) {
            if (!pr.dying && Math.hypot(pr.spr.x - px, pr.spr.y - p.img.y) < 170) {
              isBristling = true;
              break;
            }
          }
        }

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.38 * petZScale);
        entry.model.syncFromGame(
          {
            vx,
            isBristling,
            aimDir: (p as any).porcupineAimDir,
          },
          dt
        );
        continue;
      }

      if (pKey === 'hedgehog') {
        let entry = this.hedgehogMap.get(p);
        if (!entry) {
          const model = new Hedgehog3D({ props: false, palette: 'spike', scale: 1.20 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.hedgehogMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y - 18;
        const vx = (px - entry.prevX) / dt;
        entry.prevX = px;
        entry.prevY = py;

        // Check if any predator (cat, snake, raptor) is near the ground around Spike
        let isThreatened = false;
        for (const pr of this.scene.predators) {
          const dPred = Math.hypot(pr.spr.x - px, pr.spr.y - p.img.y);
          if (dPred < 240) {
            isThreatened = true;
            break;
          }
        }

        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(1.20 * petZScale);
        entry.model.syncFromGame(
          {
            x: px,
            y: py,
            vx,
            isCollecting: p.pause <= 0 && Math.abs(vx) > 40,
            isThreatened,
          },
          dt
        );
        continue;
      }

      if (pKey === 'squirrel') {
        let entry = this.squirrelMap.get(p);
        if (!entry) {
          const model = new Squirrel3D({ props: false, palette: 'nutty', scale: 0.82 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y, lastTimer: p.timer };
          this.squirrelMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y - 14;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const sqState = (p as any).squirrelState;
        const isGliding = sqState === 'helicopter_glide';
        const isWalkingBranch = sqState === 'walk_branch_out' || sqState === 'walk_branch_back';
        const isClimbingUp = sqState === 'climb_tree';
        const isClimbingDown = sqState === 'climb_down';
        const isOnTree = py < 580 && (isClimbingUp || isClimbingDown || isWalkingBranch || sqState === 'perch_branch');

        // Facing direction toward nearest predator, trunk center, or velocity direction
        const target = this.scene.nearestPredator(px, p.img.y);
        let facingLeft = p.img.flipX;
        if (isClimbingUp || isClimbingDown) {
          facingLeft = true;
        } else if (isWalkingBranch) {
          facingLeft = sqState === 'walk_branch_back';
        } else if (isGliding) {
          facingLeft = vx < -5 ? true : (vx > 5 ? false : p.img.flipX);
        } else if (target && p.timer > 0.8) {
          facingLeft = target.spr.x < px;
        } else if (Math.abs(vx) > 15) {
          facingLeft = vx < 0;
        }

        // Detect acorn throw
        let isThrowing = false;
        if (p.timer > 1.05 && entry.lastTimer <= 1.05) {
          isThrowing = true;
        }
        entry.lastTimer = p.timer;

        let wz = 1.15;
        let sqPos = toWorld(px, py, wz);
        let sqBranchYaw = 0;
        if (isOnTree) {
          const sqSurf = this.sampleTreeSurface(px, py, 'any', 95);
          if (sqSurf) {
            if (sqSurf.isTrunk) {
              wz = sqSurf.spinePt.z + sqSurf.radius + 0.10;
              sqPos = toWorld(px, py, wz);
              sqPos.x = THREE.MathUtils.lerp(sqPos.x, sqSurf.surfacePt.x, 0.65);
            } else {
              wz = sqSurf.spinePt.z + 0.08;
              sqPos = toWorld(px, py, wz);
              sqPos.y = sqSurf.spinePt.y + sqSurf.radius * 0.86;
              sqBranchYaw = Math.atan2(-sqSurf.tangent.z, Math.abs(sqSurf.tangent.x) || 0.5) * 0.65;
            }
          } else {
            wz = -0.25;
            sqPos = toWorld(px, py, wz);
          }
        } else if (isGliding) {
          const tGlide = THREE.MathUtils.clamp((py - 320) / (612 - 320), 0, 1);
          wz = -0.25 + tGlide * (1.15 - (-0.25));
          sqPos = toWorld(px, py, wz);
        }

        entry.model.group.position.copy(sqPos);
        entry.model.group.rotation.y = sqBranchYaw;
        entry.model.group.scale.setScalar(isOnTree ? 1.05 : 0.98);
        entry.model.syncFromGame(
          {
            x: px,
            y: py,
            vx,
            vy,
            facingLeft,
            isThrowing,
            isClimbingUp,
            isClimbingDown,
            isGliding,
          },
          dt
        );
        continue;
      }

      if (pKey === 'woodpecker') {
        let entry = this.woodpeckerMap.get(p);
        if (!entry) {
          const model = new Woodpecker3D({ props: false, palette: 'pip', scale: 0.85 });
          const houseModel = new WoodpeckerHouse3D({ scale: 0.85 });
          this.entitiesGroup.add(houseModel.group);
          this.entitiesGroup.add(model.group);
          entry = { model, houseModel, prevX: p.img.x, prevY: p.img.y };
          this.woodpeckerMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y - 10;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const isHopping = false; // Pip stays firmly anchored at his chosen tree location
        const isSeeding = (p as any).pipServicedBirds && (p as any).pipServicedBirds.size > 0;
        const isPecking = (p as any).pipIsPecking ?? true;
        const isChipping = (p as any).pipBuildTime < (p as any).pipBuildDuration && isPecking;
        const isDrumming = isPecking && !isChipping;

        // Position flush against chosen 3D tree trunk bark surface
        const wpSurf = this.sampleTreeSurface(px, py, 'trunk', 120);
        const wpWz = wpSurf ? wpSurf.surfacePt.z + 0.08 : -0.45;
        const modelPos = toWorld(px, py, wpWz);
        if (wpSurf) {
          const sideSign = p.img.flipX ? 1 : -1;
          modelPos.x = wpSurf.spinePt.x + sideSign * (wpSurf.radius * 0.78);
        }
        entry.model.group.position.copy(modelPos);

        // Sync progressive 3D tree cavity house - EXACTLY WHERE PIP'S CHISEL BEAK IS!
        // At scale 0.85: beak tip is at +0.710 in Y, and -0.420 in X if facing left (+0.420 if facing right)
        const beakTipX = modelPos.x + (p.img.flipX ? -0.420 : 0.420);
        const beakTipY = modelPos.y + 0.710;
        const beakTipZ = wpWz - 0.08;

        const progress = (p as any).pipCavityProgress ?? 0;
        entry.houseModel.setOrientation(p.img.flipX);
        entry.houseModel.setProgress(progress);
        entry.houseModel.group.position.set(beakTipX, beakTipY, beakTipZ);
        entry.houseModel.update(dt, this.scene.time.now);
        entry.model.syncFromGame(
          {
            x: px,
            y: py,
            facingLeft: p.img.flipX,
            isDrumming,
            isHopping,
            isChipping,
            isSeeding,
          },
          dt
        );
        continue;
      }

      if (pKey === 'butterfly') {
        let entry = this.butterflyMap.get(p);
        if (!entry) {
          const model = new Butterfly3D({ scale: 0.82 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.butterflyMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / dt;
        const vy = (py - entry.prevY) / dt;
        entry.prevX = px;
        entry.prevY = py;

        const isCollecting = this.scene.nearestCoin(px, py) !== null;
        const isPerched = (p as any).butterflyState === 'perched_flower';
        entry.model.group.position.copy(toWorld(px, py, petWz));
        entry.model.group.scale.setScalar(0.82 * petZScale);
        entry.model.syncFromGame(
          {
            x: px,
            y: py,
            vx,
            vy,
            facingLeft: (p as any).facingLeft ?? (vx < -5 ? true : vx > 5 ? false : p.img.flipX),
            isCollecting,
            isPerched,
          },
          dt
        );
        continue;
      }

      if (pKey === 'snail') {
        let entry = this.snailMap.get(p);
        if (!entry) {
          const model = new Snail3D({ scale: 0.85 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: p.img.x, prevY: p.img.y };
          this.snailMap.set(p, entry);
        }

        if (p.key === 'chameleon') { p.img.setVisible(true); p.img.setAlpha(0.001); } else p.img.setVisible(false);
        p.img.setAlpha(0.001);

        const px = p.img.x;
        const py = p.img.y;
        const vx = (px - entry.prevX) / realDt;
        entry.prevX = px;
        entry.prevY = py;

        const isThreatened = this.scene.predators.some(
          (pred) => !pred.dying && Math.hypot(pred.spr.x - px, pred.spr.y - py) < 140
        );

        entry.model.group.position.copy(toWorld(px, py + 12, petWz));
        entry.model.group.scale.setScalar(0.85 * petZScale);
        entry.model.syncFromGame(
          {
            x: px,
            y: py,
            vx,
            dir: p.dir,
            isChronoActive: (this.scene as any).chronoSlowMoActive,
            isThreatened,
          },
          realDt
        );
        continue;
      }

      const spec = birdPetSpecies[pKey];
      if (!spec) continue;

      let entry = this.petMap.get(p);
      if (!entry) {
        const model = new Songbird3D({ props: false, species: spec.sp, stage: spec.st });
        this.entitiesGroup.add(model.group);
        const px = p.flyer ? p.flyer.spr.x : p.img.x;
        const py = p.flyer ? p.flyer.spr.y : p.img.y;
        entry = {
          model,
          prevX: px,
          prevY: py,
          prevFullness: 100,
          speciesKey: spec.sp,
          stage: spec.st,
        };
        this.petMap.set(p, entry);
      }

      if (p.flyer) {
        p.flyer.body.setAlpha(0.001);
        p.flyer.wing.setAlpha(0.001);
        p.flyer.wingBack?.setAlpha(0.001);
      } else {
        p.img.setAlpha(0.001);
      }

      const px = p.flyer ? p.flyer.spr.x : p.img.x;
      const py = p.flyer ? p.flyer.spr.y : p.img.y - (p.img.originY === 1 ? 22 : 0);
      const vx = (px - entry.prevX) / dt;
      const vy = (py - entry.prevY) / dt;
      entry.prevX = px;
      entry.prevY = py;

      const isFlying =
        pKey === 'hummingbird' ||
        pKey === 'magpie' ||
        ((pKey === 'mama' || pKey === 'quail') && p.mamaState !== 'perch' && p.mamaState !== 'warmEgg') ||
        Math.hypot(vx, vy) > 15;

      const dir = p.flyer ? p.dir : p.img.flipX ? -1 : 1;
      let mamaPos = toWorld(px, py + 20, petWz);
      let mamaWz = petWz;
      if ((pKey === 'mama' || pKey === 'quail') && p.mamaSpot) {
        const surf = this.sampleTreeSurface(p.mamaSpot.x, p.mamaSpot.y, 'branch', 95);
        if (p.mamaState === 'perch' || p.mamaState === 'warmEgg') {
          if (surf) {
            mamaWz = Math.max(surf.surfacePt.z, surf.spinePt.z + surf.radius * 0.45 + 0.08);
            const nestLift = p.mamaSpot.nest ? 0.08 : 0.0;
            mamaPos.set(surf.surfacePt.x, surf.spinePt.y + surf.radius * 1.02 + nestLift, mamaWz);
          } else {
            mamaWz = -0.68;
            mamaPos = toWorld(p.mamaSpot.x, p.mamaSpot.y + 4, mamaWz);
          }
        } else if (p.mamaState === 'layEgg') {
          const targetWz = surf ? Math.max(surf.surfacePt.z, surf.spinePt.z + surf.radius * 0.45 + 0.08) : -0.68;
          const dNest = Math.hypot(p.mamaSpot.x - px, p.mamaSpot.y - 12 - py);
          const blend = Math.max(0, Math.min(1, 1 - dNest / 260));
          mamaWz = THREE.MathUtils.lerp(petWz, targetWz, blend);
          mamaPos = toWorld(px, py + 12, mamaWz);
        }
      }
      const mamaZScale = (CAM_Z - mamaWz) / CAM_Z;
      entry.model.group.position.copy(mamaPos);
      entry.model.group.scale.setScalar(0.42 * mamaZScale);
      entry.model.syncFromGame(
        {
          dir,
          isFlying,
          vx,
          vy,
          stage: spec.st,
          isDisco: (this.scene as any).discoMode,
          isDerp: (this.scene as any).derpMode,
        },
        dt
      );
    }
  }

  /**
   * Computes a 26-node 3D helical tree-encircling spine for the Tree Viper directly on the
   * outer bark of the 3D trunk and branches, enforcing an impenetrable outer tree surface.
   */
  private computeSnakeTreeEncirclingSpine(opts: {
    entry: any;
    dt: number;
    state: string;
    treeIdx: number;
    branchIdx: number;
    branchU: number;
    branchDir: number;
    y: number;
    vy: number;
    climbDir?: number;
    aimOrigin?: 'trunk' | 'branch' | 'ground';
    modelScale: number;
  }): { headWorldPos: THREE.Vector3; localPoints: THREE.Vector3[]; normals: THREE.Vector3[] } | null {
    const meta = this.treeGeomMeta[opts.treeIdx] ?? this.treeGeomMeta[0];
    if (!meta) return null;

    const N = opts.entry.model?.NUM_SPINE_NODES ?? 26;
    const worldPts: THREE.Vector3[] = [];
    const normals: THREE.Vector3[] = [];
    const snakeRadWorld = 0.095 * opts.modelScale; // tight bark-hugging ventral contact (~0.045 world units)
    const span = Math.max(40, meta.baseY + 12 - meta.topY);
    const botPt = meta.trunkCurve.getPointAt(0);
    const topPt = meta.trunkCurve.getPointAt(1);
    const trunkWorldHeight = Math.max(0.5, topPt.y - botPt.y);

    const isBranch =
      opts.state === 'slither_branch' ||
      opts.state === 'hide' ||
      (opts.state === 'coil_aim' && (opts.aimOrigin ?? 'branch') === 'branch');

    if (isBranch && meta.branchCurves[opts.branchIdx]) {
      const curve = meta.branchCurves[opts.branchIdx];
      const uHead = THREE.MathUtils.clamp(opts.branchU, 0.02, 0.94);
      const bDir = opts.branchDir >= 0 ? 1 : -1;
      const targetCoil = opts.state === 'coil_aim' ? 1.0 : opts.state === 'hide' ? 0.35 : 0.0;
      opts.entry.smoothCoil = THREE.MathUtils.lerp(
        opts.entry.smoothCoil ?? targetCoil,
        targetCoil,
        Math.min(1, opts.dt * 6.0)
      );
      const bodySpanU = THREE.MathUtils.lerp(0.42, 0.28, opts.entry.smoothCoil);

      // Continuous spatial spiral frequency along the branch:
      // Advances ONLY as the snake moves along uBr (zero time-based rotation when stationary so it never spins in place!)
      const branchSpiralOmega = Math.PI * 2.0 * 2.4;
      const spiralPhaseOffset = opts.treeIdx * 1.7 + opts.branchIdx * 0.9;

      // Build a single continuous trunk-into-branch centerline for u < 0 and u > 1 so nodes never pile up at branch ends!
      const brStart = curve.getPointAt(0);
      const brTan0 = curve.getTangentAt(0).normalize();
      const brEnd = curve.getPointAt(1);
      const brTan1 = curve.getTangentAt(1).normalize();
      const climbSign = (opts.climbDir ?? 1) >= 0 ? 1 : -1;
      const sockTrSurface = brStart.clone().addScaledVector(brTan0, -0.35);
      sockTrSurface.y += climbSign * 0.65;

      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const uBr = uHead - bDir * s * bodySpanU;
        const clampedU = THREE.MathUtils.clamp(uBr, 0, 1);

        let pt: THREE.Vector3;
        let tan: THREE.Vector3;
        let rBr: number;

        if (uBr >= 0 && uBr <= 1) {
          pt = curve.getPointAt(clampedU);
          tan = curve.getTangentAt(clampedU).normalize();
          rBr = meta.branchRadiusAt(opts.branchIdx, clampedU);
        } else if (uBr > 1) {
          // Smooth continuation past u=1 when retreating from branch tip so tail nodes never pile up or spin at the tip
          pt = brEnd.clone().addScaledVector(brTan1, (uBr - 1) * 0.85);
          tan = brTan1.clone();
          rBr = meta.branchRadiusAt(opts.branchIdx, 1);
        } else {
          // Smooth C1 continuation from trunk bark onto branch u=0
          const tBack = THREE.MathUtils.clamp(-uBr / 0.45, 0, 1);
          pt = brStart.clone().lerp(sockTrSurface, tBack);
          const trTan = new THREE.Vector3(0, -climbSign, 0);
          tan = brTan0.clone().lerp(trTan, tBack).normalize();
          rBr = meta.branchRadiusAt(opts.branchIdx, 0);
        }

        const upN = new THREE.Vector3(0, 1, 0.42).normalize();
        upN.addScaledVector(tan, -upN.dot(tan));
        if (upN.lengthSq() < 1e-6) upN.set(0, 0, 1);
        else upN.normalize();
        const sideN = new THREE.Vector3().crossVectors(tan, upN).normalize();

        // True continuous spatial spiral around the 3D branch cylinder (anchored to uBr so stationary = stationary)
        const theta = uBr * branchSpiralOmega + spiralPhaseOffset;
        const radN = upN
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(sideN, Math.sin(theta))
          .normalize();

        const wPt = pt.clone().addScaledVector(radN, rBr + snakeRadWorld);
        worldPts.push(wPt);
        normals.push(radN);
      }
    } else {
      // True 3D spiral climbing around the trunk cylinder:
      // Every body node i is evaluated at its own unclamped helical parameter `uRaw = uHead + trailSign * s * trunkSpanU`
      // so the head ALWAYS points and moves forward along the spiral whether climbing up (trailSign = -1) or down (trailSign = +1)!
      const uHead = THREE.MathUtils.clamp((meta.baseY + 12 - opts.y) / span, 0.04, 0.92);
      const climbingDown =
        opts.state === 'appear_treetop' ||
        (opts.climbDir !== undefined ? opts.climbDir > 0 : opts.vy > 0);
      const trailSign = climbingDown ? 1 : -1;
      const targetCoil = opts.state === 'coil_aim' ? 1.0 : 0.0;
      opts.entry.smoothCoil = THREE.MathUtils.lerp(
        opts.entry.smoothCoil ?? targetCoil,
        targetCoil,
        Math.min(1, opts.dt * 6.0)
      );
      const trunkSpanU = THREE.MathUtils.lerp(0.24, 0.16, opts.entry.smoothCoil);
      const trunkSpiralOmega = Math.PI * 2.0 * 2.8; // 2.8 full spiral revolutions from base to crown
      const spiralPhaseOffset = opts.treeIdx * 1.7;

      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const uRaw = uHead + trailSign * s * trunkSpanU;
        const uClamped = THREE.MathUtils.clamp(uRaw, 0.01, 0.98);
        const ptTr = meta.trunkCurve.getPointAt(uClamped).clone();
        const tanTr = meta.trunkCurve.getTangentAt(uClamped).normalize();
        if (uRaw < 0.01) {
          ptTr.addScaledVector(tanTr, (uRaw - 0.01) * trunkWorldHeight);
          ptTr.y = Math.max(botPt.y + 0.06, ptTr.y);
        } else if (uRaw > 0.98) {
          ptTr.addScaledVector(tanTr, (uRaw - 0.98) * trunkWorldHeight);
        }
        // Use uRaw (including trailSign!) so when climbing up (uHead increasing, uRaw = uHead - s*span),
        // the head leads the body along the exact same spiral direction it is moving!
        const theta = uRaw * trunkSpiralOmega + spiralPhaseOffset;
        const radN = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta));
        radN.addScaledVector(tanTr, -radN.dot(tanTr)).normalize();

        const rBark = meta.trunkRadiusAt(uClamped);
        const wPt = ptTr.clone().addScaledVector(radN, rBark + snakeRadWorld);
        worldPts.push(wPt);
        normals.push(radN);
      }
    }

    // Smooth per-node temporal damping across state/branch transitions so the snake never teleports
    if (!opts.entry.prevWorldPts || opts.entry.prevWorldPts.length !== N || opts.entry.prevTreeIdx !== opts.treeIdx) {
      opts.entry.prevWorldPts = worldPts.map((p: THREE.Vector3) => p.clone());
      opts.entry.prevTreeIdx = opts.treeIdx;
    } else {
      const blend = Math.min(1, opts.dt * 14);
      for (let i = 0; i < N; i++) {
        opts.entry.prevWorldPts[i].lerp(worldPts[i], blend);
        worldPts[i].copy(opts.entry.prevWorldPts[i]);
      }
    }

    // Hard Outer-Surface Impenetrability Pass: guarantee every spine node is strictly outside the 3D trunk bark
    for (let i = 0; i < N; i++) {
      const wPt = worldPts[i];
      const uTrCheck = THREE.MathUtils.clamp((wPt.y - botPt.y) / trunkWorldHeight, 0, 1);
      const trCenter = meta.trunkCurve.getPointAt(uTrCheck);
      const minTrDist = meta.trunkRadiusAt(uTrCheck) + snakeRadWorld;
      const diffTr = wPt.clone().sub(trCenter);
      diffTr.y = 0; // radial in X-Z around trunk
      const dTr = diffTr.length();
      if (dTr < minTrDist) {
        if (dTr < 1e-4) diffTr.set(0, 0, 1);
        else diffTr.divideScalar(dTr);
        wPt.x = trCenter.x + diffTr.x * minTrDist;
        wPt.z = trCenter.z + diffTr.z * minTrDist;
        normals[i].copy(diffTr);
        opts.entry.prevWorldPts[i].copy(wPt);
      }
    }

    const headWorldPos = worldPts[0].clone();
    const invScale = 1 / Math.max(0.05, opts.modelScale);
    const localPoints = worldPts.map((p) => p.clone().sub(headWorldPos).multiplyScalar(invScale));

    return { headWorldPos, localPoints, normals };
  }

  private computeArborealSurfacePose(opts: {
    kind: 'spider' | 'snake' | 'weasel';
    state: string;
    treeIdx: number;
    branchIdx: number;
    branchU: number;
    branchDir: number;
    dir: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    climbDir?: number;
    surfaceOffset: number;
    surfaceAngle?: number;
    aimOrigin?: 'trunk' | 'branch' | 'ground';
    threadAnchor?: THREE.Vector3;
  }): { worldPos: THREE.Vector3; forward: THREE.Vector3; normal: THREE.Vector3 } {
    const meta = this.treeGeomMeta[opts.treeIdx] ?? this.treeGeomMeta[0];
    const isBranchState =
      opts.state === 'crawl_branch' ||
      opts.state === 'shoot_web' ||
      opts.state === 'slither_branch' ||
      opts.state === 'dash_branch' ||
      opts.state === 'hide' ||
      (opts.state === 'coil_aim' && (opts.aimOrigin ?? 'branch') === 'branch');

    if (isBranchState && meta && meta.branchCurves[opts.branchIdx]) {
      const curve = meta.branchCurves[opts.branchIdx];
      const u = THREE.MathUtils.clamp(opts.branchU, 0, 1);
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const forward = tan.clone().multiplyScalar(opts.branchDir >= 0 ? 1 : -1).normalize();
      const normal = new THREE.Vector3(0, 1, 0.28).normalize();
      normal.addScaledVector(forward, -normal.dot(forward));
      if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
      else normal.normalize();
      if (opts.surfaceAngle !== undefined && Math.abs(opts.surfaceAngle) > 1e-3) {
        normal.applyAxisAngle(forward, opts.surfaceAngle).normalize();
      }
      const r = meta.branchRadiusAt(opts.branchIdx, u);
      const worldPos = pt.clone().addScaledVector(normal, r + opts.surfaceOffset);
      return { worldPos, forward, normal };
    }

    const isTrunkState =
      opts.state === 'climb_trunk' ||
      opts.state === 'appear_treetop' ||
      (opts.state === 'coil_aim' && opts.aimOrigin === 'trunk');
    if (isTrunkState && meta) {
      const span = Math.max(40, meta.baseY + 12 - meta.topY);
      const u = THREE.MathUtils.clamp((meta.baseY + 12 - opts.y) / span, 0.04, 0.96);
      const pt = meta.trunkCurve.getPointAt(u);
      const tan = meta.trunkCurve.getTangentAt(u).normalize(); // points up (+Y)
      // Climbing down (+vy or climbDir > 0 or appear_treetop) => head points down (-tan)
      const climbingDown = opts.state === 'appear_treetop' || (opts.climbDir !== undefined ? opts.climbDir > 0 : opts.vy > 0);
      const forward = climbingDown ? tan.clone().negate() : tan.clone();
      // Orbit around the front-outer hemisphere of the 3D trunk cylinder so climbing animals stay visible on the bark
      const theta = opts.surfaceAngle ?? (opts.dir >= 0 ? 0.52 : -0.52);
      const normal = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta)).normalize();
      normal.addScaledVector(forward, -normal.dot(forward));
      if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
      else normal.normalize();
      const r = meta.trunkRadiusAt(u);
      const worldPos = pt.clone().addScaledVector(normal, r + opts.surfaceOffset);
      return { worldPos, forward, normal };
    }

    const isGroundState =
      opts.state === 'ground_scuttle' ||
      opts.state === 'switch_tree' ||
      (opts.state === 'coil_aim' && opts.aimOrigin === 'ground');
    if (isGroundState) {
      const worldPos = toWorld(opts.x, 608, 0.75);
      worldPos.y += opts.surfaceOffset;
      const forward = new THREE.Vector3(opts.dir >= 0 ? 1 : -1, 0, 0);
      const normal = new THREE.Vector3(0, 1, 0);
      return { worldPos, forward, normal };
    }

    // Mid-air / swinging / rappelling / strike lunge (in front of tree trunks & branches)
    const wz = opts.state === 'strike' ? 0.85 : 0.65;
    const worldPos = toWorld(opts.x, opts.y, wz);
    const spd = Math.hypot(opts.vx, opts.vy);
    const forward =
      spd > 8
        ? new THREE.Vector3(opts.vx, -opts.vy, 0).normalize()
        : new THREE.Vector3(opts.dir >= 0 ? 1 : -1, 0, 0);
    let normal = new THREE.Vector3(0, 1, 0.2).normalize();
    if (opts.threadAnchor && (opts.state === 'web_swing' || opts.state === 'appear_silk' || opts.state === 'rappel_silk')) {
      normal = opts.threadAnchor.clone().sub(worldPos);
      if (normal.lengthSq() < 1e-6) normal.set(0, 1, 0);
      else normal.normalize();
    }
    normal.addScaledVector(forward, -normal.dot(forward));
    if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
    else normal.normalize();
    return { worldPos, forward, normal };
  }

  private syncPredators(dt: number) {
    const aerialPredSpecies: Record<string, string> = {
      hawk: 'hawk',
      bat: 'bat',
      crow: 'crow',
      wyvern: 'wyvern',
      bombardier: 'hawk',
      drone: 'drone',
    };

    const active = new Set<Predator>(this.scene.predators);
    for (const [pr, entry] of this.scarabMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        this.entitiesGroup.remove(entry.model.group);
        this.scarabMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.predMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        if (!entry.isSongbird && entry.model instanceof AerialPredator3D) {
          const list = this.aerialPredPool.get(pr.kind) ?? [];
          list.push(entry.model);
          this.aerialPredPool.set(pr.kind, list);
        } else {
          this.entitiesGroup.remove(entry.model.group);
        }
        this.predMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.catMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        this.catPool.push(entry.model);
        this.catMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.snakeMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        this.snakePool.push(entry.model);
        this.snakeMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.spiderMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        this.spiderPool.push(entry.model);
        this.spiderMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.bearMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        this.bearPool.push(entry.model);
        this.bearMap.delete(pr);
      }
    }
    for (const [pr, entry] of this.weaselMap.entries()) {
      if (!active.has(pr) || pr.gone) {
        entry.model.group.visible = false;
        this.weaselPool.push(entry.model);
        this.weaselMap.delete(pr);
      }
    }

    let predLayer = 0;
    for (const pr of this.scene.predators) {
      const predWz = 18.4 + ((predLayer++) % 6) * 0.90;
      const predZScale = (CAM_Z - predWz) / CAM_Z;
      if (pr.kind === 'cat') {
        let entry = this.catMap.get(pr);
        if (!entry) {
          const catPalettes = ['chimera', 'calico', 'tabby', 'alley'];
          const palette = (pr as any).catPalette ?? catPalettes[Math.floor(Math.random() * catPalettes.length)];
          (pr as any).catPalette = palette;
          const pooled = this.catPool.pop();
          const model = pooled ?? new ProwlingCat3D({ props: false, palette, scale: 1.15 });
          model.group.visible = true;
          if (!pooled) this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y, smoothVx: 0, smoothVy: 0, z: 1.35 };
          this.catMap.set(pr, entry);
        }

        pr.body.setVisible(false);
        pr.body.setAlpha(0.001);
        if (pr.wing) {
          pr.wing.setVisible(false);
          pr.wing.setAlpha(0.001);
        }

        const rawVx = (pr.spr.x - entry.prevX) / dt;
        const rawVy = (pr.spr.y - entry.prevY) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;
        const vBlend = Math.min(1, dt * 14);
        entry.smoothVx += (rawVx - entry.smoothVx) * vBlend;
        entry.smoothVy += (rawVy - entry.smoothVy) * vBlend;

        const anyPr = pr as any;
        const onTree = anyPr.catState === 'climb_trunk' || anyPr.catState === 'branch';
        const isClinging = anyPr.catState === 'cursor_cling';
        const targetZ = isClinging ? 1.85 : onTree ? 0.28 : 1.35;
        entry.z += (targetZ - entry.z) * Math.min(1, dt * 10);

        const yOffset = isClinging ? 12 : onTree ? 8 : 26;
        entry.model.group.position.copy(toWorld(pr.spr.x, pr.spr.y + yOffset, entry.z));
        entry.model.group.scale.setScalar(1.42 * predZScale);
        entry.model.syncFromGame(
          {
            dir: pr.dir,
            vx: entry.smoothVx,
            vy: entry.smoothVy,
            isLeaping: !!anyPr.catLeaping,
            isCrouching: !!(anyPr.catCrouchT > 0),
            isGrabbing: !!anyPr.catGrabbedBird,
            isShaking: (anyPr.catShakeT ?? 0) > 0,
            isClimbing: anyPr.catState === 'climb_trunk' || anyPr.catState === 'branch',
            isGrooming: anyPr.catState === 'groom',
            isClinging,
            slopePitch: anyPr.catSlopePitch ?? 0,
          },
          dt
        );
        continue;
      }

      if (pr.kind === 'snake') {
        let entry = this.snakeMap.get(pr);
        if (!entry) {
          const pooled = this.snakePool.pop();
          const model = pooled ?? new TreeViper3D({ props: false, palette: 'tree_viper', scale: 0.92 });
          model.group.visible = true;
          if (!pooled) this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y };
          this.snakeMap.set(pr, entry);
          const initPose = this.computeArborealSurfacePose({
            kind: 'snake',
            state: (pr as any).snakeState ?? 'appear_treetop',
            treeIdx: (pr as any).snakeTreeIndex ?? 0,
            branchIdx: (pr as any).snakeBranchIndex ?? 0,
            branchU: (pr as any).snakeBranchU ?? 0,
            branchDir: (pr as any).snakeBranchDir ?? 1,
            dir: pr.dir,
            x: pr.spr.x,
            y: pr.spr.y,
            vx: 0,
            vy: 0,
            climbDir: (pr as any).snakeClimbDir,
            surfaceOffset: 0.06,
            aimOrigin: (pr as any).snakeAimOrigin,
          });
          model.group.position.copy(initPose.worldPos);
        }

        pr.body.setVisible(false);
        pr.body.setAlpha(0.001);
        if (pr.wing) {
          pr.wing.setVisible(false);
          pr.wing.setAlpha(0.001);
        }

        const vx = (pr.spr.x - entry.prevX) / dt;
        const vy = (pr.spr.y - entry.prevY) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;

        const anyPr = pr as any;
        const sState = anyPr.snakeState ?? 'climb_trunk';
        const treeIdx = anyPr.snakeTreeIndex ?? 0;
        const branchIdx = anyPr.snakeBranchIndex ?? 0;
        const branchU = anyPr.snakeBranchU ?? 0;
        const branchDir = anyPr.snakeBranchDir ?? 1;
        const aimOrigin = anyPr.snakeAimOrigin ?? 'branch';

        const isTreeWrapped =
          sState === 'appear_treetop' ||
          sState === 'climb_trunk' ||
          sState === 'slither_branch' ||
          sState === 'hide' ||
          (sState === 'coil_aim' && (aimOrigin === 'trunk' || aimOrigin === 'branch'));

        let customSpinePoints: THREE.Vector3[] | undefined;
        let customSpineNormals: THREE.Vector3[] | undefined;

        if (isTreeWrapped) {
          const wrap = this.computeSnakeTreeEncirclingSpine({
            entry,
            dt,
            state: sState,
            treeIdx,
            branchIdx,
            branchU,
            branchDir,
            y: pr.spr.y,
            vy,
            climbDir: anyPr.snakeClimbDir,
            aimOrigin,
            modelScale: entry.model.group.scale.x || 0.48,
          });
          if (wrap) {
            entry.model.group.position.copy(wrap.headWorldPos);
            customSpinePoints = wrap.localPoints;
            customSpineNormals = wrap.normals;
          }
        } else {
          (entry as any).prevWorldPts = undefined;
        }

        const snakePose = this.computeArborealSurfacePose({
          kind: 'snake',
          state: sState,
          treeIdx,
          branchIdx,
          branchU,
          branchDir,
          dir: pr.dir,
          x: pr.spr.x,
          y: pr.spr.y,
          vx,
          vy,
          climbDir: anyPr.snakeClimbDir,
          surfaceOffset: 0.015,
          aimOrigin,
        });
        if (!customSpinePoints) {
          entry.model.group.position.lerp(snakePose.worldPos, Math.min(1, dt * 16));
        }
        anyPr.occluded3D = sState === 'hide' || this.isOccludedByEnv(entry.model.group.position);

        entry.model.syncFromGame(
          {
            dir: pr.dir,
            vx,
            vy,
            snakeState: sState,
            rattle: anyPr.snakeRattleT > 0,
            climbPitch: anyPr.snakeClimbPitch,
            forward: snakePose.forward,
            normal: snakePose.normal,
            customSpinePoints,
            customSpineNormals,
          },
          dt
        );
        continue;
      }

      if (pr.kind === 'spider') {
        let entry = this.spiderMap.get(pr);
        if (!entry) {
          const pooled = this.spiderPool.pop();
          const model = pooled ?? new Spider3D({ palette: 'weaver', scale: 0.82 });
          model.group.visible = true;
          if (!pooled) this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y };
          this.spiderMap.set(pr, entry);
        }

        pr.body.setVisible(false);
        pr.body.setAlpha(0.001);
        if (pr.wing) {
          pr.wing.setVisible(false);
          pr.wing.setAlpha(0.001);
        }

        const vx = (pr.spr.x - entry.prevX) / dt;
        const vy = (pr.spr.y - entry.prevY) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;

        const anyPr = pr as any;
        let threadAnchorWorld: THREE.Vector3 | undefined;
        if (anyPr.spiderThreadAnchor) {
          threadAnchorWorld = toWorld(
            anyPr.spiderThreadAnchor.x,
            anyPr.spiderThreadAnchor.y,
            anyPr.spiderThreadAnchor.z ?? -1.35
          );
        }
        const spiderPose = this.computeArborealSurfacePose({
          kind: 'spider',
          state: anyPr.spiderState ?? 'appear_silk',
          treeIdx: anyPr.spiderTreeIndex ?? 0,
          branchIdx: anyPr.spiderBranchIndex ?? 0,
          branchU: anyPr.spiderBranchU ?? 0,
          branchDir: anyPr.spiderBranchDir ?? 1,
          dir: pr.dir,
          x: pr.spr.x,
          y: pr.spr.y,
          vx,
          vy,
          surfaceOffset: 0.05,
          surfaceAngle: anyPr.spiderSurfaceAngle,
          threadAnchor: threadAnchorWorld,
        });

        const walkSpeed = Math.min(2.5, Math.hypot(vx, vy) / 60);

        entry.model.syncFromGame(
          {
            worldPos: spiderPose.worldPos,
            dir: pr.dir,
            climbPitch: anyPr.spiderClimbPitch ?? 0,
            walkSpeed,
            isSwinging: anyPr.spiderState === 'web_swing' || anyPr.spiderState === 'appear_silk' || anyPr.spiderState === 'rappel_silk',
            threadAnchor: threadAnchorWorld,
            rearUp: anyPr.spiderRearUp ?? 0,
            isShootingWeb: anyPr.spiderState === 'shoot_web',
            forward: spiderPose.forward,
            normal: spiderPose.normal,
          },
          dt
        );
        anyPr.occluded3D = this.isOccludedByEnv(spiderPose.worldPos);
        continue;
      }

      if (pr.kind === 'weasel' || pr.kind === 'raccoon') {
        let entry = this.weaselMap.get(pr);
        if (!entry) {
          const pooled = this.weaselPool.pop();
          const model = pooled ?? new Weasel3D({ palette: pr.kind === 'raccoon' ? 'marten' : 'stoat', scale: pr.kind === 'raccoon' ? 1.4 : 1.25 });
          model.group.visible = true;
          if (!pooled) this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y };
          this.weaselMap.set(pr, entry);
        }

        pr.body.setVisible(false);
        pr.body.setAlpha(0.001);
        if (pr.wing) {
          pr.wing.setVisible(false);
          pr.wing.setAlpha(0.001);
        }

        const vx = (pr.spr.x - entry.prevX) / dt;
        const vy = (pr.spr.y - entry.prevY) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;

        const anyPr = pr as any;
        const wState = anyPr.weaselState ?? 'patrol';
        if (wState === 'climb_trunk' || wState === 'dash_branch') {
          const wPose = this.computeArborealSurfacePose({
            kind: 'weasel',
            state: wState,
            treeIdx: anyPr.weaselTreeIndex ?? 0,
            branchIdx: anyPr.weaselBranchIndex ?? 0,
            branchU: anyPr.weaselBranchU ?? 0,
            branchDir: anyPr.weaselBranchDir ?? 1,
            dir: pr.dir,
            x: pr.spr.x,
            y: pr.spr.y,
            vx,
            vy,
            climbDir: anyPr.weaselClimbDir ?? -1,
            surfaceOffset: 0.08,
            surfaceAngle: anyPr.weaselSurfaceAngle ?? 0.6,
          });
          entry.model.group.position.lerp(wPose.worldPos, Math.min(1, dt * 16));
          entry.model.syncFromGame(
            {
              dir: pr.dir,
              vx,
              vy,
              weaselState: wState,
              forward: wPose.forward,
              normal: wPose.normal,
            },
            dt
          );
        } else {
          entry.model.group.position.lerp(toWorld(pr.spr.x, pr.spr.y + 18, -0.25), Math.min(1, dt * 18));
          entry.model.syncFromGame(
            {
              dir: pr.dir,
              vx,
              vy,
              weaselState: wState,
            },
            dt
          );
        }
        anyPr.occluded3D = wState === 'burrow' || this.isOccludedByEnv(entry.model.group.position);
        continue;
      }

      if (pr.kind === 'glutton') {
        let entry = this.bearMap.get(pr);
        if (!entry) {
          const model = new Bear3D({ palette: 'black_bear', scale: 3.55 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y };
          this.bearMap.set(pr, entry);
        }

        pr.body.setVisible(false);
        pr.body.setAlpha(0.001);
        if (pr.wing) {
          pr.wing.setVisible(false);
          pr.wing.setAlpha(0.001);
        }

        const vx = (pr.spr.x - entry.prevX) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;

        const anyPr = pr as any;
        entry.model.group.position.copy(toWorld(pr.spr.x, pr.spr.y + 32, 1.45));
        anyPr.occluded3D = this.isOccludedByEnv(entry.model.group.position);
        entry.model.syncFromGame(
          {
            dir: pr.dir,
            vx,
            standing: !!anyPr.bearStanding,
            swiping: (anyPr.bearSwipeT ?? 0) > 0,
            chomping: (anyPr.bearChompT ?? 0) > 0,
            fullnessRatio: pr.foodsEaten / Math.max(1, pr.maxFoods),
          },
          dt
        );
        continue;
      }

      if (pr.kind === 'vulture') {
        let entry = this.scarabMap.get(pr);
        if (!entry) {
          const model = new Scarab3D({ scale: 0.92 });
          this.entitiesGroup.add(model.group);
          entry = { model, prevX: pr.spr.x, prevY: pr.spr.y };
          this.scarabMap.set(pr, entry);
        }
        pr.body.setAlpha(0.001);
        pr.wing.setAlpha(0.001);

        const vx = pr.vultureVx ?? (pr.spr.x - entry.prevX) / dt;
        const vy = pr.vultureVy ?? (pr.spr.y - entry.prevY) / dt;
        entry.prevX = pr.spr.x;
        entry.prevY = pr.spr.y;

        const isDormant = pr.vultureState === 'dormant';
        entry.model.group.position.copy(toWorld(pr.spr.x, pr.spr.y + 10, predWz));
        entry.model.group.scale.setScalar(predZScale);
        entry.model.syncFromGame(
          {
            dir: pr.dir,
            vx,
            vy,
            dormant: isDormant,
            landed: !!pr.vultureLanded,
            lunging: !isDormant && !!pr.vultureLunging,
          },
          dt
        );
        continue;
      }

      const spKey = aerialPredSpecies[pr.kind];
      if (!spKey) continue;

      let entry = this.predMap.get(pr);
      if (!entry) {
        const useSongbird = false;
        const poolList = this.aerialPredPool.get(pr.kind);
        const pooled = poolList?.pop();
        const model = pooled ?? new AerialPredator3D(pr.kind as AerialPredatorKind);
        model.group.visible = true;
        if (!pooled) this.entitiesGroup.add(model.group);
        entry = {
          model,
          isSongbird: useSongbird,
          prevX: pr.spr.x,
          prevY: pr.spr.y,
        };
        this.predMap.set(pr, entry);
      }

      pr.flip?.setVisible(false);
      pr.body.setVisible(false);
      pr.body.setAlpha(0.001);
      if (pr.wing) {
        pr.wing.setVisible(false);
        pr.wing.setAlpha(0.001);
      }

      const vx = (pr.spr.x - entry.prevX) / dt;
      const vy = (pr.spr.y - entry.prevY) / dt;
      entry.prevX = pr.spr.x;
      entry.prevY = pr.spr.y;

      const isDiving =
        (pr.kind === 'hawk' && (pr as any).hawkState === 'swoop') ||
        (pr.kind === 'bat' && !!(pr as any).batSwoop) ||
        vy > 150;

      if (entry.isSongbird) {
        const sc = 0.72;
        entry.model.group.position.copy(toWorld(pr.spr.x, pr.spr.y + 24, predWz));
        entry.model.group.scale.setScalar(sc * predZScale);
        (entry.model as Songbird3D).syncFromGame(
          {
            dir: pr.dir,
            isFlying: true,
            vx,
            vy,
            flapSpeed: isDiving ? 1.35 : 1.05,
            mouthOpen: isDiving,
            stage: 2,
          },
          dt
        );
      } else {
        const scaleByKind: Record<string, number> = {
          hawk: 1.65,
          bat: pr.maxHp > 30 ? 1.75 : 1.32,
          crow: 1.25,
          bombardier: 1.45,
          wyvern: (pr as any).isTinyHornet ? 0.65 : 2.15,
          drone: 1.42,
        };
        const sc = scaleByKind[pr.kind] ?? 1.4;
        entry.model.group.position.copy(toWorld(pr.spr.x, pr.spr.y + 12, predWz));
        entry.model.group.scale.setScalar(sc * predZScale);
        (entry.model as AerialPredator3D).syncFromGame(
          {
            dir: pr.dir,
            vx,
            vy,
            isDiving,
            dying: pr.dying,
          },
          dt
        );
      }
    }

    // World 5 Titanoraptor / ShadowRoc Boss (stays 3D even during dying animation!)
    if (this.scene.shadowRocBoss && this.scene.shadowRocBoss.spr?.scene) {
      const boss = this.scene.shadowRocBoss;
      if (!this.bossModel) {
        this.bossModel = new Titanoraptor3D();
        this.entitiesGroup.add(this.bossModel.group);
      }
      boss.body.setAlpha(0.001);
      boss.wingL.setAlpha(0.001);
      boss.wingR.setAlpha(0.001);
      boss.coreGlow.setAlpha(0.001);
      const bossWz = 24.0;
      this.bossModel.group.position.copy(toWorld(boss.spr.x, boss.spr.y + 42, bossWz));
      this.bossModel.group.scale.setScalar(1.65 * ((CAM_Z - bossWz) / CAM_Z));
      this.bossModel.group.rotation.z = boss.dying ? -boss.spr.rotation : 0;
      this.bossModel.syncFromGame(
        {
          dir: boss.dir ?? (boss.spr.x < W / 2 ? 1 : -1),
          phase: boss.phase,
          swoopState: boss.swoopState,
        },
        dt
      );
    } else if (this.bossModel) {
      this.entitiesGroup.remove(this.bossModel.group);
      this.bossModel = undefined;
    }
  }

  private syncFoods(dt: number) {
    const active = new Set<any>(this.scene.foods);
    for (const [f, mesh] of this.foodMap.entries()) {
      if (!active.has(f) || f.eaten) {
        this.entitiesGroup.remove(mesh);
        this.foodMap.delete(f);
      }
    }

    for (const f of this.scene.foods) {
      if (f.eaten) continue;
      let mesh = this.foodMap.get(f);
      if (!mesh) {
        const foodType = f.isCinderAcorn
          ? 'cinder_acorn'
          : (f as any).texKey
          ? (f as any).texKey
          : f.units >= 3
          ? ((f as any).isDandelionGrub ? 'grub_dandelion' : 'grub_leaf')
          : f.units === 2
          ? 'seed'
          : 'crumb_0';
        const created = buildFood3D(foodType);
        if (created) {
          const baseScale = foodType.startsWith('crumb') ? 0.90 : foodType === 'seed' ? 1.05 : 0.95;
          created.scale.setScalar(baseScale);
          this.entitiesGroup.add(created);
          this.foodMap.set(f, created);
          mesh = created;
        }
      }
      if (mesh) {
        f.img.setAlpha(0.001);
        mesh.position.copy(toWorld(f.img.x, f.img.y, 0.6));
        if (!f.landed) {
          if (f.units === 1 || (f.texKey && f.texKey.startsWith('crumb'))) {
            // Tumbling breadcrumb in gravity descent
            mesh.rotation.x += dt * 3.5;
            mesh.rotation.y += dt * 2.5;
            mesh.rotation.z = -f.img.rotation;
          } else if (f.units === 2 || f.texKey === 'seed') {
            // Horizontal helicopter rotor autorotation (Maple samara spin)
            mesh.rotation.y += dt * 26.0;
            mesh.rotation.z = -f.img.rotation;
          } else {
            // Parachuting grubs (Leaf glider & dandelion parasol)
            mesh.rotation.z = -f.img.rotation;
            mesh.rotation.y = Math.sin(this.scene.time.now * 0.003) * 0.25;
          }
        } else {
          mesh.rotation.set(0.2, mesh.rotation.y, 0.3);
        }
      }
    }
  }

  private syncCoins(dt: number) {
    const active = new Set<any>(this.scene.coinList);
    for (const [c, mesh] of this.coinMap.entries()) {
      if (!active.has(c) || c.collected) {
        this.entitiesGroup.remove(mesh);
        this.coinMap.delete(c);
      }
    }

    for (const c of this.scene.coinList) {
      if (c.collected) continue;
      let mesh = this.coinMap.get(c);
      if (!mesh) {
        if ((c as any).isGoldenBeetle) {
          mesh = new Scarab3D().group;
          mesh.scale.setScalar(0.36);
        } else if (c.isBeetle) {
          mesh = buildOrchidMoth3D();
          mesh.scale.setScalar(1.0);
        } else if (c.isNectar || (c.isPearl && c.value >= 200)) {
          mesh = buildSunAmber3D();
          mesh.scale.setScalar(0.95);
        } else if (c.isPearl) {
          mesh = buildPearl3D();
          mesh.scale.setScalar(0.9);
        } else if (c.isGem) {
          mesh = buildGem3D(0x38bdf8);
          mesh.scale.setScalar(0.85);
        } else if (c.value >= 25) {
          mesh = buildFeather3D(0xffd700, 0xd97706, 0xfffbeb);
          mesh.scale.setScalar(0.72);
        } else {
          mesh = buildFeather3D(0xe2e8f0, 0x64748b, 0xffffff);
          mesh.scale.setScalar(0.68);
        }
        this.entitiesGroup.add(mesh);
        this.coinMap.set(c, mesh);
      }
      c.img.setAlpha(0.001);
      mesh.position.copy(toWorld(c.img.x, c.img.y, 0.7));
      if (c.isBeetle) {
        const phase = c.phase ?? 0;
        mesh.position.y += Math.sin(phase * 3.5) * 0.06;
        mesh.rotation.set(0.25, Math.cos(phase * 0.65) >= 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(phase * 2.4) * 0.28);
      } else if (!c.landed) {
        mesh.rotation.y += dt * 3.2;
        mesh.rotation.z = -c.img.rotation;
      } else {
        mesh.rotation.set(0.3, 0.2, 0.25);
      }
    }
  }

  destroy() {
    this.displayImage?.destroy();
    this.birdMap.clear();
    this.petMap.clear();
    this.mantisMap.clear();
    this.chameleonMap.clear();
    this.hornedFrogMap.clear();
    this.treeMonitorMap.clear();
    this.predMap.clear();
    this.catMap.clear();
    this.snakeMap.clear();
    this.bearMap.clear();
    this.weaselMap.clear();
    this.hedgehogMap.clear();
    this.squirrelMap.clear();
    this.woodpeckerMap.clear();
    this.butterflyMap.clear();
    this.snailMap.clear();
    this.badgerMap.clear();
    this.porcupineMap.clear();
    this.pelicanMap.clear();
    this.moleMap.clear();
    this.houndMap.clear();
    this.owlMap.clear();
    this.cricketMap.clear();
    this.frogMap.clear();
    this.hummingbirdMap.clear();
    this.fireflyMap.clear();
    this.ferretMap.clear();
    this.petChameleonMap.clear();
    this.phoenixChickMap.clear();
    this.dragonflyMap.clear();
    this.henMap.clear();
    this.gliderMap.clear();
    this.geckoMap.clear();
    this.robinMap.clear();
    this.magpieMap.clear();
    this.nightingaleMap.clear();
    this.spotMap.clear();
    this.foodMap.clear();
    this.coinMap.clear();
  }
}

/**
 * Live 3D Mascot Bird widget for MenuScene so the Main Menu showcases the interactive 3D Songbird.
 */
export class MenuMascot3D {
  private threeScene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private bird: Songbird3D;
  private canvasTex?: Phaser.Textures.CanvasTexture;
  private displayImage?: Phaser.GameObjects.Image;
  private size = 300;

  constructor(scene: Phaser.Scene, x: number, y: number, scale = 1, isKing = true) {
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    this.camera.position.set(1.6, 2.3, 9.6);
    this.camera.lookAt(0.05, 1.5, 0);

    this.threeScene.add(new THREE.HemisphereLight(0xeaf6ff, 0x6e5d3c, 1.25));
    const sun = new THREE.DirectionalLight(0xfff1d2, 2.8);
    sun.position.set(-4, 8, 7);
    this.threeScene.add(sun);
    const fill = new THREE.DirectionalLight(0xc2dcff, 0.85);
    fill.position.set(6, 3, 5);
    this.threeScene.add(fill);
    const rim = new THREE.DirectionalLight(0xa8e4ff, 1.4);
    rim.position.set(3, 5, -6);
    this.threeScene.add(rim);

    this.bird = new Songbird3D({
      props: true,
      species: 'sparrow',
      stage: isKing ? 3 : 2,
      isRoyal: isKing,
    });
    this.bird.autoplay = true;
    this.threeScene.add(this.bird.group);

    const texKey = '__menu_mascot3d_rt';
    if (scene.textures.exists(texKey)) {
      this.canvasTex = scene.textures.get(texKey) as Phaser.Textures.CanvasTexture;
    } else {
      this.canvasTex = scene.textures.createCanvas(texKey, this.size, this.size) ?? undefined;
    }

    if (this.canvasTex) {
      this.displayImage = scene.add
        .image(x, y, texKey)
        .setScale(scale)
        .setInteractive({ useHandCursor: true });
      this.displayImage.on('pointerdown', () => {
        const actions = ['chirp', 'flap', 'hop', 'feed', 'grab'] as const;
        this.bird.trigger(actions[Math.floor(Math.random() * actions.length)]);
      });
    }
  }

  update(dt: number) {
    const renderer = getSharedRenderer();
    if (!renderer || !this.canvasTex || !this.displayImage?.scene) return;
    this.bird.update(dt);
    renderer.setSize(this.size, this.size, false);
    renderer.setPixelRatio(1);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, this.size, this.size);
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.threeScene, this.camera);
    renderer.setSize(W, H, false);

    const ctx = this.canvasTex.context;
    ctx.clearRect(0, 0, this.size, this.size);
    ctx.drawImage(renderer.domElement, 0, 0, this.size, this.size);
    this.canvasTex.refresh();
  }
}

