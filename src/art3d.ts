import Phaser from 'phaser';
import * as THREE from 'three';
import {
  Songbird3D,
  buildCrown3D,
  buildEgg3D,
  buildFeather3D,
  buildFood3D,
  buildGem3D,
  buildNest3D,
  buildOrchidMoth3D,
  buildPearl3D,
  buildSunAmber3D,
  buildTwig,
} from './bird3d';
import { createCreature, computeVisibleBox3 } from './ShopHabitat3D';
import { AerialPredator3D, AerialPredatorKind } from './aerialPredators3d';
import { ProwlingCat3D } from './cat3d';
import { TreeViper3D } from './snake3d';
import { Spider3D } from './spider3d';
import { Weasel3D } from './weasel3d';
import { Bear3D } from './bear3d';
import { Badger3D } from './badger3d';
import { Vulture3D } from './vulture3d';
import { Scarab3D } from './scarab3d';
import { Titanoraptor3D } from './titanoraptor3d';
import { PETS } from './data';
import { Mantis3D } from './mantis3d';
import { Chameleon3D } from './chameleon3d';
import { HornedFrog3D } from './hornedFrog3d';
import { TreeMonitor3D } from './treeMonitor3d';
import { CinderGecko3D } from './cinderGecko3d';
import { SugarGlider3D } from './sugarGlider3d';

let bakedOnce = false;
const bakedCanvases = new Map<string, HTMLCanvasElement>();

function buildProgressiveSanctuaryEgg3D(filledPieces: number): THREE.Group {
  const grp = new THREE.Group();

  // Dark bronze & mahogany Sanctuary Rescue Cage base & domed bars (high contrast on cream shop buttons!)
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x29180d, metalness: 0.72, roughness: 0.32 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 });

  const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.14, 24), ironMat);
  basePlinth.position.y = -0.44;
  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 10, 28), brassMat);
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = -0.37;
  grp.add(basePlinth, baseRim);

  // 4 arched sanctuary cage ribs meeting at a top brass ring
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.026, 8, 24, Math.PI),
      filledPieces >= 3 ? brassMat : ironMat
    );
    rib.position.y = -0.37;
    rib.rotation.y = (i / 4) * Math.PI;
    if (filledPieces < 3) grp.add(rib);
  }
  if (filledPieces < 3) {
    const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 8, 18), brassMat);
    topLoop.position.y = 0.56;
    grp.add(topLoop);
  }

  // Deep slate-indigo inner egg silhouette so empty space reads unmistakably at 0/3, 1/3, and 2/3!
  const shellGeo = new THREE.SphereGeometry(0.38, 24, 20);
  shellGeo.scale(0.84, 1.18, 0.84);
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.72,
    roughness: 0.35,
    metalness: 0.2,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.position.y = 0.04;
  grp.add(shellMesh);

  // Progressive radiant golden-emerald fill from bottom upward (1/3 -> 2/3 -> 3/3)!
  if (filledPieces > 0) {
    const frac = Math.min(1, filledPieces / 3);
    const thetaLen = Math.PI * frac;
    const thetaStart = Math.PI - thetaLen;
    const fillGeo = new THREE.SphereGeometry(0.395, 28, 20, 0, Math.PI * 2, thetaStart, thetaLen);
    fillGeo.scale(0.85, 1.19, 0.85);
    const fillMat = new THREE.MeshStandardMaterial({
      color: filledPieces >= 3 ? 0xfde047 : filledPieces === 2 ? 0xf59e0b : 0x38bdf8,
      emissive: filledPieces >= 3 ? 0xf59e0b : filledPieces === 2 ? 0xd97706 : 0x0284c7,
      emissiveIntensity: filledPieces >= 3 ? 0.65 : 0.42,
      roughness: 0.24,
      metalness: 0.35,
      side: THREE.DoubleSide,
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.position.y = 0.04;
    grp.add(fillMesh);

    if (filledPieces < 3) {
      const seamTheta = thetaStart;
      const ringY = 0.04 + Math.cos(seamTheta) * 0.395 * 1.19;
      const ringR = Math.sin(seamTheta) * 0.395 * 0.85;
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(0.05, ringR), 0.03, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      seam.rotation.x = Math.PI / 2;
      seam.position.y = ringY;
      grp.add(seam);
    } else {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.036, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      halo.position.y = 0.08;
      grp.add(halo);
    }
  }

  return grp;
}

function bakeFramedObject(
  stageRoot: THREE.Group,
  obj: THREE.Object3D,
  key: string,
  w: number,
  h: number,
  captureToKey: (key: string, w: number, h: number, camPos: [number, number, number], lookAt: [number, number, number]) => void,
  yaw = -0.52,
  pitch = 0.08
) {
  while (stageRoot.children.length > 0) stageRoot.remove(stageRoot.children[0]);
  const holder = new THREE.Group();
  holder.rotation.set(pitch, yaw, 0);
  holder.add(obj);
  stageRoot.add(holder);
  stageRoot.updateMatrixWorld(true);

  const box = computeVisibleBox3(holder);
  const center = new THREE.Vector3();
  const dims = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(dims);
  const maxDim = Math.max(0.25, dims.x, dims.y, dims.z);
  const fit = 1.45 / maxDim;
  holder.scale.setScalar(fit);
  holder.position.set(-center.x * fit, -center.y * fit, -center.z * fit);

  captureToKey(key, w, h, [0, 0.22, 3.6], [0, 0, 0]);
}

function bakeAllCanvases() {
  if (bakedOnce) return;
  bakedOnce = true;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    return;
  }

  renderer.setSize(160, 160, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeef8ff, 0x7a6542, 1.3));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.9);
  sun.position.set(-4, 8, 7);
  sun.castShadow = false;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xc2dcff, 0.95);
  fill.position.set(6, 3, 5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xa8e4ff, 1.45);
  rim.position.set(3, 5, -6);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  const captureToKey = (
    key: string,
    w: number,
    h: number,
    camPos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.position.set(...camPos);
    camera.lookAt(...lookAt);
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d')!;
    ctx.drawImage(renderer.domElement, 0, 0, w, h);
    bakedCanvases.set(key, cv);
  };

  const clearStage = () => {
    while (stageRoot.children.length > 0) {
      stageRoot.remove(stageRoot.children[0]);
    }
  };

  // 1. Bake 3D Bird Portraits for Shop Icons, Feed Minimenu, and Logbook
  const speciesList = [
    'sparrow',
    'canary',
    'mama',
    'nightingale',
    'piranha_finch',
    'falcon',
    'forest_falcon',
    'tree_creeper',
    'infiltrator',
    'phoenix',
    'owl',
    'toucan',
    'hummingbird',
    'pelican',
    'penguin',
    'hawk',
    'crow',
    'vulture',
    'bat',
    'wyvern',
  ];

  for (const sp of speciesList) {
    clearStage();
    const bird = new Songbird3D({ props: false, species: sp, stage: 0 });
    bird.autoplay = false;
    stageRoot.add(bird.group);
    for (const st of [0, 1, 2]) {
      bird.syncFromGame(
        {
          dir: 1,
          isFlying: false,
          stage: st,
          mouthOpen: sp === 'piranha_finch' || sp === 'hawk' || sp === 'wyvern',
        },
        0.05
      );
      const sz = st === 0 ? 72 : st === 1 ? 82 : 96;
      captureToKey(`bird_${sp}_${st}`, sz, sz, [1.8, 2.35, 9.2], [0.1, 1.55, 0]);
      if (st === 2) {
        captureToKey(`bird_${sp}`, 96, 96, [1.8, 2.35, 9.2], [0.1, 1.55, 0]);
      }
      bird.syncFromGame({ dir: -1, isFlying: false, stage: st }, 0.08);
      captureToKey(`bird_${sp}_${st}_turn`, sz, sz, [0.0, 2.35, 9.4], [0.0, 1.55, 0]);
    }
  }

  // 2. Bake ALL 3D Companion Pet Portraits (every pet in PETS + bonus critters!)
  const allPetKeys = new Set<string>([
    ...PETS.map((p) => p.key),
    'cinder_gecko',
    'sugar_glider',
    'tree_monitor',
  ]);
  for (const pKey of allPetKeys) {
    try {
      const c = createCreature(
        { x: 0, y: 0, w: 96, h: 96, kind: 'woodland_hutch', speciesKey: pKey, isBird: false },
        { vx: 28, vy: 0, flying: false }
      );
      c.tick(0.05, 0.05);
      bakeFramedObject(stageRoot, c.group, `pet_${pKey}`, 92, 92, captureToKey, -0.52, 0.06);
    } catch {
      // Fallback ignored if creature missing
    }
  }

  // 3. Bake ALL 3D Enemy Portraits (Logbook & UI)
  const aerialEnemies: [string, AerialPredatorKind][] = [
    ['enemy_bat', 'bat'],
    ['enemy_hawk', 'hawk'],
    ['enemy_crow', 'crow'],
    ['enemy_wyvern', 'wyvern'],
    ['enemy_bombardier', 'bombardier'],
  ];
  for (const [texKey, kind] of aerialEnemies) {
    const m = new AerialPredator3D(kind);
    m.syncFromGame({ dir: 1, vx: 20, vy: 0, isDiving: false }, 0.05);
    bakeFramedObject(stageRoot, m.group, texKey, 96, 96, captureToKey, -0.35, 0.08);
  }
  bakeFramedObject(stageRoot, new ProwlingCat3D({ props: false }).group, 'enemy_cat', 96, 96, captureToKey, -0.5, 0.08);
  bakeFramedObject(stageRoot, new TreeViper3D({ props: false }).group, 'enemy_snake', 96, 96, captureToKey, -0.45, 0.12);
  bakeFramedObject(stageRoot, new Spider3D({ palette: 'weaver' }).group, 'enemy_spider', 96, 96, captureToKey, -0.45, 0.22);
  bakeFramedObject(stageRoot, new Weasel3D().group, 'enemy_weasel', 96, 96, captureToKey, -0.5, 0.08);
  bakeFramedObject(stageRoot, new Badger3D().group, 'enemy_raccoon', 96, 96, captureToKey, -0.5, 0.08);
  bakeFramedObject(stageRoot, new Bear3D({ palette: 'black_bear' }).group, 'enemy_glutton', 96, 96, captureToKey, -0.45, 0.08);
  bakeFramedObject(stageRoot, new Vulture3D().group, 'enemy_vulture_active', 96, 96, captureToKey, -0.45, 0.08);
  bakeFramedObject(stageRoot, new Scarab3D().group, 'enemy_scarab', 96, 96, captureToKey, -0.45, 0.18);
  bakeFramedObject(stageRoot, new Titanoraptor3D().group, 'master_trophy', 96, 96, captureToKey, -0.42, 0.08);

  // 4. Bake 3D Woven Twig Nests (stages 1..6)
  for (let st = 1; st <= 6; st++) {
    clearStage();
    const nest = buildNest3D(st);
    stageRoot.add(nest);
    captureToKey(`nest_stage_${st}`, 96, 56, [0, 1.85, 5.2], [0, -0.05, 0]);
  }

  // 5. Bake 3D Eggs (standard, golden, AND 4-Stage Progressive Rescue Sanctuary Egg!)
  clearStage();
  stageRoot.add(buildEgg3D(false, false));
  captureToKey('egg', 48, 56, [0.4, 0.75, 3.2], [0, 0.35, 0]);

  clearStage();
  stageRoot.add(buildEgg3D(true, false));
  captureToKey('goldegg', 48, 56, [0.4, 0.75, 3.2], [0, 0.35, 0]);

  for (let p = 0; p <= 3; p++) {
    clearStage();
    const progEgg = buildProgressiveSanctuaryEgg3D(p);
    stageRoot.add(progEgg);
    captureToKey(`egg_stage_${p}`, 72, 76, [0.35, 0.45, 2.85], [0, 0.04, 0]);
  }

  // 6. Bake 3D Food Items, Crumbs & Superfoods
  for (const ft of ['seed', 'corn', 'berry', 'cinder_acorn']) {
    clearStage();
    const food = buildFood3D(ft);
    stageRoot.add(food);
    captureToKey(ft, 44, 44, [0.3, 0.35, 1.85], [0, 0.02, 0]);
  }
  clearStage();
  const breadCrumb = buildFood3D('corn');
  stageRoot.add(breadCrumb);
  captureToKey('crumb', 44, 44, [0.3, 0.35, 1.85], [0, 0.02, 0]);

  clearStage();
  const grubBerry = buildFood3D('berry');
  stageRoot.add(grubBerry);
  captureToKey('grub_leaf', 44, 44, [0.3, 0.35, 1.85], [0, 0.02, 0]);
  captureToKey('grub_dandelion', 44, 44, [0.3, 0.35, 1.85], [0, 0.02, 0]);

  for (let cIdx = 0; cIdx < 6; cIdx++) {
    clearStage();
    const crumb = buildFood3D('seed');
    crumb.rotation.set(cIdx * 0.4, cIdx * 0.9, 0.2);
    stageRoot.add(crumb);
    captureToKey(`crumb_${cIdx}`, 32, 32, [0.3, 0.35, 1.85], [0, 0.02, 0]);
  }

  // 6b. Bake 3D Weapon Shop Icons (Slingshot, Bow, Rifle, Laser)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.28 });

  clearStage();
  const slingGrp = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.42, 10), woodMat);
  handle.position.y = -0.2;
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.38, 10), woodMat);
  forkL.position.set(-0.14, 0.12, 0);
  forkL.rotation.z = 0.48;
  const forkR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.38, 10), woodMat);
  forkR.position.set(0.14, 0.12, 0);
  forkR.rotation.z = -0.48;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8), bandMat);
  band.rotation.z = Math.PI / 2;
  band.position.set(0, 0.26, -0.04);
  slingGrp.add(handle, forkL, forkR, band);
  slingGrp.rotation.y = 0.35;
  stageRoot.add(slingGrp);
  captureToKey('weapon_slingshot', 52, 52, [0, 0.1, 2.15], [0, 0.02, 0]);

  clearStage();
  const bowGrp = new THREE.Group();
  const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 10, 24, Math.PI * 1.15), woodMat);
  bowArc.rotation.z = -Math.PI * 0.57;
  const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 8), bandMat);
  arrowShaft.rotation.z = -Math.PI / 2;
  const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 8), steelMat);
  arrowTip.rotation.z = -Math.PI / 2;
  arrowTip.position.x = 0.42;
  bowGrp.add(bowArc, arrowShaft, arrowTip);
  bowGrp.rotation.set(0.15, 0.28, 0.35);
  stageRoot.add(bowGrp);
  captureToKey('weapon_bow', 52, 52, [0, 0.1, 2.25], [0, 0, 0]);
  captureToKey('arrow', 48, 24, [0, 0.1, 2.25], [0, 0, 0]);

  clearStage();
  const rifleGrp = new THREE.Group();
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.1), woodMat);
  stock.position.set(-0.24, -0.06, 0);
  stock.rotation.z = 0.22;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 12), steelMat);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.set(0.14, 0.04, 0);
  rifleGrp.add(stock, barrel);
  rifleGrp.rotation.set(0.15, 0.3, 0.38);
  stageRoot.add(rifleGrp);
  captureToKey('weapon_rifle', 56, 52, [0, 0.1, 2.25], [0, 0, 0]);

  clearStage();
  const laserGrp = new THREE.Group();
  const lBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.16), steelMat);
  const lCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.58, 12),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 })
  );
  lCore.rotation.z = -Math.PI / 2;
  lCore.position.set(0.12, 0.02, 0);
  laserGrp.add(lBody, lCore);
  laserGrp.rotation.set(0.18, 0.35, 0.32);
  stageRoot.add(laserGrp);
  captureToKey('weapon_laser', 56, 52, [0, 0.1, 2.25], [0, 0, 0]);

  // 7. Bake REAL 3D Sculpted Feathers (for Bank counter & flying collectibles!)
  const bakeFeather = (key: string, c0: number, c1: number, acc: number) => {
    clearStage();
    const f = buildFeather3D(c0, c1, acc);
    // Tilt diagonally so the 3D shaft, curvature, and barbs read crisply in the Bank & mid-flight!
    f.rotation.set(0.22, 0.32, -0.52);
    stageRoot.add(f);
    captureToKey(key, 52, 52, [0, 0.15, 2.35], [0, 0, 0]);
  };
  bakeFeather('feather_silver', 0xe2e8f0, 0x64748b, 0xffffff);
  bakeFeather('coin_silver', 0xe2e8f0, 0x64748b, 0xffffff);
  bakeFeather('feather_gold', 0xffd700, 0xd97706, 0xfffbeb);
  bakeFeather('coin_gold', 0xffd700, 0xd97706, 0xfffbeb);
  bakeFeather('feather_peacock', 0x0284c7, 0x10b981, 0xfbbf24);
  bakeFeather('chest', 0x0284c7, 0x10b981, 0xfbbf24);
  bakeFeather('feather_phoenix', 0xb91c1c, 0xf97316, 0xfde047);

  // 8b. Bake remaining shop/HUD icons that were still flat 2D
  const bakeSafe = (key: string, w: number, h: number, make: () => THREE.Object3D, yaw = -0.5, pitch = 0.1) => {
    try {
      bakeFramedObject(stageRoot, make(), key, w, h, captureToKey, yaw, pitch);
    } catch {
      /* keep 2D fallback */
    }
  };
  bakeSafe('bird_mantis', 96, 96, () => new Mantis3D().group);
  bakeSafe('bird_chameleon', 96, 96, () => new Chameleon3D().group);
  bakeSafe('bird_horned_frog', 96, 96, () => new HornedFrog3D().group);
  bakeSafe('bird_tree_monitor', 96, 96, () => new TreeMonitor3D().group);
  bakeSafe('cinder_gecko_icon', 64, 64, () => new CinderGecko3D({ scale: 1 }).group);
  bakeSafe('sugar_glider_icon', 64, 64, () => new SugarGlider3D({ scale: 1 }).group);
  bakeSafe('drop_moth', 48, 48, () => buildOrchidMoth3D(), -0.25, 0.95);
  bakeSafe('drop_beetle', 48, 48, () => new Scarab3D().group, -0.45, 0.55);
  bakeSafe('drop_nectar', 42, 42, () => buildSunAmber3D(), -0.3, 0.2);
  bakeSafe('drop_pearl', 42, 42, () => buildPearl3D(), -0.3, 0.2);
  bakeSafe('gem_diamond', 44, 44, () => buildGem3D(0x00f0ff), -0.35, 0.22);

  clearStage();
  const sparkGrp = new THREE.Group();
  const sparkCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf97316, emissiveIntensity: 0.95, roughness: 0.18 })
  );
  const sparkHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.04, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  sparkHalo.rotation.set(0.6, 0.4, 0);
  sparkGrp.add(sparkCore, sparkHalo);
  stageRoot.add(sparkGrp);
  captureToKey('solar_spark_icon', 44, 44, [0, 0.15, 1.95], [0, 0, 0]);
  captureToKey('drop_solar_ember', 44, 44, [0, 0.15, 1.95], [0, 0, 0]);

  clearStage();
  const potionGrp = new THREE.Group();
  const flask = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.1 })
  );
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25 }));
  neck.position.y = 0.36;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }));
  cork.position.y = 0.55;
  potionGrp.add(flask, neck, cork);
  stageRoot.add(potionGrp);
  captureToKey('potion', 44, 52, [0.3, 0.3, 2.3], [0, 0.2, 0]);
  captureToKey('emporium_potion', 48, 54, [0.3, 0.3, 2.3], [0, 0.2, 0]);

  clearStage();
  const trophyGrp = new THREE.Group();
  const goldM = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.16, 0.42, 20), goldM);
  cup.position.y = 0.12;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10), goldM);
  stem.position.y = -0.18;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x4338ca, roughness: 0.5 }));
  base.position.y = -0.32;
  trophyGrp.add(cup, stem, base);
  stageRoot.add(trophyGrp);
  captureToKey('icon_trophy', 44, 44, [0.3, 0.3, 2.3], [0, 0, 0]);

  clearStage();
  const coinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 28), goldM);
  coinMesh.rotation.x = Math.PI / 2 - 0.5;
  coinMesh.rotation.z = 0.3;
  stageRoot.add(coinMesh);
  captureToKey('currency_dollar', 38, 38, [0, 0, 2.2], [0, 0, 0]);

  // 8. Bake 3D Gem, Crown, Twig, and 3D Combat Projectiles (Stick, Pebble, Arrow, Missile, Boulder)
  clearStage();
  stageRoot.add(buildGem3D(0x38bdf8));
  captureToKey('gem', 44, 44, [0.3, 0.4, 2.2], [0, 0, 0]);

  clearStage();
  stageRoot.add(buildCrown3D());
  captureToKey('crown', 44, 36, [0, 0.45, 2.1], [0, 0.08, 0]);

  clearStage();
  const twig = buildTwig();
  stageRoot.add(twig);
  captureToKey('sparrow_twig', 56, 32, [0, 0.5, 3.2], [0, 0, 0]);
  captureToKey('weapon_stick', 56, 32, [0, 0.5, 3.0], [0, 0, 0]);

  clearStage();
  const pebbleMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.75, metalness: 0.15 })
  );
  stageRoot.add(pebbleMesh);
  captureToKey('pebble', 28, 28, [0.2, 0.25, 1.5], [0, 0, 0]);

  clearStage();
  const boulderMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.45, 1),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, emissive: 0xf97316, emissiveIntensity: 0.65, roughness: 0.8 })
  );
  stageRoot.add(boulderMesh);
  captureToKey('boss_dino_boulder', 56, 56, [0.3, 0.3, 2.2], [0, 0, 0]);

  clearStage();
  const missileGrp = new THREE.Group();
  const mBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.72, 12),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 })
  );
  mBody.rotation.z = -Math.PI / 2;
  const mNose = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.4, roughness: 0.35 })
  );
  mNose.rotation.z = -Math.PI / 2;
  mNose.position.x = 0.5;
  missileGrp.add(mBody, mNose);
  stageRoot.add(missileGrp);
  captureToKey('homing_missile', 56, 36, [0, 0.25, 2.2], [0, 0, 0]);

  renderer.dispose();
}

/**
 * Uploads the studio-baked 3D Three.js canvases into Phaser's texture cache
 * so all UI buttons, shop icons, minimenus, and logbook portraits match the 3D art style.
 */
export function register3DTextures(scene: Phaser.Scene) {
  bakeAllCanvases();
  for (const [key, cv] of bakedCanvases.entries()) {
    if (scene.textures.exists(key)) {
      // Already registered with this exact baked 3D canvas -> skip (avoids per-scene GPU churn).
      const existing = scene.textures.get(key);
      if (existing?.source?.[0]?.image === cv) continue;
      // Otherwise it is a legacy 2D texture from art.ts: replace it with the 3D bake.
      scene.textures.remove(key);
    }
    scene.textures.addCanvas(key, cv);
  }
}
