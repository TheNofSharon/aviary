import Phaser from 'phaser';
import * as THREE from 'three';
import { Songbird3D } from './bird3d';
import { getSharedRenderer } from './Stage3D';
import {
  playFoodDropSound,
  playBirdEatSound,
  playBirdChirpSound,
  playSpeciesBirdSound,
} from './audio';
import { loadSave, getWorldAndStage, THEMES, WORLDS } from './data';

const FONT = 'Trebuchet MS, Verdana, sans-serif';

export interface BirdSpeciesOption {
  key: string;
  name: string;
  minWorld: number;
  minStage?: number;
  commonFlock: boolean;
}

export const FEEDER_SPECIES: BirdSpeciesOption[] = [
  { key: 'sparrow', name: 'Songbird', minWorld: 1, commonFlock: true },
  { key: 'piranha_finch', name: 'Peregrine Falcon', minWorld: 2, commonFlock: false },
  { key: 'canary', name: 'Yellow Canary', minWorld: 2, commonFlock: true },
  { key: 'mama', name: 'Mama Songbird', minWorld: 3, commonFlock: true },
  { key: 'forest_falcon', name: 'Forest Falcon', minWorld: 3, commonFlock: false },
  { key: 'tree_creeper', name: 'Tree Creeper', minWorld: 3, commonFlock: true },
  { key: 'toucan', name: 'Rainbow Toucan', minWorld: 3, commonFlock: false },
  { key: 'owl', name: 'Great Horned Owl', minWorld: 4, commonFlock: false },
  { key: 'phoenix', name: 'Golden Phoenix', minWorld: 4, commonFlock: false },
];

export type SeedType = 'sunflower' | 'millet' | 'berry' | 'pumpkin';

export interface PhysicalSeed {
  id: number;
  type: SeedType;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  mesh: THREE.Mesh;
  radius: number;
  mass: number;
  isEaten: boolean;
  eatScale: number;
}

export interface PerchSlot3D {
  pos: THREE.Vector3;
  dir: number; // 1 = facing right (+X), -1 = facing left (-X)
  yaw?: number;
  pitchOffset: number;
  scale: number;
  occupied: boolean;
  name: string;
}

export interface FeederVisitor {
  model: Songbird3D;
  speciesKey: string;
  speciesName: string;
  stage: number;
  slot: PerchSlot3D;
  state:
    | 'flying_in'
    | 'perched'
    | 'pecking'
    | 'bowl_hopping'
    | 'chilling'
    | 'vigilant'
    | 'chirping'
    | 'flying_out';
  timer: number;
  feedDuration: number;
  elapsedFeed: number;
  totalPecksDone: number;
  dir: number;
  yaw?: number;
  // Flight trajectory
  flightProgress: number;
  flightDuration: number;
  flightStart: THREE.Vector3;
  flightControl: THREE.Vector3;
  flightTarget: THREE.Vector3;
  // Hopping & bowl navigation
  isInsideBowl: boolean;
  bowlTargetPos?: THREE.Vector3;
  hopProgress: number;
  hopDuration: number;
  hopStart: THREE.Vector3;
  hopTarget: THREE.Vector3;
  // Target physical seed being eaten
  targetSeed?: PhysicalSeed;
  peckPhase: number;
  peckCyclesRemaining: number;
  // Dynamic sync parameters
  eatApproach: number;
  mouthOpen: boolean;
  justAte: boolean;
  isFlying: boolean;
  isHopping: boolean;
  hopPhase: number;
  isSinging: boolean;
  vx: number;
  vy: number;
  hitZone?: Phaser.GameObjects.Zone;
}

export class MenuFeederCamera {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private threeScene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private canvasTex?: Phaser.Textures.CanvasTexture;
  private displayImage?: Phaser.GameObjects.Image;

  private camW: number;
  private camH: number;
  private rtW: number;
  private rtH: number;
  private camCenterX: number;
  private camCenterY: number;

  private slots: PerchSlot3D[] = [];
  private visitors: FeederVisitor[] = [];
  private spawnTimer = 1.8;

  // 3D Environment & Cozy Birdhouse Bowl
  private bowlMesh!: THREE.Group;
  private seedBedMesh!: THREE.Mesh;
  private bowlCenter = new THREE.Vector3(0, -0.78, 0.28);
  private bowlRimRadius = 1.85;
  private bowlFloorCenterY = -0.78;
  private bowlRimTopY = -0.44;

  // Physics-based seeds system
  private physicalSeeds: PhysicalSeed[] = [];
  private nextSeedId = 1;
  private seedGeos!: {
    sunflower: THREE.BufferGeometry;
    millet: THREE.BufferGeometry;
    berry: THREE.BufferGeometry;
    pumpkin: THREE.BufferGeometry;
  };
  private seedMats!: {
    sunflower: THREE.Material;
    millet: THREE.Material;
    berry: THREE.Material;
    pumpkin: THREE.Material;
  };

  // 2D Overlays & HUD
  private statusLabel!: Phaser.GameObjects.Text;
  private seedCountLabel!: Phaser.GameObjects.Text;
  private clockLabel!: Phaser.GameObjects.Text;
  private zoomLabel!: Phaser.GameObjects.Text;
  private recDot!: Phaser.GameObjects.Arc;
  private interactiveZone!: Phaser.GameObjects.Zone;
  private isDestroyed = false;

  // World progression & dynamic camera state
  private unlockedWorldId = 1;
  private unlockedStageNum = 1;
  private isZoomedIn = false;
  private camZoomLerp = 0;
  private camTime = 0;
  private hangingBell?: THREE.Group;
  private pollenMotes: { mesh: THREE.Mesh; basePos: THREE.Vector3; speed: number; phase: number }[] = [];
  private raycaster = new THREE.Raycaster();
  private lastClockStr = '';

  constructor(
    scene: Phaser.Scene,
    centerX = 355,
    centerY = 390,
    width = 580,
    height = 510
  ) {
    this.scene = scene;
    this.camCenterX = centerX;
    this.camCenterY = centerY;
    this.camW = width;
    this.camH = height;

    // Native 1x 3D render resolution (antialias: true on WebGLRenderer keeps edges crisp without 4x Retina copy cost)
    this.rtW = Math.round(width);
    this.rtH = Math.round(height);

    this.container = scene.add.container(0, 0);

    const save = loadSave();
    const maxLvl = Math.max(1, save.level ?? 1);
    const ws = getWorldAndStage(maxLvl);
    this.unlockedWorldId = ws.worldId;
    this.unlockedStageNum = ws.stageNum;
    const theme = THEMES[Math.min(THEMES.length - 1, Math.max(0, ws.worldId - 1))];

    // 1. Initialize Three.js Scene and Wide-Angle Smart Feeder Camera (mounted inside feeder looking out)
    this.threeScene = new THREE.Scene();
    this.threeScene.fog = new THREE.Fog(theme.sky2, 9, 24);
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.1, 80);
    this.camera.position.set(0, 0.86, 3.45);
    this.camera.lookAt(0, -0.22, -0.15);

    this.setupLighting();
    this.initSeedAssets();
    this.build3DFeederEnvironment(theme);
    this.setupPerchSlots();

    // Populate initial rich batch of physical seeds in the bowl
    this.populateInitialSeeds(85);

    // 2. Setup Phaser CanvasTexture for 3D rendering (high-res supersampled buffer)
    const texKey = '__menu_feeder_cam_rt';
    if (scene.textures.exists(texKey)) {
      scene.textures.remove(texKey);
    }
    this.canvasTex = scene.textures.createCanvas(texKey, this.rtW, this.rtH) ?? undefined;

    this.threeScene.background = this.buildBackdropTexture(this.rtW, this.rtH, theme);

    if (this.canvasTex) {
      this.displayImage = scene.add
        .image(centerX, centerY, texKey)
        .setDisplaySize(width, height);
      this.container.add(this.displayImage);
    }

    // 3. Build Viewfinder Framing and Interactive HUD
    this.buildCameraHUD();

    // Immediately spawn initial visitors already perched at the bowl feeding!
    this.spawnInitialVisitors();
  }

  /** Background garden sky and sunlit meadow gradient matched to unlocked world theme */
  private buildBackdropTexture(width: number, height: number, theme = THEMES[0]): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const ctx = cv.getContext('2d')!;

    const hexCss = (c: number) => '#' + c.toString(16).padStart(6, '0');

    // Crisp sunlit sky-to-meadow gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, hexCss(theme.sky1));
    sky.addColorStop(0.48, hexCss(theme.sky2));
    sky.addColorStop(0.80, hexCss(theme.hillFar));
    sky.addColorStop(1, hexCss(theme.ground));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Warm sunbeams from upper left
    const sun = ctx.createRadialGradient(width * 0.18, height * 0.10, 0, width * 0.18, height * 0.10, width * 0.7);
    sun.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
    sun.addColorStop(0.4, 'rgba(254, 240, 138, 0.25)');
    sun.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** Paints rich seed mix texture for inner lining of the bowl */
  private buildSeedMixTexture(): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    const ctx = cv.getContext('2d')!;

    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = Math.random() * 2.2 + 0.8;
      ctx.fillStyle = ['#f59e0b', '#d97706', '#fef08a', '#78350f', '#451a03', '#ea580c'][i % 6];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 300; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const ang = Math.random() * Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = i % 4 === 0 ? '#1c1917' : i % 3 === 0 ? '#ef4444' : '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** Initializes shared geometries and materials for physical seeds */
  private initSeedAssets() {
    // 1. Sunflower: black striped teardrop capsule
    const sfGeo = new THREE.SphereGeometry(0.062, 8, 6);
    sfGeo.scale(2.2, 0.82, 0.62);
    const sfMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.65,
    });

    // 2. Golden millet: round golden bead
    const mGeo = new THREE.SphereGeometry(0.046, 8, 6);
    const mMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.45,
    });

    // 3. Ruby red berries: glossy forest berries
    const bGeo = new THREE.SphereGeometry(0.070, 10, 8);
    const bMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      roughness: 0.14,
      clearcoat: 0.9,
    });

    // 4. Pumpkin seed: flat creamy ivory oval teardrop
    const pGeo = new THREE.SphereGeometry(0.062, 8, 6);
    pGeo.scale(2.0, 0.42, 1.25);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.55,
    });

    this.seedGeos = { sunflower: sfGeo, millet: mGeo, berry: bGeo, pumpkin: pGeo };
    this.seedMats = { sunflower: sfMat, millet: mMat, berry: bMat, pumpkin: pMat };
  }

  /** Studio and outdoor sunlight lighting setup */
  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x4a2e1b, 1.35);
    this.threeScene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5dd, 2.9);
    sun.position.set(-3.5, 6.2, 5.5);
    this.threeScene.add(sun);

    const fill = new THREE.DirectionalLight(0xbae6fd, 0.85);
    fill.position.set(4.2, 3.0, 4.0);
    this.threeScene.add(fill);

    const rim = new THREE.DirectionalLight(0xa5f3fc, 1.25);
    rim.position.set(0, 4.5, -4.5);
    this.threeScene.add(rim);
  }

  /** Calculates the parabolic concave floor surface height inside the big bowl */
  public getBowlSurfaceHeight(x: number, z: number): number {
    const dx = x - this.bowlCenter.x;
    const dz = z - this.bowlCenter.z;
    const r = Math.hypot(dx, dz);
    const normR = Math.min(1.0, r / (this.bowlRimRadius - 0.12));
    // Parabolic bowl equation: center is lowest (-0.66), rising up smoothly to rim (-0.36)
    return this.bowlFloorCenterY + 0.30 * (normR * normR);
  }

  /** Builds the 3D Backyard Sanctuary, Cozy Cedar Birdhouse Gazebo, and Glazed Seed Bowl */
  private build3DFeederEnvironment(theme = THEMES[0]) {
    // --- A. 3D Backyard Forest & Sunlit Meadow ---
    const bgGroup = new THREE.Group();
    const hillMat1 = new THREE.MeshStandardMaterial({ color: theme.hillFar, roughness: 0.95 });
    const hillMat2 = new THREE.MeshStandardMaterial({ color: theme.hillNear, roughness: 0.95 });
    const hill1 = new THREE.Mesh(new THREE.SphereGeometry(8.5, 24, 16), hillMat1);
    hill1.scale.set(2.2, 0.38, 0.7);
    hill1.position.set(-3.2, -3.5, -9.5);
    bgGroup.add(hill1);
    const hill2 = new THREE.Mesh(new THREE.SphereGeometry(9.0, 24, 16), hillMat2);
    hill2.scale.set(2.3, 0.42, 0.7);
    hill2.position.set(3.8, -3.8, -11.5);
    bgGroup.add(hill2);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const pineMat1 = new THREE.MeshStandardMaterial({ color: theme.leaf[0], roughness: 0.85 });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: theme.leaf[1], roughness: 0.85 });
    const treeSpecs: [number, number, number, number][] = [
      [-6.8, -2.2, -9.5, 1.3],
      [-4.6, -2.0, -11.0, 1.5],
      [5.0, -2.1, -10.5, 1.45],
      [7.2, -2.3, -9.0, 1.25],
      [-2.1, -2.3, -12.8, 1.2],
      [2.4, -2.4, -13.2, 1.35],
    ];
    for (const [tx, ty, tz, sc] of treeSpecs) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.22 * sc, 1.6 * sc, 8), trunkMat);
      trunk.position.y = 0.8 * sc;
      tree.add(trunk);
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((0.95 - tier * 0.22) * sc, 1.35 * sc, 9),
          tier % 2 === 0 ? pineMat1 : pineMat2
        );
        cone.position.y = (1.6 + tier * 0.75) * sc;
        tree.add(cone);
      }
      tree.position.set(tx, ty, tz);
      bgGroup.add(tree);
    }
    this.threeScene.add(bgGroup);

    // --- B. Cozy Bird-Buddy Cedar Feeder Deck & Eave Framing (from inside-feeder wide-angle lens) ---
    const platformGroup = new THREE.Group();
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.84, metalness: 0.02 });
    const darkOakMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.88 });
    const roofShingleMat = new THREE.MeshStandardMaterial({ color: 0x573018, roughness: 0.82 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });

    // Sculpted Cedar Base Deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 2.5), cedarMat);
    deck.position.set(0, -1.04, 0.25);
    platformGroup.add(deck);

    // Rounded Front Perch Dowel right in front of the seed bowl
    const railFront = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.4, 12), darkOakMat);
    railFront.rotation.z = Math.PI / 2;
    railFront.position.set(0, -0.88, 1.44);
    platformGroup.add(railFront);

    // Subtle Cedar Roof Eave framing only the very top-left/top-right of the wide-angle lens
    const eaveBar = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 0.55), roofShingleMat);
    eaveBar.position.set(0, 2.15, 1.45);
    eaveBar.rotation.x = 0.25;
    platformGroup.add(eaveBar);

    // Mossy accents on deck corners
    for (const mx of [-1.78, 1.78]) {
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mossMat);
      moss.scale.set(1.4, 0.35, 0.9);
      moss.position.set(mx, -0.90, 1.08);
      platformGroup.add(moss);
    }

    // Hanging Brass & Acorn Suet Bell gently swaying in the upper-right foreground
    const bellGroup = new THREE.Group();
    bellGroup.position.set(1.52, 1.95, 0.15);
    const chain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6),
      new THREE.MeshStandardMaterial({ color: 0xd4a034, metalness: 0.75, roughness: 0.3 })
    );
    chain.position.y = -0.31;
    bellGroup.add(chain);
    const bellCap = new THREE.Mesh(
      new THREE.ConeGeometry(0.20, 0.15, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.45, roughness: 0.35 })
    );
    bellCap.position.y = -0.64;
    bellGroup.add(bellCap);
    const suetBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.85 })
    );
    suetBall.position.y = -0.77;
    bellGroup.add(suetBall);
    platformGroup.add(bellGroup);
    this.hangingBell = bellGroup;

    // Natural Branch Perches with Leaves & Blossoms framing Left & Right edges
    const leafMat = new THREE.MeshStandardMaterial({ color: theme.leaf[2], roughness: 0.72 });
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 });
    for (const side of [-1, 1]) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 1.05, 10), darkOakMat);
      branch.rotation.z = side * 1.15;
      branch.position.set(side * 1.98, -0.58, 0.05);
      platformGroup.add(branch);

      for (let li = 0; li < 3; li++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), leafMat);
        leaf.scale.set(1.5, 0.4, 0.85);
        leaf.position.set(side * (2.15 + li * 0.14), -0.34 + li * 0.08, 0.08 + (li - 1) * 0.12);
        leaf.rotation.z = side * (0.4 - li * 0.2);
        platformGroup.add(leaf);
      }
      const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), flowerMat);
      blossom.position.set(side * 2.38, -0.26, 0.12);
      platformGroup.add(blossom);
    }

    this.threeScene.add(platformGroup);

    // --- D. Floating Sunlit 3D Pollen / Forest Motes ---
    const moteGeo = new THREE.SphereGeometry(0.024, 6, 4);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.72,
    });
    this.pollenMotes = [];
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(moteGeo, moteMat);
      const basePos = new THREE.Vector3(
        (Math.random() - 0.5) * 4.8,
        -0.4 + Math.random() * 2.2,
        -1.5 + Math.random() * 2.8
      );
      mesh.position.copy(basePos);
      this.threeScene.add(mesh);
      this.pollenMotes.push({
        mesh,
        basePos,
        speed: 0.45 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // --- C. Sculpted Glazed Ceramic Seed Bowl (compact radius 1.85) ---
    this.bowlMesh = new THREE.Group();
    this.bowlMesh.position.copy(this.bowlCenter);

    const ceramicMat = new THREE.MeshPhysicalMaterial({
      color: 0xb45309,
      roughness: 0.20,
      metalness: 0.04,
      clearcoat: 0.88,
      clearcoatRoughness: 0.16,
    });

    const bowlGeo = new THREE.CylinderGeometry(1.85, 1.28, 0.56, 44, 1, true);
    const outerBowl = new THREE.Mesh(bowlGeo, ceramicMat);
    this.bowlMesh.add(outerBowl);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x5a2f12, roughness: 0.85 });
    const baseGeo = new THREE.CircleGeometry(1.28, 36);
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.rotation.x = Math.PI / 2;
    baseMesh.position.y = -0.28;
    this.bowlMesh.add(baseMesh);

    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.18,
      clearcoat: 0.92,
    });
    const rimGeo = new THREE.TorusGeometry(1.85, 0.095, 16, 52);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.28;
    this.bowlMesh.add(rim);

    const seedMixTex = this.buildSeedMixTexture();
    const seedBedMat = new THREE.MeshStandardMaterial({
      map: seedMixTex,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const pts: THREE.Vector2[] = [];
    for (let i = 24; i >= 0; i--) {
      const t = i / 24;
      const r = 1.75 * t;
      const y = 0.26 * (t * t);
      pts.push(new THREE.Vector2(r, y));
    }
    const innerGeo = new THREE.LatheGeometry(pts, 48);
    innerGeo.computeVertexNormals();
    this.seedBedMesh = new THREE.Mesh(innerGeo, seedBedMat);
    this.seedBedMesh.position.set(0, 0, 0);
    this.bowlMesh.add(this.seedBedMesh);

    this.threeScene.add(this.bowlMesh);
  }

  /** Spawns a physical 3D seed that obeys gravity, bowl slope collision, and reacts to birds */
  public spawnPhysicalSeed(type?: SeedType, startPos?: THREE.Vector3, initialVel?: THREE.Vector3): PhysicalSeed {
    const types: SeedType[] = ['sunflower', 'millet', 'berry', 'pumpkin'];
    const chosenType = type ?? types[Math.floor(Math.random() * types.length)];

    let geo = this.seedGeos[chosenType];
    let mat = this.seedMats[chosenType];
    const mesh = new THREE.Mesh(geo, mat);

    let radius = 0.052;
    let mass = 0.025;
    if (chosenType === 'sunflower') { radius = 0.054; mass = 0.025; }
    else if (chosenType === 'millet') { radius = 0.046; mass = 0.015; }
    else if (chosenType === 'berry') { radius = 0.070; mass = 0.040; }
    else if (chosenType === 'pumpkin') { radius = 0.056; mass = 0.030; }

    const id = this.nextSeedId++;
    let pos: THREE.Vector3;
    let vel: THREE.Vector3;

    if (startPos) {
      pos = startPos.clone();
      vel = initialVel ? initialVel.clone() : new THREE.Vector3(
        (Math.random() - 0.5) * 0.8,
        -1.2 - Math.random() * 0.8,
        (Math.random() - 0.5) * 0.8
      );
    } else {
      // Spawn naturally on the concave bowl surface
      const ang = Math.random() * Math.PI * 2;
      const r = 0.12 + Math.random() * 1.32;
      const sx = Math.cos(ang) * r;
      const sz = this.bowlCenter.z + Math.sin(ang) * r;
      const sy = this.getBowlSurfaceHeight(sx, sz) + radius + 0.02;
      pos = new THREE.Vector3(sx, sy, sz);
      vel = new THREE.Vector3(0, 0, 0);
    }

    const rot = new THREE.Euler(
      Math.random() * Math.PI,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI
    );
    const rotVel = new THREE.Vector3(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );

    mesh.position.copy(pos);
    mesh.rotation.copy(rot);
    this.threeScene.add(mesh);

    const seed: PhysicalSeed = {
      id,
      type: chosenType,
      pos,
      vel,
      rot,
      rotVel,
      mesh,
      radius,
      mass,
      isEaten: false,
      eatScale: 1.0,
    };

    this.physicalSeeds.push(seed);
    this.updateSeedCounter();
    return seed;
  }

  /** Populates the initial rich physical seed bed in the bowl */
  private populateInitialSeeds(count = 85) {
    for (let i = 0; i < count; i++) {
      this.spawnPhysicalSeed();
    }
  }

  /** Sets up perch slots around the cozy bowl rim and cedar birdhouse perches */
  private setupPerchSlots() {
    this.slots = [
      // Slot 0: Back-Left Rim of the bowl, facing forward-right into seeds & camera
      {
        pos: new THREE.Vector3(-1.44, -0.44, -0.62),
        dir: 1,
        yaw: -0.42,
        pitchOffset: 0,
        scale: 0.44,
        occupied: false,
        name: 'Left Rim',
      },
      // Slot 1: Back-Right Rim of the bowl, facing forward-left into seeds & camera
      {
        pos: new THREE.Vector3(1.44, -0.44, -0.62),
        dir: -1,
        yaw: -Math.PI + 0.42,
        pitchOffset: 0,
        scale: 0.44,
        occupied: false,
        name: 'Right Rim',
      },
      // Slot 2: Left-Front Rim
      {
        pos: new THREE.Vector3(-1.38, -0.44, 0.78),
        dir: 1,
        yaw: -0.55,
        pitchOffset: 0,
        scale: 0.44,
        occupied: false,
        name: 'Left-Front Rim',
      },
      // Slot 3: Right-Front Rim
      {
        pos: new THREE.Vector3(1.38, -0.44, 0.78),
        dir: -1,
        yaw: -Math.PI + 0.55,
        pitchOffset: 0,
        scale: 0.44,
        occupied: false,
        name: 'Right-Front Rim',
      },
      // Slot 4: Left Natural Branch Perch
      {
        pos: new THREE.Vector3(-2.05, -0.50, 0.15),
        dir: 1,
        yaw: -0.22,
        pitchOffset: 0.05,
        scale: 0.44,
        occupied: false,
        name: 'Left Branch',
      },
      // Slot 5: Right Natural Branch Perch
      {
        pos: new THREE.Vector3(2.05, -0.50, 0.15),
        dir: -1,
        yaw: -Math.PI + 0.22,
        pitchOffset: 0.05,
        scale: 0.44,
        occupied: false,
        name: 'Right Branch',
      },
    ];
  }

  /** Viewfinder HUD, telemetry scanning, and click areas */
  private buildCameraHUD() {
    const x1 = this.camCenterX - this.camW / 2;
    const y1 = this.camCenterY - this.camH / 2;
    const x2 = this.camCenterX + this.camW / 2;
    const y2 = this.camCenterY + this.camH / 2;

    // Static wide-angle fisheye optical vignette (baked once on GPU instead of redrawn on CPU every frame!)
    const vigKey = '__menu_feeder_cam_vignette';
    if (!this.scene.textures.exists(vigKey)) {
      const vigTex = this.scene.textures.createCanvas(vigKey, 256, 256);
      if (vigTex) {
        const vctx = vigTex.context;
        const vig = vctx.createRadialGradient(128, 128, 256 * 0.36, 128, 128, 256 * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(0.75, 'rgba(9,13,22,0.12)');
        vig.addColorStop(1, 'rgba(9,13,22,0.48)');
        vctx.fillStyle = vig;
        vctx.fillRect(0, 0, 256, 256);
        vigTex.refresh();
      }
    }
    if (this.scene.textures.exists(vigKey)) {
      const vigImg = this.scene.add
        .image(this.camCenterX, this.camCenterY, vigKey)
        .setDisplaySize(this.camW, this.camH);
      this.container.add(vigImg);
    }

    // Outer Weatherproof Cedar & Metallic Frame + Curved Lens Glass Highlight
    const lensVignette = this.scene.add.graphics();
    lensVignette.lineStyle(3, 0xffffff, 0.14);
    lensVignette.beginPath();
    lensVignette.arc(this.camCenterX, this.camCenterY, Math.min(this.camW, this.camH) * 0.43, -2.55, -1.75);
    lensVignette.strokePath();
    this.container.add(lensVignette);

    const borderGfx = this.scene.add.graphics();
    borderGfx.lineStyle(6, 0x000000, 0.35);
    borderGfx.strokeRoundedRect(x1 - 3, y1 - 3, this.camW + 6, this.camH + 6, 22);

    borderGfx.lineStyle(10, 0x24140b, 1.0);
    borderGfx.strokeRoundedRect(x1, y1, this.camW, this.camH, 20);

    borderGfx.lineStyle(2.5, 0x78350f, 0.9);
    borderGfx.strokeRoundedRect(x1 + 5, y1 + 5, this.camW - 10, this.camH - 10, 16);

    // Reticle brackets
    const hud = this.scene.add.graphics();
    hud.lineStyle(2, 0xffffff, 0.7);
    const bl = 24;
    const m = 18;
    hud.moveTo(x1 + m, y1 + m + bl); hud.lineTo(x1 + m, y1 + m); hud.lineTo(x1 + m + bl, y1 + m);
    hud.moveTo(x2 - m - bl, y1 + m); hud.lineTo(x2 - m, y1 + m); hud.lineTo(x2 - m, y1 + m + bl);
    hud.moveTo(x1 + m, y2 - m - bl); hud.lineTo(x1 + m, y2 - m); hud.lineTo(x1 + m + bl, y2 - m);
    hud.moveTo(x2 - m - bl, y2 - m); hud.lineTo(x2 - m, y2 - m); hud.lineTo(x2 - m, y2 - m - bl);
    hud.strokePath();

    this.container.add([borderGfx, hud]);

    // Top-Left Pill: Blinking 🔴 LIVE + World + Timestamp
    const leftPill = this.scene.add.graphics();
    leftPill.fillStyle(0x090d16, 0.58);
    leftPill.fillRoundedRect(x1 + 20, y1 + 16, 224, 38, 10);
    this.container.add(leftPill);

    this.recDot = this.scene.add.circle(x1 + 33, y1 + 28, 4.5, 0xef4444);
    this.scene.tweens.add({
      targets: this.recDot,
      alpha: 0.25,
      duration: 750,
      yoyo: true,
      repeat: -1,
    });

    const worldDef = WORLDS[Math.min(WORLDS.length - 1, Math.max(0, this.unlockedWorldId - 1))];
    const worldLabel = (worldDef?.name || 'SUNNY MEADOW').toUpperCase();

    const recText = this.scene.add.text(x1 + 45, y1 + 28, `LIVE • ${worldLabel}`, {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0, 0.5);

    this.clockLabel = this.scene.add.text(x1 + 45, y1 + 43, this.formatClockStr(), {
      fontFamily: FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#cbd5e1',
    }).setOrigin(0, 0.5);

    // Top-Right Pill: AI Species Detection Telemetry
    const rightPill = this.scene.add.graphics();
    rightPill.fillStyle(0x090d16, 0.58);
    rightPill.fillRoundedRect(x2 - 244, y1 + 16, 224, 38, 10);
    this.container.add(rightPill);

    this.statusLabel = this.scene.add.text(x2 - 28, y1 + 28, 'SCANNING FOR BIRDS...', {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#fef08a',
    }).setOrigin(1, 0.5);

    const unlockedCount = this.getUnlockedFeederSpecies().length;
    const unlockBadge = this.scene.add.text(x2 - 28, y1 + 43, `WORLD ${this.unlockedWorldId} • ${unlockedCount}/${FEEDER_SPECIES.length} UNLOCKED`, {
      fontFamily: FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#86efac',
    }).setOrigin(1, 0.5);

    // Bottom Telemetry Bar: Live physical seed count
    this.seedCountLabel = this.scene.add.text(x1 + 25, y2 - 24, 'SEEDS: 85 • CLICK TO POUR 🌻', {
      fontFamily: FONT,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#fde047',
      stroke: '#0f172a',
      strokeThickness: 2.5,
    }).setOrigin(0, 0.5);

    this.container.add([this.recDot, recText, this.clockLabel, this.statusLabel, unlockBadge, this.seedCountLabel]);

    // Full interactive viewport click area: Player can pour seeds anywhere!
    this.interactiveZone = this.scene.add.zone(this.camCenterX, this.camCenterY, this.camW, this.camH)
      .setInteractive({ useHandCursor: true });

    this.interactiveZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      this.addSeeds(8, ptr.x, ptr.y);
    });

    this.container.add(this.interactiveZone);

    // Bottom-Right Compact Action Buttons: [ 🔍 ZOOM ] and [ 📸 SNAP ]
    const zoomBtn = this.scene.add.container(x2 - 122, y2 - 25);
    const zBg = this.scene.add.graphics();
    zBg.fillStyle(0x0f172a, 0.72);
    zBg.fillRoundedRect(-44, -13, 88, 26, 13);
    zBg.lineStyle(1.5, 0x38bdf8, 0.9);
    zBg.strokeRoundedRect(-44, -13, 88, 26, 13);
    this.zoomLabel = this.scene.add.text(0, 0, '🔍 ZOOM', {
      fontFamily: FONT,
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#e0f2fe',
    }).setOrigin(0.5);
    zoomBtn.add([zBg, this.zoomLabel]);
    zoomBtn.setSize(88, 26).setInteractive({ useHandCursor: true });
    zoomBtn.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event?.stopPropagation?.();
      this.isZoomedIn = !this.isZoomedIn;
      this.zoomLabel.setText(this.isZoomedIn ? '🔭 WIDE' : '🔍 ZOOM');
    });

    const snapBtn = this.scene.add.container(x2 - 48, y2 - 25);
    const sBg = this.scene.add.graphics();
    sBg.fillStyle(0x0f172a, 0.72);
    sBg.fillRoundedRect(-26, -13, 52, 26, 13);
    sBg.lineStyle(1.5, 0xfde047, 0.9);
    sBg.strokeRoundedRect(-26, -13, 52, 26, 13);
    const sTxt = this.scene.add.text(0, 0, '📸', {
      fontSize: '13px',
    }).setOrigin(0.5);
    snapBtn.add([sBg, sTxt]);
    snapBtn.setSize(52, 26).setInteractive({ useHandCursor: true });
    snapBtn.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event?.stopPropagation?.();
      this.captureSnapshot();
    });

    this.container.add([zoomBtn, snapBtn]);
  }

  private formatClockStr(): string {
    const now = new Date();
    const mon = now.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    const day = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${mon} ${day} • ${hh}:${mm}:${ss}`;
  }

  private captureSnapshot() {
    if (this.isDestroyed) return;
    const flash = this.scene.add.rectangle(this.camCenterX, this.camCenterY, this.camW, this.camH, 0xffffff, 0.85);
    this.container.add(flash);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => flash.destroy(),
    });

    try {
      const renderer = getSharedRenderer();
      if (renderer) {
        renderer.render(this.threeScene, this.camera);
        const url = renderer.domElement.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `aviary-birdcam-${Date.now()}.png`;
        a.click();
      }
    } catch {
      /* ignore download blocks */
    }

    const toast = this.scene.add.text(this.camCenterX, this.camCenterY - this.camH / 2 + 72, '📸 SNAPSHOT CAPTURED!', {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0f172a',
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.container.add(toast);
    this.scene.tweens.add({
      targets: toast,
      y: toast.y - 24,
      alpha: 0,
      duration: 1000,
      ease: 'Quad.easeOut',
      onComplete: () => toast.destroy(),
    });
  }

  private updateSeedCounter() {
    if (!this.seedCountLabel || this.isDestroyed) return;
    const activeCount = this.physicalSeeds.filter((s) => !s.isEaten).length;
    this.seedCountLabel.setText(`SEEDS: ${activeCount} • CLICK TO POUR 🌻`);
  }

  /** Returns only the bird species unlocked at the player's current World (plus any owned in My Aviary) */
  public getUnlockedFeederSpecies(): BirdSpeciesOption[] {
    const save = loadSave();
    const ownedKeys = new Set((save.sandbox?.birds ?? []).map((b) => b.species));
    return FEEDER_SPECIES.filter((sp) => {
      if (ownedKeys.has(sp.key)) return true;
      if (this.unlockedWorldId > sp.minWorld) return true;
      if (this.unlockedWorldId === sp.minWorld) {
        return !sp.minStage || this.unlockedStageNum >= sp.minStage;
      }
      return false;
    });
  }

  /** Converts 3D world position to Phaser 2D screen coordinates within the camera viewport */
  public worldToScreen(pos: THREE.Vector3): { x: number; y: number } {
    const p = pos.clone().project(this.camera);
    const x = this.camCenterX + (p.x * (this.camW / 2));
    const y = this.camCenterY - (p.y * (this.camH / 2));
    return { x, y };
  }

  /** Player pours fresh physical 3D seeds raining down toward the clicked spot in the bowl */
  public addSeeds(count = 10, screenX?: number, screenY?: number) {
    if (this.isDestroyed) return;

    playFoodDropSound(1);

    let spawnCenterX = this.bowlCenter.x;
    let spawnCenterZ = this.bowlCenter.z;
    if (screenX !== undefined && screenY !== undefined) {
      const ndcX = ((screenX - this.camCenterX) / (this.camW / 2));
      const ndcY = -((screenY - this.camCenterY) / (this.camH / 2));
      this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
      const bowlPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.bowlCenter.y);
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(bowlPlane, hitPt)) {
        const dx = hitPt.x - this.bowlCenter.x;
        const dz = hitPt.z - this.bowlCenter.z;
        const r = Math.hypot(dx, dz);
        const maxR = 1.25;
        if (r > maxR) {
          spawnCenterX = this.bowlCenter.x + (dx / r) * maxR;
          spawnCenterZ = this.bowlCenter.z + (dz / r) * maxR;
        } else {
          spawnCenterX = hitPt.x;
          spawnCenterZ = hitPt.z;
        }
      }
    }

    const toastPos = this.worldToScreen(new THREE.Vector3(spawnCenterX, 1.35, spawnCenterZ));

    // Floating Notification Text
    const text = this.scene.add.text(toastPos.x, toastPos.y - 20, `+ ${count} Seeds Poured! 🌻`, {
      fontFamily: FONT,
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fef08a',
      stroke: '#451a03',
      strokeThickness: 3.5,
    }).setOrigin(0.5);

    this.scene.tweens.add({
      targets: text,
      y: toastPos.y - 65,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => text.destroy(),
    });

    // Spawn falling physical seeds centered directly over the middle of the bowl
    for (let i = 0; i < count; i++) {
      const offsetX = (Math.random() - 0.5) * 0.24;
      const offsetZ = (Math.random() - 0.5) * 0.24;
      const startPos = new THREE.Vector3(
        spawnCenterX + offsetX,
        2.3 + Math.random() * 0.45,
        spawnCenterZ + offsetZ
      );
      const initialVel = new THREE.Vector3(
        (Math.random() - 0.5) * 0.2,
        -1.7 - Math.random() * 0.5,
        (Math.random() - 0.5) * 0.2
      );
      this.spawnPhysicalSeed(undefined, startPos, initialVel);
    }

    // Gentle bowl impact bounce
    this.scene.tweens.add({
      targets: this.bowlMesh.scale,
      y: 1.04,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeInOut',
    });

    // Alert nearby birds to the fresh shower of seeds!
    for (const v of this.visitors) {
      if (v.state === 'perched' || v.state === 'vigilant') {
        playBirdChirpSound('peep', 0.5);
        // Look towards the fresh seeds
        v.timer = 0.2;
      }
    }
  }

  private getSpeciesScale(speciesKey: string): number {
    switch (speciesKey) {
      case 'sparrow':
      case 'canary':
      case 'mama':
        return 0.78;
      case 'tree_creeper':
        return 0.80;
      case 'forest_falcon':
      case 'piranha_finch':
        return 0.96;
      case 'phoenix':
        return 1.06;
      case 'owl':
        return 1.08;
      case 'toucan':
        return 1.32;
      default:
        return 1.0;
    }
  }

  /** Spawns initial visitors: 2 unlocked friends already perched & feeding together at the bowl */
  private spawnInitialVisitors() {
    const unlocked = this.getUnlockedFeederSpecies();
    const opt0 = unlocked[0] ?? FEEDER_SPECIES[0];
    const opt1 = unlocked.length > 1 ? unlocked[1] : opt0;

    // 1. First unlocked friend on Left Rim
    const slot0 = this.slots[0];
    slot0.occupied = true;
    const model0 = new Songbird3D({ props: false, species: opt0.key, stage: 2 });
    this.threeScene.add(model0.group);
    model0.group.position.copy(slot0.pos);
    model0.group.scale.setScalar(slot0.scale * this.getSpeciesScale(opt0.key));

    const v0: FeederVisitor = {
      model: model0,
      speciesKey: opt0.key,
      speciesName: opt0.name,
      stage: 2,
      slot: slot0,
      state: 'perched',
      timer: 0.3,
      feedDuration: 22.0,
      elapsedFeed: 2.0,
      totalPecksDone: 2,
      dir: slot0.dir,
      yaw: slot0.yaw,
      flightProgress: 1.0,
      flightDuration: 1.0,
      flightStart: slot0.pos.clone(),
      flightControl: slot0.pos.clone(),
      flightTarget: slot0.pos.clone(),
      isInsideBowl: false,
      hopProgress: 1.0,
      hopDuration: 0.35,
      hopStart: slot0.pos.clone(),
      hopTarget: slot0.pos.clone(),
      peckPhase: 0,
      peckCyclesRemaining: 0,
      eatApproach: 0,
      mouthOpen: false,
      justAte: false,
      isFlying: false,
      isHopping: false,
      hopPhase: 0,
      isSinging: false,
      vx: 0,
      vy: 0,
    };

    const screenPt0 = this.worldToScreen(slot0.pos);
    const hitZone0 = this.scene.add.zone(screenPt0.x, screenPt0.y - 15, 60, 60)
      .setInteractive({ useHandCursor: true });
    hitZone0.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event.stopPropagation();
      this.petVisitor(v0);
    });
    v0.hitZone = hitZone0;
    this.visitors.push(v0);

    // 2. Second unlocked friend perched directly across on Right Rim
    const slot1 = this.slots[1];
    slot1.occupied = true;
    const stage1 = unlocked.length === 1 ? 1 : 2;
    const model1 = new Songbird3D({ props: false, species: opt1.key, stage: stage1 });
    this.threeScene.add(model1.group);
    model1.group.position.copy(slot1.pos);
    model1.group.scale.setScalar(slot1.scale * this.getSpeciesScale(opt1.key) * (stage1 === 1 ? 0.9 : 1));

    const v1: FeederVisitor = {
      model: model1,
      speciesKey: opt1.key,
      speciesName: opt1.name,
      stage: stage1,
      slot: slot1,
      state: 'perched',
      timer: 0.6,
      feedDuration: 24.0,
      elapsedFeed: 1.2,
      totalPecksDone: 1,
      dir: slot1.dir,
      yaw: slot1.yaw,
      flightProgress: 1.0,
      flightDuration: 1.0,
      flightStart: slot1.pos.clone(),
      flightControl: slot1.pos.clone(),
      flightTarget: slot1.pos.clone(),
      isInsideBowl: false,
      hopProgress: 1.0,
      hopDuration: 0.35,
      hopStart: slot1.pos.clone(),
      hopTarget: slot1.pos.clone(),
      peckPhase: 0,
      peckCyclesRemaining: 0,
      eatApproach: 0,
      mouthOpen: false,
      justAte: false,
      isFlying: false,
      isHopping: false,
      hopPhase: 0,
      isSinging: false,
      vx: 0,
      vy: 0,
    };

    const screenPt1 = this.worldToScreen(slot1.pos);
    const hitZone1 = this.scene.add.zone(screenPt1.x, screenPt1.y - 15, 60, 60)
      .setInteractive({ useHandCursor: true });
    hitZone1.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event.stopPropagation();
      this.petVisitor(v1);
    });
    v1.hitZone = hitZone1;
    this.visitors.push(v1);

    this.updateStatusText();
  }

  /** Spawns a flock of unlocked 3D birds arriving from all directions */
  private spawnVisitorFlock() {
    const activeCount = this.visitors.filter((v) => v.state !== 'flying_out').length;
    if (activeCount >= 4) return;
    const freeSlots = this.slots.filter((s) => !s.occupied);
    if (freeSlots.length === 0) return;

    const unlocked = this.getUnlockedFeederSpecies();
    if (unlocked.length === 0) return;

    const r = Math.random();
    let groupSize = r < 0.5 ? 1 : 2;
    groupSize = Math.min(groupSize, freeSlots.length, 4 - activeCount);

    const isMatching = Math.random() < 0.6;
    const baseOpt = unlocked[Math.floor(Math.random() * unlocked.length)];

    for (let i = 0; i < groupSize; i++) {
      const slot = freeSlots[i];
      slot.occupied = true;

      const opt = isMatching
        ? baseOpt
        : unlocked[Math.floor(Math.random() * unlocked.length)];

      const stage = Math.random() < 0.15 ? 0 : Math.random() < 0.45 ? 1 : 2;

      this.scene.time.delayedCall(i * 350, () => {
        if (!this.isDestroyed) {
          this.createAndFlyInVisitor(slot, opt, stage);
        }
      });
    }
  }

  /** Constructs the authentic Songbird3D model and swoops it in from all 3D directions */
  private createAndFlyInVisitor(
    slot: PerchSlot3D,
    opt: BirdSpeciesOption,
    stage: number
  ) {
    const model = new Songbird3D({
      props: false,
      species: opt.key,
      stage: stage,
    });
    this.threeScene.add(model.group);

    const targetPos = slot.pos.clone();
    const arrivalSide = targetPos.x < 0 ? -1 : 1;
    let startPos: THREE.Vector3;
    let controlPos: THREE.Vector3;

    if (Math.random() < 0.35) {
      // Smooth glide in from the sunlit background woods
      startPos = new THREE.Vector3(arrivalSide * (1.8 + Math.random() * 1.4), 1.65 + Math.random() * 0.5, -4.4);
      controlPos = new THREE.Vector3(
        (startPos.x + targetPos.x) * 0.5,
        Math.max(startPos.y, targetPos.y) + 0.65,
        (startPos.z + targetPos.z) * 0.5
      );
    } else {
      // Smooth arc glide in from left or right sky (matching the perch side so no awkward cross-screen U-turns)
      startPos = new THREE.Vector3(arrivalSide * 4.5, 1.45 + Math.random() * 0.7, 0.2 + Math.random() * 0.5);
      controlPos = new THREE.Vector3(
        (startPos.x + targetPos.x) * 0.5,
        startPos.y + 0.45,
        (startPos.z + targetPos.z) * 0.5
      );
    }

    model.group.position.copy(startPos);
    model.group.scale.setScalar(slot.scale * this.getSpeciesScale(opt.key) * (stage === 0 ? 0.78 : stage === 1 ? 0.9 : 1));

    const visitor: FeederVisitor = {
      model,
      speciesKey: opt.key,
      speciesName: opt.name,
      stage,
      slot,
      state: 'flying_in',
      timer: 0,
      feedDuration: 12.0 + Math.random() * 12.0,
      elapsedFeed: 0,
      totalPecksDone: 0,
      dir: slot.dir,
      yaw: slot.yaw,
      flightProgress: 0,
      flightDuration: 0.85 + Math.random() * 0.3,
      flightStart: startPos,
      flightControl: controlPos,
      flightTarget: targetPos,
      isInsideBowl: false,
      hopProgress: 1.0,
      hopDuration: 0.35,
      hopStart: slot.pos.clone(),
      hopTarget: slot.pos.clone(),
      peckPhase: 0,
      peckCyclesRemaining: 0,
      eatApproach: 0,
      mouthOpen: false,
      justAte: false,
      isFlying: true,
      isHopping: false,
      hopPhase: 0,
      isSinging: false,
      vx: (targetPos.x - startPos.x) * 2.5,
      vy: (targetPos.y - startPos.y) * 2.5,
    };

    const screenPt = this.worldToScreen(slot.pos);
    const hitZone = this.scene.add.zone(screenPt.x, screenPt.y - 15, 60, 60)
      .setInteractive({ useHandCursor: true });
    hitZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      ptr.event.stopPropagation();
      this.petVisitor(visitor);
    });
    visitor.hitZone = hitZone;

    this.visitors.push(visitor);
    this.updateStatusText();
  }

  /** Player clicked on a perched bird: affectionate petting response! */
  private petVisitor(v: FeederVisitor) {
    if (v.state === 'flying_in' || v.state === 'flying_out') return;

    playSpeciesBirdSound(v.speciesKey, 0.58);

    const pt = this.worldToScreen(v.model.group.position);

    // Floating Heart Emotion
    const heart = this.scene.add.text(pt.x, pt.y - 25, '♥', {
      fontFamily: FONT,
      fontSize: '22px',
      color: '#f43f5e',
      stroke: '#ffe4e6',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.scene.tweens.add({
      targets: heart,
      y: pt.y - 65,
      alpha: 0,
      duration: 800,
      ease: 'Quad.easeOut',
      onComplete: () => heart.destroy(),
    });

    v.model.trigger('chirp');
    v.isSinging = true;
    this.scene.time.delayedCall(600, () => {
      v.isSinging = false;
    });
  }

  /** Finds the closest active physical seed within reach */
  private findNearestPhysicalSeed(pos: THREE.Vector3, maxDist: number): PhysicalSeed | undefined {
    let closest: PhysicalSeed | undefined;
    let closestDistSq = maxDist * maxDist;

    for (const seed of this.physicalSeeds) {
      if (seed.isEaten) continue;
      const dSq = pos.distanceToSquared(seed.pos);
      if (dSq < closestDistSq) {
        closestDistSq = dSq;
        closest = seed;
      }
    }
    return closest;
  }

  /** Birds share seeds peacefully, tilt heads affectionately, and peep sweetly */
  private triggerFriendlyGreeting(vA: FeederVisitor, vB: FeederVisitor) {
    if (vA.state === 'pecking' || vB.state === 'pecking') return;

    playBirdChirpSound('peep', 0.45);

    // Gently face towards each other
    const dx = vB.model.group.position.x - vA.model.group.position.x;
    const dz = vB.model.group.position.z - vA.model.group.position.z;
    vA.yaw = Math.atan2(-dz, dx);
    vB.yaw = Math.atan2(dz, -dx);
    vA.dir = dx >= 0 ? 1 : -1;
    vB.dir = dx >= 0 ? -1 : 1;

    // Sweet floating emote (♥ or ♪)
    const midPos = vA.model.group.position.clone().add(vB.model.group.position).multiplyScalar(0.5);
    const scr = this.worldToScreen(midPos);
    const emote = Math.random() < 0.5 ? '♥' : '♪';
    const text = this.scene.add.text(scr.x, scr.y - 25, emote, {
      fontFamily: FONT,
      fontSize: '18px',
      color: emote === '♥' ? '#f43f5e' : '#38bdf8',
      stroke: '#0f172a',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.scene.tweens.add({
      targets: text,
      y: scr.y - 65,
      alpha: 0,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  /** Main update loop called every frame */
  public update(dt: number) {
    if (this.isDestroyed) return;
    this.camTime += dt;

    // 0. Living camera micro-sway, smooth zoom lerp, hanging bell sway, and drifting pollen
    const targetZoom = this.isZoomedIn ? 1 : 0;
    this.camZoomLerp += (targetZoom - this.camZoomLerp) * Math.min(1, dt * 6.5);
    const swayX = Math.sin(this.camTime * 0.42) * 0.05;
    const swayY = Math.cos(this.camTime * 0.31) * 0.025;
    this.camera.position.set(
      swayX * (1 - this.camZoomLerp * 0.5),
      0.86 - this.camZoomLerp * 0.34 + swayY,
      3.45 - this.camZoomLerp * 0.95
    );
    this.camera.lookAt(0, -0.22 - this.camZoomLerp * 0.12, -0.15 + this.camZoomLerp * 0.10);

    if (this.hangingBell) {
      this.hangingBell.rotation.z = Math.sin(this.camTime * 1.4) * 0.06;
      this.hangingBell.rotation.x = Math.cos(this.camTime * 1.1) * 0.03;
    }
    for (const m of this.pollenMotes) {
      m.mesh.position.x = m.basePos.x + Math.sin(this.camTime * m.speed + m.phase) * 0.22;
      m.mesh.position.y = m.basePos.y + Math.cos(this.camTime * m.speed * 0.8 + m.phase) * 0.14;
    }

    const clockStr = this.formatClockStr();
    if (clockStr !== this.lastClockStr) {
      this.lastClockStr = clockStr;
      this.clockLabel?.setText(clockStr);
    }

    // 1. Spawner Timer for flock visitors
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 4.5 + Math.random() * 5.0;
      this.spawnVisitorFlock();
    }

    // 2. Physical Seeds Simulation (sub-stepping for silky stability)
    this.updatePhysicalSeeds(dt);

    // 3. Update Live 3D Visitors & prevent overlapping collisions
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      this.updateSingleVisitor(v, dt);

      // Clean up departed birds
      if (v.state === 'flying_out' && v.flightProgress >= 1.0) {
        v.slot.occupied = false;
        v.hitZone?.destroy();
        this.threeScene.remove(v.model.group);
        this.visitors.splice(i, 1);
        this.updateStatusText();
      }
    }
    this.resolveBirdCollisions(dt);

    // 4. Check for Friendly Chill Interactions between nearby birds
    this.checkFriendlyInteractions();

    // 5. Render Three.js Scene onto CanvasTexture
    const renderer = getSharedRenderer();
    if (renderer && this.canvasTex && this.displayImage?.scene) {
      renderer.setSize(this.rtW, this.rtH, false);
      renderer.setPixelRatio(1);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, this.rtW, this.rtH);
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
        ctx.drawImage(renderer.domElement, 0, 0, this.rtW, this.rtH);
        this.canvasTex.refresh();
      }
    }
  }

  /** Keeps non-flying birds from overlapping or colliding inside the bowl */
  private resolveBirdCollisions(dt: number) {
    const minSep = 1.08;
    for (let i = 0; i < this.visitors.length; i++) {
      const a = this.visitors[i];
      if (a.state === 'flying_in' || a.state === 'flying_out') continue;
      for (let j = i + 1; j < this.visitors.length; j++) {
        const b = this.visitors[j];
        if (b.state === 'flying_in' || b.state === 'flying_out') continue;
        const pa = a.model.group.position;
        const pb = b.model.group.position;
        const dx = pb.x - pa.x;
        const dz = pb.z - pa.z;
        const d = Math.hypot(dx, dz);
        if (d < minSep && Math.abs(pb.y - pa.y) < 0.55) {
          const push = (minSep - d) * Math.min(1, dt * 8.0);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          if (a.isInsideBowl) {
            pa.x -= nx * push * 0.5;
            pa.z -= nz * push * 0.5;
            pa.y = this.getBowlSurfaceHeight(pa.x, pa.z);
          }
          if (b.isInsideBowl) {
            pb.x += nx * push * 0.5;
            pb.z += nz * push * 0.5;
            pb.y = this.getBowlSurfaceHeight(pb.x, pb.z);
          }
        }
      }
    }
  }

  /** Physical simulation loop for 3D seeds with strict rim containment and rolling friction */
  private updatePhysicalSeeds(dt: number) {
    const subDt = Math.min(0.033, dt);
    const maxContainmentRadius = 1.68; // Hard rim boundary: seeds never escape

    for (let i = this.physicalSeeds.length - 1; i >= 0; i--) {
      const seed = this.physicalSeeds[i];

      // Eaten seeds shrink into mouth and despawn
      if (seed.isEaten) {
        seed.eatScale = Math.max(0, seed.eatScale - subDt * 5.5);
        seed.mesh.scale.setScalar(seed.eatScale);
        if (seed.eatScale <= 0) {
          this.threeScene.remove(seed.mesh);
          this.physicalSeeds.splice(i, 1);
          this.updateSeedCounter();
        }
        continue;
      }

      // Interaction with Bird Feet / Actions wakes nearby seeds
      for (const v of this.visitors) {
        if (!v.isHopping && !v.mouthOpen) continue;
        const birdPos = v.model.group.position;
        const dFoot = birdPos.distanceTo(seed.pos);
        if (dFoot < 0.28) {
          const kx = (seed.pos.x - birdPos.x) / (dFoot + 1e-3);
          const kz = (seed.pos.z - birdPos.z) / (dFoot + 1e-3);
          seed.vel.x = Math.max(-0.4, Math.min(0.4, seed.vel.x + kx * 0.25));
          seed.vel.z = Math.max(-0.4, Math.min(0.4, seed.vel.z + kz * 0.25));
          seed.vel.y = Math.min(0.2, seed.vel.y + 0.12);
        }
      }

      const floorY = this.getBowlSurfaceHeight(seed.pos.x, seed.pos.z) + seed.radius;
      const isSleeping =
        seed.pos.y <= floorY + 0.004 &&
        seed.vel.x * seed.vel.x + seed.vel.y * seed.vel.y + seed.vel.z * seed.vel.z < 0.0005;
      if (isSleeping) continue;

      // 1. Gravity & Air Drag
      seed.vel.y += -9.8 * subDt;
      seed.vel.x *= 1.0 - 0.45 * subDt;
      seed.vel.z *= 1.0 - 0.45 * subDt;

      // 2. Position Integration
      seed.pos.addScaledVector(seed.vel, subDt);
      seed.rot.x += seed.rotVel.x * subDt;
      seed.rot.y += seed.rotVel.y * subDt;
      seed.rot.z += seed.rotVel.z * subDt;

      // 3. Collision with Parabolic Dish Floor
      const dx = seed.pos.x - this.bowlCenter.x;
      const dz = seed.pos.z - this.bowlCenter.z;
      const r = Math.hypot(dx, dz);
      const newFloorY = this.getBowlSurfaceHeight(seed.pos.x, seed.pos.z) + seed.radius;

      if (seed.pos.y <= newFloorY) {
        seed.pos.y = newFloorY;
        seed.vel.x *= Math.max(0, 1.0 - 11.0 * subDt);
        seed.vel.z *= Math.max(0, 1.0 - 11.0 * subDt);
        seed.rotVel.multiplyScalar(Math.max(0, 1.0 - 12.0 * subDt));

        if (r > 1.38) {
          seed.vel.x -= (dx / (r + 1e-4)) * ((r - 1.38) * 1.4) * subDt;
          seed.vel.z -= (dz / (r + 1e-4)) * ((r - 1.38) * 1.4) * subDt;
        } else if (Math.hypot(seed.vel.x, seed.vel.z) < 0.08) {
          seed.vel.x = 0;
          seed.vel.z = 0;
        }

        if (seed.vel.y < 0) {
          seed.vel.y = Math.abs(seed.vel.y) < 0.12 ? 0 : -seed.vel.y * 0.16;
        }
      }

      // 4. Strict Impenetrable Rim Containment
      if (r > maxContainmentRadius) {
        seed.pos.x = this.bowlCenter.x + (dx / r) * maxContainmentRadius;
        seed.pos.z = this.bowlCenter.z + (dz / r) * maxContainmentRadius;
        const vDotR = seed.vel.x * (dx / r) + seed.vel.z * (dz / r);
        if (vDotR > 0) {
          seed.vel.x -= (dx / r) * vDotR * 1.6;
          seed.vel.z -= (dz / r) * vDotR * 1.6;
        }
        seed.vel.x *= 0.5;
        seed.vel.z *= 0.5;
      }

      // 5. Seed-to-seed soft separation for moving seeds
      for (let j = i - 1; j >= Math.max(0, i - 10); j--) {
        const sB = this.physicalSeeds[j];
        if (sB.isEaten) continue;
        const sDistSq = seed.pos.distanceToSquared(sB.pos);
        const minD = seed.radius + sB.radius;
        if (sDistSq < minD * minD && sDistSq > 1e-6) {
          const sDist = Math.sqrt(sDistSq);
          const overlap = (minD - sDist) * 0.5;
          const sepX = ((seed.pos.x - sB.pos.x) / sDist) * overlap;
          const sepZ = ((seed.pos.z - sB.pos.z) / sDist) * overlap;
          seed.pos.x += sepX;
          seed.pos.z += sepZ;
          sB.pos.x -= sepX;
          sB.pos.z -= sepZ;
          sB.mesh.position.copy(sB.pos);
        }
      }

      seed.mesh.position.copy(seed.pos);
      seed.mesh.rotation.copy(seed.rot);
    }
  }

  /** Check for friendly chill interactions between birds in close proximity */
  private checkFriendlyInteractions() {
    for (let i = 0; i < this.visitors.length; i++) {
      for (let j = i + 1; j < this.visitors.length; j++) {
        const vA = this.visitors[i];
        const vB = this.visitors[j];

        if (vA.state === 'flying_in' || vA.state === 'flying_out') continue;
        if (vB.state === 'flying_in' || vB.state === 'flying_out') continue;

        const dist = vA.model.group.position.distanceTo(vB.model.group.position);
        if (dist < 0.70) {
          // Birds are peacefully sharing the bowl
          if (Math.random() < 0.035 && vA.state !== 'pecking' && vB.state !== 'pecking') {
            this.triggerFriendlyGreeting(vA, vB);
          }
        }
      }
    }
  }

  /** Updates single bird visitor behavior, springs, and feeding physics */
  private updateSingleVisitor(v: FeederVisitor, dt: number) {
    v.elapsedFeed += dt;

    // ----------------------------------------------------
    // STATE: FLYING IN
    // ----------------------------------------------------
    if (v.state === 'flying_in') {
      v.flightProgress = Math.min(1.0, v.flightProgress + dt / v.flightDuration);
      const rawT = v.flightProgress;
      // Smooth landing deceleration
      const t = 1 - Math.pow(1 - rawT, 2.2);

      const inv = 1 - t;
      const curX = inv * inv * v.flightStart.x + 2 * inv * t * v.flightControl.x + t * t * v.flightTarget.x;
      const curY = inv * inv * v.flightStart.y + 2 * inv * t * v.flightControl.y + t * t * v.flightTarget.y;
      const curZ = inv * inv * v.flightStart.z + 2 * inv * t * v.flightControl.z + t * t * v.flightTarget.z;

      const prevX = v.model.group.position.x;
      const prevY = v.model.group.position.y;
      const prevZ = v.model.group.position.z;
      const stepVx = (curX - prevX) / Math.max(0.008, dt);
      const stepVy = (curY - prevY) / Math.max(0.008, dt);
      const stepVz = (curZ - prevZ) / Math.max(0.008, dt);

      v.model.group.position.set(curX, curY, curZ);
      v.isFlying = true;
      v.vx = stepVx;
      v.vy = stepVy;
      if (Math.hypot(stepVx, stepVz) > 0.25) {
        v.dir = stepVx >= 0 ? 1 : -1;
        v.yaw = Math.atan2(-stepVz, stepVx);
      }

      if (rawT >= 1.0) {
        v.state = 'perched';
        v.isFlying = false;
        v.yaw = v.slot.yaw;
        v.dir = v.slot.dir;
        v.timer = 0.35 + Math.random() * 0.45;
        playSpeciesBirdSound(v.speciesKey, 0.42);
      }
    }

    // ----------------------------------------------------
    // STATE: PERCHED (Resting / Surveying Seeds)
    // ----------------------------------------------------
    else if (v.state === 'perched') {
      v.isFlying = false;
      v.isHopping = false;
      v.eatApproach = 0;
      v.mouthOpen = false;
      v.model.group.position.copy(v.slot.pos);
      v.model.group.rotation.set(0, 0, 0);
      v.yaw = v.slot.yaw;
      v.dir = v.slot.dir;

      if (v.elapsedFeed >= v.feedDuration && v.totalPecksDone >= 4) {
        this.startDeparture(v);
        return;
      }

      v.timer -= dt;
      if (v.timer <= 0) {
        const roll = Math.random();
        if (roll < 0.45) {
          // Search for a real physical seed to eat from the rim
          const seed = this.findNearestPhysicalSeed(v.model.group.position, 1.25);
          if (seed) {
            this.startPeckAtSeed(v, seed);
          } else {
            // No seeds within reach from rim: hop down INSIDE the bowl!
            this.startBowlHop(v);
          }
        } else if (roll < 0.78) {
          // Hop down inside the bowl to feast among the seeds!
          this.startBowlHop(v);
        } else if (roll < 0.90) {
          v.state = 'vigilant';
          v.timer = 0.8 + Math.random() * 0.6;
        } else {
          v.state = 'chirping';
          v.timer = 0.8;
          v.model.trigger('chirp');
          v.isSinging = true;
          playSpeciesBirdSound(v.speciesKey, 0.45);
          this.spawnChirpNotes(v);
        }
      }
    }

    // ----------------------------------------------------
    // STATE: BOWL HOPPING (Skipping & hopping inside the big bowl!)
    // ----------------------------------------------------
    else if (v.state === 'bowl_hopping') {
      v.isFlying = false;
      v.eatApproach = 0;

      v.hopProgress = Math.min(1.0, v.hopProgress + dt / v.hopDuration);
      const t = v.hopProgress;

      // Parabolic hop arc
      const curX = THREE.MathUtils.lerp(v.hopStart.x, v.hopTarget.x, t);
      const curZ = THREE.MathUtils.lerp(v.hopStart.z, v.hopTarget.z, t);
      const baseFloorY = this.getBowlSurfaceHeight(curX, curZ);
      const hopAir = Math.sin(t * Math.PI) * 0.24;
      const curY = baseFloorY + hopAir;

      v.model.group.position.set(curX, curY, curZ);
      v.isHopping = true;
      v.hopPhase = t;

      if (t >= 1.0) {
        // Landed inside bowl!
        v.isHopping = false;
        v.isInsideBowl = true;

        // Landing scatter impulse on seeds directly beneath feet
        this.scatterSeedsAtPoint(v.model.group.position, 0.4, 0.9);

        // Decide next action inside bowl
        const roll = Math.random();
        if (roll < 0.70) {
          // Eat nearby seeds!
          const seed = this.findNearestPhysicalSeed(v.model.group.position, 0.7);
          if (seed) {
            this.startPeckAtSeed(v, seed);
          } else {
            v.timer = 0.4;
            v.state = 'bowl_hopping';
            this.startBowlHop(v);
          }
        } else if (roll < 0.88) {
          // Do another cute sparrow skip!
          v.timer = 0.25;
          this.startBowlHop(v);
        } else {
          // Hop back up onto the rim
          this.returnToRimSlot(v);
        }
      }
    }

    // ----------------------------------------------------
    // STATE: PECKING (Actively eating a real physical seed!)
    // ----------------------------------------------------
    else if (v.state === 'pecking') {
      v.isFlying = false;
      v.isHopping = false;

      // Each peck cycle takes ~0.45s
      v.peckPhase += dt * 2.2;

      if (v.peckPhase < 0.5) {
        // Leaning and lunging down to grab the seed
        const p = v.peckPhase / 0.5;
        v.eatApproach = p;
        v.mouthOpen = p > 0.35;
        v.justAte = false;

        if (v.targetSeed && !v.targetSeed.isEaten) {
          // Point beak toward target seed
          const dx = v.targetSeed.pos.x - v.model.group.position.x;
          const dz = v.targetSeed.pos.z - v.model.group.position.z;
          v.yaw = Math.atan2(-dz, dx);
          v.dir = dx >= 0 ? 1 : -1;
        }
      } else if (v.peckPhase < 1.0) {
        // Lifting head up, swallowing seed!
        const p = (v.peckPhase - 0.5) / 0.5;
        v.eatApproach = 1.0 - p;
        v.mouthOpen = false;

        if (!v.justAte) {
          v.justAte = true;
          v.totalPecksDone++;
          playBirdEatSound();

          // Consume the physical seed!
          if (v.targetSeed && !v.targetSeed.isEaten) {
            v.targetSeed.isEaten = true;
            this.spawnSeedCrumbs(v);
            this.scatterSeedsAtPoint(v.targetSeed.pos, 0.25, 0.6);
          }
        }
      } else {
        // Peck finished: bird enjoys its meal and rests leisurely!
        v.peckCyclesRemaining = 0;
        v.peckPhase = 0;
        v.justAte = false;
        v.targetSeed = undefined;
        v.state = 'chilling';
        v.timer = 2.4 + Math.random() * 2.6;
        if (Math.random() < 0.40) {
          playBirdChirpSound('peep', 0.4);
        }
      }
    }

    // ----------------------------------------------------
    // STATE: CHILLING (Peaceful lounge, gentle head tilts, enjoying seeds)
    // ----------------------------------------------------
    else if (v.state === 'chilling') {
      v.isFlying = false;
      v.isHopping = false;
      v.eatApproach = 0;
      v.mouthOpen = false;
      v.timer -= dt;

      // Soft head tilt or curious look around
      if (Math.random() < 0.015) {
        v.yaw = (v.yaw ?? 0) + (Math.random() - 0.5) * 0.35;
      }

      if (v.timer <= 0) {
        if (v.elapsedFeed >= v.feedDuration && v.totalPecksDone >= 3) {
          this.startDeparture(v);
          return;
        }

        if (v.isInsideBowl) {
          const roll = Math.random();
          if (roll < 0.55) {
            // Find another seed to eat leisurely
            const seed = this.findNearestPhysicalSeed(v.model.group.position, 0.85);
            if (seed) {
              this.startPeckAtSeed(v, seed);
            } else {
              this.startBowlHop(v);
            }
          } else if (roll < 0.82) {
            // Hop to another spot inside the bowl
            this.startBowlHop(v);
          } else {
            // Hop back up onto the rim
            this.returnToRimSlot(v);
          }
        } else {
          const roll = Math.random();
          if (roll < 0.50) {
            const seed = this.findNearestPhysicalSeed(v.model.group.position, 1.25);
            if (seed) {
              this.startPeckAtSeed(v, seed);
            } else {
              this.startBowlHop(v);
            }
          } else if (roll < 0.78) {
            this.startBowlHop(v);
          } else {
            v.state = 'perched';
            v.timer = 0.8 + Math.random() * 1.2;
          }
        }
      }
    }

    // ----------------------------------------------------
    // STATE: VIGILANT
    // ----------------------------------------------------
    else if (v.state === 'vigilant') {
      v.timer -= dt;
      v.isHopping = false;
      v.yaw = v.slot.dir === 1 ? -Math.PI * 0.78 : -Math.PI * 0.22;

      if (v.timer <= 0) {
        v.yaw = v.slot.yaw;
        v.dir = v.slot.dir;
        v.state = 'perched';
        v.timer = 0.4 + Math.random() * 0.6;
      }
    }

    // ----------------------------------------------------
    // STATE: CHIRPING
    // ----------------------------------------------------
    else if (v.state === 'chirping') {
      v.timer -= dt;
      if (v.timer <= 0) {
        v.isSinging = false;
        v.state = 'perched';
        v.timer = 0.4 + Math.random() * 0.6;
      }
    }

    // ----------------------------------------------------
    // STATE: FLYING OUT (Departure)
    // ----------------------------------------------------
    else if (v.state === 'flying_out') {
      v.flightProgress = Math.min(1.0, v.flightProgress + dt / v.flightDuration);
      // Smooth takeoff acceleration
      const t = v.flightProgress * v.flightProgress;

      const inv = 1 - t;
      const curX = inv * inv * v.flightStart.x + 2 * inv * t * v.flightControl.x + t * t * v.flightTarget.x;
      const curY = inv * inv * v.flightStart.y + 2 * inv * t * v.flightControl.y + t * t * v.flightTarget.y;
      const curZ = inv * inv * v.flightStart.z + 2 * inv * t * v.flightControl.z + t * t * v.flightTarget.z;

      const prevX = v.model.group.position.x;
      const prevY = v.model.group.position.y;
      const prevZ = v.model.group.position.z;
      const stepVx = (curX - prevX) / Math.max(0.008, dt);
      const stepVy = (curY - prevY) / Math.max(0.008, dt);
      const stepVz = (curZ - prevZ) / Math.max(0.008, dt);

      v.model.group.position.set(curX, curY, curZ);
      v.isFlying = true;
      v.vx = stepVx;
      v.vy = stepVy;
      if (Math.hypot(stepVx, stepVz) > 0.15) {
        v.dir = stepVx >= 0 ? 1 : -1;
        v.yaw = Math.atan2(-stepVz, stepVx);
      }
    }

    // Update 2D click zone position
    if (v.hitZone && v.state !== 'flying_out') {
      const scr = this.worldToScreen(v.model.group.position);
      v.hitZone.setPosition(scr.x, scr.y - 15);
    }

    // Synchronize 3D model springs, bones, and channels
    v.model.syncFromGame(
      {
        dir: v.dir,
        yaw: v.yaw,
        isFlying: v.isFlying,
        isHopping: v.isHopping,
        hopPhase: v.hopPhase,
        vx: v.vx,
        vy: v.vy,
        eatApproach: v.eatApproach,
        mouthOpen: v.mouthOpen,
        justAte: v.justAte,
        isSinging: v.isSinging,
        flatFeet: !v.isFlying,
        stage: v.stage,
      } as any,
      dt
    );
  }

  /** Initiates an active peck targeted directly at a real physical seed */
  private startPeckAtSeed(v: FeederVisitor, seed: PhysicalSeed) {
    v.targetSeed = seed;
    v.state = 'pecking';
    v.peckPhase = 0;
    v.peckCyclesRemaining = 1;
    v.eatApproach = 0;
    v.mouthOpen = false;
    v.justAte = false;
  }

  /** Initiates a cute sparrow hop down inside the big seed bowl */
  private startBowlHop(v: FeederVisitor) {
    v.state = 'bowl_hopping';
    v.isHopping = true;
    v.hopProgress = 0;
    v.hopDuration = 0.34 + Math.random() * 0.12;
    v.hopStart.copy(v.model.group.position);

    // Pick target spot inside the bowl floor (radius 0.2 to 1.35 from center) avoiding other birds
    let hx = 0;
    let hz = this.bowlCenter.z;
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 0.22 + Math.random() * 1.15;
      const cx = Math.cos(ang) * r;
      const cz = this.bowlCenter.z + Math.sin(ang) * r;
      const tooClose = this.visitors.some(
        (other) => other !== v && other.state !== 'flying_out' && Math.hypot(other.model.group.position.x - cx, other.model.group.position.z - cz) < 0.85
      );
      hx = cx;
      hz = cz;
      if (!tooClose) break;
    }
    const hy = this.getBowlSurfaceHeight(hx, hz);

    v.hopTarget.set(hx, hy, hz);

    // Turn toward hop direction
    const dx = hx - v.hopStart.x;
    const dz = hz - v.hopStart.z;
    v.yaw = Math.atan2(-dz, dx);
    v.dir = dx >= 0 ? 1 : -1;
  }

  /** Hops back up onto the rim from inside the bowl */
  private returnToRimSlot(v: FeederVisitor) {
    v.state = 'bowl_hopping';
    v.isHopping = true;
    v.hopProgress = 0;
    v.hopDuration = 0.42;
    v.hopStart.copy(v.model.group.position);
    v.hopTarget.copy(v.slot.pos);

    const dx = v.slot.pos.x - v.hopStart.x;
    const dz = v.slot.pos.z - v.hopStart.z;
    v.yaw = Math.atan2(-dz, dx);
    v.dir = dx >= 0 ? 1 : -1;
  }

  /** Scatters loose seeds around a given point with a very soft nudge */
  private scatterSeedsAtPoint(pt: THREE.Vector3, radius: number, impulse: number) {
    for (const s of this.physicalSeeds) {
      if (s.isEaten) continue;
      const d = s.pos.distanceTo(pt);
      if (d < radius) {
        const dx = (s.pos.x - pt.x) / (d + 1e-4);
        const dz = (s.pos.z - pt.z) / (d + 1e-4);
        s.vel.x += dx * (impulse * 0.22);
        s.vel.z += dz * (impulse * 0.22);
        s.vel.y += 0.05;
      }
    }
  }

  /** Begins flight departure when bird is full and satisfied */
  private startDeparture(v: FeederVisitor) {
    v.state = 'flying_out';
    v.flightProgress = 0;
    v.flightDuration = 0.95 + Math.random() * 0.3;

    v.flightStart = v.model.group.position.clone();
    const exitRight = v.slot.dir === 1 ? Math.random() < 0.3 : Math.random() < 0.7;
    const exitX = exitRight ? 5.2 : -5.2;
    const exitY = 3.2 + Math.random() * 0.8;
    const exitZ = -2.5;

    v.flightTarget = new THREE.Vector3(exitX, exitY, exitZ);
    v.flightControl = new THREE.Vector3(
      (v.flightStart.x + exitX) * 0.5,
      v.flightStart.y + 1.2,
      (v.flightStart.z + exitZ) * 0.5
    );
  }

  /** Spawns flying seed crumb particles when bird munches a seed */
  private spawnSeedCrumbs(v: FeederVisitor) {
    const pt = this.worldToScreen(v.model.group.position);
    const bx = pt.x + v.dir * 22;
    const by = pt.y + 16;

    const colors = [0xfef08a, 0xfde047, 0xef4444, 0x27272a, 0xd97706];
    for (let i = 0; i < 6; i++) {
      const col = colors[Math.floor(Math.random() * colors.length)];
      const crumb = this.scene.add.circle(bx, by, 1.8 + Math.random() * 1.5, col);

      const vx = (Math.random() - 0.5) * 55;
      const vy = -20 - Math.random() * 30;

      this.scene.tweens.add({
        targets: crumb,
        x: crumb.x + vx,
        y: crumb.y + vy + 18,
        alpha: 0,
        duration: 350 + Math.random() * 180,
        ease: 'Quad.easeOut',
        onComplete: () => crumb.destroy(),
      });
    }
  }

  /** Spawns musical note particles when bird sings */
  private spawnChirpNotes(v: FeederVisitor) {
    const pt = this.worldToScreen(v.model.group.position);
    const noteChar = Math.random() < 0.5 ? '♪' : '♫';
    const note = this.scene.add.text(pt.x + v.dir * 12, pt.y - 28, noteChar, {
      fontFamily: FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#fef08a',
      stroke: '#0f172a',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.scene.tweens.add({
      targets: note,
      y: pt.y - 65,
      x: note.x + (Math.random() - 0.5) * 25,
      alpha: 0,
      duration: 800,
      ease: 'Quad.easeOut',
      onComplete: () => note.destroy(),
    });
  }

  private updateStatusText() {
    if (!this.statusLabel || this.isDestroyed) return;

    const active = this.visitors.filter((v) => v.state !== 'flying_out');
    if (active.length === 0) {
      this.statusLabel.setText('SCANNING FOR BIRDS...').setColor('#94a3b8');
    } else if (active.length === 1) {
      this.statusLabel.setText(`🎯 VISITOR: ${active[0].speciesName}`).setColor('#fef08a');
    } else {
      const allSame = active.every((v) => v.speciesKey === active[0].speciesKey);
      if (allSame) {
        this.statusLabel
          .setText(`🎯 FLOCK: ${active.length} ${active[0].speciesName}s`)
          .setColor('#86efac');
      } else {
        this.statusLabel
          .setText(`🎯 FLOCK: ${active.length} Friends at Feeder`)
          .setColor('#86efac');
      }
    }
  }

  /** Cleans up 3D meshes, textures, and interactive zones on view change */
  public destroy() {
    this.isDestroyed = true;

    for (const v of this.visitors) {
      v.hitZone?.destroy();
      this.threeScene.remove(v.model.group);
    }
    this.visitors = [];

    for (const s of this.physicalSeeds) {
      this.threeScene.remove(s.mesh);
    }
    this.physicalSeeds = [];

    this.interactiveZone?.destroy();
    this.displayImage?.destroy();
    this.container?.destroy();

    (this.threeScene.background as THREE.Texture | null)?.dispose();
    this.threeScene.background = null;
    this.threeScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}
