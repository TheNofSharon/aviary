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
  buildTwig,
} from './bird3d';

let bakedOnce = false;
const bakedCanvases = new Map<string, HTMLCanvasElement>();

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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeef8ff, 0x7a6542, 1.25));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.9);
  sun.position.set(-4, 8, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xc2dcff, 0.9);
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
    for (const st of [0, 1, 2]) {
      clearStage();
      const bird = new Songbird3D({ props: false, species: sp, stage: st });
      bird.autoplay = false;
      bird.syncFromGame(
        {
          dir: 1,
          isFlying: false,
          stage: st,
          mouthOpen: sp === 'piranha_finch' || sp === 'hawk' || sp === 'wyvern',
        },
        0.05
      );
      stageRoot.add(bird.group);
      const sz = st === 0 ? 72 : st === 1 ? 82 : 96;
      captureToKey(`bird_${sp}_${st}`, sz, sz, [1.8, 2.35, 9.2], [0.1, 1.55, 0]);
      if (st === 2) {
        captureToKey(`bird_${sp}`, 96, 96, [1.8, 2.35, 9.2], [0.1, 1.55, 0]);
      }
      // Also frontal turn pose
      bird.syncFromGame({ dir: -1, isFlying: false, stage: st }, 0.08);
      captureToKey(`bird_${sp}_${st}_turn`, sz, sz, [0.0, 2.35, 9.4], [0.0, 1.55, 0]);
    }
  }

  // Pet bird portraits
  const petBirdMap: [string, string, number][] = [
    ['pet_mama', 'mama', 2],
    ['pet_owl', 'owl', 2],
    ['pet_hummingbird', 'hummingbird', 2],
    ['pet_magpie', 'crow', 2],
    ['pet_robin', 'sparrow', 1],
    ['pet_hen', 'mama', 2],
    ['pet_phoenix_chick', 'phoenix', 0],
    ['pet_woodpecker', 'piranha_finch', 1],
  ];
  for (const [texKey, sp, st] of petBirdMap) {
    clearStage();
    const bird = new Songbird3D({ props: false, species: sp, stage: st });
    bird.autoplay = false;
    bird.syncFromGame({ dir: 1, isFlying: sp === 'hummingbird', stage: st }, 0.05);
    stageRoot.add(bird.group);
    captureToKey(texKey, 84, 84, [1.8, 2.35, 9.2], [0.1, 1.55, 0]);
  }

  // 2. Bake 3D Woven Twig Nests (stages 1..6)
  for (let st = 1; st <= 6; st++) {
    clearStage();
    const nest = buildNest3D(st);
    stageRoot.add(nest);
    captureToKey(`nest_stage_${st}`, 96, 56, [0, 1.85, 5.2], [0, -0.05, 0]);
  }

  // 3. Bake 3D Eggs (standard & golden)
  clearStage();
  stageRoot.add(buildEgg3D(false, false));
  captureToKey('egg', 48, 56, [0.4, 0.75, 3.2], [0, 0.35, 0]);

  clearStage();
  stageRoot.add(buildEgg3D(true, false));
  captureToKey('goldegg', 48, 56, [0.4, 0.75, 3.2], [0, 0.35, 0]);

  // 4. Bake 3D Food Items (seed, corn, berry, cinder_acorn)
  for (const ft of ['seed', 'corn', 'berry', 'cinder_acorn']) {
    clearStage();
    const food = buildFood3D(ft);
    stageRoot.add(food);
    captureToKey(ft, 40, 40, [0.3, 0.35, 1.85], [0, 0.02, 0]);
  }

  // 5. Bake 3D Feathers (coin_silver, coin_gold) & Gem & Crown & Twig
  clearStage();
  stageRoot.add(buildFeather3D(0xe2e8f0, 0x64748b, 0xffffff));
  captureToKey('coin_silver', 48, 48, [0, 0.2, 2.7], [0, 0, 0]);

  clearStage();
  stageRoot.add(buildFeather3D(0xffd700, 0xd97706, 0xfffbeb));
  captureToKey('coin_gold', 48, 48, [0, 0.2, 2.7], [0, 0, 0]);

  clearStage();
  stageRoot.add(buildGem3D(0x38bdf8));
  captureToKey('gem', 44, 44, [0.3, 0.4, 2.2], [0, 0, 0]);

  clearStage();
  stageRoot.add(buildCrown3D());
  captureToKey('crown', 44, 36, [0, 0.45, 2.1], [0, 0.08, 0]);

  clearStage();
  stageRoot.add(buildTwig());
  captureToKey('sparrow_twig', 56, 32, [0, 0.5, 3.2], [0, 0, 0]);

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
      scene.textures.remove(key);
    }
    scene.textures.addCanvas(key, cv);
  }
}
