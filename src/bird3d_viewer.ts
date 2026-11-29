import * as THREE from 'three';
type BirdAction = 'peck' | 'flap' | 'hop' | 'idle' | 'glide' | 'chirp' | 'turn' | 'grab';
import { Songbird3D, makeStudio } from './bird3d';
import { ProwlingCat3D } from './cat3d';
import { TreeViper3D } from './snake3d';
import { Hedgehog3D } from './hedgehog3d';
import { Squirrel3D } from './squirrel3d';
import { Woodpecker3D, WoodpeckerHouse3D } from './woodpecker3d';
import { AerialPredator3D, type AerialPredatorKind } from './aerialPredators3d';
import { Badger3D } from './badger3d';
import { Bear3D } from './bear3d';
import { Butterfly3D } from './butterfly3d';
import { Chameleon3D } from './chameleon3d';
import { CinderGecko3D } from './cinderGecko3d';
import { Cricket3D } from './cricket3d';
import { Dragonfly3D } from './dragonfly3d';
import { Ferret3D } from './ferret3d';
import { Firefly3D } from './firefly3d';
import { Frog3D } from './frog3d';
import { GoldenHen3D } from './hen3d';
import { Hound3D } from './hound3d';
import { Hummingbird3D } from './hummingbird3d';
import { Kitsune3D } from './kitsune3d';
import { Magpie3D } from './magpie3d';
import { Mama3D } from './mama3d';
import { Mantis3D } from './mantis3d';
import { Mole3D } from './mole3d';
import { Nightingale3D } from './nightingale3d';
import { Otter3D } from './otter3d';
import { Owl3D } from './owl3d';
import { Pelican3D } from './pelican3d';
import { PhoenixChick3D } from './phoenix3d';
import { Porcupine3D } from './porcupine3d';
import { Robin3D } from './robin3d';
import { Scarab3D } from './scarab3d';
import { Snail3D } from './snail3d';
import { Spider3D } from './spider3d';
import { StickBug3D } from './stickbug3d';
import { SugarGlider3D } from './sugarGlider3d';
import { Vulture3D } from './vulture3d';
import { Weasel3D } from './weasel3d';

const { renderer, scene, camera } = makeStudio(window.innerWidth, window.innerHeight);
(window as any).__scene = scene;
renderer.setSize(window.innerWidth, window.innerHeight, false);
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
document.body.appendChild(renderer.domElement);

// ---- audio: synthesized falcon screech, toucan croak, or songbird chirp
let audio: AudioContext | null = null;
function attachChirpAudio(b: Songbird3D) {
  b.onChirp = (i: number) => {
    if (!audio) return;
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    if (b.isFalcon) {
      o.type = 'sawtooth';
      const f = 1850 - (i % 4) * 140;
      o.frequency.setValueAtTime(f * 1.18, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.19);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.24);
    } else if (b.isToucan) {
      o.type = 'sawtooth';
      const f = 280 + (i % 2) * 45;
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.18);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.22);
    } else {
      o.type = 'sine';
      const f = 2400 + (i % 3) * 380;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.1);
      o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  };
}

const urlSpecies = new URLSearchParams(window.location.search).get('species');
const urlHungry = new URLSearchParams(window.location.search).get('hungry') === 'true';
type ViewSpecies =
  | 'falcon'
  | 'sparrow'
  | 'toucan'
  | 'cat'
  | 'snake'
  | 'hedgehog'
  | 'squirrel'
  | 'woodpecker'
  | 'hawk'
  | 'bat'
  | 'bombardier'
  | 'wyvern'
  | 'drone'
  | 'crow'
  | 'vulture'
  | 'spider'
  | 'scarab'
  | 'weasel'
  | 'bear'
  | 'hound'
  | 'mama'
  | 'robin'
  | 'nightingale'
  | 'magpie'
  | 'owl'
  | 'hummingbird'
  | 'pelican'
  | 'hen'
  | 'phoenix'
  | 'badger'
  | 'otter'
  | 'porcupine'
  | 'ferret'
  | 'mole'
  | 'frog'
  | 'chameleon'
  | 'kitsune'
  | 'butterfly'
  | 'dragonfly'
  | 'cricket'
  | 'firefly'
  | 'mantis'
  | 'snail'
  | 'stickbug'
  | 'sugar_glider'
  | 'cinder_gecko';

const SPECIES_GROUPS: { label: string; items: { id: ViewSpecies; label: string }[] }[] = [
  {
    label: 'Birds & Songbirds',
    items: [
      { id: 'falcon', label: '🦅 Peregrine Falcon' },
      { id: 'sparrow', label: '🐦 Songbird' },
      { id: 'toucan', label: '🦜 Toucan' },
      { id: 'mama', label: '🕊️ Mama Bird' },
      { id: 'robin', label: '🐦 Robin' },
      { id: 'nightingale', label: '🎶 Nightingale' },
      { id: 'magpie', label: '🪶 Magpie' },
      { id: 'owl', label: '🦉 Barn Owl' },
      { id: 'hummingbird', label: '💠 Hummingbird' },
      { id: 'pelican', label: '🦢 Pelican' },
      { id: 'hen', label: '🐔 Golden Hen' },
      { id: 'phoenix', label: '🔥 Phoenix Chick' },
      { id: 'woodpecker', label: '🪵 Pip Woodpecker' },
    ],
  },
  {
    label: 'Aerial & Ground Predators',
    items: [
      { id: 'hawk', label: '🦅 Red-Tailed Hawk' },
      { id: 'bat', label: '🦇 Vampire Bat' },
      { id: 'bombardier', label: '🪲 Bombardier Beetle' },
      { id: 'wyvern', label: '🐝 Queen Hornet' },
      { id: 'drone', label: '🤖 Missile Drone' },
      { id: 'crow', label: '🐦‍⬛ Thief Crow' },
      { id: 'vulture', label: '🦅 Vulture' },
      { id: 'cat', label: '🐈 Alley Cat' },
      { id: 'snake', label: '🐍 Tree Viper' },
      { id: 'spider', label: '🕷️ Canopy Spider' },
      { id: 'scarab', label: '🪲 Titan Scarab' },
      { id: 'weasel', label: '🦡 Weasel' },
      { id: 'bear', label: '🐻 Black Bear' },
      { id: 'hound', label: '🐺 Shadow Hound' },
    ],
  },
  {
    label: 'Companions & Critters',
    items: [
      { id: 'hedgehog', label: '🦔 Spike Hedgehog' },
      { id: 'squirrel', label: '🐿️ Nutty Squirrel' },
      { id: 'sugar_glider', label: '🐿️ Sugar Glider' },
      { id: 'cinder_gecko', label: '🦎 Cinder Gecko' },
      { id: 'badger', label: '🦡 Badger' },
      { id: 'otter', label: '🦦 Otter' },
      { id: 'porcupine', label: '🦔 Porcupine' },
      { id: 'ferret', label: '🐾 Ferret' },
      { id: 'mole', label: '🐾 Mole' },
      { id: 'frog', label: '🐸 Tree Frog' },
      { id: 'chameleon', label: '🦎 Chameleon' },
      { id: 'kitsune', label: '🦊 Kitsune' },
      { id: 'butterfly', label: '🦋 Butterfly' },
      { id: 'dragonfly', label: '🪰 Dragonfly' },
      { id: 'cricket', label: '🦗 Cricket' },
      { id: 'firefly', label: '✨ Firefly' },
      { id: 'mantis', label: '🦗 Praying Mantis' },
      { id: 'snail', label: '🐌 Snail' },
      { id: 'stickbug', label: '🌿 Stick Bug' },
    ],
  },
];

const ALL_SPECIES: ViewSpecies[] = SPECIES_GROUPS.flatMap((g) => g.items.map((i) => i.id));
const SPECIES_LABELS: Record<ViewSpecies, string> = Object.fromEntries(
  SPECIES_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label]))
) as Record<ViewSpecies, string>;
let currentSpecies: ViewSpecies =
  urlSpecies && ALL_SPECIES.includes(urlSpecies as ViewSpecies)
    ? (urlSpecies as ViewSpecies)
    : 'falcon';

let autoplayState = true;
let hungryState = urlHungry;
let predDir = 1;
let predDiving = false;

const target = new THREE.Vector3(0.35, 1.2, 0);
let dist = 11.5;
let yaw = 0.55;
let pitch = 0.12;

let bird: Songbird3D | null = null;
let cat: ProwlingCat3D | null = null;
let snake: TreeViper3D | null = null;
let hedgehog: Hedgehog3D | null = null;
let squirrel: Squirrel3D | null = null;
let woodpecker: Woodpecker3D | null = null;
let woodpeckerHouse: WoodpeckerHouse3D | null = null;
let predator: AerialPredator3D | null = null;
let genericModel: { group: THREE.Group; tick: (dt: number) => void } | null = null;

function frameObject(obj: THREE.Object3D, minDist = 2.6) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) {
    target.set(0, 1.0, 0);
    dist = 4.5;
    return;
  }
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const radius = Math.max(0.4, size.length() * 0.5);
  target.copy(center);
  dist = Math.max(minDist, radius * 2.4);
  yaw = 0.62;
  pitch = 0.16;
}

function createGenericModel(sp: ViewSpecies): { group: THREE.Group; tick: (dt: number) => void } | null {
  const vx = () => (predDiving ? predDir * 140 : 0);
  switch (sp) {
    case 'vulture': {
      const m = new Vulture3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: predDir * 90, vy: 0, dormant: false, lunging: predDiving }, dt) };
    }
    case 'spider': {
      const m = new Spider3D();
      m.group.position.set(0, 1.0, 0);
      return { group: m.group, tick: (dt) => m.update(dt) };
    }
    case 'scarab': {
      const m = new Scarab3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, dormant: false, lunging: predDiving }, dt) };
    }
    case 'weasel': {
      const m = new Weasel3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, weaselState: predDiving ? 'dash' : 'patrol' }, dt) };
    }
    case 'bear': {
      const m = new Bear3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), standing: predDiving, swiping: predDiving, chomping: false, fullnessRatio: 0.5 }, dt) };
    }
    case 'hound': {
      const m = new Hound3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: predDiving ? predDir * 140 : predDir * 0.01, barking: predDiving, alert: true, attacking: predDiving }, dt) };
    }
    case 'mama': {
      const m = new Mama3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0 }, dt) };
    }
    case 'robin': {
      const m = new Robin3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, isFlying: true }, dt) };
    }
    case 'nightingale': {
      const m = new Nightingale3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, isSinging: predDiving }, dt) };
    }
    case 'magpie': {
      const m = new Magpie3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0 }, dt) };
    }
    case 'owl': {
      const m = new Owl3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, alert: predDiving, waveWarning: predDiving }, dt) };
    }
    case 'hummingbird': {
      const m = new Hummingbird3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0 }, dt) };
    }
    case 'pelican': {
      const m = new Pelican3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: predDiving ? predDir * 140 : predDir * 0.01, vy: 0, pelicanState: predDiving ? 'suck' : 'patrol', heldCount: 0 }, dt) };
    }
    case 'hen': {
      const m = new GoldenHen3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), isLaying: predDiving }, dt) };
    }
    case 'phoenix': {
      const m = new PhoenixChick3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, casting: predDiving }, dt) };
    }
    case 'badger': {
      const m = new Badger3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: predDiving ? predDir * 120 : predDir * 0.01, badgerState: predDiving ? 'sniff' : 'roam' }, dt) };
    }
    case 'sugar_glider': {
      const m = new SugarGlider3D({ scale: 1.45 });
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: predDiving ? predDir * 150 : 0, vy: predDiving ? 20 : 0, gliding: predDiving, pitch: predDiving ? -0.16 : 0 }, dt) };
    }
    case 'cinder_gecko': {
      const m = new CinderGecko3D({ scale: 1.45 });
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: predDiving ? 0 : predDir * 45, vy: 0, striking: predDiving, tongueLength: predDiving ? 1.1 : 0 }, dt) };
    }
    case 'otter': {
      const m = new Otter3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: predDiving ? predDir * 120 : predDir * 0.01, otterState: predDiving ? 'blow_bubble' : 'roam' }, dt) };
    }
    case 'porcupine': {
      const m = new Porcupine3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: predDiving ? predDir * 100 : predDir * 0.01, isBristling: predDiving, aimDir: predDir }, dt) };
    }
    case 'ferret': {
      const m = new Ferret3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, ferretState: predDiving ? 'lunge' : 'patrol' }, dt) };
    }
    case 'mole': {
      const m = new Mole3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, moleState: predDiving ? 'throw' : 'peek', prepRatio: predDiving ? 0.8 : 0.2 }, dt) };
    }
    case 'frog': {
      const m = new Frog3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, frogState: predDiving ? 'tongue' : 'idle' }, dt) };
    }
    case 'chameleon': {
      const m = new Chameleon3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0, eatApproach: predDiving ? 1 : 0, tongueAiming: predDiving }, dt) };
    }
    case 'kitsune': {
      const m = new Kitsune3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), vy: 0 }, dt) };
    }
    case 'butterfly': {
      const m = new Butterfly3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ x: 0, y: 0, vx: predDir * 60, vy: 0, facingLeft: predDir < 0 }, dt) };
    }
    case 'dragonfly': {
      const m = new Dragonfly3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: predDir * 80, vy: 0, dashing: predDiving }, dt) };
    }
    case 'cricket': {
      const m = new Cricket3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: vx(), cricketState: predDiving ? 'play' : 'walk' }, dt) };
    }
    case 'firefly': {
      const m = new Firefly3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, vx: predDir * 40, vy: 0, charging: predDiving }, dt) };
    }
    case 'mantis': {
      const m = new Mantis3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: predDir, flying: predDiving, eatApproach: predDiving ? 1 : 0 }, dt) };
    }
    case 'snail': {
      const m = new Snail3D();
      return { group: m.group, tick: (dt) => m.syncFromGame({ x: 0, y: 0, vx: predDir * 20, dir: predDir }, dt) };
    }
    case 'stickbug': {
      const m = new StickBug3D();
      return { group: m.group, tick: (dt) => m.update(dt) };
    }
    default:
      return null;
  }
}

function setupModel() {
  if (bird) {
    scene.remove(bird.group);
    bird = null;
  }
  if (cat) {
    scene.remove(cat.group);
    cat = null;
  }
  if (snake) {
    scene.remove(snake.group);
    snake = null;
  }
  if (hedgehog) {
    scene.remove(hedgehog.group);
    hedgehog = null;
  }
  if (squirrel) {
    scene.remove(squirrel.group);
    squirrel = null;
  }
  if (woodpeckerHouse) {
    scene.remove(woodpeckerHouse.group);
    woodpeckerHouse = null;
  }
  if (woodpecker) {
    scene.remove(woodpecker.group);
    woodpecker = null;
  }
  if (predator) {
    scene.remove(predator.group);
    predator = null;
  }
  if (genericModel) {
    scene.remove(genericModel.group);
    genericModel = null;
  }

  if (currentSpecies === 'cat') {
    cat = new ProwlingCat3D({ palette: 'chimera', props: true });
    scene.add(cat.group);
    target.set(0.35, 1.0, 0);
    dist = 9.5;
  } else if (currentSpecies === 'snake') {
    snake = new TreeViper3D({ palette: 'tree_viper', props: true });
    scene.add(snake.group);
    target.set(-0.35, 0.45, 0);
    dist = 6.0;
  } else if (currentSpecies === 'hedgehog') {
    hedgehog = new Hedgehog3D({ palette: 'spike', props: true });
    scene.add(hedgehog.group);
    target.set(0.0, 0.35, 0);
    dist = 5.2;
  } else if (currentSpecies === 'squirrel') {
    squirrel = new Squirrel3D({ palette: 'nutty', props: true });
    scene.add(squirrel.group);
    target.set(-0.35, 0.70, 0);
    dist = 4.6;
    yaw = 0.52;
    pitch = 0.12;
  } else if (currentSpecies === 'woodpecker') {
    woodpecker = new Woodpecker3D({ palette: 'pip', props: true });
    scene.add(woodpecker.group);
    woodpeckerHouse = new WoodpeckerHouse3D({ scale: 1.0 });
    woodpeckerHouse.group.position.set(0.38, 0.835, -0.05); // Aligns precisely with Pip's chisel beak tip
    woodpeckerHouse.setProgress(100);
    scene.add(woodpeckerHouse.group);
    target.set(0.15, 0.65, 0);
    dist = 3.6;
    yaw = -0.35;
    pitch = 0.12;
  } else if (
    currentSpecies === 'hawk' ||
    currentSpecies === 'bat' ||
    currentSpecies === 'bombardier' ||
    currentSpecies === 'wyvern' ||
    currentSpecies === 'drone' ||
    currentSpecies === 'crow'
  ) {
    predator = new AerialPredator3D(currentSpecies as AerialPredatorKind);
    predator.group.position.set(0, 1.35, 0);
    predator.group.scale.setScalar(currentSpecies === 'wyvern' ? 1.35 : 1.75);
    scene.add(predator.group);
    target.set(0, 1.35, 0);
    dist = 4.2;
    yaw = 0.65;
    pitch = 0.18;
  } else if (currentSpecies === 'sparrow' || currentSpecies === 'falcon' || currentSpecies === 'toucan') {
    bird = new Songbird3D({ props: true, species: currentSpecies, hungry: hungryState });
    bird.autoplay = autoplayState;
    attachChirpAudio(bird);
    scene.add(bird.group);
    target.set(0.35, 1.2, 0);
    dist = 11.5;
  } else {
    genericModel = createGenericModel(currentSpecies);
    if (genericModel) {
      if (genericModel.group.position.y === 0) genericModel.group.position.y = 0.9;
      scene.add(genericModel.group);
      genericModel.tick(0.016);
      frameObject(genericModel.group);
    }
  }
  (window as any).__predator = predator;
  (window as any).__genericModel = genericModel;
  (window as any).__woodpecker = woodpecker;
  (window as any).__woodpeckerHouse = woodpeckerHouse;
  (window as any).__squirrel = squirrel;
  (window as any).__hedgehog = hedgehog;
  (window as any).__cat = cat;
  (window as any).__snake = snake;
  (window as any).__bird = bird;
}

setupModel();

function setSpecies(sp: ViewSpecies) {
  currentSpecies = sp;
  setupModel();
  buildButtons();
}
(window as unknown as { __setSpecies: typeof setSpecies }).__setSpecies = setSpecies;

window.addEventListener(
  'pointerdown',
  () => {
    if (!audio) audio = new AudioContext();
  },
  { once: true }
);

// ---- orbit camera
let dragging = false;
let lx = 0;
let ly = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  lx = e.clientX;
  ly = e.clientY;
});
window.addEventListener('pointerup', () => {
  dragging = false;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw -= (e.clientX - lx) * 0.008;
  pitch = Math.max(-0.2, Math.min(0.9, pitch + (e.clientY - ly) * 0.005));
  lx = e.clientX;
  ly = e.clientY;
});
window.addEventListener('wheel', (e) => {
  dist = Math.max(1.8, Math.min(20, dist + e.deltaY * 0.01));
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});
(window as unknown as { __cam: (y: number, p: number, d: number) => void }).__cam = (
  y,
  p,
  d
) => {
  yaw = y;
  pitch = p;
  dist = d;
};

// ---- UI
const ui = document.getElementById('ui')!;

function buildButtons() {
  ui.innerHTML = '';

  const select = document.createElement('select');
  select.style.cssText =
    'font:inherit;font-size:15px;padding:10px 14px;border-radius:12px;border:2px solid #7a4a1e;background:#fff8e1;color:#4a2a0c;cursor:pointer;box-shadow:0 3px 0 #7a4a1e;';
  for (const grp of SPECIES_GROUPS) {
    const og = document.createElement('optgroup');
    og.label = grp.label;
    for (const item of grp.items) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      if (item.id === currentSpecies) opt.selected = true;
      og.appendChild(opt);
    }
    select.appendChild(og);
  }
  select.onchange = () => setSpecies(select.value as ViewSpecies);
  ui.appendChild(select);

  const speciesBtn = document.createElement('button');
  speciesBtn.textContent = `${SPECIES_LABELS[currentSpecies]} (Next →)`;

  if (currentSpecies === 'falcon') {
    speciesBtn.style.background = 'linear-gradient(135deg,#1e293b,#334155)';
    speciesBtn.style.color = '#f8fafc';
  } else if (currentSpecies === 'cat') {
    speciesBtn.style.background = 'linear-gradient(135deg,#0f172a,#1e293b)';
    speciesBtn.style.color = '#fde047';
  } else if (currentSpecies === 'snake') {
    speciesBtn.style.background = 'linear-gradient(135deg,#064e3b,#047857)';
    speciesBtn.style.color = '#a7f3d0';
  } else if (currentSpecies === 'hedgehog') {
    speciesBtn.style.background = 'linear-gradient(135deg,#3e2723,#5d4037)';
    speciesBtn.style.color = '#fef3c7';
  } else if (currentSpecies === 'squirrel') {
    speciesBtn.style.background = 'linear-gradient(135deg,#9a3412,#ea580c)';
    speciesBtn.style.color = '#fff7ed';
  } else if (currentSpecies === 'woodpecker') {
    speciesBtn.style.background = 'linear-gradient(135deg,#18181b,#dc2626)';
    speciesBtn.style.color = '#fef2f2';
  }

  speciesBtn.onclick = () => {
    const idx = ALL_SPECIES.indexOf(currentSpecies);
    setSpecies(ALL_SPECIES[(idx + 1) % ALL_SPECIES.length]);
  };
  ui.appendChild(speciesBtn);

  if (predator || genericModel) {
    const flipBtn = document.createElement('button');
    flipBtn.textContent = `↔️ Facing: ${predDir > 0 ? 'Right' : 'Left'}`;
    flipBtn.onclick = () => {
      predDir *= -1;
      flipBtn.textContent = `↔️ Facing: ${predDir > 0 ? 'Right' : 'Left'}`;
    };
    ui.appendChild(flipBtn);

    const diveBtn = document.createElement('button');
    diveBtn.textContent = `⚡ Action/Attack: ${predDiving ? 'ON' : 'OFF'}`;
    diveBtn.onclick = () => {
      predDiving = !predDiving;
      diveBtn.textContent = `⚡ Action/Attack: ${predDiving ? 'ON' : 'OFF'}`;
    };
    ui.appendChild(diveBtn);
  }

  if (currentSpecies === 'hedgehog' && hedgehog) {
    let hedgehogFacing = 0;
    let threatState = false;
    const hBtns: [string, () => void][] = [
      [
        '🦔 Scuttle Walk',
        () => {
          if (hedgehog) hedgehog.setSpeed(1.0);
        },
      ],
      [
        '👃 Sniff & Twitch',
        () => {
          if (hedgehog) hedgehog.trigger('sniff');
        },
      ],
      [
        '✨ Coin Scoop',
        () => {
          if (hedgehog) hedgehog.trigger('boop');
        },
      ],
      [
        '🛡️ Defensive Ball',
        () => {
          if (hedgehog) hedgehog.trigger('ball');
        },
      ],
      [
        '🛑 Halt / Idle',
        () => {
          if (hedgehog) hedgehog.setSpeed(0);
        },
      ],
      [
        '🔄 Turn around',
        () => {
          hedgehogFacing = hedgehogFacing === 0 ? Math.PI : 0;
          if (hedgehog) hedgehog.setYaw(hedgehogFacing);
        },
      ],
    ];

    for (const [lbl, fn] of hBtns) {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.onclick = fn;
      ui.appendChild(b);
    }

    const threatBtn = document.createElement('button');
    threatBtn.textContent = '⚡ Threat Spikes: Off';
    threatBtn.onclick = () => {
      threatState = !threatState;
      if (hedgehog) hedgehog.setThreatened(threatState);
      threatBtn.textContent = `⚡ Threat Spikes: ${threatState ? 'On' : 'Off'}`;
    };
    ui.appendChild(threatBtn);
  } else if (currentSpecies === 'squirrel' && squirrel) {
    let squirrelFacing = 0;
    const sqBtns: [string, () => void][] = [
      [
        '🌰 Pop Acorn & Snipe',
        () => {
          if (squirrel) squirrel.trigger('popAndThrow');
        },
      ],
      [
        '🚁 Helicopter Glide',
        () => {
          if (squirrel) squirrel.trigger('helicopter');
        },
      ],
      [
        '🌳 Climb Up Tree',
        () => {
          if (squirrel) squirrel.trigger('climbUp');
        },
      ],
      [
        '🌲 Scurry Down Trunk',
        () => {
          if (squirrel) squirrel.trigger('climbDown');
        },
      ],
      [
        '🐿️ Cute Tail Bob',
        () => {
          if (squirrel) squirrel.trigger('tailBob');
        },
      ],
      [
        '🐾 Scamper Branch',
        () => {
          if (squirrel) squirrel.trigger('scamper');
        },
      ],
      [
        '🗣️ Chitter & Alert',
        () => {
          if (squirrel) squirrel.trigger('chatter');
        },
      ],
      [
        '🛑 Perch / Idle',
        () => {
          if (squirrel) {
            squirrel.setSpeed(0);
            squirrel.trigger('idle');
          }
        },
      ],
      [
        '🔄 Turn around',
        () => {
          squirrelFacing = squirrelFacing === 0 ? Math.PI : 0;
          if (squirrel) squirrel.setYaw(squirrelFacing);
        },
      ],
    ];

    for (const [lbl, fn] of sqBtns) {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.onclick = fn;
      ui.appendChild(b);
    }
  } else if (currentSpecies === 'woodpecker' && woodpecker) {
    let woodpeckerFacing = 0;
    const wpBtns: [string, () => void][] = [
      [
        '🪵 Rapid Drumming (18 Hz)',
        () => {
          if (woodpecker) woodpecker.trigger('drum');
        },
      ],
      [
        '🏡 Chip Cavity Home',
        () => {
          if (woodpecker) woodpecker.trigger('chipCavity');
        },
      ],
      [
        '🌾 Canopy Seed Shower',
        () => {
          if (woodpecker) woodpecker.trigger('seedShower');
        },
      ],
      [
        '🪜 Hitch Up Trunk',
        () => {
          if (woodpecker) woodpecker.trigger('hitchUp');
        },
      ],
      [
        '🔻 Hitch Down Trunk',
        () => {
          if (woodpecker) woodpecker.trigger('hitchDown');
        },
      ],
      [
        '🗣️ Territorial Call / Laugh',
        () => {
          if (woodpecker) woodpecker.trigger('call');
        },
      ],
      [
        '🛑 Halt / Alert',
        () => {
          if (woodpecker) {
            woodpecker.setSpeed(0);
            woodpecker.trigger('idle');
          }
        },
      ],
      [
        '🔄 Turn around',
        () => {
          woodpeckerFacing = woodpeckerFacing === 0 ? Math.PI : 0;
          if (woodpecker) woodpecker.setYaw(woodpeckerFacing);
        },
      ],
      [
        '🏡 Stage 0: 0% (Virgin Bark)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(0);
        },
      ],
      [
        '🪵 Stage 1: 12% (Bark Pitting & Flakes)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(12);
        },
      ],
      [
        '🪚 Stage 2: 25% (Cambium Sapwood Notch)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(25);
        },
      ],
      [
        '⭕ Stage 3: 38% (Entrance Rim Shaping)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(38);
        },
      ],
      [
        '🕳️ Stage 4: 52% (Horizontal Tunnel Bore)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(52);
        },
      ],
      [
        '🏺 Stage 5: 66% (Vertical Chamber Cavern)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(66);
        },
      ],
      [
        '🪶 Stage 6: 80% (Cedar Sawdust & Perch)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(80);
        },
      ],
      [
        '🛖 Stage 7: 94% (Bark Roof Awning)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(94);
        },
      ],
      [
        '🐣 Stage 8: 100% (Finished + Baby Chick!)',
        () => {
          if (woodpeckerHouse) woodpeckerHouse.setProgress(100);
        },
      ],
    ];

    for (const [lbl, fn] of wpBtns) {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.onclick = fn;
      ui.appendChild(b);
    }
  } else if (currentSpecies === 'snake' && snake) {
    let snakeFacing = 0;
    const snakeBtns: [string, () => void][] = [
      [
        '🐍 Sinuous Slither',
        () => {
          if (snake) snake.setSpeed(1.0);
        },
      ],
      [
        '🌀 S-Coil Stalk',
        () => {
          if (snake) snake.trigger('coil');
        },
      ],
      [
        '⚡ Venom Strike',
        () => {
          if (snake) snake.trigger('strike');
        },
      ],
      [
        '👅 Flick Tongue',
        () => {
          if (snake) snake.trigger('flick');
        },
      ],
      [
        '⚠️ Hiss & Gape',
        () => {
          if (snake) snake.trigger('hiss');
        },
      ],
      [
        '🛑 Halt / Idle',
        () => {
          if (snake) snake.setSpeed(0);
        },
      ],
      [
        '🔄 Turn around',
        () => {
          snakeFacing = snakeFacing === 0 ? Math.PI : 0;
          if (snake) snake.setYaw(snakeFacing);
        },
      ],
    ];

    for (const [lbl, fn] of snakeBtns) {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.onclick = fn;
      ui.appendChild(b);
    }
  } else if (currentSpecies === 'cat' && cat) {
    const catBtns: [string, () => void][] = [
      [
        '🐾 Prowl Walk',
        () => {
          if (cat) cat.setSpeed(1.0);
        },
      ],
      [
        '😼 Stealth Crouch',
        () => {
          if (cat) cat.trigger('crouch');
        },
      ],
      [
        '💥 Ambush Pounce',
        () => {
          if (cat) cat.trigger('pounce');
        },
      ],
      [
        '😾 Arch & Hiss',
        () => {
          if (cat) cat.trigger('hiss');
        },
      ],
      [
        '🛑 Halt / Idle',
        () => {
          if (cat) cat.setSpeed(0);
        },
      ],
      [
        '🔄 Turn around',
        () => {
          if (cat) cat.setYaw(Math.PI);
        },
      ],
    ];

    for (const [lbl, fn] of catBtns) {
      const b = document.createElement('button');
      b.textContent = lbl;
      b.onclick = fn;
      ui.appendChild(b);
    }
  } else if (bird) {
    const chirpLabel =
      currentSpecies === 'falcon'
        ? '🦅 Screech'
        : currentSpecies === 'toucan'
        ? '🐸 Croak'
        : '🎵 Chirp';
    const feedLabel =
      currentSpecies === 'falcon'
        ? '🥩 Feed meat'
        : currentSpecies === 'toucan'
        ? '🍒 Toss berry'
        : '🌻 Feed seed';
    const grabLabel =
      currentSpecies === 'falcon'
        ? '🦅 Glide & Hunt'
        : currentSpecies === 'toucan'
        ? '🪲 Grab beetle'
        : '🪵 Grab twig';

    const birdBtns: [string, BirdAction | 'feed'][] = [
      [chirpLabel, 'chirp'],
      [feedLabel, 'feed'],
      ['🦘 Hop', 'hop'],
      ['🔄 Turn around', 'turn'],
      [grabLabel, 'grab'],
      ['🪽 Flap', 'flap'],
    ];

    const hungryBtn = document.createElement('button');
    hungryBtn.textContent = `🤢 Hungry: ${hungryState ? 'on' : 'off'}`;
    hungryBtn.onclick = () => {
      hungryState = !hungryState;
      if (bird) bird.setHungry(hungryState);
      hungryBtn.textContent = `🤢 Hungry: ${hungryState ? 'on' : 'off'}`;
    };

    for (const [label, act] of birdBtns) {
      const b = document.createElement('button');
      b.textContent = label;
      if (act === 'feed') {
        b.onclick = () => {
          if (!audio) audio = new AudioContext();
          if (bird) bird.trigger('feed');
          setTimeout(() => {
            if (hungryState && bird) {
              hungryState = false;
              bird.setHungry(false);
              hungryBtn.textContent = '🤢 Hungry: off';
            }
          }, 1100);
        };
      } else {
        b.onclick = () => {
          if (!audio) audio = new AudioContext();
          if (bird) bird.trigger(act);
        };
      }
      ui.appendChild(b);
    }

    const auto = document.createElement('button');
    auto.textContent = `🤖 Auto: ${autoplayState ? 'on' : 'off'}`;
    auto.onclick = () => {
      autoplayState = !autoplayState;
      if (bird) bird.autoplay = autoplayState;
      auto.textContent = `🤖 Auto: ${autoplayState ? 'on' : 'off'}`;
    };
    ui.appendChild(auto);
    ui.appendChild(hungryBtn);
  }
}

buildButtons();

const clock = new THREE.Timer();
renderer.setAnimationLoop((ts) => {
  clock.update(ts);
  const dt = clock.getDelta();
  if (bird) bird.update(dt);
  if (cat) cat.update(dt);
  if (snake) snake.update(dt);
  if (hedgehog) hedgehog.update(dt);
  if (squirrel) squirrel.update(dt);
  if (woodpecker) woodpecker.update(dt);
  if (woodpeckerHouse) woodpeckerHouse.update(dt, ts);
  if (predator) predator.syncFromGame({ dir: predDir, isDiving: predDiving, vx: predDir * 120, vy: predDiving ? 180 : 0 }, dt);
  if (genericModel) genericModel.tick(dt);

  camera.position.set(
    target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    target.y + Math.sin(pitch) * dist,
    target.z + Math.cos(yaw) * Math.cos(pitch) * dist
  );
  camera.lookAt(target);
  renderer.render(scene, camera);
});
