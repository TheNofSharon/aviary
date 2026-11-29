import Phaser from 'phaser';
import {
  RoguelikeRunState,
  RelicDef,
  createRoguelikeState,
  pickRelicChoices,
  getBestRoguelikeFloor,
  saveBestRoguelikeFloor,
} from './roguelike';
import { drawBranchLeaves, drawTreeCrownFront, drawStandaloneLeafCluster, renderWholeTreeStructure } from './BranchFoliage';
import { makeTextures } from './art';
import {
  playSirenSound,
  playWeaponSound,
  playVictoryChirp,
  playFoodDropSound,
  playBirdEatSound,
  playBirdChirpSound,
  playCoinCollectSound,
  playGemCollectSound,
  playEggDropSound,
  playPettingSound,
  playBirdEvolveSound,
  playHungryChirpSound,
  playBirdDeathSound,
  playShopBuySound,
  playShopErrorSound,
  playEggPieceSound,
  playStageClearFanfare,
  playPredatorSpawnSound,
  playPredatorHurtSound,
  playPredatorDefeatedSound,
  playMissileExplosionSound,
  playButtonClickSound,
  playChronoSlowSound,
  playChronoResumeSound,
  playStickBugClickSound,
  playEntityBumpSound,
  playEntityBonkSound,
} from './audio';
import { unlockAchievement } from './achievements';
import { LogbookUI } from './LogbookUI';
import {
  ShopHabitatRenderer,
  CompanionPlayground3D,
  PetShowcase3D,
  getHabitatKindForKey,
  type ShopHabitatSlot,
} from './ShopHabitat3D';
import { renderStagePetSelectUI } from './StagePetSelectUI';
import { getActivePetSynergies, evaluateFlockSynergies } from './synergies';
import {
  BIRD_CATALOGUE,
  BirdColorVariant,
  BirdSpeciesDef,
  EMPORIUM_SLOTS,
  GEM_PACKS,
  PAYMENTS_LIVE,
  PETS,
  PetDef,
  PredatorKind,
  SavedBird,
  WaveEnemy,
  difficulty,
  eggPieceCost,
  getDailyEmporiumSlots,
  getDailyPetStoreBirds,
  getSpeciesDef,
  getTimeUntilNextStoreRotation,
  getUnlockedPets,
  getWorldAndStage,
  isEmporiumSlotSoldOut,
  loadSave,
  maxPets,
  patchSave,
  recordEmporiumPurchase,
  themeFor,
} from './data';
import {
  LevelLayoutDef,
  loadLevelLayout,
  getDefaultLevelDesign,
  TreeDef,
  BranchDef,
  getTrunkEdgeAtY,
} from './LevelDesignData';
import { LevelDesigner } from './LevelDesigner';
import { Stage3D } from './Stage3D';
import { TestSandboxUI } from './TestSandboxUI';

export const W = 1280;
export const H = 720;
const BAR_Y = 626; // top of toolbar
const FONT = 'Trebuchet MS, Verdana, sans-serif';

const STAGE_SCALE = [0.65, 0.78, 0.92, 1.02];
const STAGE_COIN = [0, 10, 25, 80];
const STAGE_UNITS = [4, 10, 20]; // total food units needed to reach stage 1, 2, 3
const MAX_BIRDS = 999;
const FOOD_COST = 5;
const FOOD_FILL = [45, 75, 100];
const FOOD_TEX = ['crumb', 'seed', 'grub_leaf'];
const QUALITY_COST = [150, 250];
const QUANTITY_COST = [100, 150, 250, 400];

// 5 Weapon Tiers: 0=Stick, 1=Slingshot, 2=Bow, 3=Rifle, 4=Laser
export const WEAPON_NAMES = ['Wooden Stick', 'Slingshot', 'Hunting Bow', 'Rifle Blaster', 'Laser Blaster'];
export const WEAPON_TEX = ['weapon_stick', 'weapon_slingshot', 'weapon_bow', 'weapon_rifle', 'weapon_laser'];
export const WEAPON_COST = [150, 350, 800, 1800];
export const WEAPON_DMG = [1, 2, 4, 7, 12];

export function evaluateBranchPoint(
  branch: BranchDef,
  u: number, // 0 = socket, 1 = tip
  allBranches?: BranchDef[]
): { x: number; y: number; angle: number } {
  let startX = branch.from[0];
  let startY = branch.from[1];

  if (
    branch.parentBranchIndex !== undefined &&
    allBranches &&
    allBranches[branch.parentBranchIndex] &&
    branch.parentBranchIndex !== allBranches.indexOf(branch)
  ) {
    const parentPt = evaluateBranchPoint(allBranches[branch.parentBranchIndex], branch.tSocket ?? 0.6, allBranches);
    startX = parentPt.x;
    startY = parentPt.y;
  }

  const endX = branch.x;
  const endY = branch.y + 4;
  const dx = endX - startX;
  const dy = endY - startY;
  const len = Math.hypot(dx, dy) || 1;
  const cOff = branch.curve ?? 0;
  const midX = (startX + endX) / 2 - (dy / len) * cOff;
  const midY = (startY + endY) / 2 - 8 + (dx / len) * cOff;

  // Quadratic Bezier: B(u) = (1-u)^2 * P0 + 2(1-u)u * P1 + u^2 * P2
  const oneMinusU = 1 - u;
  const x = oneMinusU * oneMinusU * startX + 2 * oneMinusU * u * midX + u * u * endX;
  const y = oneMinusU * oneMinusU * startY + 2 * oneMinusU * u * midY + u * u * endY;

  // Tangent derivative: B'(u) = 2(1-u)(mid - start) + 2u(end - mid)
  const dxdt = 2 * oneMinusU * (midX - startX) + 2 * u * (endX - midX);
  const dydt = 2 * oneMinusU * (midY - startY) + 2 * u * (endY - midY);
  const angle = Math.atan2(dydt, dxdt);

  return { x, y, angle };
}

interface Spot {
  x: number;
  y: number;
  nest: boolean;
  reserved?: boolean;
  bird?: Bird;
  egg?: Phaser.GameObjects.Image;
  eggT: number;
  eggMother?: Bird;
  eggFromMama?: boolean;
  nestStage?: number;
  nestGfx?: Phaser.GameObjects.Graphics;
  nestImg?: Phaser.GameObjects.Image;
  nestRaidCooldown?: number;
  mamaExclusive?: boolean;
}

interface Food {
  img: Phaser.GameObjects.Image;
  fill: number;
  units: number;
  landed: boolean;
  life: number;
  groundY: number;
  eaten: boolean;
  texKey?: string;
  isDandelionGrub?: boolean;
  spinAngle?: number;
  spinRate?: number;
  isCinderAcorn?: boolean;
  isPetFood?: boolean;
  vy?: number;
  sway?: number;
}

interface Coin {
  img: Phaser.GameObjects.Image;
  value: number;
  landed: boolean;
  groundY: number;
  life: number;
  collected: boolean;
  isGem?: boolean;
  isBeetle?: boolean;
  isPearl?: boolean;
  isNectar?: boolean;
  phase?: number;
}

interface Missile {
  img: Phaser.GameObjects.Image;
  target: Bird;
  speed: number;
  destroyed: boolean;
}

export interface SilkProjectile {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  targetBird?: Bird;
  life: number;
}

function makeFlyer(scene: Phaser.Scene, key: string, x: number, y: number, depth: number, stage = 2) {
  const s = Math.min(2, Math.max(0, stage));
  const bodyKey = scene.textures.exists(`bird_${key}_${s}`) ? `bird_${key}_${s}` : `bird_${key}`;
  const wingKey = scene.textures.exists(`wing_${key}_${s}`) ? `wing_${key}_${s}` : `wing_${key}`;

  const wingX = s === 0 ? -4 : s === 1 ? -6 : -8;
  const wingY = s === 0 ? 3 : s === 1 ? 4 : 5;

  // Hierarchical Multi-Joint Procedural Rigging (Dual Wings & Articulated Volumetrics)
  const body = scene.add.image(0, 0, bodyKey);
  const wing = scene.add.image(wingX, wingY, wingKey).setOrigin(0.78, 0.5);

  // Background wing with atmospheric depth shading
  const wingBack = scene.add.image(wingX - 2, wingY - 3, wingKey).setOrigin(0.78, 0.5).setTint(0x71717a).setVisible(true);
  const bodyShadow = scene.add.image(0, 0, bodyKey).setVisible(false);
  const wingShadow = scene.add.image(0, 0, wingKey).setVisible(false);

  const flip = scene.add.container(0, 0, [wingBack, body, wing]);
  const spr = scene.add.container(x, y, [flip]).setDepth(depth);
  return { body, bodyShadow, wing, wingBack, wingShadow, flip, spr };
}

// ---------------------------------------------------------------- birds
type BirdState = 'wander' | 'seek' | 'toSpot' | 'rest' | 'fetchTwig' | 'buildNest' | 'groundForage' | 'tumble' | 'shakeOff' | 'tangled';

export class Bird {
  spr: Phaser.GameObjects.Container;
  flip: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  bodyShadow: Phaser.GameObjects.Image;
  wing: Phaser.GameObjects.Image;
  wingBack?: Phaser.GameObjects.Image;
  wingShadow: Phaser.GameObjects.Image;
  crown: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Image;
  state: BirdState = 'wander';
  buildTarget?: Spot;
  stage: number;
  species: BirdSpeciesDef;
  units = 0;
  fullness = 75 + Math.random() * 20;
  metabolism = 0.88 + Math.random() * 0.24;
  sick = 0;
  dead = false;
  hornetStings = 0;
  poisonTimer = 0;
  coinT: number;
  layT = 20;
  songT = 14 + Math.random() * 8;
  dir = 1;
  turnProgress = 1.0;
  turnFromDir = 1;
  turnToDir = 1;
  fainted = false;
  tx = 0;
  ty = 0;
  pause = 0;
  restT = 0;
  restElapsed = 0;
  spot?: Spot;
  parent?: Bird;
  phase = Math.random() * 10;
  hungerBubble?: Phaser.GameObjects.Graphics;
  hungerTier?: 'white' | 'yellow' | 'red';

  // Knockdown & solid collision bump physics
  tumbleVx = 0;
  tumbleVy = 0;
  tumbleRot = 0;
  tumbleTime = 0;
  shakeOffTimer = 0;
  knockdownCooldown = 0;
  tangledTimer = 0;
  silkCocoonImg?: Phaser.GameObjects.Image;

  // Ground foraging and hopping behavior
  groundTimer = 0;
  groundTargetY = 600;
  isHopping = false;
  hopProgress = 0;
  hopDuration = 0.24;
  hopStartX = 0;
  hopTargetX = 0;
  hopCooldown = 0.2;
  peckTimer = 0;
  isPecking = false;
  peckProgress = 0;

  name = '';
  easterEgg: string | null = null;
  accessory?: Phaser.GameObjects.Image;
  glasses?: Phaser.GameObjects.Image;
  eyepatch?: Phaser.GameObjects.Image;
  umbrella?: Phaser.GameObjects.Image;
  googly1?: Phaser.GameObjects.Image;
  googly2?: Phaser.GameObjects.Image;
  nameTag?: Phaser.GameObjects.Text;
  eyelid: Phaser.GameObjects.Image;
  beakTwig: Phaser.GameObjects.Image;
  blinkTimer = 2.5 + Math.random() * 3.5;
  shadow: Phaser.GameObjects.Container;
  tailTwitchTimer = 2 + Math.random() * 4;
  bubbleT = 8 + Math.random() * 8;
  loopT = 0;
  chamSurface: 'branch' | 'trunk' | 'ground' = 'branch';
  chamTreeIdx = 0;
  chamBranchIdx = 0;
  chamBranchU = 0.45;
  chamBranchDir = 1;
  chamClimbDir = 0;
  chamGoalSurface: 'branch' | 'trunk' | 'ground' = 'branch';
  chamGoalTreeIdx = 0;
  chamGoalBranchIdx = 0;
  chamGoalBranchU = 0.45;
  chamGoalY = 420;
  chamGoalX = 400;
  chamHanging = false;
  chamTongueTarget?: Coin;
  chamTongueTimer = 0;
  chamTongueX = 0;
  chamTongueY = 0;
  chamTongueCaught = false;
  chamTongueChecked = false;
  hidden = false;
  hometown: string;
  purchaseDate: string;
  mentalState: string;
  additionalNotes: string;
  colorVariant?: BirdColorVariant;
  isMamaSpawn = false;
  private wasHungry = false;
  chirpTimer = 3.5 + Math.random() * 6.5;
  isRoyal = false;

  constructor(
    private scene: AviaryScene,
    x: number,
    y: number,
    stage: number,
    public mama = false,
    public rare = false,
    speciesKey = 'sparrow',
    public isFeeder = false,
    colorVariant?: BirdColorVariant
  ) {
    this.stage = stage;
    this.species = getSpeciesDef(speciesKey);
    this.colorVariant = colorVariant;
    if (this.species.behavior === 'breeder') this.mama = true;
    this.coinT = 4 + Math.random() * 5;
    const texKey = (this.mama && this.species.key !== 'phoenix') ? 'mama' : this.species.key;
    const f = makeFlyer(scene, texKey, x, y, 10, stage);
    this.body = f.body;
    this.bodyShadow = f.bodyShadow;
    this.wing = f.wing;
    this.wingBack = f.wingBack;
    this.wingShadow = f.wingShadow;
    this.flip = f.flip;
    this.spr = f.spr;
    this.crown = scene.add.image(2, -34, 'crown').setRotation(0.2).setVisible(stage === 3 && !this.mama && !this.isFeeder);
    this.flip.add(this.crown);
    this.badge = scene.add.image(-10, -46, 'spark').setTint(0xffd23f).setVisible(rare);
    this.flip.add(this.badge);
    this.eyelid = scene.add.image(10, -5, 'bird_eyelid').setScale(0.85).setVisible(false);
    this.flip.add(this.eyelid);
    this.beakTwig = scene.add.image(33, -1, 'sparrow_twig').setOrigin(0.45, 0.55).setScale(0.95).setVisible(false);
    this.flip.add(this.beakTwig);

    if (colorVariant) {
      this.applyColorVariant(colorVariant);
    }

    // Clean single soft ground shadow
    const shadowC = scene.add.container(x, y + 36).setDepth(4);
    if (stage === 0 && !isFeeder) {
      unlockAchievement('first_chick', scene);
    }
    const sOuter = scene.add.ellipse(0, 0, 44, 14, 0x050e1c, 0.22);
    shadowC.add(sOuter);
    this.shadow = shadowC;

    const hometowns: Record<string, string> = {
      sparrow: 'Orlando, Fla.',
      canary: 'Canary Islands',
      mama: 'Blossom Sanctuary',
      forest_falcon: 'Emerald Rainforest',
      mantis: 'Orchid Conservatory',
      chameleon: 'Madagascar Canopy',
      horned_frog: 'Amazonian Basin',
      tree_monitor: 'Papua Cloud Forest',
      tree_creeper: 'Redwood Hollows',
      toucan: 'Costa Rica Treetops',
      piranha_finch: 'Alpine Cliff Peaks',
      owl: 'Sherwood Forest',
      infiltrator: 'Definitely A Nest',
      phoenix: 'Volcanic Mystic Peak',
    };
    this.hometown = hometowns[this.species.key] ?? 'Canopy Aviary';
    const nowDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
    this.purchaseDate = nowDate;
    const states = ['TOTALLY STOKED', 'FEELING REGAL', 'CONTENT', 'CURIOUS EXPLORER', 'VIBING IN THE CANOPY'];
    this.mentalState = states[Math.floor(Math.random() * states.length)];
    const notes: Record<string, string> = {
      sparrow: 'LIKES ENTOMOLOGY, WINDOW TINTING, AND SINGING.',
      canary: 'CAN SING THE ENTIRE FIRST MOVEMENT OF BEETHOVEN’S 5TH.',
      mama: 'LOVES WEAVING COMPACT TWIG NESTS AND TEACHING FLEDGLINGS.',
      forest_falcon: 'AGILE CANOPY RAPTOR. HUNTS FEEDER CHICKS AND FLUSHES BEETLES.',
      mantis: 'PRACTICES MARTIAL ARTS ON LEAVES. DROPS PRIZED ORCHID MOTHS.',
      chameleon: 'CAN LOOK TWO DIRECTIONS AT ONCE WHILE SNATCHING ORCHID MOTHS.',
      horned_frog: 'PATIENT AMBUSH RIBBITER. SNAPS UP CHICKS WITH A STICKY TONGUE.',
      tree_monitor: 'ARBOREAL SPRINTER THAT SHAKES GOLDEN TREE BEETLES FROM BARK.',
      tree_creeper: 'METICULOUS BARK INSPECTOR. NEVER MISSES A HIDDEN TREE GRUB.',
      toucan: 'JUGGLES GOLDEN TREE BEETLES MID-AIR AND DROPS FOREST PEARLS.',
      piranha_finch: 'DIVES AT 240 MPH. PREFERS FRESH FEEDER CHICKS OVER SEEDS.',
      owl: 'HAS READ ENCYCLOPEDIA BRITANNICA TWICE. APEX NIGHT HUNTER.',
      infiltrator: 'PURRS LOUDLY WHEN HAPPY. INSISTS IT IS A NORMAL SONGBIRD.',
      phoenix: 'IMMORTAL GLOW. REFUSES TO SLEEP IN COLD ROOMS.',
    };
    this.additionalNotes = notes[this.species.key] ?? this.species.desc.toUpperCase();

    this.turnFromDir = this.dir;
    this.turnToDir = this.dir;
    this.turnProgress = 1.0;

    if (this.species.key === 'chameleon') {
      this.initChameleonOnTree();
      this.state = 'wander';
      this.pause = 14 + Math.random() * 8;
    } else {
      this.pickSky();
    }
  }

  get isBreeder() {
    return this.mama || this.species.behavior === 'breeder';
  }

  updateTextures() {
    const texKey = (this.mama && this.species.key !== 'phoenix') ? 'mama' : this.species.key;
    const s = Math.min(2, Math.max(0, this.stage));
    const bodyKey = this.scene.textures.exists(`bird_${texKey}_${s}`) ? `bird_${texKey}_${s}` : `bird_${texKey}`;
    const wingKey = this.scene.textures.exists(`wing_${texKey}_${s}`) ? `wing_${texKey}_${s}` : `wing_${texKey}`;

    this.body.setTexture(bodyKey);
    this.wing.setTexture(wingKey);
    this.wing.setVisible(true);

    const wingX = s === 0 ? -4 : s === 1 ? -6 : -8;
    const wingY = s === 0 ? 3 : s === 1 ? 4 : 5;
    this.wing.setPosition(wingX, wingY).setOrigin(0.78, 0.5);

    if (this.wingBack) {
      this.wingBack.setTexture(wingKey);
      this.wingBack.setPosition(wingX - 2, wingY - 3).setOrigin(0.78, 0.5);
      this.wingBack.setVisible(true);
      this.wingBack.setTint(0x71717a);
    }

    this.eyelid.setPosition(s === 0 ? 8 : s === 1 ? 10 : 13, s === 0 ? -4 : s === 1 ? -5 : -6);
    this.beakTwig.setPosition(s === 0 ? 22 : s === 1 ? 28 : 33, s === 0 ? -1 : s === 1 ? 0 : -1);
    this.beakTwig.setOrigin(0.45, 0.55);
    this.beakTwig.setScale(s === 0 ? 0.75 : s === 1 ? 0.85 : 0.95);
    this.crown.setPosition(4, -36);
    this.crown.setVisible((this.stage === 3 && !this.mama && !this.isFeeder) || this.isRoyal);
    if (this.isRoyal) {
      this.crown.setScale(this.stage === 0 ? 0.72 : this.stage === 1 ? 0.82 : 0.95);
    }
    if (this.colorVariant) {
      this.applyColorVariant(this.colorVariant);
    }
  }

  applyColorVariant(variant?: BirdColorVariant) {
    this.colorVariant = variant;
    if (!variant || variant === 'normal') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.clearTint();
      this.wing.clearTint();
      return;
    }
    if (variant === 'translucent') {
      this.body.setAlpha(0.52);
      this.wing.setAlpha(0.62);
      this.body.setTint(0x93c5fd);
      this.wing.setTint(0xc7d2fe);
    } else if (variant === 'golden') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0xffd700);
      this.wing.setTint(0xf59e0b);
    } else if (variant === 'sapphire') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0x38bdf8);
      this.wing.setTint(0x2563eb);
    } else if (variant === 'emerald') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0x4ade80);
      this.wing.setTint(0x16a34a);
    } else if (variant === 'ruby') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0xf43f5e);
      this.wing.setTint(0xbe123c);
    } else if (variant === 'amethyst') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0xc084fc);
      this.wing.setTint(0x7e22ce);
    } else if (variant === 'inverted') {
      this.body.setAlpha(1.0);
      this.wing.setAlpha(1.0);
      this.body.setTint(0x06b6d4);
      this.wing.setTint(0xf43f5e);
    }
  }

  /** Instantly grows the bird one stage (growth potion). Does not work on farm chicks or feeder birds. */
  growNow() {
    if (this.isFeeder || this.isMamaSpawn) return;
    if (!this.isBreeder && this.stage < 3) {
      this.addUnits(STAGE_UNITS[this.stage] - this.units);
      this.updateTextures();
      if (this.stage >= 2) {
        unlockAchievement('first_adult', this.scene);
      }
    }
  }

  get scale() {
    const isFalcon = this.species.key === 'piranha_finch' || this.species.key === 'falcon';
    const base = (this.isBreeder && this.species.key !== 'phoenix') ? 0.78 : STAGE_SCALE[this.stage];
    return isFalcon ? base * 1.55 : base;
  }

  private footOffset(sp?: Spot | boolean) {
    const s = Math.min(2, Math.max(0, this.stage));
    const localFeet = s === 0 ? 26 : s === 1 ? 32 : 37;
    // On a regular branch, feet rest right on the top wood surface (sp.y + 1)
    // In a nest, the bird sits slightly settled down into the nesting bowl (~10px deeper),
    // but ONLY if the nest has actually been constructed (nestStage >= 1)!
    let isBuiltNest = false;
    if (typeof sp === 'object' && sp !== null) {
      isBuiltNest = !!sp.nest && (sp.nestStage ?? 0) >= 1;
    } else if (typeof sp === 'boolean') {
      isBuiltNest = sp;
    }
    const settle = isBuiltNest ? 10 * this.scale : 0;
    return (localFeet * this.scale) - 1 - settle;
  }

  private initChameleonOnTree() {
    const trees = this.scene.currentLayout?.trees ?? [];
    if (trees.length > 0) {
      this.chamTreeIdx = Math.floor(Math.random() * trees.length);
      const tr = trees[this.chamTreeIdx];
      const frontBranchIdxs = tr.branches
        .map((b, i) => ({ b, i }))
        .filter(({ b }) => (b.depth ?? 0) >= -0.05)
        .map(({ i }) => i);
      if (frontBranchIdxs.length > 0) {
        this.chamBranchIdx = Phaser.Utils.Array.GetRandom(frontBranchIdxs);
        const br = tr.branches[this.chamBranchIdx];
        this.chamSurface = 'branch';
        this.chamBranchU = 0.18 + Math.random() * 0.24;
        this.chamBranchDir = 1;
        this.dir = br.x >= br.from[0] ? 1 : -1;
        this.spr.x = Phaser.Math.Linear(br.from[0], br.x, this.chamBranchU);
        this.spr.y = Phaser.Math.Linear(br.from[1], br.y, this.chamBranchU);
      } else {
        this.chamSurface = 'trunk';
        this.spr.x = tr.trunkX;
        this.spr.y = 420;
      }
    } else {
      this.chamSurface = 'ground';
      this.spr.y = 592;
    }
    this.chamGoalSurface = this.chamSurface;
    this.chamGoalTreeIdx = this.chamTreeIdx;
    this.chamGoalBranchIdx = this.chamBranchIdx;
    this.chamGoalBranchU = this.chamBranchU;
    this.chamGoalX = this.spr.x;
    this.chamGoalY = this.spr.y;
    this.tx = this.spr.x;
    this.ty = this.spr.y;
  }

  private pickChameleonTarget() {
    this.chamHanging = false;
    const trees = this.scene.currentLayout?.trees ?? [];
    if (trees.length === 0) {
      this.chamGoalSurface = 'ground';
      this.chamGoalX = Phaser.Math.Between(140, W - 140);
      this.chamGoalY = 592;
      this.tx = this.chamGoalX;
      this.ty = 592;
      return;
    }
    const targetTreeIdx = Math.random() < 0.8 ? this.chamTreeIdx : Math.floor(Math.random() * trees.length);
    const tr = trees[targetTreeIdx] ?? trees[0];
    this.chamGoalTreeIdx = targetTreeIdx;
    const frontBranchIdxs = tr.branches
      .map((b, i) => ({ b, i }))
      .filter(({ b }) => (b.depth ?? 0) >= -0.05)
      .map(({ i }) => i);
    if (frontBranchIdxs.length > 0 && Math.random() < 0.72) {
      this.chamGoalSurface = 'branch';
      this.chamGoalBranchIdx = Phaser.Utils.Array.GetRandom(frontBranchIdxs);
      this.chamGoalBranchU = 0.18 + Math.random() * 0.24;
      const br = tr.branches[this.chamGoalBranchIdx];
      this.tx = Phaser.Math.Linear(br.from[0], br.x, this.chamGoalBranchU);
      this.ty = Phaser.Math.Linear(br.from[1], br.y, this.chamGoalBranchU);
    } else {
      this.chamGoalSurface = 'trunk';
      this.chamGoalY = Phaser.Math.Between(Math.round((tr.topY ?? 230) + 55), 530);
      this.tx = tr.trunkX;
      this.ty = this.chamGoalY;
    }
  }

  /** Picks a perch point on a tree trunk, wooden branch stem, or upper canopy, avoiding all bird nest spots. */
  private pickTreeSurfacePoint(): { x: number; y: number } {
    const trees = this.scene.currentLayout?.trees ?? [];
    const nests = this.scene.spots.filter((s) => s.nest);
    const farFromNests = (px: number, py: number) =>
      nests.every((ns) => Phaser.Math.Distance.Between(px, py, ns.x, ns.y) >= 58);

    if (trees.length > 0) {
      // Non-bird ambush animals prefer staying on their current tree (80% chance) so they walk less
      let currentTree = trees[0];
      let minTx = Math.abs(this.spr.x - currentTree.trunkX);
      for (const t of trees) {
        const d = Math.abs(this.spr.x - t.trunkX);
        if (d < minTx) {
          minTx = d;
          currentTree = t;
        }
      }
      for (let attempt = 0; attempt < 12; attempt++) {
        const tr = Math.random() < 0.80 ? currentTree : Phaser.Utils.Array.GetRandom(trees);
        const roll = Math.random();
        let px = tr.trunkX;
        let py = 420;
        if (roll < 0.50 && tr.branches.length > 0) {
          // Along wooden branch stem (avoiding tip/nest)
          const br = Phaser.Utils.Array.GetRandom(tr.branches);
          const t = 0.22 + Math.random() * 0.58;
          px = Phaser.Math.Linear(br.from[0], br.x, t);
          py = Phaser.Math.Linear(br.from[1], br.y, t) - 28 * this.scale;
        } else if (roll < 0.78) {
          // Tree trunk bark
          px = tr.trunkX + (Math.random() - 0.5) * 14;
          py = Phaser.Math.Between(Math.round((tr.topY ?? 230) + 45), 535);
        } else {
          // Upper canopy foliage
          px = tr.trunkX + (Math.random() - 0.5) * 170;
          py = (tr.topY ?? 230) - 10 + Math.random() * 48;
        }
        if (farFromNests(px, py)) {
          return { x: Phaser.Math.Clamp(px, 80, W - 80), y: Phaser.Math.Clamp(py, 130, 582) };
        }
      }
      const tr = Phaser.Utils.Array.GetRandom(trees);
      return { x: tr.trunkX, y: 440 };
    }
    return { x: Phaser.Math.Between(140, W - 140), y: 582 };
  }

  private pickSky() {
    const isNonBird =
      this.species.key === 'mantis' ||
      this.species.key === 'chameleon' ||
      this.species.key === 'horned_frog' ||
      this.species.key === 'tree_monitor';

    if (this.species.key === 'chameleon') {
      this.leaveSpot();
      this.pickChameleonTarget();
      this.state = 'wander';
      return;
    }
    if (isNonBird) {
      this.leaveSpot();
      const pt = this.pickTreeSurfacePoint();
      this.tx = pt.x;
      this.ty = pt.y;
      this.state = 'wander';
      return;
    }

    const isFalcon = this.species.key === 'piranha_finch' || this.species.key === 'falcon';
    if (isFalcon) {
      // Peregrine Falcon: can rest on any non-nest tree branch (preferring upper branches) when well-fed, or soar across the sky!
      if (this.fullness > 45 && Math.random() < 0.52) {
        const falconSpots = this.scene.spots.filter((s) => !s.nest && !s.bird && !s.reserved);
        if (falconSpots.length > 0) {
          const upper = falconSpots.filter((s) => s.y <= 380);
          const s = Phaser.Utils.Array.GetRandom(upper.length > 0 ? upper : falconSpots);
          s.bird = this;
          this.spot = s;
          this.state = 'toSpot';
          return;
        }
      }
      this.tx = Phaser.Math.Between(100, W - 100);
      this.ty = Phaser.Math.Between(55, 125);
      return;
    }

    // Meaningful bird flight:
    // 1. If well-fed, seek out an empty branch spot to rest and preen!
    // Nests (s.nest) are preserved strictly for nest-making birds ready to lay; all non-nest branch spots are free game for all species!
    if (this.fullness > 58 && Math.random() < 0.52) {
      const wantsNest = this.isBreeder && this.stage >= 1 && this.layT <= 0;
      const candidates = this.scene.spots.filter(
        (s) => !s.bird && !s.reserved && !s.mamaExclusive && (wantsNest ? s.nest && (s.nestStage ?? 0) >= 6 && !s.egg : !s.nest)
      );
      const fallbackBranches =
        candidates.length > 0 ? candidates : this.scene.spots.filter((s) => !s.bird && !s.reserved && !s.nest);
      if (fallbackBranches.length > 0) {
        const chosen = Phaser.Utils.Array.GetRandom(fallbackBranches);
        chosen.bird = this;
        this.spot = chosen;
        this.state = 'toSpot';
        return;
      }
    }

    // 2. 30% chance to flock and cruise alongside another flockmate!
    const flockmates = this.scene.birds.filter((b) => b !== this && !b.dead);
    if (flockmates.length > 0 && Math.random() < 0.3) {
      const buddy = Phaser.Utils.Array.GetRandom(flockmates);
      const ang = Math.random() * Math.PI * 2;
      const r = Phaser.Math.Between(45, 110);
      this.tx = Phaser.Math.Clamp(buddy.spr.x + Math.cos(ang) * r, 80, W - 80);
      this.ty = Phaser.Math.Clamp(buddy.spr.y + Math.sin(ang) * r, 90, 480);
      return;
    }

    // 3. 20% chance to swoop down to explore near tree roots!
    const isHunter = this.species.behavior === 'carnivore' || this.species.behavior === 'apex';
    if (!isHunter && this.species.key !== 'toucan' && Math.random() < 0.20) {
      const trees = this.scene.currentLayout?.trees;
      if (trees && trees.length > 0) {
        const tree = Phaser.Utils.Array.GetRandom(trees);
        const groundX = Phaser.Math.Clamp(tree.trunkX + Phaser.Math.Between(-80, 80), 80, W - 80);
        const danger = this.scene.predators.some(
          (p) => !p.dying && (p.kind === 'cat' || p.kind === 'snake') && Math.abs(p.spr.x - groundX) < 180
        );
        if (!danger) {
          this.tx = groundX;
          this.ty = 596 + Math.random() * 16;
          return;
        }
      }
    }

    // 4. Cruising flight path
    this.tx = Phaser.Math.Between(80, W - 80);
    this.ty = Phaser.Math.Between(90, 480);
  }

  leaveSpot() {
    if (this.spot) {
      this.spot.bird = undefined;
      this.spot = undefined;
    }
    if (this.buildTarget) {
      this.buildTarget.reserved = false;
      this.buildTarget = undefined;
    }
  }

  /** Knocks the bird backward/downward when bumped by a stronger entity or predator! */
  knockdown(srcX: number, srcY: number) {
    if (this.dead || this.hidden || this.state === 'tumble' || this.state === 'shakeOff' || this.state === 'tangled' || this.knockdownCooldown > 0) return;
    this.leaveSpot();
    this.state = 'tumble';
    const dx = this.spr.x - srcX;
    const sign = dx >= 0 ? 1 : -1;
    this.tumbleVx = sign * (110 + Math.random() * 50);
    this.tumbleVy = -30; // initial pop before tumbling down
    this.tumbleRot = sign * (4.2 + Math.random() * 2.2);
    this.knockdownCooldown = 3.6;
    this.tumbleTime = 0;

    this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 5);
    playEntityBonkSound();
  }

  /** Wraps the bird in sticky spider silk, immobilizing it and causing it to tumble to earth! */
  tangleInSilk() {
    if (this.dead || this.hidden || this.state === 'tangled') return;
    this.leaveSpot();
    this.state = 'tangled';
    this.tangledTimer = 3.8;
    this.tumbleVx = (Math.random() - 0.5) * 40;
    this.tumbleVy = 70; // falls to ground wrapped in silk

    if (!this.silkCocoonImg) {
      this.silkCocoonImg = this.scene.add.image(0, 0, 'silk_cocoon').setScale(this.scale * 1.15).setDepth(15);
      this.flip.add(this.silkCocoonImg);
    }
    this.silkCocoonImg.setVisible(true);
    this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 8);
    this.scene.burst(this.spr.x, this.spr.y, 0x38bdf8, 4);
    this.scene.toast('🕸️ A bird was entangled in spider silk! Click it to cut it free!');
    playBirdChirpSound('peep', 0.9);
  }

  /** Cuts or shakes off the spider silk, freeing the bird to fly once again! */
  breakFreeFromSilk() {
    if (this.state !== 'tangled') return;
    this.state = 'wander';
    this.pause = 0.4;
    this.spr.rotation = 0;
    this.flip.rotation = 0;
    if (this.silkCocoonImg) {
      this.silkCocoonImg.destroy();
      this.silkCocoonImg = undefined;
    }
    this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 14);
    this.scene.burst(this.spr.x, this.spr.y, 0x38bdf8, 8);
    playBirdChirpSound(this.stage === 0 ? 'peep' : 'happy', 1.0);
    this.scene.toast('The bird broke free from the spider silk!');
  }

  /**
   * Lands the bird on the ground to peck crumbs and hop around like a real wild bird!
   */
  startGroundForage(groundY?: number) {
    this.leaveSpot();
    this.state = 'groundForage';
    this.groundTimer = 3.0 + Math.random() * 2.2; // Stay on ground for 3-5 seconds
    const targetY = groundY ?? (594 + Math.random() * 16);
    this.groundTargetY = targetY;
    this.spr.y = targetY;
    this.spr.rotation = 0;
    this.flip.rotation = 0;
    this.isHopping = false;
    this.hopProgress = 0;
    this.hopCooldown = 0.15 + Math.random() * 0.25;
    this.peckTimer = 0.2 + Math.random() * 0.25;
    this.isPecking = false;
    this.peckProgress = 0;
    // Tiny grass rustle puff upon landing
    this.scene.burst(this.spr.x, targetY + 6, 0x4ade80, 4);
    this.scene.burst(this.spr.x, targetY + 8, 0xa3e635, 3);
  }

  addUnits(n: number) {
    if (this.isFeeder) return;
    this.units += n * (this.rare ? 2 : 1);
    // Regular feeding only matures birds to Adult (Stage 2). Stage 3 (King Songbird) is a special late-game coronation!
    if (!this.isBreeder && this.stage < 2 && this.units >= STAGE_UNITS[this.stage]) {
      this.stage++;
      this.updateTextures();
      playBirdEvolveSound();
      this.scene.burst(this.spr.x, this.spr.y, 0xffe45e, 14);
      this.scene.floatText(this.spr.x, this.spr.y - 40, 'Grew up!', '#fff3c4', '#8a5a00');
      if (this.stage === 2) {
        unlockAchievement('first_adult', this.scene);
      }
    } else if (this.isRoyal && this.stage === 2 && this.units >= 25) {
      this.stage = 3;
      this.updateTextures();
      playBirdEvolveSound();
      this.scene.burst(this.spr.x, this.spr.y, 0xffd700, 28);
      this.scene.floatText(this.spr.x, this.spr.y - 45, '👑 CORONATION! ROYAL ASCENSION! 👑', '#ffd700', '#78350f');
      this.scene.toast('👑 The Royal Heir has reached full King Songbird majesty!');
      if (this.scene.challengeId === 'royal_hatchling') {
        this.scene.winRoyalChallenge();
      }
    }
  }

  applyName(newName: string) {
    this.name = newName.trim();
    const low = this.name.toLowerCase();

    this.accessory?.destroy();
    this.accessory = undefined;
    this.eyepatch?.destroy();
    this.eyepatch = undefined;
    this.glasses?.destroy();
    this.glasses = undefined;

    this.easterEgg = null;
    this.body.clearTint();
    this.wing.clearTint();

    if (low === 'icarus') {
      this.easterEgg = 'icarus';
      this.body.setTint(0xffaa00);
      this.wing.setTint(0xff5500);
    } else if (low === 'archimedes') {
      this.easterEgg = 'archimedes';
      this.body.setTint(0xfafafa);
      this.wing.setTint(0xeeeeee);
      this.glasses = this.scene.add.image(14, -2, 'glasses_archimedes').setScale(0.85);
      this.flip.add(this.glasses);
    } else if (low === 'woodstock') {
      this.easterEgg = 'woodstock';
      this.body.setTint(0xffeb3b);
      this.wing.setTint(0xfdd835);
    } else if (low === 'hedwig') {
      this.easterEgg = 'hedwig';
      this.body.setTint(0xffffff);
      this.wing.setTint(0xefefef);
    } else if (low === 'twitter' || low === 'larry') {
      this.easterEgg = 'twitter';
      this.body.setTint(0x1da1f2);
      this.wing.setTint(0x0c85d0);
    } else if (low === 'polly') {
      this.easterEgg = 'polly';
      this.accessory = this.scene.add.image(14, -36, 'hat_pirate').setScale(0.9);
      this.eyepatch = this.scene.add.image(18, -4, 'eyepatch').setScale(0.75);
      this.flip.add([this.accessory, this.eyepatch]);
    } else if (low === 'santa' || low === 'kringle') {
      this.easterEgg = 'santa';
      this.accessory = this.scene.add.image(12, -40, 'hat_santa').setScale(0.9);
      this.flip.add(this.accessory);
    } else if (low === 'phoenix') {
      this.easterEgg = 'phoenix';
      this.body.setTint(0xff3d00);
      this.wing.setTint(0xff9100);
    } else if (low === 'nemo' || low === 'prego') {
      this.easterEgg = 'nemo';
      this.body.setTint(0xff6d00);
      this.wing.setTint(0xffffff);
    }

    if (this.name) {
      if (!this.nameTag) {
        this.nameTag = this.scene.add
          .text(0, -56, this.name, {
            fontFamily: FONT,
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#1a0d05',
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        this.spr.add(this.nameTag);
      } else {
        this.nameTag.setText(this.name);
        this.nameTag.setVisible(true);
      }
    } else if (this.nameTag) {
      this.nameTag.setVisible(false);
    }
  }

  setGooglyEyes(enabled: boolean) {
    if (enabled) {
      if (!this.googly1 || !this.googly2) {
        this.googly1 = this.scene.add.image(12, -4, 'googly_eye').setScale(0.7);
        this.googly2 = this.scene.add.image(22, -6, 'googly_eye').setScale(0.85);
        this.flip.add([this.googly1, this.googly2]);
      }
      this.googly1.setVisible(true);
      this.googly2.setVisible(true);
    } else {
      this.googly1?.setVisible(false);
      this.googly2?.setVisible(false);
    }
  }

  setUmbrella(enabled: boolean) {
    if (enabled) {
      if (!this.umbrella) {
        this.umbrella = this.scene.add.image(-12, -44, 'umbrella').setScale(0.9);
        this.flip.add(this.umbrella);
      }
      this.umbrella.setVisible(true);
    } else {
      this.umbrella?.setVisible(false);
    }
  }

  private stepChameleonSurface(speed: number, dt: number): boolean {
    const trees = this.scene.currentLayout?.trees ?? [];
    if (trees.length === 0) {
      this.chamSurface = 'ground';
      const dx = this.chamGoalX - this.spr.x;
      if (Math.abs(dx) < 8) return true;
      this.dir = dx >= 0 ? 1 : -1;
      this.spr.x += this.dir * Math.min(Math.abs(dx), speed * dt);
      this.spr.y = 592;
      return false;
    }

    const groundY = 592;
    const curTree = trees[this.chamTreeIdx] ?? trees[0];
    const dstTree = trees[this.chamGoalTreeIdx] ?? trees[0];
    const sameTree = this.chamTreeIdx === this.chamGoalTreeIdx && this.chamGoalSurface !== 'ground';

    if (this.chamSurface === 'branch') {
      const br = curTree.branches[this.chamBranchIdx] ?? curTree.branches[0];
      if (!br) {
        this.chamSurface = 'trunk';
        this.spr.x = curTree.trunkX;
        return false;
      }
      const brLen = Math.max(40, Math.hypot(br.x - br.from[0], br.y - br.from[1]));
      const du = (speed / brLen) * dt;
      const onGoalBranch = sameTree && this.chamGoalSurface === 'branch' && this.chamBranchIdx === this.chamGoalBranchIdx;
      const targetU = onGoalBranch ? this.chamGoalBranchU : 0;
      const diff = targetU - this.chamBranchU;

      if (Math.abs(diff) <= du + 0.015) {
        this.chamBranchU = targetU;
        this.spr.x = Phaser.Math.Linear(br.from[0], br.x, this.chamBranchU);
        this.spr.y = Phaser.Math.Linear(br.from[1], br.y, this.chamBranchU);
        if (onGoalBranch) return true;
        // Reached trunk base of this branch
        this.chamSurface = 'trunk';
        this.spr.x = curTree.trunkX;
        this.spr.y = br.from[1];
        return false;
      }

      const stepSign = Math.sign(diff);
      this.chamBranchU = Phaser.Math.Clamp(this.chamBranchU + stepSign * du, 0, 1);
      const branchOutDir = br.x >= br.from[0] ? 1 : -1;
      this.chamBranchDir = stepSign >= 0 ? 1 : -1;
      this.dir = stepSign >= 0 ? branchOutDir : -branchOutDir;
      this.spr.x = Phaser.Math.Linear(br.from[0], br.x, this.chamBranchU);
      this.spr.y = Phaser.Math.Linear(br.from[1], br.y, this.chamBranchU);
      return false;
    }

    if (this.chamSurface === 'trunk') {
      this.spr.x = curTree.trunkX;
      let targetY = groundY;
      if (sameTree) {
        if (this.chamGoalSurface === 'branch') {
          const dstBr = curTree.branches[this.chamGoalBranchIdx] ?? curTree.branches[0];
          targetY = dstBr ? dstBr.from[1] : this.chamGoalY;
        } else {
          targetY = this.chamGoalY;
        }
      }
      const dy = targetY - this.spr.y;
      this.chamClimbDir = dy >= 0 ? 1 : -1;
      const step = speed * dt;
      if (Math.abs(dy) <= step + 4) {
        this.spr.y = targetY;
        if (sameTree) {
          if (this.chamGoalSurface === 'branch') {
            this.chamSurface = 'branch';
            this.chamBranchIdx = this.chamGoalBranchIdx;
            this.chamBranchU = 0.02;
            const dstBr = curTree.branches[this.chamBranchIdx];
            this.chamBranchDir = 1;
            this.dir = dstBr && dstBr.x >= dstBr.from[0] ? 1 : -1;
            return false;
          }
          return true;
        }
        this.chamSurface = 'ground';
        this.spr.y = groundY;
        return false;
      }
      this.spr.y += this.chamClimbDir * step;
      return false;
    }

    // Ground crawl between trees
    this.spr.y = groundY;
    const dstX = this.chamGoalSurface === 'ground' ? this.chamGoalX : dstTree.trunkX;
    const dx = dstX - this.spr.x;
    this.dir = dx >= 0 ? 1 : -1;
    const step = speed * dt;
    if (Math.abs(dx) <= step + 6) {
      this.spr.x = dstX;
      if (this.chamGoalSurface === 'ground') return true;
      this.chamTreeIdx = this.chamGoalTreeIdx;
      this.chamSurface = 'trunk';
      this.chamClimbDir = -1;
      return false;
    }
    this.spr.x += this.dir * step;
    return false;
  }

  private crawlReptileTo(_tx: number, _ty: number, speed: number, dt: number): boolean {
    return this.stepChameleonSurface(speed, dt);
  }

  /** Whip-fast long-range tongue strike that catches a moth and reels it back into the chameleon's mouth. */
  private updateChameleonTongue(dt: number): boolean {
    const target = this.chamTongueTarget;
    if (!target || this.chamTongueTimer <= 0) return false;
    if (target.collected) {
      this.chamTongueTarget = undefined;
      this.chamTongueTimer = 0;
      this.chamTongueCaught = false;
      this.chamTongueChecked = false;
      return false;
    }

    const prevT = this.chamTongueTimer;
    this.chamTongueTimer += dt;
    if (prevT === 0 || this.chamTongueTimer < 0.65) {
      // 0..0.65s: turn body & head slowly to track the moth before firing
      this.chamTongueCaught = false;
      this.chamTongueChecked = false;
      this.chamHanging = false;
      const wantDir = target.img.x >= this.spr.x ? 1 : -1;
      this.dir = wantDir;
      if (this.chamSurface === 'branch') {
        const tr = this.scene.currentLayout?.trees?.[this.chamTreeIdx];
        const br = tr?.branches?.[this.chamBranchIdx];
        if (br) {
          const branchOutDir = br.x >= br.from[0] ? 1 : -1;
          this.chamBranchDir = wantDir === branchOutDir ? 1 : -1;
        }
      } else if (this.chamSurface === 'trunk') {
        this.chamClimbDir = target.img.y >= this.spr.y ? 1 : -1;
      }
      this.chamTongueX = target.img.x;
      this.chamTongueY = target.img.y;
    } else if (this.chamTongueTimer >= 0.76) {
      if (!this.chamTongueChecked) {
        this.chamTongueChecked = true;
        const hitDist = Phaser.Math.Distance.Between(this.chamTongueX, this.chamTongueY, target.img.x, target.img.y);
        this.chamTongueCaught = hitDist < 48;
      }
      if (this.chamTongueCaught) {
        // 0.76..0.98s: reel the caught moth straight back into the chameleon's mouth
        const pull = Math.min(1, dt * 18);
        target.img.x = Phaser.Math.Linear(target.img.x, this.spr.x, pull);
        target.img.y = Phaser.Math.Linear(target.img.y, this.spr.y, pull);
        this.chamTongueX = target.img.x;
        this.chamTongueY = target.img.y;
      }
    }

    if (this.chamTongueCaught && this.chamTongueTimer >= 0.98) {
      this.scene.eatBeetle(this, target);
      this.chamTongueTarget = undefined;
      this.chamTongueTimer = 0;
      this.chamTongueCaught = false;
      this.chamTongueChecked = false;
      this.state = 'wander';
      this.pause = 18 + Math.random() * 12;
      this.tx = this.spr.x;
      this.ty = this.spr.y;
    } else if (!this.chamTongueCaught && this.chamTongueChecked && this.chamTongueTimer >= 0.88) {
      // Missed! Retracted immediately; reset so it can aim and try again
      this.chamTongueTarget = undefined;
      this.chamTongueTimer = 0;
      this.chamTongueChecked = false;
    }
    return true;
  }

  private moveTo(tx: number, ty: number, speed: number, dt: number) {
    if (this.species.key === 'chameleon') {
      return this.crawlReptileTo(tx, ty, Math.min(speed, 44), dt);
    }
    const d = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tx, ty);
    if (d < 6) return true;
    const vx = ((tx - this.spr.x) / d) * speed;
    const vy = ((ty - this.spr.y) / d) * speed;
    this.spr.x += vx * dt;
    this.spr.y += vy * dt;
    if (Math.abs(tx - this.spr.x) > 12) {
      this.dir = tx > this.spr.x ? 1 : -1;
    }

    this.spr.setScale(this.scale, this.scale);

    // Natural Aerodynamic Dive Pitch:
    // When seeking food downward, tilt into the dive smoothly!
    // The parent container spr is rotated: when facing right (dir=1), rotate clockwise (+).
    // When facing left (dir=-1), rotate counter-clockwise (-).
    // In both cases, the beak dives downward and tail tilts upward! Never dive with butt!
    if (this.state === 'seek' && vy > 30) {
      const divePitch = Math.min(0.85, (vy / speed) * 0.95);
      this.spr.rotation = Phaser.Math.Linear(this.spr.rotation, this.dir * divePitch, 0.22);
    } else {
      this.spr.rotation = Phaser.Math.Linear(this.spr.rotation, 0, 0.18);
    }
    this.flip.rotation = 0;

    return d - speed * dt < 6;
  }

  update(dt: number, t: number) {
    if (this.dead || !this.body?.scene) {
      const anySelf = this as any;
      if (anySelf.fireflyRing) {
        anySelf.fireflyRing.destroy();
        anySelf.fireflyRing = undefined;
      }
      return;
    }
    const anyFirefly = this as any;
    if (anyFirefly.fireflyShield) {
      anyFirefly.fireflyShieldT = (anyFirefly.fireflyShieldT ?? 0) - dt;
      if (anyFirefly.fireflyShieldT <= 0) {
        anyFirefly.fireflyShield = false;
        if (anyFirefly.fireflyRing) {
          anyFirefly.fireflyRing.destroy();
          anyFirefly.fireflyRing = undefined;
        }
      } else if (anyFirefly.fireflyRing) {
        anyFirefly.fireflyRing.setPosition(this.spr.x, this.spr.y);
        const pulse = 1 + Math.sin(t * 0.008) * 0.12;
        anyFirefly.fireflyRing.setScale(pulse);
        const fade = anyFirefly.fireflyShieldT < 1.0 ? Math.max(0.2, anyFirefly.fireflyShieldT) : 1;
        anyFirefly.fireflyRing.setAlpha(fade);
      }
    }
    if (this.hidden) {
      this.spr.setVisible(false);
      return;
    }
    if (!this.spr.visible) this.spr.setVisible(true);
    this.knockdownCooldown = Math.max(0, this.knockdownCooldown - dt);
    if (this.poisonTimer > 0) {
      this.poisonTimer -= dt;
      if (Math.random() < 0.16) {
        this.scene.burst(this.spr.x, this.spr.y, 0x84cc16, 1);
      }
      if (this.poisonTimer <= 0) {
        this.scene.floatText(this.spr.x, this.spr.y - 26, '☠️ POISONED!', '#a3e635', '#1a2e05');
        this.scene.killBird(this, 'eaten');
        return;
      }
    }
    const inCombat = this.scene.predators.some((p) => !p.dying && p.kind !== 'glutton');
    if (inCombat && this.hungerBubble) {
      this.hungerBubble.setVisible(false);
    }
    if (!inCombat) {
      if ((this.scene.testSandbox && !this.scene.testHunger) || this.isFeeder) {
        this.fullness = 100;
      } else {
        const baseHunger = this.isBreeder ? 4.0 : this.stage === 0 ? 5.2 : 4.4;
        const cricketBonus = this.scene.hasCompanion('cricket') ? 1 / 1.3 : 1;
        const tutMult =
          this.scene.level === 1 && !this.scene.sandbox && !this.scene.challengeId && !this.scene.roguelike ? 0.65 : 1;
        const hungerRate = baseHunger * this.metabolism * cricketBonus * tutMult;
        this.fullness = Math.max(0, this.fullness - hungerRate * dt);
      }
      if (this.fullness <= 0) {
        this.sick = 1;
        this.hungerBubble?.setVisible(false);
        // In Insaniquarium, reaching 0 fullness after ~10s of being green causes starvation death!
        // In the aviary, farm chicks from Mama Dove can starve to death if still a baby!
        const canDie = !this.scene.sandbox || this.isFeeder || (this.isMamaSpawn && this.stage === 0);
        if (canDie) {
          this.scene.killBird(this, 'starved');
          return;
        }
      } else {
        this.sick = 0;
        if (!this.hidden && this.fullness < 55) {
          const tier: 'white' | 'yellow' | 'red' =
            this.fullness < 18 ? 'red' : this.fullness < 36 ? 'yellow' : 'white';
          if (!this.hungerBubble) {
            this.hungerBubble = this.scene.add.graphics().setDepth(22);
          }
          if (this.hungerTier !== tier) {
            this.hungerTier = tier;
            const fillCol = tier === 'red' ? 0xef4444 : tier === 'yellow' ? 0xfacc15 : 0xffffff;
            const strokeCol = tier === 'red' ? 0x450a0a : tier === 'yellow' ? 0x422006 : 0x0f172a;
            const g = this.hungerBubble;
            g.clear();
            g.lineStyle(2.2, strokeCol, 0.95);
            g.fillStyle(fillCol, 1);
            g.beginPath();
            g.moveTo(0, 6);
            g.lineTo(-8, -6);
            g.lineTo(0, -2.2);
            g.lineTo(8, -6);
            g.closePath();
            g.fillPath();
            g.strokePath();
          }
          this.hungerBubble.setVisible(true);
          const bobSpd = tier === 'red' ? 0.018 : tier === 'yellow' ? 0.011 : 0.006;
          const bobAmp = tier === 'red' ? 4.2 : tier === 'yellow' ? 3.2 : 2.2;
          const sc = tier === 'red' ? 1.18 + Math.sin(t * 0.02) * 0.1 : tier === 'yellow' ? 1.08 : 0.98;
          this.hungerBubble.setScale(sc);
          this.hungerBubble.setPosition(this.spr.x, this.spr.y - 28 * this.scale + Math.sin(t * bobSpd + this.phase) * bobAmp);
        } else if (this.hungerBubble) {
          this.hungerBubble.setVisible(false);
        }
        if (this.fullness < 50) {
          if (!this.wasHungry) {
            playHungryChirpSound();
            this.wasHungry = true;
          }
          // Insaniquarium hungry warning: distinct vibrant lime green!
          this.body.setTint(0x84cc16);
          this.wing.setTint(0x84cc16);
        } else {
          this.wasHungry = false;
          if (!this.easterEgg) {
            if (this.colorVariant) {
              if (this.colorVariant === 'rainbow') {
                const hue = (t * 0.00075 + this.phase * 0.1) % 1;
                const col = Phaser.Display.Color.HSVToRGB(hue, 0.85, 1.0).color;
                this.body.setTint(col);
                this.wing.setTint(col);
                if (Math.random() < 0.04) {
                  this.scene.burst(this.spr.x, this.spr.y, col, 1);
                }
              } else if (this.colorVariant === 'translucent') {
                const pulse = 0.46 + Math.sin(t * 0.004 + this.phase) * 0.12;
                this.body.setAlpha(pulse);
                this.wing.setAlpha(pulse + 0.12);
                this.body.setTint(0x93c5fd);
                this.wing.setTint(0xc7d2fe);
                if (Math.random() < 0.03) {
                  this.scene.burst(this.spr.x, this.spr.y, 0xe0f2fe, 1);
                }
              } else {
                this.applyColorVariant(this.colorVariant);
              }
            } else {
              this.body.clearTint();
              this.wing.clearTint();
            }
          }
        }
      }
    }
    // Periodic natural bird chirps & melodic trills
    if (!this.dead && !this.hidden && this.sick <= 0) {
      this.chirpTimer -= dt;
      if (this.chirpTimer <= 0) {
        this.chirpTimer = 5.0 + Math.random() * 9.0;
        if (this.stage === 0) {
          playBirdChirpSound('peep', 0.85);
        } else if (this.state === 'rest') {
          playBirdChirpSound('trill', 0.9);
          const noteChar = Math.random() < 0.5 ? '♪' : '♫';
          this.scene.floatText(this.spr.x + Phaser.Math.Between(-12, 12), this.spr.y - 32, noteChar, '#fde047', '#854d0e');
        } else {
          playBirdChirpSound(Math.random() < 0.5 ? 'chirp' : 'warble', 0.8);
        }
      }
    }
    if (this.rare) this.badge.setScale(1.4 + 0.4 * Math.sin(t * 0.006));
    if (this.isRoyal && Math.random() < 0.05) {
      this.scene.burst(this.spr.x + Phaser.Math.Between(-8, 8), this.spr.y - 28, 0xfde047, 1);
    }
    this.layT -= dt;

    // Lifelike blinking animation
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.eyelid.setVisible(true);
      if (this.blinkTimer <= -0.12) {
        this.eyelid.setVisible(false);
        this.blinkTimer = 3.2 + Math.random() * 4.0;
      }
    }

    // 2.5D Dynamic Multi-Tier Altitude Ground & Branch Shadow
    this.shadow.setVisible(!this.hidden && !this.dead);
    this.shadow.x = this.spr.x;

    let surfaceY = 594;
    if (this.state === 'rest' && this.spot) {
      surfaceY = this.spot.y + 1;
      this.shadow.y = surfaceY;
      this.shadow.setScale(this.scale * 0.75, this.scale * 0.35);
      this.shadow.setAlpha(0.38);
    } else if (this.state === 'groundForage') {
      surfaceY = this.groundTargetY + 5;
      this.shadow.y = surfaceY;
      const jumpHeight = Math.max(0, surfaceY - this.spr.y);
      const sMult = 1.0 - (jumpHeight / 15) * 0.15;
      this.shadow.setScale(this.scale * 0.85 * sMult, this.scale * 0.42 * sMult);
      this.shadow.setAlpha(0.42 - (jumpHeight / 15) * 0.1);
    } else {
      // Find nearest perch or canopy branch surface below the bird
      for (const sp of this.scene.spots) {
        if (Math.abs(sp.x - this.spr.x) < 38 && sp.y > this.spr.y && sp.y < surfaceY) {
          surfaceY = sp.y;
        }
      }
      this.shadow.y = surfaceY;
      const altitude = Math.max(0, surfaceY - this.spr.y);
      const altNorm = Phaser.Math.Clamp(altitude / 450, 0, 1);
      // High altitude: wider, softer; low altitude: tighter, darker, sharper
      const shadowScaleX = (0.7 + altNorm * 0.65) * this.scale;
      const shadowScaleY = (0.35 + altNorm * 0.25) * this.scale;
      const shadowAlpha = Phaser.Math.Clamp(0.38 - altNorm * 0.26, 0.08, 0.38);
      this.shadow.setScale(shadowScaleX, shadowScaleY);
      this.shadow.setAlpha(shadowAlpha);
    }

    // Maintain consistent top-left ambient light angle for body shadow
    this.bodyShadow.x = 5 * this.dir;
    this.bodyShadow.y = 7;

    // Easter Egg Flight Quirks
    if (this.easterEgg === 'icarus') {
      this.ty = Phaser.Math.Between(40, 110);
      if (Math.random() < 0.12) this.scene.burst(this.spr.x, this.spr.y, 0xffd700, 1);
    } else if (this.easterEgg === 'woodstock') {
      this.loopT += dt;
      this.flip.scaleY = Math.sin(this.loopT * 1.8) > 0.1 ? -1 : 1;
      this.spr.y += Math.sin(t * 0.012) * 1.6;
    } else if (this.easterEgg === 'twitter') {
      if (Math.random() < 0.07) this.scene.burst(this.spr.x, this.spr.y, 0x1da1f2, 1);
    } else if (this.easterEgg === 'nemo') {
      if (Math.random() < 0.08) this.scene.burst(this.spr.x, this.spr.y, 0x00e5ff, 1);
    } else if (this.easterEgg === 'polly') {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) {
        this.bubbleT = 16 + Math.random() * 12;
        this.scene.pollyChat(this);
      }
    }

    // Disco Mode Headbob
    if (this.scene.discoMode) {
      this.spr.y += Math.sin(t * 0.015 + this.phase) * 1.5;
    }

    if (
      (this as any).herdedUntil > this.scene.time.now &&
      this.state !== 'tumble' &&
      this.state !== 'shakeOff' &&
      this.state !== 'tangled'
    ) {
      this.moveTo(this.tx, this.ty, 235, dt);
      return;
    }

    const isHunter = this.species.behavior === 'carnivore' || this.species.behavior === 'apex';
    const isSpecialPredator =
      isHunter || this.species.key === 'chameleon' || this.species.key === 'toucan';
    const hungry = this.fullness < (isSpecialPredator ? 55 : 65);
    if (this.state !== 'tumble' && this.state !== 'shakeOff' && hungry && this.state !== 'seek') {
      if (isHunter) {
        const prey = this.scene.nearestPrey(this.spr.x, this.spr.y, this);
        if (prey) {
          this.leaveSpot();
          this.state = 'seek';
        }
      } else if (this.species.key === 'chameleon') {
        const beetle = this.scene.nearestBeetle(this.spr.x, this.spr.y, true);
        if (beetle) {
          this.leaveSpot();
          this.state = 'seek';
        }
      } else if (this.species.key === 'toucan') {
        const beetle = this.scene.nearestBeetle(this.spr.x, this.spr.y, false);
        if (beetle || (this.fullness < 35 && this.scene.foods.some((f) => !f.eaten && f.units >= 3 && !f.isCinderAcorn && !(f as any).isSolarSpark))) {
          this.leaveSpot();
          this.state = 'seek';
        }
      } else if (this.scene.nearestFood(this.spr.x, this.spr.y, this.species.behavior === 'gourmet', this.species.key === 'phoenix')) {
        this.leaveSpot();
        this.state = 'seek';
      }
    }

    let flying = true;
    if (
      this.species.key === 'horned_frog' &&
      this.state !== 'tumble' &&
      this.state !== 'shakeOff' &&
      this.state !== 'tangled'
    ) {
      flying = this.updateHornedFrog(dt, hungry);
    } else switch (this.state) {
      case 'seek': {
        if (!hungry) {
          this.state = 'wander';
          this.pause = 0.5;
          break;
        }
        if (isHunter) {
          const prey = this.scene.nearestPrey(this.spr.x, this.spr.y, this);
          if (prey) {
            const reached = this.moveTo(prey.spr.x, prey.spr.y, 210, dt);
            if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, prey.spr.x, prey.spr.y) < 28) {
              this.scene.eatPrey(this, prey);
              this.state = 'wander';
              this.pause = 0.8;
              this.chooseNext();
            }
            break;
          }
          // Hunters (Falcon & Owl) only hunt live birds; they never eat grain or seeds!
          this.state = 'wander';
          this.pause = 0.6;
          this.chooseNext();
          break;
        }
        if (this.species.key === 'chameleon') {
          if (this.updateChameleonTongue(dt)) {
            break;
          }
          const beetle = this.scene.nearestBeetle(this.spr.x, this.spr.y, true);
          if (beetle) {
            this.dir = beetle.img.x >= this.spr.x ? 1 : -1;
            // Whip-fast long-range tongue snipe from anywhere on the tree!
            this.chamTongueTarget = beetle;
            this.chamTongueTimer = 0.001;
            this.chamTongueX = beetle.img.x;
            this.chamTongueY = beetle.img.y;
            break;
          }
          // If no moth is around, stay perched & wait patiently (don't wander aimlessly!)
          this.state = 'wander';
          this.pause = 18 + Math.random() * 12;
          this.tx = this.spr.x;
          this.ty = this.spr.y;
          break;
        }
        if (this.species.key === 'toucan') {
          const beetle = this.scene.nearestBeetle(this.spr.x, this.spr.y, false);
          if (beetle) {
            const isDescending = beetle.img.y > this.spr.y + 25;
            const seekSpeed = isDescending ? 280 : 210;
            const reached = this.moveTo(beetle.img.x, beetle.img.y - 8 * this.scale, seekSpeed, dt);
            if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, beetle.img.x, beetle.img.y) < 28) {
              this.scene.eatBeetle(this, beetle);
              this.state = 'wander';
              this.pause = 0.8;
            }
            break;
          }
          // Toucan fallback to gourmet berries if starving and no beetles around
          if (this.fullness < 35) {
            const f = this.scene.nearestFood(this.spr.x, this.spr.y, true, false);
            if (f) {
              const reached = this.moveTo(f.img.x, f.img.y - 10 * this.scale, 200, dt);
              if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, f.img.x, f.img.y) < 34) {
                const wasOnGround = f.landed || f.img.y >= f.groundY - 18 || this.spr.y >= 575;
                this.scene.eatFood(f, this);
                if (wasOnGround) {
                  this.startGroundForage(Math.min(618, Math.max(592, f.groundY || 600)));
                } else {
                  this.state = 'wander';
                  this.pause = 1.0;
                }
              }
              break;
            }
          }
          this.state = 'wander';
          this.pause = 0.5;
          break;
        }
        const f = this.scene.nearestFood(this.spr.x, this.spr.y, this.species.behavior === 'gourmet', this.species.key === 'phoenix');
        if (!f || !hungry) {
          this.state = 'wander';
          this.pause = 0.3;
          break;
        }
        const isDescending = f.img.y > this.spr.y + 25;
        const seekSpeed = isDescending ? 270 : 190;
        const reached = this.moveTo(f.img.x, f.img.y - 10 * this.scale, seekSpeed, dt);
        if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, f.img.x, f.img.y) < 34) {
          const wasOnGround = f.landed || f.img.y >= f.groundY - 18 || this.spr.y >= 575;
          this.scene.eatFood(f, this);
          if (wasOnGround && !isHunter && this.species.key !== 'toucan') {
            this.startGroundForage(Math.min(618, Math.max(592, f.groundY || 600)));
          } else {
            this.state = 'wander';
            this.pause = 1.0 + Math.random() * 0.8;
          }
        }
        break;
      }
      case 'groundForage': {
        flying = false;
        this.groundTimer -= dt;
        this.spr.rotation = 0; // Strictly maintain upright posture on the ground

        // Check if there is nearby food on the ground (< 220px) to hop towards and feast on!
        const nearbyFood = this.scene.foods.find(
          (food) => !food.eaten && (food.landed || food.img.y >= food.groundY - 20) && Math.abs(food.img.x - this.spr.x) < 220
        );

        // If food is immediately within reach, peck and eat it!
        if (nearbyFood && Math.abs(nearbyFood.img.x - this.spr.x) < 32) {
          this.scene.eatFood(nearbyFood, this);
          this.groundTimer = Math.max(this.groundTimer, 2.8); // Extend ground foraging time!
          this.isPecking = true;
          this.peckProgress = 0;
        }

        if (!this.isHopping) {
          this.spr.y = this.groundTargetY;

          if (this.isPecking) {
            this.peckProgress += dt / 0.16;
            // Gentle head dip for crumb pecking
            this.flip.rotation = Math.sin(Math.min(1, this.peckProgress) * Math.PI) * 0.16;
            if (this.peckProgress >= 1) {
              this.isPecking = false;
              this.peckProgress = 0;
              this.flip.rotation = 0;
              this.hopCooldown = 0.14 + Math.random() * 0.22;
            }
          } else {
            this.flip.rotation = 0;
            this.peckTimer -= dt;
            this.hopCooldown -= dt;

            if (this.peckTimer <= 0) {
              this.isPecking = true;
              this.peckProgress = 0;
              this.peckTimer = 0.5 + Math.random() * 0.7;
            } else if (this.hopCooldown <= 0) {
              // Initiate a cute double-footed bird hop!
              this.isHopping = true;
              this.hopProgress = 0;
              this.hopDuration = 0.22 + Math.random() * 0.08;
              this.hopStartX = this.spr.x;

              if (nearbyFood) {
                // Hop towards the delicious ground food!
                const dist = nearbyFood.img.x - this.spr.x;
                const step = Phaser.Math.Clamp(dist, -34, 34);
                this.hopTargetX = Phaser.Math.Clamp(this.spr.x + step, 80, W - 80);
              } else {
                // Random little hop or hop in facing direction
                const hopDist = (16 + Math.random() * 22) * (Math.random() < 0.25 ? -this.dir : this.dir);
                this.hopTargetX = Phaser.Math.Clamp(this.spr.x + hopDist, 80, W - 80);
              }

              this.dir = this.hopTargetX >= this.hopStartX ? 1 : -1;
              this.scene.burst(this.spr.x, this.groundTargetY + 4, 0x94a3b8, 2);
            }
          }
        } else {
          // In mid-hop!
          this.flip.rotation = 0;
          this.hopProgress += dt / this.hopDuration;
          const p = Math.min(1, this.hopProgress);
          this.spr.x = Phaser.Math.Linear(this.hopStartX, this.hopTargetX, p);
          // Parabolic jump arc (up to 15px high)
          const jumpArc = Math.sin(p * Math.PI);
          this.spr.y = this.groundTargetY - jumpArc * 15;

          if (this.hopProgress >= 1) {
            // Landed!
            this.spr.y = this.groundTargetY;
            this.isHopping = false;
            this.hopProgress = 0;
            this.hopCooldown = 0.22 + Math.random() * 0.38;
            this.scene.burst(this.spr.x, this.groundTargetY + 6, 0xa3e635, 2);
          }
        }

        // When foraging timer expires, chirp and launch into the air!
        if (this.groundTimer <= 0) {
          playBirdChirpSound(this.stage === 0 ? 'peep' : 'happy', 0.9);
          this.scene.burst(this.spr.x, this.groundTargetY + 6, 0x86efac, 5);
          this.spr.y -= 12;
          this.spr.rotation = 0;
          this.flip.rotation = 0;
          this.isPecking = false;
          this.isHopping = false;
          this.state = 'wander';
          this.pickSky();
        }
        break;
      }
      case 'tumble': {
        flying = true;
        this.tumbleTime += dt;
        // Ragdoll panic flailing wings & body wobble
        this.wing.rotation = Math.sin(t * 0.055) * 1.45 + Math.cos(t * 0.08) * 0.35;
        this.flip.rotation = Math.cos(t * 0.045) * 0.45;

        // Aerodynamic damping & gravity
        this.tumbleRot *= Math.pow(0.18, dt);
        this.tumbleVx *= Math.pow(0.45, dt);
        this.tumbleVy += 620 * dt;

        this.spr.x += this.tumbleVx * dt;
        this.spr.y += this.tumbleVy * dt;
        this.spr.rotation += this.tumbleRot * dt;

        if (this.spr.x < 55) {
          this.spr.x = 55;
          this.tumbleVx = Math.abs(this.tumbleVx) * 0.6;
        } else if (this.spr.x > W - 55) {
          this.spr.x = W - 55;
          this.tumbleVx = -Math.abs(this.tumbleVx) * 0.6;
        }

        // Flight Recovery Reflex:
        // After initial tumbling disorientation (> 0.32s), if the bird is still airborne (y < 520),
        // it tries to right its body, flap vigorously, and catch the air!
        if (this.tumbleTime > 0.32 && this.spr.y < 520) {
          // Self-righting rotation towards upright (0 rad)
          this.spr.rotation = Phaser.Math.Linear(this.spr.rotation, 0, dt * 10);
          // Rapid upward flapping lift
          this.tumbleVy -= 1200 * dt;

          // Once straightened out and descent is arrested: successful mid-air recovery!
          if (Math.abs(this.spr.rotation) < 0.28 && this.tumbleVy < 40) {
            this.state = 'wander';
            this.spr.rotation = 0;
            this.flip.rotation = 0;
            this.pause = 0.35;
            this.ty = Math.max(120, this.spr.y - 60);
            this.tx = this.spr.x + this.dir * 120;
            this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 8);
            playBirdChirpSound(this.stage === 0 ? 'peep' : 'happy', 1.0);
            break;
          }
        }

        const groundY = 596 + (Math.abs(this.spr.x * 7) % 14);
        if (this.spr.y >= groundY) {
          this.spr.y = groundY;
          this.spr.rotation = 0;
          this.flip.rotation = 0;
          this.state = 'shakeOff';
          this.shakeOffTimer = 1.4 + Math.random() * 0.4;
          this.scene.burst(this.spr.x, groundY + 4, 0x86efac, 5);
          playBirdChirpSound('peep', 0.85);
        }
        break;
      }
      case 'tangled': {
        flying = false;
        this.tangledTimer -= dt;
        // Gravity pulls bound bird down
        this.tumbleVy += 520 * dt;
        this.spr.y += this.tumbleVy * dt;
        this.spr.x += this.tumbleVx * dt;
        this.spr.rotation = Math.sin(t * 0.04) * 0.22; // struggle wiggle

        const groundY = 596 + (Math.abs(this.spr.x * 7) % 14);
        if (this.spr.y >= groundY) {
          this.spr.y = groundY;
          this.tumbleVy = 0;
          this.tumbleVx = 0;
        }

        if (Math.random() < 0.06) {
          this.scene.burst(this.spr.x + (Math.random() - 0.5) * 16, this.spr.y, 0xffffff, 1);
        }

        if (this.tangledTimer <= 0) {
          this.breakFreeFromSilk();
        }
        break;
      }
      case 'shakeOff': {
        flying = false;
        this.shakeOffTimer -= dt;
        this.spr.rotation = Math.sin(t * 0.04) * 0.16; // dizzy shake
        this.flip.rotation = Math.cos(t * 0.05) * 0.10;

        if (Math.random() < 0.08) {
          this.scene.burst(this.spr.x + (Math.random() - 0.5) * 14, this.spr.y - 20, 0xfde047, 1);
        }

        if (this.shakeOffTimer <= 0) {
          this.spr.rotation = 0;
          this.flip.rotation = 0;
          this.state = 'wander';
          this.ty = 300 + Math.random() * 80;
          this.tx = this.spr.x + (this.dir * 100);
          this.scene.burst(this.spr.x, this.spr.y - 8, 0xffffff, 4);
          playBirdChirpSound('happy', 1.0);
        }
        break;
      }
      case 'wander': {
        if (this.species.key === 'chameleon') {
          if (this.updateChameleonTongue(dt)) {
            break;
          }
          if ((this.fullness < 55 || this.scene.testSandbox) && this.pause > 0) {
            const moth = this.scene.nearestBeetle(this.spr.x, this.spr.y, true);
            if (moth) {
              this.chamTongueTarget = moth;
              this.chamTongueTimer = 0.001;
              this.chamTongueX = moth.img.x;
              this.chamTongueY = moth.img.y;
              break;
            }
          }
        }
        if (this.pause > 0) {
          this.pause -= dt;
          this.flip.rotation = 0;
          this.spr.rotation = 0;
          if (this.species.key !== 'chameleon') {
            this.spr.y += Math.sin(t * 0.005 + this.phase) * 0.35;
          }
          if (this.pause <= 0) {
            this.chamHanging = false;
            this.chooseNext();
          }
        } else if (this.moveTo(this.tx, this.ty, 110, dt)) {
          // If the bird reached the ground, touch down into ground forage mode!
          if (this.ty >= 585 && this.spr.y >= 580 && !isHunter && this.species.key !== 'toucan' && this.species.key !== 'chameleon') {
            this.startGroundForage(this.ty);
          } else {
            this.pause = this.species.key === 'chameleon' ? (24 + Math.random() * 16) : (0.3 + Math.random() * 0.7);
            if (this.species.key === 'chameleon' && this.chamSurface === 'branch') {
              this.chamHanging = Math.random() < 0.55;
            }
          }
        }
        break;
      }
      case 'fetchTwig': {
        if (hungry || this.fullness < 70) {
          this.leaveSpot();
          this.state = 'wander';
          break;
        }
        if (this.scene.frogmouth && this.scene.frogmouth.active) {
          const bugDist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.scene.frogmouth.x, this.scene.frogmouth.y);
          if (bugDist < 65) {
            this.scene.peekStickBug();
          }
        }
        if (this.moveTo(this.tx, this.ty, 160, dt)) {
          this.scene.burst(this.spr.x, this.spr.y, 0x8a5528, 6);
          this.scene.burst(this.spr.x, this.spr.y, 0x3fae55, 4);
          this.scene.floatText(this.spr.x, this.spr.y - 25, '🌿 Found Twigs!', '#86efac', '#14532d');
          if (this.buildTarget && (!this.buildTarget.bird || this.buildTarget.bird === this)) {
            this.state = 'buildNest';
            this.tx = this.buildTarget.x;
            this.ty = this.buildTarget.y - this.footOffset(this.buildTarget);
            this.pause = 0.2;
          } else {
            this.leaveSpot();
            this.state = 'wander';
          }
        }
        break;
      }
      case 'buildNest': {
        if (hungry || this.fullness < 70) {
          this.leaveSpot();
          this.state = 'wander';
          break;
        }
        const target = this.buildTarget;
        if (!target) {
          this.state = 'wander';
          break;
        }
        if (this.moveTo(target.x, target.y - this.footOffset(target), 150, dt)) {
          flying = false;
          this.flip.rotation = 0;
          this.spr.rotation = 0;
          this.scene.tweens.add({
            targets: this.flip,
            y: -3,
            duration: 80,
            yoyo: true,
            repeat: 5,
          });
          target.nestStage = Math.min(6, (target.nestStage ?? 0) + 1);
          this.scene.drawNest(target);
          this.scene.burst(target.x, target.y + 4, 0x8a5528, 12);
          this.scene.burst(target.x, target.y + 4, 0x3fae55, 6);
          if (target.nestStage === 6) {
            this.scene.burst(target.x, target.y - 15, 0xffd54f, 16);
            this.scene.floatText(target.x, target.y - 35, '🪺 Nest Completed! +50', '#ffd54f', '#78350f');
            this.scene.coins += 50;
            this.scene.refreshUi();
            this.scene.toast(`${this.species.name} completed a cozy nesting cup! +50 feathers!`);
          } else {
            this.scene.floatText(target.x, target.y - 35, `🧺 Weaving Nest (${target.nestStage}/6)`, '#e2e8f0', '#1e293b');
          }
          this.state = 'rest';
          this.spot = target;
          target.bird = this;
          target.reserved = false;
          this.buildTarget = undefined;
          this.restT = 4 + Math.random() * 4;
          this.restElapsed = 0;
        }
        break;
      }
      case 'toSpot': {
        const sp = this.spot;
        if (!sp) {
          this.state = 'wander';
          break;
        }
        if (this.moveTo(sp.x, sp.y - this.footOffset(sp), 130, dt)) {
          this.state = 'rest';
          this.restT = this.species.key === 'chameleon' ? 12 + Math.random() * 8 : 7 + Math.random() * 8;
          this.restElapsed = 0;
          this.flip.rotation = 0;
          this.spr.rotation = 0;
          this.scene.burst(sp.x, sp.y, 0x3fae55, 3);
        }
        break;
      }
      case 'rest': {
        flying = false;
        const sp = this.spot;
        if (!sp) {
          this.state = 'wander';
          break;
        }
        this.spr.x = sp.x;
        this.spr.y = sp.y - this.footOffset(sp);
        this.restT -= dt;
        this.restElapsed += dt;

        this.flip.rotation = 0;
        this.spr.rotation = 0;
        this.tailTwitchTimer -= dt;
        if (this.tailTwitchTimer <= 0) {
          this.tailTwitchTimer = 3.2 + Math.random() * 3.5;
          this.scene.tweens.add({
            targets: this.flip,
            y: -2.5,
            duration: 85,
            yoyo: true,
          });
        }

        // Mama Songbird: When well-fed, lays egg in a completed cozy nest cup, then takes flight to find another nest!
        if (this.isBreeder && sp.nest && (sp.nestStage ?? 0) >= 6 && !sp.egg && this.layT <= 0 && this.restElapsed > 2.0 && this.fullness >= 65) {
          this.scene.layEgg(sp, this);
          this.layT = this.scene.sandbox ? 18 : 22;
          this.leaveSpot();
          this.state = 'wander';
          this.pause = 0.5;
          break;
        }

        if (this.restT <= 0) {
          this.leaveSpot();
          this.state = 'wander';
          this.pause = 0.2;
        }
        break;
      }
    }

    if (flying && this.state !== 'rest' && this.species.key !== 'chameleon') {
      this.spr.y += Math.sin(t * 0.005 + this.phase) * 0.22;
    }

    this.beakTwig.setVisible(this.state === 'buildNest');

    // -----------------------------------------------------------------
    // True 3D Yaw Turning with Frontal 3D Model Swap & Dual-Wing Orbit
    // -----------------------------------------------------------------
    if (this.dir !== this.turnToDir) {
      this.turnFromDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
      this.turnToDir = this.dir;
      this.turnProgress = 1.0 - this.turnProgress;
    }

    if (this.turnProgress < 1.0) {
      // Smooth 3D yaw rotation (~0.24s) so the frontal 3D turn pose reads clearly
      this.turnProgress = Math.min(1.0, this.turnProgress + dt * 4.2);
    }

    const p = this.turnProgress;
    const turnSine = Math.sin(p * Math.PI); // 0 at ends, 1.0 at apex of turn (facing camera)
    const curDir = p < 0.5 ? this.turnFromDir : this.turnToDir;
    const isTurningFront = turnSine > 0.62;

    const texKey = (this.mama && this.species.key !== 'phoenix') ? 'mama' : this.species.key;
    const s = Math.min(2, Math.max(0, this.stage));
    const profileKey = this.scene.textures.exists(`bird_${texKey}_${s}`) ? `bird_${texKey}_${s}` : `bird_${texKey}`;
    const turnKey = this.scene.textures.exists(`bird_${texKey}_${s}_turn`) ? `bird_${texKey}_${s}_turn` : profileKey;

    if (this.dead || !this.body?.scene) {
      const anySelf = this as any;
      if (anySelf.fireflyRing) {
        anySelf.fireflyRing.destroy();
        anySelf.fireflyRing = undefined;
      }
      return;
    }
    const targetBodyTex = isTurningFront ? turnKey : profileKey;
    if (this.body.texture.key !== targetBodyTex) {
      this.body.setTexture(targetBodyTex);
    }

    // Hide profile-only eyelid during frontal 3D yaw apex
    if (isTurningFront) {
      this.eyelid.setVisible(false);
    }

    // 1. 3D Yaw Volume Conservation on X & Y:
    // During the frontal 3D pose, the spherical chest faces the camera directly with full 3D breadth!
    const widthFactor = isTurningFront
      ? 0.86 + (turnSine - 0.62) * 0.36
      : 1.0 - turnSine * 0.28;
    this.flip.scaleX = curDir * widthFactor;
    this.flip.scaleY = 1.0 + turnSine * 0.12;

    // 2. 3D Banking Roll (Tilts wings into the turn like a real bird):
    if (flying && this.state !== 'rest' && this.state !== 'groundForage' && this.state !== 'tumble' && this.state !== 'shakeOff') {
      const bankRoll = -turnSine * 0.22 * this.turnToDir;
      this.spr.rotation += bankRoll;
    } else if (this.state === 'rest' || this.state === 'groundForage' || this.state === 'shakeOff') {
      // Cute playful little 3D hop on the perch or ground when turning around!
      this.body.y = -turnSine * 6;
    }

    // 3. Dual-Wing 3D Shoulder Orbit:
    // In profile, both wings sit back from the chest; during the frontal 3D turn,
    // left and right wings spread out on OPPOSITE shoulders flanking the 3D chest!
    const baseWingX = s === 0 ? -4 : s === 1 ? -6 : -8;
    const baseWingY = s === 0 ? 3 : s === 1 ? 4 : 5;
    const shoulderSpread = s === 0 ? 9 : s === 1 ? 11 : 14;

    if (isTurningFront) {
      this.wing.x = -shoulderSpread * turnSine;
      this.wing.y = baseWingY - 1;
      if (this.wingBack) {
        this.wingBack.x = shoulderSpread * turnSine;
        this.wingBack.y = baseWingY - 1;
      }
    } else {
      this.wing.x = baseWingX + turnSine * 4;
      this.wing.y = baseWingY;
      if (this.wingBack) {
        this.wingBack.x = (baseWingX - 2) - turnSine * 5;
        this.wingBack.y = (baseWingY - 3) - turnSine * 1.5;
      }
    }

    // Foreshorten carried twig in 3D when turning toward camera
    if (this.state === 'buildNest') {
      const baseTwigX = s === 0 ? 22 : s === 1 ? 28 : 33;
      const baseTwigScale = s === 0 ? 0.75 : s === 1 ? 0.85 : 0.95;
      this.beakTwig.x = baseTwigX * (1 - turnSine * 0.82);
      this.beakTwig.scaleX = baseTwigScale * (1 - turnSine * 0.45);
      this.beakTwig.scaleY = baseTwigScale;
    }

    const flapRate = this.stage === 0 ? 0.046 : this.stage === 1 ? 0.034 : 0.024;
    const flapAmp = this.stage === 0 ? 0.95 : this.stage === 1 ? 0.88 : 0.78;

    this.body.y = (this.state === 'rest' || this.state === 'groundForage') ? -turnSine * 5 : 0;
    this.bodyShadow.y = 7;
    this.body.setScale(1);
    this.bodyShadow.setScale(1);
    this.wing.setScale(1);
    this.wingShadow.setScale(1);
    if (this.wingBack) {
      this.wingBack.setScale(isTurningFront ? -1 : 1, 1);
      this.wingBack.setTint(isTurningFront ? 0xcbd5e1 : 0x71717a);
    }

    const isDiving = this.state === 'seek' && Math.abs(this.spr.rotation) > 0.18;

    if (isDiving) {
      // Aerodynamic dive plunge: wings tucked back tight along the body!
      this.wing.rotation = Phaser.Math.Linear(this.wing.rotation, 0.22, 0.25);
      if (this.wingBack) {
        this.wingBack.rotation = Phaser.Math.Linear(this.wingBack.rotation, 0.24, 0.25);
      }
    } else if (flying) {
      // Articulated dual-wing flapping with secondary feather flex
      const wingPhase = Math.sin(t * flapRate + this.phase);
      const wingAngle = wingPhase * flapAmp;
      this.wing.rotation = wingAngle;
      // Secondary feather flex: wing expands slightly on downstroke, compresses on upstroke
      this.wing.scaleY = 1.0 + wingPhase * 0.16;

      if (this.wingBack) {
        // Rear wing has slight perspective lag for volumetric 3D feel
        const wingBackPhase = Math.sin(t * flapRate + this.phase - 0.22);
        this.wingBack.rotation = wingBackPhase * (flapAmp * 0.92);
        this.wingBack.scaleY = 1.0 + wingBackPhase * 0.14;
      }
      // Subtle body bobbing along flight thrust
      this.body.y = -wingPhase * 1.6;
    } else {
      // Perched / Resting: folded back neatly with breathing chest idle
      const foldAngle = -0.05 + Math.sin(t * 0.003 + this.phase) * 0.03;
      this.wing.rotation = foldAngle;
      if (this.wingBack) {
        this.wingBack.rotation = foldAngle + 0.04;
      }
      // Gentle rhythmic breathing expansion while perched
      const breath = Math.sin(t * 0.004 + this.phase) * 0.035;
      this.body.scaleY = 1.0 + breath;
      this.body.scaleX = 1.0 - breath * 0.5;
    }

    const dawnChorusActive = ((this.scene as any).dawnChorusTimer ?? 0) > 0;
    const dawnHaste = dawnChorusActive ? 1.65 : 1.0;
    if (dawnChorusActive && Math.random() < 0.035) {
      this.scene.burst(this.spr.x + Phaser.Math.Between(-10, 10), this.spr.y - 18, 0xfbbf24, 1);
    }

    // Songster chirp: Canary sings and prompts nearby birds to drop currency
    if (this.species.behavior === 'singer' && this.fullness >= 35) {
      this.songT -= dt * (dawnChorusActive ? 1.4 : 1.0);
      if (this.songT <= 0) {
        this.songT = 22 + Math.random() * 10;
        this.scene.birdChirp(this);
      }
    }

    // Currency drops: strictly timed interval independent of feeding (boosted 1.65x during Rusty's Dawn Chorus!)
    if ((!this.isBreeder || this.species.key === 'phoenix') && !isHunter && this.stage >= 1) {
      const flockHaste = this.scene.hasFlockSynergy('flock_songbirds') ? 1.12 : 1.0;
      this.coinT -= dt * dawnHaste * flockHaste;
      if (this.coinT <= 0) {
        if (this.sick === 0) {
          this.dropCurrency();
        }
        const baseInterval = this.scene.sandbox
          ? (this.stage === 3 ? 75 : 65) // Balanced: 65 - 85s in My Aviary
          : (this.stage === 3 ? 12 : 11);
        this.coinT = baseInterval + Math.random() * 8;
      }
    }
  }

  dropCurrency() {
    if (this.stage === 0) return; // Baby birds never drop feathers!
    if (this.species.key === 'phoenix') {
      if (this.scene.sandbox) {
        if (this.fullness < 40) return;
        this.scene.dropGem(this.spr.x, this.spr.y + 20 * this.scale, 3, 'drop_solar_ember');
      } else {
        this.scene.dropCoin(this.spr.x, this.spr.y + 20 * this.scale, 500, 'drop_solar_ember');
      }
      this.scene.burst(this.spr.x, this.spr.y + 10, 0xffd54f, 8);
      return;
    }
    if (this.species.key === 'tree_creeper') {
      if (this.scene.sandbox) {
        if (this.fullness < 35) return;
      }
      // Bark-foraging treecreeper flushes Golden Tree Beetles out of bark/branches
      this.scene.dropCoin(this.spr.x, this.spr.y + 15 * this.scale, 150, 'drop_beetle');
      this.scene.burst(this.spr.x, this.spr.y + 8, 0x8d6e63, 6);
      return;
    }
    if (this.easterEgg === 'hedwig') {
      if (this.scene.sandbox) {
        if (this.fullness < 40) return;
        this.scene.dropGem(this.spr.x, this.spr.y + 20 * this.scale, 2, 'drop_envelope');
      } else {
        this.scene.dropCoin(this.spr.x, this.spr.y + 20 * this.scale, 250);
      }
      return;
    }
    if (this.easterEgg === 'santa') {
      if (this.scene.sandbox) {
        if (this.fullness < 40) return;
        this.scene.dropGem(this.spr.x, this.spr.y + 20 * this.scale, 2, 'drop_candycane');
      } else {
        this.scene.dropCoin(this.spr.x, this.spr.y + 20 * this.scale, 150);
      }
      return;
    }
    if (this.scene.sandbox) {
      // In My Aviary: Only well-fed, happy birds (fullness >= 65) drop gems!
      if (this.fullness < 65) return;
      const amt = this.species.behavior === 'gourmet' ? 2 : this.stage === 3 ? 1 + (Math.random() < 0.25 ? 1 : 0) : 1;
      const tex = this.species.behavior === 'gourmet' ? 'goldegg' : 'gem';
      this.scene.dropGem(this.spr.x, this.spr.y + 20 * this.scale, amt, tex);
    } else {
      if (this.species.behavior === 'gourmet') {
        this.scene.dropCoin(this.spr.x, this.spr.y + 20 * this.scale, 250);
      } else {
        const base = STAGE_COIN[this.stage] * (this.rare ? 2 : 1);
        this.scene.dropCoin(this.spr.x, this.spr.y + 20 * this.scale, Math.round(base * this.species.coinMultiplier));
      }
    }
  }

  /** Physics-driven parabolic frog hopping & 3D sticky-tongue ambush for Horned Canopy Frog (never hovers or glides like a bird!). */
  private updateHornedFrog(dt: number, hungry: boolean): boolean {
    const anySelf = this as any;
    this.spr.rotation = 0;
    this.flip.rotation = 0;

    // Initialize perch on first tick so the frog doesn't hang in empty mid-air
    if (anySelf.hfInit === undefined) {
      anySelf.hfInit = true;
      anySelf.hfState = 'leap';
      anySelf.hfStartX = this.spr.x;
      anySelf.hfStartY = this.spr.y;
      const initTarget = this.pickFrogPerch(this.spr.x, this.spr.y, undefined);
      anySelf.hfEndX = initTarget.x;
      anySelf.hfEndY = initTarget.y;
      anySelf.hfArcH = Math.max(24, Math.min(75, Math.abs(initTarget.x - this.spr.x) * 0.24));
      anySelf.hfDur = 0.42;
      anySelf.hfT = 0;
      anySelf.hfWait = 2.0 + Math.random() * 2.0;
      this.dir = initTarget.x >= this.spr.x ? 1 : -1;
    }

    const st: string = anySelf.hfState ?? 'idle';

    // 1. Active 3D Sticky-Tongue Strike
    if (st === 'tongue') {
      const prey: Bird | undefined = anySelf.hfPrey;
      if (!prey || prey.dead || !hungry) {
        anySelf.hfState = 'idle';
        anySelf.hfTongueExt = 0;
        anySelf.hfPrey = undefined;
        anySelf.hfWait = 1.2;
        return false;
      }
      anySelf.hfT += dt;
      const extDur = 0.18;
      const reelDur = 0.18;
      const mouthX = this.spr.x + this.dir * 22;
      const mouthY = this.spr.y + 4;
      if (anySelf.hfT <= extDur) {
        const p = Phaser.Math.Clamp(anySelf.hfT / extDur, 0, 1);
        anySelf.hfTongueExt = Phaser.Math.Easing.Back.Out(p);
        anySelf.hfTongueTx = prey.spr.x;
        anySelf.hfTongueTy = prey.spr.y;
      } else if (anySelf.hfT <= extDur + reelDur) {
        const p = Phaser.Math.Clamp((anySelf.hfT - extDur) / reelDur, 0, 1);
        const ease = Phaser.Math.Easing.Quadratic.In(p);
        anySelf.hfTongueExt = 1 - ease;
        prey.spr.x = Phaser.Math.Linear(anySelf.hfCatchX ?? prey.spr.x, mouthX, ease);
        prey.spr.y = Phaser.Math.Linear(anySelf.hfCatchY ?? prey.spr.y, mouthY, ease);
        anySelf.hfTongueTx = prey.spr.x;
        anySelf.hfTongueTy = prey.spr.y;
      } else {
        anySelf.hfTongueExt = 0;
        this.scene.eatPrey(this, prey);
        anySelf.hfPrey = undefined;
        anySelf.hfState = 'land';
        anySelf.hfT = 0;
        anySelf.hfWait = 2.4 + Math.random() * 1.8;
      }
      return false;
    }

    // 2. Coiled Crouch Before Jump
    if (st === 'crouch') {
      anySelf.hfT += dt;
      if (anySelf.hfT >= 0.13) {
        anySelf.hfState = 'leap';
        anySelf.hfT = 0;
      }
      return false;
    }

    // 3. Ballistic Parabolic Leap (constant horizontal speed + true gravity arc!)
    if (st === 'leap') {
      anySelf.hfT += dt;
      const dur = Math.max(0.28, anySelf.hfDur ?? 0.42);
      const u = Math.min(1, anySelf.hfT / dur);
      const x0 = anySelf.hfStartX ?? this.spr.x;
      const y0 = anySelf.hfStartY ?? this.spr.y;
      const x1 = anySelf.hfEndX ?? x0;
      const y1 = anySelf.hfEndY ?? y0;
      const arcH = anySelf.hfArcH ?? 64;

      this.spr.x = Phaser.Math.Linear(x0, x1, u);
      this.spr.y = Phaser.Math.Linear(y0, y1, u) - 4 * arcH * u * (1 - u);

      if (u >= 1) {
        this.spr.x = x1;
        this.spr.y = y1;
        this.scene.burst(x1, y1 + 10, y1 >= 585 ? 0x86efac : 0x4ade80, 4);
        anySelf.hfState = 'land';
        anySelf.hfT = 0;
      }
      return true;
    }

    // 4. Cushioned Landing Squash
    if (st === 'land') {
      anySelf.hfT += dt;
      if (anySelf.hfT >= 0.13) {
        anySelf.hfState = 'idle';
        anySelf.hfT = 0;
      }
      return false;
    }

    // 5. Grounded / Perched Idle: Ambush nearby chick with sticky tongue, or hop to a new perch periodically!
    if (hungry) {
      const prey = this.scene.nearestPrey(this.spr.x, this.spr.y, this);
      if (prey) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, prey.spr.x, prey.spr.y);
        if (dist <= 265) {
          this.leaveSpot();
          this.dir = prey.spr.x >= this.spr.x ? 1 : -1;
          anySelf.hfPrey = prey;
          anySelf.hfCatchX = prey.spr.x;
          anySelf.hfCatchY = prey.spr.y;
          anySelf.hfTongueTx = prey.spr.x;
          anySelf.hfTongueTy = prey.spr.y;
          anySelf.hfTongueExt = 0.05;
          anySelf.hfState = 'tongue';
          anySelf.hfT = 0;
          return false;
        }
        // Prey is far away -> immediately hop to a closer branch/ground spot!
        anySelf.hfWait = Math.min(anySelf.hfWait ?? 0, 0.12);
      }
    }

    anySelf.hfWait = (anySelf.hfWait ?? 2.5) - dt;
    if (anySelf.hfWait <= 0) {
      const prey = hungry ? this.scene.nearestPrey(this.spr.x, this.spr.y, this) : undefined;
      const next = this.pickFrogPerch(this.spr.x, this.spr.y, prey);
      this.leaveSpot();
      if (next.spot) {
        next.spot.bird = this;
        this.spot = next.spot;
      }
      const dx = next.x - this.spr.x;
      const dy = next.y - this.spr.y;
      const jumpDist = Math.hypot(dx, dy);
      this.dir = dx >= 0 ? 1 : -1;
      anySelf.hfStartX = this.spr.x;
      anySelf.hfStartY = this.spr.y;
      anySelf.hfEndX = next.x;
      anySelf.hfEndY = next.y;
      anySelf.hfArcH = Phaser.Math.Clamp(42 + jumpDist * 0.24 + Math.max(0, -dy) * 0.25, 42, 115);
      anySelf.hfDur = Phaser.Math.Clamp(0.32 + jumpDist / 720, 0.32, 0.54);
      anySelf.hfState = 'crouch';
      anySelf.hfT = 0;
      anySelf.hfWait = (hungry ? 0.65 : 2.3) + Math.random() * (hungry ? 0.6 : 2.2);
    }
    return false;
  }

  private pickFrogPerch(curX: number, curY: number, towardPrey?: Bird): { x: number; y: number; spot?: Spot } {
    const candidates: { x: number; y: number; spot?: Spot }[] = [];
    for (const s of this.scene.spots) {
      if (!s.nest && (!s.bird || s.bird === this) && !s.reserved) {
        candidates.push({ x: s.x, y: s.y - this.footOffset(s), spot: s });
      }
    }
    // Add a couple of mossy ground pads beneath the trees
    for (let g = 0; g < 4; g++) {
      const gx = Phaser.Math.Clamp(
        (towardPrey ? towardPrey.spr.x : curX) + Phaser.Math.Between(-170, 170),
        120,
        W - 120
      );
      candidates.push({ x: gx, y: 596 });
    }
    const reachable = candidates.filter((c) => {
      const d = Math.hypot(c.x - curX, c.y - curY);
      return d > 45 && d < 320;
    });
    const pool = reachable.length > 0 ? reachable : candidates;
    if (towardPrey && pool.length > 0) {
      pool.sort(
        (a, b) =>
          Math.hypot(a.x - towardPrey.spr.x, a.y - towardPrey.spr.y) -
          Math.hypot(b.x - towardPrey.spr.x, b.y - towardPrey.spr.y)
      );
      return pool[0];
    }
    return pool.length > 0
      ? Phaser.Utils.Array.GetRandom(pool)
      : { x: Phaser.Math.Clamp(curX + Phaser.Math.Between(-120, 120), 120, W - 120), y: 596 };
  }

  private chooseNext() {
    const isNonBird =
      this.species.key === 'mantis' ||
      this.species.key === 'chameleon' ||
      this.species.key === 'horned_frog' ||
      this.species.key === 'tree_monitor';

    if (this.species.key === 'chameleon') {
      this.leaveSpot();
      this.pickChameleonTarget();
      this.state = 'wander';
      return;
    }
    if (isNonBird) {
      // Non-bird arboreal species (mantis, horned frog, tree monitor) can rest on any non-nest tree branch spot!
      const openBranchSpots = this.scene.spots.filter((s) => !s.nest && !s.bird && !s.reserved);
      if (openBranchSpots.length > 0 && Math.random() < 0.65) {
        const s = Phaser.Utils.Array.GetRandom(openBranchSpots);
        s.bird = this;
        this.spot = s;
        this.state = 'toSpot';
        return;
      }
      this.leaveSpot();
      const pt = this.pickTreeSurfacePoint();
      this.tx = pt.x;
      this.ty = pt.y;
      this.state = 'wander';
      return;
    }

    const isFalcon = this.species.key === 'piranha_finch' || this.species.key === 'falcon';
    if (isFalcon) {
      this.leaveSpot();
      this.pickSky();
      this.state = 'wander';
      return;
    }

    // 1. Between feeding: only satiated nest-making birds that reached medium size (stage >= 1, fullness >= 75) gather twigs and weave nests!
    if (!isNonBird && this.isBreeder && this.stage >= 1 && this.fullness >= 75 && !this.scene.predators.some((p) => !p.dying && p.kind !== 'glutton')) {
      const unfinished = this.scene.spots.find((s) => s.nest && (s.nestStage ?? 0) < 6 && !s.bird && !s.reserved && !s.mamaExclusive);
      const buildChance = 0.85;
      if (unfinished && Math.random() < buildChance) {
        unfinished.reserved = true;
        this.buildTarget = unfinished;
        this.state = 'fetchTwig';
        this.tx = Phaser.Math.Between(220, W - 220);
        this.ty = 582; // Down to the forest floor/foliage to gather twigs!
        return;
      }
    }

    // 2. 15% chance to fly down to explore near tree roots!
    const isHunter = this.species.behavior === 'carnivore' || this.species.behavior === 'apex';
    if (!isHunter && this.species.key !== 'toucan' && Math.random() < 0.15) {
      const trees = this.scene.currentLayout?.trees;
      if (trees && trees.length > 0) {
        const tree = Phaser.Utils.Array.GetRandom(trees);
        const groundX = Phaser.Math.Clamp(tree.trunkX + Phaser.Math.Between(-80, 80), 80, W - 80);
        const danger = this.scene.predators.some(
          (p) => !p.dying && (p.kind === 'cat' || p.kind === 'snake') && Math.abs(p.spr.x - groundX) < 180
        );
        if (!danger) {
          this.leaveSpot();
          this.tx = groundX;
          this.ty = 596 + Math.random() * 16;
          this.state = 'wander';
          return;
        }
      }
    }

    // Nests (s.nest) are strictly preserved for nest-making birds ready to lay an egg;
    // all other wooden branch spots (!s.nest) are free game for ALL species!
    const readyToLay = this.isBreeder && this.stage >= 1 && this.layT <= 0;
    const readyNests = readyToLay
      ? this.scene.spots.filter((s) => s.nest && (s.nestStage ?? 0) >= 6 && !s.bird && !s.reserved && !s.egg && !s.mamaExclusive)
      : [];
    const freeBranchSpots = this.scene.spots.filter((s) => !s.nest && !s.bird && !s.reserved);

    if (readyNests.length > 0) {
      const s = Phaser.Utils.Array.GetRandom(readyNests);
      s.bird = this;
      this.spot = s;
      this.state = 'toSpot';
    } else if (freeBranchSpots.length > 0 && Math.random() < 0.65) {
      const s = Phaser.Utils.Array.GetRandom(freeBranchSpots);
      s.bird = this;
      this.spot = s;
      this.state = 'toSpot';
    } else {
      this.pickSky();
      this.state = 'wander';
    }
  }
}

function makeGroundOrBranchPredator(scene: Phaser.Scene, kind: string, x: number, y: number, depth: number) {
  const spr = scene.add.container(x, y).setDepth(depth);
  const flip = scene.add.container(0, 0);
  spr.add(flip);
  const body = scene.add.image(0, 0, 'enemy_' + kind);
  flip.add(body);
  const dummyWing = scene.add.image(0, 0, 'seed').setVisible(false);
  return { spr, flip, body, wing: dummyWing };
}

// ----------------------------------------------------------- predators
export class Predator {
  kind: PredatorKind;
  spr: Phaser.GameObjects.Container;
  flip: Phaser.GameObjects.Container;
  wing: Phaser.GameObjects.Image;
  body: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  bar: Phaser.GameObjects.Graphics;
  hp: number;
  maxHp: number;
  stun = 0;
  kx = 0;
  ky = 0;
  dir = 1;
  turnProgress = 1.0;
  turnFromDir = 1;
  turnToDir = 1;
  dying = false;
  gone = false;
  pause = 0;
  target?: Bird;
  targetPet?: Pet;
  private hawkLockedPet?: Pet;
  wx = 0;
  wy = 0;
  phase = Math.random() * 10;
  foodsEaten = 0;
  maxFoods = 10;
  bearStanding = false;
  bearSwipeT = 0;
  bearChompT = 0;
  private bearJumpVy = 0;
  private bearRoarCd = 0;
  private bearAttackCd = 0;
  private bearClimbingTree = false;
  private bearTreeT = 0;
  private bearTreeTrunkX = 0;
  private missileCooldown = 5.0;
  private droneLockTargets: Bird[] = [];
  private catLeaping = false;
  private catVx = 0;
  private catVy = 0;
  private catCrouchT = 0;
  private catGrabbedBird?: Bird;
  private catShakeT = 0;
  catState: 'ground' | 'leap' | 'climb_trunk' | 'branch' | 'groom' | 'cursor_cling' = 'ground';
  catTreeIndex = 0;
  catBranchIndex = 0;
  catBranchU = 0;
  catBranchDir = 1;
  catClimbDir = -1;
  catSlopePitch = 0;
  private catTargetBranch?: { treeIdx: number; branchIdx: number; branchU: number };
  private catGroomT = 0;
  private catGroomCd = 14;
  private catClingShake = 0;
  private catClingLastX = 0;
  private catClingLastY = 0;
  private catClingGrabbed = false;
  grabCling(px: number, py: number) {
    this.catClingGrabbed = true;
    this.catClingLastX = px;
    this.catClingLastY = py;
  }
  weaselState: 'patrol' | 'periscope' | 'dash' | 'lunge' | 'burrow' | 'climb_trunk' | 'dash_branch' = 'patrol';
  private weaselTimer = 0.6;
  private weaselVx = 0;
  private weaselVy = 0;
  private weaselBurrowCd = 0;
  private weaselTargetX = 640;
  weaselTreeIndex = 0;
  weaselBranchIndex = 0;
  weaselBranchU = 0;
  weaselBranchDir = 1;
  weaselClimbDir = -1;
  weaselSurfaceAngle = 0.6;
  spiderState: 'appear_silk' | 'crawl_branch' | 'climb_trunk' | 'web_swing' | 'shoot_web' | 'hunt_tangled' | 'rappel_silk' | 'ground_scuttle' = 'appear_silk';
  spiderTimer = 2.5;
  spiderClimbPitch = 0;
  spiderRearUp = 0;
  spiderShootTimer = 0;
  spiderThreadAnchor?: { x: number; y: number; z?: number };
  spiderSwingAngle = 0;
  spiderSwingTargetAngle = 0;
  spiderSwingRadius = 180;
  spiderSwingDestRadius = 180;
  spiderSwingProgress = 0;
  spiderSwingDuration = 1.8;
  spiderDestTreeIndex = 0;
  spiderTreeIndex = 0;
  spiderBranchIndex = 0;
  spiderTargetBranchIdx?: number;
  spiderBranchU = 0;
  spiderBranchDir = 1;
  spiderTargetBird?: Bird;
  spiderSurfaceAngle = 0;
  private spiderSurfaceAngularVel = 0.85;
  private spiderT = 0;
  private wyvernState: 'stalk' | 'lock' | 'swoop' | 'recover' = 'stalk';
  private wyvernTimer = 1.2;
  private wyvernTargetX = 500;
  private wyvernTargetY = 400;
  isTinyHornet = false;
  private hornetTarget?: Bird;
  private hornetStingCd = 0;
  private hawkState: 'circle' | 'swoop' | 'climb' = 'circle';
  private hawkCircleCenterX = 500;
  private hawkCircleCenterY = 170;
  private hawkCircleRadius = 150;
  private hawkCircleDir = 1;
  private hawkAngle = 0;
  private hawkScanTimer = 2.5;
  private hawkSwoopTimer = 2.2;
  private hawkClimbTimer = 1.6;
  private hawkLockedBird?: Bird;
  snakeState: 'appear_treetop' | 'climb_trunk' | 'slither_branch' | 'hide' | 'coil_aim' | 'strike' | 'recover' | 'switch_tree' = 'appear_treetop';
  snakeTimer = 2.5;
  snakeTarget?: Bird;
  snakeRattleT = 0;
  snakeClimbPitch = 0;
  snakeTreeIndex = 0;
  snakeBranchIndex = 0;
  snakeBranchU = 0;
  snakeBranchDir = 1;
  snakeClimbDir = 1;
  snakeAimOrigin: 'trunk' | 'branch' | 'ground' = 'branch';
  private snakeStrikeVx = 0;
  private snakeStrikeVy = 0;
  vultureState: 'active' | 'dormant' = 'active';
  vultureTimer = 8.0;
  vultureHitCount = 0;
  vultureHitsThreshold = 3 + Math.floor(Math.random() * 4);
  vultureLandX = 400;
  vultureLandY = 580;
  vultureLanded = false;
  vultureVx = 0;
  vultureVy = 0;
  vultureLunging = false;
  private vultureTarget?: Bird;
  private vultureRetargetT = 0;
  private batTimer = 0;
  private batSwoop = false;
  private batTarget?: Bird;
  batWingL?: Phaser.GameObjects.Image;
  batWingR?: Phaser.GameObjects.Image;

  constructor(private scene: AviaryScene, kind: PredatorKind, hp: number) {
    this.kind = kind;
    this.hp = hp;
    this.maxHp = hp;
    if (kind === 'glutton') {
      this.maxFoods = Math.min(22, Math.max(12, Math.round(hp * 0.9)));
    }
    if (kind === 'bombardier' || kind === 'drone') {
      this.missileCooldown = kind === 'drone'
        ? Math.max(1.8, 3.0 - (scene.level - 1) * 0.1)
        : Math.max(2.8, 5.0 - (scene.level - 1) * 0.15);
    }
    if (kind === 'bat') {
      const spawnX = Math.random() < 0.5 ? -80 : W + 80;
      const spawnY = Phaser.Math.Between(130, 240);
      const spr = scene.add.container(spawnX, spawnY).setDepth(14);
      const flip = scene.add.container(0, 0);
      spr.add(flip);

      // Dynamic articulated bat with separate flapping wings!
      const wingL = scene.add.image(-10, -2, 'enemy_bat_wing_left').setOrigin(0.92, 0.54);
      const wingR = scene.add.image(10, -2, 'enemy_bat_wing_right').setOrigin(0.08, 0.54);
      const body = scene.add.image(0, 0, 'enemy_bat_body');
      flip.add([wingL, wingR, body]);

      this.body = body;
      this.wing = wingL;
      this.batWingL = wingL;
      this.batWingR = wingR;
      this.flip = flip;
      this.spr = spr;
      this.spr.setScale(hp > 30 ? 1.7 : 1.2);
    } else if (kind === 'vulture' || kind === 'bombardier' || kind === 'drone') {
      const spawnX = Math.random() < 0.5 ? -80 : W + 80;
      const spawnY = Phaser.Math.Between(130, 240);
      const spr = scene.add.container(spawnX, spawnY).setDepth(14);
      const flip = scene.add.container(0, 0);
      spr.add(flip);
      const tex = kind === 'bombardier' || kind === 'drone' ? 'enemy_bombardier' : 'enemy_vulture_active';
      const body = scene.add.image(0, 0, tex);
      flip.add(body);
      const dummyWing = scene.add.image(0, 0, 'seed').setVisible(false);
      this.body = body;
      this.wing = dummyWing;
      this.flip = flip;
      this.spr = spr;
      this.spr.setScale(kind === 'bombardier' ? 1.25 : 1.2);
    } else {
      const isFlyer = kind === 'hawk' || kind === 'crow' || kind === 'wyvern';
      if (isFlyer) {
        const left = Math.random() < 0.5;
        const f = makeFlyer(scene, kind, left ? -80 : W + 80, 130, 14);
        this.body = f.body;
        this.wing = f.wing;
        this.flip = f.flip;
        this.spr = f.spr;
        this.spr.setScale(kind === 'wyvern' ? 1.85 : kind === 'hawk' ? 3.40 : 1.4);
      } else {
        let spawnX = Math.random() < 0.5 ? -60 : W + 60;
        let spawnY = 590;
        if (kind === 'snake') {
          const trees = scene.currentLayout?.trees;
          const treeIdx = (trees && trees.length > 0) ? Math.floor(Math.random() * trees.length) : 0;
          const tree = trees ? trees[treeIdx] : undefined;
          this.snakeTreeIndex = treeIdx;
          spawnX = tree ? tree.trunkX : 220;
          spawnY = tree ? (tree.topY ?? 180) - 25 : 140;
          this.snakeState = 'appear_treetop';
          this.snakeTimer = 2.2;
          this.snakeClimbPitch = Math.PI / 2;
          this.dir = Math.random() < 0.5 ? 1 : -1;
        } else if (kind === 'spider') {
          const trees = scene.currentLayout?.trees;
          const treeIdx = (trees && trees.length > 0) ? Math.floor(Math.random() * trees.length) : 0;
          const tree = trees ? trees[treeIdx] : undefined;
          this.spiderTreeIndex = treeIdx;
          spawnX = tree ? tree.trunkX : 220;
          spawnY = -35;
          this.spiderState = 'appear_silk';
          this.spiderTimer = 2.6;
          this.spiderThreadAnchor = { x: spawnX, y: -45 };
          this.spiderClimbPitch = Math.PI / 2;
          this.dir = Math.random() < 0.5 ? 1 : -1;
        } else if (kind === 'raccoon') {
          spawnX = 720;
          spawnY = 580;
        } else if (kind === 'glutton') {
          spawnX = Phaser.Math.Between(200, W - 200);
          spawnY = 320;
        }
        const p = makeGroundOrBranchPredator(scene, kind, spawnX, spawnY, 14);
        this.body = p.body;
        this.wing = p.wing;
        this.flip = p.flip;
        this.spr = p.spr;
        if (kind === 'spider') this.spr.setScale(1.2);
        if (kind === 'glutton') this.spr.setScale(1.1);
        if (kind === 'cat') this.spr.setScale(1.45);
        if (kind === 'snake') this.spr.setScale(1.40);
      }
    }
    this.bar = scene.add.graphics().setDepth(15);
    this.wx = Phaser.Math.Between(100, W - 100);
    this.wy = 300;
  }

  get radius() {
    switch (this.kind) {
      case 'wyvern': return this.isTinyHornet ? 34 : 78;
      case 'hawk': return 62;
      case 'crow': return 48;
      case 'cat': return 45;
      case 'snake': return 40;
      case 'raccoon': return 46;
      case 'spider': return 44;
      case 'weasel': return 40;
      case 'glutton': return 52;
      case 'bombardier': return 48;
      case 'drone': return 40;
      case 'vulture': return 50;
      case 'bat': return 42;
    }
  }

  enterVultureDormant() {
    this.vultureState = 'dormant';
    this.vultureTimer = 6.0;
    this.vultureHitCount = 0;
    this.vultureLanded = false;
    // Pick any surface (tree branch, tree trunk, or ground) to fly to before clamping shut & regenerating
    const trees = this.scene.currentLayout?.trees ?? [];
    const surfaces: { x: number; y: number }[] = [];
    for (const tr of trees) {
      surfaces.push({ x: tr.trunkX, y: Phaser.Math.Between(Math.round((tr.topY ?? 230) + 60), 520) });
      for (const br of tr.branches) {
        if ((br.depth ?? 0) >= -0.05) {
          surfaces.push({
            x: Phaser.Math.Linear(br.from[0], br.x, 0.45),
            y: Phaser.Math.Linear(br.from[1], br.y, 0.45) - 18,
          });
        }
      }
    }
    surfaces.push({ x: Phaser.Math.Clamp(this.spr.x, 140, W - 140), y: 580 });
    let best = surfaces[0];
    let bd = Infinity;
    for (const sf of surfaces) {
      const d = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, sf.x, sf.y);
      if (d < bd) {
        bd = d;
        best = sf;
      }
    }
    this.vultureLandX = best.x;
    this.vultureLandY = best.y;
    this.body.setTexture('enemy_vulture_dormant');
    this.scene.floatText(this.spr.x, this.spr.y - 50, '🪲 RETREATING TO LAND!', '#fbbf24', '#78350f');
  }

  enterVultureActive() {
    this.vultureState = 'active';
    this.vultureTimer = 7.0 + Math.random() * 3.0;
    this.vultureHitCount = 0;
    this.vultureLanded = false;
    this.body.setTexture('enemy_vulture_active');
    this.scene.burst(this.spr.x, this.spr.y, 0xef4444, 20);
    this.scene.floatText(this.spr.x, this.spr.y - 50, '🪲 SHELL OPEN! ATTACK NOW! 🔥', '#f87171', '#450a0a');
    this.scene.toast('The Titan Scarab opened its wings! ATTACK NOW before it retreats to regenerate!');
  }

  hit(dmg: number, fromX: number, fromY: number) {
    if (this.dying) return;
    if (this.kind === 'glutton') {
      this.stun = 0.2;
      this.scene.toast('The Black Bear is immune to weapons! Feed it until it falls into a food-coma!');
      this.scene.floatText(this.spr.x, this.spr.y - 30, 'IMMUNE! FEED ME!', '#fbbf24', '#78350f');
      playWeaponSound(0);
      return;
    }
    if (this.kind === 'vulture') {
      if (this.vultureState === 'dormant' && this.vultureLanded) {
        const healAmt = 15;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.scene.burst(this.spr.x, this.spr.y, 0x22c55e, 16);
        this.scene.floatText(this.spr.x, this.spr.y - 45, `⚠️ HEALED! +${healAmt} HP 💚`, '#4ade80', '#14532d');
        this.scene.toast('Cease fire! Attacking the Titan Scarab while regenerating heals it!');
        playWeaponSound(0);
        return;
      }
    }
    if (this.kind === 'weasel' && this.weaselState === 'burrow') {
      return;
    }
    if (this.kind === 'cat' && this.catState === 'groom') {
      this.catState = 'cursor_cling';
      this.catGroomT = 0;
      this.catClingShake = 0;
      this.catClingGrabbed = false;
      const ptr = this.scene.input.activePointer;
      this.catClingLastX = ptr?.x ?? fromX;
      this.catClingLastY = ptr?.y ?? fromY;
      try {
        const dme = window.DeviceMotionEvent as any;
        if (dme && typeof dme.requestPermission === 'function') {
          dme.requestPermission().catch(() => {});
        }
      } catch {
        // Ignore if not supported
      }
      this.scene.burst(this.spr.x, this.spr.y, 0xfef08a, 10);
      this.scene.floatText(this.spr.x, this.spr.y - 42, '😾 *HISSS!* WEAPON STOLEN!', '#fca5a5', '#7f1d1d');
      this.scene.toast('The cat latched onto your weapon! Shake your cursor (or grab the cat & shake on mobile)!');
      return;
    }
    if (this.kind === 'cat' && this.catState === 'cursor_cling') {
      this.scene.floatText(this.spr.x, this.spr.y - 36, '😾 *CLING!* SHAKE CURSOR!', '#fca5a5', '#7f1d1d');
      return;
    }
    this.hp -= dmg;
    playPredatorHurtSound();
    this.stun = 0.16;
    if (this.kind === 'weasel' && this.hp > 0 && this.weaselBurrowCd <= 0 && this.weaselState !== 'lunge') {
      const prey = this.scene.pickPredatorTarget(this);
      this.weaselState = 'burrow';
      this.weaselTimer = 0.85;
      this.weaselBurrowCd = 5.0;
      this.weaselTargetX = prey
        ? Phaser.Math.Clamp(prey.spr.x, 80, W - 80)
        : Phaser.Math.Clamp(this.spr.x + (this.spr.x < W / 2 ? 280 : -280), 80, W - 80);
      this.scene.burst(this.spr.x, 606, 0x78553a, 12);
    }
    if (this.kind === 'hawk' && this.hawkState === 'swoop') {
      this.hawkState = 'climb';
      this.hawkClimbTimer = 1.4;
      this.hawkLockedBird = undefined;
      this.scene.floatText(this.spr.x, this.spr.y - 30, 'SWOOP INTERRUPTED!', '#ffd54f', '#78350f');
    }
    if (this.kind === 'snake' && (this.snakeState === 'hide' || this.snakeState === 'strike')) {
      this.spr.setAlpha(1.0);
      this.snakeState = 'recover';
      this.snakeTimer = 1.8;
      this.scene.floatText(this.spr.x, this.spr.y - 30, 'AMBUSH BROKEN!', '#ffd54f', '#78350f');
    }
    const a = Math.atan2(this.spr.y - fromY, this.spr.x - fromX);
    this.kx = Math.cos(a) * 75;
    this.ky = Math.sin(a) * 75 - 25;
    this.body.setTint(0xff5050);
    this.wing.setTint(0xff5050);
    this.scene.time.delayedCall(120, () => {
      this.body.clearTint();
      this.wing.clearTint();
    });
    if (this.hp <= 0) {
      this.dying = true;
      this.bar.clear();
      this.scene.onPredatorDown(this);
    }
  }

  private moveTo(tx: number, ty: number, speed: number, dt: number) {
    const lvlScale = 1.0 + Math.min(0.35, Math.max(0, (this.scene.level - 1) * 0.025));
    const frogSlow = (this.kind === 'hawk' || this.kind === 'bat' || this.kind === 'crow') && this.scene.hasCompanion('frog') ? 0.90 : 1;
    const rlSpeed = this.scene.roguelikeState?.predatorSpeedMult ?? 1;
    const effectiveSpeed = speed * lvlScale * frogSlow * rlSpeed;
    const d = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tx, ty);
    if (d < 8) return true;
    const vx = ((tx - this.spr.x) / d) * effectiveSpeed;
    const vy = ((ty - this.spr.y) / d) * effectiveSpeed;
    this.spr.x += vx * dt;
    this.spr.y += vy * dt;
    if (Math.abs(vx) > 8) this.dir = vx > 0 ? 1 : -1;
    this.spr.rotation = Phaser.Math.Clamp((vy / effectiveSpeed) * 0.3 * this.dir, -0.5, 0.5);
    return d < effectiveSpeed * dt + 8;
  }

  update(dt: number, t: number) {
    if (this.dir !== this.turnToDir) {
      this.turnFromDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
      this.turnToDir = this.dir;
      this.turnProgress = 1.0 - this.turnProgress;
    }
    if (this.turnProgress < 1.0) {
      this.turnProgress = Math.min(1.0, this.turnProgress + dt * 4.8);
    }
    const turnSine = Math.sin(this.turnProgress * Math.PI);
    const curDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
    this.flip.scaleX = curDir * (1.0 - turnSine * 0.34);
    this.flip.scaleY = 1.0 + turnSine * 0.14;
    this.wing.rotation = Math.sin(t * 0.03 + this.phase) * 0.9 - 0.2;

    if (this.dying) {
      this.spr.y += 420 * dt;
      this.spr.rotation += 6 * dt;
      if (this.batWingL && this.batWingR) {
        this.batWingL.rotation += 8 * dt;
        this.batWingR.rotation -= 8 * dt;
      }
      if (this.spr.y > H + 100) this.gone = true;
      return;
    }

    // health bar (only visible when player has Hoot the Owl companion AND enemy is actually visible!)
    this.bar.clear();
    const enemyVisible =
      this.spr.visible &&
      this.spr.alpha >= 0.25 &&
      this.spr.x >= 0 &&
      this.spr.x <= W &&
      this.spr.y >= 0 &&
      this.spr.y <= H &&
      !(this as any).occluded3D &&
      !(this.kind === 'snake' && this.snakeState === 'hide') &&
      !(this.kind === 'weasel' && this.weaselState === 'burrow');
    if (this.scene.hasCompanion('owl') && enemyVisible) {
      const w = 70;
      this.bar.fillStyle(0x000000, 0.5);
      this.bar.fillRoundedRect(this.spr.x - w / 2, this.spr.y - this.radius - 14, w, 9, 4);
      const barColor = this.kind === 'vulture' && this.vultureState === 'dormant' ? 0x38bdf8 : 0xe0243a;
      this.bar.fillStyle(barColor, 1);
      this.bar.fillRoundedRect(this.spr.x - w / 2 + 1, this.spr.y - this.radius - 13, (w - 2) * Math.max(0, this.hp / this.maxHp), 7, 3);
    }

    if (this.kind === 'vulture' && (this.vultureState === 'active' || this.vultureLanded)) {
      this.vultureTimer -= dt;
    }
    const anySelf = this as any;
    if ((anySelf.frogFallT ?? 0) > 0) {
      anySelf.frogFallT -= dt;
      this.spr.x = Phaser.Math.Clamp(this.spr.x + (anySelf.frogKnockVx ?? 0) * dt, 60, W - 60);
      this.spr.y += (anySelf.frogKnockVy ?? 0) * dt;
      anySelf.frogKnockVy = (anySelf.frogKnockVy ?? 0) + 980 * dt;
      anySelf.frogKnockVx = (anySelf.frogKnockVx ?? 0) * 0.96;
      if (this.spr.y >= 592) {
        this.spr.y = 592;
        anySelf.frogKnockVy = 0;
        anySelf.frogKnockVx = 0;
        anySelf.frogFallT = 0;
        this.spr.rotation = 0;
        this.scene.burst(this.spr.x, 592, 0xa3e635, 5);
      } else if (this.spr.y <= 60) {
        this.spr.y = 60;
        anySelf.frogKnockVy = Math.max(0, anySelf.frogKnockVy);
      }
      return;
    }
    if (this.stun > 0 && !(this.kind === 'cat' && this.catState === 'cursor_cling')) {
      this.stun -= dt;
      const isSurfaceAnchored =
        (this.kind === 'spider' && (this.spiderState === 'crawl_branch' || this.spiderState === 'climb_trunk' || this.spiderState === 'shoot_web')) ||
        (this.kind === 'snake' && (this.snakeState === 'climb_trunk' || this.snakeState === 'slither_branch' || this.snakeState === 'hide' || this.snakeState === 'coil_aim')) ||
        (this.kind === 'cat' && (this.catState === 'climb_trunk' || this.catState === 'branch')) ||
        (this.kind === 'weasel' && (this.weaselState === 'climb_trunk' || this.weaselState === 'dash_branch'));

      if (!isSurfaceAnchored) {
        const stunGroundY = this.kind === 'glutton' ? 588 : this.kind === 'weasel' ? 594 : 590;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.kx * dt, 50, W - 50);
        this.ky += 880 * dt;
        this.spr.y += this.ky * dt;
        if (this.spr.y >= stunGroundY) {
          this.spr.y = stunGroundY;
          this.ky = 0;
          this.spr.rotation = 0;
          if (this.kind === 'cat') {
            this.catLeaping = false;
            this.catState = 'ground';
            this.catSlopePitch = 0;
          } else if (this.kind === 'weasel') {
            this.weaselState = 'patrol';
          }
        } else if (this.spr.y < 40) {
          this.spr.y = 40;
          this.ky = Math.max(0, this.ky);
        }
      }
      this.kx *= 0.92;
      return;
    }
    if (this.pause > 0) {
      this.pause -= dt;
      // Never freeze cat or bear suspended in mid-air during pause!
      if (this.kind === 'cat' && this.catLeaping) {
        this.spr.y += this.catVy * dt;
        this.catVy += 840 * dt;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.catVx * dt, 50, W - 50);
        if (this.spr.y >= 590) {
          this.spr.y = 590;
          this.spr.rotation = 0;
          this.catLeaping = false;
        }
      } else if (this.kind === 'glutton' && !this.bearClimbingTree && (this.spr.y < 588 || this.bearJumpVy < 0)) {
        this.bearJumpVy += 820 * dt;
        this.spr.y += this.bearJumpVy * dt;
        if (this.spr.y >= 588) {
          this.spr.y = 588;
          this.bearJumpVy = 0;
        }
      } else if (this.kind === 'weasel' && this.weaselState === 'lunge') {
        this.weaselVy += 920 * dt;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.weaselVx * dt, 60, W - 60);
        this.spr.y += this.weaselVy * dt;
        if (this.spr.y >= 594) {
          this.spr.y = 594;
          this.weaselVx = 0;
          this.weaselVy = 0;
          this.weaselState = 'patrol';
          this.weaselTimer = 0.6;
        }
      }
      return;
    }

    // Goldie's Golden Decoy Egg: ALL enemies switch targets to the gleaming Golden Decoy Egg!
    const decoy = (this.scene as any).activeDecoyEgg as { x: number; y: number } | undefined;
    if (decoy) {
      const tx = decoy.x;
      const ty = decoy.y - 18;
      const dx = tx - this.spr.x;
      if (Math.abs(dx) > 4) this.dir = dx >= 0 ? 1 : -1;

      if (this.kind === 'cat' || this.kind === 'weasel' || this.kind === 'glutton' || this.kind === 'raccoon') {
        this.catLeaping = false;
        this.catState = 'ground';
        this.catSlopePitch = 0;
        this.catTargetBranch = undefined;
        this.bearClimbingTree = false;
        this.weaselState = 'patrol';
        this.spr.alpha = 1.0;
        this.spr.rotation = 0;
        if (this.spr.y < 590) {
          this.spr.y = Math.min(592, this.spr.y + 380 * dt);
        } else {
          this.spr.y = 592;
        }
        const step = Math.sign(dx) * Math.min(Math.abs(dx), 185 * dt);
        this.spr.x += step;
        return;
      }

      if (this.kind === 'snake') {
        this.spr.setAlpha(1.0);
        const trees = this.scene.currentLayout?.trees;
        const tree = trees?.[this.snakeTreeIndex];
        if (this.spr.y < 568 && tree) {
          this.snakeState = 'climb_trunk';
          this.snakeClimbDir = 1;
          this.spr.y = Math.min(592, this.spr.y + 165 * dt);
          const uTr = Phaser.Math.Clamp((622 - this.spr.y) / 420, 0.05, 0.85);
          this.spr.x = tree.trunkX + Math.sin(uTr * Math.PI * 2.0 * 2.8 + this.snakeTreeIndex * 1.7) * 26;
          this.snakeClimbPitch = Math.PI / 2;
        } else {
          this.snakeState = 'switch_tree';
          this.spr.y = 592;
          this.snakeClimbPitch = 0;
          this.spr.x += Math.sign(dx) * Math.min(Math.abs(dx), 175 * dt);
        }
        return;
      }

      if (this.kind === 'spider') {
        this.spiderState = 'rappel_silk';
        this.moveTo(tx, ty, 175, dt);
        return;
      }

      // Aerial predators (hawk, bat, crow, wyvern, bombardier, vulture) dive straight for the Golden Decoy Egg!
      if (this.kind === 'vulture') {
        this.vultureState = 'active';
        this.vultureLanded = false;
      }
      this.moveTo(tx, ty, 195, dt);
      return;
    }

    if (this.kind === 'wyvern') this.updateWyvern(dt, t);
    else if (this.kind === 'hawk') this.updateHawk(dt, t);
    else if (this.kind === 'crow') this.updateCrow(dt);
    else if (this.kind === 'cat') this.updateCat(dt);
    else if (this.kind === 'snake') this.updateSnake(dt, t);
    else if (this.kind === 'raccoon') this.updateRaccoon(dt);
    else if (this.kind === 'spider') this.updateSpider(dt, t);
    else if (this.kind === 'weasel') this.updateWeasel(dt, t);
    else if (this.kind === 'glutton') this.updateGlutton(dt, t);
    else if (this.kind === 'bombardier') this.updateBombardier(dt, t);
    else if (this.kind === 'drone') this.updateDrone(dt, t);
    else if (this.kind === 'vulture') this.updateVulture(dt);
    else if (this.kind === 'bat') this.updateBat(dt, t);
  }

  private updateBat(dt: number, t: number) {
    // Dynamic wing swinging/flapping animation!
    const flapSpeed = this.batSwoop ? 0.045 : 0.026;
    const flapAmp = this.batSwoop ? 0.88 : 0.65;
    const flap = Math.sin(t * flapSpeed + this.phase);

    if (this.batWingL && this.batWingR) {
      this.batWingL.rotation = -flap * flapAmp;
      this.batWingR.rotation = flap * flapAmp;
      const flex = 0.88 + Math.cos(t * flapSpeed + this.phase) * 0.22;
      this.batWingL.scaleY = flex;
      this.batWingR.scaleY = flex;
    }

    this.spr.rotation = Math.sin(t * 0.018 + this.phase) * 0.22 * this.dir;

    this.batTimer -= dt;
    if (this.batTimer <= 0) {
      this.batTimer = 2.5 + Math.random() * 2.0;
      const isWorld5 = getWorldAndStage(this.scene.level).worldId === 5 || !!this.scene.shadowRocBoss;
      if (isWorld5) {
        const activePets = this.scene.pets.filter((p) => !p.fainted && p.stunTimer <= 0);
        if (activePets.length > 0 && Math.random() < 0.65) {
          this.targetPet = Phaser.Utils.Array.GetRandom(activePets);
          this.batSwoop = true;
          this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 4);
          if (Math.random() < 0.35) {
            this.scene.floatText(this.spr.x, this.spr.y - 25, '🦇 *SCREECH!*', '#f97316', '#451a03');
          }
        } else {
          this.batSwoop = false;
          this.targetPet = undefined;
          this.wx = Phaser.Math.Between(150, W - 150);
          this.wy = Phaser.Math.Between(100, 360);
        }
      } else {
        // 60% chance to target a bird to swoop on
        const victim = this.scene.pickPredatorTarget(this);
        if (victim && !victim.dead && Math.random() < 0.65) {
          this.batTarget = victim;
          this.batSwoop = true;
          this.scene.burst(this.spr.x, this.spr.y, 0x818cf8, 4);
          if (Math.random() < 0.35) {
            this.scene.floatText(this.spr.x, this.spr.y - 25, '🦇 *SCREECH!*', '#c084fc', '#2e1065');
          }
        } else {
          this.batSwoop = false;
          this.batTarget = undefined;
          this.wx = Phaser.Math.Between(150, W - 150);
          this.wy = Phaser.Math.Between(100, 360);
        }
      }
    }

    if (this.batSwoop && this.targetPet && !this.targetPet.fainted) {
      const px = this.targetPet.img?.x ?? (this.targetPet.flyer?.spr.x ?? W / 2);
      const py = this.targetPet.img?.y ?? (this.targetPet.flyer?.spr.y ?? 600);
      const reached = this.moveTo(px, py, 205, dt);
      if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, px, py) < 36) {
        this.scene.hitCompanionPet(this.targetPet, 25);
        this.batSwoop = false;
        this.targetPet = undefined;
        this.batTimer = 4.0;
        this.wy = 120;
      }
    } else if (this.batSwoop && this.batTarget && !this.batTarget.dead) {
      // Direct flutter swoop toward target
      const tx = this.batTarget.spr.x + Math.sin(t * 0.015) * 15;
      const ty = this.batTarget.spr.y;
      const reached = this.moveTo(tx, ty, 205, dt);
      if (reached || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.batTarget.spr.x, this.batTarget.spr.y) < 32) {
        this.scene.killBird(this.batTarget, 'eaten');
        this.scene.toast('A bat swooped down and bit a bird!');
        this.scene.floatText(this.spr.x, this.spr.y - 30, 'BAT BITE! 🦇', '#ef4444', '#450a0a');
        this.batSwoop = false;
        this.batTarget = undefined;
        this.batTimer = 3.5;
        this.wy = 120;
      }
    } else {
      // Erratic fluttering flight across the canopy
      const flutterX = this.wx + Math.sin(t * 0.003 + this.phase) * 120;
      const flutterY = this.wy + Math.cos(t * 0.004 + this.phase) * 45;
      this.moveTo(flutterX, flutterY, 140, dt);
    }
  }

  private updateWyvern(dt: number, t: number) {
    if (this.isTinyHornet) {
      // Tiny Worker Hornet: chases a bird and stings it (3 stings = bird dies, shared across hornets)
      this.hornetStingCd = Math.max(0, this.hornetStingCd - dt);
      if (!this.hornetTarget || this.hornetTarget.dead || (this.hornetTarget as any).hidden) {
        this.hornetTarget = this.scene.pickPredatorTarget(this);
      }

      if (!this.hornetTarget) {
        const patrolX = W / 2 + Math.sin(t * 0.003 + this.phase) * 320;
        const patrolY = 180 + Math.cos(t * 0.004 + this.phase) * 55;
        this.moveTo(patrolX, patrolY, 170, dt);
        return;
      }

      const tx = this.hornetTarget.spr.x + Math.sin(t * 0.012 + this.phase) * 18;
      const ty = this.hornetTarget.spr.y + Math.cos(t * 0.015 + this.phase) * 14;
      this.moveTo(tx, ty, 200, dt);

      const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.hornetTarget.spr.x, this.hornetTarget.spr.y);
      if (dist < 32 && this.hornetStingCd <= 0) {
        this.hornetStingCd = 1.4;
        this.hornetTarget.hornetStings += 1;
        const stings = this.hornetTarget.hornetStings;
        this.scene.burst(this.hornetTarget.spr.x, this.hornetTarget.spr.y, 0xf59e0b, 6);
        if (stings >= 3) {
          this.scene.killBird(this.hornetTarget, 'eaten');
          this.scene.toast('A bird succumbed to hornet stings!');
          this.scene.floatText(this.spr.x, this.spr.y - 26, '🐝 3/3 STUNG!', '#ef4444', '#450a0a');
          this.hornetTarget = undefined;
        } else {
          this.scene.floatText(this.hornetTarget.spr.x, this.hornetTarget.spr.y - 24, `🐝 ${stings}/3`, '#fbbf24', '#451a03');
        }
      }
      return;
    }

    // Queen Hornet: patrols canopy & lays tiny worker hornets instead of diving
    this.wyvernTimer -= dt;
    const targetX = W / 2 + Math.sin(t * 0.0016 + this.phase) * 380;
    const targetY = 125 + Math.cos(t * 0.0024 + this.phase) * 40;
    this.moveTo(targetX, targetY, 155, dt);

    if (this.wyvernTimer <= 0) {
      this.wyvernTimer = 1.5;
      const activeMinions = this.scene.predators.filter((p) => !p.gone && !p.dying && p.isTinyHornet).length;
      if (activeMinions < 8) {
        const minion = new Predator(this.scene, 'wyvern', 4);
        minion.isTinyHornet = true;
        minion.spr.setPosition(this.spr.x, this.spr.y + 18);
        minion.spr.setScale(0.65);
        this.scene.predators.push(minion);
        this.scene.burst(this.spr.x, this.spr.y + 12, 0xf59e0b, 5);
      }
    }
  }

  private updateHawk(dt: number, _t: number) {
    if (this.hawkState === 'circle') {
      // 1. Soar smoothly across the upper sky in wide sweeping patrol passes (no tight figure-8 loops!)
      if (!this.wx || this.wx < 100 || this.wx > W - 100) {
        this.wx = this.spr.x < W / 2 ? Phaser.Math.Between(W - 320, W - 140) : Phaser.Math.Between(140, 320);
        this.wy = Phaser.Math.Between(95, 195);
      }
      const dx = this.wx - this.spr.x;
      const dy = this.wy - this.spr.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 28) {
        this.wx = this.spr.x < W / 2 ? Phaser.Math.Between(W - 340, W - 140) : Phaser.Math.Between(140, 340);
        this.wy = Phaser.Math.Between(95, 200);
      } else {
        const patrolSpeed = 165;
        this.dir = dx >= 0 ? 1 : -1;
        this.spr.x += (dx / dist) * patrolSpeed * dt;
        this.spr.y += ((dy / dist) * patrolSpeed + Math.sin(_t * 0.0025 + this.phase) * 18) * dt;
        this.spr.rotation = Phaser.Math.Linear(this.spr.rotation, (dy / dist) * 0.25 * this.dir, 0.12);
      }

      // Periodically scan for birds to lock onto
      this.hawkScanTimer -= dt;
      if (this.hawkScanTimer <= 0) {
        const isWorld5 = getWorldAndStage(this.scene.level).worldId === 5 || !!this.scene.shadowRocBoss;
        if (isWorld5) {
          const activePets = this.scene.pets.filter((p) => !p.fainted && p.stunTimer <= 0);
          if (activePets.length > 0) {
            this.hawkLockedPet = Phaser.Utils.Array.GetRandom(activePets);
            this.hawkState = 'swoop';
            this.hawkSwoopTimer = 2.0;
            this.scene.burst(this.spr.x, this.spr.y, 0xf59e0b, 10);
            this.scene.floatText(this.spr.x, this.spr.y - 30, '🎯 LOCKED ON COMPANION!', '#ef4444', '#7f1d1d');
            playWeaponSound(0);
          } else {
            this.hawkScanTimer = 1.2 + Math.random() * 1.0;
          }
        } else {
          // Hawks circle high and are free to hunt and lock onto any bird!
          const victim = this.scene.pickPredatorTarget(this);
          if (victim && !victim.dead) {
            // Locked onto a bird! Screech & prepare fast swoop
            this.hawkLockedBird = victim;
            this.hawkState = 'swoop';
            this.hawkSwoopTimer = 2.0;
            this.scene.burst(this.spr.x, this.spr.y, 0xf59e0b, 10);
            this.scene.floatText(this.spr.x, this.spr.y - 30, '🎯 LOCKED ON TARGET!', '#ef4444', '#7f1d1d');
            playWeaponSound(0);
          } else {
            // Re-center circle slightly and continue circling
            this.hawkScanTimer = 1.2 + Math.random() * 1.0;
            this.hawkCircleCenterX = Phaser.Math.Clamp(this.hawkCircleCenterX + (Math.random() - 0.5) * 90, 240, W - 240);
            if (Math.random() < 0.22) {
              this.scene.floatText(this.spr.x, this.spr.y - 30, '🦅 Circling the aviary...', '#f59e0b', '#451a03');
            }
          }
        }
      }
    } else if (this.hawkState === 'swoop') {
      if (this.hawkLockedPet) {
        const pet = this.hawkLockedPet;
        const px = pet.img?.x ?? (pet.flyer?.spr.x ?? W / 2);
        const py = pet.img?.y ?? (pet.flyer?.spr.y ?? 600);
        const speed = 420;
        this.moveTo(px, py, speed, dt);
        this.hawkSwoopTimer -= dt;
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, px, py);
        if (dist < 52 && !pet.fainted) {
          this.scene.hitCompanionPet(pet, 35);
          this.hawkLockedPet = undefined;
          this.hawkState = 'climb';
          this.hawkClimbTimer = 1.3;
          this.pause = 0.3;
        } else if (this.hawkSwoopTimer <= 0 || this.spr.y >= 580 || pet.fainted) {
          this.hawkLockedPet = undefined;
          this.hawkState = 'climb';
          this.hawkClimbTimer = 1.5;
        }
      } else {
        // 2. High-speed direct swoop down to catch the locked bird!
        const target = this.hawkLockedBird;
        const tx = target && !target.dead ? target.spr.x : this.spr.x + this.dir * 120;
        const ty = target && !target.dead ? target.spr.y : 580;

        const speed = 400 + this.scene.level * 12;
        this.moveTo(tx, ty, speed, dt);

        // Trailing wing gusts
        if (Math.random() < 0.3) {
          this.scene.burst(this.spr.x, this.spr.y, 0xe2e8f0, 2);
        }

        this.hawkSwoopTimer -= dt;
        const dist = target && !target.dead ? Phaser.Math.Distance.Between(this.spr.x, this.spr.y, target.spr.x, target.spr.y) : 999;
        if (dist < 52 && target && !target.dead) {
          // Caught the bird! Hawks are free to snatch any bird!
          this.scene.killBird(target, 'eaten');
          this.scene.toast('The hawk swooped in and snatched a bird!');
          this.scene.floatText(this.spr.x, this.spr.y - 30, 'SNATCHED!', '#ef4444', '#450a0a');
          this.hawkLockedBird = undefined;
          this.hawkState = 'climb';
          this.hawkClimbTimer = 1.3;
          this.pause = 0.3;
        } else if (this.hawkSwoopTimer <= 0 || this.spr.y >= 560 || !target || target.dead) {
          // Missed swoop, pull up into climb!
          this.hawkLockedBird = undefined;
          this.hawkState = 'climb';
          this.hawkClimbTimer = 1.5;
        }
      }
    } else if (this.hawkState === 'climb') {
      // 3. Smooth upward climb back to the upper airspace to circle again
      const climbSpeed = 260;
      const targetX = this.dir > 0 ? Math.min(W - 140, this.spr.x + 120) : Math.max(140, this.spr.x - 120);
      this.moveTo(targetX, 150, climbSpeed, dt);

      this.hawkClimbTimer -= dt;
      if (this.spr.y <= 170 || this.hawkClimbTimer <= 0) {
        // Resume circular flight!
        this.hawkState = 'circle';
        this.hawkCircleCenterX = Phaser.Math.Between(280, W - 280);
        this.hawkCircleCenterY = Phaser.Math.Between(130, 180);
        this.hawkCircleRadius = Phaser.Math.Between(130, 180);
        this.hawkCircleDir = Math.random() < 0.5 ? 1 : -1;
        this.hawkAngle = Math.atan2(this.spr.y - this.hawkCircleCenterY, this.spr.x - this.hawkCircleCenterX);
        this.hawkScanTimer = 1.4 + Math.random() * 1.2;
      }
    }
  }

  private updateCrow(dt: number) {
    const t = this.scene.crowTarget(this.spr.x, this.spr.y);
    if (!t) {
      if (this.moveTo(this.wx, this.wy, 90, dt)) {
        this.wx = Phaser.Math.Between(80, W - 80);
        this.wy = Phaser.Math.Between(260, 540);
        this.pause = 0.5;
      }
      return;
    }
    this.moveTo(t.x, t.y - 16, 130, dt);
    if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, t.x, t.y - 16) < 22) {
      t.eat();
      this.pause = 0.6;
    }
  }

  private updateCat(dt: number) {
    const trees = this.scene.currentLayout?.trees ?? [];

    // EASTER EGG: Clinging onto the player's weapon — shake cursor, grab & shake with finger, or shake phone!
    if (this.catState === 'cursor_cling') {
      const ptr = this.scene.input.activePointer;
      const isTouch = (ptr as any)?.pointerType === 'touch';
      if (isTouch) {
        if (!ptr?.isDown) {
          this.catClingGrabbed = false;
        } else if (!this.catClingGrabbed && Phaser.Math.Distance.Between(ptr.x, ptr.y, this.spr.x, this.spr.y) < 105) {
          this.catClingGrabbed = true;
          this.catClingLastX = ptr.x;
          this.catClingLastY = ptr.y;
        }
      }
      const followPointer = !isTouch || (ptr?.isDown && this.catClingGrabbed);
      const px = followPointer ? Phaser.Math.Clamp(ptr?.x ?? this.spr.x, 45, W - 45) : this.spr.x;
      const py = followPointer ? Phaser.Math.Clamp((ptr?.y ?? this.spr.y) + 20, 55, 590) : this.spr.y;
      const dxPtr = px - this.spr.x;
      if (Math.abs(dxPtr) > 6) this.dir = dxPtr >= 0 ? 1 : -1;
      this.spr.x = Phaser.Math.Linear(this.spr.x, px, Math.min(1, dt * 28));
      this.spr.y = Phaser.Math.Linear(this.spr.y, py, Math.min(1, dt * 28));
      this.catSlopePitch = 0;

      const curX = ptr?.x ?? px;
      const curY = ptr?.y ?? py;
      const moveDist = followPointer ? Math.hypot(curX - this.catClingLastX, curY - this.catClingLastY) : 0;
      this.catClingLastX = curX;
      this.catClingLastY = curY;
      this.catClingShake = Math.max(0, this.catClingShake - 170 * dt);
      if (moveDist > 10) {
        this.catClingShake += moveDist;
      }
      this.catClingShake += this.scene.consumeCatDeviceShake();

      if (this.catClingShake >= 1400) {
        this.catClingShake = 0;
        this.catState = 'leap';
        this.catLeaping = true;
        this.catTargetBranch = undefined;
        this.catVx = Phaser.Math.Clamp((this.spr.x < W / 2 ? 1 : -1) * 260, -320, 320);
        this.catVy = -180;
        this.dir = this.catVx >= 0 ? 1 : -1;
        this.scene.burst(this.spr.x, this.spr.y, 0xfef08a, 10);
        this.scene.floatText(this.spr.x, this.spr.y - 30, '💨 *FLUNG OFF!*', '#fde047', '#451a03');
      }
      return;
    }

    // EASTER EGG: Rare self-grooming / paw-licking pause
    if (this.catState === 'groom') {
      this.catGroomT -= dt;
      this.catSlopePitch = 0;
      this.spr.rotation = 0;
      if (this.catGroomT <= 0) {
        this.catState = 'ground';
      }
      return;
    }

    if (this.catShakeT > 0) {
      this.catShakeT -= dt;
      this.spr.y = 590;
      this.spr.rotation = 0;
      this.catSlopePitch = 0;
      this.catState = 'ground';
      return;
    }

    if (this.catLeaping || this.catState === 'leap') {
      this.catLeaping = true;
      this.catState = 'leap';
      this.catSlopePitch = 0;
      this.spr.y += this.catVy * dt;
      this.catVy += 840 * dt;
      this.spr.x = Phaser.Math.Clamp(this.spr.x + this.catVx * dt, 50, W - 50);
      this.spr.rotation = Phaser.Math.Clamp((this.catVy / 400) * 0.45 * this.dir, -0.65, 0.65);

      if (this.catGrabbedBird) {
        if (this.catGrabbedBird.dead) {
          this.catGrabbedBird = undefined;
        } else {
          // Hold grabbed bird in paws while twisting from vertical to horizontal on the way down
          this.catGrabbedBird.spr.x = this.spr.x + this.dir * 22;
          this.catGrabbedBird.spr.y = this.spr.y + 8;
        }
      } else {
        const b = this.scene.pickPredatorTarget(this);
        if (b) {
          const dxAir = b.spr.x - this.spr.x;
          if (Math.abs(dxAir) > 16) this.dir = dxAir > 0 ? 1 : -1;
          this.catVx += Math.sign(dxAir) * 140 * dt;
          this.catVx = Phaser.Math.Clamp(this.catVx, -380, 380);
          if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, b.spr.x, b.spr.y) < 62) {
            this.catGrabbedBird = b;
            this.catTargetBranch = undefined;
            b.state = 'tangled';
            this.scene.burst(b.spr.x, b.spr.y, 0xfef08a, 6);
            this.scene.floatText(this.spr.x, this.spr.y - 34, '🐾 *GRAB!*', '#fde047', '#451a03');
            this.catVy = Math.max(this.catVy, 80);
            this.catVx *= 0.45;
          }
        }

        // Land cleanly onto target branch on descent if jumping up into a tree!
        if (!this.catGrabbedBird && this.catVy > 0 && this.catTargetBranch) {
          const tTree = trees[this.catTargetBranch.treeIdx];
          const tBr = tTree?.branches?.[this.catTargetBranch.branchIdx];
          if (tTree && tBr) {
            const pt = evaluateBranchPoint(tBr, this.catTargetBranch.branchU, tTree.branches);
            if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, pt.x, pt.y - 10) < 28) {
              this.catTreeIndex = this.catTargetBranch.treeIdx;
              this.catBranchIndex = this.catTargetBranch.branchIdx;
              this.catBranchU = this.catTargetBranch.branchU;
              this.catBranchDir = 1;
              this.catTargetBranch = undefined;
              this.catLeaping = false;
              this.catState = 'branch';
              this.catVx = 0;
              this.catVy = 0;
              this.spr.x = pt.x;
              this.spr.y = pt.y - 10;
              this.spr.rotation = 0;
              return;
            }
          }
        }
      }

      if (this.spr.y >= 590) {
        this.spr.y = 590;
        this.spr.rotation = 0;
        this.catLeaping = false;
        this.catState = 'ground';
        this.catTargetBranch = undefined;
        this.catSlopePitch = 0;
        if (this.catGrabbedBird) {
          if (!this.catGrabbedBird.dead) {
            this.scene.burst(this.catGrabbedBird.spr.x, 580, 0xef4444, 12);
            this.scene.killBird(this.catGrabbedBird, 'eaten');
          }
          this.catGrabbedBird = undefined;
          this.catShakeT = 0.55; // Shake it off, then return to action!
        } else {
          this.pause = 0.2;
        }
      }
      return;
    }

    const tg = this.scene.pickPredatorTarget(this);

    // Helper: find the globally best (tree, branch, u) point to hunt `tg`
    const findBestTreeSpot = () => {
      let best: { treeIdx: number; branchIdx: number; u: number; x: number; y: number; score: number } | undefined;
      if (!tg || trees.length === 0) return best;
      for (let ti = 0; ti < trees.length; ti++) {
        const tr = trees[ti];
        for (let bi = 0; bi < tr.branches.length; bi++) {
          const br = tr.branches[bi];
          for (const u of [0.3, 0.6, 0.9]) {
            const pt = evaluateBranchPoint(br, u, tr.branches);
            const distToPrey = Math.hypot(pt.x - tg.spr.x, pt.y - tg.spr.y);
            // Prefer branches at or slightly above/level with prey, with a small travel penalty from cat
            const travelPen = Math.abs(tr.trunkX - this.spr.x) * 0.18;
            const score = distToPrey + travelPen;
            if (!best || score < best.score) {
              best = { treeIdx: ti, branchIdx: bi, u, x: pt.x, y: pt.y, score };
            }
          }
        }
      }
      return best;
    };

    // CLIMBING A TREE TRUNK
    if (this.catState === 'climb_trunk') {
      const tree = trees[this.catTreeIndex] ?? trees[0];
      if (!tree) {
        this.catState = 'ground';
        this.catSlopePitch = 0;
        return;
      }
      this.spr.x = Phaser.Math.Linear(this.spr.x, tree.trunkX, Math.min(1, dt * 14));
      this.spr.y += this.catClimbDir * 170 * dt;
      this.catSlopePitch = this.catClimbDir < 0 ? 1.15 : -1.15;

      if (tg && !tg.dead) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
        if (dist < 58) {
          this.catGrabbedBird = tg;
          tg.state = 'tangled';
          this.scene.burst(tg.spr.x, tg.spr.y, 0xfef08a, 6);
          this.scene.floatText(this.spr.x, this.spr.y - 34, '🐾 *GRAB!*', '#fde047', '#451a03');
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.catState = 'leap';
          this.catLeaping = true;
          this.catVx = this.dir * 80;
          this.catVy = 60;
          return;
        }
        // Pounce off trunk if prey is right below/beside us
        if (tg.spr.y > 460 && Math.abs(tg.spr.x - this.spr.x) < 185 && this.spr.y > 380) {
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.catState = 'leap';
          this.catLeaping = true;
          this.catTargetBranch = undefined;
          this.catVx = Phaser.Math.Clamp((tg.spr.x - this.spr.x) * 1.4, -320, 320);
          this.catVy = -140;
          return;
        }
      }

      const bestSpot = findBestTreeSpot();
      // If target dropped down near the ground or moved to another tree, climb down quickly
      if (tg && (tg.spr.y > 460 || (bestSpot && bestSpot.treeIdx !== this.catTreeIndex && bestSpot.score + 75 < Math.hypot(tree.trunkX - tg.spr.x, this.spr.y - tg.spr.y)))) {
        this.catClimbDir = 1;
      } else if (tree.branches.length > 0) {
        let bestGoalIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < tree.branches.length; i++) {
          const midPt = evaluateBranchPoint(tree.branches[i], 0.65, tree.branches);
          const score = tg
            ? Math.hypot(midPt.x - tg.spr.x, midPt.y - tg.spr.y)
            : Math.abs(midPt.y - this.spr.y);
          if (score < bestScore) {
            bestScore = score;
            bestGoalIdx = i;
          }
        }
        if (bestGoalIdx >= 0) {
          let rootIdx = bestGoalIdx;
          let guard = 0;
          while (tree.branches[rootIdx]?.parentBranchIndex !== undefined && guard++ < 6) {
            rootIdx = tree.branches[rootIdx].parentBranchIndex!;
          }
          const rootBr = tree.branches[rootIdx];
          if (rootBr) {
            const dyRoot = rootBr.from[1] - this.spr.y;
            if (Math.abs(dyRoot) <= 22 && (!tg || tg.spr.y <= 460)) {
              this.catBranchIndex = rootIdx;
              this.catBranchU = 0.05;
              this.catBranchDir = 1;
              this.catState = 'branch';
              return;
            }
            this.catClimbDir = dyRoot < 0 ? -1 : 1;
          }
        }
      }

      const minY = (tree.topY ?? 170) + 28;
      if (this.spr.y <= minY) {
        this.catClimbDir = 1;
      } else if (this.spr.y >= 590) {
        this.spr.y = 590;
        this.catState = 'ground';
        this.catSlopePitch = 0;
      }
      return;
    }

    // WALKING / PROWLING ALONG A TREE BRANCH
    if (this.catState === 'branch') {
      const tree = trees[this.catTreeIndex] ?? trees[0];
      const br = tree?.branches?.[this.catBranchIndex];
      if (!tree || !br) {
        this.catState = 'climb_trunk';
        this.catClimbDir = 1;
        return;
      }

      const len = Math.hypot(br.x - br.from[0], br.y - br.from[1]) || 120;
      // Check if we should grab or pounce at a nearby bird from this branch
      if (tg && !tg.dead) {
        const dxBr = tg.spr.x - this.spr.x;
        const dyBr = tg.spr.y - this.spr.y;
        const dist = Math.hypot(dxBr, dyBr);
        if (dist < 56) {
          this.catGrabbedBird = tg;
          tg.state = 'tangled';
          this.scene.burst(tg.spr.x, tg.spr.y, 0xfef08a, 6);
          this.scene.floatText(this.spr.x, this.spr.y - 34, '🐾 *GRAB!*', '#fde047', '#451a03');
          this.dir = dxBr >= 0 ? 1 : -1;
          this.catState = 'leap';
          this.catLeaping = true;
          this.catVx = this.dir * 85;
          this.catVy = 60;
          return;
        }
        if (Math.abs(dxBr) < 195 && dyBr > -140 && dyBr < 185) {
          if (Math.abs(dxBr) > 12) this.dir = dxBr > 0 ? 1 : -1;
          this.catCrouchT += dt;
          if (this.catCrouchT > 0.14) {
            this.catCrouchT = 0;
            this.catState = 'leap';
            this.catLeaping = true;
            this.catTargetBranch = undefined;
            const heightUp = Math.max(45, this.spr.y - tg.spr.y + 24);
            this.catVy = dyBr < 0 ? -Math.min(440, Math.sqrt(2 * 840 * heightUp)) : -180;
            const tPeak = Math.abs(this.catVy) / 840 + 0.18;
            this.catVx = Phaser.Math.Clamp(dxBr / tPeak, -360, 360);
            this.dir = this.catVx >= 0 ? 1 : -1;
            this.scene.burst(this.spr.x, this.spr.y, 0x1f2937, 6);
          }
          return;
        }
        // If prey is on/near the ground far away, drop off the branch toward it instead of backtracking
        if (tg.spr.y > 460 && Math.abs(dxBr) >= 160) {
          this.catCrouchT = 0;
          this.catState = 'leap';
          this.catLeaping = true;
          this.catTargetBranch = undefined;
          this.dir = dxBr >= 0 ? 1 : -1;
          this.catVx = this.dir * 220;
          this.catVy = -140;
          return;
        }
      }

      this.catCrouchT = 0;

      // Graph-based branch pathfinding toward prey
      const bestSpot = findBestTreeSpot();
      let desiredDir = this.catBranchDir;
      let holdOnBranch = false;

      if (bestSpot && tg) {
        // Tree-to-tree leap: if the best branch is on ANOTHER tree within feline leap range, jump across!
        if (bestSpot.treeIdx !== this.catTreeIndex && this.catBranchU > 0.35) {
          const dxTree = bestSpot.x - this.spr.x;
          const dyTree = (bestSpot.y - 10) - this.spr.y;
          if (Math.abs(dxTree) < 215 && dyTree > -115 && dyTree < 145) {
            this.catState = 'leap';
            this.catLeaping = true;
            this.catTargetBranch = { treeIdx: bestSpot.treeIdx, branchIdx: bestSpot.branchIdx, branchU: bestSpot.u };
            const heightUp = Math.max(40, this.spr.y - (bestSpot.y - 10) + 22);
            this.catVy = dyTree < 0 ? -Math.min(440, Math.sqrt(2 * 840 * heightUp)) : -190;
            const tFlight = Math.abs(this.catVy) / 840 + 0.16;
            this.catVx = Phaser.Math.Clamp(dxTree / tFlight, -350, 350);
            this.dir = this.catVx >= 0 ? 1 : -1;
            this.scene.burst(this.spr.x, this.spr.y, 0x1f2937, 6);
            return;
          }
        }

        if (bestSpot.treeIdx === this.catTreeIndex) {
          if (bestSpot.branchIdx === this.catBranchIndex) {
            const du = bestSpot.u - this.catBranchU;
            if (Math.abs(du) < 0.05) {
              holdOnBranch = true;
              const dxPrey = tg.spr.x - this.spr.x;
              if (Math.abs(dxPrey) > 10) this.dir = dxPrey > 0 ? 1 : -1;
            } else {
              desiredDir = du > 0 ? 1 : -1;
            }
          } else {
            // Trace ancestor chain of bestSpot.branchIdx
            const chain: number[] = [];
            let cur: number | undefined = bestSpot.branchIdx;
            let guard = 0;
            while (cur !== undefined && guard++ < 8) {
              chain.unshift(cur);
              cur = tree.branches[cur]?.parentBranchIndex;
            }
            const myPos = chain.indexOf(this.catBranchIndex);
            if (myPos >= 0 && myPos < chain.length - 1) {
              const nextChildIdx = chain[myPos + 1];
              const childBr = tree.branches[nextChildIdx];
              const sockU = childBr?.tSocket ?? 0.6;
              if (Math.abs(this.catBranchU - sockU) <= 0.06) {
                this.catBranchIndex = nextChildIdx;
                this.catBranchU = 0.05;
                this.catBranchDir = 1;
                return;
              }
              desiredDir = sockU > this.catBranchU ? 1 : -1;
            } else {
              // Walk back toward parent/trunk to switch branches
              desiredDir = -1;
            }
          }
        } else {
          // Different tree and too far to leap across: walk back to trunk to climb down
          desiredDir = -1;
        }
      }

      if (!holdOnBranch) {
        this.catBranchDir = desiredDir;
        this.catBranchU = Phaser.Math.Clamp(this.catBranchU + (145 / len) * dt * this.catBranchDir, 0, 1);
      }

      const pt = evaluateBranchPoint(br, this.catBranchU, tree.branches);
      this.spr.x = pt.x;
      this.spr.y = pt.y - 10;

      const tx = Math.cos(pt.angle) * this.catBranchDir;
      const ty = Math.sin(pt.angle) * this.catBranchDir;
      if (!holdOnBranch && Math.abs(tx) > 0.08) this.dir = tx >= 0 ? 1 : -1;
      this.catSlopePitch = holdOnBranch
        ? 0
        : Phaser.Math.Clamp(Math.atan2(-ty, Math.max(0.25, Math.abs(tx))), -0.75, 0.75);

      if (this.catBranchU >= 0.98 && this.catBranchDir > 0) {
        this.catBranchDir = -1;
      } else if (this.catBranchU <= 0.02 && this.catBranchDir < 0) {
        if (br.parentBranchIndex !== undefined) {
          this.catBranchIndex = br.parentBranchIndex;
          this.catBranchU = br.tSocket ?? 0.6;
          this.catBranchDir = -1;
        } else {
          this.catState = 'climb_trunk';
          this.catClimbDir = !tg || tg.spr.y > this.spr.y ? 1 : -1;
        }
      }
      return;
    }

    // GROUND PATROL & HUNTING
    this.catState = 'ground';
    this.catSlopePitch = 0;
    this.spr.y = 590;
    this.spr.rotation = 0;

    // Rare Easter Egg: sometimes stop on the ground to lick paws!
    this.catGroomCd = Math.max(0, this.catGroomCd - dt);
    if (this.catGroomCd <= 0 && (!tg || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y) > 105)) {
      if (Math.random() < 0.25 * dt) {
        this.catState = 'groom';
        this.catGroomT = Phaser.Math.FloatBetween(2.8, 4.2);
        this.catGroomCd = Phaser.Math.FloatBetween(24, 38);
        this.catCrouchT = 0;
        return;
      }
    }

    if (!tg) {
      this.catCrouchT = 0;
      const dxPatrol = this.wx - this.spr.x;
      if (Math.abs(dxPatrol) <= 14) {
        this.wx = Phaser.Math.Between(100, W - 100);
      } else {
        this.dir = dxPatrol > 0 ? 1 : -1;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 130 * dt, 50, W - 50);
      }
      return;
    }

    const dx = tg.spr.x - this.spr.x;
    if (Math.abs(dx) > 18) this.dir = dx > 0 ? 1 : -1;

    // Ground-level pounce/bite if a bird is right in front of or underneath the cat!
    if (tg.spr.y >= 520 && Math.abs(dx) < 64) {
      this.scene.burst(tg.spr.x, tg.spr.y, 0xef4444, 12);
      this.scene.killBird(tg, 'eaten');
      this.catShakeT = 0.45;
      return;
    }

    // Realistic mid-height ground pounce for low-flying birds (y >= 420, capped jump height!)
    if (Math.abs(dx) < 240 && tg.spr.y < 540 && tg.spr.y >= 420) {
      this.catCrouchT += dt;
      this.spr.setScale(1.50, 1.10);
      if (this.catCrouchT > 0.16) {
        this.catCrouchT = 0;
        this.catState = 'leap';
        this.catLeaping = true;
        this.catTargetBranch = undefined;
        const heightNeeded = Math.max(75, 590 - tg.spr.y + 28);
        this.catVy = -Math.min(500, Math.sqrt(2 * 840 * heightNeeded));
        const flightTime = Math.max(0.35, (2 * Math.abs(this.catVy)) / 840);
        const leadX = (tg.spr.x + ((tg as any).vx ?? 0) * 0.22) - this.spr.x;
        this.catVx = Phaser.Math.Clamp(leadX / (flightTime * 0.58), -360, 360);
        this.dir = this.catVx >= 0 ? 1 : -1;
        this.spr.setScale(1.45, 1.45);
        this.scene.burst(this.spr.x, this.spr.y, 0x1f2937, 8);
      }
      return;
    }

    // For higher birds (y < 420), jump onto a low branch or climb the best tree!
    if (tg.spr.y < 420 && trees.length > 0) {
      let bestTreeIdx = 0;
      let bestScore = Infinity;
      let jumpBranch: { treeIdx: number; branchIdx: number; branchU: number; x: number; y: number } | undefined;

      for (let ti = 0; ti < trees.length; ti++) {
        const tr = trees[ti];
        const score = Math.abs(tr.trunkX - tg.spr.x) + Math.abs(tr.trunkX - this.spr.x) * 0.35;
        if (score < bestScore) {
          bestScore = score;
          bestTreeIdx = ti;
        }
        // Check if any low branch on this tree is directly jumpable from the ground
        for (let bi = 0; bi < tr.branches.length; bi++) {
          const b = tr.branches[bi];
          const pt = evaluateBranchPoint(b, 0.45, tr.branches);
          if (pt.y >= 425 && pt.y <= 535 && Math.abs(pt.x - this.spr.x) < 155) {
            if (!jumpBranch || Math.abs(pt.x - tg.spr.x) < Math.abs(jumpBranch.x - tg.spr.x)) {
              jumpBranch = { treeIdx: ti, branchIdx: bi, branchU: 0.45, x: pt.x, y: pt.y - 10 };
            }
          }
        }
      }

      if (jumpBranch) {
        this.catCrouchT += dt;
        if (this.catCrouchT > 0.15) {
          this.catCrouchT = 0;
          this.catState = 'leap';
          this.catLeaping = true;
          this.catTargetBranch = { treeIdx: jumpBranch.treeIdx, branchIdx: jumpBranch.branchIdx, branchU: jumpBranch.branchU };
          const heightNeeded = Math.max(70, 590 - jumpBranch.y + 18);
          this.catVy = -Math.min(500, Math.sqrt(2 * 840 * heightNeeded));
          const tUp = Math.abs(this.catVy) / 840;
          this.catVx = Phaser.Math.Clamp((jumpBranch.x - this.spr.x) / (tUp + 0.15), -340, 340);
          this.dir = this.catVx >= 0 ? 1 : -1;
          this.scene.burst(this.spr.x, this.spr.y, 0x1f2937, 6);
        }
        return;
      }

      const targetTree = trees[bestTreeIdx];
      const dxTree = targetTree.trunkX - this.spr.x;
      this.catCrouchT = 0;
      if (Math.abs(dxTree) <= 22) {
        this.catTreeIndex = bestTreeIdx;
        this.catState = 'climb_trunk';
        this.catClimbDir = -1;
        this.spr.x = targetTree.trunkX;
        return;
      }
      this.dir = dxTree > 0 ? 1 : -1;
      this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 145 * dt, 50, W - 50);
      return;
    }

    this.catCrouchT = 0;
    this.spr.setScale(1.45, 1.45);
    if (Math.abs(dx) > 14) {
      this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 145 * dt, 50, W - 50);
    }
  }

  private updateSnake(dt: number, t: number) {
    const trees = this.scene.currentLayout?.trees;
    if (!trees || trees.length === 0) return;
    const tree = trees[this.snakeTreeIndex] ?? trees[0];

    // Pick the best live player animal to hunt, strongly preferring animals reachable from high branches on this tree!
    const pickBestPreyForTree = (): Bird | undefined => {
      let best: Bird | undefined;
      let bestScore = Infinity;
      for (const b of this.scene.birds) {
        if (b.dead || (b as any).hidden) continue;
        // Find minimum distance from any branch tip on this tree to the bird
        let minBrCost = Math.hypot(b.spr.x - tree.trunkX, b.spr.y - 340);
        for (const br of tree.branches) {
          const d = Math.hypot(b.spr.x - br.x, b.spr.y - br.y);
          // High-ground bonus: branches at or above the bird's height make diving air-strikes much easier!
          const heightBonus = br.y <= b.spr.y + 45 ? -45 : (br.y - b.spr.y) * 0.65;
          const cost = d + heightBonus;
          if (cost < minBrCost) minBrCost = cost;
        }
        // Prefer perched birds or birds flying in this tree's half of the sky
        const restedBonus = b.state === 'rest' ? -55 : 0;
        const score = minBrCost + restedBonus;
        if (score < bestScore) {
          bestScore = score;
          best = b;
        }
      }
      return best;
    };

    const trackedPrey = pickBestPreyForTree() ?? this.scene.pickPredatorTarget(this, 9999);
    this.snakeTarget = trackedPrey;

    // Tick down branch-avoidance cooldown so the viper never loops onto an empty branch tip it just checked
    if (((this as any).snakeAvoidBranchTimer ?? 0) > 0) {
      (this as any).snakeAvoidBranchTimer = Math.max(0, (this as any).snakeAvoidBranchTimer - dt);
      if ((this as any).snakeAvoidBranchTimer <= 0) {
        (this as any).snakeAvoidBranchIdx = -1;
      }
    }

    // Pathfinder: score ALL branches on `tree` (including child sub-branches!) by high-ground advantage & horizontal reach
    // Returns both `goalBranchIdx` (the target branch or sub-branch) and `rootBranchIdx` (the trunk-attached entry branch).
    const findBestBranchPath = (): { goalBranchIdx: number; rootBranchIdx: number; bestScore: number } => {
      if (!tree.branches || tree.branches.length === 0) {
        return { goalBranchIdx: -1, rootBranchIdx: -1, bestScore: Infinity };
      }
      const tx = trackedPrey ? trackedPrey.spr.x : W / 2;
      const ty = trackedPrey ? trackedPrey.spr.y : 300;
      const inwardDir = tree.trunkX < W / 2 ? 1 : -1;
      const avoidIdx = ((this as any).snakeAvoidBranchTimer ?? 0) > 0 ? ((this as any).snakeAvoidBranchIdx ?? -1) : -1;

      let goalIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < tree.branches.length; i++) {
        const br = tree.branches[i];
        const dx = Math.abs(br.x - tx);
        const dy = br.y - ty; // negative means branch is ABOVE the bird (high ground!)
        // Strong high-ground preference: being above the bird (-180 <= dy <= 35) gives a big bonus;
        // being below the bird (dy > 35) is heavily penalized because jumping upward fights gravity!
        const heightScore = dy <= 35 ? Math.max(-70, dy * 0.35) - 55 : dy * 1.95;
        // Bonus for inward-reaching branches & child sub-branches that extend out into the flight lanes
        const reachInward = (br.x - tree.trunkX) * inwardDir;
        const reachBonus = -Math.max(0, reachInward) * 0.35;
        const avoidPenalty = i === avoidIdx ? 290 : br.parentBranchIndex === avoidIdx ? 160 : 0;
        const score = dx + heightScore + reachBonus + avoidPenalty;
        if (score < bestScore) {
          bestScore = score;
          goalIdx = i;
        }
      }

      // Walk parent pointers up to find the root branch attached to the trunk
      let rootIdx = goalIdx;
      let guard = 0;
      while (tree.branches[rootIdx]?.parentBranchIndex !== undefined && guard++ < 6) {
        rootIdx = tree.branches[rootIdx].parentBranchIndex!;
      }
      return { goalBranchIdx: goalIdx, rootBranchIdx: rootIdx, bestScore };
    };

    // Helper: check if the snake can air-strike a bird from its current branch position
    // (Requires being out on a branch with high-ground or close proximity so it doesn't waste jumps from the trunk!)
    const findStrikeablePrey = (fromBranch: boolean): Bird | undefined => {
      let bestBird: Bird | undefined;
      let bestDist = Infinity;
      for (const b of this.scene.birds) {
        if (b.dead || (b as any).hidden) continue;
        const d = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, b.spr.x, b.spr.y);
        if (!fromBranch) {
          // On the trunk: only snap if a bird flies/perches right against the trunk bark at the same height!
          // Otherwise, keep climbing onto the branches first!
          if (d <= 72 && Math.abs(b.spr.y - this.spr.y) <= 42 && d < bestDist) {
            bestDist = d;
            bestBird = b;
          }
          continue;
        }
        // On a branch: high-ground advantage (snake above or level with bird) gives a reliable 220px strike cone;
        // jumping upward from below a bird requires closer proximity (145px) so it doesn't jump and miss!
        const hasHighGround = this.spr.y <= b.spr.y + 55;
        const maxStrikeDist = hasHighGround ? 225 : 145;
        if (d <= maxStrikeDist && d < bestDist) {
          bestDist = d;
          bestBird = b;
        }
      }
      return bestBird;
    };

    // Helper: find which tree in the stage is closest to `trackedPrey`
    const findBestTreeForPrey = (): number => {
      if (!trackedPrey || trees.length <= 1) return this.snakeTreeIndex;
      let bestT = this.snakeTreeIndex;
      let bestD = Infinity;
      for (let i = 0; i < trees.length; i++) {
        const d = Math.abs(trees[i].trunkX - trackedPrey.spr.x);
        if (d < bestD) {
          bestD = d;
          bestT = i;
        }
      }
      return bestT;
    };

    switch (this.snakeState) {
      case 'appear_treetop': {
        // 1. Descends spirally from treetop canopy down onto the upper trunk to take the high branches immediately!
        this.spr.setAlpha(1.0);
        this.spr.y += 85 * dt;
        const uTrTop = Phaser.Math.Clamp((622 - this.spr.y) / 420, 0.05, 0.85);
        this.spr.x = tree.trunkX + Math.sin(uTrTop * Math.PI * 2.0 * 2.8 + this.snakeTreeIndex * 1.7) * 26;
        this.snakeClimbPitch = Math.PI / 2;
        this.snakeTimer -= dt;

        const topArrivalY = (tree.topY ?? 180) + 85;
        if (this.spr.y >= topArrivalY || this.snakeTimer <= 0) {
          this.snakeState = 'climb_trunk';
          this.snakeClimbDir = 1;
          this.snakeTimer = 0.1;
        }
        break;
      }

      case 'climb_trunk': {
        // 2. High-ground trunk pathfinder: climbs directly to the root socket of the best high-ground branch!
        this.spr.setAlpha(1.0);
        this.snakeTimer -= dt;

        const trunkPrey = findStrikeablePrey(false);
        if (trunkPrey) {
          this.snakeTarget = trunkPrey;
          this.snakeAimOrigin = 'trunk';
          this.snakeState = 'coil_aim';
          this.snakeTimer = 0.52;
          this.snakeRattleT = 0;
          break;
        }

        const minY = (tree.topY ?? 180) + 80;
        const maxY = 565;

        const bestTreeIdx = findBestTreeForPrey();
        const distToCurTreeX = trackedPrey ? Math.abs(trackedPrey.spr.x - tree.trunkX) : 0;
        const distToBestTreeX = trackedPrey ? Math.abs(trackedPrey.spr.x - trees[bestTreeIdx].trunkX) : 0;

        // Switch to the other tree if the tracked bird is significantly closer to that tree
        if (bestTreeIdx !== this.snakeTreeIndex && distToCurTreeX > distToBestTreeX + 140 && distToCurTreeX > 310) {
          this.snakeClimbDir = 1;
          if (this.spr.y >= maxY - 8) {
            this.snakeState = 'switch_tree';
            this.snakeTimer = 5.0;
            break;
          }
        } else {
          const { rootBranchIdx } = findBestBranchPath();
          if (rootBranchIdx >= 0) {
            const targetSocketY = tree.branches[rootBranchIdx].from[1];
            const dSocket = Math.abs(targetSocketY - this.spr.y);
            if (dSocket <= 20) {
              this.snakeBranchIndex = rootBranchIdx;
              this.snakeBranchU = 0.05;
              this.snakeBranchDir = 1;
              (this as any).snakeRetreatingBranch = -1;
              this.snakeState = 'slither_branch';
              this.snakeTimer = 4.0;
              break;
            }
            this.snakeClimbDir = targetSocketY >= this.spr.y ? 1 : -1;
          } else {
            this.snakeClimbDir = -1; // climb upward for height advantage
          }
        }

        this.spr.y = Phaser.Math.Clamp(this.spr.y + this.snakeClimbDir * 125 * dt, minY, maxY);
        const uTr = Phaser.Math.Clamp((622 - this.spr.y) / 420, 0.05, 0.85);
        this.spr.x = tree.trunkX + Math.sin(uTr * Math.PI * 2.0 * 2.8 + this.snakeTreeIndex * 1.7) * 26;
        this.snakeClimbPitch = this.snakeClimbDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        break;
      }

      case 'slither_branch': {
        // 3. Climbs out along branches & child sub-branches to gain high ground and air-strike prey!
        this.spr.setAlpha(1.0);
        this.snakeTimer -= dt;
        const br = tree.branches[this.snakeBranchIndex];
        if (!br) {
          this.snakeState = 'climb_trunk';
          break;
        }

        // Wait until the viper has climbed out onto the branch (u >= 0.42) OR prey is right on this branch (<= 85px) before coiling to strike!
        const strikePrey = findStrikeablePrey(true);
        if (
          strikePrey &&
          (this.snakeBranchU >= 0.42 ||
            Phaser.Math.Distance.Between(this.spr.x, this.spr.y, strikePrey.spr.x, strikePrey.spr.y) <= 85)
        ) {
          this.snakeTarget = strikePrey;
          this.snakeAimOrigin = 'branch';
          this.snakeState = 'coil_aim';
          this.snakeTimer = 0.32;
          this.snakeRattleT = 0;
          (this as any).snakeRetreatingBranch = -1;
          break;
        }

        const { goalBranchIdx, rootBranchIdx } = findBestBranchPath();
        const isRetreatingThisBranch = (this as any).snakeRetreatingBranch === this.snakeBranchIndex;

        // If the goal is a child sub-branch attached to this branch, hop onto the child sub-branch at its fork!
        if (
          goalBranchIdx >= 0 &&
          goalBranchIdx !== this.snakeBranchIndex &&
          tree.branches[goalBranchIdx]?.parentBranchIndex === this.snakeBranchIndex
        ) {
          const childBr = tree.branches[goalBranchIdx];
          const forkU = childBr.tSocket ?? 0.6;
          if (Math.abs(this.snakeBranchU - forkU) <= 0.11) {
            this.snakeBranchIndex = goalBranchIdx;
            this.snakeBranchU = 0.05;
            this.snakeBranchDir = 1;
            (this as any).snakeRetreatingBranch = -1;
            break;
          }
          this.snakeBranchDir = forkU >= this.snakeBranchU ? 1 : -1;
        } else if (isRetreatingThisBranch) {
          // Locked retreat after checking the outer edge of this branch -> never flip back to +1 mid-branch!
          this.snakeBranchDir = -1;
        } else if (
          rootBranchIdx >= 0 &&
          rootBranchIdx !== this.snakeBranchIndex &&
          br.parentBranchIndex !== rootBranchIdx
        ) {
          // A different root branch has much better high ground -> retreat back to the trunk
          const curGoalScore = trackedPrey
            ? Math.abs(br.x - trackedPrey.spr.x) + (br.y <= trackedPrey.spr.y + 35 ? -60 : (br.y - trackedPrey.spr.y) * 1.95)
            : 0;
          const bestBr = tree.branches[goalBranchIdx];
          const bestGoalScore =
            trackedPrey && bestBr
              ? Math.abs(bestBr.x - trackedPrey.spr.x) + (bestBr.y <= trackedPrey.spr.y + 35 ? -60 : (bestBr.y - trackedPrey.spr.y) * 1.95)
              : 0;
          if (bestGoalScore + 95 < curGoalScore) {
            (this as any).snakeRetreatingBranch = this.snakeBranchIndex;
            this.snakeBranchDir = -1;
          } else {
            this.snakeBranchDir = 1;
          }
        } else {
          // Advance out to the tip of this high-ground branch!
          this.snakeBranchDir = 1;
        }

        const len = Math.hypot(br.x - br.from[0], (br.y + 4) - br.from[1]) || 120;
        this.snakeBranchU += (125 / len) * dt * this.snakeBranchDir;
        this.snakeBranchU = Phaser.Math.Clamp(this.snakeBranchU, 0, 1);

        const pt = evaluateBranchPoint(br, this.snakeBranchU, tree.branches);
        this.spr.x = pt.x;
        this.spr.y = pt.y - 4;
        this.snakeClimbPitch = pt.angle;
        this.dir = Math.cos(pt.angle) * this.snakeBranchDir >= 0 ? 1 : -1;

        if (this.snakeBranchU >= 0.86 && this.snakeBranchDir > 0) {
          // Reached the outer vantage point of the branch -> hold high ground briefly in `hide` ready to pounce!
          this.snakeState = 'hide';
          this.snakeTimer = 1.05;
          this.snakeRattleT = 0;
          this.spr.setAlpha(0.85);
        } else if (this.snakeBranchU <= 0.04 && this.snakeBranchDir < 0) {
          (this as any).snakeRetreatingBranch = -1;
          // If on a child sub-branch, step back onto parent branch; if on a root branch, step back onto trunk
          if (br.parentBranchIndex !== undefined) {
            const parentIdx = br.parentBranchIndex;
            this.snakeBranchIndex = parentIdx;
            this.snakeBranchU = br.tSocket ?? 0.6;
            this.snakeBranchDir = -1;
            (this as any).snakeRetreatingBranch = parentIdx;
          } else {
            this.snakeState = 'climb_trunk';
            this.snakeTimer = 0.1;
          }
        }
        break;
      }

      case 'hide': {
        // 4. High-ground branch-tip ambush: coils on the branch vantage point and air-strikes any bird in range!
        this.snakeTimer -= dt;
        this.snakeRattleT -= dt;
        const br = tree.branches[this.snakeBranchIndex];
        if (br) {
          const pt = evaluateBranchPoint(br, Math.max(0.84, this.snakeBranchU), tree.branches);
          this.spr.x = pt.x;
          this.spr.y = pt.y - 4;
          this.snakeClimbPitch = pt.angle;
        }

        this.flip.rotation = 0;
        if (this.snakeRattleT <= 0) {
          this.snakeRattleT = 0.55;
          this.scene.burst(this.spr.x + Phaser.Math.Between(-12, 12), this.spr.y + Phaser.Math.Between(-8, 8), 0x22c55e, 3);
        }

        const strikePrey = findStrikeablePrey(true);
        if (strikePrey) {
          this.snakeTarget = strikePrey;
          this.snakeAimOrigin = 'branch';
          this.snakeState = 'coil_aim';
          this.snakeTimer = 0.30;
          this.spr.setAlpha(1.0);
          break;
        }

        if (this.snakeTimer <= 0) {
          // No bird came into strike range at this branch tip -> retreat smoothly off this branch edge and pick another branch/tree!
          (this as any).snakeAvoidBranchIdx = this.snakeBranchIndex;
          (this as any).snakeAvoidBranchTimer = 4.5;
          (this as any).snakeRetreatingBranch = this.snakeBranchIndex;
          this.snakeBranchDir = -1;
          this.snakeBranchU = Math.min(this.snakeBranchU, 0.82);
          this.snakeState = 'slither_branch';
          this.snakeTimer = 3.0;
          this.spr.setAlpha(1.0);
        }
        break;
      }

      case 'coil_aim': {
        // Coiled telegraph on branch/trunk/ground solving a true ballistic trajectory (rewarding high ground!)
        this.spr.setAlpha(1.0);
        this.snakeTimer -= dt;
        const fromBr = this.snakeAimOrigin === 'branch';
        const tg = findStrikeablePrey(fromBr) ?? trackedPrey;
        this.snakeTarget = tg;
        if (tg) {
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.flip.rotation = Math.sin(t * 0.045) * 0.14;
        }
        if (this.snakeTimer <= 0) {
          this.flip.rotation = 0;
          const maxStrikeCheck = this.snakeAimOrigin === 'ground' ? 145 : fromBr ? 285 : 105;
          if (tg && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y) <= maxStrikeCheck) {
            // Compute the bird's real flight velocity vector from (tg.tx - tg.spr.x, tg.ty - tg.spr.y)
            let bVx = 0;
            let bVy = 0;
            if (tg.state !== 'rest') {
              const bDx = tg.tx - tg.spr.x;
              const bDy = tg.ty - tg.spr.y;
              const bDist = Math.hypot(bDx, bDy);
              if (bDist > 6) {
                const bSpd = (tg.state as string) === 'flee' ? 185 : 140;
                bVx = (bDx / bDist) * bSpd;
                bVy = (bDy / bDist) * bSpd;
              }
            }
            const rawDist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
            const estFlightT = Phaser.Math.Clamp(rawDist / 380, 0.18, 0.55);
            const leadX = tg.spr.x + bVx * estFlightT * 0.78;
            const leadY = tg.spr.y + bVy * estFlightT * 0.78;
            const dx = leadX - this.spr.x;
            const dy = leadY - this.spr.y;
            const dist = Math.hypot(dx, dy) || 1;
            // Exact gravity-compensated ballistic arc (gravity = 380 px/s^2):
            // Lunging from high ground (dy >= -25) is fast and deadly accurate!
            const flightT = Phaser.Math.Clamp(dist / (dy >= -25 ? 390 : 335), 0.20, 0.62);
            let vx = dx / flightT;
            let vy = (dy - 0.5 * 380 * flightT * flightT) / flightT;
            const maxSpd = dy >= -25 ? 415 : 355;
            const spd = Math.hypot(vx, vy);
            if (spd > maxSpd) {
              vx = (vx / spd) * maxSpd;
              vy = (vy / spd) * maxSpd;
            }
            this.snakeStrikeVx = vx;
            this.snakeStrikeVy = vy;
            this.snakeState = 'strike';
            this.snakeTimer = 0.70;
            const label = this.snakeAimOrigin === 'branch' ? '⚡ HIGH-GROUND STRIKE! 🐍' : '⚡ AERIAL STRIKE! 🐍';
            this.scene.floatText(this.spr.x, this.spr.y - 35, label, '#ef4444', '#450a0a');
            this.scene.cameras.main.shake(110, 0.0025);
          } else {
            this.snakeState = this.snakeAimOrigin === 'branch' ? 'slither_branch' : 'climb_trunk';
            this.snakeTimer = 0.4;
          }
        }
        break;
      }

      case 'strike': {
        // 5. Ballistic mid-air lunge with active predatory guidance during the initial pounce
        this.spr.setAlpha(1.0);
        this.snakeTimer -= dt;
        // During the first 0.42s of the lunge, actively steer the viper's head toward the target bird so moving birds can't easily sidestep a close branch strike
        if (
          this.snakeTarget &&
          !this.snakeTarget.dead &&
          !(this.snakeTarget as any).hidden &&
          this.snakeTimer > 0.26
        ) {
          const toX = this.snakeTarget.spr.x - this.spr.x;
          const toY = this.snakeTarget.spr.y - this.spr.y;
          const toDist = Math.hypot(toX, toY);
          if (toDist > 8 && toDist < 220) {
            const curSpd = Math.max(310, Math.hypot(this.snakeStrikeVx, this.snakeStrikeVy));
            const desVx = (toX / toDist) * curSpd;
            const desVy = (toY / toDist) * curSpd;
            const steer = Math.min(1, dt * 6.5);
            this.snakeStrikeVx += (desVx - this.snakeStrikeVx) * steer;
            this.snakeStrikeVy += (desVy - this.snakeStrikeVy) * steer;
          }
        }
        this.snakeStrikeVy += 380 * dt;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.snakeStrikeVx * dt, 45, W - 45);
        this.spr.y = Math.min(592, this.spr.y + this.snakeStrikeVy * dt);
        this.dir = this.snakeStrikeVx >= 0 ? 1 : -1;
        this.snakeClimbPitch = Math.atan2(this.snakeStrikeVy, Math.abs(this.snakeStrikeVx));

        // Check collision with target or any unhidden bird in flight path
        const hitBird =
          (this.snakeTarget && !this.snakeTarget.dead && !(this.snakeTarget as any).hidden &&
            Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.snakeTarget.spr.x, this.snakeTarget.spr.y) < 48
            ? this.snakeTarget
            : undefined) ??
          this.scene.birds.find(
            (b) => !b.dead && !(b as any).hidden && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, b.spr.x, b.spr.y) < 44
          );

        if (hitBird) {
          this.scene.killBird(hitBird, 'eaten');
          this.scene.burst(this.spr.x, this.spr.y, 0x16a34a, 16);
          this.scene.burst(this.spr.x, this.spr.y, 0xef4444, 12);
          this.scene.toast('The Tree Viper struck mid-air!');
          this.scene.floatText(this.spr.x, this.spr.y - 35, '🐍 MID-AIR STRIKE! 💀', '#ef4444', '#450a0a');
          this.snakeTarget = undefined;
          this.snakeState = 'recover';
          this.snakeTimer = 1.6;
        } else if (this.snakeTimer <= 0 || this.spr.y >= 592) {
          this.snakeTarget = undefined;
          this.snakeState = 'recover';
          this.snakeTimer = 1.2;
        }
        break;
      }

      case 'recover': {
        // 6. Ballistic drop after an aerial strike (catching onto branches or trunks on the way down)
        this.spr.setAlpha(1.0);
        let bestTreeIdx = this.snakeTreeIndex;
        let bestDist = Infinity;
        for (let i = 0; i < trees.length; i++) {
          const d = Math.abs(trees[i].trunkX - this.spr.x);
          if (d < bestDist) {
            bestDist = d;
            bestTreeIdx = i;
          }
        }
        this.snakeTreeIndex = bestTreeIdx;
        const destTree = trees[bestTreeIdx] ?? tree;

        if (this.spr.y < 590) {
          this.snakeStrikeVy += 720 * dt;
          this.snakeStrikeVx *= Math.max(0, 1 - 1.4 * dt);
          this.spr.x = Phaser.Math.Clamp(this.spr.x + this.snakeStrikeVx * dt, 45, W - 45);
          this.spr.y = Math.min(592, this.spr.y + this.snakeStrikeVy * dt);
          this.dir = this.snakeStrikeVx >= 0 ? 1 : -1;
          this.snakeClimbPitch = Math.atan2(this.snakeStrikeVy, Math.max(40, Math.abs(this.snakeStrikeVx)));
          // If falling past a branch on destTree, coil-catch onto that branch!
          if (this.snakeStrikeVy > 0) {
            let caughtBranch = false;
            for (let bIdx = 0; bIdx < destTree.branches.length; bIdx++) {
              const candBr = destTree.branches[bIdx];
              for (const uProbe of [0.3, 0.55, 0.8]) {
                const pt = evaluateBranchPoint(candBr, uProbe, destTree.branches);
                if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, pt.x, pt.y) < 34) {
                  this.snakeBranchIndex = bIdx;
                  this.snakeBranchU = uProbe;
                  this.snakeBranchDir = 1;
                  this.snakeState = 'slither_branch';
                  this.snakeTimer = 3.0;
                  caughtBranch = true;
                  break;
                }
              }
              if (caughtBranch) break;
            }
            if (caughtBranch) break;
          }
          // If falling right alongside a trunk, coil-catch onto it smoothly
          if (Math.abs(destTree.trunkX - this.spr.x) < 28 && this.spr.y > 220 && this.spr.y < 520) {
            this.snakeState = 'climb_trunk';
            this.snakeClimbDir = 1;
            this.snakeTimer = 2.5;
          }
        } else {
          this.spr.y = 592;
          this.snakeStrikeVx = 0;
          this.snakeStrikeVy = 0;
          this.snakeState = 'switch_tree';
          this.snakeTimer = 4.0;
        }
        break;
      }

      case 'switch_tree': {
        // 7. Sinuous slither across the forest floor undergrowth directly toward the tree closest to the player's animal!
        this.spr.setAlpha(1.0);
        this.snakeTimer -= dt;
        const targetTreeIdx = trackedPrey ? findBestTreeForPrey() : (this.snakeTreeIndex + 1) % trees.length;
        const destTree = trees[targetTreeIdx] ?? tree;
        const dx = destTree.trunkX - this.spr.x;
        const dir = dx >= 0 ? 1 : -1;
        this.dir = dir;
        const slitherSpeed = 130 + 26 * Math.sin(t * 0.008);
        this.spr.x += dir * slitherSpeed * dt;
        // Smoothly settle onto ground level without snapping
        if (Math.abs(this.spr.y - 592) > 2) {
          this.spr.y += Math.sign(592 - this.spr.y) * Math.min(Math.abs(592 - this.spr.y), 140 * dt);
        } else {
          this.spr.y = 592;
        }
        this.snakeClimbPitch = 0;

        // Attack low-flying birds right from the ground (short range)
        const groundPrey = this.scene.pickPredatorTarget(this, 130);
        if (groundPrey) {
          this.snakeTarget = groundPrey;
          this.snakeAimOrigin = 'ground';
          this.snakeState = 'coil_aim';
          this.snakeTimer = 0.62;
          this.snakeRattleT = 0;
          break;
        }

        if (Math.abs(this.spr.x - destTree.trunkX) <= 16) {
          this.snakeTreeIndex = targetTreeIdx;
          this.snakeState = 'climb_trunk';
          this.snakeClimbDir = -1; // ascend upward into target tree toward prey
          this.snakeTimer = 0.2;
        }
        break;
      }
    }
  }

  private updateRaccoon(dt: number) {
    const c = this.scene.nearestGroundCoin(this.spr.x);
    if (c) {
      this.moveTo(c.img.x, 590, 90, dt);
      if (Math.abs(c.img.x - this.spr.x) < 26) {
        this.scene.removeCoin(c);
        this.scene.toast('The raccoon stole a coin!');
      }
      return;
    }
    const tg = this.scene.pickPredatorTarget(this);
    if (tg && tg.stage === 0) {
      this.moveTo(tg.spr.x, 590, 85, dt);
      if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y) < 40) {
        this.scene.killBird(tg, 'eaten');
        this.scene.toast('The raccoon snatched a baby chick!');
        this.pause = 1.2;
      }
      return;
    }
    if (this.moveTo(this.wx, 590, 75, dt)) this.wx = Phaser.Math.Between(100, W - 100);
  }

  private updateSpider(dt: number, t: number) {
    const trees = this.scene.currentLayout?.trees;
    if (!trees || trees.length === 0) return;
    const tree = trees[this.spiderTreeIndex] ?? trees[0];

    // Priority 0: Opportunistic melee bite if any live bird is right next to the spider!
    if (this.spiderState !== 'appear_silk') {
      const closePrey = this.scene.birds.find(
        (b) => !b.dead && !(b as any).hidden && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, b.spr.x, b.spr.y) < 64
      );
      if (closePrey) {
        this.scene.killBird(closePrey, 'eaten');
        this.scene.burst(this.spr.x, this.spr.y, 0xa855f7, 12);
        this.scene.toast('The giant spider snatched a bird right off the tree!');
        if (this.target === closePrey) this.target = undefined;
        if (this.spiderState !== 'web_swing') {
          this.pause = 0.7;
          return;
        }
      }
    }

    // Priority 1: Check for tangled bird (don't interrupt an active silk swing mid-air)
    const tangledBird = this.scene.birds.find(
      (b) => !b.dead && !b.hidden && b.state === 'tangled'
    );
    if (
      tangledBird &&
      this.spiderState !== 'hunt_tangled' &&
      this.spiderState !== 'rappel_silk' &&
      this.spiderState !== 'ground_scuttle' &&
      this.spiderState !== 'web_swing'
    ) {
      this.target = tangledBird;
      if (this.spr.y >= 580) {
        this.spiderState = 'ground_scuttle';
      } else {
        this.spiderState = 'hunt_tangled';
      }
    }

    switch (this.spiderState) {
      case 'appear_silk': {
        // Descends on a glistening vertical silk thread from tree canopy!
        this.spr.x = tree.trunkX;
        this.spr.y += 145 * dt;
        this.spiderThreadAnchor = { x: tree.trunkX, y: -40 };
        this.spiderClimbPitch = Math.PI / 2;
        this.spiderTimer -= dt;

        const targetY = (tree.topY ?? 180) + 48;
        if (this.spr.y >= targetY || this.spiderTimer <= 0) {
          this.spr.y = Math.max(this.spr.y, targetY);
          this.spiderThreadAnchor = undefined;
          this.spiderState = 'climb_trunk';
          this.spiderClimbPitch = Math.PI / 2;
          this.spiderTimer = 0.65;
        }
        break;
      }

      case 'climb_trunk': {
        // Freely orbit around the 3D trunk (front, sides, and behind the tree!)
        this.spiderSurfaceAngle += this.spiderSurfaceAngularVel * dt;
        if (Math.random() < 0.008) this.spiderSurfaceAngularVel *= -1;

        // Smoothly align X to trunk without snapping
        const targetTrunkX = tree.trunkX + Math.sin(t * 0.004) * 5;
        const dxTrunk = targetTrunkX - this.spr.x;
        if (Math.abs(dxTrunk) > 2) {
          this.spr.x += Math.sign(dxTrunk) * Math.min(Math.abs(dxTrunk), 120 * dt);
        } else {
          this.spr.x = targetTrunkX;
        }

        // If heading to a specific branch socket, climb smoothly toward its Y
        if (this.spiderTargetBranchIdx !== undefined) {
          const targetBr = tree.branches[this.spiderTargetBranchIdx];
          if (!targetBr) {
            this.spiderTargetBranchIdx = undefined;
          } else {
            const targetY = targetBr.from[1];
            const dyBr = targetY - this.spr.y;
            const climbDir = dyBr >= 0 ? 1 : -1;
            this.spiderClimbPitch = climbDir * (Math.PI / 2);
            this.dir = climbDir;
            if (Math.abs(dyBr) <= 8) {
              this.spr.y = targetY;
              this.spiderBranchIndex = this.spiderTargetBranchIdx;
              this.spiderTargetBranchIdx = undefined;
              this.spiderBranchU = 0;
              this.spiderBranchDir = 1;
              this.spiderState = 'crawl_branch';
              this.spiderTimer = 3.5;
              break;
            } else {
              this.spr.y += climbDir * 125 * dt;
              break;
            }
          }
        }

        // Opportunistic web shot or rappel ambush directly from the trunk!
        this.spiderShootTimer += dt;
        const trunkPrey = this.scene.pickPredatorTarget(this, 420);
        if (trunkPrey) {
          if (trunkPrey.spr.y >= 475 && Math.abs(trunkPrey.spr.x - this.spr.x) < 160) {
            this.target = trunkPrey;
            this.spiderThreadAnchor = { x: this.spr.x, y: this.spr.y };
            this.spiderState = 'rappel_silk';
            this.spiderTimer = 4.0;
            break;
          }
          if (this.spiderShootTimer > 2.0 && trunkPrey.state !== 'tangled') {
            this.spiderShootTimer = 0;
            this.spiderTargetBird = trunkPrey;
            this.scene.shootSilkProjectile(this.spr.x, this.spr.y, trunkPrey);
          }
        }

        this.spiderTimer -= dt;
        const climbDir = this.spiderClimbPitch > 0 ? 1 : -1;
        this.spr.y += climbDir * 115 * dt;
        this.spiderClimbPitch = climbDir * (Math.PI / 2);
        this.dir = climbDir;

        const minY = (tree.topY ?? 180) + 20;
        const maxY = 510;
        if (this.spr.y <= minY) this.spiderClimbPitch = Math.PI / 2;
        if (this.spr.y >= maxY) this.spiderClimbPitch = -Math.PI / 2;

        if (this.spiderTimer <= 0) {
          const prey = this.scene.pickPredatorTarget(this);
          const preyTreeIdx = prey && trees.length > 1
            ? trees.reduce((best, cur, idx) =>
                Math.abs(cur.trunkX - prey.spr.x) < Math.abs(trees[best].trunkX - prey.spr.x) ? idx : best, 0)
            : this.spiderTreeIndex;

          // Swing to prey's tree ONLY when prey is actually on another tree (or exploring with no prey)
          if (
            trees.length > 1 &&
            this.spr.y > 190 &&
            this.spr.y < 460 &&
            (prey ? preyTreeIdx !== this.spiderTreeIndex : Math.random() < 0.35)
          ) {
            const nextIdx = prey && preyTreeIdx !== this.spiderTreeIndex ? preyTreeIdx : (this.spiderTreeIndex + 1) % trees.length;
            const otherTree = trees[nextIdx];
            // Anchor silk to the destination tree's upper inward branch or canopy (never empty sky!)
            const inwardDir = Math.sign(tree.trunkX - otherTree.trunkX);
            const upperInwardBranch = otherTree.branches
              .filter((b) => Math.sign(b.x - otherTree.trunkX) === inwardDir)
              .sort((a, b) => a.y - b.y)[0];
            const anchorX = upperInwardBranch ? upperInwardBranch.x : (otherTree.canopyX ?? otherTree.trunkX);
            const anchorY = upperInwardBranch ? upperInwardBranch.y : ((otherTree.topY ?? 180) + 22);
            const anchorZ = upperInwardBranch ? -0.45 + (upperInwardBranch.depth ?? 0) : -1.45;
            this.spiderThreadAnchor = { x: anchorX, y: anchorY, z: anchorZ };
            const startAngle = Math.atan2(this.spr.x - anchorX, this.spr.y - anchorY);
            const targetX = otherTree.trunkX;
            const targetY = prey ? Phaser.Math.Clamp(prey.spr.y, Math.max(anchorY + 70, 230), 460) : Math.max(anchorY + 110, 320);
            const destAngle = Math.atan2(targetX - anchorX, targetY - anchorY);
            const startRadius = Math.hypot(this.spr.x - anchorX, this.spr.y - anchorY);
            const destRadius = Math.hypot(targetX - anchorX, targetY - anchorY);

            this.spiderSwingAngle = startAngle;
            this.spiderSwingTargetAngle = destAngle;
            this.spiderSwingRadius = startRadius;
            this.spiderSwingDestRadius = destRadius;
            this.spiderSwingProgress = 0;
            this.spiderSwingDuration = 1.6;
            this.spiderDestTreeIndex = nextIdx;
            this.spiderState = 'web_swing';
            this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 4);
          } else {
            // Pick a root branch on this tree (preferring one closest to prey's height!)
            const rootBranches = tree.branches
              .map((b, idx) => ({ b, idx }))
              .filter(({ b }) => b.parentBranchIndex === undefined);
            if (rootBranches.length > 0) {
              if (prey) {
                rootBranches.sort((a, b) => {
                  const da = Math.hypot(((a.b.from[0] + a.b.x) * 0.5) - prey.spr.x, ((a.b.from[1] + a.b.y) * 0.5) - prey.spr.y);
                  const db = Math.hypot(((b.b.from[0] + b.b.x) * 0.5) - prey.spr.x, ((b.b.from[1] + b.b.y) * 0.5) - prey.spr.y);
                  return da - db;
                });
                this.spiderTargetBranchIdx = rootBranches[0].idx;
              } else {
                this.spiderTargetBranchIdx = rootBranches[Math.floor(Math.random() * rootBranches.length)].idx;
              }
            } else {
              this.spiderClimbPitch *= -1;
              this.spiderTimer = 1.2;
            }
          }
        }
        break;
      }

      case 'crawl_branch': {
        // Scuttles along curved branch using quadratic Bezier!
        this.spiderTimer -= dt;
        const br = tree.branches[this.spiderBranchIndex];
        if (!br) {
          this.spiderState = 'climb_trunk';
          break;
        }
        const len = Math.hypot(br.x - br.from[0], (br.y + 4) - br.from[1]) || 120;
        this.spiderBranchU += (115 / len) * dt * this.spiderBranchDir;
        this.spiderBranchU = Phaser.Math.Clamp(this.spiderBranchU, 0, 1);

        const pt = evaluateBranchPoint(br, this.spiderBranchU, tree.branches);
        this.spr.x = pt.x;
        this.spr.y = pt.y - 6;
        this.spiderClimbPitch = pt.angle;
        this.dir = Math.cos(pt.angle) * this.spiderBranchDir >= 0 ? 1 : -1;
        // Creeping around the 3D branch surface (top, front, underside-edge)
        this.spiderSurfaceAngle = Math.sin(t * 0.0022 + this.phase) * 1.15;

        // Periodically spin web on branch
        this.spiderT += dt;
        if (this.spiderT > 9.0) {
          this.spiderT = 0;
          this.scene.spawnSpiderWeb(this.spr.x, this.spr.y);
        }

        // Web shooting or rappel ambush against nearby birds
        this.spiderShootTimer += dt;
        const branchPrey = this.scene.pickPredatorTarget(this, 420);
        if (branchPrey && branchPrey.spr.y >= 475 && Math.abs(branchPrey.spr.x - this.spr.x) < 140) {
          this.target = branchPrey;
          this.spiderThreadAnchor = { x: this.spr.x, y: this.spr.y };
          this.spiderState = 'rappel_silk';
          this.spiderTimer = 4.0;
          break;
        }
        if (this.spiderShootTimer > 2.0) {
          const birdTarget = branchPrey ?? this.scene.pickPredatorTarget(this, 420);
          if (birdTarget && birdTarget.state !== 'tangled') {
            this.spiderShootTimer = 0;
            this.spiderState = 'shoot_web';
            this.spiderTimer = 0.55;
            this.spiderTargetBird = birdTarget;
            this.spiderRearUp = 1.0;
            this.dir = birdTarget.spr.x >= this.spr.x ? 1 : -1;
            return;
          }
        }

        if (this.spiderBranchU >= 0.98) {
          this.spiderBranchDir = -1;
        } else if (this.spiderBranchU <= 0.02 && this.spiderBranchDir < 0) {
          this.spiderState = 'climb_trunk';
          this.spiderTimer = 2.5;
        }
        break;
      }

      case 'web_swing': {
        // Continuous smooth catenary swing between trees - anchored to tree and NEVER dips below y=520!
        this.spiderSwingProgress += dt / this.spiderSwingDuration;
        const s = Math.min(1.0, this.spiderSwingProgress);
        const ease = s * s * (3 - 2 * s);
        const anchor = this.spiderThreadAnchor ?? { x: this.spr.x, y: 180 };
        const startX = anchor.x + Math.sin(this.spiderSwingAngle) * this.spiderSwingRadius;
        const startY = anchor.y + Math.cos(this.spiderSwingAngle) * this.spiderSwingRadius;
        const destX = anchor.x + Math.sin(this.spiderSwingTargetAngle) * this.spiderSwingDestRadius;
        const destY = anchor.y + Math.cos(this.spiderSwingTargetAngle) * this.spiderSwingDestRadius;
        const maxSag = Math.min(125, Math.max(20, 520 - Math.max(startY, destY)));

        this.spr.x = Phaser.Math.Linear(startX, destX, ease);
        this.spr.y = Phaser.Math.Linear(startY, destY, ease) + Math.sin(ease * Math.PI) * maxSag;
        this.spiderClimbPitch = Math.cos(ease * Math.PI) * 0.65;
        this.dir = destX >= startX ? 1 : -1;

        if (Math.random() < 0.25) {
          this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 1);
        }

        if (s >= 1.0) {
          // Arrived cleanly at destination!
          this.spiderTreeIndex = this.spiderDestTreeIndex;
          this.spiderThreadAnchor = undefined;
          if (this.target && !this.target.dead && this.target.state === 'tangled') {
            if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.target.spr.x, this.target.spr.y) < 75) {
              this.scene.killBird(this.target, 'eaten');
              this.scene.toast('The giant spider snatched the trapped bird mid-air!');
              this.scene.burst(this.spr.x, this.spr.y, 0xa855f7, 12);
              this.target = undefined;
              this.pause = 0.7;
            } else if (this.target.spr.y >= 565) {
              this.spiderThreadAnchor = { x: this.spr.x, y: this.spr.y };
              this.spiderState = 'rappel_silk';
              this.spiderTimer = 4.0;
              break;
            }
          }
          this.spiderState = 'climb_trunk';
          this.spiderClimbPitch = -Math.PI / 2;
          this.spiderTimer = 2.5;
          this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 4);
        }
        break;
      }

      case 'shoot_web': {
        this.spiderTimer -= dt;
        this.spiderRearUp = Math.min(1.0, this.spiderRearUp + dt * 4);
        if (this.spiderTimer <= 0.25 && this.spiderTargetBird && !this.spiderTargetBird.dead) {
          this.scene.shootSilkProjectile(this.spr.x, this.spr.y, this.spiderTargetBird);
          this.spiderTargetBird = undefined;
        }
        if (this.spiderTimer <= 0) {
          this.spiderRearUp = 0;
          this.spiderState = 'crawl_branch';
          this.spiderTimer = 2.5;
        }
        break;
      }

      case 'hunt_tangled': {
        // Spider is on a tree and wants to reach a tangled bird:
        // Rappel straight down on a vertical silk line from current tree position to the ground,
        // then scuttle along the ground! (NEVER walk horizontally on air!)
        if (!this.target || this.target.dead || this.target.state !== 'tangled') {
          this.spiderState = 'climb_trunk';
          this.spiderTimer = 2.0;
          this.target = undefined;
          break;
        }

        const tg = this.target;
        if (tg.spr.y >= 565) {
          // Bird is on the ground: anchor silk right here and rappel vertically down to ground!
          this.spiderThreadAnchor = { x: this.spr.x, y: this.spr.y };
          this.spiderState = 'rappel_silk';
          this.spiderTimer = 4.0;
        } else {
          // Tangled bird is still airborne/falling: anchor silk to nearest tree's canopy/branch and swing toward it!
          const anchorTree = trees.reduce((best, cur) =>
            Math.abs(cur.trunkX - tg.spr.x) < Math.abs(best.trunkX - tg.spr.x) ? cur : best, trees[0]);
          const anchorX = anchorTree.canopyX ?? anchorTree.trunkX;
          const anchorY = (anchorTree.topY ?? 180) + 22;
          this.spiderThreadAnchor = { x: anchorX, y: anchorY, z: -1.45 };
          this.spiderSwingAngle = Math.atan2(this.spr.x - anchorX, this.spr.y - anchorY);
          this.spiderSwingTargetAngle = Math.atan2(tg.spr.x - anchorX, tg.spr.y - anchorY);
          this.spiderSwingRadius = Math.hypot(this.spr.x - anchorX, this.spr.y - anchorY);
          this.spiderSwingDestRadius = Math.hypot(tg.spr.x - anchorX, tg.spr.y - anchorY);
          this.spiderSwingProgress = 0;
          this.spiderSwingDuration = 1.0;
          this.spiderDestTreeIndex = trees.reduce((best, cur, idx) =>
            Math.abs(cur.trunkX - tg.spr.x) < Math.abs(trees[best].trunkX - tg.spr.x) ? idx : best, 0);
          this.spiderState = 'web_swing';
        }
        break;
      }

      case 'rappel_silk': {
        // Rappels vertically down on a glistening silk thread to the forest floor (y = 592)
        if (!this.spiderThreadAnchor) {
          this.spiderThreadAnchor = { x: this.spr.x, y: Math.min(this.spr.y, 300) };
        }
        this.spr.y += 200 * dt;
        this.spiderClimbPitch = Math.PI / 2;
        if (Math.random() < 0.2) {
          this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 1);
        }

        if (this.spr.y >= 592) {
          this.spr.y = 592;
          this.spiderThreadAnchor = undefined;
          this.spiderClimbPitch = 0;
          this.spiderState = 'ground_scuttle';
        }
        break;
      }

      case 'ground_scuttle': {
        // Scuttles along the solid forest floor (y = 592) - NEVER floats or teleports!
        this.spr.y = 592;
        this.spiderClimbPitch = 0;

        if (this.target && !this.target.dead && (this.target.state === 'tangled' || this.target.spr.y >= 485)) {
          const dx = this.target.spr.x - this.spr.x;
          this.dir = dx >= 0 ? 1 : -1;
          this.spr.x += this.dir * 185 * dt;

          if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.target.spr.x, this.target.spr.y) < 56) {
            this.scene.killBird(this.target, 'eaten');
            this.scene.toast('The giant spider devoured the trapped bird!');
            this.scene.burst(this.spr.x, this.spr.y, 0xa855f7, 10);
            this.pause = 0.8;
            this.target = undefined;
          }
        } else {
          // No active tangled target: scuttle along the ground to nearest tree trunk to climb back up!
          this.target = undefined;
          const closestTreeIdx = trees.reduce((best, cur, idx) =>
            Math.abs(cur.trunkX - this.spr.x) < Math.abs(trees[best].trunkX - this.spr.x) ? idx : best, 0);
          const destTree = trees[closestTreeIdx];
          const dx = destTree.trunkX - this.spr.x;
          if (Math.abs(dx) <= 12) {
            this.spr.x = destTree.trunkX;
            this.spiderTreeIndex = closestTreeIdx;
            this.spiderState = 'climb_trunk';
            this.spiderClimbPitch = -Math.PI / 2; // ascend smoothly from ground up the trunk!
            this.spiderTimer = 3.0;
          } else {
            this.dir = dx >= 0 ? 1 : -1;
            this.spr.x += this.dir * 130 * dt;
          }
        }
        break;
      }
    }

    // Standard lethal bird check (not while mid-swing)
    const b = this.scene.pickPredatorTarget(this);
    if (b && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, b.spr.x, b.spr.y) < 46 && this.spiderState !== 'web_swing') {
      this.scene.killBird(b, 'eaten');
      this.scene.toast('The giant spider snared a bird in silk!');
      this.pause = 1.0;
    }
  }

  private updateWeasel(dt: number, t: number) {
    this.weaselBurrowCd = Math.max(0, this.weaselBurrowCd - dt);
    const tg = this.scene.pickPredatorTarget(this);
    const trees = this.scene.currentLayout?.trees ?? [];
    const groundY = 594;

    if (this.weaselState === 'burrow') {
      this.weaselTimer -= dt;
      const dx = this.weaselTargetX - this.spr.x;
      if (Math.abs(dx) > 12) {
        this.dir = dx >= 0 ? 1 : -1;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 380 * dt, 70, W - 70);
      }
      this.spr.y = groundY + 12;
      if (Math.random() < 0.42) {
        this.scene.burst(this.spr.x + Phaser.Math.Between(-10, 10), 606, 0x78553a, 3);
      }
      if (this.weaselTimer <= 0 || Math.abs(dx) <= 16) {
        this.spr.y = groundY;
        this.scene.burst(this.spr.x, 606, 0x78553a, 14);
        if (tg && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y) < 160 && tg.spr.y >= 380) {
          this.weaselState = 'lunge';
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.weaselVx = this.dir * 320;
          this.weaselVy = -350;
        } else {
          this.weaselState = 'periscope';
          this.weaselTimer = 0.32;
        }
      }
      return;
    }

    if (this.weaselState === 'lunge') {
      this.weaselVy += 920 * dt;
      this.spr.x = Phaser.Math.Clamp(this.spr.x + this.weaselVx * dt, 60, W - 60);
      this.spr.y += this.weaselVy * dt;

      if (tg && !tg.dead && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y) < 48) {
        this.scene.killBird(tg, 'eaten');
        this.scene.burst(tg.spr.x, tg.spr.y, 0xef4444, 12);
        this.scene.toast('The sly weasel ambushed your bird!');
        this.pause = 0.55;
      }
      if (this.spr.y >= groundY) {
        this.spr.y = groundY;
        this.weaselVx = 0;
        this.weaselVy = 0;
        this.weaselState = 'patrol';
        this.weaselTimer = 0.6;
      }
      return;
    }

    if (this.weaselState === 'climb_trunk') {
      // Spiraling, bounding weasel scramble around the 3D trunk cylinder!
      const tree = trees[this.weaselTreeIndex] ?? trees[0];
      if (!tree) {
        this.weaselState = 'lunge';
        this.weaselVx = this.dir * 120;
        this.weaselVy = -140;
        return;
      }
      this.weaselTimer -= dt;
      const gallopPulse = 1 + 0.32 * Math.sin(t * 0.022);
      this.spr.y += this.weaselClimbDir * 195 * gallopPulse * dt;
      // Subtle front-facing weave along the trunk cylinder (stays clearly visible, never spins sideways)
      this.weaselSurfaceAngle = (this.dir >= 0 ? 0.28 : -0.28) + Math.sin(t * 0.0045) * 0.18;
      this.spr.x = tree.trunkX + Math.sin(this.weaselSurfaceAngle) * 10;

      const minY = (tree.topY ?? 180) + 28;
      if (this.spr.y <= minY) {
        this.weaselClimbDir = 1;
      } else if (this.spr.y >= groundY) {
        this.spr.y = groundY;
        this.weaselState = 'patrol';
        this.weaselTimer = 0.5;
        return;
      }

      if (tg && !tg.dead) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
        if (dist < 48) {
          this.scene.killBird(tg, 'eaten');
          this.scene.burst(tg.spr.x, tg.spr.y, 0xef4444, 12);
          this.scene.toast('The sly weasel ambushed your bird!');
          this.pause = 0.55;
          this.weaselClimbDir = 1;
          return;
        }
        // Only leap off the trunk if bird is right beside the trunk in close pounce range
        if (dist < 90 && Math.abs(tg.spr.x - this.spr.x) > 25) {
          this.weaselState = 'lunge';
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          const dx = tg.spr.x - this.spr.x;
          const dy = tg.spr.y - this.spr.y;
          const d = Math.hypot(dx, dy) || 1;
          this.weaselVx = (dx / d) * 320;
          this.weaselVy = (dy / d) * 320 - 80;
          return;
        }
      }

      // Pathfinder: pick the branch (including sub-branches!) closest to the target bird,
      // trace to its root branch on the trunk, and climb directly to that root socket!
      if (tree.branches.length > 0) {
        let bestGoalIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < tree.branches.length; i++) {
          const midPt = evaluateBranchPoint(tree.branches[i], 0.7, tree.branches);
          const score = tg
            ? Math.hypot(midPt.x - tg.spr.x, midPt.y - tg.spr.y)
            : Math.abs(midPt.y - this.spr.y);
          if (score < bestScore) {
            bestScore = score;
            bestGoalIdx = i;
          }
        }
        if (bestGoalIdx >= 0) {
          let rootIdx = bestGoalIdx;
          let guard = 0;
          while (tree.branches[rootIdx]?.parentBranchIndex !== undefined && guard++ < 6) {
            rootIdx = tree.branches[rootIdx].parentBranchIndex!;
          }
          const rootBr = tree.branches[rootIdx];
          if (rootBr) {
            const dyRoot = rootBr.from[1] - this.spr.y;
            if (Math.abs(dyRoot) <= 22) {
              this.weaselBranchIndex = rootIdx;
              this.weaselBranchU = 0;
              this.weaselBranchDir = 1;
              this.weaselState = 'dash_branch';
              this.weaselTimer = 2.8;
              return;
            }
            // Steer directly toward the target branch socket instead of grabbing lower branches
            this.weaselClimbDir = dyRoot < 0 ? -1 : 1;
            return;
          }
        }
      }

      if (this.weaselTimer <= 0) {
        this.weaselClimbDir = 1;
      }
      return;
    }

    if (this.weaselState === 'dash_branch') {
      // Bounding sprint along curved 3D tree branch (and hop onto child sub-branches!)
      const tree = trees[this.weaselTreeIndex] ?? trees[0];
      const br = tree?.branches?.[this.weaselBranchIndex];
      if (!tree || !br) {
        this.weaselState = 'climb_trunk';
        this.weaselClimbDir = 1;
        return;
      }
      this.weaselTimer -= dt;
      const len = Math.hypot(br.x - br.from[0], br.y - br.from[1]) || 120;
      const gallopPulse = 1 + 0.25 * Math.sin(t * 0.024);
      this.weaselBranchU = Phaser.Math.Clamp(this.weaselBranchU + (215 / len) * gallopPulse * dt * this.weaselBranchDir, 0, 1);

      const pt = evaluateBranchPoint(br, this.weaselBranchU, tree.branches);
      this.spr.x = pt.x;
      this.spr.y = pt.y - 6;
      this.dir = Math.cos(pt.angle) * this.weaselBranchDir >= 0 ? 1 : -1;

      // Check if a child sub-branch on this branch gets closer to the target bird
      if (tg && this.weaselBranchDir > 0) {
        const curDist = Math.hypot(br.x - tg.spr.x, br.y - tg.spr.y);
        for (let i = 0; i < tree.branches.length; i++) {
          const child = tree.branches[i];
          if (child.parentBranchIndex !== this.weaselBranchIndex) continue;
          const childU = child.tSocket ?? 0.6;
          if (this.weaselBranchU >= childU - 0.06) {
            const childDist = Math.hypot(child.x - tg.spr.x, child.y - tg.spr.y);
            if (childDist + 20 < curDist) {
              this.weaselBranchIndex = i;
              this.weaselBranchU = 0.05;
              this.weaselBranchDir = 1;
              this.weaselTimer = 2.4;
              return;
            }
          }
        }
      }

      if (tg && !tg.dead) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
        if (dist < 48) {
          this.scene.killBird(tg, 'eaten');
          this.scene.burst(tg.spr.x, tg.spr.y, 0xef4444, 12);
          this.scene.toast('The sly weasel ambushed your bird!');
          this.pause = 0.55;
          this.weaselBranchDir = -1;
          return;
        }
        // Leap off the branch only when in tight, accurate pounce range
        if (dist < 90 && (this.weaselBranchU > 0.25 || Math.abs(tg.spr.x - this.spr.x) > 28)) {
          this.weaselState = 'lunge';
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          const dx = tg.spr.x - this.spr.x;
          const dy = tg.spr.y - this.spr.y;
          const d = Math.hypot(dx, dy) || 1;
          this.weaselVx = (dx / d) * 340;
          this.weaselVy = (dy / d) * 340 - 90;
          return;
        }
      }

      if (this.weaselBranchU >= 0.96 && this.weaselBranchDir > 0) {
        if (tg && tg.spr.y > this.spr.y + 40) {
          // Drop/leap off the branch tip toward lower prey
          this.weaselState = 'lunge';
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.weaselVx = this.dir * 210;
          this.weaselVy = -140;
        } else {
          this.weaselBranchDir = -1;
        }
      } else if (this.weaselBranchU <= 0.04 && this.weaselBranchDir < 0) {
        this.weaselState = 'climb_trunk';
        this.weaselClimbDir = 1;
        this.weaselTimer = 1.6;
      } else if (this.weaselTimer <= 0) {
        this.weaselBranchDir = -1;
      }
      return;
    }

    this.spr.y = groundY;

    if (this.weaselState === 'periscope') {
      // Rear up tall on hind legs scanning before a high-speed dash
      this.weaselTimer -= dt;
      if (tg) {
        this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
        this.weaselTargetX = Phaser.Math.Clamp(tg.spr.x, 70, W - 70);
      }
      if (this.weaselTimer <= 0) {
        this.weaselState = 'dash';
        this.weaselTimer = 2.5;
      }
      return;
    }

    if (this.weaselState === 'dash') {
      this.weaselTimer -= dt;

      // If target bird is perched or flying in/near a tree (or on a branch < 510), sprint to the trunk & climb!
      const climbTreeIdx =
        tg && tg.spr.y < 510 && trees.length > 0
          ? trees.reduce((bestIdx, cur, idx, arr) =>
              Math.abs(cur.trunkX - tg.spr.x) < Math.abs(arr[bestIdx].trunkX - tg.spr.x) ? idx : bestIdx, 0)
          : -1;
      const climbTree = climbTreeIdx >= 0 && Math.abs(trees[climbTreeIdx].trunkX - tg!.spr.x) < 340 ? trees[climbTreeIdx] : undefined;

      const targetX = climbTree ? climbTree.trunkX : (tg ? tg.spr.x : this.wx);
      const dx = targetX - this.spr.x;
      if (Math.abs(dx) > 14) {
        this.dir = dx >= 0 ? 1 : -1;
        const weave = Math.sin(t * 0.018) * 24;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + (this.dir * 335 + weave) * dt, 70, W - 70);
      }

      if (climbTree && Math.abs(this.spr.x - climbTree.trunkX) < 26) {
        this.weaselTreeIndex = climbTreeIdx;
        this.weaselState = 'climb_trunk';
        this.weaselClimbDir = -1;
        this.weaselTimer = 2.6;
        return;
      }

      if (tg && !tg.dead) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
        if (dist < 48) {
          this.scene.killBird(tg, 'eaten');
          this.scene.burst(tg.spr.x, tg.spr.y, 0xef4444, 12);
          this.scene.toast('The sly weasel ambushed your bird!');
          this.pause = 0.55;
          this.weaselState = 'patrol';
          return;
        }
        if (!climbTree && Math.abs(tg.spr.x - this.spr.x) < 120 && tg.spr.y >= 380 && tg.spr.y < 555) {
          this.weaselState = 'lunge';
          this.dir = tg.spr.x >= this.spr.x ? 1 : -1;
          this.weaselVx = this.dir * 340;
          this.weaselVy = -360;
          this.scene.burst(this.spr.x, 606, 0x78553a, 6);
          return;
        }
      }
      if (this.weaselTimer <= 0) {
        if (this.weaselBurrowCd <= 0 && tg) {
          this.weaselState = 'burrow';
          this.weaselTimer = 0.85;
          this.weaselBurrowCd = 5.0;
          this.weaselTargetX = Phaser.Math.Clamp(tg.spr.x, 80, W - 80);
          this.scene.burst(this.spr.x, 606, 0x78553a, 10);
        } else {
          this.weaselState = 'patrol';
          this.weaselTimer = 0.7;
        }
      }
      return;
    }

    // Patrol: brisk bounding trot along the forest floor (or climb nearby tree to scout)
    this.weaselTimer -= dt;
    const dxPatrol = this.wx - this.spr.x;
    this.dir = dxPatrol >= 0 ? 1 : -1;
    this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 165 * dt, 70, W - 70);
    if (Math.abs(dxPatrol) < 20) this.wx = Phaser.Math.Between(90, W - 90);

    // Proactively scramble up a nearby tree trunk when patrolling past it
    if (this.weaselTimer <= 0 && trees.length > 0) {
      const nearTreeIdx = trees.findIndex((tr) => Math.abs(tr.trunkX - this.spr.x) < 28);
      if (nearTreeIdx >= 0 && (!tg || tg.spr.y < 520)) {
        this.weaselTreeIndex = nearTreeIdx;
        this.weaselState = 'climb_trunk';
        this.weaselClimbDir = -1;
        this.weaselTimer = 2.6;
        return;
      }
    }

    if (tg && !tg.dead && this.weaselTimer <= 0) {
      const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, tg.spr.x, tg.spr.y);
      if (dist < 420 || tg.spr.y < 510) {
        this.weaselState = 'periscope';
        this.weaselTimer = 0.36;
      }
    }
  }

  private updateGlutton(dt: number, _t: number) {
    this.bearSwipeT = Math.max(0, this.bearSwipeT - dt);
    this.bearChompT = Math.max(0, this.bearChompT - dt);
    this.bearRoarCd = Math.max(0, this.bearRoarCd - dt);
    this.bearAttackCd = Math.max(0, this.bearAttackCd - dt);

    // Vertical leap / tree-climb physics (grounded at y = 588)
    if (!this.bearClimbingTree) {
      if (this.spr.y < 588 || this.bearJumpVy < 0) {
        this.bearJumpVy += 820 * dt;
        this.spr.y += this.bearJumpVy * dt;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 165 * dt, 80, W - 80);
        if (this.spr.y >= 588) {
          this.spr.y = 588;
          this.bearJumpVy = 0;
        }
      } else {
        this.spr.y = 588;
      }
    }
    const isAirborne = !this.bearClimbingTree && this.spr.y < 586;

    this.bar.clear();
    if (this.scene.hasCompanion('owl')) {
      const w = 84;
      this.bar.fillStyle(0x000000, 0.6);
      this.bar.fillRoundedRect(this.spr.x - w / 2, this.spr.y - this.radius - 28, w, 9, 4);
      this.bar.fillStyle(0x84cc16, 1);
      this.bar.fillRoundedRect(this.spr.x - w / 2 + 1, this.spr.y - this.radius - 27, (w - 2) * Math.min(1, this.foodsEaten / this.maxFoods), 7, 3);
    }

    // 1. Seek dropped bird food (leaves tree if food drops!)
    const food = !isAirborne ? this.scene.nearestFood(this.spr.x, this.spr.y) : undefined;
    if (food && !food.eaten) {
      if (this.bearClimbingTree && this.spr.y < 580) {
        // Climb quickly back down to grab the food
        this.bearStanding = false;
        this.spr.y = Math.min(588, this.spr.y + 180 * dt);
        if (this.spr.y >= 588) this.bearClimbingTree = false;
        return;
      }
      this.bearClimbingTree = false;
      const dx = food.img.x - this.spr.x;
      this.dir = dx >= 0 ? 1 : -1;
      const reachedX = Math.abs(dx) < 82;
      if (!reachedX) {
        this.bearStanding = false;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 135 * dt, 80, W - 80);
      } else {
        this.bearStanding = food.img.y < 515;
      }
      if (Math.abs(dx) < 92 && food.img.y >= 360) {
        if (this.bearStanding) this.bearSwipeT = 0.35;
        this.bearChompT = 0.4;
        this.scene.eatGluttonFood(food, this);
        this.pause = 0.3;
      }
      return;
    }

    // 2. Smart Predator AI: predict bird movement, leap-swipe mid-air, slam OR climb trees!
    const prey = this.scene.pickPredatorTarget(this);
    if (prey && !prey.dead) {
      const leadX = Phaser.Math.Clamp(prey.spr.x + ((prey as any).vx ?? 0) * 0.35, 80, W - 80);
      const dx = leadX - this.spr.x;
      const absDx = Math.abs(dx);
      if (absDx > 14) this.dir = dx >= 0 ? 1 : -1;

      if (isAirborne) {
        // Mid-leap paw swipe toward predicted bird position (never pause/freeze mid-air!)
        this.bearStanding = true;
        if (absDx > 14) {
          this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 155 * dt, 80, W - 80);
        }
        if (this.bearAttackCd <= 0 && Phaser.Math.Distance.Between(this.spr.x, this.spr.y - 50, prey.spr.x, prey.spr.y) < 115) {
          this.bearChompT = 0.45;
          this.bearAttackCd = 0.35;
          this.scene.killBird(prey, 'eaten');
          this.scene.burst(prey.spr.x, prey.spr.y, 0xef4444, 14);
        }
        return;
      }

      if (this.bearClimbingTree) {
        // Climbing tree trunk & walking out onto branches to reach perched birds!
        this.bearTreeT += dt;
        const dyPrey = prey.spr.y - this.spr.y;
        const distToPrey = Phaser.Math.Distance.Between(this.spr.x, this.spr.y - 30, prey.spr.x, prey.spr.y);
        if (this.bearAttackCd <= 0 && distToPrey < 120) {
          this.bearStanding = true;
          this.bearSwipeT = 0.55;
          this.bearChompT = 0.45;
          this.bearAttackCd = 0.35;
          this.scene.killBird(prey, 'eaten');
          this.scene.burst(prey.spr.x, prey.spr.y, 0xef4444, 12);
          this.scene.toast('The Black Bear climbed the tree and swiped a bird!');
          this.bearClimbingTree = false;
          this.bearTreeT = 0;
          this.pause = 0.8;
          return;
        }
        if (Math.abs(prey.spr.x - this.bearTreeTrunkX) > 260 || prey.spr.y > 495 || this.bearTreeT > 4.2) {
          // Prey moved off-tree or climb timed out: hop/climb down cleanly so we never get stuck
          this.bearClimbingTree = false;
          this.bearTreeT = 0;
          this.bearStanding = false;
          this.bearJumpVy = -140;
          return;
        }

        const targetY = Phaser.Math.Clamp(prey.spr.y + 22, 200, 588);
        this.spr.y += Math.sign(targetY - this.spr.y) * Math.min(Math.abs(targetY - this.spr.y), 115 * dt);
        if (Math.abs(dyPrey) < 75) {
          // Walk horizontally along the branch toward the perched bird
          const branchTargetX = Phaser.Math.Clamp(prey.spr.x, Math.max(80, this.bearTreeTrunkX - 210), Math.min(W - 80, this.bearTreeTrunkX + 210));
          const dxBranch = branchTargetX - this.spr.x;
          if (Math.abs(dxBranch) > 18) {
            this.dir = dxBranch >= 0 ? 1 : -1;
            this.spr.x += this.dir * Math.min(Math.abs(dxBranch), 115 * dt);
            this.bearStanding = false;
          } else {
            this.bearStanding = true;
            if (this.bearSwipeT <= 0) this.bearSwipeT = 0.5;
          }
        } else {
          this.bearStanding = false;
        }
        return;
      }

      if (this.bearAttackCd <= 0 && absDx < 115 && prey.spr.y >= 490) {
        // Stand up on 2 legs and lunge closer, then swipe when in paw reach!
        this.bearStanding = true;
        if (absDx > 20) {
          this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 135 * dt, 80, W - 80);
        }
        if (this.bearSwipeT <= 0) this.bearSwipeT = 0.55;
        if (Phaser.Math.Distance.Between(this.spr.x, this.spr.y - 45, prey.spr.x, prey.spr.y) < 125) {
          this.bearChompT = 0.45;
          this.bearAttackCd = 0.3;
          this.scene.killBird(prey, 'eaten');
          this.scene.burst(prey.spr.x, prey.spr.y, 0xef4444, 12);
          this.scene.toast('The Black Bear swiped a bird out of the air!');
          this.pause = 0.45;
        }
      } else if (this.bearAttackCd <= 0 && absDx < 145 && prey.spr.y >= 395 && prey.spr.y < 490) {
        // Punchy medium-height bear lunge/hop to swat low-mid birds!
        this.bearStanding = true;
        this.bearSwipeT = 0.65;
        const neededHeight = Math.min(135, Math.max(75, 588 - prey.spr.y + 15));
        this.bearJumpVy = -Math.min(455, Math.sqrt(2 * 820 * neededHeight));
        this.scene.burst(this.spr.x, 608, 0x78716c, 10);
      } else if (prey.spr.y < 395) {
        // High/perched bird: charge nearest tree to ROAR & SLAM it down!
        const trees = this.scene.currentLayout?.trees;
        const targetTree = trees && trees.length > 0
          ? trees.reduce((best, cur) =>
              Math.abs(cur.trunkX - prey.spr.x) < Math.abs(best.trunkX - prey.spr.x) ? cur : best, trees[0])
          : undefined;
        if (targetTree && Math.abs(targetTree.trunkX - prey.spr.x) < 280) {
          const dxTree = targetTree.trunkX - this.spr.x;
          if (Math.abs(dxTree) > 75) {
            this.bearStanding = false;
            this.dir = dxTree >= 0 ? 1 : -1;
            this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 150 * dt, 80, W - 80);
          } else if (this.bearRoarCd <= 0) {
            // Stand on 2 legs and SLAM the tree trunk!
            this.bearStanding = true;
            this.bearSwipeT = 0.65;
            this.bearRoarCd = 2.6;
            this.scene.cameras.main.shake(220, 0.006);
            this.scene.burst(targetTree.trunkX, 560, 0x22c55e, 10);
            this.scene.floatText(this.spr.x, this.spr.y - 125, '🐻 *ROAR & TREE SLAM!*', '#fde047', '#451a03');
            for (const b of this.scene.birds) {
              if (!b.dead && !b.hidden && Math.abs(b.spr.x - targetTree.trunkX) < 290) {
                b.knockdown(targetTree.trunkX, b.spr.y - 10);
              }
            }
          } else {
            // Face prey near the trunk without ping-ponging across trunkX
            this.bearStanding = false;
            this.dir = prey.spr.x >= this.spr.x ? 1 : -1;
          }
        } else {
          // Open sky: charge underneath predicted X
          this.bearStanding = false;
          if (absDx > 24) {
            this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 155 * dt, 80, W - 80);
          }
        }
      } else {
        // Charge on all 4 legs toward predicted prey position
        this.bearStanding = false;
        if (absDx > 24) {
          this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 155 * dt, 80, W - 80);
        }
      }
    } else {
      if (this.bearClimbingTree) {
        this.bearStanding = false;
        this.spr.y = Math.min(588, this.spr.y + 150 * dt);
        if (this.spr.y >= 588) this.bearClimbingTree = false;
        return;
      }
      this.bearStanding = false;
      const dx = this.wx - this.spr.x;
      if (Math.abs(dx) > 18) {
        this.dir = dx >= 0 ? 1 : -1;
        this.spr.x = Phaser.Math.Clamp(this.spr.x + this.dir * 75 * dt, 80, W - 80);
      } else {
        this.wx = Phaser.Math.Between(120, W - 120);
      }
    }
  }

  private updateDrone(dt: number, t: number) {
    // Tactical quad-rotor hover: locks onto 1-3 birds (Insaniquarium Destructor style!) with visible target reticles before firing a salvo!
    const livingBirds = this.scene.birds.filter((b) => !b.dead && !(b as any).hidden);
    this.droneLockTargets = this.droneLockTargets.filter((b) => !b.dead && !(b as any).hidden);
    const primaryTarget =
      this.droneLockTargets[0] ??
      (livingBirds.length > 0 ? (this.scene.pickPredatorTarget(this) ?? livingBirds[0]) : undefined);

    if (primaryTarget) {
      // Hover above and slightly offset from primary target so missile pods have a clean firing arc
      const desiredX = Phaser.Math.Clamp(primaryTarget.spr.x + Math.sin(t * 0.0018 + this.phase) * 140, 120, W - 120);
      const desiredY = Phaser.Math.Clamp(primaryTarget.spr.y - 135, 95, 240);
      this.moveTo(desiredX, desiredY, 175, dt);
      this.dir = primaryTarget.spr.x >= this.spr.x ? 1 : -1;
    } else {
      const fx = W / 2 + Math.sin(t * 0.0013 + this.phase) * 380;
      const fy = 135 + Math.cos(t * 0.0020 + this.phase) * 30;
      this.moveTo(fx, fy, 155, dt);
    }

    this.missileCooldown -= dt;

    // 1.35s Lock-On Warning Telegraph: lock 1-3 distinct birds and draw laser + target reticle on each!
    if (livingBirds.length > 0 && this.missileCooldown <= 1.35 && this.missileCooldown > 0) {
      if (this.droneLockTargets.length === 0) {
        const salvoCount = Math.min(livingBirds.length, Phaser.Math.Between(1, 3));
        const pool = [...livingBirds];
        if (primaryTarget) {
          this.droneLockTargets.push(primaryTarget);
          const idx = pool.indexOf(primaryTarget);
          if (idx >= 0) pool.splice(idx, 1);
        }
        Phaser.Utils.Array.Shuffle(pool);
        while (this.droneLockTargets.length < salvoCount && pool.length > 0) {
          const next = pool.pop();
          if (next) this.droneLockTargets.push(next);
        }
      }

      const lockPct = 1 - Math.max(0, this.missileCooldown / 1.35);
      const flash = Math.sin(t * (0.02 + lockPct * 0.035)) > 0;
      const reticleCol = this.missileCooldown < 0.4 && flash ? 0xfacc15 : 0xef4444;
      const sx = this.spr.x + this.dir * 18;
      const sy = this.spr.y + 4;
      const rad = 20 + (1 - lockPct) * 24;

      for (const lockBird of this.droneLockTargets) {
        const tx = lockBird.spr.x;
        const ty = lockBird.spr.y;
        this.bar.lineStyle(1.6 + lockPct * 1.4, reticleCol, 0.32 + lockPct * 0.45);
        this.bar.lineBetween(sx, sy, tx, ty);

        this.bar.lineStyle(2.5, reticleCol, 0.88);
        this.bar.strokeCircle(tx, ty, rad);
        this.bar.lineStyle(2.0, reticleCol, 0.95);
        this.bar.lineBetween(tx - rad - 7, ty, tx - rad + 5, ty);
        this.bar.lineBetween(tx + rad - 5, ty, tx + rad + 7, ty);
        this.bar.lineBetween(tx, ty - rad - 7, tx, ty - rad + 5);
        this.bar.lineBetween(tx, ty + rad - 5, tx, ty + rad + 7);
      }
    }

    if (this.missileCooldown <= 0 && (this.droneLockTargets.length > 0 || primaryTarget)) {
      const salvo = this.droneLockTargets.length > 0 ? this.droneLockTargets : [primaryTarget!];
      this.missileCooldown = Math.max(2.6, 3.6 - (this.scene.level - 1) * 0.1) + Math.random() * 0.6;
      salvo.forEach((b, i) => {
        const spreadY = (i - (salvo.length - 1) * 0.5) * 14;
        this.scene.launchMissile(this.spr.x + this.dir * 16, this.spr.y + 14 + spreadY, b);
      });
      this.scene.burst(this.spr.x + this.dir * 18, this.spr.y + 14, 0xef4444, 8);
      this.scene.floatText(
        this.spr.x,
        this.spr.y - 26,
        salvo.length > 1 ? `🚀 SALVO x${salvo.length}!` : '🚀 MISSILE LOCK!',
        '#fca5a5',
        '#450a0a'
      );
      this.droneLockTargets = [];
    }
  }

  private updateBombardier(dt: number, t: number) {
    // Wide sweeping aerial strafing passes; dips toward a target bird right before spraying
    const livingBirds = this.scene.birds.filter((b) => !b.dead && !(b as any).hidden);
    if (this.missileCooldown <= 1.8 && livingBirds.length > 0) {
      const nearest = this.scene.pickPredatorTarget(this) ?? livingBirds[0];
      const tx = nearest.spr.x;
      const ty = Math.max(95, nearest.spr.y - 55);
      this.moveTo(tx, ty, 225, dt);
    } else {
      const fx = W / 2 + Math.sin(t * 0.0014 + this.phase) * 440;
      const fy = 115 + Math.cos(t * 0.0021 + this.phase) * 35;
      this.moveTo(fx, fy, 190, dt);
    }

    // Jet engine exhaust smoke contrails
    if (Math.random() < 0.35) {
      this.scene.burst(this.spr.x - this.dir * 35, this.spr.y + 12, 0x64748b, 2);
    }

    this.missileCooldown -= dt;
    if (this.missileCooldown <= 0) {
      this.missileCooldown = 4.5 + Math.random() * 1.5;
      // Spray boiling toxic fog directly from the beetle's rear abdomen nozzle!
      const nozzleX = this.spr.x - this.dir * 32;
      const nozzleY = this.spr.y + 10;
      this.scene.spawnPoisonCloud(nozzleX, nozzleY, -this.dir * 24);
      this.scene.floatText(this.spr.x, this.spr.y - 25, '☠️ ACID FOG!', '#a3e635', '#1a2e05');
    }
  }

  private steerVulture(tx: number, ty: number, speed: number, turnRate: number, dt: number) {
    const lvlScale = 1.0 + Math.min(0.35, Math.max(0, (this.scene.level - 1) * 0.025));
    const frogSlow = (this.kind === 'hawk' || this.kind === 'bat' || this.kind === 'crow') && this.scene.hasCompanion('frog') ? 0.90 : 1;
    const rlSpeed = this.scene.roguelikeState?.predatorSpeedMult ?? 1;
    const effectiveSpeed = speed * lvlScale * frogSlow * rlSpeed;
    const dx = tx - this.spr.x;
    const dy = ty - this.spr.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return true;

    const desiredVx = (dx / d) * effectiveSpeed;
    const desiredVy = (dy / d) * effectiveSpeed;
    const blend = 1 - Math.exp(-turnRate * dt);
    this.vultureVx += (desiredVx - this.vultureVx) * blend;
    this.vultureVy += (desiredVy - this.vultureVy) * blend;

    this.spr.x += this.vultureVx * dt;
    this.spr.y += this.vultureVy * dt;

    // Hysteresis on horizontal facing so steep dives/climbs never jitter left/right
    if (this.vultureVx > 22) this.dir = 1;
    else if (this.vultureVx < -22) this.dir = -1;

    this.spr.rotation = Phaser.Math.Clamp((this.vultureVy / Math.max(60, effectiveSpeed)) * 0.35 * this.dir, -0.5, 0.5);
    return d < effectiveSpeed * dt + 8;
  }

  private updateVulture(dt: number) {
    if (this.vultureState === 'active') {
      if (this.vultureTimer <= 0) {
        this.vultureLunging = false;
        this.enterVultureDormant();
        return;
      }

      this.vultureRetargetT -= dt;
      if (
        !this.vultureTarget ||
        this.vultureTarget.dead ||
        (this.vultureTarget as any).hidden ||
        this.vultureRetargetT <= 0
      ) {
        const candidate = this.scene.pickPredatorTarget(this);
        if (
          !this.vultureTarget ||
          this.vultureTarget.dead ||
          (this.vultureTarget as any).hidden ||
          (candidate &&
            Phaser.Math.Distance.Between(this.spr.x, this.spr.y, candidate.spr.x, candidate.spr.y) + 90 <
              Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.vultureTarget.spr.x, this.vultureTarget.spr.y))
        ) {
          this.vultureTarget = candidate;
        }
        this.vultureRetargetT = 0.55;
      }

      const prey = this.vultureTarget;
      if (prey && !prey.dead) {
        const dist = Phaser.Math.Distance.Between(this.spr.x, this.spr.y, prey.spr.x, prey.spr.y);
        // Smooth continuous acceleration as it closes in (no sudden speed jump)
        const lungeBlend = dist < 180 ? 1 - dist / 180 : 0;
        const speed = Phaser.Math.Linear(135, 230, lungeBlend);
        this.vultureLunging = dist < 150;
        const reached = this.steerVulture(prey.spr.x, prey.spr.y, speed, 5.2, dt);
        if (reached || dist < 36) {
          this.scene.killBird(prey, 'eaten');
          this.vultureTarget = undefined;
          this.vultureLunging = false;
          this.scene.floatText(this.spr.x, this.spr.y - 40, '🪲 CRUNCH!', '#ef4444', '#450a0a');
        }
      } else {
        this.vultureLunging = false;
        const reachedWp = this.steerVulture(this.wx, this.wy, 95, 3.6, dt);
        if (reachedWp || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.wx, this.wy) < 24) {
          this.wx = Phaser.Math.Between(150, W - 150);
          this.wy = Phaser.Math.Between(120, 380);
        }
      }
    } else {
      // Fly to surface first; only clamp shut, glow, and regenerate after landing!
      if (!this.vultureLanded) {
        this.vultureLunging = false;
        const arrived = this.steerVulture(this.vultureLandX, this.vultureLandY, 210, 5.8, dt);
        if (arrived || Phaser.Math.Distance.Between(this.spr.x, this.spr.y, this.vultureLandX, this.vultureLandY) < 12) {
          this.spr.x = this.vultureLandX;
          this.spr.y = this.vultureLandY;
          this.vultureVx = 0;
          this.vultureVy = 0;
          this.vultureLanded = true;
          this.vultureTimer = 5.5;
          this.spr.rotation = 0;
          this.scene.burst(this.spr.x, this.spr.y, 0x34d399, 20);
          this.scene.floatText(this.spr.x, this.spr.y - 45, '🛡️ REGENERATING! (DO NOT HIT!)', '#34d399', '#064e3b');
          this.scene.toast('The Titan Scarab landed and clamped shut to regenerate! STOP attacking!');
        }
        return;
      }

      this.vultureVx = 0;
      this.vultureVy = 0;
      this.hp = Math.min(this.maxHp, this.hp + 3.0 * dt);
      if (this.vultureTimer <= 0) {
        this.enterVultureActive();
        return;
      }
      this.spr.rotation = 0;

      if (Math.random() < 0.04) {
        this.scene.floatText(
          this.spr.x + Phaser.Math.Between(-20, 20),
          this.spr.y - 35,
          '+HP 💚',
          '#34d399',
          '#064e3b'
        );
      }
    }
  }
}

// ----------------------------------------------------------- prehistoric magma boulder
export class VoidOrb {
  spr: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  targetPet: Pet;
  speed = 180;
  hp = 2;
  destroyed = false;
  radius = 24;

  constructor(public scene: AviaryScene, x: number, y: number, targetPet: Pet, speed = 195, hp = 2) {
    this.targetPet = targetPet;
    this.speed = speed;
    this.hp = hp;
    const spr = scene.add.container(x, y).setDepth(23);
    const aura = scene.add.circle(0, 0, 26, 0xf97316, 0.45);
    const core = scene.add.image(0, 0, 'boss_dino_boulder');
    spr.add([aura, core]);
    this.spr = spr;
    this.img = core;

    scene.tweens.add({
      targets: aura,
      scale: 1.35,
      alpha: 0.15,
      yoyo: true,
      repeat: -1,
      duration: 350,
    });
  }

  update(dt: number) {
    if (this.destroyed) return;
    const tx = this.targetPet.img?.x ?? (this.targetPet.flyer?.spr.x ?? W / 2);
    const ty = this.targetPet.img?.y ?? (this.targetPet.flyer?.spr.y ?? 600);
    const dx = tx - this.spr.x;
    const dy = ty - this.spr.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 32) {
      this.explodeOnPet();
      return;
    }

    this.spr.x += (dx / dist) * this.speed * dt;
    this.spr.y += (dy / dist) * this.speed * dt;
    this.img.rotation += 4.5 * dt;

    if (Math.random() < 0.22) {
      this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 1);
    }
  }

  hit(dmg: number) {
    if (this.destroyed) return;
    this.hp -= dmg;
    this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 6);
    this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 4);
    this.scene.floatText(this.spr.x, this.spr.y - 15, `-${dmg}`, '#fde047', '#7c2d12');
    if (this.hp <= 0) {
      this.destroyOrb(true);
    }
  }

  destroyOrb(byPlayer: boolean) {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 16);
    this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 12);
    if (byPlayer) {
      this.scene.dropCoin(this.spr.x, this.spr.y, 45, 'drop_seed_ruby');
    }
    this.spr.destroy();
  }

  explodeOnPet() {
    this.destroyed = true;
    this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 22);
    this.scene.burst(this.spr.x, this.spr.y, 0xef4444, 16);
    this.scene.cameras.main.shake(160, 0.005);

    this.scene.hitCompanionPet(this.targetPet, 45);
    this.spr.destroy();
  }
}

// ----------------------------------------------------------- prehistoric avian dinosaur boss (titanoraptor)
export class ShadowRocBoss {
  spr: Phaser.GameObjects.Container;
  flip: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  wingL: Phaser.GameObjects.Image;
  wingR: Phaser.GameObjects.Image;
  coreGlow: Phaser.GameObjects.Arc;
  hpBarContainer: Phaser.GameObjects.Container;
  hpFill: Phaser.GameObjects.Graphics;
  hpText: Phaser.GameObjects.Text;
  phaseText: Phaser.GameObjects.Text;

  hp = 1200;
  maxHp = 1200;
  phase = 1; // 1: >840, 2: 420-840, 3: <420
  dying = false;
  radius = 90;

  tx = 500;
  ty = 160;
  dir = 1;
  phaseAnimTime = 0;
  minionTimer = 5.5;
  voidOrbTimer = 3.2;
  petAttackTimer = 4.2;
  swoopState: 'cruise' | 'swoop' | 'ascend' = 'cruise';
  swoopTimer = 0;
  swoopHits = 0;
  swoopTargetX = 500;

  constructor(public scene: AviaryScene) {
    const spr = scene.add.container(500, -140).setDepth(24);
    const flip = scene.add.container(0, 0);
    spr.add(flip);

    const wingL = scene.add.image(-45, -15, 'boss_dino_wing_l').setOrigin(0.85, 0.4);
    const wingR = scene.add.image(45, -15, 'boss_dino_wing_r').setOrigin(0.15, 0.4);
    const body = scene.add.image(0, 0, 'boss_dino_body');
    const coreGlow = scene.add.circle(0, 8, 18, 0xf97316, 0.7);

    flip.add([wingL, wingR, coreGlow, body]);

    this.spr = spr;
    this.flip = flip;
    this.body = body;
    this.wingL = wingL;
    this.wingR = wingR;
    this.coreGlow = coreGlow;

    // Glowing core pulse
    scene.tweens.add({
      targets: coreGlow,
      scale: 1.45,
      alpha: 0.25,
      yoyo: true,
      repeat: -1,
      duration: 480,
    });

    // Dramatic entrance
    scene.tweens.add({
      targets: spr,
      y: 160,
      duration: 2400,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        scene.cameras.main.shake(600, 0.015);
        scene.toast('⚠️ PRIMORDIAL AWAKENING: TITANORAPTOR, THE AVIAN DINOSAUR ANCESTOR!');
      },
    });

    // Create Boss Health Bar at top
    const hbc = scene.add.container(W / 2, 78).setDepth(85);
    const bg = scene.add.graphics();
    bg.fillStyle(0x0f091c, 0.92);
    bg.fillRoundedRect(-280, -18, 560, 36, 8);
    bg.lineStyle(2, 0xf97316, 0.9);
    bg.strokeRoundedRect(-280, -18, 560, 36, 8);
    bg.lineStyle(1, 0xfde047, 0.6);
    bg.strokeRoundedRect(-277, -15, 554, 30, 6);

    const hpFill = scene.add.graphics();

    const titleText = scene.add.text(0, -28, '🦖 TITANORAPTOR, THE PRIMAL ANCESTOR 🦖', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffd700',
      stroke: '#451a03',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const hpText = scene.add.text(0, 0, '1200 / 1200 HP', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const phaseText = scene.add.text(0, 24, 'PHASE 1: PRIMAL ANCESTOR AWAKENS', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#fde047',
    }).setOrigin(0.5);

    hbc.add([bg, hpFill, titleText, hpText, phaseText]);
    this.hpBarContainer = hbc;
    this.hpFill = hpFill;
    this.hpText = hpText;
    this.phaseText = phaseText;

    this.renderHpBar();
  }

  renderHpBar() {
    this.hpBarContainer.setVisible(true);
    this.hpFill.clear();
    const pct = Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1);
    const barW = 540 * pct;
    if (barW > 0) {
      const col = this.phase === 3 ? 0xef4444 : this.phase === 2 ? 0xf97316 : 0x22c55e;
      this.hpFill.fillStyle(col, 0.95);
      this.hpFill.fillRoundedRect(-270, -11, barW, 22, 4);
    }
    this.hpText.setText(`${Math.max(0, Math.round(this.hp))} / ${this.maxHp} HP (${Math.round(pct * 100)}%)`);
    this.phaseText.setText(
      this.phase === 1
        ? '✦ PHASE 1: PRIMAL ANCESTOR AWAKENS'
        : this.phase === 2
        ? '✦ PHASE 2: VOLCANIC MAGMA BARRAGE'
        : '⚡ PHASE 3: PRIMAL FRENZY SHOWDOWN'
    );
    this.phaseText.setColor(this.phase === 3 ? '#f87171' : this.phase === 2 ? '#fb923c' : '#fde047');
  }

  update(dt: number, t: number) {
    if (this.dying) return;

    // Wing flapping animation
    const flapRate = this.phase === 3 ? 0.045 : this.phase === 2 ? 0.035 : 0.025;
    const flapAmp = this.phase === 3 ? 0.95 : 0.78;
    const wingAngle = Math.sin(t * flapRate) * flapAmp;
    this.wingL.rotation = wingAngle;
    this.wingR.rotation = -wingAngle;
    this.body.y = -Math.sin(t * flapRate) * 4;

    // Phase management
    if (this.hp <= 420 && this.phase < 3) {
      this.phase = 3;
      this.scene.cameras.main.shake(700, 0.02);
      this.scene.toast('⚡ PHASE 3: PRIMAL FRENZY! ALL 16 COMPANIONS UNLEASH FULL FURY!');
      this.scene.burst(this.spr.x, this.spr.y, 0xef4444, 30);
      this.coreGlow.fillColor = 0xff0044;
    } else if (this.hp <= 840 && this.phase < 2) {
      this.phase = 2;
      this.scene.cameras.main.shake(500, 0.012);
      this.scene.toast('🌋 PHASE 2: TITANORAPTOR HURLS VOLCANIC MAGMA BOULDERS!');
      this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 25);
    }

    // Flight & Swoop Movement
    if (this.phase === 3) {
      switch (this.swoopState) {
        case 'cruise': {
          this.swoopTimer -= dt;
          const dx = this.tx - this.spr.x;
          if (Math.abs(dx) > 10) {
            this.dir = Math.sign(dx);
            this.flip.scaleX = this.dir;
            this.spr.x += this.dir * 180 * dt;
          } else {
            this.tx = Phaser.Math.Between(220, W - 220);
          }
          if (this.swoopTimer <= 0) {
            this.swoopState = 'swoop';
            this.swoopTimer = 2.4;
            this.swoopHits = 0;
            this.swoopTargetX = Phaser.Math.Between(200, W - 200);
            this.scene.floatText(this.spr.x, this.spr.y + 30, '⚠️ DIVE SWOOP! SHOOT TO INTERRUPT!', '#fbbf24', '#7c2d12');
          }
          break;
        }
        case 'swoop': {
          this.swoopTimer -= dt;
          this.spr.y = Phaser.Math.Linear(this.spr.y, 430, 0.085);
          this.spr.x = Phaser.Math.Linear(this.spr.x, this.swoopTargetX, 0.07);
          if (this.swoopTimer <= 0 || this.spr.y >= 400) {
            // Primal Shockwave hits nearby active pets if swoop wasn't interrupted
            this.scene.cameras.main.shake(320, 0.012);
            this.scene.burst(this.spr.x, this.spr.y + 20, 0xf97316, 24);
            this.scene.burst(this.spr.x, this.spr.y + 20, 0xef4444, 18);
            this.scene.floatText(this.spr.x, this.spr.y - 25, '💥 PRIMAL SHOCKWAVE!', '#ef4444', '#450a0a');
            const activePets = this.scene.pets
              .filter((p) => !p.fainted && p.stunTimer <= 0)
              .sort((a, b) => {
                const ax = a.img?.x ?? a.flyer?.spr.x ?? 500;
                const bx = b.img?.x ?? b.flyer?.spr.x ?? 500;
                return Math.abs(ax - this.spr.x) - Math.abs(bx - this.spr.x);
              });
            for (const target of activePets.slice(0, 2)) {
              this.scene.hitCompanionPet(target, 50);
            }
            this.swoopState = 'ascend';
            this.swoopTimer = 2.0;
          }
          break;
        }
        case 'ascend': {
          this.swoopTimer -= dt;
          this.spr.y = Phaser.Math.Linear(this.spr.y, 160, 0.08);
          if (this.swoopTimer <= 0 && this.spr.y <= 175) {
            this.swoopState = 'cruise';
            this.swoopTimer = 5.0 + Math.random() * 3.0;
            this.tx = Phaser.Math.Between(200, W - 200);
          }
          break;
        }
      }
    } else {
      // Phase 1 & 2: Regal upper sky cruise
      const dx = this.tx - this.spr.x;
      if (Math.abs(dx) > 12) {
        this.dir = Math.sign(dx);
        this.flip.scaleX = this.dir;
        this.spr.x += this.dir * (this.phase === 2 ? 150 : 110) * dt;
        this.spr.y = 150 + Math.sin(t * 0.003) * 20;
      } else {
        this.tx = Phaser.Math.Between(200, W - 200);
      }
    }

    // Minion summoning across ALL 3 phases with escalating pressure
    this.minionTimer -= dt;
    if (this.minionTimer <= 0) {
      this.minionTimer = this.phase === 3 ? 5.5 : this.phase === 2 ? 7.0 : 8.5;
      this.summonMinions();
    }

    // Magma Boulders (Void Orbs) targeting pets across ALL 3 phases
    this.voidOrbTimer -= dt;
    if (this.voidOrbTimer <= 0) {
      this.voidOrbTimer = this.phase === 3 ? 2.2 : this.phase === 2 ? 3.2 : 5.2;
      this.fireVoidOrb();
    }

    // Companion Pet Retaliation (assists player rather than auto-winning)
    this.petAttackTimer -= dt;
    if (this.petAttackTimer <= 0) {
      this.petAttackTimer = this.phase === 3 ? 3.0 : 4.2;
      this.triggerPetRetaliation();
    }
  }

  summonMinions() {
    this.scene.cameras.main.shake(350, 0.008);
    this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 18);
    this.scene.floatText(this.spr.x, this.spr.y - 45, 'ROAAAR! 🦖 PRIMAL SCREECH!', '#f97316', '#7c2d12');

    // Escalating predator waves across phases (cap simultaneous predators at 6)
    if (this.scene.predators.length >= 6) return;
    if (this.phase === 1) {
      if (Math.random() < 0.55) {
        this.scene.predators.push(new Predator(this.scene, 'bat', 18), new Predator(this.scene, 'bat', 18));
      } else {
        this.scene.predators.push(new Predator(this.scene, 'hawk', 28), new Predator(this.scene, 'bat', 16));
      }
    } else if (this.phase === 2) {
      if (Math.random() < 0.5) {
        this.scene.predators.push(new Predator(this.scene, 'crow', 22), new Predator(this.scene, 'crow', 22));
      } else {
        this.scene.predators.push(new Predator(this.scene, 'cat', 26), new Predator(this.scene, 'hawk', 28));
      }
    } else {
      if (Math.random() < 0.5) {
        this.scene.predators.push(new Predator(this.scene, 'wyvern', 40), new Predator(this.scene, 'bat', 18));
      } else {
        this.scene.predators.push(
          new Predator(this.scene, 'snake', 30),
          new Predator(this.scene, 'bat', 18),
          new Predator(this.scene, 'bat', 18)
        );
      }
    }
  }

  fireVoidOrb() {
    const activePets = this.scene.pets.filter((p) => !p.fainted && p.stunTimer <= 0);
    if (activePets.length === 0) return;
    const orbSpeed = 190 + (this.phase - 1) * 28;
    const orbHp = this.phase === 3 ? 3 : 2;
    const target = Phaser.Utils.Array.GetRandom(activePets);
    this.scene.burst(this.spr.x, this.spr.y + 20, 0xf97316, 12);
    this.scene.floatText(this.spr.x, this.spr.y - 30, '🌋 MAGMA BOULDER! 🌋', '#f97316', '#431407');
    const orb = new VoidOrb(this.scene, this.spr.x, this.spr.y + 25, target, orbSpeed, orbHp);
    this.scene.voidOrbs.push(orb);

    const extraChance = this.phase === 3 ? 0.85 : this.phase === 2 ? 0.65 : 0;
    if (Math.random() < extraChance) {
      const remainingPets = this.scene.pets.filter((p) => !p.fainted && p.stunTimer <= 0 && p !== target);
      if (remainingPets.length > 0) {
        const target2 = Phaser.Utils.Array.GetRandom(remainingPets);
        const orb2 = new VoidOrb(this.scene, this.spr.x - 30, this.spr.y + 25, target2, orbSpeed, orbHp);
        this.scene.voidOrbs.push(orb2);
      }
    }
    if (this.phase === 3 && Math.random() < 0.4 && activePets.length >= 3) {
      const target3 = Phaser.Utils.Array.GetRandom(activePets);
      const orb3 = new VoidOrb(this.scene, this.spr.x + 30, this.spr.y + 25, target3, orbSpeed + 15, orbHp);
      this.scene.voidOrbs.push(orb3);
    }
  }

  triggerPetRetaliation() {
    const activePets = this.scene.pets.filter((p) => !p.fainted && p.stunTimer <= 0);
    if (activePets.length === 0) return;

    // Pick a combat capable pet
    const combatPets = activePets.filter((p) =>
      ['squirrel', 'porcupine', 'ferret', 'firefly', 'woodpecker', 'frog'].includes(p.key)
    );
    const attacker = combatPets.length > 0 ? Phaser.Utils.Array.GetRandom(combatPets) : Phaser.Utils.Array.GetRandom(activePets);
    const px = attacker.img?.x ?? 500;
    const py = attacker.img?.y ?? 600;

    let dmg = 7;
    let label = 'Pet Strike!';
    let col = '#fde047';

    switch (attacker.key) {
      case 'squirrel':
        dmg = 9;
        label = '🌰 Nutty Acorn Sniped! -9';
        col = '#fbbf24';
        break;
      case 'porcupine':
        dmg = 10;
        label = '🦔 Bristle Quill Volley! -10';
        col = '#e5e7eb';
        break;
      case 'ferret':
        dmg = 14;
        label = '⚡ Fang Aerial Ambush! -14';
        col = '#f43f5e';
        break;
      case 'firefly':
        dmg = 12;
        label = '✨ Sparky Chain Lightning! -12';
        col = '#38bdf8';
        break;
      case 'woodpecker':
        dmg = 8;
        label = '🪵 Pip Splinter Peck! -8';
        col = '#ca8a04';
        break;
      case 'frog':
        dmg = 9;
        label = '🐸 Bouncer Canopy Headbutt! -9';
        col = '#4ade80';
        break;
      default:
        dmg = 6;
        label = `⚔️ ${attacker.name} Companion Rally! -6`;
        col = '#ffd54f';
        break;
    }
    dmg = Math.max(3, Math.round(dmg * Math.max(0.4, activePets.length / Math.max(1, this.scene.pets.length))));

    // Tracer line or projectile towards boss
    const tracer = this.scene.add.graphics().setDepth(23);
    tracer.lineStyle(3, 0xffd54f, 0.85);
    tracer.beginPath();
    tracer.moveTo(px, py - 20);
    tracer.lineTo(this.spr.x, this.spr.y);
    tracer.strokePath();

    this.scene.tweens.add({
      targets: tracer,
      alpha: 0,
      duration: 250,
      onComplete: () => tracer.destroy(),
    });

    this.hit(dmg, this.spr.x, this.spr.y, false);
    this.scene.floatText(this.spr.x, this.spr.y + Phaser.Math.Between(-30, 20), label, col, '#451a03');
  }

  hit(dmg: number, hitX: number, hitY: number, byPlayer = true) {
    if (this.dying) return;
    this.hp -= dmg;
    this.renderHpBar();

    // Damage flash
    this.body.setTint(0xff3366);
    this.scene.time.delayedCall(90, () => this.body.clearTint());

    this.scene.burst(hitX, hitY, 0xef4444, 8);
    this.scene.burst(hitX, hitY, 0xa855f7, 6);

    if (byPlayer) {
      this.scene.floatText(hitX, hitY - 25, `-${dmg}`, '#ffffff', '#ef4444');
      if (this.phase === 3 && this.swoopState === 'swoop') {
        this.swoopHits += 1;
        if (this.swoopHits >= 2) {
          this.swoopState = 'ascend';
          this.swoopTimer = 2.0;
          this.swoopHits = 0;
          this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 20);
          this.scene.floatText(this.spr.x, this.spr.y - 45, '💥 SWOOP INTERRUPTED!', '#fde047', '#7c2d12');
          this.scene.dropCoin(this.spr.x, this.spr.y + 10, 45, 'drop_seed_ruby');
        }
      }
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.renderHpBar();
      this.die();
    }
  }

  die() {
    this.dying = true;
    this.scene.cameras.main.shake(1200, 0.025);
    this.scene.toast('💥 TITANORAPTOR VANQUISHED! THE PREHISTORIC SKIES ARE LIBERATED!');

    // Stagger & freeze
    this.spr.y = 200;
    this.coreGlow.fillColor = 0xffffff;

    // Series of 8 cascading explosions
    for (let i = 0; i < 8; i++) {
      this.scene.time.delayedCall(i * 200, () => {
        const ex = this.spr.x + Phaser.Math.Between(-90, 90);
        const ey = this.spr.y + Phaser.Math.Between(-60, 60);
        this.scene.burst(ex, ey, 0xfde047, 24);
        this.scene.burst(ex, ey, 0xf97316, 20);
        this.scene.burst(ex, ey, 0xef4444, 16);
      });
    }

    // Final vanish & loot rain
    this.scene.time.delayedCall(1800, () => {
      this.scene.burst(this.spr.x, this.spr.y, 0xffffff, 40);
      this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 30);

      // Rain of riches!
      for (let i = 0; i < 12; i++) {
        const rx = Phaser.Math.Between(150, W - 150);
        const ry = Phaser.Math.Between(150, 350);
        this.scene.dropCoin(rx, ry, 100, 'drop_seed_diamond');
        this.scene.dropCoin(rx + 20, ry + 20, 50, 'drop_seed_ruby');
      }

      this.hpBarContainer.destroy();
      this.spr.destroy();
      this.scene.shadowRocBoss = undefined;

      this.scene.winWorld5FinalBoss();
    });
  }

  destroy() {
    this.hpBarContainer?.destroy();
    this.spr?.destroy();
  }
}

// ----------------------------------------------------------------- pets
export class Pet {
  key: string;
  name: string;
  img: Phaser.GameObjects.Image;
  timer = 0;
  tx = 0;
  pause = 0;
  dir = 1;
  wy = 0;
  baseY = 618;
  baseScaleX = 0.85;
  baseScaleY = 0.85;
  walkPhase = Math.random() * Math.PI * 2;
  stepDustTimer = 0;
  flyer?: ReturnType<typeof makeFlyer>;
  stunTimer = 0;
  turnProgress = 1.0;
  turnFromDir = 1;
  turnToDir = 1;
  fainted = false;
  hp = 100;
  maxHp = 100;
  hpBar?: Phaser.GameObjects.Graphics;

  // Butterfly (Flutter) state
  butterflyState: 'fly' | 'perched_flower' | 'tumble' | 'shakeOff' = 'fly';
  targetFlower: { x: number; y: number; color?: number } | null = null;
  flowerTimer = 0;
  pollenTimer = 0;
  flightTime = 4.0;
  seekingFlower = false;
  facingLeft = false;

  // Knockdown & solid collision bump state
  tumbleVx = 0;
  tumbleVy = 0;
  tumbleTime = 0;
  shakeOffTimer = 0;
  knockdownCooldown = 0;

  knockdown(srcX: number, srcY: number) {
    if (this.fainted || this.knockdownCooldown > 0) return;
    if (this.key === 'butterfly') {
      this.butterflyState = 'tumble';
      const dx = this.img.x - srcX;
      const sign = dx >= 0 ? 1 : -1;
      this.tumbleVx = sign * (40 + Math.random() * 25);
      this.tumbleVy = 60; // downward knock
      this.tumbleTime = 0;
      this.knockdownCooldown = 3.6;
      this.scene.burst(this.img.x, this.img.y, 0xfde047, 4);
      playEntityBonkSound();
    }
  }

  constructor(private scene: AviaryScene, key: string) {
    this.key = key;
    this.name = PETS.find((p) => p.key === key)?.name ?? key;
    this.maxHp = ['porcupine', 'hound', 'mole', 'badger', 'turtle'].includes(key) ? 140 : 100;
    this.hp = this.maxHp;
    this.timer = 5 + Math.random() * 5;
    switch (key) {
      case 'hedgehog':
        this.img = scene.add.image(300, 618, 'pet_hedgehog').setOrigin(0.5, 1).setScale(1.22).setDepth(11);
        break;
      case 'badger':
        this.img = scene.add.image(380, 618, 'pet_badger').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        this.timer = 2.0;
        (this as any).badgerState = 'roam';
        (this as any).badgerPhaseT = 0;
        break;
      case 'porcupine':
        this.img = scene.add.image(520, 616, 'pet_porcupine').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        break;
      case 'mama':
      case 'quail': {
        // Mama Dove: An active flying bird companion with Prego-style pregnancy belly!
        const startX = Phaser.Math.Between(180, 500);
        const startY = Phaser.Math.Between(160, 320);
        this.flyer = makeFlyer(scene, 'mama', startX, startY, 11, 2);
        this.flyer.spr.setScale(0.88);
        this.img = this.flyer.body;
        this.shadow = scene.add.image(startX, 620, 'shadow').setDepth(1).setScale(0.55, 0.22).setAlpha(0.28);
        this.tx = startX;
        this.wy = startY;
        this.mamaState = 'fly';
        this.timer = 18;
        (this as any).mamaPregnancy = 0;
        this.ensureMamaHomeNest();
        break;
      }
      case 'woodpecker': {
        // Pip chooses a random location on the tree in each game to excavate his tree house!
        const trees = this.scene.currentLayout?.trees;
        const chosenTree: TreeDef =
          trees && trees.length > 0
            ? (Phaser.Utils.Array.GetRandom(trees) as TreeDef)
            : { id: 'default_oak', name: 'Oak', style: 'oak', trunkX: 160, trunkY: 622, topY: 180, scale: 1.0, branches: [] };
        this.pipTree = chosenTree;

        // Choose random trunk elevation (avoid ground roots and top foliage)
        const minY = Math.max(260, (chosenTree.topY ?? 180) + 60);
        const maxY = Math.min(540, (chosenTree.trunkY ?? 622) - 80);
        const chosenY = Phaser.Math.Between(minY, maxY);

        // Randomly pick left or right bark flank
        let side: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';

        // Boundary guard: ensure Pip stays well within screen viewport
        const leftEdgeX = getTrunkEdgeAtY(chosenTree, chosenY, 'left');
        const rightEdgeX = getTrunkEdgeAtY(chosenTree, chosenY, 'right');
        if (leftEdgeX - 20 < 40) {
          side = 'right';
        } else if (rightEdgeX + 20 > W - 40) {
          side = 'left';
        }
        this.pipSide = side;

        if (side === 'right') {
          const edgeX = rightEdgeX;
          this.pipStartX = edgeX + 16;
          this.pipStartY = chosenY;
          this.pipCavityX = edgeX - 6;
          this.pipCavityY = chosenY - 27; // Exactly aligned with Pip's beak tip!
          this.pipFacingLeft = true;
        } else {
          const edgeX = leftEdgeX;
          this.pipStartX = edgeX - 16;
          this.pipStartY = chosenY;
          this.pipCavityX = edgeX + 6;
          this.pipCavityY = chosenY - 27; // Exactly aligned with Pip's beak tip!
          this.pipFacingLeft = false;
        }

        this.img = scene.add
          .image(this.pipStartX, this.pipStartY, 'pet_woodpecker')
          .setScale(0.85)
          .setDepth(11);
        this.img.setFlipX(this.pipFacingLeft); // Facing inward toward trunk bark
        this.img.setRotation(this.pipFacingLeft ? -0.12 : 0.12); // Clinging vertically
        this.timer = 3.5;
        break;
      }
      case 'butterfly':
        this.img = scene.add.image(260, 220, 'pet_butterfly').setScale(0.9).setDepth(11);
        this.tx = Phaser.Math.Between(160, W - 160);
        this.wy = Phaser.Math.Between(140, 340);
        this.butterflyState = 'fly';
        this.flightTime = Phaser.Math.FloatBetween(2.5, 4.5);
        this.facingLeft = false;
        break;
      case 'magpie':
        this.img = scene.add.image(Phaser.Math.Between(180, W - 180), 616, 'pet_magpie').setOrigin(0.5, 1).setScale(0.85).setDepth(12);
        this.baseY = 616;
        this.tx = Phaser.Math.Between(180, W - 180);
        this.wy = 616;
        (this as any).magpieState = 'run';
        this.timer = 2.8;
        break;
      case 'snail':
        this.img = scene.add.image(420, 616, 'pet_snail').setOrigin(0.5, 1).setScale(0.95).setDepth(11);
        this.baseY = 616;
        this.dir = 1;
        break;
      case 'mole':
        this.img = scene.add.image(660, 620, 'pet_mole').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        this.timer = 4;
        break;
      case 'hound':
        this.img = scene.add.image(420, 616, 'pet_hound').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        break;
      case 'owl': {
        const spOwl = scene.spots[4] ?? scene.spots[0];
        this.img = scene.add.image(spOwl.x, spOwl.y - 30, 'pet_owl').setScale(0.85).setDepth(11);
        break;
      }
      case 'frog':
        this.img = scene.add.image(560, 620, 'pet_frog').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        break;
      case 'hummingbird':
        this.img = scene.add.image(500, 280, 'pet_hummingbird').setScale(0.85).setDepth(11);
        this.wy = 280;
        break;
      case 'firefly':
        this.img = scene.add.image(440, 320, 'pet_firefly').setScale(0.85).setDepth(11);
        this.wy = 320;
        break;
      case 'ferret':
        this.img = scene.add.image(600, 616, 'pet_ferret').setOrigin(0.5, 1).setScale(0.85).setDepth(11);
        break;
      case 'squirrel':
        this.img = scene.add.image(790, 612, 'pet_squirrel').setOrigin(0.5, 1).setScale(1.24).setDepth(11);
        this.timer = 1.5;
        break;
      case 'hen':
        this.img = scene.add.image(450, 622, 'pet_hen').setOrigin(0.5, 1).setScale(0.9).setDepth(11);
        this.timer = 4.0;
        break;
      case 'phoenix_chick':
        this.img = scene.add.image(350, 260, 'pet_phoenix_chick').setOrigin(0.5, 0.5).setScale(0.9).setDepth(12);
        this.baseY = 260;
        this.wy = 260;
        this.tx = 640;
        this.timer = 0;
        break;
      case 'chameleon': {
        this.img = scene.add.image(660, 620, 'pet_chameleon').setOrigin(0.5, 1).setScale(0.9).setDepth(12);
        this.baseY = 620;
        this.tx = Phaser.Math.Between(240, 960);
        this.timer = 0.5;
        this.img.setInteractive(
          new Phaser.Geom.Rectangle(-35, -60, 100, 90),
          Phaser.Geom.Rectangle.Contains
        );
        if (this.img.input) this.img.input.cursor = 'pointer';
        this.img.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          pointer.event?.stopPropagation?.();
          (this.scene as any).openEchoMorphPicker?.(this);
        });
        break;
      }
      case 'robin':
        this.img = scene.add.image(Phaser.Math.Between(280, 860), 240, 'pet_robin').setOrigin(0.5, 1).setScale(0.85).setDepth(12);
        this.tx = Phaser.Math.Between(240, 920);
        this.wy = Phaser.Math.Between(200, 380);
        (this as any).robinState = 'fly';
        this.timer = 3.5;
        break;
      case 'otter':
        this.img = scene.add.image(Phaser.Math.Between(260, 920), 230, 'pet_otter').setOrigin(0.5, 0.5).setScale(0.9).setDepth(12);
        this.tx = Phaser.Math.Between(200, W - 200);
        this.wy = 220;
        this.timer = 0;
        (this as any).pelicanState = 'patrol';
        (this as any).pelicanPhaseT = 0;
        (this as any).pelicanSheltered = [] as Bird[];
        (this as any).pelicanSucking = [] as Bird[];
        break;
      case 'cricket':
        this.img = scene.add.image(Phaser.Math.Between(300, 650), 620, 'pet_cricket').setOrigin(0.5, 1).setScale(0.8).setDepth(11);
        this.timer = 4;
        break;
      case 'dragonfly':
        this.img = scene.add.image(150, 180, 'pet_dragonfly').setScale(0.85).setDepth(11);
        this.wy = 180;
        this.timer = 0.5;
        break;
      default: {
        // Attach Mother Koala & Baby Joey anywhere along the TRUNK of the tree (never branches)!
        const trees = scene.currentLayout?.trees ?? [];
        const candidates: { x: number; y: number; angle: number }[] = [];
        const treeList =
          trees.length > 0
            ? trees
            : [{ trunkX: 600, topY: 180, trunkY: 622 } as TreeDef];

        for (const tr of treeList) {
          const tx = tr.trunkX ?? 600;
          const minY = Math.max(235, (tr.topY ?? 180) + 50);
          const maxY = Math.min(545, (tr.trunkY ?? 622) - 70);
          for (let i = 0; i < 18; i++) {
            const angle = Phaser.Math.FloatBetween(-0.85, 0.85); // anywhere across left, front, or right of the trunk!
            const cy = Phaser.Math.Between(minY, maxY);
            const cx = Phaser.Math.Clamp(tx + Math.sin(angle) * 34, 90, W - 90);
            candidates.push({ x: cx, y: cy, angle });
          }
        }

        const freeCandidates = candidates.filter((c) =>
          !scene.pets.some((op) => {
            const ox = op.img ? op.img.x : (op.flyer?.spr.x ?? 0);
            const oy = op.img ? op.img.y : (op.flyer?.spr.y ?? 0);
            return Math.hypot(ox - c.x, oy - c.y) < 65;
          })
        );
        const pick =
          freeCandidates.length > 0
            ? Phaser.Utils.Array.GetRandom(freeCandidates)
            : Phaser.Utils.Array.GetRandom(candidates);

        this.flyer = makeFlyer(scene, 'nightingale', pick.x, pick.y, 12);
        this.flyer.spr.setScale(0.85);
        this.flyer.wing.rotation = 0.15;
        this.img = this.flyer.body;
        this.tx = pick.x;
        this.wy = pick.y;
        (this as any).koalaTrunkAngle = pick.angle;
        (this as any).koalaTrunkSide = pick.angle >= 0 ? 1 : -1;
        (this as any).koalaTargetY = pick.y;
        (this as any).koalaAttached = true;
        (this as any).koalaBabyState = 'awake';
        (this as any).koalaPhaseDur = 3.5;
        (this as any).koalaPhaseT = 3.5;
        this.timer = 3.5;
      }
    }
    if (
      key !== 'butterfly' &&
      key !== 'magpie' &&
      key !== 'robin' &&
      key !== 'otter' &&
      key !== 'nightingale' &&
      key !== 'mama' &&
      key !== 'quail'
    ) {
      this.tx = this.img.x;
    }
    this.baseY = this.img.y;
    this.baseScaleX = this.img.scaleX;
    this.baseScaleY = this.img.scaleY;

    // Interactive Petting Click (Reactions like Sugar Glider!)
    this.img.setInteractive({ useHandCursor: true });
    this.img.on('pointerdown', () => {
      if (this.fainted || this.stunTimer > 0) {
        this.scene.reviveCompanionPet(this);
        return;
      }
      this.scene.burst(this.img.x, this.img.y - 12, 0xfef08a, 10);
      const petSounds: Record<string, string> = {
        hedgehog: '🦔 SNORT! ✨',
        badger: '🦡 GRUFF! 🍄',
        porcupine: '🦔* RUSTLE! ⚡',
        hound: '🐕 RUFF! ❤️',
        ferret: '🐾 DOOK! ⚡',
        squirrel: '🐿️ CHIRP! 🌰',
        hen: '🐔 CLUCK! 🥚',
        phoenix_chick: '🔥 PEEP! ✨',
        frog: '🐸 RIBBIT! 💧',
        snail: '🐌 SLIME! 🌟',
        butterfly: '🦋 FLUTTER! 🌸',
        magpie: '🐵🥷 DATTEBAYO! 💨',
        owl: '🦉 HOOT! 🌙',
        robin: '🐦 TWEET! 🫐',
        otter: '🦦 SQUEAK! 🫧',
        woodpecker: '🪵 DRUM! *chisel chisel* 🏡',
        cricket: '🦗 CHIRP! 🎵',
        dragonfly: '⚡ BZZT! 💨',
        mama: '🕊️ COO! 🥚',
        nightingale: '🐨🎵 LULLABY! 💤',
      };
      const soundText = petSounds[this.key] ?? '❤️ FRIEND! ✨';
      this.scene.floatText(this.img.x, this.img.y - 30, soundText, '#fef08a', '#451a03');

      // Clicking Pip helps him chisel his tree house faster!
      if (this.key === 'woodpecker') {
        this.pipBuildTime = Math.min(this.pipBuildDuration, this.pipBuildTime + 4.5);
        this.pipCavityProgress = Math.min(100, (this.pipBuildTime / this.pipBuildDuration) * 100);
        this.pipIsPecking = true;
        this.pipPeckCycleT = 3.0;
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 10);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0x8a5528, 5);
        this.drawPipCavity();
      }

      this.scene.tweens.add({
        targets: this.img,
        scaleY: this.baseScaleY * 1.25,
        scaleX: this.baseScaleX * 0.8,
        y: this.baseY - 16,
        duration: 150,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    });
  }

  shadow?: Phaser.GameObjects.Image;
  mamaSpot?: Spot;
  mamaHomeNest?: Spot;
  mamaState: 'fly' | 'toPerch' | 'perch' | 'layEgg' | 'warmEgg' = 'fly';
  mamaRestT = 0;
  mamaPoopT = 35 + Math.random() * 25;
  phase = Math.random() * Math.PI * 2;

  private ensureMamaHomeNest(): Spot {
    if (this.mamaHomeNest && this.scene.spots.includes(this.mamaHomeNest)) {
      return this.mamaHomeNest;
    }
    // Pick a nice branch spot on a tree (away from existing nests) for Mama Dove's exclusive nest!
    const trees = this.scene.currentLayout?.trees ?? [];
    const candidates: { x: number; y: number }[] = [];
    for (const tr of trees) {
      for (const br of tr.branches ?? []) {
        const pt = evaluateBranchPoint(br, 0.58, tr.branches);
        candidates.push({ x: Phaser.Math.Clamp(pt.x, 120, W - 120), y: Phaser.Math.Clamp(pt.y, 175, 430) });
      }
    }
    const free = candidates.filter((c) =>
      this.scene.spots.every((s) => Math.hypot(s.x - c.x, s.y - c.y) > 54)
    );
    const pick =
      free.length > 0
        ? Phaser.Utils.Array.GetRandom(free)
        : candidates.length > 0
          ? Phaser.Utils.Array.GetRandom(candidates)
          : { x: Phaser.Math.Between(240, W - 240), y: Phaser.Math.Between(210, 340) };

    const nestSpot: Spot = {
      x: pick.x,
      y: pick.y,
      nest: true,
      nestStage: 6,
      eggT: 0,
      mamaExclusive: true,
    };
    this.scene.spots.push(nestSpot);
    this.mamaHomeNest = nestSpot;
    return nestSpot;
  }

  // Pip the Woodpecker properties
  pipTree?: TreeDef;
  pipSide: 'left' | 'right' = 'right';
  pipFacingLeft: boolean = true;
  pipCavityX = 160;
  pipCavityY = 385;
  pipStartX = 186;
  pipStartY = 385;
  pipPeckCycleT = 2.5;
  pipIsPecking = true;
  pipBuildTime = 0;
  pipBuildDuration = 300; // Exactly 5 minutes (300 seconds) from start to finish!
  pipCavityProgress = 0;
  pipCavityFinished = false;
  private pipMilestones = new Set<number>();
  private pipChickGiftTimer = 18;
  private pipCavityGfx?: Phaser.GameObjects.Graphics;
  private pipServicedBirds = new Map<Bird, number>();

  destroy() {
    if ((this as any).decoyEggActive) {
      (this.scene as any).activeDecoyEgg = undefined;
    }
    this.img?.destroy();
    this.pipCavityGfx?.destroy();
    this.flyer?.spr?.destroy();
    this.shadow?.destroy();
    if (this.mamaSpot) {
      this.mamaSpot.bird = undefined;
      this.mamaSpot = undefined;
    }
    if (this.mamaHomeNest) {
      this.mamaHomeNest.egg?.destroy();
      this.mamaHomeNest.egg = undefined;
      this.scene.spots = this.scene.spots.filter((s) => s !== this.mamaHomeNest);
      this.mamaHomeNest = undefined;
    }
  }

  syncHpBar() {
    const ws = getWorldAndStage(this.scene.level);
    if (ws.worldId !== 5) {
      if (this.hpBar) this.hpBar.setVisible(false);
      return;
    }
    if (!this.hpBar) {
      this.hpBar = this.scene.add.graphics().setDepth(26);
    }
    this.hpBar.setVisible(true);
    this.hpBar.clear();
    const px = this.img?.x ?? (this.flyer?.spr.x ?? 500);
    const py = this.flyer ? this.flyer.spr.y - 38 : (this.img?.y ?? 618) - 56;
    const bw = 42;
    const bh = 6;
    const bx = px - bw / 2;
    const by = py;
    const frac = Phaser.Math.Clamp(this.hp / Math.max(1, this.maxHp), 0, 1);

    this.hpBar.fillStyle(0x0f172a, 0.85);
    this.hpBar.fillRoundedRect(bx - 1, by - 1, bw + 2, bh + 2, 2);
    if (frac > 0) {
      const col = frac > 0.5 ? 0x22c55e : frac > 0.25 ? 0xfbbf24 : 0xef4444;
      this.hpBar.fillStyle(col, 1);
      this.hpBar.fillRect(bx, by, Math.max(2, bw * frac), bh);
    }
  }

  update(dt: number, t: number) {
    this.knockdownCooldown = Math.max(0, this.knockdownCooldown - dt);
    this.syncHpBar();
    if (this.fainted || this.stunTimer > 0) {
      if (this.fainted) {
        if (Math.random() < 0.08) {
          this.scene.burst(this.img?.x ?? 500, (this.img?.y ?? 600) - 20, 0xfde047, 2);
        }
        return;
      }
      this.stunTimer -= dt;
      if (Math.random() < 0.15) {
        this.scene.burst(this.img?.x ?? 500, (this.img?.y ?? 600) - 15, 0x8b5cf6, 2);
      }
      return;
    }
    if (this.key === 'chameleon' && this.flyer) {
      this.img.setPosition(this.flyer.spr.x, this.flyer.spr.y);
    }
    if ((this.key === 'mama' || this.key === 'swan') && getWorldAndStage(this.scene.level).worldId === 5) {
      const anySelf = this as any;
      anySelf.w5HealTimer = (anySelf.w5HealTimer ?? 4.0) - dt;
      if (anySelf.w5HealTimer <= 0) {
        anySelf.w5HealTimer = 6.5;
        const hurt = this.scene.pets
          .filter((p) => !p.fainted && p.hp < p.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (hurt) {
          this.scene.healCompanionPet(hurt, 18);
          const hx = this.img?.x ?? (this.flyer?.spr.x ?? 500);
          const hy = this.img?.y ?? (this.flyer?.spr.y ?? 200);
          this.scene.floatText(hx, hy - 28, '🎵 Healing Song!', '#a7f3d0', '#064e3b');
        }
      }
    }
    const activeKey = (this as any).morphedKey ?? this.key;
    switch (activeKey) {
      case 'hedgehog': return this.updateHedgehog(dt, t);
      case 'badger': return this.updateBadger(dt, t);
      case 'porcupine': return this.updatePorcupine(dt, t);
      case 'mama':
      case 'quail': return this.updateMama(dt, t);
      case 'woodpecker': return this.updateWoodpecker(dt, t);
      case 'butterfly': return this.updateButterfly(dt, t);
      case 'magpie': return this.updateMagpie(dt, t);
      case 'snail': return this.updateSnail(dt, t);
      case 'mole': return this.updateMole(dt, t);
      case 'hound': return this.updateHound(dt, t);
      case 'owl': return this.updateOwl(dt, t);
      case 'frog': return this.updateFrog(dt, t);
      case 'hummingbird': return this.updateHummingbird(dt, t);
      case 'firefly': return this.updateFirefly(dt, t);
      case 'ferret': return this.updateFerret(dt, t);
      case 'squirrel': return this.updateSquirrel(dt, t);
      case 'hen': return this.updateHen(dt, t);
      case 'phoenix_chick': return this.updatePhoenixChick(dt, t);
      case 'chameleon': return this.updateChameleon(dt, t);
      case 'robin': return this.updateRobin(dt, t);
      case 'otter': return this.updateOtter(dt, t);
      case 'cricket': return this.updateCricket(dt, t);
      case 'dragonfly': return this.updateDragonfly(dt, t);
      default: return this.updateSinger(dt, t);
    }
  }

  private walk(tx: number, speed: number, dt: number, t: number) {
    const dx = tx - this.img.x;
    if (Math.abs(dx) < 5) {
      // Idle Breathing / Sniffing
      this.img.y = this.baseY;
      this.img.rotation = Phaser.Math.Linear(this.img.rotation, 0, 0.2);
      this.img.scaleX = this.baseScaleX * (1 + Math.sin(t * 0.005) * 0.03);
      this.img.scaleY = this.baseScaleY * (1 - Math.sin(t * 0.005) * 0.03);
      return true;
    }

    const dir = Math.sign(dx);
    if (dir !== 0 && dir !== this.turnToDir) {
      this.turnFromDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
      this.turnToDir = dir;
      this.turnProgress = 1.0 - this.turnProgress;
    }
    if (this.turnProgress < 1.0) {
      this.turnProgress = Math.min(1.0, this.turnProgress + dt * 5.0);
    }
    const turnSine = Math.sin(this.turnProgress * Math.PI);
    const curDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;

    const stepMove = Math.min(Math.abs(dx), speed * dt);
    this.img.x += dir * stepMove;
    this.img.setFlipX(curDir < 0);

    // Advance gait phase in proportion to actual distance moved
    const gaitSpeed = speed / 8.5;
    this.walkPhase += dt * gaitSpeed;

    // 1. Stride Vertical Bounce + 3D Turn Pivot Hop
    const strideBounce = Math.abs(Math.sin(this.walkPhase)) * 5.2 + turnSine * 4.5;
    this.img.y = this.baseY - strideBounce;

    // 2. Dynamic Pitch / Forward Lean rocking with stride
    const strideTilt = Math.sin(this.walkPhase) * 0.09 * curDir;
    this.img.rotation = strideTilt;

    // 3. 3D Volume-Conserving Squash & Stretch per stride & turn
    const stretch = Math.sin(this.walkPhase * 2);
    const turnWidth = 1.0 - turnSine * 0.32;
    const turnHeight = 1.0 + turnSine * 0.14;
    this.img.scaleX = this.baseScaleX * (1 - stretch * 0.07) * turnWidth;
    this.img.scaleY = this.baseScaleY * (1 + stretch * 0.08) * turnHeight;

    // 4. Subtle Footstep Dust Motes on heavy foot-plant
    this.stepDustTimer -= dt;
    if (strideBounce < 0.8 && this.stepDustTimer <= 0) {
      this.stepDustTimer = 0.28;
      this.scene.burst(this.img.x + (dir < 0 ? 8 : -8), this.baseY, 0xb08968, 1);
    }

    return false;
  }

  private updateHedgehog(dt: number, t: number) {
    const c = this.scene.nearestGroundCoin(this.img.x);
    if (c) {
      this.walk(c.img.x, 115, dt, t);
      if (Math.abs(c.img.x - this.img.x) < 24) this.scene.collectCoin(c, this.img.x, this.img.y - 20);
    } else if (this.pause > 0) {
      this.pause -= dt;
      // Sniffing idle animation
      this.img.scaleX = 0.8 + Math.sin(t * 0.02) * 0.05;
    } else if (this.walk(this.tx, 45, dt, t)) {
      this.tx = Phaser.Math.Between(60, W - 60);
      this.pause = 1 + Math.random() * 2;
    }
  }

  private updateBadger(dt: number, t: number) {
    const anySelf = this as any;
    const state: 'roam' | 'sniff' | 'dig_in' | 'burrowed' | 'pop_up' = anySelf.badgerState ?? 'roam';

    if (state === 'roam') {
      this.timer -= dt;
      const arrived = this.walk(this.tx, 68, dt, t);
      if (arrived) {
        if (this.timer <= 0) {
          anySelf.badgerState = 'sniff';
          anySelf.badgerPhaseT = 0.9;
        } else {
          this.tx = Phaser.Math.Between(120, W - 120);
          this.pause = 0.6;
        }
      } else if (this.timer <= 0) {
        anySelf.badgerState = 'sniff';
        anySelf.badgerPhaseT = 0.85;
      }
      return;
    }

    anySelf.badgerPhaseT = (anySelf.badgerPhaseT ?? 0) - dt;

    if (state === 'sniff') {
      if (anySelf.badgerPhaseT <= 0) {
        anySelf.badgerState = 'dig_in';
        anySelf.badgerPhaseT = 0.55;
        this.scene.burst(this.img.x, this.img.y - 4, 0x78350f, 8);
      }
      return;
    }

    if (state === 'dig_in') {
      if (Math.random() < 0.35) {
        this.scene.burst(this.img.x + (this.img.flipX ? 14 : -14), this.img.y - 6, 0x78350f, 2);
      }
      if (anySelf.badgerPhaseT <= 0) {
        anySelf.badgerState = 'burrowed';
        anySelf.badgerPhaseT = 1.9;
      }
      return;
    }

    if (state === 'burrowed') {
      if (Math.random() < 0.45) {
        this.scene.burst(this.img.x + Phaser.Math.Between(-16, 16), this.img.y - 8, 0x5c3a21, 3);
      }
      if (anySelf.badgerPhaseT <= 0) {
        anySelf.badgerState = 'pop_up';
        anySelf.badgerPhaseT = 0.55;
        this.scene.burst(this.img.x, this.img.y - 10, 0x8d6e63, 16);

        // Unearth a buried treasure!
        const roll = Math.random();
        if (roll < 0.15) {
          this.scene.dropCoin(this.img.x, this.img.y - 28, 75, 'drop_seed_ruby');
          this.scene.floatText(this.img.x, this.img.y - 46, '💎 Buried Gem! +75', '#fb7185', '#4c0519');
        } else if (roll < 0.40) {
          this.scene.dropCoin(this.img.x, this.img.y - 28, 45, 'coin_gold');
          this.scene.floatText(this.img.x, this.img.y - 46, '✨ Golden Truffle! +45', '#fde047', '#422006');
        } else {
          this.scene.dropCoin(this.img.x, this.img.y - 28, 20, 'truffle');
          this.scene.floatText(this.img.x, this.img.y - 46, '🍄 Truffle Unearthed! +20', '#fbbf24', '#29180f');
        }
      }
      return;
    }

    // pop_up
    if (anySelf.badgerPhaseT <= 0) {
      anySelf.badgerState = 'roam';
      this.timer = 14 + Math.random() * 6;
      this.tx = Phaser.Math.Between(120, W - 120);
    }
  }

  private updatePorcupine(dt: number, t: number) {
    const anySelf = this as any;
    anySelf.porcupineStabCd = Math.max(0, (anySelf.porcupineStabCd ?? 0) - dt);
    anySelf.porcupineVolleyCd = Math.max(0, (anySelf.porcupineVolleyCd ?? 0) - dt);
    anySelf.porcupineBristleT = Math.max(0, (anySelf.porcupineBristleT ?? 0) - dt);

    const p = this.scene.nearestPredator(this.img.x, this.img.y);
    const validPred = p && !p.dying && !(p.kind === 'vulture' && p.vultureState === 'dormant');
    const dist = validPred ? Phaser.Math.Distance.Between(this.img.x, this.img.y, p.spr.x, p.spr.y) : Infinity;

    const lowThreat = validPred && p.spr.y > 430 && Math.abs(p.spr.x - this.img.x) < 260;
    const highTarget = validPred && !lowThreat && dist >= 70 && dist < 560;

    if (lowThreat && p) {
      anySelf.porcupineAimDir = undefined;
      this.tx = Phaser.Math.Clamp(p.spr.x, 70, W - 70);
      this.walk(this.tx, 58, dt, t);
    } else if (highTarget && p) {
      // Turn his BACK/rump toward the aerial/tree predator so his quills aim right at it!
      const faceAwayDir = p.spr.x >= this.img.x ? -1 : 1;
      anySelf.porcupineAimDir = faceAwayDir;
      this.img.setFlipX(faceAwayDir < 0);
      if (anySelf.porcupineVolleyCd <= 0) {
        anySelf.porcupineVolleyCd = 2.6;
        anySelf.porcupineBristleT = 0.9;
        // Launch quills directly from his raised spiky back/rump
        const backOffsetX = p.spr.x >= this.img.x ? 10 : -10;
        this.scene.launchQuillVolley(this.img.x + backOffsetX, this.img.y - 34, p);
      }
    } else {
      anySelf.porcupineAimDir = undefined;
      this.walk(this.tx, 34, dt, t);
      if (Math.abs(this.img.x - this.tx) < 10) this.tx = Phaser.Math.Between(80, W - 80);
    }

    if (validPred && anySelf.porcupineStabCd <= 0 && dist < 70) {
      anySelf.porcupineStabCd = 0.55;
      anySelf.porcupineBristleT = 1.1;
      p.hit(6, this.img.x, this.img.y);
      this.scene.burst(p.spr.x, p.spr.y, 0xfef3c7, 10);
      this.scene.floatText(p.spr.x, p.spr.y - 24, 'QUILL STAB! -6', '#ffffff', '#b91c1c');
    }
  }

  private updateMama(dt: number, t: number) {
    const f = this.flyer;
    if (!f) return;
    const anySelf = this as any;

    // 1. Egg laying / pregnancy timer (every ~18-20s like Prego in Insaniquarium)
    this.timer -= dt;
    const targetPreg = this.mamaState === 'layEgg' ? 1.0 : Phaser.Math.Clamp(1 - this.timer / 20, 0, 1);
    anySelf.mamaPregnancy = Phaser.Math.Linear(anySelf.mamaPregnancy ?? 0, targetPreg, Math.min(1, dt * 5));

    // 2. Periodic natural bird droppings
    this.mamaPoopT -= dt;
    if (this.mamaPoopT <= 0) {
      this.mamaPoopT = 40 + Math.random() * 30;
      this.dropMamaPoop(f.spr.x, f.spr.y + 10);
    }

    // Dynamic ground shadow
    if (this.shadow) {
      this.shadow.x = f.spr.x;
      this.shadow.y = 620;
      const alt = Math.max(0, 620 - f.spr.y);
      const altNorm = Phaser.Math.Clamp(alt / 450, 0, 1);
      this.shadow.setScale((0.6 + altNorm * 0.4) * 0.88, (0.3 + altNorm * 0.2) * 0.88);
      this.shadow.setAlpha(Phaser.Math.Clamp(0.32 - altNorm * 0.2, 0.08, 0.32));
    }

    switch (this.mamaState) {
      case 'fly': {
        f.wing.rotation = Math.sin(t * 0.034 + this.phase) * 0.82;

        const dx = this.tx - f.spr.x;
        const dy = this.wy - f.spr.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 8) {
          const speed = 125;
          const nextDir = dx >= 0 ? 1 : -1;
          if (nextDir !== this.turnToDir) {
            this.turnFromDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
            this.turnToDir = nextDir;
            this.turnProgress = 1.0 - this.turnProgress;
          }
          this.dir = nextDir;
          if (this.turnProgress < 1.0) {
            this.turnProgress = Math.min(1.0, this.turnProgress + dt * 4.2);
          }
          const turnSine = Math.sin(this.turnProgress * Math.PI);
          const curDir = this.turnProgress < 0.5 ? this.turnFromDir : this.turnToDir;
          const isTurningFront = turnSine > 0.62;

          const targetMamaTex =
            isTurningFront && this.scene.textures.exists('bird_mama_2_turn') ? 'bird_mama_2_turn' : 'bird_mama_2';
          if (f.body.texture.key !== targetMamaTex) {
            f.body.setTexture(targetMamaTex);
          }

          f.flip.scaleX = curDir * (isTurningFront ? 0.86 + (turnSine - 0.62) * 0.36 : 1.0 - turnSine * 0.28);
          f.flip.scaleY = 1.0 + turnSine * 0.12;
          f.wing.x = isTurningFront ? -13 * turnSine : -8 + turnSine * 4;
          if (f.wingBack) {
            f.wingBack.x = isTurningFront ? 13 * turnSine : -10 - turnSine * 5;
            f.wingBack.setScale(isTurningFront ? -1 : 1, 1);
            f.wingBack.setTint(isTurningFront ? 0xcbd5e1 : 0x71717a);
          }

          f.spr.x += (dx / dist) * speed * dt;
          f.spr.y += (dy / dist) * speed * dt;
          const bankRoll = -turnSine * 0.22 * this.turnToDir;
          f.spr.rotation = Phaser.Math.Linear(f.spr.rotation, (dy / dist) * 0.25 * this.dir + bankRoll, 0.15);
        } else {
          f.spr.rotation = 0;

          // In World 5 Pure Boss Arena: Mama Dove rallies companions and drops ruby gems!
          const isWorld5 = !!this.scene.shadowRocBoss || getWorldAndStage(this.scene.level).worldId === 5;
          if (isWorld5) {
            if (this.timer <= 0) {
              this.timer = 15;
              anySelf.mamaPregnancy = 0;
              this.scene.burst(f.spr.x, f.spr.y - 14, 0xfde047, 14);
              this.scene.dropCoin(f.spr.x, f.spr.y, 50, 'drop_seed_ruby');
              this.scene.floatText(f.spr.x, f.spr.y - 30, '💎 Mama Rally Ruby! +50', '#ef4444', '#450a0a');
            }
            break;
          }

          // Check if ready to lay an egg in Mama Dove's exclusive nest!
          if (this.timer <= 0) {
            const nest = this.ensureMamaHomeNest();
            if (!nest.egg) {
              this.mamaSpot = nest;
              nest.bird = { dead: false } as any; // reserve for Mama Dove
              this.mamaState = 'layEgg';
              this.tx = nest.x;
              this.wy = nest.y - 12;
              break;
            }
          }

          // 25% chance to fly to an empty branch spot to rest and preen
          if (Math.random() < 0.25) {
            const emptyBranch = this.scene.spots.find((s) => !s.bird && !s.reserved && !s.mamaExclusive && !(s.nest && s.egg));
            if (emptyBranch) {
              this.mamaSpot = emptyBranch;
              emptyBranch.bird = { dead: false } as any;
              this.mamaState = 'toPerch';
              this.mamaRestT = 4.0 + Math.random() * 4.0;
              this.tx = emptyBranch.x;
              this.wy = emptyBranch.y - (emptyBranch.nest ? 12 : 6);
              break;
            }
          }

          this.tx = Phaser.Math.Between(100, W - 100);
          this.wy = Phaser.Math.Between(130, 460);
        }
        break;
      }

      case 'toPerch': {
        f.wing.rotation = Math.sin(t * 0.034 + this.phase) * 0.82;
        const dx = this.tx - f.spr.x;
        const dy = this.wy - f.spr.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 8) {
          this.dir = dx >= 0 ? 1 : -1;
          f.flip.scaleX = this.dir;
          f.spr.x += (dx / dist) * 130 * dt;
          f.spr.y += (dy / dist) * 130 * dt;
          f.spr.rotation = Phaser.Math.Linear(f.spr.rotation, (dy / dist) * 0.25 * this.dir, 0.15);
        } else {
          f.spr.x = this.tx;
          f.spr.y = this.wy;
          f.spr.rotation = 0;
          this.mamaState = 'perch';
        }
        break;
      }

      case 'perch': {
        if (this.mamaSpot) {
          f.spr.x = this.mamaSpot.x;
          f.spr.y = this.mamaSpot.y - (this.mamaSpot.nest ? 12 : 6);
        }
        f.wing.rotation = -0.05 + Math.sin(t * 0.004) * 0.03;
        f.spr.rotation = 0;
        this.mamaRestT -= dt;

        if (Math.sin(t * 0.012) > 0.94) {
          f.flip.y = -2;
        } else {
          f.flip.y = 0;
        }

        if (this.mamaRestT <= 0 || this.timer <= 0) {
          if (this.mamaSpot) {
            this.mamaSpot.bird = undefined;
            this.mamaSpot = undefined;
          }
          this.mamaState = 'fly';
          this.tx = Phaser.Math.Between(100, W - 100);
          this.wy = Phaser.Math.Between(120, 360);
          this.scene.burst(f.spr.x, f.spr.y, 0xffffff, 4);
        }
        break;
      }

      case 'layEgg': {
        f.wing.rotation = Math.sin(t * 0.034 + this.phase) * 0.82;
        const dx = this.tx - f.spr.x;
        const dy = this.wy - f.spr.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 6) {
          this.dir = dx >= 0 ? 1 : -1;
          f.flip.scaleX = this.dir;
          f.spr.x += (dx / dist) * 140 * dt;
          f.spr.y += (dy / dist) * 140 * dt;
        } else {
          const nest = this.mamaSpot ?? this.ensureMamaHomeNest();
          if (nest && nest.nest && !nest.egg) {
            this.scene.layEgg(nest, undefined, true);
            this.scene.burst(nest.x, nest.y - 12, 0xffd54f, 16);
            this.scene.floatText(nest.x, nest.y - 35, '🥚 Mama Songbird laid an egg & warms it!', '#ffd54f', '#422817');
            this.scene.toast('Mama Songbird laid a warm egg in her nest!');
          }
          anySelf.mamaPregnancy = 0;
          f.spr.x = nest.x;
          f.spr.y = nest.y - 12;
          nest.bird = { dead: false } as any; // Mama sits on the egg to keep it warm (1.85x speed)!
          this.mamaSpot = nest;
          this.mamaState = 'warmEgg';
        }
        break;
      }

      case 'warmEgg': {
        const nest = this.mamaSpot ?? this.mamaHomeNest;
        if (!nest || !nest.egg) {
          // Egg hatched into a baby songbird! Take flight for the next cycle!
          if (nest) nest.bird = undefined;
          this.mamaSpot = undefined;
          this.timer = 18;
          this.mamaState = 'fly';
          this.tx = Phaser.Math.Between(100, W - 100);
          this.wy = Phaser.Math.Between(120, 360);
          this.scene.burst(f.spr.x, f.spr.y, 0x3fae55, 8);
          break;
        }
        // Sit cozily on her nest warming the egg
        f.spr.x = nest.x;
        f.spr.y = nest.y - 12;
        f.spr.rotation = 0;
        f.wing.rotation = -0.05 + Math.sin(t * 0.004) * 0.03;
        f.flip.y = Math.sin(t * 0.008) * 1.2;
        if (Math.random() < dt * 1.8) {
          this.scene.burst(nest.x, nest.y - 18, 0xfef08a, 2);
        }
        break;
      }
    }
  }

  private dropMamaPoop(x: number, y: number) {
    const poop = this.scene.add.text(x, y, '🤍', { fontSize: '13px' }).setDepth(12).setOrigin(0.5);
    this.scene.tweens.add({
      targets: poop,
      y: 618,
      duration: 950,
      ease: 'Quad.easeIn',
      onComplete: () => {
        poop.destroy();
        this.scene.burst(x, 618, 0xffffff, 5);
        this.scene.burst(x, 618, 0x86efac, 3);
        this.scene.floatText(x, 600, '💩 *splat!*', '#ffffff', '#1e293b');
      },
    });
  }

  private drawPipCavity() {
    if (!this.pipCavityGfx) {
      this.pipCavityGfx = this.scene.add.graphics().setDepth(4);
    }
    const g = this.pipCavityGfx;
    g.clear();
    const cx = this.pipCavityX;
    const cy = this.pipCavityY;
    const facingLeft = this.pipFacingLeft;
    if (this.pipCavityProgress <= 0) return;

    const p = this.pipCavityProgress;

    // Stage 1: Bark Pitting & Flaking (1% - 12%)
    if (p < 12) {
      const t = p / 12;
      const rx = 6 * (0.3 + t * 0.7);
      const ry = 9 * (0.3 + t * 0.7);
      g.fillStyle(0x4a2e1b, 0.85);
      g.fillEllipse(cx, cy, rx, ry);
      g.lineStyle(1.5, 0x8a5528, 0.9);
      g.strokeEllipse(cx, cy, rx, ry);
      // Small exploratory chips and flaking bark
      g.fillStyle(0xd49b55, 0.9);
      g.fillTriangle(cx - rx, cy - 2, cx - rx - 3, cy - 5, cx - rx - 1, cy + 1);
      g.fillTriangle(cx + rx, cy + 2, cx + rx + 3, cy + 4, cx + rx + 1, cy - 2);
    }
    // Stage 2: Cambium Scratch & Sapwood Notch (12% - 25%)
    else if (p < 25) {
      const t = (p - 12) / 13;
      const rx = 8 + t * 4;
      const ry = 11 + t * 5;
      g.fillStyle(0x3a2010, 0.9);
      g.fillEllipse(cx, cy, rx, ry);
      // Raw fibrous sapwood exposed
      g.fillStyle(0xd49b55, 0.95);
      g.fillEllipse(cx, cy, rx * 0.7, ry * 0.65);
      g.lineStyle(2, 0xa66e3b, 0.9);
      g.strokeEllipse(cx, cy, rx, ry);
      // Chipped wood splinters
      g.fillStyle(0xcaa060, 0.95);
      g.fillTriangle(cx - rx, cy, cx - rx - 5, cy - 4, cx - rx - 2, cy + 4);
      g.fillTriangle(cx + rx, cy, cx + rx + 5, cy - 3, cx + rx + 3, cy + 5);
    }
    // Stage 3: Circular Rim Shaping & Beveling (25% - 38%)
    else if (p < 38) {
      const t = (p - 25) / 13;
      const r = 12 + t * 3;
      // Recessed notch
      g.fillStyle(0x271408, 0.95);
      g.fillCircle(cx, cy, r);
      // Clean circular beveled outer ring
      g.lineStyle(3, 0xb87d46, 0.95);
      g.strokeCircle(cx, cy, r);
      // Shadow gradient inside
      g.fillStyle(0x150b04, 0.8);
      g.fillCircle(cx - (facingLeft ? 2 : -2), cy, r * 0.65);
    }
    // Stage 4: Horizontal Tunnel Boring (38% - 52%)
    else if (p < 52) {
      // Deep dark cylindrical tunnel bore hole into trunk core
      g.fillStyle(0x180c05, 1.0);
      g.fillEllipse(cx, cy, 16, 22);
      g.fillStyle(0x0a0402, 1.0);
      g.fillEllipse(cx - (facingLeft ? 3 : -3), cy, 12, 16);
      g.lineStyle(3, 0xc48246, 0.95);
      g.strokeEllipse(cx, cy, 16, 22);
    }
    // Stage 5: Vertical Chamber Excavation (52% - 66%)
    else if (p < 66) {
      // Hollowed downward cavern interior chamber
      g.fillStyle(0x180c05, 1.0);
      g.fillEllipse(cx, cy + 5, 20, 28);
      // Deep shaded cavern core
      g.fillStyle(0x050201, 1.0);
      g.fillEllipse(cx - (facingLeft ? 2 : -2), cy + 4, 15, 22);
      // Entrance beveled rim
      g.lineStyle(3, 0xc48246, 0.95);
      g.strokeEllipse(cx, cy, 18, 24);
    }
    // Stage 6: Chamber Smoothing & Cedar Sawdust Bedding + Perch Peg (66% - 80%)
    else if (p < 80) {
      // Deep cavern hollow
      g.fillStyle(0x180c05, 1.0);
      g.fillEllipse(cx, cy + 5, 22, 30);
      g.fillStyle(0x050201, 1.0);
      g.fillEllipse(cx - (facingLeft ? 2 : -2), cy + 3, 16, 24);
      // Soft golden cedar sawdust bedding layer
      g.fillStyle(0xe0a957, 0.95);
      g.fillEllipse(cx, cy + 14, 15, 7);
      // Beveled entrance rim
      g.lineStyle(3, 0xc48246, 0.95);
      g.strokeEllipse(cx, cy, 18, 24);
      // Carved wooden perch peg under doorway
      g.fillStyle(0x935d32, 1.0);
      g.fillRoundedRect(cx - 8, cy + 16, 16, 4, 2);
    }
    // Stage 7: Weatherproofing & Bark Roof Awning (80% - 94%)
    else if (p < 94) {
      // Deep cavern hollow
      g.fillStyle(0x180c05, 1.0);
      g.fillEllipse(cx, cy + 5, 23, 32);
      g.fillStyle(0x050201, 1.0);
      g.fillEllipse(cx - (facingLeft ? 2 : -2), cy + 3, 17, 25);
      // Soft cedar sawdust bedding
      g.fillStyle(0xe0a957, 0.95);
      g.fillEllipse(cx, cy + 14, 16, 7);
      // Beveled entrance rim
      g.lineStyle(3, 0xc48246, 0.95);
      g.strokeEllipse(cx, cy, 18, 24);
      // Carved wooden perch peg
      g.fillStyle(0x935d32, 1.0);
      g.fillRoundedRect(cx - 9, cy + 17, 18, 4, 2);
      // Weatherproof bark roof awning canopy over doorway
      g.fillStyle(0x361d10, 1.0);
      g.fillTriangle(cx - 15, cy - 12, cx + 15, cy - 12, cx, cy - 23);
      g.lineStyle(2, 0x6e3d22, 0.95);
      g.strokeTriangle(cx - 15, cy - 12, cx + 15, cy - 12, cx, cy - 23);
    }
    // Stage 8: Completed Roost Haven + Peek-a-boo Nestling Chick! (94% - 100%)
    else {
      // Deep interior cavern
      g.fillStyle(0x180c05, 1.0);
      g.fillEllipse(cx, cy + 5, 24, 34);
      g.fillStyle(0x050201, 1.0);
      g.fillEllipse(cx - (facingLeft ? 2 : -2), cy + 3, 18, 26);
      // Soft cedar sawdust bedding
      g.fillStyle(0xe0a957, 0.95);
      g.fillEllipse(cx, cy + 15, 17, 8);
      // Beveled entrance rim
      g.lineStyle(3, 0xc48246, 0.95);
      g.strokeEllipse(cx, cy, 19, 25);
      // Carved wooden perch peg
      g.fillStyle(0x935d32, 1.0);
      g.fillRoundedRect(cx - 10, cy + 18, 20, 5, 2);
      // Protective bark roof awning canopy
      g.fillStyle(0x361d10, 1.0);
      g.fillTriangle(cx - 16, cy - 12, cx + 16, cy - 12, cx, cy - 24);
      g.lineStyle(2, 0x6e3d22, 0.95);
      g.strokeTriangle(cx - 16, cy - 12, cx + 16, cy - 12, cx, cy - 24);

      // Cute peek-a-boo baby nestling chick!
      g.fillStyle(0xffe066, 1.0);
      g.fillCircle(cx, cy + 3, 7.5); // Head
      g.fillStyle(0xf97316, 1.0);
      g.fillTriangle(cx - 2.5, cy + 4, cx + 2.5, cy + 4, cx, cy + 8); // Beak
      g.fillStyle(0x111111, 1.0);
      g.fillCircle(cx - 3, cy + 1, 1.5); // Left eye
      g.fillCircle(cx + 3, cy + 1, 1.5); // Right eye
    }
  }

  private updateWoodpecker(dt: number, t: number) {
    // 1. Excavating progressive tree house across 8 stages (Takes exactly 5 min = 300 seconds!)
    if (this.pipBuildTime < this.pipBuildDuration) {
      // Natural progression: builds at steady rate when pecking
      const buildRate = this.pipIsPecking ? 1.0 : 0.25;
      this.pipBuildTime = Math.min(this.pipBuildDuration, this.pipBuildTime + dt * buildRate);
      this.pipCavityProgress = Math.min(100, (this.pipBuildTime / this.pipBuildDuration) * 100);
      this.drawPipCavity();

      const toastSideX = this.img.x + (this.pipFacingLeft ? 14 : -14);

      // 8 authentic ornithological stages milestones:
      if (this.pipCavityProgress >= 12 && !this.pipMilestones.has(12)) {
        this.pipMilestones.add(12);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 8);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 1/8: Bark Pitting & Flakes! (12%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 25 && !this.pipMilestones.has(25)) {
        this.pipMilestones.add(25);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 10);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 2/8: Cambium Sapwood Notch! (25%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 38 && !this.pipMilestones.has(38)) {
        this.pipMilestones.add(38);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 12);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 3/8: Circular Entrance Rim Carved! (38%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 52 && !this.pipMilestones.has(52)) {
        this.pipMilestones.add(52);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 14);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 4/8: Horizontal Tunnel Bored! (52%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 66 && !this.pipMilestones.has(66)) {
        this.pipMilestones.add(66);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 16);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 5/8: Vertical Chamber Cavern Hollowed! (66%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 80 && !this.pipMilestones.has(80)) {
        this.pipMilestones.add(80);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xffd54f, 18);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 6/8: Cedar Sawdust Bedding & Perch! (80%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 94 && !this.pipMilestones.has(94)) {
        this.pipMilestones.add(94);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xffd54f, 20);
        this.scene.floatText(toastSideX, this.img.y - 28, '🪵 Stage 7/8: Weatherproof Bark Roof Awning! (94%)', '#fde047', '#451a03');
      }
      if (this.pipCavityProgress >= 100 && !this.pipCavityFinished) {
        this.pipCavityFinished = true;
        this.pipCavityProgress = 100;
        this.drawPipCavity();
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0x4ade80, 28);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xffd54f, 24);
        this.scene.floatText(toastSideX, this.img.y - 32, '🏡 Stage 8/8: Tree House Finished! Baby Chick moved in! 🎉', '#4ade80', '#14532d');
        this.scene.toast('Pip finished building his 5-minute tree house! A baby chick moved in and will drop bonus golden seeds!');
      }

      // Periodic progress ticker and chips
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 12 + Math.random() * 6;
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 6);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0x7c4d28, 4);
        const secLeft = Math.max(0, Math.ceil(this.pipBuildDuration - this.pipBuildTime));
        const mins = Math.floor(secLeft / 60);
        const secs = secLeft % 60;
        const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        const pct = Math.floor(this.pipCavityProgress);
        const stageNum =
          pct < 12 ? 1 : pct < 25 ? 2 : pct < 38 ? 3 : pct < 52 ? 4 : pct < 66 ? 5 : pct < 80 ? 6 : pct < 94 ? 7 : 8;
        this.scene.floatText(
          toastSideX,
          this.img.y - 28,
          `🪵 Tree House (Stage ${stageNum}/8 • ${pct}% • ${timeStr} left)`,
          '#fde047',
          '#451a03'
        );
      }
    } else if (this.pipCavityFinished) {
      // Completed Tree House Perk: Baby Chick periodically peeks out & drops bonus golden seed!
      this.pipChickGiftTimer -= dt;
      if (this.pipChickGiftTimer <= 0) {
        this.pipChickGiftTimer = 18 + Math.random() * 8;
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xffd54f, 12);
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0x4ade80, 8);
        this.scene.floatText(
          this.pipCavityX,
          this.pipCavityY - 26,
          '🐣 Baby Chick: *chirp!* +1 Golden Seed ✨',
          '#fde047',
          '#451a03'
        );
        const dropX = this.pipCavityX + (this.pipFacingLeft ? -22 : 22);
        this.scene.dropFood(dropX, this.pipCavityY, true, 2);
      }
    }

    // 2. Trunk Movement: Pip STAYS firmly anchored at his chosen location on the tree!
    this.img.x = this.pipStartX;
    this.img.y = this.pipStartY;

    // Natural pecking cadence: rhythmic pecking bursts with brief alert pauses
    this.pipPeckCycleT -= dt;
    if (this.pipPeckCycleT <= 0) {
      this.pipIsPecking = !this.pipIsPecking;
      this.pipPeckCycleT = this.pipIsPecking ? 2.2 + Math.random() * 1.0 : 1.2 + Math.random() * 0.8;
    }

    // Woodpecker drumming animation against the tree bark
    const baseRot = this.pipFacingLeft ? -0.12 : 0.12;
    if (this.pipIsPecking) {
      const drumRot = Math.sin(t * 0.04) * (this.pipFacingLeft ? 0.22 : -0.22);
      this.img.rotation = baseRot + drumRot;
      if (Math.random() < 0.08) {
        this.scene.burst(this.pipCavityX, this.pipCavityY, 0xcaa060, 1);
      }
    } else {
      this.img.rotation = baseRot;
    }

    // 3. Spreading seeds whenever ANY bird turns green:
    // Tracks serviced birds individually so newly hungry birds get food immediately!
    for (const [bird] of this.pipServicedBirds) {
      if (bird.dead || bird.fullness >= 50) {
        this.pipServicedBirds.delete(bird);
      }
    }

    const now = this.scene.time.now;
    const hungryBirds = this.scene.birds.filter((b) => {
      if (b.dead || b.fullness >= 50) return false;
      const lastFed = this.pipServicedBirds.get(b);
      return lastFed === undefined || (now - lastFed > 7000);
    });

    if (hungryBirds.length > 0) {
      for (const b of hungryBirds) {
        this.pipServicedBirds.set(b, now);
      }

      const greenCount = hungryBirds.length;
      this.scene.burst(this.pipCavityX, this.img.y, 0xc8b27a, 14);
      this.scene.floatText(
        this.img.x,
        this.img.y - 32,
        `🌿 Pip drummed ${greenCount} tree-top maple seed${greenCount > 1 ? 's' : ''}!`,
        '#38bdf8',
        '#0f172a'
      );

      // Rapid construction boost during canopy drum sessions!
      this.pipBuildTime = Math.min(this.pipBuildDuration, this.pipBuildTime + 2.0);

      // Dispense exactly greenCount Level 2 Maple seeds randomly from top canopy of Pip's tree!
      const canCenter = this.pipTree?.canopyX ?? this.pipTree?.trunkX ?? 160;
      const canRadius = (this.pipTree?.canopyRadius ?? 160) * (this.pipTree?.scale ?? 1.0);
      const topY = this.pipTree?.topY ?? 180;
      for (let i = 0; i < greenCount; i++) {
        this.scene.time.delayedCall(i * 120, () => {
          const dropX = Phaser.Math.Clamp(
            canCenter + Phaser.Math.Between(-canRadius * 0.65, canRadius * 0.65),
            55,
            W - 55
          );
          const dropY = Phaser.Math.Between(topY - 30, topY + 40);
          this.scene.dropFood(dropX, dropY, true, 2); // Level 2: Maple Samara Seeds!
          this.scene.burst(dropX, dropY, 0x86efac, 5);
          this.scene.burst(dropX, dropY, 0x3fae55, 3);
        });
      }
    }
  }

  private updateButterfly(dt: number, t: number) {
    this.knockdownCooldown = Math.max(0, this.knockdownCooldown - dt);

    if (this.butterflyState === 'tumble') {
      this.tumbleTime = (this.tumbleTime || 0) + dt;
      this.tumbleVy += 500 * dt;
      this.tumbleVx *= 0.98;
      this.img.x += this.tumbleVx * dt;
      this.img.y += this.tumbleVy * dt;
      this.img.rotation += (this.tumbleVx >= 0 ? 1 : -1) * 3.2 * dt;

      if (this.img.x < 50) { this.img.x = 50; this.tumbleVx = Math.abs(this.tumbleVx) * 0.5; }
      if (this.img.x > W - 50) { this.img.x = W - 50; this.tumbleVx = -Math.abs(this.tumbleVx) * 0.5; }

      // Flutter flight recovery reflex if airborne
      if (this.tumbleTime > 0.36 && this.img.y < 530) {
        this.img.rotation = Phaser.Math.Linear(this.img.rotation, 0, dt * 8);
        this.tumbleVy -= 920 * dt;
        if (Math.abs(this.img.rotation) < 0.28 && this.tumbleVy < 30) {
          this.butterflyState = 'fly';
          this.flightTime = 3.5;
          this.img.rotation = 0;
          this.tumbleTime = 0;
          this.scene.burst(this.img.x, this.img.y, 0xfde047, 5);
          return;
        }
      }

      if (this.img.y >= 610) {
        this.img.y = 610;
        this.img.rotation = 0;
        this.butterflyState = 'shakeOff';
        this.shakeOffTimer = 1.3;
        this.tumbleTime = 0;
        this.scene.burst(this.img.x, 612, 0x4ade80, 4);
      }
      return;
    }

    if (this.butterflyState === 'shakeOff') {
      this.shakeOffTimer -= dt;
      this.img.rotation = Math.sin(t * 0.04) * 0.22;
      if (Math.random() < 0.08) {
        this.scene.burst(this.img.x + (Math.random() - 0.5) * 12, this.img.y - 14, 0xfde047, 1);
      }
      if (this.shakeOffTimer <= 0) {
        this.img.rotation = 0;
        this.butterflyState = 'fly';
        this.flightTime = 3.5;
        this.img.y -= 15;
        this.tx = Phaser.Math.Between(100, W - 100);
        this.wy = Phaser.Math.Between(160, 360);
        this.scene.burst(this.img.x, this.img.y, 0xffffff, 4);
      }
      return;
    }

    this.img.scaleX = (0.5 + 0.5 * Math.abs(Math.sin(t * 0.02))) * 0.9;
    const c = this.scene.nearestCoin(this.img.x, this.img.y);

    if (c) {
      // Prioritize collecting fallen coins!
      if (this.butterflyState === 'perched_flower') {
        this.butterflyState = 'fly';
        this.seekingFlower = false;
        this.targetFlower = null;
      }
      const tx = c.img.x;
      const ty = c.img.y;
      const speed = 180;
      const dx = tx - this.img.x;
      const dy = ty - this.img.y;
      const d = Math.hypot(dx, dy);

      if (dx < -3) {
        this.facingLeft = true;
        this.img.setFlipX(true);
      } else if (dx > 3) {
        this.facingLeft = false;
        this.img.setFlipX(false);
      }

      if (d > 4) {
        this.img.x = Phaser.Math.Clamp(this.img.x + (dx / d) * speed * dt, 50, W - 50);
        this.img.y = Phaser.Math.Clamp(this.img.y + (dy / d) * speed * dt + Math.sin(t * 0.01) * 18 * dt, 50, 612);
      }
      if (d < 26) {
        this.scene.collectCoin(c, this.img.x, this.img.y);
        this.flightTime = Phaser.Math.FloatBetween(2.0, 4.0);
      }
      return;
    }

    // No coins to pick up: autonomous natural butterfly activity
    if (this.butterflyState === 'perched_flower' && this.targetFlower) {
      // Perched on meadow flower: sipping nectar, flutter-basking
      this.flowerTimer -= dt;
      this.pollenTimer -= dt;

      // Rest neatly on blossom petals with subtle breathing hover
      const flowerY = this.targetFlower.y - 10;
      this.img.x = this.targetFlower.x;
      this.img.y = flowerY + Math.sin(t * 0.003) * 0.6;

      // Pollen / nectar sparkle bursts
      if (this.pollenTimer <= 0) {
        this.pollenTimer = 1.3;
        this.scene.burst(this.img.x, flowerY - 4, this.targetFlower.color ?? 0xffd23f, 3);
      }

      // Finish sipping nectar and take off
      if (this.flowerTimer <= 0) {
        this.butterflyState = 'fly';
        this.seekingFlower = false;
        this.targetFlower = null;
        this.img.y -= 10; // Lift-off upward boost
        this.flightTime = Phaser.Math.FloatBetween(4.0, 7.5);
        this.tx = Phaser.Math.Between(80, W - 80);
        this.wy = Phaser.Math.Between(130, 360);
      }
      return;
    }

    // In flight: flitting through the air or swooping towards a flower
    this.flightTime -= dt;

    // Check if arrived at targeted ground flower
    const dTarget = Phaser.Math.Distance.Between(this.img.x, this.img.y, this.tx, this.wy);
    if (this.seekingFlower && this.targetFlower && dTarget < 16) {
      this.butterflyState = 'perched_flower';
      this.flowerTimer = Phaser.Math.FloatBetween(3.5, 6.5);
      this.pollenTimer = 0.5;
      this.img.x = this.targetFlower.x;
      this.img.y = this.targetFlower.y - 10;
      if (Math.random() < 0.3) {
        this.scene.floatText(
          this.img.x,
          this.img.y - 28,
          Phaser.Utils.Array.GetRandom(['🌸 Sipping Nectar...', '✨ Pollinating', '🌸 Sweet Blossom!']),
          '#f472b6',
          '#1f2937'
        );
      }
      return;
    }

    // Pick new target if reached destination or flight timer elapsed
    if (dTarget < 14 || this.flightTime <= 0) {
      const flowers = this.scene.getGroundFlowers();
      // ~65% chance to visit a ground flower when free, 35% chance to drift across the sky
      const shouldVisitFlower = flowers.length > 0 && Math.random() < 0.65;
      if (shouldVisitFlower) {
        const candidates = flowers.filter((f) => Math.abs(f.x - this.img.x) > 40);
        this.targetFlower = Phaser.Utils.Array.GetRandom(candidates.length > 0 ? candidates : flowers);
        this.tx = this.targetFlower.x;
        this.wy = this.targetFlower.y - 12;
        this.seekingFlower = true;
        this.flightTime = 7.0; // Max time to reach flower
      } else {
        this.tx = Phaser.Math.Between(80, W - 80);
        this.wy = Phaser.Math.Between(120, 420);
        this.seekingFlower = false;
        this.targetFlower = null;
        this.flightTime = Phaser.Math.FloatBetween(4.0, 7.5);
      }
    }

    const dx = this.tx - this.img.x;
    const dy = this.wy - this.img.y;
    const d = Math.hypot(dx, dy);

    if (dx < -3) {
      this.facingLeft = true;
      this.img.setFlipX(true);
    } else if (dx > 3) {
      this.facingLeft = false;
      this.img.setFlipX(false);
    }

      const speed = this.seekingFlower ? 75 : 65;
    if (d > 4) {
      this.img.x += (dx / d) * speed * dt;
      this.img.y += (dy / d) * speed * dt + Math.sin(t * 0.007 + this.img.x * 0.03) * 22 * dt;
    }

    // Keep Flutter strictly inside the visible terrarium bounds at all times!
    if (this.img.x < 55 || this.img.x > W - 55 || this.img.y < 55 || this.img.y > 612) {
      this.img.x = Phaser.Math.Clamp(this.img.x, 55, W - 55);
      this.img.y = Phaser.Math.Clamp(this.img.y, 55, 612);
      this.tx = Phaser.Math.Between(120, W - 120);
      this.wy = Phaser.Math.Between(120, 400);
      this.seekingFlower = false;
      this.targetFlower = null;
    }
  }

  private updateMagpie(dt: number, t: number) {
    const anySelf = this as any;
    const groundY = 616;

    // 1. Update active Shadow Clones (3 clones that Naruto-run at enemies, deal light damage, and disappear in a puff of smoke!)
    const clones: {
      active: boolean;
      x: number;
      y: number;
      vx: number;
      vy: number;
      dir: number;
      timer: number;
      delayT: number;
      smokePoofT: number;
      targetPred?: Predator;
      patrolTx: number;
    }[] = (anySelf.magpieClones ??= [
      { active: false, x: 0, y: groundY, vx: 0, vy: 0, dir: 1, timer: 0, delayT: 0, smokePoofT: 0, patrolTx: 260 },
      { active: false, x: 0, y: groundY, vx: 0, vy: 0, dir: 1, timer: 0, delayT: 0, smokePoofT: 0, patrolTx: 640 },
      { active: false, x: 0, y: groundY, vx: 0, vy: 0, dir: 1, timer: 0, delayT: 0, smokePoofT: 0, patrolTx: 980 },
    ]);

    let anyCloneActive = false;
    const livingPreds = this.scene.predators.filter(
      (p) => !p.dying && !p.gone && !(p.kind === 'vulture' && p.vultureState === 'dormant')
    );

    for (let i = 0; i < clones.length; i++) {
      const c = clones[i];
      if (c.smokePoofT > 0) {
        c.smokePoofT = Math.max(0, c.smokePoofT - dt);
      }
      if (!c.active) continue;
      anyCloneActive = true;

      if (c.delayT > 0) {
        c.delayT = Math.max(0, c.delayT - dt);
        continue;
      }

      c.timer -= dt;
      // Pick or refresh target enemy for this Shadow Clone
      if (!c.targetPred || c.targetPred.dying || c.targetPred.gone) {
        c.targetPred = livingPreds.length > 0 ? livingPreds[i % livingPreds.length] : undefined;
      }

      const cloneSpeed = 295;
      if (c.targetPred) {
        const tx = c.targetPred.spr.x;
        const ty = c.targetPred.spr.y;
        const dx = tx - c.x;
        const dy = ty - c.y;
        const dist = Math.hypot(dx, dy) || 1;
        c.vx = (dx / dist) * cloneSpeed;
        c.vy = (dy / dist) * cloneSpeed;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (Math.abs(c.vx) > 5) c.dir = c.vx >= 0 ? 1 : -1;

        if (dist <= 48) {
          // Light ninja strike + immediate disappearance in a puff of white smoke!
          c.active = false;
          c.smokePoofT = 0.55;
          c.targetPred.hit(2, c.x, c.y);
          c.targetPred.stun = Math.max(c.targetPred.stun, 0.35);
          this.scene.burst(c.x, c.y, 0xf8fafc, 20); // White ninja smoke poof!
          this.scene.burst(c.x, c.y, 0x38bdf8, 10);
          this.scene.floatText(c.x, c.y - 30, '💨🥷 POOF! -2', '#f8fafc', '#0f172a');
          this.scene.dropCoin(c.x, Math.min(groundY, c.y + 10), 15);
          continue;
        }
      } else {
        // No enemy alive: Naruto-run along the ground/branch and poof into smoke when timer ends
        const dx = c.patrolTx - c.x;
        const dy = groundY - c.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > 14) {
          c.vx = (dx / dist) * 230;
          c.vy = (dy / dist) * 230;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          if (Math.abs(c.vx) > 5) c.dir = c.vx >= 0 ? 1 : -1;
        } else {
          c.patrolTx = Phaser.Math.Between(180, W - 180);
        }
      }

      if (c.timer <= 0) {
        // Disappear in a puff of white ninja smoke!
        c.active = false;
        c.smokePoofT = 0.55;
        this.scene.burst(c.x, c.y, 0xf8fafc, 18);
        this.scene.floatText(c.x, c.y - 26, '💨 *poof!*', '#f8fafc', '#1e293b');
      }
    }

    // 2. Naruto Hand Sign sequence (Tiger -> Snake -> Cross-Finger Kage Bunshin Seal)
    if ((anySelf.magpieCastT ?? 0) > 0) {
      anySelf.magpieCastT = Math.max(0, anySelf.magpieCastT - dt);
      anySelf.magpieVx = 0;
      anySelf.magpieVy = 0;
      if (anySelf.magpieCastT <= 0 && anySelf.magpiePendingClone) {
        anySelf.magpiePendingClone = false;
        // Spawn 3 Shadow Clones in 3 puffs of white ninja smoke!
        const offsets = [-56, 0, 56];
        for (let i = 0; i < 3; i++) {
          const sx = Phaser.Math.Clamp(this.img.x + offsets[i], 130, W - 130);
          const sy = this.img.y;
          const assignedPred = livingPreds.length > 0 ? livingPreds[i % livingPreds.length] : undefined;
          const patrolTx = Phaser.Math.Between(180, W - 180);
          const goalX = assignedPred ? assignedPred.spr.x : patrolTx;
          clones[i].active = true;
          clones[i].x = sx;
          clones[i].y = sy;
          clones[i].vx = 0;
          clones[i].vy = 0;
          clones[i].dir = goalX >= sx ? 1 : -1;
          clones[i].timer = 4.2 + i * 0.25;
          clones[i].delayT = i * 0.14; // Staggered 1-2-3 ninja rush!
          clones[i].smokePoofT = 0.55;
          clones[i].targetPred = assignedPred;
          clones[i].patrolTx = patrolTx;
          this.scene.burst(sx, sy - 10, 0xf8fafc, 18);
          this.scene.burst(sx, sy - 10, 0x38bdf8, 8);
        }
        this.scene.floatText(
          this.img.x,
          this.img.y - 42,
          '💨🥷 SHADOW CLONE JUTSU! (x3)',
          '#38bdf8',
          '#0f172a'
        );
      }
      return;
    }

    // 3. Grimm's Real Monkey + Shinobi Movement:
    //    - 'run': Naruto-runs along the meadow ground (y = 616) with arms swept straight behind his back!
    //    - 'jump': Fast parabolic monkey leap onto a tree branch (or back to the ground) — NEVER slow-gliding in air!
    //    - 'perch': Perched on a tree branch, scampering briefly before leaping to another branch or ground!
    const state: 'run' | 'jump' | 'perch' = anySelf.magpieState ?? 'run';

    if (state === 'jump') {
      anySelf.magpieJumpT = (anySelf.magpieJumpT ?? 0) + dt;
      const dur = anySelf.magpieJumpDur || 0.44;
      const u = Math.min(1, anySelf.magpieJumpT / dur);
      anySelf.magpieJumpProgress = u;
      const fromX = anySelf.magpieFromX ?? this.img.x;
      const fromY = anySelf.magpieFromY ?? this.img.y;
      const toX = anySelf.magpieToX ?? this.tx;
      const toY = anySelf.magpieToY ?? groundY;
      const arcH = Math.min(135, Math.max(55, Math.abs(toX - fromX) * 0.32));

      const prevX = this.img.x;
      const prevY = this.img.y;
      this.img.x = Phaser.Math.Linear(fromX, toX, u);
      this.img.y = Phaser.Math.Linear(fromY, toY, u) - 4 * arcH * u * (1 - u);
      anySelf.magpieVx = (this.img.x - prevX) / Math.max(0.001, dt);
      anySelf.magpieVy = (this.img.y - prevY) / Math.max(0.001, dt);
      if (toX >= fromX) this.img.setFlipX(false);
      else this.img.setFlipX(true);

      if (u >= 1) {
        this.img.x = toX;
        this.img.y = toY;
        anySelf.magpieJumpProgress = 0;
        if (toY >= groundY - 5) {
          anySelf.magpieState = 'run';
          this.tx = Phaser.Math.Between(180, W - 180);
          this.scene.burst(toX, groundY - 4, 0xd6d3d1, 5);
        } else {
          anySelf.magpieState = 'perch';
          anySelf.magpieBranchBaseX = toX;
          anySelf.magpieBranchY = toY;
          anySelf.magpiePerchTimer = Phaser.Math.FloatBetween(1.8, 3.0);
          this.scene.burst(toX, toY, 0x4ade80, 5); // rustle leaves on landing!
        }
      }
      return;
    }

    if (state === 'perch') {
      // Sitting / scampering along the wooden tree branch
      const baseX = anySelf.magpieBranchBaseX ?? this.img.x;
      const branchY = anySelf.magpieBranchY ?? this.img.y;
      this.img.y = branchY;
      anySelf.magpieVx = 0;
      anySelf.magpieVy = 0;

      anySelf.magpiePerchTimer = (anySelf.magpiePerchTimer ?? 2.2) - dt;
      if (anySelf.magpiePerchTimer <= 0) {
        // Leap either to another tree branch or down to the ground to Naruto-run!
        const branchSpots = this.scene.spots.filter(
          (s) => s.y >= 190 && s.y <= 490 && Math.hypot(s.x - baseX, s.y - branchY) > 60
        );
        const jumpToBranch = branchSpots.length > 0 && Math.random() < 0.45;
        const pick = jumpToBranch ? Phaser.Utils.Array.GetRandom(branchSpots) : undefined;
        anySelf.magpieFromX = this.img.x;
        anySelf.magpieFromY = this.img.y;
        anySelf.magpieToX = pick
          ? Phaser.Math.Clamp(pick.x + Phaser.Math.Between(-34, 34), 130, W - 130)
          : Phaser.Math.Between(180, W - 180);
        anySelf.magpieToY = pick ? pick.y - 6 : groundY;
        anySelf.magpieJumpT = 0;
        anySelf.magpieJumpDur = Phaser.Math.Clamp(
          Math.hypot(anySelf.magpieToX - anySelf.magpieFromX, anySelf.magpieToY - anySelf.magpieFromY) / 310,
          0.65,
          1.0
        );
        anySelf.magpieState = 'jump';
        return;
      }
    } else {
      // 'run' state: NARUTO RUN along the meadow floor with hands swept straight behind his back!
      this.img.y = groundY;
      const runSpeed = 235;
      const dx = this.tx - this.img.x;
      if (Math.abs(dx) > 12) {
        const dir = Math.sign(dx);
        anySelf.magpieVx = dir * runSpeed;
        anySelf.magpieVy = 0;
        this.img.x += anySelf.magpieVx * dt;
        this.img.setFlipX(dir < 0);
      } else {
        // Reached ground waypoint: either leap up onto a tree branch or pick a new Naruto-run target!
        const branchSpots = this.scene.spots.filter(
          (s) => s.y >= 210 && s.y <= 490 && Math.abs(s.x - this.img.x) < 280
        );
        if (branchSpots.length > 0 && Math.random() < 0.52) {
          const pick = Phaser.Utils.Array.GetRandom(branchSpots);
          anySelf.magpieFromX = this.img.x;
          anySelf.magpieFromY = groundY;
          anySelf.magpieToX = Phaser.Math.Clamp(pick.x + Phaser.Math.Between(-34, 34), 130, W - 130);
          anySelf.magpieToY = pick.y - 6;
          anySelf.magpieJumpT = 0;
          anySelf.magpieJumpDur = Phaser.Math.Clamp(
            Math.hypot(anySelf.magpieToX - anySelf.magpieFromX, anySelf.magpieToY - anySelf.magpieFromY) / 310,
            0.65,
            1.0
          );
          anySelf.magpieState = 'jump';
          return;
        } else {
          this.tx = Phaser.Math.Between(180, W - 180);
        }
      }
    }

    // 4. Shadow Clone Jutsu Cooldown
    if (!anyCloneActive) {
      this.timer -= dt * (livingPreds.length > 0 ? 2.2 : 1.0);
      if (this.timer <= 0) {
        this.timer = 11.5;
        anySelf.magpieCastDuration = 1.25;
        anySelf.magpieCastT = 1.25;
        anySelf.magpiePendingClone = true;
        this.scene.burst(this.img.x, this.img.y - 14, 0x38bdf8, 12);
        this.scene.floatText(
          this.img.x,
          this.img.y - 40,
          '🐵🥷🙌 TIGER • SNAKE • RAM!',
          '#38bdf8',
          '#0f172a'
        );
      }
    }
  }

  private updateSnail(dt: number, t: number) {
    // Mossy creeps along the meadow floor with steady peristaltic movement
    const speed = this.scene.chronoSlowMoActive ? 22 : 16;
    this.img.x += this.dir * speed * dt;
    this.img.y = this.baseY;

    // Turn around at meadow boundaries
    if (this.img.x > W - 110) {
      this.img.x = W - 110;
      this.dir = -1;
      this.img.setFlipX(true);
    } else if (this.img.x < 110) {
      this.img.x = 110;
      this.dir = 1;
      this.img.setFlipX(false);
    }

    // Leave temporal slime puddles on the ground
    if (Math.random() < 0.14) {
      this.scene.addChronoSlime(this.img.x, this.img.y - 2);
    }

    // Chrono Timer handling & Predator Sensing Radius
    const SNAIL_DANGER_RADIUS = 220;
    const snailX = this.img.x;
    const snailY = this.img.y;
    const predatorNearby = this.scene.predators.some((p) => {
      if (p.dying || p.gone) return false;
      return Phaser.Math.Distance.Between(snailX, snailY, p.spr.x, p.spr.y) <= SNAIL_DANGER_RADIUS;
    });

    if (predatorNearby) {
      if (!this.scene.chronoSlowMoActive) {
        this.scene.triggerChronoSlowMo(snailX, snailY - 12);
        this.scene.floatText(snailX, snailY - 45, '⚠️ PREDATOR IN RADIUS! TIME SLOWED!', '#ef4444', '#450a0a');
      }
      // Stays locked active while predator remains within the snail's radius!
      const chronoDur = this.scene.hasSynergy('chrono_alchemy') ? 3.3 : 1.8;
      this.scene.chronoSlowMoTimer = Math.max(this.scene.chronoSlowMoTimer, chronoDur);
    }
  }

  private updateMole(dt: number, t: number) {
    const anySelf = this as any;
    anySelf.moleThrowT = Math.max(0, (anySelf.moleThrowT ?? 0) - dt);
    if ((anySelf.moleBurrowT ?? 0) > 0) {
      anySelf.moleBurrowT -= dt;
      if (anySelf.moleBurrowT <= 0) {
        this.img.x = Phaser.Math.Between(180, W - 180);
        this.dir = this.img.x < W / 2 ? 1 : -1;
        this.img.setFlipX(this.dir < 0);
        this.scene.burst(this.img.x, this.img.y - 6, 0x78553a, 8);
      }
      return;
    }

    anySelf.moleIdleBurrowT = (anySelf.moleIdleBurrowT ?? 4.5) - dt;

    const hasEnemy = this.scene.predators.some(
      (pr) => !pr.dying && !pr.gone && !(pr.kind === 'vulture' && pr.vultureState === 'dormant')
    );
    if (!hasEnemy) {
      // Wait quietly in burrow until an enemy appears, burrowing to fresh spots every few seconds
      if (this.timer < 1.5) this.timer = 1.5;
      if (anySelf.moleIdleBurrowT <= 0) {
        anySelf.moleIdleBurrowT = Phaser.Math.FloatBetween(3.5, 5.5);
        anySelf.moleBurrowT = 0.85;
        this.scene.burst(this.img.x, this.img.y - 6, 0x78553a, 6);
      }
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 10;
      anySelf.moleThrowT = 0.75;
      anySelf.moleBurrowQueued = true;
      anySelf.moleIdleBurrowT = Phaser.Math.FloatBetween(3.5, 5.5);
      this.scene.throwPinecone(this.img.x, this.img.y - 24);
      this.scene.burst(this.img.x, this.img.y - 10, 0xfbbf24, 6);
    } else if ((anySelf.moleBurrowQueued || anySelf.moleIdleBurrowT <= 0) && (anySelf.moleThrowT ?? 0) <= 0) {
      anySelf.moleBurrowQueued = false;
      anySelf.moleIdleBurrowT = Phaser.Math.FloatBetween(3.5, 5.5);
      anySelf.moleBurrowT = 0.85;
      this.scene.burst(this.img.x, this.img.y - 6, 0x78553a, 6);
    }
  }

  private updateHound(dt: number, t: number) {
    const anySelf = this as any;
    anySelf.houndBarkT = Math.max(0, (anySelf.houndBarkT ?? 0) - dt);
    anySelf.houndAttackT = Math.max(0, (anySelf.houndAttackT ?? 0) - dt);
    anySelf.houndAttackCd = Math.max(0, (anySelf.houndAttackCd ?? 0) - dt);
    anySelf.houndHerdCd = Math.max(0, (anySelf.houndHerdCd ?? 0) - dt);
    anySelf.houndWallPitch = 0;

    const p = this.scene.nearestPredator(this.img.x, this.img.y);
    const groundY = 616;

    // 1A. Running 2 distinct steps up a tree trunk before kicking off backward!
    if (anySelf.houndTreeRun) {
      anySelf.houndTreeStep = anySelf.houndTreeStep ?? 0;
      anySelf.houndStepPause = Math.max(0, (anySelf.houndStepPause ?? 0) - dt);
      anySelf.houndWallPitch = 1.15;

      if (anySelf.houndStepPause <= 0) {
        const climbSpeed = 240;
        this.img.y = Math.max(506, this.img.y - climbSpeed * dt);
        if (anySelf.houndTreeStep === 0 && this.img.y <= 562) {
          anySelf.houndTreeStep = 1;
          anySelf.houndStepPause = 0.09;
          this.scene.burst(this.img.x, this.img.y, 0x92400e, 5);
        } else if (anySelf.houndTreeStep === 1 && this.img.y <= 508) {
          anySelf.houndTreeStep = 2;
          anySelf.houndStepPause = 0.08;
          this.scene.burst(this.img.x, this.img.y, 0x92400e, 6);
        }
      }

      if (anySelf.houndTreeStep >= 2 && anySelf.houndStepPause <= 0) {
        // Kick off backward from the tree trunk toward the predator (lower, punchier arc)!
        anySelf.houndTreeRun = false;
        anySelf.houndTreeStep = 0;
        anySelf.houndWallPitch = 0;
        anySelf.houndLeaping = true;
        anySelf.houndHitDone = false;
        anySelf.houndAttackT = 0.50;
        const kickTargetX = p ? Phaser.Math.Clamp(p.spr.x, 110, W - 110) : this.img.x + (anySelf.houndKickDir ?? 1) * 180;
        const kickTargetY = p ? Phaser.Math.Clamp(p.spr.y, 440, 540) : 480;
        const tFlight = 0.36;
        const GRAVITY = 1050;
        anySelf.houndVx = Phaser.Math.Clamp((kickTargetX - this.img.x) / tFlight, -390, 390);
        anySelf.houndVy = Math.max(-420, (kickTargetY - this.img.y - 0.5 * GRAVITY * tFlight * tFlight) / tFlight);
        this.dir = anySelf.houndVx >= 0 ? 1 : -1;
        this.img.setFlipX(this.dir < 0);
        this.scene.burst(this.img.x, this.img.y, 0xfbbf24, 8);
      }
      return;
    }

    // 1B. Mid-air Intercept / Back-Kick Leap Physics!
    if (anySelf.houndLeaping) {
      const GRAVITY = 1050;
      anySelf.houndVy = (anySelf.houndVy ?? 0) + GRAVITY * dt;
      this.img.x = Phaser.Math.Clamp(this.img.x + (anySelf.houndVx ?? 0) * dt, 90, W - 90);
      this.img.y += anySelf.houndVy * dt;

      if (!anySelf.houndHitDone) {
        for (const pred of this.scene.predators) {
          if (pred.dying || pred.gone) continue;
          if (pred.kind === 'vulture' && pred.vultureState === 'dormant') continue;
          if (Math.hypot(pred.spr.x - this.img.x, pred.spr.y - (this.img.y - 20)) < 68) {
            anySelf.houndHitDone = true;
            anySelf.houndAttackT = 0.35;
            pred.hit(7, this.img.x, this.img.y);
            pred.stun = Math.max(pred.stun ?? 0, 1.4);
            (pred as any).kx = (pred.spr.x >= this.img.x ? 1 : -1) * 165;
            (pred as any).ky = -260;
            this.scene.burst(pred.spr.x, pred.spr.y, 0xf97316, 12);
            this.scene.floatText(this.img.x, this.img.y - 44, '🐾 CHOMP! -7', '#ef4444', '#450a0a');
            break;
          }
        }
      }

      if (this.img.y >= groundY) {
        this.img.y = groundY;
        anySelf.houndLeaping = false;
        anySelf.houndVx = 0;
        anySelf.houndVy = 0;
        this.scene.burst(this.img.x, groundY - 4, 0xd6d3d1, 5);
      }
      return;
    }

    // 2. Attack triggers:
    //    (a) Low ground hop (natural height: capped at -520 vy)
    if (p && p.spr.y > 450 && Math.abs(p.spr.x - this.img.x) < 170 && anySelf.houndAttackCd <= 0) {
      anySelf.houndAttackCd = 2.4;
      anySelf.houndAttackT = 0.42;
      anySelf.houndLeaping = true;
      anySelf.houndHitDone = false;
      const tFlight = 0.30;
      const GRAVITY = 1050;
      const targetY = Math.max(485, p.spr.y + 12);
      anySelf.houndVx = Phaser.Math.Clamp((p.spr.x - this.img.x) / tFlight, -360, 360);
      anySelf.houndVy = Math.max(-520, (targetY - this.img.y - 0.5 * GRAVITY * tFlight * tFlight) / tFlight);
      this.dir = p.spr.x >= this.img.x ? 1 : -1;
      this.img.setFlipX(this.dir < 0);
      this.scene.burst(this.img.x, groundY - 6, 0xfbbf24, 6);
      return;
    }

    //    (b) Tree-Run + Back-Kick: if predator is near a tree, sprint to the trunk, run up it, and kick off backward!
    const trees = this.scene.currentLayout?.trees ?? [];
    if (p && p.spr.y > 250 && anySelf.houndAttackCd <= 0 && trees.length > 0) {
      let bestTree: any = null;
      let bestDist = Infinity;
      for (const tr of trees) {
        const d = Math.abs(p.spr.x - tr.trunkX);
        if (d < 340 && d < bestDist) {
          bestDist = d;
          bestTree = tr;
        }
      }
      if (bestTree) {
        const kickDir = p.spr.x >= bestTree.trunkX ? 1 : -1;
        const mountX = bestTree.trunkX + kickDir * 14;
        if (Math.abs(this.img.x - mountX) < 18) {
          anySelf.houndAttackCd = 3.2;
          anySelf.houndTreeRun = true;
          anySelf.houndTreeStep = 0;
          anySelf.houndStepPause = 0;
          anySelf.houndKickDir = kickDir;
          this.dir = -kickDir; // face into the trunk while running up it!
          this.img.setFlipX(this.dir < 0);
          return;
        }
        this.walk(mountX, 175, dt, t);
        return;
      }
    }

    // 3. Shadow the nearest predator from below in alert guard stance (or patrol calmly when clear)
    const spd = p ? 155 : 48;
    if (p && anySelf.houndBarkT <= 0) {
      this.tx = Phaser.Math.Clamp(p.spr.x, 120, W - 120);
    }
    if (anySelf.houndBarkT <= 0) {
      this.walk(this.tx, spd, dt, t);
      if (!p && Math.abs(this.img.x - this.tx) < 10) {
        this.tx = Phaser.Math.Between(150, W - 150);
      }
    }

    // 4. Shepherd Whistle-Herd: sweep a golden bark wave & pull exposed birds into a tight safe flock opposite the predator!
    if (p && anySelf.houndHerdCd <= 0) {
      const exposed = this.scene.birds.filter(
        (b) => !b.dead && !b.hidden && b.state !== 'tumble' && b.state !== 'tangled'
      );
      if (exposed.length > 0) {
        anySelf.houndHerdCd = 3.6;
        anySelf.houndBarkT = 0.65;
        const safeZoneX = p.spr.x < W / 2 ? W - 220 : 220;
        const safeZoneY = 175;

        // Visible golden bark wave sweeping toward the flock
        const wave = this.scene.add.circle(this.img.x, this.img.y - 26, 22, 0x000000, 0).setStrokeStyle(4, 0xfbbf24, 0.9).setDepth(16);
        this.scene.tweens.add({
          targets: wave,
          scale: 16,
          alpha: 0,
          duration: 550,
          ease: 'Cubic.easeOut',
          onComplete: () => wave.destroy(),
        });

        for (let i = 0; i < exposed.length; i++) {
          const b = exposed[i];
          b.leaveSpot();
          b.state = 'wander';
          const angle = (i / Math.max(1, exposed.length)) * Math.PI * 2;
          const r = exposed.length > 1 ? 45 : 0;
          b.tx = Phaser.Math.Clamp(safeZoneX + Math.cos(angle) * r, 110, W - 110);
          b.ty = Phaser.Math.Clamp(safeZoneY + Math.sin(angle) * (r * 0.6), 95, 260);
          (b as any).herdedUntil = this.scene.time.now + 2000;
          (b as any).guardProtectedUntil = this.scene.time.now + 3600;
          this.scene.burst(b.spr.x, b.spr.y, 0xfef08a, 4);
        }
        this.dir = safeZoneX >= this.img.x ? 1 : -1;
        this.img.setFlipX(this.dir < 0);
        this.scene.floatText(this.img.x, this.img.y - 44, '🐕 HERD TO SAFETY!', '#fbbf24', '#78350f');
      }
    }

    // 5. Big stun & repel bark on 6s cooldown
    if (p && this.pause <= 0) {
      this.pause = 6;
      anySelf.houndBarkT = 0.9;
      this.dir = p.spr.x >= this.img.x ? 1 : -1;
      this.img.setFlipX(this.dir < 0);
      this.scene.barkAllPredators();
      for (const pred of this.scene.predators) {
        if (pred.dying || pred.gone) continue;
        const pushDir = pred.spr.x >= this.img.x ? 1 : -1;
        pred.spr.x = Phaser.Math.Clamp(pred.spr.x + pushDir * 65, 80, W - 80);
        pred.spr.y = Math.max(100, pred.spr.y - 45);
      }
      this.scene.floatText(this.img.x, this.img.y - 60, 'WOOF! Stunned Predators!', '#f59e0b', '#78350f');
    } else if (this.pause > 0) {
      this.pause -= dt;
    }
  }

  private updateOwl(dt: number, t: number) {
    const anySelf = this as any;
    this.img.y = this.img.y + Math.sin(t * 0.003) * 0.05;

    const p = this.scene.nearestPredator(this.img.x, this.img.y);
    if (p) {
      this.dir = p.spr.x >= this.img.x ? 1 : -1;
      this.img.setFlipX(this.dir < 0);
    } else {
      anySelf.owlScanT = (anySelf.owlScanT ?? 3.0) - dt;
      if (anySelf.owlScanT <= 0) {
        anySelf.owlScanT = 3.2;
        this.dir = -this.dir;
        this.img.setFlipX(this.dir < 0);
      }
    }

    const alert = this.scene.waveWarning || !!p;
    anySelf.owlRadarT = (anySelf.owlRadarT ?? 1.8) - dt;
    if (anySelf.owlRadarT <= 0) {
      anySelf.owlRadarT = alert ? 2.0 : 5.0;
      const ringColor = this.scene.waveWarning ? 0xfbbf24 : 0x38bdf8;
      const ring = this.scene.add.circle(this.img.x, this.img.y, 16, 0x000000, 0).setStrokeStyle(3, ringColor, 0.85).setDepth(16);
      this.scene.tweens.add({
        targets: ring,
        scale: alert ? 12 : 6,
        alpha: 0,
        duration: 750,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }
  }

  private updateFrog(dt: number, t: number) {
    const anySelf = this as any;
    if (anySelf.frogBusy) return;

    const perchY: number = anySelf.frogPerchY ?? this.baseY;
    const p = this.scene.nearestPredator(this.img.x, this.img.y);
    const inFrogRange = p && Math.hypot(p.spr.x - this.img.x, p.spr.y - this.img.y) < 380;
    if (p && inFrogRange && !(p.kind === 'vulture' && p.vultureState === 'dormant') && this.pause <= 0) {
      this.pause = 5.0;
      anySelf.frogBusy = true;
      const startX = this.img.x;
      const targetX = Phaser.Math.Clamp(p.spr.x, 80, W - 80);
      const dir = targetX >= startX ? 1 : -1;
      const jumpX = Phaser.Math.Clamp(startX + dir * Math.min(75, Math.abs(targetX - startX) * 0.35), 100, W - 100);
      const apexY = Math.max(95, perchY - 95);

      anySelf.frogDir = dir;
      anySelf.frogState = 'crouch';
      this.img.setFlipX(dir < 0);

      // 1. Crouch to load spring legs
      this.scene.tweens.add({
        targets: this.img,
        scaleY: this.baseScaleY * 0.6,
        scaleX: this.baseScaleX * 1.3,
        duration: 85,
        yoyo: true,
        onComplete: () => {
          // 2. Leap high into the air!
          anySelf.frogState = 'leap';
          this.scene.tweens.add({
            targets: this.img,
            x: jumpX,
            y: apexY,
            scaleY: this.baseScaleY * 1.25,
            scaleX: this.baseScaleX * 0.82,
            duration: 190,
            ease: 'Quad.easeOut',
            onComplete: () => {
              // 3. Snap out elastic pink tongue mid-air!
              const curTx = Phaser.Math.Clamp(p.spr.x, 80, W - 80);
              const curTy = Phaser.Math.Clamp(p.spr.y, 80, this.baseY - 15);
              anySelf.frogDir = curTx >= this.img.x ? 1 : -1;
              anySelf.frogTongueTx = curTx;
              anySelf.frogTongueTy = curTy;
              anySelf.frogTongueExt = 0;
              anySelf.frogState = 'tongue';
              this.img.setFlipX(anySelf.frogDir < 0);

              this.scene.tweens.add({
                targets: anySelf,
                frogTongueExt: 1,
                duration: 110,
                ease: 'Back.easeOut',
                onComplete: () => {
                  if (!p.dying && !p.gone && !(p.kind === 'vulture' && p.vultureState === 'dormant')) {
                    const hitX = p.spr.x;
                    const hitY = p.spr.y;
                    const frogDmg = Math.max(3, Math.round(3 * (this.scene.hasSynergy('tactical_recon') ? 1.35 : 1) * this.scene.getPetDamageMult()));
                    p.hit(frogDmg, this.img.x, this.img.y);

                    // Pure physical knockback + gravity fall (no stun):
                    // Spiders, snakes, cats, weasels, and active Titan Scarabs pop off & fall to the ground!
                    // Aerial predators get blasted back into the upper sky!
                    const kbDir = hitX >= this.img.x ? 1 : -1;
                    const anyP = p as any;
                    anyP.frogKnockVx = kbDir * 170;
                    const isFlyer = p.kind === 'hawk' || p.kind === 'bat' || p.kind === 'crow' || p.kind === 'wyvern';
                    if (isFlyer) {
                      anyP.frogKnockVy = -380;
                      anyP.frogFallT = 0.48;
                    } else {
                      anyP.frogKnockVy = -160;
                      anyP.frogFallT = 0.85;
                      if (p.kind === 'spider') {
                        anyP.spiderState = 'ground_scuttle';
                        anyP.spiderClimbPitch = 0;
                        anyP.silkLine?.clear();
                      }
                      if (p.kind === 'snake') {
                        anyP.snakeState = 'slither';
                      }
                      if (p.kind === 'cat') {
                        anyP.catLeaping = false;
                        anyP.catState = 'patrol';
                        anyP.catJumpCool = 1.2;
                      }
                      if (p.kind === 'glutton') anyP.bearClimbingTree = false;
                      if (p.kind === 'weasel') anyP.weaselState = 'patrol';
                    }

                    // Punch shockwave ring + burst particles
                    const ring = this.scene.add.circle(hitX, hitY, 16, 0xfb7185, 0).setDepth(22);
                    ring.setStrokeStyle(3, 0xfb7185, 0.9);
                    this.scene.tweens.add({
                      targets: ring,
                      scaleX: 2.2,
                      scaleY: 2.2,
                      alpha: 0,
                      duration: 220,
                      ease: 'Quad.easeOut',
                      onComplete: () => ring.destroy(),
                    });
                    this.scene.burst(hitX, hitY, 0xfb7185, 10);
                    this.scene.burst(hitX, hitY, 0x4ade80, 6);
                    this.scene.floatText(hitX, hitY - 22, '💥 TONGUE PUNCH! -3', '#fb7185', '#4c0519');
                  }

                  // Retract tongue & fall back to grass
                  this.scene.tweens.add({
                    targets: anySelf,
                    frogTongueExt: 0,
                    duration: 120,
                    ease: 'Quad.easeIn',
                    onComplete: () => {
                      // Smooth ballistic descent back to perch + cushioned landing squash
                      anySelf.frogTongueExt = 0;
                      anySelf.frogState = 'leap';
                      const fallStartX = this.img.x;
                      const fallStartY = this.img.y;
                      const landX = Phaser.Math.Clamp(jumpX + dir * 35, 110, W - 110);
                      const landY = perchY;
                      this.scene.tweens.addCounter({
                        from: 0,
                        to: 1,
                        duration: 220,
                        onUpdate: (tw) => {
                          const u = tw.getValue() ?? 0;
                          this.img.x = Phaser.Math.Linear(fallStartX, landX, u);
                          this.img.y = Phaser.Math.Linear(fallStartY, landY, u * u);
                        },
                        onComplete: () => {
                          this.img.x = landX;
                          this.img.y = landY;
                          anySelf.frogPerchY = landY;
                          this.img.setScale(this.baseScaleX, this.baseScaleY);
                          this.scene.burst(this.img.x, landY, 0x86efac, 4);
                          anySelf.frogState = 'land';
                          this.scene.time.delayedCall(115, () => {
                            anySelf.frogState = 'idle';
                            anySelf.frogBusy = false;
                          });
                        },
                      });
                    },
                  });
                },
              });
            },
          });
        },
      });
    } else if (this.pause > 0) {
      this.pause -= dt;
      anySelf.frogState = 'idle';
      // Throat pouch ribbit breathing
      this.img.scaleX = this.baseScaleX * (1 + Math.sin(t * 0.008) * 0.04);
      this.img.scaleY = this.baseScaleY * (1 + Math.sin(t * 0.008) * 0.06);
    } else {
      // Idle periodic hop: smooth parabolic arc onto nearby tree branches or mossy ground!
      this.pause = 2.4 + Math.random() * 2.2;
      anySelf.frogBusy = true;
      const branchSpots = (this.scene.spots ?? []).filter(
        (s) => !s.nest && s.y >= 160 && s.y <= this.baseY - 40 && Math.hypot(s.x - this.img.x, s.y - perchY) < 280
      );
      let hopX = Phaser.Math.Clamp(
        this.img.x + Phaser.Math.Between(65, 140) * (Math.random() < 0.5 ? -1 : 1),
        120,
        W - 120
      );
      let hopY = this.baseY;
      if (branchSpots.length > 0 && (perchY >= this.baseY - 10 ? Math.random() < 0.65 : Math.random() < 0.72)) {
        const pick = branchSpots[Math.floor(Math.random() * branchSpots.length)];
        hopX = pick.x + Phaser.Math.Between(-12, 12);
        hopY = pick.y - 6;
      } else if (perchY < this.baseY - 10) {
        hopX = Phaser.Math.Clamp(this.img.x + Phaser.Math.Between(-120, 120), 120, W - 120);
        hopY = this.baseY;
      }
      const startX = this.img.x;
      const startY = this.img.y;
      const hopDist = Math.hypot(hopX - startX, hopY - startY);
      const hopDir = hopX < startX ? -1 : 1;
      const arcH = Phaser.Math.Clamp(42 + hopDist * 0.22 + Math.max(0, startY - hopY) * 0.22, 42, 105);
      const leapDur = Math.round(Phaser.Math.Clamp(320 + hopDist * 0.65, 320, 480));

      anySelf.frogDir = hopDir;
      anySelf.frogState = 'crouch';
      this.img.setFlipX(hopDir < 0);
      this.scene.time.delayedCall(125, () => {
        anySelf.frogState = 'leap';
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: leapDur,
          onUpdate: (tw) => {
            const u = tw.getValue() ?? 0;
            this.img.x = Phaser.Math.Linear(startX, hopX, u);
            this.img.y = Phaser.Math.Linear(startY, hopY, u) - 4 * arcH * u * (1 - u);
          },
          onComplete: () => {
            this.img.x = hopX;
            this.img.y = hopY;
            anySelf.frogPerchY = hopY;
            this.img.setScale(this.baseScaleX, this.baseScaleY);
            this.scene.burst(hopX, hopY, 0x86efac, 4);
            anySelf.frogState = 'land';
            this.scene.time.delayedCall(115, () => {
              anySelf.frogState = 'idle';
              anySelf.frogBusy = false;
            });
          },
        });
      });
    }
  }

  private updateHummingbird(dt: number, t: number) {
    const anySelf = this as any;
    if ((anySelf.blowingT ?? 0) > 0) anySelf.blowingT -= dt;
    // Seek the lowest falling seed that isn't already rising in an updraft
    let targetFood: any = undefined;
    let bestY = -1;
    for (const f of this.scene.foods) {
      if (!f.landed && !f.eaten && ((f as any).updraftT ?? 0) <= 0 && f.img.y > 170) {
        if (f.img.y > bestY) {
          bestY = f.img.y;
          targetFood = f;
        }
      }
    }

    if (targetFood) {
      const tx = targetFood.img.x;
      const ty = Math.min(545, targetFood.img.y + 34);
      const dx = tx - this.img.x;
      const dy = ty - this.img.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 4) {
        this.dir = dx >= 0 ? 1 : -1;
        this.img.setFlipX(this.dir < 0);
      }
      if (dist > 6) {
        const speed = 380;
        const step = Math.min(dist, speed * dt);
        this.img.x += (dx / dist) * step;
        this.img.y += (dy / dist) * step;
      }
      if (Phaser.Math.Distance.Between(this.img.x, this.img.y, targetFood.img.x, targetFood.img.y) < 62) {
        (targetFood as any).updraftT = 0.78;
        anySelf.blowingT = 0.55;
        const gust = this.scene.add.circle(targetFood.img.x, targetFood.img.y + 10, 12, 0x34d399, 0).setDepth(20);
        gust.setStrokeStyle(3, 0x6ee7b7, 0.85);
        this.scene.tweens.add({
          targets: gust,
          y: targetFood.img.y - 36,
          scaleX: 2.2,
          scaleY: 1.4,
          alpha: 0,
          duration: 280,
          ease: 'Quad.easeOut',
          onComplete: () => gust.destroy(),
        });
        this.scene.burst(targetFood.img.x, targetFood.img.y + 8, 0x6ee7b7, 6);
      }
    } else {
      // Real hummingbird behavior: rapid straight-line darts + dead-still hovering!
      if ((anySelf.hummerHoverT ?? 0) > 0) {
        anySelf.hummerHoverT -= dt;
        // Micro-hover stabilization bob
        this.img.y += Math.sin(t * 0.012) * 8 * dt;
      } else {
        if (anySelf.hummerTx === undefined || anySelf.hummerTy === undefined) {
          // Pick a flower/canopy hover spot
          const dipToFlower = Math.random() < 0.38;
          anySelf.hummerTx = Phaser.Math.Between(140, W - 140);
          anySelf.hummerTy = dipToFlower ? Phaser.Math.Between(525, 575) : Phaser.Math.Between(190, 420);
        }
        const dx = anySelf.hummerTx - this.img.x;
        const dy = anySelf.hummerTy - this.img.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 4) {
          this.dir = dx >= 0 ? 1 : -1;
          this.img.setFlipX(this.dir < 0);
        }
        if (dist <= 10) {
          this.img.x = anySelf.hummerTx;
          this.img.y = anySelf.hummerTy;
          anySelf.hummerTx = undefined;
          anySelf.hummerTy = undefined;
          anySelf.hummerHoverT = 0.9 + Math.random() * 1.3;
        } else {
          // Zip rapidly to the next spot and brake sharply
          const dartSpeed = Math.min(620, Math.max(180, dist * 5.2));
          const step = Math.min(dist, dartSpeed * dt);
          this.img.x += (dx / dist) * step;
          this.img.y += (dy / dist) * step;
        }
      }
    }
  }

  private updateFirefly(dt: number, t: number) {
    const anySelf = this as any;
    if ((anySelf.chargingT ?? 0) > 0) anySelf.chargingT -= dt;

    if (!anySelf.fireflyInit) {
      anySelf.fireflyInit = true;
      this.timer = 0.8;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 10.0;
      const unshielded = this.scene.birds.filter((bd) => !bd.dead && !(bd as any).hidden && !(bd as any).fireflyShield);
      if (unshielded.length > 0) {
        anySelf.chargingT = 1.2;
        const pulseRing = this.scene.add.circle(this.img.x, this.img.y, 24, 0xfde047, 0.16).setDepth(14);
        pulseRing.setStrokeStyle(3, 0xfde047, 0.85);
        this.scene.tweens.add({
          targets: pulseRing,
          scaleX: 12,
          scaleY: 12,
          alpha: 0,
          duration: 550,
          ease: 'Quad.easeOut',
          onComplete: () => pulseRing.destroy(),
        });
        for (const b of unshielded) {
          const anyB = b as any;
          anyB.fireflyShield = true;
          anyB.fireflyShieldT = 4.5;
          if (!anyB.fireflyRing) {
            const ring = this.scene.add.circle(b.spr.x, b.spr.y, 26, 0xfde047, 0.12).setDepth(14);
            ring.setStrokeStyle(2.5, 0xfde047, 0.85);
            anyB.fireflyRing = ring;
          }
          this.scene.burst(b.spr.x, b.spr.y, 0xfde047, 8);
        }
        this.scene.floatText(this.img.x, this.img.y - 26, '✨ Canopy Light Shield!', '#fde047', '#78350f');
      }
    }

    // Roam gracefully all across the aviary canopy so his lantern illuminates the whole scene
    if (anySelf.fireflyTx === undefined || anySelf.fireflyTy === undefined) {
      anySelf.fireflyTx = Phaser.Math.Between(140, W - 140);
      anySelf.fireflyTy = Phaser.Math.Between(140, 500);
    }
    const dx = anySelf.fireflyTx - this.img.x;
    const dy = anySelf.fireflyTy - this.img.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24) {
      anySelf.fireflyTx = Phaser.Math.Between(140, W - 140);
      anySelf.fireflyTy = Phaser.Math.Between(140, 500);
    } else {
      const speed = 155;
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed + Math.sin(t * 0.006) * 32;
      this.img.x = Phaser.Math.Clamp(this.img.x + vx * dt, 100, W - 100);
      this.img.y = Phaser.Math.Clamp(this.img.y + vy * dt, 120, 520);
      if (Math.abs(vx) > 6) {
        this.dir = vx >= 0 ? 1 : -1;
        this.img.setFlipX(this.dir < 0);
      }
    }
  }

  private updateFerret(dt: number, t: number) {
    const anySelf = this as any;
    if (anySelf.ferretBusy) return;
    if ((anySelf.ferretCool ?? 0) > 0) anySelf.ferretCool -= dt;
    const perchY: number = anySelf.ferretPerchY ?? this.baseY;

    const p = this.scene.nearestPredator(this.img.x, this.img.y);
    if (p && !(p.kind === 'vulture' && p.vultureState === 'dormant')) {
      const dx = p.spr.x - this.img.x;
      const dy = p.spr.y - perchY;
      const horizDist = Math.abs(dx);
      const canReachFromPerch = horizDist <= 115 && Math.abs(dy) <= 135;

      if (!canReachFromPerch && perchY >= this.baseY - 10) {
        anySelf.ferretState = 'patrol';
        this.walk(p.spr.x, 200, dt, t);
      } else if (canReachFromPerch && (anySelf.ferretCool ?? 0) <= 0) {
        // Short agile pounce onto nearby predator (within 135px vertical reach)
        anySelf.ferretBusy = true;
        anySelf.ferretCool = 2.4;
        anySelf.ferretState = 'lunge';
        const targetX = Phaser.Math.Clamp(p.spr.x, 70, W - 70);
        const targetY = Phaser.Math.Clamp(p.spr.y + 10, Math.max(95, perchY - 135), this.baseY);
        this.dir = targetX >= this.img.x ? 1 : -1;
        anySelf.turnToDir = this.dir;
        this.img.setFlipX(this.dir < 0);

        this.scene.tweens.add({
          targets: this.img,
          x: targetX,
          y: targetY,
          duration: 210,
          ease: 'Quad.easeOut',
          onComplete: () => {
            anySelf.ferretState = 'bite';
            if (!p.dying && !p.gone && !(p.kind === 'vulture' && p.vultureState === 'dormant')) {
              const biteDmg = Math.max(3, Math.round(3 * (this.scene.hasSynergy('shadow_fang') ? 1.3 : 1) * this.scene.getPetDamageMult()));
              p.hit(biteDmg, this.img.x, this.img.y);
              this.scene.burst(p.spr.x, p.spr.y, 0xf97316, 8);
              this.scene.floatText(p.spr.x, p.spr.y - 22, `⚡ FANG BITE! -${biteDmg}`, '#f97316', '#7c2d12');
            }
            this.scene.time.delayedCall(140, () => {
              anySelf.ferretState = 'lunge';
              const landX = Phaser.Math.Clamp(targetX + (Math.random() < 0.5 ? -35 : 35), 90, W - 90);
              const landY = perchY;
              this.scene.tweens.add({
                targets: this.img,
                x: landX,
                y: landY,
                duration: 220,
                ease: 'Quad.easeIn',
                onComplete: () => {
                  this.img.y = landY;
                  anySelf.ferretPerchY = landY;
                  anySelf.ferretState = 'patrol';
                  anySelf.ferretBusy = false;
                },
              });
            });
          },
        });
      } else if (perchY >= this.baseY - 10) {
        anySelf.ferretState = 'patrol';
        this.walk(p.spr.x, 145, dt, t);
      }
    } else {
      anySelf.ferretState = 'patrol';
      if (perchY < this.baseY - 10) {
        // On a tree branch: pause briefly, then bound to a nearby branch or back to ground
        anySelf.ferretBranchWait = (anySelf.ferretBranchWait ?? 2.2) - dt;
        if (anySelf.ferretBranchWait <= 0) {
          anySelf.ferretBranchWait = 2.0 + Math.random() * 1.8;
          anySelf.ferretBusy = true;
          anySelf.ferretState = 'lunge';
          const branchSpots = (this.scene.spots ?? []).filter(
            (s) => s.y >= 160 && s.y <= this.baseY - 40 && Math.hypot(s.x - this.img.x, s.y - perchY) < 175 && Math.abs(s.y - perchY) < 120
          );
          const toBranch = branchSpots.length > 0 && Math.random() < 0.5;
          const pick = toBranch ? branchSpots[Math.floor(Math.random() * branchSpots.length)] : undefined;
          const destX = pick ? pick.x + Phaser.Math.Between(-14, 14) : Phaser.Math.Clamp(this.img.x + Phaser.Math.Between(-95, 95), 120, W - 120);
          const destY = pick ? pick.y - 4 : this.baseY;
          this.dir = destX >= this.img.x ? 1 : -1;
          anySelf.turnToDir = this.dir;
          this.img.setFlipX(this.dir < 0);
          this.scene.tweens.add({
            targets: this.img,
            x: destX,
            y: destY,
            duration: 360,
            ease: 'Quad.easeInOut',
            onComplete: () => {
              this.img.y = destY;
              anySelf.ferretPerchY = destY;
              anySelf.ferretState = 'patrol';
              anySelf.ferretBusy = false;
            },
          });
        }
      } else if (this.walk(this.tx, 72, dt, t)) {
        const step = Phaser.Math.Between(70, 160) * (Math.random() < 0.5 ? -1 : 1);
        this.tx = Phaser.Math.Clamp(this.img.x + step, 120, W - 120);
        // Chance to scramble up onto a low/nearby tree branch!
        const branchSpots = (this.scene.spots ?? []).filter(
          (s) => s.y >= 280 && s.y <= this.baseY - 40 && Math.hypot(s.x - this.img.x, s.y - this.baseY) < 185
        );
        if (branchSpots.length > 0 && Math.random() < 0.4) {
          const pick = branchSpots[Math.floor(Math.random() * branchSpots.length)];
          anySelf.ferretBusy = true;
          anySelf.ferretState = 'lunge';
          anySelf.ferretBranchWait = 2.0 + Math.random() * 1.8;
          this.dir = pick.x >= this.img.x ? 1 : -1;
          anySelf.turnToDir = this.dir;
          this.img.setFlipX(this.dir < 0);
          this.scene.tweens.add({
            targets: this.img,
            x: pick.x,
            y: pick.y - 4,
            duration: 360,
            ease: 'Quad.easeInOut',
            onComplete: () => {
              this.img.y = pick.y - 4;
              anySelf.ferretPerchY = pick.y - 4;
              anySelf.ferretState = 'patrol';
              anySelf.ferretBusy = false;
            },
          });
        }
      }
    }
  }

  private updateSquirrel(dt: number, t: number) {
    this.img.y = 612 + Math.sin(t * 0.004) * 0.8;
    this.timer -= dt;
    if (this.timer <= 0) {
      const p = this.scene.nearestPredator(this.img.x, this.img.y);
      if (p && !(p.kind === 'vulture' && p.vultureState === 'dormant')) {
        this.timer = 1.2;
        this.img.setFlipX(p.spr.x < this.img.x);
        this.scene.throwAcorn(this.img.x, this.img.y - 50, p);
      } else {
        this.timer = 0.5;
      }
    }
  }

  private updateHen(dt: number, t: number) {
    const anySelf = this as any;
    const sceneAny = this.scene as any;
    if ((anySelf.henLayAnimT ?? 0) > 0) {
      anySelf.henLayAnimT = Math.max(0, anySelf.henLayAnimT - dt);
    }

    if ((anySelf.henLayAnimT ?? 0) <= 0) {
      if (this.pause > 0) {
        this.pause -= dt;
      } else if (this.walk(this.tx, 36, dt, t)) {
        this.tx = Phaser.Math.Between(160, 860);
        this.pause = 0.8 + Math.random() * 1.4;
      }
    }

    // Active Golden Decoy Egg: forces ALL enemies on the stage to switch targets to the egg, then flash-detonates!
    if (anySelf.decoyEggActive) {
      anySelf.decoyEggTimer = (anySelf.decoyEggTimer ?? 0) - dt;
      const dx = anySelf.decoyEggX ?? this.img.x;
      const dy = anySelf.decoyEggY ?? 616;
      sceneAny.activeDecoyEgg = { x: dx, y: dy };

      if (Math.random() < 0.16) {
        this.scene.burst(dx + Phaser.Math.Between(-18, 18), dy - 18, 0xfde047, 1);
      }

      let triggerDetonate = false;
      for (const pr of this.scene.predators) {
        if (pr.dying || pr.gone || pr.stun > 0) continue;
        const dist = Phaser.Math.Distance.Between(pr.spr.x, pr.spr.y, dx, dy - 18);
        if (dist <= 65) {
          triggerDetonate = true;
          break;
        }
      }

      if (triggerDetonate || anySelf.decoyEggTimer <= 0) {
        anySelf.decoyEggActive = false;
        anySelf.decoyEggTimer = 0;
        sceneAny.activeDecoyEgg = undefined;

        let stunnedCount = 0;
        for (const pr of this.scene.predators) {
          if (pr.dying || pr.gone) continue;
          const dist = Phaser.Math.Distance.Between(pr.spr.x, pr.spr.y, dx, dy);
          if (dist <= 350) {
            pr.stun = Math.max(pr.stun, 3.5);
            pr.hit(5, dx, dy);
            stunnedCount++;
          }
        }

        this.scene.burst(dx, dy - 22, 0xfef08a, 24);
        this.scene.burst(dx, dy - 22, 0xf59e0b, 18);
        if (stunnedCount > 0) {
          this.scene.cameras.main.shake(150, 0.0032);
          this.scene.floatText(dx, dy - 44, '🥚⚡ GOLDEN DECOY FLASH! STUNNED! +150c', '#fde047', '#451a03');
        } else {
          this.scene.floatText(dx, dy - 40, '🥚✨ Golden Decoy Hatched! +150c', '#fde047', '#451a03');
        }

        if (this.scene.sandbox) {
          this.scene.dropGem(dx, dy - 24, 3);
        } else {
          this.scene.dropCoin(dx, dy - 24, 150);
        }
      }
      return;
    }

    const hasThreat = this.scene.predators.some((p) => !p.dying && !p.gone);
    this.timer -= dt * (hasThreat ? 2.6 : 1.0);
    if (this.timer <= 0) {
      this.timer = this.scene.sandbox ? 16 : 13;
      anySelf.henLayAnimT = 0.85;
      anySelf.decoyEggActive = true;
      anySelf.decoyEggTimer = 8.5;
      anySelf.decoyEggX = Phaser.Math.Clamp(this.img.x + (this.img.flipX ? 28 : -28), 140, W - 140);
      anySelf.decoyEggY = 616;
      sceneAny.activeDecoyEgg = { x: anySelf.decoyEggX, y: anySelf.decoyEggY };
      this.scene.burst(anySelf.decoyEggX, 594, 0xffd700, 16);
      this.scene.floatText(this.img.x, this.img.y - 42, '🐔🥚 Golden Decoy Egg! Enemies Lured!', '#fde047', '#78350f');
    }
  }

  private updateRobin(dt: number, t: number) {
    const anySelf = this as any;
    const sceneAny = this.scene as any;
    const state: 'fly' | 'perch' | 'sing' = anySelf.robinState ?? 'fly';

    // Helper: pick an open tree branch perch spot (or scenic sky waypoint) so Rusty flies & perches like a real bird!
    const pickNextRobinSpot = () => {
      const openBranches = this.scene.spots.filter((s) => !s.nest && !s.bird && s.y >= 170 && s.y <= 510);
      if (openBranches.length > 0 && Math.random() < 0.78) {
        const sp = Phaser.Utils.Array.GetRandom(openBranches);
        this.tx = sp.x;
        this.wy = sp.y - 2;
        anySelf.robinTargetBranch = true;
      } else {
        this.tx = Phaser.Math.Between(180, W - 180);
        this.wy = Phaser.Math.Between(180, 410);
        anySelf.robinTargetBranch = false;
      }
    };

    // Helper: inspire all living birds to immediately drop their coin/feather (like Meryl the Mermaid in Insaniquarium!)
    const triggerMermaidSongDrop = (noteIcon: string) => {
      let droppedCount = 0;
      for (const b of this.scene.birds) {
        if (b.dead || (b as any).hidden || b.stage === 0) continue;
        b.dropCurrency();
        this.scene.burst(b.spr.x, b.spr.y - 18, 0xfde047, 5);
        this.scene.floatText(b.spr.x, b.spr.y - 34, noteIcon, '#fde047', '#7c2d12');
        droppedCount++;
      }
      return droppedCount;
    };

    if (state === 'sing') {
      anySelf.robinSingT = Math.max(0, (anySelf.robinSingT ?? 0) - dt);
      sceneAny.dawnChorusTimer = Math.max(sceneAny.dawnChorusTimer ?? 0, anySelf.robinSingT);

      // If singing in mid-air rather than on a branch, hover gently
      if (!anySelf.robinOnBranch) {
        this.img.y = this.wy + Math.sin(t * 0.006) * 5;
      }

      if (Math.random() < 0.22) {
        this.scene.burst(
          this.img.x + Phaser.Math.Between(-18, 18),
          this.img.y - 24 + Phaser.Math.Between(-10, 6),
          0xfbbf24,
          1
        );
      }

      // Second wave of Meryl-style synchronized bird drops midway through the song!
      if (!anySelf.robinWave2Done && anySelf.robinSingT <= 1.65) {
        anySelf.robinWave2Done = true;
        triggerMermaidSongDrop('🎶✨');
        this.scene.burst(this.img.x, this.img.y - 22, 0xf97316, 10);
      }

      if (anySelf.robinSingT <= 0) {
        anySelf.robinState = 'fly';
        anySelf.robinOnBranch = false;
        pickNextRobinSpot();
      }
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      const choirCd = this.scene.hasSynergy('forest_choir') ? 0.8 : 1.0;
      const choirBonus = this.scene.hasSynergy('forest_choir') ? 1.2 : 1.0;
      this.timer = (15 + Math.random() * 4) * choirCd;
      anySelf.robinState = 'sing';
      anySelf.robinSingT = 3.4;
      anySelf.robinWave2Done = false;
      sceneAny.dawnChorusTimer = Math.max(sceneAny.dawnChorusTimer ?? 0, 3.4);

      const count = triggerMermaidSongDrop('🎵💰');
      this.scene.burst(this.img.x, this.img.y - 22, 0xf97316, 14);
      this.scene.burst(this.img.x, this.img.y - 22, 0xfde047, 12);
      const robinCoin = Math.round(35 * choirBonus);
      const msg =
        count > 0
          ? '🎵🌅 DAWN CHORUS! All Birds Drop Coins!'
          : `🎵🌅 DAWN CHORUS! +${robinCoin}c`;
      this.scene.floatText(this.img.x, this.img.y - 42, msg, '#fde047', '#7c2d12');
      this.scene.dropCoin(this.img.x, this.img.y - 18, robinCoin);
      return;
    }

    if (state === 'perch') {
      anySelf.robinPerchT = (anySelf.robinPerchT ?? 2.5) - dt;
      if (Math.random() < 0.015) {
        this.img.setFlipX(!this.img.flipX);
      }
      if (anySelf.robinPerchT <= 0) {
        anySelf.robinState = 'fly';
        anySelf.robinOnBranch = false;
        pickNextRobinSpot();
      }
      return;
    }

    // 'fly' state: soar smoothly through the canopy from branch to branch
    const targetY = this.wy + Math.sin(t * 0.0055) * 8;
    const dx = this.tx - this.img.x;
    const dy = targetY - this.img.y;
    const d = Math.hypot(dx, dy);
    const speed = 150;
    const desVx = d > 1 ? (dx / d) * speed : 0;
    const desVy = d > 1 ? (dy / d) * speed : 0;
    const blend = 1 - Math.exp(-4.5 * dt);
    anySelf.robinVx = (anySelf.robinVx ?? 0) + (desVx - (anySelf.robinVx ?? 0)) * blend;
    anySelf.robinVy = (anySelf.robinVy ?? 0) + (desVy - (anySelf.robinVy ?? 0)) * blend;
    this.img.x += anySelf.robinVx * dt;
    this.img.y += anySelf.robinVy * dt;
    if (anySelf.robinVx > 10) this.img.setFlipX(false);
    else if (anySelf.robinVx < -10) this.img.setFlipX(true);

    if (d < 18) {
      if (anySelf.robinTargetBranch) {
        this.img.x = this.tx;
        this.img.y = this.wy;
        anySelf.robinVx = 0;
        anySelf.robinVy = 0;
        anySelf.robinState = 'perch';
        anySelf.robinOnBranch = true;
        anySelf.robinPerchT = 2.4 + Math.random() * 2.2;
      } else {
        pickNextRobinSpot();
      }
    }
  }

  private updateOtter(dt: number, t: number) {
    const anySelf = this as any;
    const state: 'patrol' | 'suck' | 'holding' | 'release' = anySelf.pelicanState ?? 'patrol';
    const sheltered: Bird[] = (anySelf.pelicanSheltered ??= []);
    const sucking: Bird[] = (anySelf.pelicanSucking ??= []);

    const hasPredator = this.scene.predators.some((p) => !p.dying && !p.gone);

    // Smooth, damped soaring flight with gentle glide wave
    const flyTo = (gx: number, gy: number, speed: number) => {
      const targetY = gy + Math.sin(t * 0.0022) * 14;
      const dx = gx - this.img.x;
      const dy = targetY - this.img.y;
      const d = Math.hypot(dx, dy);
      const desiredVx = d > 1 ? (dx / d) * speed : 0;
      const desiredVy = d > 1 ? (dy / d) * speed : 0;
      const blend = 1 - Math.exp(-2.8 * dt);
      anySelf.pelicanVx = (anySelf.pelicanVx ?? 0) + (desiredVx - (anySelf.pelicanVx ?? 0)) * blend;
      anySelf.pelicanVy = (anySelf.pelicanVy ?? 0) + (desiredVy - (anySelf.pelicanVy ?? 0)) * blend;
      this.img.x += anySelf.pelicanVx * dt;
      this.img.y += anySelf.pelicanVy * dt;
      if (anySelf.pelicanVx > 16) this.img.setFlipX(false);
      else if (anySelf.pelicanVx < -16) this.img.setFlipX(true);
      return d < 36;
    };

    if (state === 'patrol') {
      if (flyTo(this.tx, this.wy, 78)) {
        this.tx = Phaser.Math.Between(180, W - 180);
        this.wy = Phaser.Math.Between(160, 290);
      }

      if (hasPredator) {
        const targets = this.scene.birds.filter(
          (b) => !b.dead && !b.hidden && (b.stage === 0 || b.stage === 1)
        );
        if (targets.length > 0) {
          anySelf.pelicanState = 'suck';
          anySelf.pelicanPhaseT = 1.65;
          sucking.length = 0;
          sucking.push(...targets);
          this.scene.burst(this.img.x, this.img.y, 0xbae6fd, 10);
          this.scene.floatText(this.img.x, this.img.y - 42, '🦢 IN THE POUCH!', '#fde047', '#422006');
        }
      }
      return;
    }

    if (state === 'suck') {
      anySelf.pelicanPhaseT = (anySelf.pelicanPhaseT ?? 0) - dt;
      const dir = this.img.flipX ? -1 : 1;
      const beakX = this.img.x + dir * 32;
      const beakY = this.img.y - 4;

      let remaining = 0;
      for (let i = sucking.length - 1; i >= 0; i--) {
        const b = sucking[i];
        if (b.dead || b.hidden) {
          sucking.splice(i, 1);
          continue;
        }
        const dx = beakX - b.spr.x;
        const dy = beakY - b.spr.y;
        const d = Math.hypot(dx, dy);
        if (d < 34 || anySelf.pelicanPhaseT <= 0) {
          b.hidden = true;
          sheltered.push(b);
          sucking.splice(i, 1);
          this.scene.burst(beakX, beakY, 0xfef3c7, 6);
        } else {
          remaining++;
          // Accelerating suction pull straight into Gully's open beak!
          const pullSpeed = Phaser.Math.Clamp(420 + (1.65 - anySelf.pelicanPhaseT) * 260, 420, 900);
          b.spr.x += (dx / d) * Math.min(d, pullSpeed * dt);
          b.spr.y += (dy / d) * Math.min(d, pullSpeed * dt);
        }
      }

      if (remaining === 0 || anySelf.pelicanPhaseT <= 0) {
        anySelf.pelicanState = 'holding';
        sucking.length = 0;
      }
      return;
    }

    if (state === 'holding') {
      // Calmly soar in upper-mid sky with plump pouch while predators are active
      if (flyTo(this.tx, 175 + Math.sin(t * 0.002) * 25, 65)) {
        this.tx = Phaser.Math.Between(180, W - 180);
      }

      // Scoop any newly hatched Baby/Mid bird if predators are still around
      if (hasPredator) {
        const straggler = this.scene.birds.find(
          (b) => !b.dead && !b.hidden && (b.stage === 0 || b.stage === 1)
        );
        if (straggler) {
          anySelf.pelicanState = 'suck';
          anySelf.pelicanPhaseT = 1.1;
          sucking.push(straggler);
        }
        return;
      }

      // Coast is clear -> open beak & release all sheltered birds!
      anySelf.pelicanState = 'release';
      anySelf.pelicanPhaseT = 0.65;
      const dir = this.img.flipX ? -1 : 1;
      const beakX = this.img.x + dir * 32;
      const beakY = this.img.y - 4;
      for (const b of sheltered) {
        if (!b.dead) {
          b.hidden = false;
          b.spr.setVisible(true);
          b.spr.x = Phaser.Math.Clamp(beakX + Phaser.Math.Between(-36, 36), 80, W - 80);
          b.spr.y = Phaser.Math.Clamp(beakY + Phaser.Math.Between(-24, 24), 90, 540);
          this.scene.burst(b.spr.x, b.spr.y, 0xbae6fd, 6);
        }
      }
      if (sheltered.length > 0) {
        this.scene.floatText(this.img.x, this.img.y - 42, '🦢 COAST IS CLEAR!', '#38bdf8', '#0c4a6e');
      }
      sheltered.length = 0;
      return;
    }

    // release
    anySelf.pelicanPhaseT = (anySelf.pelicanPhaseT ?? 0) - dt;
    if (anySelf.pelicanPhaseT <= 0) {
      anySelf.pelicanState = 'patrol';
      this.tx = Phaser.Math.Between(180, W - 180);
      this.wy = Phaser.Math.Between(160, 290);
    }
  }

  private updateCricket(dt: number, t: number) {
    const anySelf = this as any;
    if ((anySelf.cricketPlayT ?? 0) > 0) {
      anySelf.cricketPlayT -= dt;
      anySelf.cricketState = 'play';
      anySelf.cricketHopY = 0;
      anySelf.noteT = (anySelf.noteT ?? 0) - dt;
      if (anySelf.noteT <= 0) {
        anySelf.noteT = 0.35;
        const note = Math.random() < 0.5 ? '♪' : '♫';
        this.scene.floatText(
          this.img.x + Phaser.Math.Between(-16, 16),
          this.img.y - 26,
          note,
          '#bef264',
          '#1a2e05'
        );
      }
      return;
    }

    if ((anySelf.cricketHopT ?? 0) > 0) {
      anySelf.cricketHopT -= dt;
      const dur = 0.42;
      const p = 1 - Math.max(0, anySelf.cricketHopT) / dur;
      anySelf.cricketHopY = Math.sin(p * Math.PI) * 32;
      anySelf.cricketState = 'hop';
      const hopDir = anySelf.cricketHopDir ?? this.dir;
      this.img.x = Phaser.Math.Clamp(this.img.x + hopDir * 120 * dt, 140, 820);
      this.dir = hopDir;
      this.img.setFlipX(this.dir < 0);
      if (anySelf.cricketHopT <= 0) {
        anySelf.cricketHopY = 0;
        anySelf.cricketState = 'walk';
      }
    } else if (this.pause > 0) {
      this.pause -= dt;
      anySelf.cricketState = 'walk';
      anySelf.cricketHopY = 0;
    } else if (this.walk(this.tx, 58, dt, t)) {
      this.tx = Phaser.Math.Between(150, 780);
      this.pause = 0.7 + Math.random() * 1.4;
      if (Math.random() < 0.35) {
        anySelf.cricketHopT = 0.42;
        anySelf.cricketHopDir = this.tx >= this.img.x ? 1 : -1;
      }
    } else {
      anySelf.cricketState = 'walk';
      anySelf.cricketHopY = 0;
    }

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 5;
      anySelf.cricketPlayT = 1.4;
      anySelf.noteT = 0;
      let calmed = false;
      for (const b of this.scene.birds) {
        if (!b.dead && b.fullness < 45) {
          b.fullness = Math.min(100, b.fullness + 20);
          this.scene.burst(b.spr.x, b.spr.y - 12, 0xa3e635, 4);
          calmed = true;
        }
      }
      if (calmed) {
        this.scene.floatText(this.img.x, this.img.y - 25, '🎵 Harmony Song! +Hunger Restored', '#bef264', '#1a2e05');
      }
    }
  }

  private updateDragonfly(dt: number, t: number) {
    const anySelf = this as any;
    anySelf.dfCd = Math.max(0, (anySelf.dfCd ?? 0) - dt);
    anySelf.dfPause = Math.max(0, (anySelf.dfPause ?? 0) - dt);
    anySelf.dfBuzzAngle = (anySelf.dfBuzzAngle ?? 0) + dt * 5.8;

    let activeEnemy: Predator | undefined;
    let bestEnemyDist = Infinity;
    for (const pr of this.scene.predators) {
      if (pr.dying || pr.gone) continue;
      if (pr.kind === 'vulture' && pr.vultureState === 'dormant') continue;
      const d = Phaser.Math.Distance.Between(this.img.x, this.img.y, pr.spr.x, pr.spr.y);
      if (d < bestEnemyDist) {
        bestEnemyDist = d;
        activeEnemy = pr;
      }
    }
    anySelf.dfDashing = Boolean(activeEnemy);

    if (activeEnemy) {
      if (anySelf.dfCd <= 0) {
        // Strike ready: hyper-dash straight through the predator!
        const dx = activeEnemy.spr.x - this.img.x;
        const dy = activeEnemy.spr.y - this.img.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const step = Math.min(dist, 620 * dt);
          this.img.x += (dx / dist) * step;
          this.img.y += (dy / dist) * step;
          if (Math.abs(dx) > 4) this.dir = dx >= 0 ? 1 : -1;
        }
        if (dist < 42) {
          const strikeDmg = Math.max(2, Math.round(2 * (this.scene.hasSynergy('canopy_air_force') ? 1.25 : 1) * this.scene.getPetDamageMult()));
          activeEnemy.hit(strikeDmg, this.img.x, this.img.y);
          activeEnemy.stun = Math.max(activeEnemy.stun, 0.2);
          this.scene.burst(activeEnemy.spr.x, activeEnemy.spr.y, 0xf97316, 14);
          this.scene.floatText(activeEnemy.spr.x, activeEnemy.spr.y - 24, `🔥 SONIC STRIKE! -${strikeDmg}`, '#fef08a', '#991b1b');
          anySelf.dfCd = 3.2;
        }
      } else {
        // Cooldown: buzz aggressively in a tight orbit around the predator until it dies
        const ang = anySelf.dfBuzzAngle;
        const orbitX = Phaser.Math.Clamp(activeEnemy.spr.x + Math.cos(ang) * 95, 80, W - 80);
        const orbitY = Phaser.Math.Clamp(activeEnemy.spr.y + Math.sin(ang * 1.5) * 58 - 25, 110, 560);
        const dx = orbitX - this.img.x;
        const dy = orbitY - this.img.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          const step = Math.min(dist, 390 * dt);
          this.img.x += (dx / dist) * step;
          this.img.y += (dy / dist) * step;
          if (Math.abs(dx) > 4) this.dir = dx >= 0 ? 1 : -1;
        }
      }
      return;
    }

    if (anySelf.dfPause > 0) {
      this.img.y += Math.sin(t * 0.012) * 0.4;
      return;
    }

    const goalX = this.tx || 400;
    const goalY = this.wy || 190;
    const dx = goalX - this.img.x;
    const dy = goalY - this.img.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) {
      anySelf.dfPause = Phaser.Math.FloatBetween(0.25, 0.55);
      this.tx = Phaser.Math.Between(120, W - 120);
      this.wy = Phaser.Math.Between(140, 300);
    } else {
      const step = Math.min(dist, 220 * dt);
      this.img.x += (dx / dist) * step;
      this.img.y += (dy / dist) * step + Math.sin(t * 0.008) * 0.3;
      if (Math.abs(dx) > 6) this.dir = dx >= 0 ? 1 : -1;
    }
  }

  private updatePhoenixChick(dt: number, t: number) {
    const anySelf = this as any;
    anySelf.phoenixCd = Math.max(0, (anySelf.phoenixCd ?? 0) - dt);
    anySelf.phoenixCastTimer = Math.max(0, (anySelf.phoenixCastTimer ?? 0) - dt);
    anySelf.phoenixOrbit = (anySelf.phoenixOrbit ?? 0) + dt * 0.72;

    // Only revives fallen/starved birds in dyingBirds (balanced like Insaniquarium's Angie)
    const fallen = anySelf.phoenixCd <= 0 ? this.scene.dyingBirds.find((db) => db.spr?.scene) : undefined;

    let goalX: number;
    let goalY: number;
    let speed = 105;

    if (fallen && fallen.spr) {
      goalX = fallen.spr.x;
      goalY = Math.max(170, fallen.spr.y - 42);
      speed = 165;
    } else {
      // Graceful figure-8 / sweeping celestial glide across the upper sky
      const a = anySelf.phoenixOrbit;
      goalX = W * 0.5 + Math.sin(a) * 360;
      goalY = 235 + Math.sin(a * 2) * 52;
    }

    const dx = goalX - this.img.x;
    const dy = goalY - this.img.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      const step = Math.min(dist, speed * dt);
      this.img.x += (dx / dist) * step;
      this.img.y += (dy / dist) * step;
      if (Math.abs(dx) > 5) this.dir = dx >= 0 ? 1 : -1;
    }

    // Cast Solar Revival when swooping over a fallen bird
    if (anySelf.phoenixCd <= 0 && fallen && fallen.spr && dist < 80) {
      anySelf.phoenixCd = this.scene.hasSynergy('solar_guardians') ? 9.0 : 12.0;
      anySelf.phoenixCastTimer = 1.1;
      this.scene.dyingBirds = this.scene.dyingBirds.filter((o) => o !== fallen);
      fallen.dead = false;
      fallen.fullness = 45;
      fallen.groundTimer = 0;
      fallen.tumbleVx = 0;
      fallen.tumbleVy = 0;
      fallen.tumbleRot = 0;
      fallen.spr.y = Math.min(fallen.spr.y - 110, 380);
      fallen.spr.rotation = 0;
      fallen.spr.setAlpha(1);
      fallen.state = 'wander';
      fallen.tx = Phaser.Math.Clamp(fallen.spr.x + Phaser.Math.Between(-90, 90), 120, W - 120);
      fallen.ty = Phaser.Math.Between(180, 340);
      if (!fallen.shadow?.scene) {
        const shImg = this.scene.add.image(0, 0, 'shadow').setScale(0.55, 0.22).setAlpha(0.28);
        fallen.shadow = this.scene.add.container(fallen.spr.x, 620, [shImg]).setDepth(1);
      }
      this.scene.birds.push(fallen);
      this.scene.burst(fallen.spr.x, fallen.spr.y, 0xfacc15, 22);
      this.scene.floatText(fallen.spr.x, fallen.spr.y - 42, '🔥 SOLAR REVIVAL!', '#fef08a', '#ea580c');
      this.scene.toast('🔥 Asher revived a fallen bird with Holy Embers!');
    }
  }

  private updateChameleon(dt: number, t: number) {
    const anySelf = this as any;
    if (!anySelf.kitsuneState) {
      anySelf.kitsuneState = 'roam';
      anySelf.kitsunePhaseT = 0;
      anySelf.kitsuneHopPhase = 0;
    }

    // Pick a purposeful target: curious about a nearby coin, predator, or meadow flower patch
    const pickTarget = () => {
      const coins = this.scene.coinList.filter((c) => !c.collected && c.img.y > 460);
      if (coins.length > 0 && Math.random() < 0.65) {
        const c = coins[Phaser.Math.Between(0, coins.length - 1)];
        return Phaser.Math.Clamp(c.img.x + Phaser.Math.Between(-35, 35), 180, 1020);
      }
      const groundPred = this.scene.predators.find((pr) => !pr.dying && pr.spr.y > 480);
      if (groundPred && Math.random() < 0.5) {
        // Approach curiously while keeping a safe distance
        const offset = groundPred.spr.x < this.img.x ? 110 : -110;
        return Phaser.Math.Clamp(groundPred.spr.x + offset, 180, 1020);
      }
      return Phaser.Math.Between(180, 1020);
    };

    anySelf.kitsunePhaseT = (anySelf.kitsunePhaseT ?? 0) + dt;

    if (anySelf.kitsuneState === 'pounce') {
      const dur = 0.46;
      const p = Math.min(1, anySelf.kitsunePhaseT / dur);
      this.img.x = Phaser.Math.Linear(anySelf.pounceStartX, anySelf.pounceEndX, p);
      this.img.y = this.baseY - Math.sin(p * Math.PI) * 58;
      if (p >= 1) {
        this.img.y = this.baseY;
        this.scene.burst(this.img.x, this.baseY - 6, 0x5eead4, 5);
        anySelf.kitsuneState = Math.random() < 0.5 ? 'sit' : 'roam';
        anySelf.kitsunePhaseT = 0;
        this.timer = Phaser.Math.FloatBetween(1.2, 2.4);
        this.tx = pickTarget();
      }
      return;
    }

    if (anySelf.kitsuneState === 'sniff') {
      this.img.y = this.baseY;
      if (anySelf.kitsunePhaseT >= 1.25) {
        // Fox pounce forward toward a spot after sniffing!
        const jumpDir = this.dir || (Math.random() < 0.5 ? 1 : -1);
        anySelf.pounceStartX = this.img.x;
        anySelf.pounceEndX = Phaser.Math.Clamp(this.img.x + jumpDir * Phaser.Math.Between(75, 130), 180, 1020);
        this.dir = anySelf.pounceEndX >= anySelf.pounceStartX ? 1 : -1;
        anySelf.kitsuneState = 'pounce';
        anySelf.kitsunePhaseT = 0;
      }
      return;
    }

    if (anySelf.kitsuneState === 'sit') {
      this.img.y = this.baseY;
      this.timer -= dt;
      if (this.timer <= 0) {
        anySelf.kitsuneState = 'roam';
        anySelf.kitsunePhaseT = 0;
        this.tx = pickTarget();
      }
      return;
    }

    // 'roam': trot with light, playful fox hops
    const arrived = this.walk(this.tx, 105, dt, t);
    if (!arrived) {
      anySelf.kitsuneHopPhase = (anySelf.kitsuneHopPhase ?? 0) + dt * 7.5;
      this.img.y = this.baseY - Math.abs(Math.sin(anySelf.kitsuneHopPhase)) * 18;
    } else {
      this.img.y = this.baseY;
      anySelf.kitsuneState = Math.random() < 0.55 ? 'sniff' : 'sit';
      anySelf.kitsunePhaseT = 0;
      this.timer = Phaser.Math.FloatBetween(1.4, 2.6);
    }
  }

  private updateSinger(dt: number, t: number) {
    const anySelf = this as any;
    const f = this.flyer;
    const posObj = f ? f.spr : this.img;
    if (!posObj) return;

    // Attach Mother Koala & Baby Joey anywhere on the tree TRUNK if morphed via Echo!
    if (!anySelf.koalaAttached) {
      anySelf.koalaAttached = true;
      const trees = this.scene.currentLayout?.trees ?? [];
      const tr = trees.length > 0 ? Phaser.Utils.Array.GetRandom(trees) : undefined;
      const tx = tr?.trunkX ?? 600;
      const minY = Math.max(235, (tr?.topY ?? 180) + 50);
      const maxY = Math.min(545, (tr?.trunkY ?? 622) - 70);
      const angle = Phaser.Math.FloatBetween(-0.85, 0.85);
      this.tx = Phaser.Math.Clamp(tx + Math.sin(angle) * 34, 90, W - 90);
      this.wy = Phaser.Math.Between(minY, maxY);
      anySelf.koalaTrunkAngle = angle;
      anySelf.koalaTrunkSide = angle >= 0 ? 1 : -1;
      anySelf.koalaTargetY = this.wy;
      anySelf.koalaBabyState = 'awake';
      anySelf.koalaPhaseDur = 3.5;
      anySelf.koalaPhaseT = 3.5;
    }

    const babyState: 'awake' | 'singing' | 'sleeping' = anySelf.koalaBabyState ?? 'awake';
    anySelf.koalaPhaseT = (anySelf.koalaPhaseT ?? 3.5) - dt;

    posObj.x = this.tx;
    posObj.y = this.wy;
    if (this.img && this.img !== posObj) {
      this.img.setPosition(posObj.x, posObj.y);
    }

    if (babyState === 'awake') {
      anySelf.sirenAriaT = 0;
      if (anySelf.koalaPhaseT <= 0) {
        // Baby has been awake for a few seconds -> Mother Koala starts singing her lullaby!
        anySelf.koalaBabyState = 'singing';
        anySelf.koalaPhaseDur = 3.6;
        anySelf.koalaPhaseT = 3.6;
        anySelf.sirenAriaT = 3.6;
        anySelf.koalaNoteT = 0;
        this.scene.burst(posObj.x, posObj.y - 16, 0xf0abfc, 8);
        this.scene.floatText(posObj.x, posObj.y - 42, '🐨🎵 Mama sings a lullaby...', '#f0abfc', '#4a044e');
      }
      return;
    }

    if (babyState === 'singing') {
      anySelf.sirenAriaT = Math.max(0.1, anySelf.koalaPhaseT);
      anySelf.koalaNoteT = (anySelf.koalaNoteT ?? 0) - dt;
      if (anySelf.koalaNoteT <= 0) {
        anySelf.koalaNoteT = 0.65;
        const note = Math.random() < 0.5 ? '♪' : '♫';
        this.scene.floatText(
          posObj.x + Phaser.Math.Between(-16, 16),
          posObj.y - 30,
          note,
          '#f0abfc',
          '#4a044e'
        );
      }

      if (anySelf.koalaPhaseT <= 0) {
        // Lullaby finished -> Baby Koala falls fast asleep for 9.5 seconds!
        anySelf.koalaBabyState = 'sleeping';
        anySelf.koalaPhaseDur = 9.5;
        anySelf.koalaPhaseT = 9.5; // 3.5s awake + 3.6s singing + 9.5s sleeping = ~16.6s Meryl cycle!
        anySelf.sirenAriaT = 0;
        anySelf.koalaZzzT = 1.6;

        // If a predator is near her tree, the lullaby also makes that 1 predator drowsy for 2s
        let nearestPred: Predator | undefined;
        let bestDist = 340;
        for (const pr of this.scene.predators) {
          if (pr.dying || pr.gone || pr.stun > 0) continue;
          const d = Phaser.Math.Distance.Between(posObj.x, posObj.y, pr.spr.x, pr.spr.y);
          if (d < bestDist) {
            bestDist = d;
            nearestPred = pr;
          }
        }
        if (nearestPred) {
          nearestPred.stun = Math.max(nearestPred.stun, 2.0);
          this.scene.floatText(nearestPred.spr.x, nearestPred.spr.y - 32, '💤 Drowsy! (2s)', '#f0abfc', '#4a044e');
        }

        this.scene.burst(posObj.x, posObj.y - 12, 0xbae6fd, 8);
        this.scene.floatText(posObj.x, posObj.y - 40, '🐨💤 Baby Koala fell asleep! +25c', '#bae6fd', '#0c4a6e');
        this.scene.dropCoin(posObj.x, posObj.y + 10, 25);
      }
      return;
    }

    // 'sleeping' state: Baby Koala sleeps peacefully in Mama's arms for 9.5 seconds
    anySelf.sirenAriaT = 0;
    anySelf.koalaZzzT = (anySelf.koalaZzzT ?? 2.0) - dt;
    if (anySelf.koalaZzzT <= 0) {
      anySelf.koalaZzzT = 2.4;
      this.scene.floatText(posObj.x, posObj.y - 26, '💤', '#bae6fd', '#0f172a');
    }

    if (anySelf.koalaPhaseT <= 0) {
      // Baby Koala wakes up again!
      anySelf.koalaBabyState = 'awake';
      anySelf.koalaPhaseDur = 3.5;
      anySelf.koalaPhaseT = 3.5;
      this.scene.floatText(posObj.x, posObj.y - 38, '🐨👀 *yawn!* Baby woke up!', '#fef08a', '#451a03');
    }
  }
}

// ------------------------------------------------------------------- Sugar Glider (World 4 Non-Bird Glider)
export class SugarGlider {
  scene: AviaryScene;
  spr: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  flip: Phaser.GameObjects.Container;
  state: 'perch' | 'glide' = 'perch';
  tx = 0;
  ty = 0;
  dir = 1;
  stateTimer = 2.0;
  trunkWalkVy = 0;
  trunkWalkTimer = 0;
  fullness = 100;
  seekingNectar?: Coin;

  constructor(scene: AviaryScene, x: number, y: number) {
    this.scene = scene;
    this.tx = x;
    this.ty = y;

    this.shadow = scene.add.image(x, 595, 'shadow_bird_adult').setDepth(3).setAlpha(0.28).setScale(0.7, 0.35);

    this.body = scene.add.image(0, 0, 'sugar_glider_perch');
    this.flip = scene.add.container(0, 0, [this.body]);
    this.spr = scene.add.container(x, y, [this.flip]).setDepth(16);
    this.spr.setSize(52, 40).setInteractive({ useHandCursor: true });

    this.spr.on('pointerdown', () => {
      this.scene.burst(this.spr.x, this.spr.y, 0xfbcfe8, 14);
      const squeak = this.fullness < 40 ? '🐿️ SQUEAK! *Hungry for Nectar!* 🍯' : '🐿️ SQUEAK! ✨';
      this.scene.floatText(this.spr.x, this.spr.y - 25, squeak, '#fbcfe8', '#4c0519');
      this.scene.tweens.add({
        targets: this.flip,
        rotation: this.dir * Math.PI * 2,
        duration: 400,
        ease: 'Cubic.easeOut',
      });
    });

    this.chooseNextSpot();
  }

  chooseNextSpot() {
    // Collect all valid perches strictly on tree branches and trunks
    const validTargets: { x: number; y: number }[] = [];

    // 1. Branch spots from the scene layout
    for (const sp of this.scene.spots) {
      validTargets.push({
        x: sp.x + (Math.random() - 0.5) * 20,
        y: sp.y - (sp.nest ? 14 : 10),
      });
    }

    // 2. Trunk anchor points from the active level design layout
    const trees = this.scene.currentLayout?.trees ?? [];
    for (const tr of trees) {
      for (const yOffset of [260, 330, 410]) {
        validTargets.push({
          x: tr.trunkX + (tr.trunkX < W / 2 ? 22 : -22),
          y: yOffset,
        });
      }
    }

    // Only glide downward (higher y = lower on screen)
    const lowerCandidates = validTargets.filter(
      (t) => t.y > this.spr.y + 18 && Phaser.Math.Distance.Between(this.spr.x, this.spr.y, t.x, t.y) > 70
    );

    if (lowerCandidates.length === 0) {
      // If on a trunk and already low, climb upward instead of gliding up!
      const onTrunk = trees.some((tr) => Math.abs(this.spr.x - tr.trunkX) < 42);
      if (onTrunk && this.spr.y > 240) {
        this.state = 'perch';
        this.stateTimer = 1.8 + Math.random() * 1.4;
        this.trunkWalkVy = -58;
        this.trunkWalkTimer = this.stateTimer;
        this.body.setTexture('sugar_glider_perch');
        this.flip.rotation = 0;
        return;
      }
      // Otherwise glide down to a low trunk point near the bottom of a tree
      const fallbackTr = trees.length > 0 ? Phaser.Utils.Array.GetRandom(trees) : null;
      const fallbackX = fallbackTr
        ? fallbackTr.trunkX + (fallbackTr.trunkX < W / 2 ? 22 : -22)
        : 260;
      this.tx = fallbackX;
      this.ty = Math.max(this.spr.y + 30, 430);
      this.state = 'glide';
      this.stateTimer = 5.0;
      this.body.setTexture('sugar_glider_glide');
      return;
    }

    const target = Phaser.Utils.Array.GetRandom(lowerCandidates);
    this.tx = target.x;
    this.ty = target.y;
    this.state = 'glide';
    this.stateTimer = 5.0;
    this.body.setTexture('sugar_glider_glide');
  }

  update(dt: number, t: number) {
    // Sugar Glider consumes sweet amber nectar to produce blazing cinder acorns
    this.fullness = Math.max(0, this.fullness - dt * 2.8);

    // Only seek Amber Nectar when actually hungry!
    if (this.fullness < 55) {
      const nectar = this.scene.nearestNectar(this.spr.x, this.spr.y);
      if (nectar && !nectar.collected) {
        this.seekingNectar = nectar;
        this.tx = nectar.img.x;
        this.ty = nectar.img.y;
        if (this.state !== 'glide') {
          this.state = 'glide';
          this.body.setTexture('sugar_glider_glide');
        }
      }
    }

    if (this.state === 'perch') {
      this.stateTimer -= dt;
      this.body.y = Math.sin(t * 0.007) * 1.5;

      // Scamper up/down the trunk when perched on a tree trunk
      const trees = this.scene.currentLayout?.trees ?? [];
      const onTrunk = trees.some((tr) => Math.abs(this.spr.x - tr.trunkX) < 42);
      if (onTrunk) {
        this.trunkWalkTimer -= dt;
        if (this.trunkWalkTimer <= 0) {
          this.trunkWalkTimer = 0.7 + Math.random() * 1.1;
          if (this.spr.y < 245) this.trunkWalkVy = 36;
          else if (this.spr.y > 430) this.trunkWalkVy = -36;
          else this.trunkWalkVy = Math.random() < 0.25 ? 0 : (Math.random() < 0.5 ? -36 : 36);
        }
        this.spr.y = Phaser.Math.Clamp(this.spr.y + this.trunkWalkVy * dt, 220, 455);
      } else {
        this.trunkWalkVy = 0;
      }

      if (this.fullness < 35 && Math.random() < 0.015) {
        this.scene.floatText(this.spr.x, this.spr.y - 25, '🐿️ *craves nectar*', '#fbbf24', '#451a03');
      }
      if (this.stateTimer <= 0) {
        this.chooseNextSpot();
      }
    } else if (this.state === 'glide') {
      this.stateTimer -= dt;
      const dx = this.tx - this.spr.x;
      const dy = this.ty - this.spr.y;
      const dist = Math.hypot(dx, dy);

      if (dx > 4) this.dir = 1;
      else if (dx < -4) this.dir = -1;
      this.flip.scaleX = this.dir;

      const speed = this.seekingNectar ? 220 : 195;
      const step = speed * dt;

      const angle = Math.atan2(dy, Math.abs(dx));
      this.flip.rotation = this.dir * Phaser.Math.Clamp(angle, -0.55, 0.55);

      // Check if reached seeking nectar
      if (this.seekingNectar && !this.seekingNectar.collected && dist < 28) {
        this.scene.eatNectar(this, this.seekingNectar);
        this.seekingNectar = undefined;
        this.chooseNextSpot();
        return;
      }

      // Catch onto a tree trunk if gliding head-in into one (after clearing launch trunk)
      const trees = this.scene.currentLayout?.trees ?? [];
      const hitTrunk =
        !this.seekingNectar &&
        this.stateTimer < 4.65 &&
        this.spr.y >= 220 &&
        this.spr.y <= 460 &&
        trees.some((tr) => Math.abs(this.spr.x - tr.trunkX) < 28);

      if (dist <= step || dist < 14 || hitTrunk || this.stateTimer <= 0) {
        if (!hitTrunk) {
          this.spr.x = this.tx;
          this.spr.y = this.ty;
        }
        this.state = 'perch';
        this.stateTimer = 2.5 + Math.random() * 3.5;
        this.trunkWalkTimer = 0;
        this.body.setTexture('sugar_glider_perch');
        this.flip.rotation = 0;
        this.seekingNectar = undefined;
      } else {
        this.spr.x += (dx / dist) * step;
        this.spr.y += (dy / dist) * step + Math.sin(t * 0.008) * 0.4;
      }
    }

    this.shadow.x = this.spr.x;
    const altitude = Math.max(0, 595 - this.spr.y);
    const altNorm = Phaser.Math.Clamp(altitude / 450, 0, 1);
    this.shadow.setScale((0.6 + altNorm * 0.4) * 0.7, (0.3 + altNorm * 0.2) * 0.35);
    this.shadow.setAlpha(Phaser.Math.Clamp(0.28 - altNorm * 0.18, 0.08, 0.28));
  }

  dropCinderAcorn() {
    this.scene.burst(this.spr.x, this.spr.y, 0xff5722, 14);
    this.scene.burst(this.spr.x, this.spr.y, 0xffd700, 10);
    this.scene.floatText(this.spr.x, this.spr.y - 22, '🔥 Cinder Acorn!', '#ff7a29', '#450a0a');
    this.scene.dropCinderAcorn(this.spr.x, this.spr.y + 10);
  }

  destroy() {
    this.shadow.destroy();
    this.spr.destroy();
  }
}

// ------------------------------------------------------------------- Cinder Gecko (World 4 Non-Bird Intermediate)
export class CinderGecko {
  scene: AviaryScene;
  spr: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  flip: Phaser.GameObjects.Container;
  tongueGfx: Phaser.GameObjects.Graphics;
  state: 'perch' | 'crawl' | 'strike' | 'fall' = 'fall';
  tx = 0;
  ty = 0;
  vy = 0;
  dir = 1;
  stateTimer = 2.0;
  huntTimer = 1.5;
  strikeTimer = 0;
  fullness = 75;
  targetChick?: Bird;
  chewingTimer = 0;
  pathQueue: { x: number; y: number }[] = [];
  scurryPauseTimer = 0;
  scurryBurstTimer = 0.4;

  constructor(scene: AviaryScene, x: number, y: number) {
    this.scene = scene;
    this.tx = x;
    this.ty = y;

    this.shadow = scene.add.image(x, 595, 'shadow_bird_adult').setDepth(3).setAlpha(0.24).setScale(0.65, 0.3);

    this.tongueGfx = scene.add.graphics().setDepth(17);
    this.body = scene.add.image(0, 0, 'cinder_gecko_perch');
    this.flip = scene.add.container(0, 0, [this.body]);
    this.spr = scene.add.container(x, y, [this.flip]).setDepth(16);
    this.spr.setSize(56, 40).setInteractive({ useHandCursor: true });

    this.spr.on('pointerdown', () => {
      this.scene.burst(this.spr.x, this.spr.y, 0xf97316, 12);
      this.scene.burst(this.spr.x, this.spr.y, 0xfde047, 8);
      this.scene.floatText(this.spr.x, this.spr.y - 25, '🦎 HISS-PURR! ✨', '#fde047', '#451a03');
      this.scene.tweens.add({
        targets: this.flip,
        scaleY: 1.3,
        scaleX: this.dir * 0.8,
        duration: 160,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    });

    this.state = 'fall';
    this.vy = 0;
  }

  private nearestTree(x: number) {
    const trees = this.scene.currentLayout?.trees ?? [];
    let best = trees[0];
    let bestD = Infinity;
    for (const tr of trees) {
      const d = Math.abs(tr.trunkX - x);
      if (d < bestD) {
        bestD = d;
        best = tr;
      }
    }
    return best;
  }

  chooseNextSpot() {
    const validTargets: { x: number; y: number }[] = [];
    for (const sp of this.scene.spots) {
      validTargets.push({
        x: sp.x + (Math.random() - 0.5) * 16,
        y: sp.y - (sp.nest ? 12 : 8),
      });
    }
    const trees = this.scene.currentLayout?.trees ?? [];
    for (const tr of trees) {
      for (const yOffset of [240, 310, 390, 470]) {
        validTargets.push({
          x: tr.trunkX + (tr.trunkX < W / 2 ? 22 : -22),
          y: yOffset,
        });
      }
    }
    const candidates = validTargets.filter((t) => Phaser.Math.Distance.Between(this.spr.x, this.spr.y, t.x, t.y) > 70);
    const target = candidates.length > 0
      ? Phaser.Utils.Array.GetRandom(candidates)
      : validTargets.length > 0
      ? Phaser.Utils.Array.GetRandom(validTargets)
      : { x: Phaser.Math.Between(140, W - 140), y: 595 };

    // Build a surface-bound waypoint path (branch -> trunk -> ground -> target trunk -> target branch)
    const groundY = 595;
    const curTree = this.nearestTree(this.spr.x);
    const dstTree = this.nearestTree(target.x);
    const waypoints: { x: number; y: number }[] = [];

    if (curTree && dstTree) {
      const curTrunkX = curTree.trunkX + (curTree.trunkX < W / 2 ? 22 : -22);
      const dstTrunkX = dstTree.trunkX + (dstTree.trunkX < W / 2 ? 22 : -22);
      if (curTree === dstTree) {
        if (Math.abs(this.spr.x - curTrunkX) > 28) {
          waypoints.push({ x: curTrunkX, y: this.spr.y });
        }
        waypoints.push({ x: curTrunkX, y: target.y });
      } else {
        if (this.spr.y < groundY - 25) {
          if (Math.abs(this.spr.x - curTrunkX) > 28) {
            waypoints.push({ x: curTrunkX, y: this.spr.y });
          }
          waypoints.push({ x: curTrunkX, y: groundY });
        }
        waypoints.push({ x: dstTrunkX, y: groundY });
        if (target.y < groundY - 25) {
          waypoints.push({ x: dstTrunkX, y: target.y });
        }
      }
    }
    waypoints.push(target);

    this.pathQueue = waypoints;
    const first = this.pathQueue.shift()!;
    this.tx = first.x;
    this.ty = first.y;
    this.state = 'crawl';
    this.stateTimer = 8.0;
    this.scurryBurstTimer = 0.35 + Math.random() * 0.35;
    this.scurryPauseTimer = 0;
    this.body.setTexture('cinder_gecko_crawl');
  }

  findNearbyChick(): Bird | undefined {
    let best: Bird | undefined;
    let bd = 280; // Extended tongue strike range!
    for (const b of this.scene.birds) {
      if (b.dead || b.stage !== 0 || b.isBreeder) continue;
      if (this.scene.sandbox && !b.isFeeder && !b.isMamaSpawn) continue;
      const dx = b.spr.x - this.spr.x;
      const dy = b.spr.y - this.spr.y;
      // Require forward line-of-sight cone (unless practically right in front of snout)
      if (dx * this.dir < -10) continue;
      if (Math.abs(dy) > Math.max(75, Math.abs(dx) * 1.15)) continue;
      const d = Math.hypot(dx, dy);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  update(dt: number, t: number) {
    if (this.chewingTimer > 0) {
      this.chewingTimer -= dt;
      this.body.scaleY = 1 + Math.sin(t * 0.03) * 0.12;
      this.body.scaleX = 1 - Math.sin(t * 0.03) * 0.08;
      return;
    }

    this.fullness = Math.max(0, this.fullness - dt * 4.4);

    // Scan for baby chicks to hunt with tongue ONLY when hungry (fullness < 55)
    this.huntTimer -= dt;
    if (this.state !== 'strike' && this.huntTimer <= 0 && this.fullness < 55) {
      this.huntTimer = 1.2;
      const chick = this.findNearbyChick();
      if (chick) {
        this.targetChick = chick;
        this.state = 'strike';
        this.strikeTimer = 0;
        this.dir = chick.spr.x < this.spr.x ? -1 : 1;
        this.flip.scaleX = this.dir;
        this.body.setTexture('cinder_gecko_perch');
      }
    }

    if (this.state === 'strike') {
      const chick = this.targetChick;
      if (!chick || chick.dead || chick.stage !== 0) {
        this.tongueGfx.clear();
        this.state = 'perch';
        this.stateTimer = 1.5;
        this.targetChick = undefined;
        return;
      }

      this.strikeTimer += dt;
      const mouthX = this.spr.x + this.dir * 24;
      const mouthY = this.spr.y - 4;
      const targetX = chick.spr.x;
      const targetY = chick.spr.y;

      const strikeDuration = 0.38; // 380ms lightning tongue extension
      const pullDuration = 0.28;   // 280ms reel-in

      if (this.strikeTimer <= strikeDuration) {
        // Shooting tongue out towards chick!
        const progress = Phaser.Math.Clamp(this.strikeTimer / strikeDuration, 0, 1);
        const easeProg = Phaser.Math.Easing.Cubic.Out(progress);
        const curX = Phaser.Math.Linear(mouthX, targetX, easeProg);
        const curY = Phaser.Math.Linear(mouthY, targetY, easeProg);

        this.tongueGfx.clear();
        this.tongueGfx.lineStyle(3.5, 0xf43f5e, 1);
        this.tongueGfx.lineBetween(mouthX, mouthY, curX, curY);
        this.tongueGfx.fillStyle(0xfb7185, 1);
        this.tongueGfx.fillCircle(curX, curY, 4.5);
      } else if (this.strikeTimer <= strikeDuration + pullDuration) {
        // Latched! Reeling chick back into jaws!
        const pullProgress = Phaser.Math.Clamp((this.strikeTimer - strikeDuration) / pullDuration, 0, 1);
        const easePull = Phaser.Math.Easing.Quadratic.In(pullProgress);
        const curX = Phaser.Math.Linear(targetX, mouthX, easePull);
        const curY = Phaser.Math.Linear(targetY, mouthY, easePull);

        chick.spr.x = curX;
        chick.spr.y = curY;
        chick.spr.rotation = this.strikeTimer * 12;

        this.tongueGfx.clear();
        this.tongueGfx.lineStyle(3.5, 0xf43f5e, 1);
        this.tongueGfx.lineBetween(mouthX, mouthY, curX, curY);
        this.tongueGfx.fillStyle(0xfb7185, 1);
        this.tongueGfx.fillCircle(curX, curY, 4.5);
      } else {
        // Chomp! Devoured!
        this.tongueGfx.clear();
        this.scene.killBird(chick, 'eaten');
        this.fullness = 100;
        this.targetChick = undefined;
        this.state = 'perch';
        this.stateTimer = 2.0;
        this.chewingTimer = 2.2;
        this.huntTimer = 3.5;

        playBirdEatSound();
        this.scene.burst(mouthX, mouthY, 0xf97316, 18);
        this.scene.burst(mouthX, mouthY, 0xfde047, 14);

        // Drop glowing Amber Nectar for Sugar Glider!
        this.scene.dropCoin(this.spr.x, this.spr.y + 12, 200, 'drop_nectar');
        this.scene.floatText(this.spr.x, this.spr.y - 30, '🦎 ZAP-CHOMP! +Amber Nectar!', '#fde047', '#7c2d12');
        this.scene.toast('🦎 Cinder Gecko snatched a baby chick with its tongue and dropped glowing Amber Nectar (200c)!');
      }
      return;
    }

    if (this.state === 'fall') {
      this.vy = Math.min(650, this.vy + 980 * dt);
      this.spr.y += this.vy * dt;

      // Catch onto a branch spot or ground when falling
      const caughtSpot = this.scene.spots.find(
        (sp) => Math.abs(sp.x - this.spr.x) < 36 && Math.abs(sp.y - 10 - this.spr.y) < 18 && this.vy > 0
      );
      if (caughtSpot) {
        this.spr.y = caughtSpot.y - (caughtSpot.nest ? 12 : 8);
        this.vy = 0;
        this.chooseNextSpot();
      } else if (this.spr.y >= 595) {
        this.spr.y = 595;
        this.vy = 0;
        this.chooseNextSpot();
      }
      return;
    }

    if (this.state === 'perch') {
      this.stateTimer -= dt;
      // Reptilian throat pouch breathing
      this.body.y = Math.sin(t * 0.005) * 1.2;
      if (this.stateTimer <= 0) {
        this.chooseNextSpot();
      }
    } else if (this.state === 'crawl') {
      this.stateTimer -= dt;
      const dx = this.tx - this.spr.x;
      const dy = this.ty - this.spr.y;
      const dist = Math.hypot(dx, dy);

      if (dx > 4) this.dir = 1;
      else if (dx < -4) this.dir = -1;
      this.flip.scaleX = this.dir;

      // Intermittent reptile scurry bursts & brief alert pauses
      if (this.scurryPauseTimer > 0) {
        this.scurryPauseTimer -= dt;
        this.body.y = Math.sin(t * 0.005) * 0.8;
        if (this.scurryPauseTimer <= 0) {
          this.scurryBurstTimer = 0.32 + Math.random() * 0.45;
        }
        return;
      }
      this.scurryBurstTimer -= dt;
      if (this.scurryBurstTimer <= 0 && dist > 35) {
        this.scurryPauseTimer = 0.14 + Math.random() * 0.22;
        return;
      }

      const isGround = Math.abs(dy) < 12 && this.spr.y >= 580;
      const speed = isGround ? 135 : 95;
      const step = speed * dt;

      // Climbing pitch along vertical/diagonal bark
      const angle = Math.atan2(dy, Math.abs(dx));
      this.flip.rotation = this.dir * Phaser.Math.Clamp(angle, -0.65, 0.65);

      // Body wiggle along stride
      this.body.y = Math.sin(t * 0.025) * 1.5;

      if (dist <= step || dist < 8) {
        this.spr.x = this.tx;
        this.spr.y = this.ty;
        if (this.pathQueue.length > 0) {
          const next = this.pathQueue.shift()!;
          this.tx = next.x;
          this.ty = next.y;
          this.stateTimer = 8.0;
        } else {
          this.state = 'perch';
          this.stateTimer = 2.6 + Math.random() * 3.2;
          this.body.setTexture('cinder_gecko_perch');
          this.flip.rotation = 0;
        }
      } else if (this.stateTimer <= 0) {
        // Never teleport on timeout — simply perch right where it is
        this.pathQueue = [];
        this.state = 'perch';
        this.stateTimer = 2.0 + Math.random() * 2.0;
        this.body.setTexture('cinder_gecko_perch');
        this.flip.rotation = 0;
      } else {
        this.spr.x += (dx / dist) * step;
        this.spr.y += (dy / dist) * step;
      }
    }

    this.shadow.x = this.spr.x;
    const altitude = Math.max(0, 595 - this.spr.y);
    const altNorm = Phaser.Math.Clamp(altitude / 450, 0, 1);
    this.shadow.setScale((0.6 + altNorm * 0.4) * 0.65, (0.3 + altNorm * 0.2) * 0.3);
    this.shadow.setAlpha(Phaser.Math.Clamp(0.24 - altNorm * 0.15, 0.06, 0.24));
  }

  destroy() {
    this.tongueGfx.destroy();
    this.shadow.destroy();
    this.spr.destroy();
  }
}

// ------------------------------------------------------------------- UI
type ButtonState = 'normal' | 'selected' | 'disabled' | 'locked';

interface Btn {
  c: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  state: ButtonState | '';
  draw(s: ButtonState): void;
}

interface Shop {
  btn: Btn;
  icon: Phaser.GameObjects.Image;
  title: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
  tiny: Phaser.GameObjects.Text;
  cost: () => number;
  /** Paid with gems instead of coins. */
  gem?: boolean;
  unlocked?: () => boolean;
  lockedReason?: () => string;
  wasUnlocked?: boolean;
  enabled: () => boolean;
  texts: () => { sub: string; tiny: string; icon?: string; title?: string };
  buy: () => void;
}

export interface SuspendedGameInfo {
  mode: 'campaign' | 'sandbox' | 'timeTrial' | 'challenge';
  level: number;
  flockCount: number;
  coins: number;
  gems: number;
  weapon: number;
  eggs: number;
  petKeys: string[];
  quality?: number;
  maxFood?: number;
  birds?: SavedBird[];
  timeTrialTime?: number;
  challengeId?: string;
  label: string;
  stageName: string;
}

interface SceneData {
  level?: number;
  pets?: string[];
  sandbox?: boolean;
  testSandbox?: boolean;
  timeTrial?: boolean;
  roguelike?: boolean;
  challengeId?: string;
  restoredCoins?: number;
  restoredWeapon?: number;
  restoredEggs?: number;
  restoredBirdCount?: number;
  restoredQuality?: number;
  restoredMaxFood?: number;
  restoredBirds?: SavedBird[];
  promptResume?: boolean;
}

export class AviaryScene extends Phaser.Scene {
  static suspendedGame?: SuspendedGameInfo;
  gamePaused = false;
  private tutSeen = new Set<string>();
  private tutorialSkipped = false;
  private tutCooldown = 0;
  private stagePlayTime = 0;
  private bankBox?: Phaser.GameObjects.Container;
  private victoryShowcase3D?: PetShowcase3D;
  private activeTutorial?: {
    id: string;
    focusX: number;
    focusY: number;
    zoom: number;
    color: number;
    targetCoin?: Coin;
    targetPred?: Predator;
    targetShopTitle?: string;
    ringGfx: Phaser.GameObjects.Graphics;
    card: Phaser.GameObjects.Container;
    pulseT: number;
  };
  private pauseModalContainer?: Phaser.GameObjects.Container;
  public currentLayout!: LevelLayoutDef;
  public levelDesigner!: LevelDesigner;
  public stage3D?: Stage3D;
  private weaponCursorImg?: Phaser.GameObjects.Image;
  private catDeviceShakeAccum = 0;
  consumeCatDeviceShake(): number {
    const v = this.catDeviceShakeAccum;
    this.catDeviceShakeAccum = 0;
    return v;
  }
  private treeCanopyGfx?: Phaser.GameObjects.Graphics;
  private treeTrunkGfx?: Phaser.GameObjects.Graphics;
  private treeFgGfx?: Phaser.GameObjects.Graphics;
  private sceneryImages: Phaser.GameObjects.Image[] = [];
  public groundFlowers: { x: number; y: number; color?: number }[] = [];
  level = 1;
  petKeys: string[] = [];
  coins = 100;
  quality = 1;
  maxFood = 1;
  weapon = 0;
  eggs = 0;
  ended = false;
  spots: Spot[] = [];
  birds: Bird[] = [];
  dyingBirds: Bird[] = [];
  foods: Food[] = [];
  coinList: Coin[] = [];
  predators: Predator[] = [];
  pets: Pet[] = [];
  gliders: SugarGlider[] = [];
  geckos: CinderGecko[] = [];
  shadowRocBoss?: ShadowRocBoss;
  voidOrbs: VoidOrb[] = [];
  waveIndex = 0;
  waveTimer = 0;
  waveWarning = false;
  warningTimer = 0;
  pendingEnemies: WaveEnemy[] = [];
  warningContainer?: Phaser.GameObjects.Container;
  warningVignette?: Phaser.GameObjects.Graphics;
  warningTitleText?: Phaser.GameObjects.Text;
  warningSubText?: Phaser.GameObjects.Text;
  warningCountdownText?: Phaser.GameObjects.Text;
  lastSirenBeepSec = -1;
  hadPredators = false;
  missiles: Missile[] = [];
  poisonClouds: {
    x: number;
    y: number;
    vx: number;
    r: number;
    ttl: number;
    maxTtl: number;
    puffs: { ox: number; oy: number; sr: number; phase: number; color: number }[];
    gfx: Phaser.GameObjects.Graphics;
  }[] = [];
  silkProjectiles: SilkProjectile[] = [];
  webs: Phaser.GameObjects.Image[] = [];
  pinecones: Phaser.GameObjects.Image[] = [];
  chronoSlowMoActive = false;
  chronoSlowMoTimer = 0;
  chronoCooldown = 18;
  timeDilationFactor = 1.0;
  chronoVignette?: Phaser.GameObjects.Graphics;
  chronoWardGfx?: Phaser.GameObjects.Graphics;
  chronoSlimeTrails: { x: number; y: number; life: number; maxLife: number; gfx: Phaser.GameObjects.Graphics }[] = [];
  private lastFoodWarn = 0;
  private lastAttack = -9999;
  sandbox = false;
  timeTrial = false;
  roguelike = false;
  roguelikeState?: RoguelikeRunState;
  private roguelikeHudText?: Phaser.GameObjects.Text;
  challengeId?: string;
  batsDefeated = 0;
  timeTrialTime = 180;
  private timerText?: Phaser.GameObjects.Text;
  private challengeGoalText?: Phaser.GameObjects.Text;
  gems = 0;
  private potionMode = false;
  public modal = false;
  private modalItems: Phaser.GameObjects.GameObject[] = [];
  private shopHabitat3D?: ShopHabitatRenderer | CompanionPlayground3D | PetShowcase3D;
  public feedMiniMenuOpen = false;
  private feedMiniMenuContainer?: Phaser.GameObjects.Container;
  private refreshFeedMiniMenuFn?: () => void;
  private lastFeedMenuSig = '';
  private lastToolbarFeedSig = '';
  private gemText?: Phaser.GameObjects.Text;
  private topGemText?: Phaser.GameObjects.Text;
  private coinText?: Phaser.GameObjects.Text;
  private birdText!: Phaser.GameObjects.Text;
  private hint?: Phaser.GameObjects.Container | Phaser.GameObjects.Text;
  private shops: Shop[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];
  private initData?: SceneData;

  discoMode = false;
  derpMode = false;
  private discoBall?: Phaser.GameObjects.Image;
  private discoOverlay?: Phaser.GameObjects.Rectangle;
  private discoLights: Phaser.GameObjects.Arc[] = [];
  private rainDanceT = 0;
  private rainStreaks: Phaser.GameObjects.Line[] = [];
  private rainbow?: Phaser.GameObjects.Graphics;
  private cloudClicks = 0;
  private frogmouthClicks = 0;
  public stickBugRewardClaimed = false;
  frogmouth?: Phaser.GameObjects.Container;
  private cheatBuffer = '';
  private sunbeams?: Phaser.GameObjects.Graphics;
  private ambientMotes: Phaser.GameObjects.Arc[] = [];
  private foregroundVines?: Phaser.GameObjects.Graphics;
  private bgImage?: Phaser.GameObjects.Image;

  public testSandbox = false;
  public testAutoWaves = false;
  public testHunger = true;
  private testSandboxUI?: TestSandboxUI;

  constructor() {
    super('Aviary');
  }

  init(data: SceneData) {
    this.initData = data;
    this.gamePaused = false;
    this.ended = false;
    this.sandbox = !!data.sandbox;
    this.testSandbox = !!data.testSandbox;
    this.testAutoWaves = false;
    this.testHunger = true;
    this.testSandboxUI?.destroy();
    this.testSandboxUI = undefined;
    this.timeTrial = !!data.timeTrial;
    this.roguelike = !!data.roguelike;
    this.roguelikeState = this.roguelike ? createRoguelikeState() : undefined;
    this.roguelikeHudText = undefined;
    this.challengeId = data.challengeId;
    this.batsDefeated = 0;
    this.timeTrialTime = 300;
    this.timerText = undefined;
    this.challengeGoalText = undefined;
    const sv = loadSave();
    this.gems = sv.gems;
    this.potionMode = false;
    this.modal = false;
    this.modalItems = [];
    this.gemText = undefined;
    this.topGemText = undefined;
    this.coinText = undefined;
    this.birdText = undefined as any;
    this.hint = undefined;
    this.shops = [];
    this.clouds = [];
    this.birds = [];
    this.dyingBirds = [];
    this.foods = [];
    this.coinList = [];
    this.predators = [];
    this.pets = [];
    this.gliders = [];
    this.geckos = [];
    this.missiles = [];
    this.silkProjectiles = [];
    this.webs = [];
    this.pinecones = [];
    this.chronoSlowMoActive = false;
    this.chronoSlowMoTimer = 0;
    this.chronoCooldown = 18;
    this.timeDilationFactor = 1.0;
    this.chronoVignette = undefined;
    this.chronoSlimeTrails = [];
    this.sceneryImages = [];
    this.spots = [];
    this.treeTrunkGfx = undefined;
    this.treeCanopyGfx = undefined;
    this.treeFgGfx = undefined;
    this.pauseModalContainer = undefined;
    this.warningContainer = undefined;
    this.sunbeams = undefined;
    this.ambientMotes = [];
    this.foregroundVines = undefined;
    this.discoMode = false;
    this.derpMode = false;
    this.discoBall = undefined;
    this.discoOverlay = undefined;
    this.discoLights = [];
    this.rainDanceT = 0;
    this.rainStreaks = [];
    this.rainbow = undefined;
    this.cloudClicks = 0;
    this.frogmouthClicks = 0;
    this.stickBugRewardClaimed = false;
    this.frogmouth = undefined;
    this.cheatBuffer = '';
    this.level = this.sandbox
      ? (sv.sandbox?.wallpaper ?? 1)
      : this.challengeId === 'night_bats'
      ? 2
      : this.challengeId === 'predator_onslaught'
      ? 3
      : this.challengeId === 'royal_hatchling'
      ? 4
      : this.challengeId === 'apex_havoc'
      ? 18
      : this.challengeId === 'boss_rush'
      ? 14
      : this.timeTrial
      ? (data.level ?? 1)
      : this.roguelike
      ? 1
      : (data.level ?? sv.level ?? 1);
    const sb = sv.sandbox;
    if (this.testSandbox) {
      this.quality = 3;
      this.maxFood = 5;
      this.weapon = 4;
      this.coins = 999999;
      this.gems = 9999;
      this.eggs = 0;
      this.petKeys = [];
      this.level = data.level ?? 1;
    } else if (this.sandbox) {
      this.quality = sb?.quality ?? 1;
      this.maxFood = sb?.maxFood ?? 1;
      this.weapon = sb?.weapon ?? 0;
      this.coins = 0;
      // In My Aviary, companions are strictly limited to 3 max!
      const unlocked = getUnlockedPets(sv.level).map((p) => p.key);
      const savedPets = (sb?.pets ?? []).filter((k) => unlocked.includes(k));
      if (savedPets.length > 0) {
        this.petKeys = savedPets.slice(0, 3);
      } else {
        this.petKeys = unlocked.slice(0, 3);
      }
    } else if (this.roguelike) {
      this.quality = 1;
      this.maxFood = 2;
      this.weapon = 1;
      this.coins = 250;
      this.eggs = 0;
      const starterPool = PETS.slice(0, 12).map((p) => p.key);
      this.petKeys = [starterPool[Math.floor(Math.random() * starterPool.length)]];
    } else {
      const isWorld5 = getWorldAndStage(this.level).worldId === 5;
      this.quality = data.restoredQuality ?? 1;
      this.maxFood = data.restoredMaxFood ?? (isWorld5 ? 2 : 1);
      this.weapon = Math.max(isWorld5 ? 2 : 0, data.restoredWeapon ?? 0);
      this.coins = data.restoredCoins ?? (isWorld5 ? 400 : 200);
      this.eggs = data.restoredEggs ?? 0;
      this.petKeys = this.challengeId === 'night_bats'
        ? (data.pets && data.pets.length > 0 ? data.pets.slice(0, 3) : ['owl', 'hedgehog', 'squirrel'])
        : this.challengeId === 'predator_onslaught'
        ? []
        : this.challengeId === 'royal_hatchling'
        ? (data.pets && data.pets.length > 0 ? data.pets.slice(0, 3) : ['pelican', 'squirrel', 'hedgehog'])
        : this.challengeId === 'apex_havoc'
        ? (data.pets && data.pets.length > 0 ? data.pets.slice(0, 3) : ['falcon', 'woodpecker', 'owl'])
        : this.challengeId === 'boss_rush'
        ? (data.pets && data.pets.length > 0 ? data.pets.slice(0, 3) : ['woodpecker', 'porcupine', 'squirrel'])
        : this.timeTrial
        ? (data.pets ?? ['hedgehog', 'butterfly', 'squirrel']).slice(0, 3)
        : isWorld5
        ? PETS.slice(0, 20).map((p) => p.key) // All 20 companions assemble in World 5 Climax!
        : (data.pets ?? []).slice(0, 3);
    }
    this.ended = false;
    this.spots = [];
    this.birds = [];
    this.dyingBirds = [];
    this.foods = [];
    this.coinList = [];
    this.predators = [];
    this.pets = [];
    this.shadowRocBoss?.destroy();
    this.shadowRocBoss = undefined;
    this.voidOrbs.forEach((vo) => vo.spr?.destroy());
    this.voidOrbs = [];
    this.gliders.forEach((g) => g.destroy());
    this.gliders = [];
    this.geckos.forEach((g) => g.destroy());
    this.geckos = [];
    this.shops = [];
    this.clouds = [];
    this.waveIndex = 0;
    this.waveWarning = false;
    this.warningTimer = 0;
    this.warningContainer = undefined;
    this.warningVignette = undefined;
    this.warningTitleText = undefined;
    this.warningSubText = undefined;
    this.warningCountdownText = undefined;
    this.pendingEnemies = [];
    this.hadPredators = false;
    const d = difficulty(this.level);
    this.waveTimer = this.sandbox
      ? Infinity
      : this.challengeId === 'night_bats'
      ? 8
      : this.challengeId === 'predator_onslaught'
      ? 10
      : this.challengeId === 'royal_hatchling'
      ? 12
      : this.challengeId === 'apex_havoc'
      ? 14
      : this.challengeId === 'boss_rush'
      ? 8
      : this.timeTrial
      ? 25
      : this.roguelike
      ? 11
      : d.firstWaveDelay;
    this.webs = [];
    this.pinecones = [];
    this.missiles = [];
  }

  hasCompanion(key: string): boolean {
    return this.pets.some((p) => p.key === key || (p as any).morphedKey === key);
  }

  getActiveCompanionKeys(): string[] {
    const keys: string[] = [];
    for (const p of this.pets) {
      keys.push(p.key);
      const mk = (p as any).morphedKey;
      if (mk && mk !== p.key) keys.push(mk);
    }
    return keys;
  }

  hasSynergy(id: string): boolean {
    return getActivePetSynergies(this.getActiveCompanionKeys()).some((s) => s.id === id);
  }

  hasFlockSynergy(id: string): boolean {
    const keys = this.getActiveCompanionKeys();
    const matureOrRoyal = this.birds.filter((b) => b.stage >= 2).length;
    return evaluateFlockSynergies(keys, this.birds.length, matureOrRoyal).some((s) => s.id === id && s.active);
  }

  getPetDamageMult(): number {
    return this.hasFlockSynergy('flock_hunters') ? 1.15 : 1.0;
  }

  openEchoMorphPicker(echoPet: Pet) {
    const existing = document.getElementById('echo-morph-picker');
    if (existing) existing.remove();

    const companions: { key: string; label: string; kind: 'ground' | 'air' | 'perch' }[] = [
      { key: 'chameleon', label: '🦊 Echo (Reset)', kind: 'ground' },
      { key: 'butterfly', label: '🦋 Flutter', kind: 'air' },
      { key: 'snail', label: '🐌 Mossy', kind: 'ground' },
      { key: 'hedgehog', label: '🦔 Spiky', kind: 'ground' },
      { key: 'badger', label: '🦡 Barnaby', kind: 'ground' },
      { key: 'porcupine', label: '🪡 Bristle', kind: 'ground' },
      { key: 'squirrel', label: '🐿️ Nutty', kind: 'ground' },
      { key: 'woodpecker', label: '🪶 Pip', kind: 'perch' },
      { key: 'otter', label: '🦢 Gully', kind: 'air' },
      { key: 'mole', label: '💣 Rocky', kind: 'ground' },
      { key: 'hound', label: '🐕 Bramble', kind: 'ground' },
      { key: 'mama', label: '🕊️ Mama', kind: 'air' },
      { key: 'owl', label: '🦉 Owl', kind: 'perch' },
      { key: 'cricket', label: '🦗 Chirpy', kind: 'ground' },
      { key: 'frog', label: '🐸 Bouncer', kind: 'ground' },
      { key: 'hummingbird', label: '🐦 Hummer', kind: 'air' },
      { key: 'firefly', label: '✨ Sparky', kind: 'air' },
      { key: 'ferret', label: '🐾 Fang', kind: 'ground' },
      { key: 'magpie', label: '🐵🥷 Grimm', kind: 'ground' },
      { key: 'robin', label: '🐦 Rusty', kind: 'air' },
      { key: 'hen', label: '🐔 Goldie', kind: 'ground' },
      { key: 'nightingale', label: '🐨🎵 Melody', kind: 'perch' },
      { key: 'phoenix_chick', label: '🔥 Asher', kind: 'air' },
      { key: 'dragonfly', label: '🐉 Dart', kind: 'air' },
    ];

    const panel = document.createElement('div');
    panel.id = 'echo-morph-picker';
    Object.assign(panel.style, {
      position: 'fixed',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
      zIndex: '10000',
      background: 'rgba(18, 28, 34, 0.94)',
      border: '2px solid #2dd4bf',
      borderRadius: '14px',
      padding: '12px 14px',
      maxWidth: '420px',
      boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
      fontFamily: 'system-ui, sans-serif',
      color: '#ecfeff',
    });

    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '8px',
      fontWeight: '700',
      fontSize: '14px',
    });
    header.innerHTML = '<span>🦊 Echo Morph — Choose Companion</span>';
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    Object.assign(closeBtn.style, {
      background: 'transparent',
      border: 'none',
      color: '#94a3b8',
      cursor: 'pointer',
      fontSize: '15px',
    });
    closeBtn.onclick = () => panel.remove();
    header.appendChild(closeBtn);
    panel.appendChild(header);

    const grid = document.createElement('div');
    Object.assign(grid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: '6px',
    });

    const curKey = (echoPet as any).morphedKey ?? 'chameleon';
    for (const c of companions) {
      const btn = document.createElement('button');
      btn.textContent = c.label;
      const isCur = curKey === c.key;
      Object.assign(btn.style, {
        padding: '6px 8px',
        borderRadius: '8px',
        border: isCur ? '1.5px solid #2dd4bf' : '1px solid rgba(148,163,184,0.35)',
        background: isCur ? 'rgba(45, 212, 191, 0.25)' : 'rgba(30, 41, 59, 0.85)',
        color: '#f8fafc',
        fontSize: '12px',
        cursor: 'pointer',
        textAlign: 'left',
      });
      btn.onclick = () => {
        (echoPet as any).morphedKey = c.key === 'chameleon' ? undefined : c.key;
        if (echoPet.flyer) {
          echoPet.flyer.spr.destroy();
          echoPet.flyer = undefined;
        }
        if (c.kind === 'ground') {
          echoPet.baseY = 620;
          echoPet.img.setOrigin(0.5, 1);
          echoPet.img.y = 620;
          if (c.key === 'badger') (echoPet as any).badgerState = 'roam';
          if (c.key === 'ferret') {
            (echoPet as any).ferretState = 'roam';
            (echoPet as any).ferretCd = 0;
          }
          if (c.key === 'hound') (echoPet as any).houndState = 'roam';
          if (c.key === 'frog') {
            (echoPet as any).frogState = 'idle';
            (echoPet as any).frogHopT = 0;
          }
        } else if (c.kind === 'air') {
          echoPet.baseY = 300;
          echoPet.img.setOrigin(0.5, 0.5);
          echoPet.img.y = 300;
          (echoPet as any).wy = 300;
          if (c.key === 'mama' || c.key === 'magpie') {
            echoPet.flyer = makeFlyer(this, c.key, echoPet.img.x, 300, 11, 2);
            echoPet.flyer.spr.setScale(0.85);
            echoPet.flyer.body.setAlpha(0.001);
            echoPet.flyer.wing.setAlpha(0.001);
            echoPet.flyer.wingBack?.setAlpha(0.001);
            (echoPet as any).mamaState = 'fly';
          }
          if (c.key === 'otter') (echoPet as any).pelicanState = 'patrol';
          if (c.key === 'firefly') (echoPet as any).fireflyAuraTimer = 1;
        } else {
          const sp = this.spots[2] ?? this.spots[0];
          const py = sp ? sp.y - 12 : 480;
          echoPet.baseY = py;
          echoPet.img.setOrigin(0.5, 0.5);
          echoPet.img.setPosition(sp ? sp.x : 750, py);
          if (c.key === 'owl') (echoPet as any).owlState = 'perch';
          if (c.key === 'woodpecker') (echoPet as any).wpState = 'perch';
        }
        echoPet.timer = 0.25;
        this.burst(echoPet.img.x, echoPet.img.y - 14, 0x2dd4bf, 14);
        this.toast(`Echo morphed into ${c.label}!`);
        panel.remove();
      };
      grid.appendChild(btn);
    }
    panel.appendChild(grid);
    document.body.appendChild(panel);
  }

  barkAllPredators() {
    this.predators.forEach((p) => {
      p.stun = 1.8;
      this.burst(p.spr.x, p.spr.y, 0xf59e0b, 10);
    });
  }

  spawnSpiderWeb(x: number, y: number) {
    if (this.webs.length >= 8) {
      const oldest = this.webs.shift();
      oldest?.destroy();
    }
    const web = this.add.image(x, y, 'spider_web').setDepth(8).setInteractive({ useHandCursor: true });
    web.on('pointerdown', () => {
      this.burst(web.x, web.y, 0xffffff, 12);
      this.webs = this.webs.filter((w) => w !== web);
      web.destroy();
    });
    this.time.delayedCall(22000, () => {
      if (web.active) {
        this.webs = this.webs.filter((w) => w !== web);
        web.destroy();
      }
    });
    this.webs.push(web);
  }

  shootSilkProjectile(x: number, y: number, target: Bird) {
    const angle = Phaser.Math.Angle.Between(x, y, target.spr.x, target.spr.y);
    const speed = 440;
    const img = this.add.image(x, y, 'silk_projectile').setDepth(14).setScale(1.2);
    this.silkProjectiles.push({
      img,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      targetBird: target,
      life: 2.2,
    });
    this.burst(x, y, 0xffffff, 6);
  }

  private playPineconeExplosion(x: number, y: number, byPlayer: boolean) {
    // 1. Bright core flash
    const core = this.add.circle(x, y, 16, byPlayer ? 0xfef08a : 0xffedd5, 0.95).setDepth(17);
    this.tweens.add({
      targets: core,
      scale: 3.4,
      alpha: 0,
      duration: 240,
      ease: 'Cubic.easeOut',
      onComplete: () => core.destroy(),
    });

    // 2. Fiery shockwave ring
    const ring = this.add.circle(x, y, 14, 0x000000, 0).setStrokeStyle(5, byPlayer ? 0xf59e0b : 0xef4444, 0.95).setDepth(17);
    this.tweens.add({
      targets: ring,
      scale: 5.5,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // 3. Billowing smoke puffs
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const puff = this.add.circle(x, y, Phaser.Math.Between(10, 16), 0x44403c, 0.72).setDepth(16.5);
      this.tweens.add({
        targets: puff,
        x: x + Math.cos(ang) * Phaser.Math.Between(34, 64),
        y: y + Math.sin(ang) * Phaser.Math.Between(28, 56) - 16,
        scale: 2.0,
        alpha: 0,
        duration: 460 + i * 35,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }

    // 4. Ember bursts + camera shake
    this.burst(x, y, 0xf59e0b, 18);
    this.burst(x, y, 0xef4444, 12);
    this.cameras.main.shake(140, 0.0055);
  }

  throwPinecone(x: number, y: number) {
    const pc = this.add.image(x, y, 'pinecone').setDepth(16).setScale(1.25).setInteractive({ useHandCursor: true });
    const GRAVITY = 520;
    let vx = Phaser.Math.Between(-140, 140);
    let vy = -Phaser.Math.Between(370, 440);

    // Aim ballistically toward the nearest active predator if one is present
    const targetPred = this.nearestPredator(x, y);
    if (
      targetPred &&
      !targetPred.dying &&
      !targetPred.gone &&
      !(targetPred.kind === 'vulture' && targetPred.vultureState === 'dormant')
    ) {
      const tFlight = Phaser.Math.Clamp(Math.hypot(targetPred.spr.x - x, targetPred.spr.y - y) / 420, 0.65, 1.15);
      vx = Phaser.Math.Clamp((targetPred.spr.x - x) / tFlight, -460, 460);
      vy = (targetPred.spr.y - y - 0.5 * GRAVITY * tFlight * tFlight) / tFlight;
    }

    const spin = (vx >= 0 ? 1 : -1) * Phaser.Math.Between(180, 320);
    let age = 0;
    let detonated = false;

    const detonate = (byPlayer: boolean) => {
      if (detonated) return;
      detonated = true;
      this.events.off('update', step);
      const ex = pc.x;
      const ey = pc.y;
      this.pinecones = this.pinecones.filter((p) => p !== pc);
      pc.destroy();

      this.playPineconeExplosion(ex, ey, byPlayer);

      // Blast nearby predators (high damage!)
      for (const pr of this.predators) {
        if (pr.dying || pr.gone) continue;
        if (pr.kind === 'vulture' && pr.vultureState === 'dormant') continue;
        if (Math.hypot(pr.spr.x - ex, pr.spr.y - ey) < 145) {
          pr.hit(byPlayer ? 12 : 10, ex, ey);
        }
      }

      // Risk & reward: blast hurts/kills ANY bird caught in the radius, even if clicked!
      for (const b of [...this.birds]) {
        if (b.dead || b.hidden) continue;
        if (Math.hypot(b.spr.x - ex, b.spr.y - ey) < 115) {
          this.floatText(b.spr.x, b.spr.y - 22, '💥 BOOM!', '#ef4444', '#450a0a');
          this.killBird(b, 'starved');
        }
      }

      if (byPlayer) {
        this.floatText(ex, ey - 18, '💥 +300c!', '#fbbf24', '#78350f');
        this.dropCoin(ex - 20, ey, 100, 'coin_gold');
        this.dropCoin(ex, ey - 15, 100, 'coin_gold');
        this.dropCoin(ex + 20, ey, 100, 'coin_gold');
      }
    };

    const step = (_time: number, deltaMs: number) => {
      if (detonated || !pc.active) {
        this.events.off('update', step);
        return;
      }
      const dt = Math.min(deltaMs / 1000, 0.05) * this.timeDilationFactor;
      age += dt;
      vy += GRAVITY * dt;
      pc.x += vx * dt;
      pc.y += vy * dt;
      pc.angle += spin * dt;

      if (pc.x < 60) {
        pc.x = 60;
        vx = Math.abs(vx) * 0.75;
      } else if (pc.x > W - 60) {
        pc.x = W - 60;
        vx = -Math.abs(vx) * 0.75;
      }

      // Direct hit on an active predator
      if (age > 0.15) {
        for (const pr of this.predators) {
          if (pr.dying || pr.gone) continue;
          if (pr.kind === 'vulture' && pr.vultureState === 'dormant') continue;
          if (Math.hypot(pr.spr.x - pc.x, pr.spr.y - pc.y) < 38) {
            detonate(false);
            return;
          }
        }
      }

      // Ground impact
      if (pc.y >= 605) {
        pc.y = 605;
        detonate(false);
      }
    };

    this.events.on('update', step);
    pc.once('destroy', () => this.events.off('update', step));
    pc.on('pointerdown', () => detonate(true));
    this.pinecones.push(pc);
  }

  triggerChronoSlowMo(sourceX: number, sourceY: number) {
    if (this.chronoSlowMoActive) return;
    this.chronoSlowMoActive = true;
    this.chronoSlowMoTimer = 6.8;
    this.timeDilationFactor = 0.28;

    playChronoSlowSound();

    // Visual: expanding cyan temporal shockwave ring
    const shockwave = this.add.graphics().setDepth(26);
    this.tweens.addCounter({
      from: 15,
      to: 650,
      duration: 650,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const r = tw.getValue() ?? 15;
        const progress = Math.max(0, Math.min(1, (r - 15) / 635));
        shockwave.clear();
        shockwave.lineStyle(4 * (1 - progress), 0x38bdf8, 1 - progress);
        shockwave.strokeCircle(sourceX, sourceY, r);
      },
      onComplete: () => {
        shockwave.destroy();
      },
    });

    this.burst(sourceX, sourceY, 0x06b6d4, 18);
    this.burst(sourceX, sourceY, 0xa5f3fc, 12);
    this.floatText(sourceX, sourceY - 35, '⏳ CHRONO WARP! (TIME DILATION 0.28x)', '#38bdf8', '#083344');

    if (!this.chronoVignette) {
      this.chronoVignette = this.add.graphics().setDepth(24);
    }
    this.renderChronoVignette();
  }

  endChronoSlowMo() {
    if (!this.chronoSlowMoActive) return;
    this.chronoSlowMoActive = false;
    this.timeDilationFactor = 1.0;
    this.chronoCooldown = 20 + Math.random() * 5;

    playChronoResumeSound();

    if (this.chronoVignette) {
      this.chronoVignette.clear();
      this.chronoVignette.destroy();
      this.chronoVignette = undefined;
    }
    if (this.chronoWardGfx) {
      this.chronoWardGfx.clear();
      this.chronoWardGfx.destroy();
      this.chronoWardGfx = undefined;
    }

    this.floatText(W / 2, 75, '⌛ Normal Time Resumed!', '#a5f3fc', '#083344');
  }

  isAboveChronoSlime(x: number, y: number, radius = 40): boolean {
    return this.chronoSlimeTrails.some(
      (s) => Math.abs(x - s.x) < radius && y <= s.y + 16
    );
  }

  private renderChronoVignette() {
    if (!this.chronoVignette) return;
    this.chronoVignette.clear();
    // Glowing cyan temporal edge border
    this.chronoVignette.lineStyle(8, 0x06b6d4, 0.45);
    this.chronoVignette.strokeRect(4, 4, W - 8, H - 8);
    this.chronoVignette.lineStyle(3, 0x38bdf8, 0.7);
    this.chronoVignette.strokeRect(8, 8, W - 16, H - 16);
  }

  addChronoSlime(x: number, y: number) {
    if (this.chronoSlimeTrails.length > 25) {
      const old = this.chronoSlimeTrails.shift();
      old?.gfx.destroy();
    }
    const gfx = this.add.graphics().setDepth(3);
    gfx.fillStyle(0x06b6d4, 0.45);
    gfx.fillEllipse(x, y, 24, 8);
    gfx.fillStyle(0xa5f3fc, 0.7);
    gfx.fillCircle(x, y, 3.5);
    this.chronoSlimeTrails.push({ x, y, life: 8.5, maxLife: 8.5, gfx });
  }

  preload() {
    // Pure procedural & generative vector textures
  }

  create() {
    this.coinText = undefined;
    this.gemText = undefined;
    this.topGemText = undefined;
    this.birdText = undefined as any;
    this.shops = [];
    this.birds = [];
    this.dyingBirds = [];
    this.foods = [];
    this.coinList = [];
    this.predators = [];
    this.pets = [];
    this.gliders = [];
    this.geckos = [];
    this.missiles = [];
    this.silkProjectiles = [];
    this.webs = [];
    this.pinecones = [];
    this.chronoSlowMoActive = false;
    this.chronoSlowMoTimer = 0;
    this.chronoCooldown = 18;
    this.timeDilationFactor = 1.0;
    this.chronoVignette = undefined;
    this.chronoSlimeTrails = [];
    this.sceneryImages = [];
    this.spots = [];
    this.treeTrunkGfx = undefined;
    this.treeCanopyGfx = undefined;
    this.treeFgGfx = undefined;
    this.ended = false;
    this.gamePaused = false;
    this.modal = false;
    this.tutSeen.clear();
    this.tutorialSkipped = false;
    this.tutCooldown = 0;
    this.stagePlayTime = 0;
    this.bankBox = undefined;
    this.victoryShowcase3D?.destroy();
    this.victoryShowcase3D = undefined;
    this.clearActiveTutorial(true);

    const save = loadSave();
    makeTextures(this);

    const ws = getWorldAndStage(this.level);
    const layoutKey = this.sandbox
      ? 'sandbox'
      : this.challengeId
      ? `challenge_${this.challengeId}`
      : `world_${ws.worldId}_stage_${ws.stageNum}`;
    this.currentLayout = loadLevelLayout(layoutKey, this.sandbox ? 1 : ws.worldId);
    this.levelDesigner = new LevelDesigner(this);
    this.input.keyboard?.on('keydown-F2', () => this.levelDesigner.toggle());

    this.drawBackground();
    this.drawTree();
    this.stage3D?.destroy();
    this.stage3D = new Stage3D(this);
    this.initStickBug();
    this.buildToolbar();
    this.buildHud();

    if (this.testSandbox) {
      this.testSandboxUI = new TestSandboxUI(this);
      this.events.once('shutdown', () => {
        this.testSandboxUI?.destroy();
        this.testSandboxUI = undefined;
      });
      this.events.once('destroy', () => {
        this.testSandboxUI?.destroy();
        this.testSandboxUI = undefined;
      });
      this.toast('🧪 Test Sandbox Active! Summon anything from the panel.');
    }

    if (this.sandbox) {
      const saved = loadSave().sandbox?.birds;
      const list: SavedBird[] =
        saved && saved.length > 0
          ? saved
          : [
              { stage: 0, units: 0, mama: false, rare: false, species: 'sparrow' },
              { stage: 0, units: 0, mama: false, rare: false, species: 'canary' },
            ];
      list.forEach((sb) => {
        const b = new Bird(
          this,
          Phaser.Math.Between(150, 750),
          Phaser.Math.Between(120, 400),
          sb.stage,
          sb.mama,
          sb.rare,
          sb.species ?? 'sparrow'
        );
        b.units = sb.units;
        if (sb.name) b.applyName(sb.name);
        if (sb.hidden) {
          b.hidden = true;
          b.spr.setVisible(false);
          b.shadow?.setVisible(false);
        }
        if (sb.hometown) b.hometown = sb.hometown;
        if (sb.purchaseDate) b.purchaseDate = sb.purchaseDate;
        if (sb.mentalState) b.mentalState = sb.mentalState;
        if (sb.additionalNotes && sb.additionalNotes !== 'LOVES BIRD SEED AND SOARING.') {
          b.additionalNotes = sb.additionalNotes;
        }
        if (sb.colorVariant) b.applyColorVariant(sb.colorVariant);
        this.birds.push(b);
      });
      this.time.addEvent({ delay: 4000, loop: true, callback: () => this.saveSandbox() });
    } else {
      if (ws.worldId === 5) {
        // Pure Boss Arena (Insaniquarium Tank 5 style): absolutely zero songbirds!
        this.birds = [];
    this.dyingBirds = [];
        AviaryScene.suspendedGame = undefined;
        patchSave({ suspendedSession: undefined });
      } else if (this.initData?.restoredBirds && this.initData.restoredBirds.length > 0) {
        this.initData.restoredBirds.forEach((rb, i) => {
          const bx = 260 + (i % 5) * 120 + Phaser.Math.Between(-15, 15);
          const by = 200 + Math.floor(i / 5) * 80 + Phaser.Math.Between(-15, 15);
          const b = new Bird(this, bx, by, rb.stage, rb.mama, rb.rare, rb.species || 'sparrow');
          b.units = rb.units ?? 0;
          this.birds.push(b);
        });
      } else {
        const restoredCount = this.initData?.restoredBirdCount;
        if (restoredCount !== undefined && restoredCount > 0) {
          for (let i = 0; i < restoredCount; i++) {
            const stage = this.level === 1 ? 0 : 1;
            const bx = 340 + (i % 4) * 140;
            const by = 230 + (i % 2) * 60;
            this.birds.push(new Bird(this, bx, by, stage, false, false, 'sparrow'));
          }
        } else if (this.challengeId === 'royal_hatchling') {
          const royalChick = new Bird(this, 420, 260, 0, false, false, 'sparrow');
          royalChick.isRoyal = true;
          royalChick.name = '👑 Prince Chirp';
          royalChick.units = 0;
          royalChick.updateTextures();
          const companion = new Bird(this, 620, 280, 1, false, false, 'sparrow');
          this.birds.push(royalChick, companion);
        } else if (this.challengeId === 'apex_havoc') {
          const mama1 = new Bird(this, 360, 240, 2, true, false, 'mama');
          const mama2 = new Bird(this, 680, 240, 2, true, false, 'mama');
          const falcon = new Bird(this, 500, 190, 2, false, false, 'piranha_finch');
          this.birds.push(mama1, mama2, falcon);
          const gecko = new CinderGecko(this, 240, 320);
          this.geckos.push(gecko);
        } else if (this.challengeId === 'boss_rush') {
          this.birds.push(
            new Bird(this, 360, 250, 2, false, false, 'sparrow'),
            new Bird(this, 500, 220, 2, false, false, 'sparrow'),
            new Bird(this, 640, 270, 2, false, false, 'sparrow'),
            new Bird(this, 450, 320, 2, true, false, 'mama')
          );
          this.weapon = Math.max(this.weapon, 1);
        } else if (ws.worldId === 5) {
          // World 5 Pure Boss Arena: zero songbirds!
        } else if (this.roguelike) {
          this.birds.push(
            new Bird(this, 380, 250, 1, false, false, 'sparrow'),
            new Bird(this, 620, 300, 1, false, false, 'sparrow')
          );
        } else if (this.level === 1) {
          this.birds.push(new Bird(this, 500, 260, 0, false, false, 'sparrow'));
        } else {
          this.birds.push(
            new Bird(this, 380, 250, 1, false, false, 'sparrow'),
            new Bird(this, 620, 300, 1, false, false, 'sparrow')
          );
        }
      }
      if (!this.sandbox && !this.timeTrial && !this.challengeId && !this.roguelike && ws.worldId !== 5) {
        this.time.addEvent({ delay: 5000, loop: true, callback: () => this.saveCampaignSession() });
        window.addEventListener('beforeunload', () => this.saveCampaignSession());
      }
      if (this.initData?.promptResume) {
        this.time.delayedCall(400, () => {
          this.toast('Welcome back! Campaign stage resumed.');
        });
      }
    }
    for (const k of this.petKeys) {
      if (k === 'nightingale') this.spots[5].reserved = true;
      this.pets.push(new Pet(this, k));
    }
    const activeSyns = getActivePetSynergies(this.petKeys);
    if (activeSyns.length > 0) {
      this.time.delayedCall(900, () => {
        const label = activeSyns.map((s) => `${s.icon} ${s.name}`).join(' • ');
        this.toast(`⚡ Synergies Active: ${label}`);
      });
    }

    if (ws.worldId === 5) {
      // Pure Boss Arena (Insaniquarium Tank 5 style): zero songbirds! All 16 companions + player weapons!
      this.birds.forEach((b) => {
        b.spr?.destroy();
        b.shadow?.destroy();
      });
      this.birds = [];
    this.dyingBirds = [];
      this.shadowRocBoss = new ShadowRocBoss(this);
    }

    // Wake and sleep event listeners for seamless menu pausing & resuming
    this.events.on('wake', () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.addEventListener('keydown', this.onKeyDown);
      this.refreshUi();
      this.openPauseModal(true);
    });

    if (this.initData?.promptResume) {
      this.openPauseModal(true);
    }

    this.events.on('sleep', () => {
      window.removeEventListener('keydown', this.onKeyDown);
    });

    window.addEventListener('keydown', this.onKeyDown);
    const onDeviceMotion = (e: DeviceMotionEvent) => {
      const acc = e.acceleration;
      const inc = e.accelerationIncludingGravity;
      let mag = 0;
      if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
        mag = Math.hypot(acc.x, acc.y, acc.z);
        if (mag > 12) this.catDeviceShakeAccum += mag * 14;
      } else if (inc && inc.x !== null && inc.y !== null && inc.z !== null) {
        mag = Math.abs(Math.hypot(inc.x, inc.y, inc.z) - 9.81);
        if (mag > 12) this.catDeviceShakeAccum += mag * 14;
      }
    };
    window.addEventListener('devicemotion', onDeviceMotion);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('devicemotion', onDeviceMotion);
      this.input.setDefaultCursor('default');
    });

    this.buildWeaponCursorTextures();
    this.weaponCursorImg = this.add.image(0, 0, 'weapon_cursor_0').setDepth(9999).setVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.activeTutorial) {
        this.handleTutorialClick(p);
        return;
      }
      if (this.ended || this.modal || this.gamePaused || p.y >= BAR_Y) return;
      if (this.potionMode) {
        this.usePotion(p.x, p.y);
        return;
      }

      // Priority 0: Generous 56px coin click magnet so clicking coins NEVER wastes $5 dropping a seed!
      let bestCoin: Coin | undefined;
      let bestCoinDist = 56;
      for (const c of this.coinList) {
        if (c.collected) continue;
        const d = Phaser.Math.Distance.Between(p.x, p.y, c.img.x, c.img.y);
        if (d < bestCoinDist) {
          bestCoinDist = d;
          bestCoin = c;
        }
      }
      if (bestCoin) {
        this.collectCoin(bestCoin, p.x, p.y);
        return;
      }

      // Priority: Free tangled birds when clicked by player!
      for (const b of this.birds) {
        if (!b.dead && !b.hidden && b.state === 'tangled' && Phaser.Math.Distance.Between(p.x, p.y, b.spr.x, b.spr.y) < 55 * b.scale) {
          b.breakFreeFromSilk();
          return;
        }
      }
      // In My Aviary, clicking on a bird pets it with chirps & hearts (does NOT open a modal!)
      if (this.sandbox) {
        for (const b of this.birds) {
          if (b.dead || b.hidden) continue;
          if (Phaser.Math.Distance.Between(p.x, p.y, b.spr.x, b.spr.y) < 45 * b.scale) {
            if (b.isFeeder) {
              this.floatText(b.spr.x, b.spr.y - 25, '🌾 Feeder Chick', '#ffffff', '#3a2412');
              this.burst(b.spr.x, b.spr.y, 0xffd54f, 4);
              return;
            }
            if (b.isMamaSpawn) {
              this.floatText(b.spr.x, b.spr.y - 25, '🥚 Farm Chick (Mama)', '#ffd54f', '#422817');
              this.burst(b.spr.x, b.spr.y, 0xffd54f, 4);
              return;
            }
            const displayName = b.name ? b.name : b.species.name;
            playBirdChirpSound('warble', 1.0);
            playPettingSound();
            const colorPrefix = b.colorVariant === 'rainbow' ? '🌈 ' : b.colorVariant === 'translucent' ? '✨ ' : b.colorVariant === 'golden' ? '👑 ' : '';
            this.floatText(b.spr.x, b.spr.y - 25, `♥ ${colorPrefix}${displayName} ♥`, '#ff69b4', '#4a0e2e');
            this.burst(b.spr.x, b.spr.y, 0xff69b4, 6);
            return;
          }
        }
      } else {
        // In Campaign mode, clicking near a bird causes a joyful hop & chirp
        for (const b of this.birds) {
          if (b.dead || b.hidden) continue;
          if (Phaser.Math.Distance.Between(p.x, p.y, b.spr.x, b.spr.y) < 38 * b.scale) {
            playBirdChirpSound(b.stage === 0 ? 'peep' : 'chirp', 0.95);
            this.burst(b.spr.x, b.spr.y, 0xffe45e, 4);
            this.tweens.add({
              targets: b.flip,
              y: -8,
              duration: 90,
              yoyo: true,
            });
            break;
          }
        }
      }
      // In World 5, clicking a companion pet revives them if fainted, or heals them if hurt!
      if (ws.worldId === 5) {
        for (const pet of this.pets) {
          const px = pet.img?.x ?? (pet.flyer?.spr.x ?? -100);
          const py = pet.img?.y ?? (pet.flyer?.spr.y ?? -100);
          if (Phaser.Math.Distance.Between(p.x, p.y, px, py) < 55) {
            if (pet.fainted || pet.stunTimer > 0) {
              this.reviveCompanionPet(pet);
              return;
            }
            if (pet.hp < pet.maxHp) {
              this.healCompanionPet(pet, 30);
              return;
            }
          }
        }
      }

      // Check if clicked an incoming missile to intercept it!
      const now = this.time.now;
      for (const m of this.missiles) {
        if (m.destroyed) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, m.img.x, m.img.y) < 42) {
          this.interceptMissile(m);
          this.lastAttack = now;
          return;
        }
      }

      // If a cat is clinging to the player's weapon, disable all weapon attacks until shaken off!
      const clingingCat = this.predators.find((pr) => !pr.dying && pr.kind === 'cat' && pr.catState === 'cursor_cling');
      if (clingingCat) {
        const isTouch = (p as any).pointerType === 'touch';
        if (isTouch && Phaser.Math.Distance.Between(p.x, p.y, clingingCat.spr.x, clingingCat.spr.y) < 105) {
          clingingCat.grabCling(p.x, p.y);
          this.floatText(clingingCat.spr.x, clingingCat.spr.y - 36, '😾 SHAKE TO RECLAIM!', '#fde047', '#7f1d1d');
        } else {
          this.floatText(p.x, p.y - 24, isTouch ? '🚫 NO WEAPON! GRAB THE CAT!' : '🚫 WEAPON STOLEN! SHAKE OFF!', '#fca5a5', '#7f1d1d');
        }
        return;
      }

      // Check if clicked an incoming Void Orb to shoot it down!
      for (const vo of this.voidOrbs) {
        if (vo.destroyed) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, vo.spr.x, vo.spr.y) < vo.radius + 30) {
          vo.hit(WEAPON_DMG[this.weapon]);
          playWeaponSound(this.weapon);
          this.playAttackFx(this.weapon, p.x, p.y, undefined);
          this.lastAttack = now;
          return;
        }
      }

      // Check if clicked Malakor the Sovereign Shadow Roc!
      if (this.shadowRocBoss && !this.shadowRocBoss.dying) {
        const d = Phaser.Math.Distance.Between(p.x, p.y, this.shadowRocBoss.spr.x, this.shadowRocBoss.spr.y);
        if (d < this.shadowRocBoss.radius + 50) {
          const dmg = WEAPON_DMG[this.weapon];
          this.shadowRocBoss.hit(dmg, p.x, p.y, true);
          playWeaponSound(this.weapon);
          this.playAttackFx(this.weapon, p.x, p.y, undefined);
          this.lastAttack = now;
          return;
        }
      }

      // 1. Check if Gorgon the Glutton is present
      const glutton = this.predators.find((pr) => !pr.dying && pr.kind === 'glutton');
      if (glutton) {
        // In Glutton presence, clicks always drop food seeds directly into his path!
        // Never blocks clicks with "IMMUNE"!
        this.dropFood(p.x, p.y);
        this.floatText(p.x, p.y - 15, '🌽 FEED GORGON!', '#84cc16', '#1a2e05');
        return;
      }

      // 2. Check for regular combat predators (Fighting Mode vs Normal Mode)
      const combatPredators = this.predators.filter((pr) => !pr.dying && pr.kind !== 'glutton');
      if (combatPredators.length > 0) {
        if (this.roguelike && this.roguelikeState) {
          const minCd = 200 * this.roguelikeState.fireRateMult;
          if (now - this.lastAttack < minCd) return;
        }
        // FIGHTING MODE:
        // Clicks fire weapons at predators. Does NOT drop food in open air, preventing wasted coins!
        let hitAny = false;
        const baseDmg = WEAPON_DMG[this.weapon] + (this.roguelikeState?.dmgBonus ?? 0);
        for (const pr of combatPredators) {
          const d = Phaser.Math.Distance.Between(p.x, p.y, pr.spr.x, pr.spr.y);
          if (d < pr.radius + 40) {
            pr.hit(baseDmg, p.x, p.y);
            if (this.roguelikeState && this.roguelikeState.splashRatio > 0) {
              const splashDmg = Math.max(1, Math.round(baseDmg * this.roguelikeState.splashRatio));
              for (const other of combatPredators) {
                if (other !== pr && !other.dying && Phaser.Math.Distance.Between(pr.spr.x, pr.spr.y, other.spr.x, other.spr.y) < 120) {
                  other.hit(splashDmg, other.spr.x, other.spr.y);
                }
              }
            }
            playWeaponSound(this.weapon);
            this.playAttackFx(this.weapon, p.x, p.y, pr);
            hitAny = true;
            break;
          }
        }
        if (!hitAny) {
          // Fired at airspace towards cursor
          playWeaponSound(this.weapon);
          this.playAttackFx(this.weapon, p.x, p.y, undefined);
        }
        this.lastAttack = now;
        return;
      }

      // In World 5 (Pure Boss Arena with Titanoraptor), clicks in open airspace ALWAYS fire weapons towards the sky/boss, never dropping food!
      if (ws.worldId === 5 || this.shadowRocBoss) {
        playWeaponSound(this.weapon);
        this.playAttackFx(this.weapon, p.x, p.y, undefined);
        this.lastAttack = now;
        return;
      }

      // 3. Peaceful Mode: Normal food dropping (ignore clicks directly on the grass coin floor so missed coin clicks don't waste $5!)
      if (p.y > 578 && !this.sandbox) return;
      if (now - this.lastAttack < 300) return;
      this.dropFood(p.x, p.y);
    });
    this.refreshUi();
  }

  // ---------- scenery ----------
  private drawBackground() {
    const ws = getWorldAndStage(this.level);
    const th = themeFor(this.level);

    const g = this.add.graphics().setDepth(0);

    // 1. Sky Gradient
    g.fillGradientStyle(th.sky1, th.sky1, th.sky2, th.sky2, 1);
    g.fillRect(0, 0, W, 580);

    // 2. Radiant Sun with Multi-layered Corona
    g.fillStyle(th.sun, 0.18);
    g.fillCircle(170, 110, 130);
    g.fillStyle(th.sun, 0.35);
    g.fillCircle(170, 110, 85);
    g.fillStyle(th.sun, 0.7);
    g.fillCircle(170, 110, 52);
    g.fillStyle(0xffffff, 0.95);
    g.fillCircle(170, 110, 32);

    // 3. Volumetric 2.5D Sunbeams (God-Rays streaming down through canopy)
    const rays = this.add.graphics().setDepth(1);
    rays.setBlendMode(Phaser.BlendModes.ADD);
    rays.fillStyle(th.sun, 0.08);
    const rayAngles = [-0.48, -0.26, -0.08, 0.12, 0.32, 0.52];
    const sunX = 170;
    const sunY = 110;
    for (const ang of rayAngles) {
      rays.fillTriangle(
        sunX, sunY,
        sunX + Math.cos(ang + 0.45) * 850, sunY + Math.sin(ang + 0.45) * 850,
        sunX + Math.cos(ang + 0.58) * 880, sunY + Math.sin(ang + 0.58) * 880
      );
    }
    this.sunbeams = rays;

    // 4. Distant 3D Faceted Mountain Range (Atmospheric Depth Layer 1)
    const mPeaks = [
      { xL: -20, xP: 140, yP: 405, xR: 310 },
      { xL: 250, xP: 460, yP: 382, xR: 660 },
      { xL: 590, xP: 810, yP: 372, xR: 1010 },
      { xL: 930, xP: 1130, yP: 390, xR: W + 30 },
    ];
    for (const pk of mPeaks) {
      // Shaded right mountain slope
      g.fillStyle(th.hillFar, 0.62);
      g.fillTriangle(pk.xP, pk.yP, pk.xP + 18, 565, pk.xR, 565);
      // Sunlit left mountain slope
      g.fillStyle(th.hillFar, 0.44);
      g.fillTriangle(pk.xL, 565, pk.xP, pk.yP, pk.xP + 18, 565);
      // Warm sunlit ridge highlight on left slope
      g.fillStyle(0xffffff, 0.16);
      g.fillTriangle(pk.xL + (pk.xP - pk.xL) * 0.35, 510, pk.xP, pk.yP, pk.xP + 8, 510);
      // Crisp 3D ridge line
      g.lineStyle(2, 0xffffff, 0.22);
      g.lineBetween(pk.xP, pk.yP, pk.xP + 14, 520);
    }

    // Soft atmospheric valley mist band at mountain base
    g.fillStyle(th.sky2, 0.35);
    g.fillRect(0, 495, W, 65);

    // 5. Midground 3D Volumetric Rolling Forest Hills (Atmospheric Depth Layer 2)
    const draw3DHill = (hx: number, hy: number, hw: number, hh: number, baseCol: number, alpha = 1) => {
      // Deep base mass
      g.fillStyle(baseCol, alpha);
      g.fillEllipse(hx, hy, hw, hh);
      // Shaded lower-right belly
      g.fillStyle(0x050e0a, 0.14 * alpha);
      g.fillEllipse(hx + hw * 0.06, hy + hh * 0.08, hw * 0.92, hh * 0.85);
      // Sunlit upper-left 3D crest
      g.fillStyle(0xffffff, 0.12 * alpha);
      g.fillEllipse(hx - hw * 0.08, hy - hh * 0.14, hw * 0.72, hh * 0.52);
    };

    draw3DHill(280, 560, 860, 195, th.hillFar, 0.92);
    draw3DHill(960, 570, 930, 205, th.hillFar, 0.92);

    draw3DHill(120, 620, 740, 175, th.hillNear, 1);
    draw3DHill(640, 630, 880, 165, th.hillNear, 1);
    draw3DHill(1140, 620, 740, 175, th.hillNear, 1);

    // 6. Contoured 3D Forest Floor Base
    // Subtle dark horizon lip shadow
    g.fillStyle(0x040b07, 0.25);
    g.fillRect(0, 577, W, 5);
    g.fillStyle(th.ground, 1);
    g.fillRect(0, 580, W, 48);
    // Sunlit upper turf bevel
    g.fillStyle(0xffffff, 0.10);
    g.fillRect(0, 580, W, 8);
    g.fillStyle(th.ground2, 1);
    g.fillRect(0, 598, W, 28);
    // Deep foreground soil shadow band above toolbar
    g.fillStyle(0x040a06, 0.22);
    g.fillRect(0, 616, W, 12);

    // 7. 3D Layered Ground Grass Tufts & Sculpted Wildflowers
    const cols = [th.ground2, th.hillNear, th.ground];
    for (let i = 0; i < 280; i++) {
      const x = Math.random() * W;
      const y = 578 + Math.random() * 46;
      const h = 10 + Math.random() * 10;
      g.fillStyle(0x040a06, 0.18);
      g.fillTriangle(x + 1, y, x + 5, y, x + 4, y - h * 0.85);
      g.fillStyle(Phaser.Utils.Array.GetRandom(cols), 1);
      g.fillTriangle(x, y, x + 4.2, y, x + 2, y - h);
    }
    this.groundFlowers = [];
    const petals = [0xff7aa2, 0xffffff, 0xffd23f, 0xb48cff];
    for (let i = 0; i < 32; i++) {
      const x = Math.random() * W;
      const y = 590 + Math.random() * 30;
      const pCol = Phaser.Utils.Array.GetRandom(petals);
      this.groundFlowers.push({ x, y, color: pCol });
      g.fillStyle(0x000000, 0.22);
      g.fillEllipse(x, y + 2.5, 9, 4);
      g.fillStyle(pCol, 1);
      g.fillCircle(x - 2.2, y, 2.4);
      g.fillCircle(x + 2.2, y, 2.4);
      g.fillCircle(x, y - 2.2, 2.4);
      g.fillCircle(x, y + 2.2, 2.4);
      g.fillStyle(0xffe45e, 1);
      g.fillCircle(x, y, 2.0);
    }

    // --- 2.5D Midground Depth Scenery Props (Driven by Level Layout) ---
    this.drawSceneryProps();

    // 8. Clouds
    this.clouds = [];
    const hasSecretCloud = Math.random() < 0.35; // 35% chance per stage
    const secretIndex = hasSecretCloud ? Phaser.Math.Between(0, 4) : -1;

    for (let i = 0; i < 5; i++) {
      const c = this.add.image(Math.random() * W, 40 + Math.random() * 200, 'cloud').setAlpha(0.88).setDepth(1);
      const baseScale = 0.55 + Math.random() * 0.45;
      c.setScale(baseScale);
      c.setData('baseScale', baseScale);
      c.setData('isSecret', i === secretIndex);
      // Discreet interaction: NO hand cursor, blends naturally into the sky
      c.setInteractive();
      c.on('pointerdown', () => this.onCloudClick(c));
      this.clouds.push(c);
    }

    // 9. Ambient Drifting Motes / Particles (Depth 25)
    this.ambientMotes = [];
    const moteColor = ws.worldId === 3 ? 0xfbcfe8 : ws.worldId === 4 ? 0xf97316 : th.sun;
    const moteCount = ws.worldId === 4 ? 30 : 22;
    for (let i = 0; i < moteCount; i++) {
      const mote = this.add.circle(
        Phaser.Math.Between(20, W - 20),
        Phaser.Math.Between(20, 560),
        ws.worldId === 3 ? 2.5 + Math.random() * 2 : 1.5 + Math.random() * 2,
        moteColor,
        0.35 + Math.random() * 0.4
      ).setDepth(25);
      this.ambientMotes.push(mote);
    }

    // Top vines removed so all top HUD & toolbar buttons are clean and unobstructed
    if (this.challengeId === 'night_bats') {
      this.createNightAtmosphere();
    }
  }

  public drawSceneryProps() {
    for (const img of this.sceneryImages) {
      img.destroy();
    }
    this.sceneryImages = [];

    if (!this.currentLayout?.scenery) return;
    for (const sc of this.currentLayout.scenery) {
      const img = this.add
        .image(sc.x, sc.y, sc.texture)
        .setDepth(sc.depth ?? 1)
        .setScale(sc.scale ?? 1.0)
        .setFlipX(!!sc.flipX);
      this.sceneryImages.push(img);
      if (sc.texture === 'scenery_flower_bush') {
        this.groundFlowers.push({ x: sc.x, y: sc.y - 12, color: 0xff7aa2 });
      }
    }
  }

  public getGroundFlowers(): { x: number; y: number; color?: number }[] {
    if (!this.groundFlowers || this.groundFlowers.length === 0) {
      this.groundFlowers = [
        { x: 140, y: 595, color: 0xff7aa2 },
        { x: 260, y: 602, color: 0xffd23f },
        { x: 420, y: 592, color: 0xb48cff },
        { x: 580, y: 608, color: 0xffffff },
        { x: 740, y: 596, color: 0xff7aa2 },
        { x: 910, y: 604, color: 0xffd23f },
        { x: 1080, y: 593, color: 0xb48cff },
        { x: 1190, y: 602, color: 0xff7aa2 },
      ];
    }
    return this.groundFlowers;
  }

  public redrawLevelLayout() {
    this.drawSceneryProps();
    this.drawTree();
    this.stage3D?.rebuildEnvironment();
  }

  public reloadDefaultLayout() {
    const ws = getWorldAndStage(this.level);
    const layoutKey = this.sandbox
      ? 'sandbox'
      : this.challengeId
      ? `challenge_${this.challengeId}`
      : `world_${ws.worldId}_stage_${ws.stageNum}`;
    this.currentLayout = getDefaultLevelDesign(this.sandbox ? 1 : ws.worldId, layoutKey);
    this.redrawLevelLayout();
  }

  private createNightAtmosphere() {
    // 1. Deep Midnight Blue Ambient Sky Filter
    const night = this.add.graphics().setDepth(2);
    night.fillStyle(0x070b1e, 0.76);
    night.fillRect(0, 0, W, H);

    // 2. Luminous Silver Crescent Moon
    const moon = this.add.graphics().setDepth(3);
    // Outer Moon Aura
    moon.fillStyle(0x93c5fd, 0.18);
    moon.fillCircle(W - 140, 95, 38);
    // Moon body
    moon.fillStyle(0xf8fafc, 0.95);
    moon.fillCircle(W - 140, 95, 26);
    // Dark cutout for delicate crescent
    moon.fillStyle(0x070b1e, 1);
    moon.fillCircle(W - 128, 88, 22);

    // 3. Twinkling Night Stars
    for (let i = 0; i < 28; i++) {
      const sx = Phaser.Math.Between(30, W - 30);
      const sy = Phaser.Math.Between(25, 340);
      const star = this.add.circle(sx, sy, Math.random() < 0.25 ? 2.2 : 1.2, 0xe0e7ff, 0.4 + Math.random() * 0.5).setDepth(3);
      this.tweens.add({
        targets: star,
        alpha: 0.1,
        duration: 900 + Math.random() * 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 4. Glowing Midnight Fireflies
    for (let i = 0; i < 14; i++) {
      const fx = Phaser.Math.Between(80, W - 80);
      const fy = Phaser.Math.Between(180, 560);
      const fly = this.add.circle(fx, fy, 2.5, 0x67e8f9, 0.75).setDepth(22);
      this.tweens.add({
        targets: fly,
        x: fx + Phaser.Math.Between(-40, 40),
        y: fy + Phaser.Math.Between(-30, 30),
        alpha: { from: 0.2, to: 0.9 },
        duration: 2200 + Math.random() * 1600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private onCloudClick(c: Phaser.GameObjects.Image) {
    const isSecret = c.getData('isSecret');
    const baseScale = (c.getData('baseScale') as number) || 0.8;

    // Fixed non-compounding bounce tween (prevents cloud from being smeared or stretched!)
    this.tweens.killTweensOf(c);
    c.setScale(baseScale);
    this.tweens.add({
      targets: c,
      scaleX: baseScale * 1.15,
      scaleY: baseScale * 0.9,
      duration: 110,
      yoyo: true,
      onComplete: () => c.setScale(baseScale),
    });

    if (isSecret) {
      this.cloudClicks++;
      this.burst(c.x + Phaser.Math.Between(-15, 15), c.y + 15, 0x60a5fa, 2);
      if (this.cloudClicks >= 5) {
        this.cloudClicks = 0;
        c.setData('isSecret', false); // Trigger once per level
        this.startRainDance();
      }
    }
  }

  peekStickBug() {
    if (this.stage3D?.stickBug) {
      this.stage3D.stickBug.eyeOpen = 1.0;
      this.time.delayedCall(2200, () => {
        if (this.stage3D?.stickBug && !this.stage3D.stickBug.isDancing) {
          this.stage3D.stickBug.eyeOpen = 0.0;
        }
      });
      return;
    }

    if (!this.frogmouth || !this.frogmouth.active) return;
    const img = this.frogmouth.getAt(0) as any;
    if (img && img.active && typeof img.setTexture === 'function') {
      const ws = getWorldAndStage(this.level);
      const worldId = this.sandbox ? 1 : ws.worldId;
      img.setTexture(`stick_bug_peeking_${worldId}`);
      this.time.delayedCall(2200, () => {
        if (img && img.active && typeof img.setTexture === 'function') {
          img.setTexture(`stick_bug_hidden_${worldId}`);
        }
      });
    }
  }

  checkNestRaid(pred: Predator, dt: number) {
    if (pred.dying || pred.stun > 0) return;
    for (const s of this.spots) {
      if (!s.nest || (s.nestStage ?? 0) <= 0) continue;
      const d = Phaser.Math.Distance.Between(pred.spr.x, pred.spr.y, s.x, s.y);
      if (d < pred.radius + 32) {
        s.nestRaidCooldown = (s.nestRaidCooldown ?? 0) - dt;
        if (s.nestRaidCooldown <= 0) {
          s.nestRaidCooldown = 1.6;
          s.nestStage = Math.max(0, (s.nestStage ?? 1) - 1);
          this.drawNest(s);
          this.burst(s.x, s.y, 0x8a5528, 14);
          this.burst(s.x, s.y, 0xef4444, 8);
          this.cameras.main.shake(120, 0.0035);

          if (s.egg) {
            s.egg.destroy();
            s.egg = undefined;
            this.floatText(s.x, s.y - 45, '🥚 EGG DESTROYED!', '#ef4444', '#450a0a');
            this.toast('A predator smashed an egg in the nest!');
          } else if (s.nestStage <= 0) {
            s.reserved = false;
            this.floatText(s.x, s.y - 35, '💥 NEST DESTROYED!', '#ef4444', '#450a0a');
            this.toast('A predator completely demolished a nest!');
          } else {
            this.floatText(s.x, s.y - 35, `💥 NEST TRAMPLED! (${s.nestStage}/6)`, '#f97316', '#7c2d12');
            this.toast('A predator is attacking a nest! Drive it away!');
          }
        }
      }
    }
  }

  drawNest(s: Spot) {
    if (s.nestGfx) {
      s.nestGfx.clear();
    }
    const stage = Phaser.Math.Clamp(s.nestStage ?? 0, 0, 6);

    if (stage <= 0) {
      if (s.nestImg) {
        s.nestImg.setVisible(false);
      }
      return;
    }

    const texKey = `nest_stage_${stage}`;
    if (!s.nestImg || !s.nestImg.scene) {
      s.nestImg = this.add.image(s.x, s.y + 5, texKey).setDepth(4);
    } else {
      s.nestImg.setPosition(s.x, s.y + 5).setTexture(texKey).setVisible(true);
    }
  }

  public drawTree() {
    const ws = getWorldAndStage(this.level);
    const worldId = this.sandbox ? 1 : ws.worldId;

    if (!this.treeTrunkGfx || !this.treeTrunkGfx.scene) this.treeTrunkGfx = this.add.graphics().setDepth(2);
    if (!this.treeCanopyGfx || !this.treeCanopyGfx.scene) this.treeCanopyGfx = this.add.graphics().setDepth(3);
    if (!this.treeFgGfx || !this.treeFgGfx.scene) this.treeFgGfx = this.add.graphics().setDepth(4);

    const canopy = this.treeCanopyGfx;
    const trunkGfx = this.treeTrunkGfx;
    const fgGfx = this.treeFgGfx;

    canopy.clear();
    trunkGfx.clear();
    fgGfx.clear();

    // Clean up old nest graphics & 3D nest images
    for (const s of this.spots) {
      if (s.nestGfx) {
        s.nestGfx.destroy();
        s.nestGfx = undefined;
      }
      if (s.nestImg) {
        s.nestImg.destroy();
        s.nestImg = undefined;
      }
    }
    this.spots = [];

    const rnd = new Phaser.Math.RandomDataGenerator(['aviary_tree_v3_' + worldId]);
    const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

    const drawCurvedBough = (def: BranchDef, style: string) => {
      const { x: x1, y: y1Target, from, startW, endW, isBirch } = def;
      const x0 = from[0];
      const y0 = from[1];
      const y1 = y1Target + 8;
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2 - 12;
      const steps = 16;
      const pts: { x: number; y: number; w: number }[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const inv = 1 - t;
        const px = inv * inv * x0 + 2 * inv * t * midX + t * t * x1;
        const py = inv * inv * y0 + 2 * inv * t * midY + t * t * y1;
        const w = Phaser.Math.Linear(startW, endW, t);
        pts.push({ x: px, y: py, w });
      }

      let bShadow = 0x241105;
      let bOutline = 0x3e200c;
      let bBase = 0x6b3f1f;
      let bLight = 0x9c6234;
      let bSpec = 0xc48246;

      if (isBirch || style === 'birch') {
        bShadow = 0x1e293b;
        bOutline = 0x475569;
        bBase = 0xcbd5e1;
        bLight = 0xf1f5f9;
        bSpec = 0xffffff;
      } else if (style === 'mangrove' || style === 'kapok') {
        bShadow = 0x0b0f06;
        bOutline = 0x1a2110;
        bBase = 0x334125;
        bLight = 0x5a6d36;
        bSpec = 0x84a94c;
      } else if (style === 'sakura') {
        bShadow = 0x120807;
        bOutline = 0x271412;
        bBase = 0x4a2522;
        bLight = 0x7c3a2d;
        bSpec = 0xa85544;
      } else if (style === 'pine') {
        bShadow = 0x120d0a;
        bOutline = 0x221a14;
        bBase = 0x382d24;
        bLight = 0x5a483a;
        bSpec = 0x7c6552;
      } else if (style === 'basalt') {
        bShadow = 0x050408;
        bOutline = 0x09070c;
        bBase = 0x221f29;
        bLight = 0x484252;
        bSpec = 0x71717a;
      }

      // 0. 3D Branch Collar Socket at Trunk Junction
      trunkGfx.fillStyle(bShadow, 0.65);
      trunkGfx.fillEllipse(x0, y0 + 2, startW * 0.9, startW * 1.35);

      // 1. Deep 3D Underside Cylinder Shadow
      for (let i = 0; i < pts.length - 1; i++) {
        trunkGfx.lineStyle(pts[i].w + 4, bShadow, 0.85);
        trunkGfx.lineBetween(pts[i].x, pts[i].y + 4, pts[i + 1].x, pts[i + 1].y + 4);
      }
      // 2. Lower Shaded Cylinder Bark
      for (let i = 0; i < pts.length - 1; i++) {
        trunkGfx.lineStyle(pts[i].w + 2, bOutline, 1);
        trunkGfx.lineBetween(pts[i].x, pts[i].y + 2, pts[i + 1].x, pts[i + 1].y + 2);
      }
      // 3. Core Cylindrical Wood Volume
      for (let i = 0; i < pts.length - 1; i++) {
        trunkGfx.lineStyle(pts[i].w, bBase, 1);
        trunkGfx.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }
      // 4. Upper Sunlit 3D Cylindrical Bark Curve
      for (let i = 0; i < pts.length - 1; i++) {
        trunkGfx.lineStyle(Math.max(2.5, pts[i].w * 0.45), bLight, 0.85);
        trunkGfx.lineBetween(pts[i].x, pts[i].y - pts[i].w * 0.22, pts[i + 1].x, pts[i + 1].y - pts[i + 1].w * 0.22);
      }
      // 5. Crisp Top Specular Bark Rim
      for (let i = 0; i < pts.length - 1; i++) {
        trunkGfx.lineStyle(Math.max(1.4, pts[i].w * 0.18), bSpec, 0.65);
        trunkGfx.lineBetween(pts[i].x, pts[i].y - pts[i].w * 0.36, pts[i + 1].x, pts[i + 1].y - pts[i + 1].w * 0.36);
      }

      if (isBirch || style === 'birch') {
        trunkGfx.lineStyle(2, 0x1e293b, 0.85);
        trunkGfx.lineBetween(midX - 5, midY - 2, midX + 5, midY - 2);
        trunkGfx.lineBetween((x0 + midX) / 2 - 4, (y0 + midY) / 2 + 1, (x0 + midX) / 2 + 4, (y0 + midY) / 2 + 1);
      } else if (style === 'basalt') {
        trunkGfx.lineStyle(1.8, 0xef4444, 0.9);
        trunkGfx.lineBetween(x0, y0 - 2, x1, y1 - 2);
        trunkGfx.lineStyle(1.0, 0xfbbf24, 0.95);
        trunkGfx.lineBetween(x0, y0 - 2, x1, y1 - 2);
      } else if (style === 'mangrove' || style === 'kapok') {
        trunkGfx.fillStyle(0x10b981, 0.85);
        trunkGfx.fillEllipse(midX - 10, midY - 5, 10, 5);
        trunkGfx.fillEllipse(midX + 12, midY - 4, 8, 4.5);
      } else if (style === 'sakura') {
        trunkGfx.fillStyle(0xfbcfe8, 0.92);
        trunkGfx.fillCircle(x1 - 8, y1 + 4, 4);
        trunkGfx.fillCircle(x1 + 8, y1 + 4, 4);
        trunkGfx.fillStyle(0xec4899, 1);
        trunkGfx.fillCircle(x1, y1 + 6, 3);
      } else {
        // 3D Wood knot & velvety moss cushion on oak bough
        trunkGfx.fillStyle(bShadow, 0.85);
        trunkGfx.fillEllipse(midX, midY + 1, 7, 4.5);
        trunkGfx.fillStyle(0x2d6a4f, 0.88);
        trunkGfx.fillEllipse(midX - 14, midY - pts[8].w * 0.35, 14, 5);
      }

      // Rounded 3D Branch Tip Cap
      trunkGfx.fillStyle(bOutline, 1);
      trunkGfx.fillCircle(x1, y1 + 1, endW * 0.68);
      trunkGfx.fillStyle(bBase, 1);
      trunkGfx.fillCircle(x1, y1, endW * 0.62);
      trunkGfx.fillStyle(bLight, 0.85);
      trunkGfx.fillCircle(x1 - 1, y1 - endW * 0.18, endW * 0.35);
    };

    // Draw all trees in current layout
    for (const tree of this.currentLayout.trees) {
      this.drawSingleTree(tree, canopy, trunkGfx, fgGfx, rnd, V);

      for (let bIdx = 0; bIdx < tree.branches.length; bIdx++) {
        const b = tree.branches[bIdx];
        drawBranchLeaves(b, tree.style, canopy, fgGfx, bIdx);
        drawCurvedBough(b, tree.style);
        if (b.nest) {
          const nx = b.nestX ?? b.x;
          const ny = b.nestY ?? b.y;
          const nestSpot: Spot = {
            x: nx,
            y: ny,
            nest: true,
            eggT: 0,
            nestStage: 0,
          };
          this.spots.push(nestSpot);
          this.drawNest(nestSpot);

          // If the branch perch is spaced away from the nest bowl, allow perching on the tip too!
          if (Phaser.Math.Distance.Between(b.x, b.y, nx, ny) > 24) {
            this.spots.push({
              x: b.x,
              y: b.y,
              nest: false,
              eggT: 0,
              nestStage: 0,
            });
          }
        } else {
          const spot: Spot = {
            x: b.x,
            y: b.y,
            nest: false,
            eggT: 0,
            nestStage: 0,
          };
          this.spots.push(spot);
          this.drawNest(spot);
        }
      }

      // Add wooden branch resting spots all along every branch (u = 0.28, 0.50, 0.72) and secondary sub-branch twigs
      // so all species can rest anywhere along the actual tree branches (except where nests are preserved)!
      for (let bIdx = 0; bIdx < tree.branches.length; bIdx++) {
        const b = tree.branches[bIdx];
        for (const u of [0.28, 0.50, 0.72]) {
          const pt = evaluateBranchPoint(b, u, tree.branches);
          const tooClose = this.spots.some((s) => Phaser.Math.Distance.Between(s.x, s.y, pt.x, pt.y) < 30);
          if (!tooClose) {
            this.spots.push({
              x: pt.x,
              y: pt.y,
              nest: false,
              eggT: 0,
              nestStage: 0,
            });
          }
        }
      }
    }

    // Free standalone perches & nests placed anywhere on screen!
    if (this.currentLayout.freePerches) {
      for (const fp of this.currentLayout.freePerches) {
        const spot: Spot = {
          x: fp.x,
          y: fp.y,
          nest: !!fp.isNest,
          eggT: 0,
          nestStage: 0,
        };
        this.spots.push(spot);
        if (fp.isNest) {
          this.drawNest(spot);
        }
        if (fp.leaves) {
          drawStandaloneLeafCluster(
            { x: fp.x, y: fp.y + 4, scale: 0.65 },
            this.currentLayout.trees[0]?.style || 'oak',
            canopy,
            fgGfx
          );
        }
      }
    }

    // Standalone leafy foliage puffs placed anywhere on screen!
    if (this.currentLayout.leafClusters) {
      for (const lc of this.currentLayout.leafClusters) {
        drawStandaloneLeafCluster(
          lc,
          this.currentLayout.trees[0]?.style || 'oak',
          canopy,
          fgGfx
        );
      }
    }
  }

  private initStickBug() {
    if (this.frogmouth) {
      this.frogmouth.destroy();
      this.frogmouth = undefined;
    }
    const ws = getWorldAndStage(this.level);
    const worldId = this.sandbox ? 1 : ws.worldId;

    const pos3D = this.stage3D?.stickBugScreenPos;
    const bugX: number = pos3D ? pos3D.x : (worldId === 1 ? 160 : worldId === 2 ? 865 : worldId === 3 ? 360 : 220);
    const bugY: number = pos3D ? pos3D.y : (worldId === 1 ? 430 : worldId === 2 ? 415 : worldId === 3 ? 410 : 420);
    this.setupStickBugInteraction(bugX, bugY);
  }

  setupStickBugInteraction(x: number, y: number) {
    if (this.frogmouth) {
      this.frogmouth.destroy();
      this.frogmouth = undefined;
    }

    const frogContainer = this.add.container(x, y).setDepth(28);
    // Transparent interactive zone over the 3D stick bug model (110x60 hit box)
    const hitZone = this.add.zone(0, 0, 110, 60).setInteractive({ useHandCursor: true });
    frogContainer.add(hitZone);
    frogContainer.setSize(110, 60);
    this.frogmouth = frogContainer;
    this.frogmouthClicks = 0;

    let lastClickTime = 0;
    const onStickBugClicked = () => {
      const now = Date.now();
      if (now - lastClickTime < 250) return;
      lastClickTime = now;

      this.frogmouthClicks++;

      // Trigger 3D Stick Bug Dance & Eyes!
      if (this.stage3D?.stickBug) {
        this.stage3D.stickBug.triggerDance();
      }

      playStickBugClickSound();
      this.burst(frogContainer.x, frogContainer.y, 0x4ade80, 14);
      this.burst(frogContainer.x, frogContainer.y, 0xffd700, 18);
      this.floatText(frogContainer.x, frogContainer.y - 30, 'O_O GET STICK BUGGED!', '#4ade80', '#0f172a');

      // Drop money as easter egg reward ONLY ONCE PER GAME!
      if (!this.stickBugRewardClaimed) {
        this.stickBugRewardClaimed = true;
        if (this.sandbox) {
          this.dropGem(frogContainer.x, frogContainer.y, 3, 'drop_pinecone');
        } else {
          this.dropCoin(frogContainer.x, frogContainer.y + 10, 40, 'coin_gold');
        }

        this.toast('🪵 You found the camouflaged Stick Bug! +40c');
        unlockAchievement('frogmouth_spotter', this);
      } else {
        const funnyGrooves = [
          '🕺 *stick bug grooving intensifies*',
          '🌿 He’s still got the moves!',
          '✨ You already found him, but he’s still vibing!',
          '🎵 Can’t stop the twig rhythm!'
        ];
        this.toast(funnyGrooves[this.frogmouthClicks % funnyGrooves.length]);
      }
    };

    hitZone.on('pointerdown', onStickBugClicked);
    frogContainer.setInteractive(new Phaser.Geom.Rectangle(-55, -30, 110, 60), Phaser.Geom.Rectangle.Contains);
    frogContainer.on('pointerdown', onStickBugClicked);
  }

  removeStickBugInteraction() {
    if (this.frogmouth) {
      this.frogmouth.destroy();
      this.frogmouth = undefined;
    }
  }


  private drawSingleTree(
    tree: TreeDef,
    canopy: Phaser.GameObjects.Graphics,
    trunkGfx: Phaser.GameObjects.Graphics,
    fgGfx: Phaser.GameObjects.Graphics,
    rnd: Phaser.Math.RandomDataGenerator,
    V: (x: number, y: number) => Phaser.Math.Vector2
  ) {
    renderWholeTreeStructure(tree, canopy, trunkGfx, fgGfx, rnd, V);
  }

  // ---------- UI ----------
  private makeButton(x: number, y: number, w: number, h: number, onClick: () => void): Btn {
    const bg = this.add.graphics();
    const c = this.add.container(x, y, [bg]).setDepth(55);
    const btn: Btn = {
      c,
      bg,
      state: '',
      draw: (s: ButtonState) => {
        bg.clear();
        if (s === 'locked') {
          bg.fillStyle(0x1b120b, 1);
          bg.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, 12);
          bg.fillStyle(0x3a2a1e, 1);
          bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
          bg.lineStyle(2, 0x6f5136, 0.95);
          bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
          c.setAlpha(0.92);
          return;
        }
        const fill = s === 'selected' ? 0xffd86b : s === 'disabled' ? 0x6b5c4d : 0xf4e2bd;
        bg.fillStyle(0x3a2412, 1);
        bg.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, 12);
        bg.fillStyle(fill, 1);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
        bg.lineStyle(3, s === 'selected' ? 0xff9a1f : s === 'disabled' ? 0x8b7763 : 0xa87a4a, 1);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
        c.setAlpha(s === 'disabled' ? 0.94 : 1);
      },
    };
    btn.draw('normal');
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', onClick);
    return btn;
  }

  private addShop(
    index: number,
    title: string,
    icon: string,
    iconScale: number,
    def: Pick<Shop, 'cost' | 'enabled' | 'texts' | 'buy' | 'gem' | 'unlocked' | 'lockedReason'>,
    totalButtons = 7
  ) {
    const leftMargin = 175;
    const rightMargin = W - 15; // 1265
    const availableW = rightMargin - leftMargin; // 1090
    const spacing = Math.min(136, availableW / totalButtons);
    const w = Math.min(118, spacing - 8);
    const totalRowW = spacing * totalButtons;
    const startX = leftMargin + spacing / 2 + (availableW - totalRowW) / 2;
    const x = startX + index * spacing;
    const btn = this.makeButton(x, 676, w, 78, () => {
      if (this.ended || this.modal) return;
      if (
        this.activeTutorial &&
        this.activeTutorial.id !== 'egg_piece' &&
        this.activeTutorial.targetShopTitle !== title
      ) {
        return;
      }
      if (def.unlocked && !def.unlocked()) {
        playShopErrorSound();
        const reason = def.lockedReason ? def.lockedReason() : 'Grow your flock to unlock this item!';
        return this.toast(`🔒 ${reason}`);
      }
      if (!def.enabled()) {
        playShopErrorSound();
        return this.toast(this.reason(def.texts().tiny));
      }
      if ((def.gem ? this.gems : this.coins) < def.cost()) {
        playShopErrorSound();
        return this.toast(def.gem ? 'Not enough gems!' : 'Not enough coins!');
      }
      playShopBuySound();
      def.buy();
      this.refreshUi();
    });
    const img = this.add.image(-w / 2 + 18, -3, icon);
    const maxIconDim = title === 'Egg' ? 40 : totalButtons > 7 ? 26 : 30;
    const natMax = Math.max(img.width || 32, img.height || 32);
    img.setScale(Math.min(iconScale, maxIconDim / natMax));

    const t = (dx: number, dy: number, size: number, color: string) =>
      this.add.text(dx, dy, '', { fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color }).setOrigin(0.5);
    const tt = t(0, -25, totalButtons > 7 ? 11 : 12, '#4a2c12');
    tt.setText(title);
    if (tt.width > w - 10) tt.setScale((w - 10) / tt.width);
    const sub = t(13, -3, totalButtons > 7 ? 14 : 15, '#7a4a22');
    const tiny = t(0, 24, totalButtons > 7 ? 10 : 11, '#5a3a1c');
    btn.c.add([img, tt, sub, tiny]);
    this.shops.push({
      btn,
      icon: img,
      title: tt,
      sub,
      tiny,
      wasUnlocked: def.unlocked ? def.unlocked() : true,
      ...def,
    });
  }

  private reason(tiny: string) {
    if (tiny.includes('Needs Falcon') || tiny.includes('Needs Predator')) {
      return 'Adopt a predator or specialized feeder bird (Falcon, Owl, Toucan, etc.) to dispense live feeds!';
    }
    if (tiny.includes('Active') || tiny.includes('1:1')) {
      return '1:1 ratio reached: Wait for your carnivores to eat existing feeder chicks!';
    }
    return tiny;
  }

  sacredPhoenixRitual(candidate: Bird) {
    this.toast('Sacrificing King Songbird to the Sacred Pyre...');

    // Create glowing pyre altar at top center
    const pyre = this.add.image(W / 2, 175, 'pyre_altar').setScale(1.6).setDepth(25);
    this.tweens.add({ targets: pyre, scale: 1.8, duration: 600, yoyo: true, repeat: 2 });

    // Stop bird from wandering and fly to the pyre
    candidate.leaveSpot();
    candidate.state = 'wander';

    this.tweens.add({
      targets: candidate.spr,
      x: W / 2,
      y: 165,
      duration: 1200,
      ease: 'Quad.easeInOut',
      onComplete: () => {
        // Swirling flame particles and screenshake
        this.cameras.main.shake(350, 0.007);
        for (let i = 0; i < 28; i++) {
          this.burst(W / 2, 165, [0xff5722, 0xffd700, 0xffa000, 0xffffff][i % 4], 16);
        }

        // King Songbird dies in the holy flames
        candidate.dead = true;
        candidate.shadow?.destroy();
        candidate.spr.destroy();
        this.birds = this.birds.filter((b) => b !== candidate);
        this.floatText(W / 2, 135, '🔥 KING SACRIFICED! 🔥', '#ef4444', '#450a0a');

        this.time.delayedCall(400, () => {
          // REBORN AS PHOENIX!
          const phoenix = new Bird(this, W / 2, 160, 3, false, true, 'phoenix');
          this.birds.push(phoenix);
          unlockAchievement('phoenix_rising', this);

          this.burst(W / 2, 160, 0xffd54f, 30);
          this.burst(W / 2, 160, 0xff5722, 24);
          this.floatText(W / 2, 105, '🔥 REBORN AS A PHOENIX! 🔥', '#ffd54f', '#d84315');
          this.toast('The King Songbird gave its life and rose from the ashes as the Golden Phoenix!');

          // Immediate solar ember drop
          this.dropCoin(W / 2, 185, 200, 'drop_solar_ember');
          this.refreshUi();
        });

        // Fade out pyre altar
        this.tweens.add({
          targets: pyre,
          alpha: 0,
          scale: 0.8,
          delay: 800,
          duration: 900,
          onComplete: () => pyre.destroy(),
        });
      },
    });
  }

  private buildToolbar() {
    const bar = this.add.graphics().setDepth(50);
    bar.fillStyle(0x5b3a21, 1);
    bar.fillRect(0, BAR_Y, W, H - BAR_Y);
    bar.fillStyle(0x8a5a33, 1);
    bar.fillRect(0, BAR_Y, W, 6);
    bar.lineStyle(2, 0x4a2e19, 0.6);
    for (let i = 0; i < 6; i++) bar.lineBetween(0, BAR_Y + 22 + i * 14, W, BAR_Y + 22 + i * 14);

    if (this.sandbox) {
      const gBox = this.add.container(85, 676).setDepth(55);
      const gbg = this.add.graphics();
      gbg.fillStyle(0x0f172a, 0.94);
      gbg.fillRoundedRect(-68, -24, 136, 48, 14);
      gbg.lineStyle(2, 0xd4a034, 1);
      gbg.strokeRoundedRect(-68, -24, 136, 48, 14);
      const gIcon = this.add.image(-42, 0, 'gem').setScale(1.15);
      this.gemText = this.add.text(-20, 0, this.gems.toLocaleString(), {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#7df9ff',
        stroke: '#073763',
        strokeThickness: 3,
      }).setOrigin(0, 0.5);
      gBox.add([gbg, gIcon, this.gemText]);
      gBox.setSize(136, 48).setInteractive({ useHandCursor: true });
      gBox.on('pointerdown', () => this.openGemModal());
      this.bankBox = gBox;

      this.sandboxShops();
      return;
    }

    const cBox = this.add.container(85, 676).setDepth(55);
    this.bankBox = cBox;
    const cbg = this.add.graphics();
    cbg.fillStyle(0x27170c, 0.94);
    cbg.fillRoundedRect(-68, -24, 136, 48, 14);
    cbg.lineStyle(2, 0xffa726, 0.95);
    cbg.strokeRoundedRect(-68, -24, 136, 48, 14);
    const cIcon = this.add.image(-45, 0, 'feather_gold').setScale(0.84);
    this.coinText = this.add.text(-20, 0, '0', {
      fontFamily: FONT,
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#fff3c4',
      stroke: '#3a2412',
      strokeThickness: 4,
    }).setOrigin(0, 0.5);
    cBox.add([cbg, cIcon, this.coinText]);

    const ws = getWorldAndStage(this.level);
    const worldId = ws.worldId;

    // Total buttons:
    // World 1: 5 buttons (Quality, More Food, Baby Bird, Slingshot, Egg)
    // World 2: 6 buttons (Quality, More Food, Baby Bird, Falcon, Slingshot, Egg)
    // World 3: 8 buttons (Quality, More Food, Baby Bird, Mama, Tree Creeper, Toucan, Slingshot, Egg)
    // World 4: 8 buttons (Quality, More Food, Baby Bird, Mama, Cinder Gecko, Sugar Glider, Slingshot, Egg)
    // World 5: 2 buttons (Weapon Upgrade, Titanoraptor Climax Status)
    const isWorld5 = worldId === 5;
    const hasEgg = ((!this.timeTrial && !this.challengeId && !this.roguelike) || this.challengeId === 'apex_havoc') && !isWorld5;
    const baseCount = this.challengeId === 'apex_havoc' ? 7 : worldId === 1 ? 4 : worldId === 2 ? 5 : 7;
    const totalButtons = isWorld5 ? 2 : baseCount + (hasEgg ? 1 : 0);

    let idx = 0;

    if (!isWorld5) {
      // Slot 0: Food Quality
      this.addShop(idx++, 'Food Quality', 'seed', 1.5, {
        cost: () => QUALITY_COST[this.quality - 1] ?? 0,
        enabled: () => this.quality < 3,
        unlocked: () => this.birds.some((b) => b.stage >= 1 || b.isBreeder),
        lockedReason: () => 'Grow a bird to Fledgling to unlock Food Quality!',
        texts: () => {
          const locked = !this.birds.some((b) => b.stage >= 1 || b.isBreeder);
          return {
            sub: locked ? '🔒' : this.quality < 3 ? String(QUALITY_COST[this.quality - 1]) : 'MAX',
            tiny: locked ? 'Need Fledgling' : this.quality < 3 ? `Level ${this.quality}/3` : 'Best food!',
            icon: FOOD_TEX[this.quality - 1],
          };
        },
        buy: () => {
          this.coins -= QUALITY_COST[this.quality - 1];
          this.quality++;
          if (this.sandbox) this.saveSandbox();
        },
      }, totalButtons);

      // Slot 1: More Food
      this.addShop(idx++, 'More Food', 'seed', 1.5, {
        cost: () => QUANTITY_COST[this.maxFood - 1] ?? 0,
        enabled: () => this.maxFood < 5,
        unlocked: () => this.birds.some((b) => b.stage >= 1 || b.isBreeder) || this.quality > 1,
        lockedReason: () => 'Grow a bird to Fledgling to unlock More Food!',
        texts: () => {
          const locked = !this.birds.some((b) => b.stage >= 1 || b.isBreeder) && this.quality <= 1;
          return {
            sub: locked ? '🔒' : this.maxFood < 5 ? String(QUANTITY_COST[this.maxFood - 1]) : 'MAX',
            tiny: locked ? 'Need Fledgling' : `Drop up to ${this.maxFood}/5`,
          };
        },
        buy: () => {
          this.coins -= QUANTITY_COST[this.maxFood - 1];
          this.maxFood++;
          if (this.sandbox) this.saveSandbox();
        },
      }, totalButtons);

      // Slot 2: Baby Sparrow
      this.addShop(idx++, 'Baby Bird', 'bird_sparrow_0', 0.55, {
        cost: () => 35,
        enabled: () => this.challengeId !== 'apex_havoc',
        unlocked: () => this.challengeId !== 'apex_havoc',
        lockedReason: () => 'Sparrows cannot survive here! Rely on Mama Birds!',
        texts: () => ({
          sub: this.challengeId === 'apex_havoc' ? '🚫' : '35',
          tiny: this.challengeId === 'apex_havoc' ? 'Locked in Apex' : 'Grows up!',
        }),
        buy: () => {
          this.coins -= 35;
          this.birds.push(new Bird(this, Phaser.Math.Between(100, 600), -40, 0, false, false, 'sparrow'));
        },
      }, totalButtons);

      // Slot 3 in World 3+: Mama Songbird (Breeder)
      if (worldId >= 3 || this.challengeId === 'apex_havoc') {
        this.addShop(idx++, 'Mama Songbird', 'bird_mama', 0.5, {
          cost: () => 200,
          enabled: () => true,
          unlocked: () => this.birds.some((b) => b.stage >= 2 || b.isBreeder),
          lockedReason: () => 'Grow a bird to Adult to unlock Mama Songbird!',
          texts: () => {
            const locked = !this.birds.some((b) => b.stage >= 2 || b.isBreeder);
            return {
              sub: locked ? '🔒' : '200',
              tiny: locked ? 'Need Adult' : 'Lays songbird eggs',
            };
          },
          buy: () => {
            this.coins -= 200;
            this.birds.push(new Bird(this, Phaser.Math.Between(100, 600), -40, 2, true, false, 'mama'));
          },
        }, totalButtons);
      }

      // Slot in World 2: Peregrine Falcon (Carnivore Raptor)
      if (worldId === 2 || this.challengeId === 'apex_havoc') {
        this.addShop(idx++, 'Peregrine Falcon', 'bird_piranha_finch', 0.5, {
          cost: () => 400,
          enabled: () => true,
          unlocked: () => this.birds.some((b) => b.stage >= 2 || b.isBreeder),
          lockedReason: () => 'Grow a bird to Adult to unlock Falcon!',
          texts: () => {
            const locked = !this.birds.some((b) => b.stage >= 2 || b.isBreeder);
            return {
              sub: locked ? '🔒' : '400',
              tiny: locked ? 'Need Adult' : 'Hunts chicks -> Diamond',
            };
          },
          buy: () => {
            this.coins -= 400;
            this.birds.push(new Bird(this, Phaser.Math.Between(100, 600), -40, 2, false, false, 'piranha_finch'));
          },
        }, totalButtons);
      }

      // Slot in World 3: Orchid Mantis (ambush hunter) & Canopy Chameleon (beetle muncher)
      if (worldId === 3) {
        this.addShop(idx++, 'Orchid Mantis', 'bird_mantis', 0.5, {
          cost: () => 250,
          enabled: () => true,
          unlocked: () => this.birds.some((b) => b.stage >= 2 || b.isBreeder),
          lockedReason: () => 'Grow a bird to Adult to unlock Orchid Mantis!',
          texts: () => {
            const locked = !this.birds.some((b) => b.stage >= 2 || b.isBreeder);
            return {
              sub: locked ? '🔒' : '250',
              tiny: locked ? 'Need Adult' : 'Hunts chicks -> Moths',
            };
          },
          buy: () => {
            this.coins -= 250;
            this.birds.push(new Bird(this, Phaser.Math.Between(100, 600), -40, 2, false, false, 'mantis'));
            this.toast('🌸 Orchid Mantis joined! Hunts feeder chicks and drops Orchid Moths (150c)!');
          },
        }, totalButtons);

        // Canopy Chameleon (Moth Tongue-Snatcher)
        this.addShop(idx++, 'Canopy Chameleon', 'bird_chameleon', 0.48, {
          cost: () => 500,
          enabled: () => true,
          unlocked: () => this.birds.some((b) => b.species.key === 'mantis' || b.species.key === 'forest_falcon' || b.species.key === 'tree_creeper') || this.eggs >= 1,
          lockedReason: () => 'Need an Orchid Mantis in your flock to unlock Chameleon!',
          texts: () => {
            const locked = !this.birds.some((b) => b.species.key === 'mantis' || b.species.key === 'forest_falcon' || b.species.key === 'tree_creeper') && this.eggs < 1;
            return {
              sub: locked ? '🔒' : '500',
              tiny: locked ? 'Need Mantis' : 'Snatches Moths -> Amber',
            };
          },
          buy: () => {
            this.coins -= 500;
            this.birds.push(new Bird(this, Phaser.Math.Between(100, 600), -40, 2, false, false, 'chameleon'));
            this.toast('🦎 Canopy Chameleon joined! Snatches Orchid Moths and drops Sun Amber (500c)!');
          },
        }, totalButtons);
      }

      // Slot in World 4: Cinder Gecko & Sugar Glider (Two Non-Bird Canopy Creatures!)
      if (worldId === 4 || this.challengeId === 'apex_havoc') {
        // Cinder Gecko (Flame Chameleon - Non-Bird Intermediate Predator)
        this.addShop(idx++, 'Cinder Gecko', 'cinder_gecko_icon', 0.95, {
          cost: () => 300,
          enabled: () => true,
          unlocked: () => this.birds.some((b) => b.stage >= 2 || b.isBreeder),
          lockedReason: () => 'Grow a bird to Adult to unlock Cinder Gecko!',
          texts: () => {
            const locked = !this.birds.some((b) => b.stage >= 2 || b.isBreeder);
            return {
              sub: locked ? '🔒' : '300',
              tiny: locked ? 'Need Adult' : 'Tongue hunts chicks -> Nectar',
            };
          },
          buy: () => {
            this.coins -= 300;
            const gecko = new CinderGecko(this, Phaser.Math.Between(160, W - 160), 320);
            this.geckos.push(gecko);
            this.toast('🦎 Cinder Gecko joined! Snatches feeder chicks with its tongue and drops sweet Amber Nectar (200c)!');
          },
        }, totalButtons);

        // Sugar Glider (Gliding non-bird that eats Amber Nectar to drop Cinder Acorns)
        this.addShop(idx++, 'Sugar Glider', 'sugar_glider_icon', 0.95, {
          cost: () => 450,
          enabled: () => true,
          unlocked: () => this.geckos.length > 0 || this.eggs >= 1,
          lockedReason: () => 'Need a Cinder Gecko in your aviary to unlock Sugar Glider!',
          texts: () => {
            const locked = this.geckos.length === 0 && this.eggs < 1;
            return {
              sub: locked ? '🔒' : '450',
              tiny: locked ? 'Need Gecko' : 'Eats Nectar -> Cinder Acorn',
            };
          },
          buy: () => {
            this.coins -= 450;
            const sg = new SugarGlider(this, Phaser.Math.Between(150, W - 150), 120);
            this.gliders.push(sg);
            this.toast('🐿️ Sugar Glider joined! Swoops to eat Amber Nectar and drops blazing Cinder Acorns!');
          },
        }, totalButtons);
      }
    }

    // Weapon Upgrade: Stick (Tier 0) -> Slingshot (Tier 1) -> Bow (Tier 2) -> Rifle (Tier 3) -> Laser (Tier 4)
    const initialWeaponTex = this.weapon < WEAPON_COST.length ? WEAPON_TEX[this.weapon + 1] : WEAPON_TEX[4];
    const initialWeaponName = this.weapon < WEAPON_COST.length ? WEAPON_NAMES[this.weapon + 1] : WEAPON_NAMES[4];

    this.addShop(idx++, initialWeaponName, initialWeaponTex, 0.85, {
      cost: () => WEAPON_COST[this.weapon] ?? 0,
      enabled: () => this.weapon < WEAPON_COST.length,
      unlocked: () => (isWorld5 ? true : this.level === 1 ? this.birds.some((b) => b.stage >= 1 || b.isBreeder) : true),
      lockedReason: () => 'Grow a bird to Fledgling to unlock weapon upgrades!',
      texts: () => {
        const canUpgrade = this.weapon < WEAPON_COST.length;
        const nextName = canUpgrade ? WEAPON_NAMES[this.weapon + 1] : WEAPON_NAMES[4];
        const nextTex = canUpgrade ? WEAPON_TEX[this.weapon + 1] : WEAPON_TEX[4];
        const locked = !isWorld5 && this.level === 1 && !this.birds.some((b) => b.stage >= 1 || b.isBreeder);
        return {
          title: nextName,
          sub: locked ? '🔒' : canUpgrade ? String(WEAPON_COST[this.weapon]) : 'MAX',
          tiny: locked ? 'Need Fledgling' : canUpgrade ? `Damage ${WEAPON_DMG[this.weapon + 1]}` : 'Max Power!',
          icon: nextTex,
        };
      },
      buy: () => {
        const cost = WEAPON_COST[this.weapon];
        this.coins -= cost;
        this.weapon++;
        if (this.weapon >= 4) {
          unlockAchievement('weapon_master', this);
        }
        if (this.sandbox) this.saveSandbox();
        playWeaponSound(this.weapon);
        this.toast(`Upgraded to ${WEAPON_NAMES[this.weapon]}! (${WEAPON_DMG[this.weapon]} damage)`);
      },
    }, totalButtons);

    // Single progressive Egg Piece (Campaign only, not Time Trial or Challenge)
    if (hasEgg) {
      this.addShop(idx++, 'Egg', 'egg_stage_0', 1.35, {
        cost: () => (this.challengeId === 'apex_havoc' ? 3500 : eggPieceCost(this.level, this.eggs)),
        enabled: () => this.eggs < 3,
        unlocked: () => {
          if (this.challengeId === 'apex_havoc') return true;
          if (this.eggs === 0) {
            return this.level === 1
              ? this.birds.some((b) => b.stage >= 1 || b.isBreeder)
              : this.birds.some((b) => b.stage >= 2 || b.isBreeder);
          }
          return true;
        },
        lockedReason: () => (this.level === 1 ? 'Grow a bird to Fledgling to unlock Egg!' : 'Grow a bird to Adult to unlock Egg!'),
        texts: () => {
          const cost = this.challengeId === 'apex_havoc' ? 3500 : eggPieceCost(this.level, this.eggs);
          const locked =
            this.challengeId !== 'apex_havoc' &&
            this.eggs === 0 &&
            (this.level === 1
              ? !this.birds.some((b) => b.stage >= 1 || b.isBreeder)
              : !this.birds.some((b) => b.stage >= 2 || b.isBreeder));
          return {
            sub: locked ? '🔒' : this.eggs >= 3 ? 'Hatched!' : String(cost),
            tiny: locked
              ? this.level === 1
                ? 'Need Fledgling'
                : 'Need Adult'
              : this.eggs >= 3
              ? 'Victory!'
              : this.challengeId === 'apex_havoc'
              ? 'Apex Egg Trophy'
              : `${this.eggs}/3 Filled`,
            icon: `egg_stage_${Math.min(3, this.eggs)}`,
          };
        },
        buy: () => {
          if (this.challengeId === 'apex_havoc') {
            this.coins -= 3500;
            this.eggs = 3;
            this.winApexChallenge();
            return;
          }
          const cost = eggPieceCost(this.level, this.eggs);
          this.coins -= cost;
          this.eggs++;
          playEggPieceSound(this.eggs);
          this.playEggPurchaseCelebration(this.eggs);
          if (this.eggs < 3) {
            this.toast(`🥚 Sanctuary Egg ${this.eggs}/3 filled!`);
          } else {
            this.ended = true;
            this.clearActiveTutorial(true);
            this.toast('✨ Sanctuary Egg complete! Hatching companion!');
            this.win();
          }
        },
      }, totalButtons);
    }

    if (isWorld5) {
      this.addShop(idx++, 'Titanoraptor', 'master_trophy', 0.85, {
        cost: () => 0,
        enabled: () => false,
        unlocked: () => true,
        lockedReason: () => 'Slay Titanoraptor to conquer the campaign!',
        texts: () => ({
          title: 'Titanoraptor',
          sub: `${this.shadowRocBoss?.hp ?? 0} HP`,
          tiny: 'Defeat Dino Ancestor!',
          icon: 'master_trophy',
        }),
        buy: () => {},
      }, totalButtons);
    }
  }

  private sandboxShops() {
    const totalButtons = 9;
    let idx = 0;

    // 0: Food Quality (15 Gems)
    this.addShop(idx++, 'Food Quality', 'seed', 1.4, {
      cost: () => 15,
      gem: true,
      enabled: () => this.quality < 3,
      texts: () => ({
        sub: this.quality < 3 ? '15' : 'MAX',
        tiny: this.quality < 3 ? `Tier ${this.quality}/3` : 'Best Food!',
        icon: FOOD_TEX[this.quality - 1],
      }),
      buy: () => {
        this.gems -= 15;
        this.quality++;
        this.saveSandbox();
        this.toast(`Food Quality upgraded to Tier ${this.quality}!`);
      },
    }, totalButtons);

    // 1: More Food (15 Gems)
    this.addShop(idx++, 'More Food', 'seed', 1.4, {
      cost: () => 15,
      gem: true,
      enabled: () => this.maxFood < 5,
      texts: () => ({
        sub: this.maxFood < 5 ? '15' : 'MAX',
        tiny: `Drop ${this.maxFood}/5 Seeds`,
      }),
      buy: () => {
        this.gems -= 15;
        this.maxFood++;
        this.saveSandbox();
        this.toast(`Max seeds increased to ${this.maxFood}!`);
      },
    }, totalButtons);

    // 2: Bird Shop (opens the 3 daily rotating birds modal!)
    this.addShop(idx++, 'Bird Shop', 'bird_sparrow', 0.5, {
      cost: () => 0,
      gem: true,
      enabled: () => true,
      texts: () => ({
        sub: 'STORE',
        tiny: 'Emporium',
      }),
      buy: () => {
        this.openPetStoreModal();
      },
    }, totalButtons);

    // 3: Feed (Opens Insaniquarium-style in-game mini-menu ribbon for active special-diet animals!)
    this.addShop(idx++, 'Feed', 'bird_sparrow_0', 0.55, {
      cost: () => 0,
      gem: false,
      enabled: () => true,
      texts: () => {
        const specs = this.getActiveFeedMenuSpecs();
        const readyCount = specs.filter((s) => s.activeCount < s.maxCount).length;
        return {
          sub: this.feedMiniMenuOpen ? '▲ OPEN' : specs.length > 0 ? 'MENU' : 'NONE',
          tiny: this.feedMiniMenuOpen
            ? 'Click to Close'
            : specs.length === 0
            ? 'No Special Diets'
            : readyCount > 0
            ? `${readyCount}/${specs.length} Ready`
            : 'All Summoned',
        };
      },
      buy: () => {
        this.toggleFeedMiniMenu();
      },
    }, totalButtons);

    // 4: Bird Setup (opens the 20-porthole dossier modal with Rename/Hide/Sell)
    this.addShop(idx++, 'Bird Setup', 'crown', 0.75, {
      cost: () => 0,
      gem: true,
      enabled: () => true,
      texts: () => {
        const petCount = this.birds.filter((b) => !b.isFeeder && !b.dead).length;
        return {
          sub: 'SETUP',
          tiny: `${petCount} Registered`,
        };
      },
      buy: () => {
        this.openBirdSetupModal();
      },
    }, totalButtons);

    // 5: Companions (opens the 3-pet limit roster modal)
    this.addShop(idx++, 'Companions', 'pet_snail', 0.7, {
      cost: () => 0,
      gem: true,
      enabled: () => true,
      texts: () => ({
        sub: `${this.petKeys.length}/3`,
        tiny: 'Active Pets',
      }),
      buy: () => {
        this.openPetSelectionModal();
      },
    }, totalButtons);

    // 6: Growth Tonic (5 Gems - instantly grows an immature bird to the next stage!)
    this.addShop(idx++, 'Growth Tonic', 'potion', 1.0, {
      cost: () => 5,
      gem: true,
      enabled: () => this.birds.some((b) => !b.isFeeder && !b.isMamaSpawn && b.stage < 2 && !b.dead),
      texts: () => {
        const canGrow = this.birds.some((b) => !b.isFeeder && !b.isMamaSpawn && b.stage < 2 && !b.dead);
        return {
          sub: '5',
          tiny: canGrow ? 'Grow 1 Bird' : 'All Adults',
        };
      },
      buy: () => {
        const candidates = this.birds.filter((b) => !b.isFeeder && !b.isMamaSpawn && b.stage < 2 && !b.dead);
        if (candidates.length === 0) return this.toast('No eligible growing birds (farm birds must grow naturally)!');
        this.gems -= 5;
        const target = Phaser.Utils.Array.GetRandom(candidates);
        target.growNow();
        this.burst(target.spr.x, target.spr.y, 0x00f0ff, 18);
        this.saveSandbox();
        this.toast(`${target.name || target.species.name} drank Growth Tonic and grew!`);
      },
    }, totalButtons);

    // 7: Wallpapers / Themes (opens themes modal)
    this.addShop(idx++, 'Wallpapers', 'chest', 0.8, {
      cost: () => 0,
      gem: true,
      enabled: () => true,
      texts: () => ({
        sub: 'THEMES',
        tiny: 'Themes & Music',
      }),
      buy: () => {
        this.openThemesModal();
      },
    }, totalButtons);

    // 8: Terrarium Level Designer
    this.addShop(idx++, 'Designer', 'crown', 0.8, {
      cost: () => 0,
      gem: true,
      enabled: () => true,
      texts: () => ({
        sub: 'DESIGN',
        tiny: 'Trees & Decor',
      }),
      buy: () => {
        this.levelDesigner.open();
      },
    }, totalButtons);
  }

  openPetSelectionModal() {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.78).setDepth(150).setInteractive();
    this.modalItems.push(shade);

    const pw = 1160;
    const ph = 640;
    const px0 = W / 2 - pw / 2;
    const py0 = H / 2 - ph / 2;
    const panel = this.add.graphics().setDepth(151);
    // Warm timber sanctuary frame
    panel.fillStyle(0x2f1b0e, 1);
    panel.fillRoundedRect(px0, py0, pw, ph, 24);
    panel.fillStyle(0x462d1b, 1);
    panel.fillRoundedRect(px0 + 10, py0 + 10, pw - 20, ph - 20, 18);
    panel.lineStyle(5, 0xd4a034, 1);
    panel.strokeRoundedRect(px0, py0, pw, ph, 24);
    panel.lineStyle(2, 0x8a5b23, 1);
    panel.strokeRoundedRect(px0 + 6, py0 + 6, pw - 12, ph - 12, 18);
    this.modalItems.push(panel);

    const title = this.add
      .text(W / 2, py0 + 30, 'COMPANION PLAYGROUND', {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffdd77',
        stroke: '#1a0d05',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(152);
    const subtitle = this.add
      .text(W / 2, py0 + 54, 'Rescued companions play in the meadow! Click a pet in the park or below to pick 3 for your Aviary.', {
        fontFamily: FONT,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: '#ecd7bb',
      })
      .setOrigin(0.5)
      .setDepth(152);
    this.modalItems.push(title, subtitle);

    const unlocked = getUnlockedPets(loadSave().level);
    const activeKeys = this.petKeys.slice(0, 3);

    if (unlocked.length === 0) {
      const emptyContainer = this.add.container(W / 2, H / 2 - 10).setDepth(152);
      const emptyIcon = this.add.text(0, -44, '🐾', { fontSize: '48px' }).setOrigin(0.5);
      const emptyTitle = this.add
        .text(0, 12, 'No Companions Rescued Yet!', {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffdd77',
        })
        .setOrigin(0.5);
      const emptyDesc = this.add
        .text(0, 48, 'Clear Adventure stages to rescue & welcome woodland companions into your playground.', {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 520 },
        })
        .setOrigin(0.5);
      emptyContainer.add([emptyIcon, emptyTitle, emptyDesc]);
      this.modalItems.push(emptyContainer);
    } else {
      const box = { x: px0 + 20, y: py0 + 68, w: pw - 40, h: 332 };
      const playground = new CompanionPlayground3D(
        this,
        box,
        unlocked.map((p) => ({ key: p.key, name: p.name, role: p.role })),
        activeKeys,
        152.0
      );
      playground.update(0.016);
      this.shopHabitat3D = playground;

      // Wooden frame around the 3D playground meadow
      const frame = this.add.graphics().setDepth(153);
      frame.lineStyle(4, 0x7c4920, 1);
      frame.strokeRoundedRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4, 12);
      frame.lineStyle(1.5, 0xd4a034, 0.85);
      frame.strokeRoundedRect(box.x, box.y, box.w, box.h, 10);
      this.modalItems.push(frame);

      // Live hover/info badge in the top-left of the playground
      const infoBg = this.add.graphics().setDepth(153);
      infoBg.fillStyle(0x1f1108, 0.82);
      infoBg.fillRoundedRect(box.x + 12, box.y + 10, 350, 30, 15);
      infoBg.lineStyle(1.5, 0xd4a034, 0.8);
      infoBg.strokeRoundedRect(box.x + 12, box.y + 10, 350, 30, 15);
      const infoTxt = this.add
        .text(box.x + 26, box.y + 25, 'Hover or click any pet in the meadow!', {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fef3c7',
        })
        .setOrigin(0, 0.5)
        .setDepth(154);
      this.modalItems.push(infoBg, infoTxt);

      // Interactive hit zone over the 3D playground
      const hitZone = this.add
        .zone(box.x + box.w / 2, box.y + box.h / 2, box.w, box.h)
        .setDepth(153.5)
        .setInteractive({ useHandCursor: true });
      this.modalItems.push(hitZone);

      const pillRefs: Phaser.GameObjects.Container[] = [];
      const slotRefs: Phaser.GameObjects.Container[] = [];

      const togglePet = (key: string) => {
        const idx = activeKeys.indexOf(key);
        if (idx >= 0) {
          activeKeys.splice(idx, 1);
        } else {
          if (activeKeys.length >= 3) {
            return this.toast('Maximum 3 companions allowed in the Aviary! Deselect one first.');
          }
          activeKeys.push(key);
          playground.triggerHop(key);
        }
        playground.setActiveKeys(activeKeys);
        redrawStripAndSlots();
      };

      hitZone.on('pointermove', (ptr: Phaser.Input.Pointer) => {
        const picked = playground.pickPetAtScreenPos(ptr.x, ptr.y);
        if (picked) {
          playground.setHoveredKey(picked.key);
          const inTeam = activeKeys.includes(picked.key);
          infoTxt.setText(`${picked.name} • ${picked.role}${inTeam ? ' (Active)' : ''}`);
        } else {
          playground.setHoveredKey(null);
          infoTxt.setText('Hover or click any pet in the meadow!');
        }
      });
      hitZone.on('pointerout', () => {
        playground.setHoveredKey(null);
        infoTxt.setText('Hover or click any pet in the meadow!');
      });
      hitZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
        const picked = playground.pickPetAtScreenPos(ptr.x, ptr.y);
        if (picked) togglePet(picked.key);
      });

      const redrawStripAndSlots = () => {
        pillRefs.forEach((c) => c.destroy());
        pillRefs.length = 0;
        slotRefs.forEach((c) => c.destroy());
        slotRefs.length = 0;

        // 2-row compact pet pill strip below the meadow
        const cols = Math.min(12, Math.max(1, Math.ceil(unlocked.length / 2)));
        const pillGap = 6;
        const availW = pw - 44;
        const pillW = Math.min(110, Math.floor((availW - pillGap * (cols - 1)) / cols));
        const pillH = 26;
        const row0Count = Math.min(cols, unlocked.length);
        const startX0 = W / 2 - (row0Count * pillW + (row0Count - 1) * pillGap) / 2 + pillW / 2;

        unlocked.forEach((p, idx) => {
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const rowCount = row === 0 ? row0Count : unlocked.length - cols;
          const rowStartX = W / 2 - (rowCount * pillW + (rowCount - 1) * pillGap) / 2 + pillW / 2;
          const px = (row === 0 ? startX0 : rowStartX) + col * (pillW + pillGap);
          const py = py0 + 422 + row * 32;
          const isActive = activeKeys.includes(p.key);

          const pc = this.add.container(px, py).setDepth(153);
          const pbg = this.add.graphics();
          pbg.fillStyle(isActive ? 0xd97706 : 0x26150a, 0.95);
          pbg.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 13);
          pbg.lineStyle(1.5, isActive ? 0xfef08a : 0x8a5b23, 0.95);
          pbg.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 13);

          const ptxt = this.add
            .text(0, 0, `${isActive ? '✓ ' : ''}${p.name}`, {
              fontFamily: FONT,
              fontSize: '10.5px',
              fontStyle: 'bold',
              color: isActive ? '#ffffff' : '#e2d4be',
            })
            .setOrigin(0.5);
          if (ptxt.width > pillW - 12) ptxt.setScale((pillW - 12) / ptxt.width);

          pc.add([pbg, ptxt]);
          pc.setSize(pillW, pillH).setInteractive({ useHandCursor: true });
          pc.on('pointerover', () => {
            playground.setHoveredKey(p.key);
            infoTxt.setText(`${p.name} • ${p.role}${isActive ? ' (Active)' : ''}`);
          });
          pc.on('pointerout', () => {
            playground.setHoveredKey(null);
            infoTxt.setText('Hover or click any pet in the meadow!');
          });
          pc.on('pointerdown', () => togglePet(p.key));
          pillRefs.push(pc);
          this.modalItems.push(pc);
        });

        // Bottom 3 Active Aviary Team Slots
        const slotW = 240;
        const slotH = 52;
        const slotGap = 14;
        const slotsStartX = px0 + 36 + slotW / 2;
        const slotY = py0 + ph - 52;

        for (let sIdx = 0; sIdx < 3; sIdx++) {
          const sx = slotsStartX + sIdx * (slotW + slotGap);
          const sc = this.add.container(sx, slotY).setDepth(153);
          const k = activeKeys[sIdx];
          const def = k ? unlocked.find((u) => u.key === k) : undefined;

          const sbg = this.add.graphics();
          sbg.fillStyle(def ? 0x2e1a47 : 0x221309, 0.95);
          sbg.fillRoundedRect(-slotW / 2, -slotH / 2, slotW, slotH, 12);
          sbg.lineStyle(2, def ? 0xffd54f : 0x6b4724, 0.95);
          sbg.strokeRoundedRect(-slotW / 2, -slotH / 2, slotW, slotH, 12);

          const label = this.add
            .text(-slotW / 2 + 12, -10, def ? `AVIARY SLOT ${sIdx + 1}` : `EMPTY SLOT ${sIdx + 1}`, {
              fontFamily: FONT,
              fontSize: '9.5px',
              fontStyle: 'bold',
              color: def ? '#fde047' : '#9c856b',
            })
            .setOrigin(0, 0.5);

          const main = this.add
            .text(-slotW / 2 + 12, 9, def ? `${def.name} — ${def.role}` : 'Click a pet above to add', {
              fontFamily: FONT,
              fontSize: '11.5px',
              fontStyle: 'bold',
              color: def ? '#ffffff' : '#7a634b',
            })
            .setOrigin(0, 0.5);
          if (main.width > slotW - 44) main.setScale((slotW - 44) / main.width);

          sc.add([sbg, label, main]);
          if (def) {
            const rm = this.add
              .text(slotW / 2 - 16, 0, '✕', {
                fontFamily: FONT,
                fontSize: '13px',
                fontStyle: 'bold',
                color: '#fca5a5',
              })
              .setOrigin(0.5);
            sc.add(rm);
            sc.setSize(slotW, slotH).setInteractive({ useHandCursor: true });
            sc.on('pointerdown', () => togglePet(def.key));
          }
          slotRefs.push(sc);
          this.modalItems.push(sc);
        }
      };

      redrawStripAndSlots();
    }

    // Confirm button on bottom right
    const confirmBtn = this.add.container(px0 + pw - 148, py0 + ph - 52).setDepth(153);
    const cbg = this.add.graphics();
    cbg.fillStyle(0x6a1b9a, 1);
    cbg.fillRoundedRect(-116, -24, 232, 48, 24);
    cbg.lineStyle(3, 0xffd54f, 1);
    cbg.strokeRoundedRect(-116, -24, 232, 48, 24);
    const ctxt = this.add
      .text(0, 0, 'SAVE AVIARY TEAM', {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffea75',
        stroke: '#240733',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    confirmBtn.add([cbg, ctxt]);
    confirmBtn.setSize(232, 48).setInteractive({ useHandCursor: true });
    confirmBtn.on('pointerdown', () => {
      this.petKeys = activeKeys.slice(0, 3);
      this.pets.forEach((p) => p.destroy());
      this.pets = [];
      for (const k of this.petKeys) {
        if (k === 'nightingale') this.spots[5].reserved = true;
        this.pets.push(new Pet(this, k));
      }
      this.saveSandbox();
      this.toast('Active companions updated!');
      this.closeModal();
    });
    this.modalItems.push(confirmBtn);

    const closeBtn = this.add.container(px0 + pw - 28, py0 + 28).setDepth(153);
    const clbg = this.add.graphics();
    clbg.fillStyle(0xb71c1c, 1);
    clbg.fillCircle(0, 0, 18);
    clbg.lineStyle(2, 0xffcdd2, 1);
    clbg.strokeCircle(0, 0, 18);
    const clx = this.add.text(0, 0, '✕', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    closeBtn.add([clbg, clx]);
    closeBtn.setSize(36, 36).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(closeBtn);
  }

  toggleFeedMiniMenu() {
    if (this.feedMiniMenuOpen) {
      this.closeFeedMiniMenu();
    } else {
      this.openFeedMiniMenu();
    }
  }

  openFeedMiniMenu() {
    if (this.feedMiniMenuOpen) return;
    const initialSpecs = this.getActiveFeedMenuSpecs();
    if (initialSpecs.length === 0) {
      this.toast('No special-diet creatures active right now — adopt or unhide Raptors, Chameleons, Toucans, Owls, or Phoenixes!');
      return;
    }

    this.feedMiniMenuOpen = true;
    if (this.modal) this.closeModal();

    const BUBBLE_Y = BAR_Y - 38;
    const container = this.add.container(0, BAR_Y + 12).setDepth(58);
    this.feedMiniMenuContainer = container;

    this.tweens.add({
      targets: container,
      y: BUBBLE_Y,
      duration: 165,
      ease: 'Back.easeOut',
    });

    // Floating hover tooltip pill right above the hovered bubble (invisible until hovered!)
    const hoverTip = this.add.container(0, -42).setVisible(false);
    const tipBg = this.add.graphics();
    const tipTxt = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#090d16',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    hoverTip.add([tipBg, tipTxt]);

    const bubbleContainers: Phaser.GameObjects.Container[] = [];
    let hoveredKey: string | null = null;

    const refreshBubbles = () => {
      bubbleContainers.forEach((b) => b.destroy());
      bubbleContainers.length = 0;

      const specs = this.getActiveFeedMenuSpecs();
      if (specs.length === 0) {
        hoverTip.setVisible(false);
        this.closeFeedMiniMenu();
        return;
      }

      const feedShop = this.shops.find((s) => s.title.text === 'Feed');
      const anchorX = feedShop ? feedShop.btn.c.x : W / 2;
      const spacing = 62;
      const totalSpan = (specs.length - 1) * spacing;
      const startX = Phaser.Math.Clamp(anchorX - totalSpan / 2, 46, W - 46 - totalSpan);

      let activeHoverUpdated = false;

      specs.forEach((b, i) => {
        const bx = startX + i * spacing;
        const bCont = this.add.container(bx, 0);

        const isSummonedFull = b.activeCount >= b.maxCount;
        const isReady = !isSummonedFull;

        // Soft drop shadow + glowing circular floating bubble (no bar!)
        const circleGfx = this.add.graphics();
        circleGfx.fillStyle(0x000000, 0.34);
        circleGfx.fillCircle(0, 4, 25);
        circleGfx.fillStyle(isReady ? 0x2e1065 : 0x1e293b, 0.96);
        circleGfx.fillCircle(0, 0, 24);
        circleGfx.lineStyle(2.6, isReady ? 0xffd54f : 0xf59e0b, isReady ? 1 : 0.72);
        circleGfx.strokeCircle(0, 0, 24);

        const iconImg = this.add.image(0, -1, b.icon);
        const natMax = Math.max(1, iconImg.width || 44, iconImg.height || 44);
        iconImg.setScale(Math.min(b.scale, 34 / natMax));
        iconImg.setAlpha(isReady ? 1.0 : 0.48);

        const pillText = isSummonedFull
          ? `OUT ${b.activeCount}/${b.maxCount}`
          : b.activeCount > 0
          ? `${b.activeCount}/${b.maxCount}`
          : 'READY';
        const pillW = Math.max(38, pillText.length * 5.8 + 10);
        const badgeGfx = this.add.graphics();
        badgeGfx.fillStyle(
          isSummonedFull ? 0xb45309 : b.activeCount > 0 ? 0x0284c7 : 0x16a34a,
          0.96
        );
        badgeGfx.fillRoundedRect(-pillW / 2, 13, pillW, 14, 7);
        badgeGfx.lineStyle(1, isSummonedFull ? 0xfde68a : 0xffffff, 0.6);
        badgeGfx.strokeRoundedRect(-pillW / 2, 13, pillW, 14, 7);

        const badgeTxt = this.add
          .text(0, 20, pillText, {
            fontFamily: FONT,
            fontSize: '8.5px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5);

        bCont.add([circleGfx, iconImg, badgeGfx, badgeTxt]);
        bCont.setSize(52, 54).setInteractive({ useHandCursor: isReady });

        const showTooltip = () => {
          const label = isSummonedFull
            ? `${b.title} • Already Out (${b.activeCount}/${b.maxCount})`
            : `${b.title} (${b.activeCount}/${b.maxCount})`;
          tipTxt.setText(label);
          tipTxt.setColor(isSummonedFull ? '#fbbf24' : '#fef08a');
          const tw = tipTxt.width + 20;
          tipBg.clear();
          tipBg.fillStyle(0x0f172a, 0.92);
          tipBg.fillRoundedRect(-tw / 2, -13, tw, 26, 13);
          tipBg.lineStyle(1.5, isSummonedFull ? 0xf59e0b : 0xffd54f, 0.9);
          tipBg.strokeRoundedRect(-tw / 2, -13, tw, 26, 13);
          hoverTip.setPosition(Phaser.Math.Clamp(bx, tw / 2 + 12, W - tw / 2 - 12), -40);
          hoverTip.setVisible(true);
          container.bringToTop(hoverTip);
        };

        if (hoveredKey === b.key) {
          activeHoverUpdated = true;
          showTooltip();
        }

        bCont.on('pointerover', () => {
          hoveredKey = b.key;
          if (isReady) bCont.setScale(1.12);
          showTooltip();
        });

        bCont.on('pointerout', () => {
          if (hoveredKey === b.key) {
            hoveredKey = null;
            hoverTip.setVisible(false);
          }
          bCont.setScale(1.0);
        });

        bCont.on('pointerdown', (ptr: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          if (b.activeCount >= b.maxCount) {
            return this.toast(`⏳ ${b.title} is already summoned (${b.activeCount}/${b.maxCount})! Wait for ${b.consumerLabel} to feed.`);
          }
          playBirdEatSound();
          b.action();
        });

        container.add(bCont);
        bubbleContainers.push(bCont);
      });

      if (!activeHoverUpdated) {
        hoverTip.setVisible(false);
      }
      container.bringToTop(hoverTip);
    };

    container.add(hoverTip);
    this.refreshFeedMiniMenuFn = refreshBubbles;
    this.lastFeedMenuSig = this.getFeedMenuStateSig();
    refreshBubbles();
    this.refreshUi();
  }

  private getActiveFeedMenuSpecs() {
    const isActiveOwnedBird = (b: Bird) => !b.dead && !b.hidden && !b.isFeeder && !b.isMamaSpawn;

    const carnivoreBirds = this.birds.filter(
      (b) => isActiveOwnedBird(b) && b.species.behavior === 'carnivore'
    );
    const carnivoreCount = carnivoreBirds.length + this.geckos.length;
    const activeChickFeeders = this.birds.filter(
      (b) => !b.dead && b.isFeeder && b.stage === 0 && b.species.key !== 'piranha_finch'
    ).length;

    const chameleonCount = this.birds.filter(
      (b) => isActiveOwnedBird(b) && b.species.key === 'chameleon'
    ).length;
    const activeMoths = this.coinList.filter(
      (c) => !c.collected && c.isBeetle && (c as any).isMothFood
    ).length;

    const toucanCount = this.birds.filter(
      (b) => isActiveOwnedBird(b) && b.species.key === 'toucan'
    ).length;
    const activeBeetles = this.coinList.filter(
      (c) => !c.collected && c.isBeetle && !(c as any).isMothFood
    ).length;

    const owlCount = this.birds.filter(
      (b) => isActiveOwnedBird(b) && (b.species.behavior === 'apex' || b.species.key === 'owl')
    ).length;
    const activeFalconFeeders = this.birds.filter(
      (b) => !b.dead && b.isFeeder && b.species.key === 'piranha_finch'
    ).length;

    const gliderCount = this.gliders.length;
    const activeNectar = this.coinList.filter((c) => !c.collected && c.isNectar).length;

    const phoenixCount = this.birds.filter(
      (b) => isActiveOwnedBird(b) && b.species.key === 'phoenix'
    ).length;
    const activeSparks = this.foods.filter(
      (f) => !f.eaten && ((f as any).isSolarSpark || (f.isPetFood && f.units >= 3 && !f.isCinderAcorn))
    ).length;
    const activeCinderAcorns = this.foods.filter((f) => !f.eaten && f.isCinderAcorn).length;

    interface ActiveFeedSpec {
      key: string;
      title: string;
      consumerLabel: string;
      targetStr: string;
      descStr: string;
      icon: string;
      scale: number;
      activeCount: number;
      maxCount: number;
      action: () => void;
    }

    const specs: ActiveFeedSpec[] = [];

    // 1. Live Feeder Chick (for Falcons, Mantis, Horned Frog, Tree Monitor & Cinder Gecko)
    if (carnivoreCount > 0) {
      specs.push({
        key: 'feeder_chick',
        title: '🐣 Live Feeder Chick',
        consumerLabel: 'your Carnivores',
        targetStr: 'For: Falcons, Mantis, Horned Frog, Monitor & Gecko',
        descStr: 'Carnivores hunt it & drop Diamonds / Orchid Moths!',
        icon: 'bird_sparrow_0',
        scale: 0.65,
        activeCount: activeChickFeeders,
        maxCount: carnivoreCount,
        action: () => {
          const sx = Phaser.Math.Between(200, W - 200);
          const chick = new Bird(this, sx, -30, 0, false, false, 'sparrow', true);
          this.birds.push(chick);
          this.saveSandbox();
          this.burst(sx, 120, 0xffd54f, 14);
          this.floatText(sx, 100, '🐣 Feeder Chick!', '#ffea75', '#422817');
          this.toast(`🐣 Summoned Live Feeder Chick (${activeChickFeeders + 1}/${carnivoreCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    // 2. Orchid Moth (for Canopy Chameleon!)
    if (chameleonCount > 0) {
      specs.push({
        key: 'orchid_moth',
        title: '🦋 Orchid Moth',
        consumerLabel: 'Canopy Chameleon',
        targetStr: 'For: Canopy Chameleon (Tongue-Snatcher)',
        descStr: 'Flutters through the canopy! Chameleon snatches it & drops Sun Amber (6💎)!',
        icon: 'drop_moth',
        scale: 1.0,
        activeCount: activeMoths,
        maxCount: chameleonCount,
        action: () => {
          const sx = Phaser.Math.Between(220, W - 220);
          this.dropCoin(sx, 180, 150, 'drop_moth');
          this.burst(sx, 180, 0xf472b6, 14);
          this.floatText(sx, 155, '🦋 Orchid Moth!', '#f9a8d4', '#831843');
          this.toast(`🦋 Summoned Orchid Moth for Chameleon (${activeMoths + 1}/${chameleonCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    // 3. Golden Tree Beetle (for Rainbow Toucan!)
    if (toucanCount > 0) {
      specs.push({
        key: 'golden_beetle',
        title: '🪲 Golden Tree Beetle',
        consumerLabel: 'Rainbow Toucan',
        targetStr: 'For: Rainbow Toucan (Beetle Muncher)',
        descStr: 'Toucan swoops mid-air to catch it & drops Sun Pearls (6💎)!',
        icon: 'drop_beetle',
        scale: 1.0,
        activeCount: activeBeetles,
        maxCount: toucanCount,
        action: () => {
          const sx = Phaser.Math.Between(220, W - 220);
          this.dropCoin(sx, 150, 150, 'drop_beetle');
          this.burst(sx, 150, 0xf59e0b, 12);
          this.floatText(sx, 130, '🪲 Golden Beetle!', '#f59e0b', '#78350f');
          this.toast(`🪲 Summoned Golden Tree Beetle for Toucan (${activeBeetles + 1}/${toucanCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    // 4. Feeder Carnivore Bird (for Great Horned Owl!)
    if (owlCount > 0) {
      specs.push({
        key: 'feeder_falcon',
        title: '🦅 Feeder Carnivore',
        consumerLabel: 'Great Horned Owl',
        targetStr: 'For: Great Horned Owl (Apex Raptor)',
        descStr: 'Owl hunts feeder carnivores & drops Gem Chests (15💎)!',
        icon: 'bird_piranha_finch',
        scale: 0.52,
        activeCount: activeFalconFeeders,
        maxCount: owlCount,
        action: () => {
          const sx = Phaser.Math.Between(200, W - 200);
          const falcon = new Bird(this, sx, -30, 1, false, false, 'piranha_finch', true);
          this.birds.push(falcon);
          this.saveSandbox();
          this.burst(sx, 120, 0x38bdf8, 14);
          this.floatText(sx, 100, '🦅 Feeder Carnivore!', '#38bdf8', '#0c4a6e');
          this.toast(`🦅 Summoned Feeder Carnivore for Owl (${activeFalconFeeders + 1}/${owlCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    // 5. Sweet Amber Nectar (for Sugar Glider!)
    if (gliderCount > 0) {
      specs.push({
        key: 'amber_nectar',
        title: '🍯 Sweet Amber Nectar',
        consumerLabel: 'Sugar Glider',
        targetStr: 'For: Sugar Glider',
        descStr: 'Glider swoops to feast on nectar & drops Cinder Acorns (5💎)!',
        icon: 'drop_nectar',
        scale: 1.0,
        activeCount: activeNectar,
        maxCount: gliderCount,
        action: () => {
          const sx = Phaser.Math.Between(200, W - 200);
          this.dropCoin(sx, 110, 200, 'drop_nectar');
          this.burst(sx, 110, 0xf59e0b, 12);
          this.floatText(sx, 95, '🍯 Amber Nectar!', '#fbbf24', '#78350f');
          this.toast(`🍯 Summoned Sweet Amber Nectar for Sugar Glider (${activeNectar + 1}/${gliderCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    // 6. Sacred Solar Spark & 7. Blazing Cinder Acorn (for Golden Phoenix!)
    if (phoenixCount > 0) {
      specs.push({
        key: 'solar_spark',
        title: '🔥 Sacred Solar Spark',
        consumerLabel: 'Golden Phoenix',
        targetStr: 'For: Golden Phoenix (Solar Deity)',
        descStr: 'Celestial spark! Phoenix feeds & radiates Sun Embers (8💎)!',
        icon: 'solar_spark_icon',
        scale: 1.0,
        activeCount: activeSparks,
        maxCount: phoenixCount,
        action: () => {
          const sx = Phaser.Math.Between(220, W - 220);
          const f = this.dropFood(sx, 75, true, 3);
          if (f) {
            (f as any).isSolarSpark = true;
            f.img.setTexture('solar_spark_icon');
          }
          this.burst(sx, 75, 0xff7700, 16);
          this.burst(sx, 75, 0xffea00, 12);
          this.floatText(sx, 75, '🔥 Solar Spark!', '#f59e0b', '#7c2d12');
          this.toast(`🔥 Summoned Sacred Solar Spark for Phoenix (${activeSparks + 1}/${phoenixCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });

      specs.push({
        key: 'cinder_acorn',
        title: '🌰 Blazing Cinder Acorn',
        consumerLabel: 'Golden Phoenix',
        targetStr: 'For: Golden Phoenix (Solar Radiance Treat)',
        descStr: 'Volcanic acorn! Phoenix devours it in a burst of Solar Radiance & drops Embers!',
        icon: 'cinder_acorn',
        scale: 1.0,
        activeCount: activeCinderAcorns,
        maxCount: phoenixCount,
        action: () => {
          const sx = Phaser.Math.Between(220, W - 220);
          this.dropCinderAcorn(sx, 80);
          this.burst(sx, 80, 0xff5722, 16);
          this.floatText(sx, 75, '🌰 Cinder Acorn!', '#fb923c', '#450a0a');
          this.toast(`🌰 Summoned Blazing Cinder Acorn for Phoenix (${activeCinderAcorns + 1}/${phoenixCount})!`);
          this.syncLiveFeedMiniMenu();
        },
      });
    }

    return specs;
  }

  private getFeedMenuStateSig(): string {
    return this.getActiveFeedMenuSpecs()
      .map((s) => `${s.key}:${s.activeCount}/${s.maxCount}`)
      .join('|');
  }

  private syncLiveFeedMiniMenu() {
    const sig = this.getFeedMenuStateSig();
    if (this.feedMiniMenuOpen && sig !== this.lastFeedMenuSig) {
      this.lastFeedMenuSig = sig;
      this.refreshFeedMiniMenuFn?.();
    }
    if (this.sandbox && sig !== this.lastToolbarFeedSig) {
      this.lastToolbarFeedSig = sig;
      this.refreshUi();
    }
  }

  closeFeedMiniMenu() {
    if (!this.feedMiniMenuOpen || !this.feedMiniMenuContainer) return;
    this.feedMiniMenuOpen = false;
    this.refreshFeedMiniMenuFn = undefined;

    this.tweens.add({
      targets: this.feedMiniMenuContainer,
      y: BAR_Y,
      duration: 120,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        this.feedMiniMenuContainer?.destroy();
        this.feedMiniMenuContainer = undefined;
      },
    });
    this.refreshUi();
  }

  openFeedDispenserModal() {
    this.openFeedMiniMenu();
  }

  openFeedModal() {
    this.openFeedMiniMenu();
  }

  openThemesModal() {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.78).setDepth(80).setInteractive();
    this.modalItems.push(shade);

    const pw = 800;
    const ph = 480;
    const panel = this.add.graphics().setDepth(81);
    panel.fillStyle(0x22140a, 1);
    panel.fillRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 24);
    panel.lineStyle(5, 0xd4a034, 1);
    panel.strokeRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 24);
    this.modalItems.push(panel);

    const title = this.add.text(W / 2, H / 2 - ph / 2 + 36, 'AVIARY WALLPAPERS', {
      fontFamily: FONT,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#ffdd77',
      stroke: '#1a0d05',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(82);
    this.modalItems.push(title);

    const themeDefs = [
      { name: 'Sunny Meadow', level: 1, desc: 'Lush green hills and bright sunny sky' },
      { name: 'Rainforest Canopy', level: 5, desc: 'Deep emerald jungle mist and vibrant flora' },
      { name: 'Blossom Sanctuary', level: 9, desc: 'Sweet cherry blossoms and pastel dawn' },
      { name: 'Volcanic Peaks', level: 13, desc: 'Fiery glowing skies and dramatic mountain crags' },
    ];

    themeDefs.forEach((td, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = W / 2 - 180 + col * 360;
      const cy = H / 2 - 60 + row * 150;

      const card = this.add.container(cx, cy).setDepth(82);
      const bg = this.add.graphics();
      const isCurrent = Math.floor((this.level - 1) / 4) === Math.floor((td.level - 1) / 4);

      bg.fillStyle(isCurrent ? 0x2e1a47 : 0x3d2715, 1);
      bg.fillRoundedRect(-160, -55, 320, 110, 14);
      bg.lineStyle(2.5, isCurrent ? 0xffd54f : 0x8a5b23, 1);
      bg.strokeRoundedRect(-160, -55, 320, 110, 14);

      const name = this.add.text(-140, -38, td.name, {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: isCurrent ? '#ffea75' : '#ffffff',
      });
      const desc = this.add.text(-140, -10, td.desc, {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#d4c0aa',
        wordWrap: { width: 280 },
      });
      const badge = this.add.text(-140, 24, isCurrent ? '✓ CURRENT THEME' : 'TAP TO APPLY', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: isCurrent ? '#86efac' : '#ffd54f',
      });

      card.add([bg, name, desc, badge]);
      card.setSize(320, 110).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        this.level = td.level;
        this.saveSandbox();
        this.toast(`Applied ${td.name} wallpaper!`);
        this.closeModal();
        this.scene.restart({ sandbox: true, level: td.level });
      });

      this.modalItems.push(card);
    });

    const closeBtn = this.add.container(W / 2 + pw / 2 - 32, H / 2 - ph / 2 + 32).setDepth(83);
    const cbg = this.add.graphics();
    cbg.fillStyle(0xb71c1c, 1);
    cbg.fillCircle(0, 0, 18);
    const cx = this.add.text(0, 0, '✕', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    closeBtn.add([cbg, cx]);
    closeBtn.setSize(36, 36).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(closeBtn);
  }

  saveSandbox() {
    if (!this.sandbox) return;
    const list: SavedBird[] = this.birds
      .filter((b) => !b.isFeeder && !b.dead && !b.isMamaSpawn)
      .map((b) => ({
        stage: b.stage,
        units: b.units,
        mama: b.isBreeder,
        rare: b.rare,
        species: b.species.key,
        name: b.name || undefined,
        hidden: b.hidden || undefined,
        hometown: b.hometown,
        purchaseDate: b.purchaseDate,
        mentalState: b.mentalState,
        additionalNotes: b.additionalNotes,
        colorVariant: b.colorVariant,
      }));
    patchSave({
      gems: this.gems,
      sandbox: {
        birds: list,
        pets: this.petKeys.slice(0, 3),
        quality: this.quality,
        maxFood: this.maxFood,
        weapon: this.weapon,
        wallpaper: this.level,
      },
    });
  }

  nearestPrey(x: number, y: number, hunter: Bird): Bird | undefined {
    let best: Bird | undefined;
    let bd = Infinity;
    for (const b of this.birds) {
      if (b === hunter || b.dead) continue;
      // In Sandbox mode, predators specifically target feeder birds and baby mama farm chicks:
      if (this.sandbox && !b.isFeeder && !(b.isMamaSpawn && b.stage === 0)) continue;

      if (hunter.species.behavior === 'apex') {
        // Apex hunts carnivores or feeder birds (prioritizes carnivore birds)
        const isCarnivore = b.species.behavior === 'carnivore';
        if (isCarnivore || b.isFeeder) {
          const d = Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y) + (isCarnivore ? 0 : 500);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
      } else if (hunter.species.behavior === 'carnivore') {
        // Falcon (carnivore) strictly hunts ONLY baby chicks (stage === 0)!
        // Never adult birds, medium birds, breeders, or fellow carnivores!
        if (b.stage === 0 && !b.isBreeder && b.species.behavior !== 'carnivore') {
          const d = Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
      }
    }
    return best;
  }

  eatPrey(hunter: Bird, prey: Bird) {
    if (hunter.species.behavior === 'carnivore' && prey.stage !== 0) {
      return; // Safety guard: Falcon strictly only eats baby chicks (stage 0)
    }
    if (hunter.species.behavior === 'carnivore') {
      unlockAchievement('falcon_feeder', this);
    }
    this.killBird(prey, 'eaten');
    hunter.fullness = 100;
    this.burst(prey.spr.x, prey.spr.y, 0x0b5394, 18);

    // World 3 beetle-dropping predators
    if (
      hunter.species.key === 'forest_falcon' ||
      hunter.species.key === 'mantis' ||
      hunter.species.key === 'horned_frog' ||
      hunter.species.key === 'tree_monitor'
    ) {
      this.dropCoin(hunter.spr.x, hunter.spr.y + 15, 150, 'drop_beetle');
      this.toast(`The ${hunter.species.name} hunted a chick and dropped an Orchid Moth (150c)!`);
      return;
    }

    if (this.sandbox) {
      if (hunter.species.behavior === 'apex') {
        this.dropGem(hunter.spr.x, hunter.spr.y, 15, 'chest');
        this.floatText(hunter.spr.x, hunter.spr.y - 40, 'APEX CHOMP! +15 Gems', '#ffd700', '#4a3625');
        this.toast(`The Apex ${hunter.species.name} devoured prey and dropped a Gem Chest!`);
      } else {
        this.dropGem(hunter.spr.x, hunter.spr.y, 4, 'gem_diamond');
        this.floatText(hunter.spr.x, hunter.spr.y - 40, 'CHOMP! +4 Gems', '#00f0ff', '#073763');
        this.toast(`The ${hunter.species.name} hunted a chick and dropped a Diamond Gem!`);
      }
    } else {
      if (hunter.species.behavior === 'apex') {
        this.dropCoin(hunter.spr.x, hunter.spr.y, 1000 * (hunter.rare ? 2 : 1));
        this.floatText(hunter.spr.x, hunter.spr.y - 40, 'APEX CHOMP! +1000', '#ffd700', '#4a3625');
      } else {
        this.dropCoin(hunter.spr.x, hunter.spr.y, 200 * (hunter.rare ? 2 : 1));
        this.floatText(hunter.spr.x, hunter.spr.y - 40, 'CHOMP! +Diamond', '#ffd700', '#073763');
      }
      this.toast(`The ${hunter.species.name} hunted a chick and dropped a Diamond!`);
    }
  }

  nearestBeetle(x: number, y: number, preferMoth?: boolean): Coin | undefined {
    let best: Coin | undefined;
    let bd = Infinity;
    for (const c of this.coinList) {
      if (c.collected || !c.isBeetle) continue;
      let d = Phaser.Math.Distance.Between(x, y, c.img.x, c.img.y);
      if (preferMoth !== undefined) {
        const isMoth = !!(c as any).isMothFood;
        if (preferMoth !== isMoth) d += 600;
      }
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  eatBeetle(toucan: Bird, beetle: Coin) {
    if (beetle.collected) return;
    beetle.collected = true;
    beetle.img.destroy();
    this.coinList = this.coinList.filter((c) => c !== beetle);
    toucan.fullness = 100;
    this.burst(toucan.spr.x, toucan.spr.y, 0xfde047, 18);
    this.burst(toucan.spr.x, toucan.spr.y, 0x38bdf8, 14);
    playEggDropSound();
    if (this.sandbox) {
      this.dropGem(toucan.spr.x, toucan.spr.y + 15, 6, 'drop_pearl');
      this.floatText(toucan.spr.x, toucan.spr.y - 35, '🔶 +6 Gems!', '#f59e0b', '#78350f');
      this.toast(`${toucan.species.name} munched an Orchid Moth and dropped Sun Amber (6 Gems)!`);
    } else {
      this.dropCoin(toucan.spr.x, toucan.spr.y + 15, 500, 'drop_pearl');
      this.floatText(toucan.spr.x, toucan.spr.y - 35, '🔶 +Sun Amber!', '#f59e0b', '#78350f');
      this.toast(`${toucan.species.name} munched an Orchid Moth and dropped Sun Amber (500c)!`);
    }
  }

  nearestNectar(x: number, y: number): Coin | undefined {
    let best: Coin | undefined;
    let bd = Infinity;
    for (const c of this.coinList) {
      if (c.collected || !c.isNectar) continue;
      const d = Phaser.Math.Distance.Between(x, y, c.img.x, c.img.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  eatNectar(glider: SugarGlider, nectar: Coin) {
    if (nectar.collected) return;
    nectar.collected = true;
    nectar.img.destroy();
    this.coinList = this.coinList.filter((c) => c !== nectar);
    glider.fullness = 100;
    this.burst(glider.spr.x, glider.spr.y, 0xfbbf24, 18);
    this.burst(glider.spr.x, glider.spr.y, 0xff5722, 14);
    playEggDropSound();
    this.floatText(glider.spr.x, glider.spr.y - 28, '🐿️ YUM! Nectar! 🌰', '#fde047', '#7c2d12');
    glider.dropCinderAcorn();
    if (this.sandbox) {
      this.dropGem(glider.spr.x, glider.spr.y + 10, 5, 'cinder_acorn');
      this.toast('🐿️ Sugar Glider feasted on Amber Nectar and dropped a Cinder Acorn (5 Gems)!');
    } else {
      this.toast('🐿️ Sugar Glider feasted on Amber Nectar and dropped a blazing Cinder Acorn!');
    }
  }

  openPetStoreModal() {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.78).setDepth(150).setInteractive();
    this.modalItems.push(shade);

    const pw = 1160;
    const ph = 640;
    const px0 = W / 2 - pw / 2;
    const py0 = H / 2 - ph / 2;
    const panel = this.add.graphics().setDepth(151);

    // Outer walnut & brass shop frame
    panel.fillStyle(0x2f1b0e, 1);
    panel.fillRoundedRect(px0, py0, pw, ph, 24);
    // Warm sunlit cream-plaster upper shop wall (high contrast for 3D cages & birds)
    panel.fillStyle(0xf3e7cf, 1);
    panel.fillRoundedRect(px0 + 12, py0 + 12, pw - 24, ph - 24, 18);
    // Subtle warm vertical wallpaper stripes
    panel.fillStyle(0xead9b9, 0.65);
    for (let wx = px0 + 24; wx < px0 + pw - 24; wx += 44) {
      panel.fillRect(wx, py0 + 16, 18, ph - 120);
    }
    // Lower timber wainscoting & dark oak shop counter
    panel.fillStyle(0x6e4220, 1);
    panel.fillRect(px0 + 12, py0 + ph - 148, pw - 24, 72);
    panel.lineStyle(2, 0x4a2a11, 0.85);
    for (let wx = px0 + 36; wx < px0 + pw - 36; wx += 58) {
      panel.strokeRoundedRect(wx, py0 + ph - 140, 44, 56, 6);
    }
    panel.fillStyle(0x3a200e, 1);
    panel.fillRoundedRect(px0 + 12, py0 + ph - 82, pw - 24, 70, { tl: 0, tr: 0, bl: 18, br: 18 });
    panel.fillStyle(0x8c5527, 1);
    panel.fillRect(px0 + 12, py0 + ph - 88, pw - 24, 10);

    // Sunlit arched shopfront window on the right wall behind the counter
    const winX = px0 + 915;
    const winY = py0 + 292;
    const winW = 205;
    const winH = 160;
    panel.fillStyle(0x7dd3fc, 0.88);
    panel.fillRoundedRect(winX, winY, winW, winH, { tl: 95, tr: 95, bl: 10, br: 10 });
    panel.fillStyle(0xbae6fd, 0.7);
    panel.fillRoundedRect(winX + 8, winY + 75, winW - 16, winH - 83, 6);
    // Soft green garden foliage outside window
    panel.fillStyle(0x4ade80, 0.65);
    panel.fillCircle(winX + 46, winY + winH - 18, 34);
    panel.fillCircle(winX + 102, winY + winH - 22, 40);
    panel.fillCircle(winX + 160, winY + winH - 16, 32);
    // Window frame & mullions
    panel.lineStyle(6, 0x4b2b13, 1);
    panel.strokeRoundedRect(winX, winY, winW, winH, { tl: 95, tr: 95, bl: 10, br: 10 });
    panel.lineStyle(3, 0x4b2b13, 0.95);
    panel.lineBetween(winX + winW / 2, winY, winX + winW / 2, winY + winH);
    panel.lineBetween(winX, winY + 84, winX + winW, winY + 84);

    // Hanging brass pendant lamps with warm light pools
    for (const lx of [px0 + 165, px0 + 995]) {
      panel.lineStyle(2.5, 0x2a180b, 1);
      panel.lineBetween(lx, py0 + 14, lx, py0 + 40);
      panel.fillStyle(0xfef08a, 0.24);
      panel.fillCircle(lx, py0 + 72, 62);
      panel.fillStyle(0xd97706, 1);
      panel.fillTriangle(lx - 18, py0 + 50, lx + 18, py0 + 50, lx, py0 + 34);
    }

    // Outer brass/gold shop frame
    panel.lineStyle(5, 0xd4a034, 1);
    panel.strokeRoundedRect(px0, py0, pw, ph, 24);
    panel.lineStyle(2, 0x8a5b23, 1);
    panel.strokeRoundedRect(px0 + 6, py0 + 6, pw - 12, ph - 12, 18);

    // Decorative wooden signboard header
    panel.fillStyle(0x3a1c0a, 0.98);
    panel.fillRoundedRect(W / 2 - 310, py0 + 14, 620, 56, 16);
    panel.lineStyle(3, 0xf1c40f, 1);
    panel.strokeRoundedRect(W / 2 - 310, py0 + 14, 620, 56, 16);
    this.modalItems.push(panel);

    const title = this.add
      .text(W / 2, py0 + 33, 'BIRD EMPORIUM', {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffdd77',
        stroke: '#1a0d05',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(152);

    const subtitle = this.add
      .text(
        W / 2,
        py0 + 56,
        `Clara's Sanctuary Market • Rotates in ${getTimeUntilNextStoreRotation()} • Exotic Species & Daily Color Mutations`,
        { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ecd7bb' }
      )
      .setOrigin(0.5)
      .setDepth(152);

    this.modalItems.push(title, subtitle);

    // Clara Keeper quotes
    const keeperQuotes = [
      'Welcome to the Bird Emporium! Today\'s species and color mutations rotate daily!',
      'Did you know? Peregrine Falcons only hunt feeder chicks, but drop lustrous diamonds!',
      'Look out for rare daily mutations: Color-Changing Rainbow, Spectral Translucent, or Royal Gold feathers!',
      'The Golden Phoenix blesses the entire aviary with sacred 500c Solar Embers!',
      'Great Horned Owls hunt carnivore birds and drop giant gem treasure chests!',
      'A sack of Golden Birdseed immediately matures all young fledglings in your flock!',
      'A new sanctuary wallpaper gives your aviary that majestic wild atmosphere!',
      'Canaries sing uplifting melodies that inspire everyone around them to drop coins!',
    ];
    let quoteIndex = Phaser.Math.Between(0, keeperQuotes.length - 1);

    // Gem Vault display reference for live updates
    const gemVaultBox = this.add.graphics().setDepth(152);
    gemVaultBox.fillStyle(0x1a0f07, 0.95);
    gemVaultBox.fillRoundedRect(W / 2 - 160, py0 + ph - 62, 320, 44, 22);
    gemVaultBox.lineStyle(3, 0xf1c40f, 1);
    gemVaultBox.strokeRoundedRect(W / 2 - 160, py0 + ph - 62, 320, 44, 22);
    this.modalItems.push(gemVaultBox);

    const gemIconMain = this.add.image(W / 2 - 115, py0 + ph - 40, 'gem').setScale(1.1).setDepth(153);
    const gemText = this.add
      .text(W / 2 - 85, py0 + ph - 40, `${this.gems.toLocaleString()} GEMS`, {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffea75',
      })
      .setOrigin(0, 0.5)
      .setDepth(153);
    this.modalItems.push(gemIconMain, gemText);

    // + BUY GEMS Button on bottom-right of bottom bar
    const getGemsBtn = this.add.container(px0 + pw - 110, py0 + ph - 40).setDepth(152);
    const ggbg = this.add.graphics();
    ggbg.fillStyle(0x2e7d32, 1);
    ggbg.fillRoundedRect(-74, -20, 148, 40, 20);
    ggbg.lineStyle(2, 0xa5d6a7, 1);
    ggbg.strokeRoundedRect(-74, -20, 148, 40, 20);
    const ggtxt = this.add
      .text(0, 0, '+ GET GEMS', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    getGemsBtn.add([ggbg, ggtxt]);
    getGemsBtn.setSize(148, 40).setInteractive({ useHandCursor: true });
    getGemsBtn.on('pointerdown', () => this.openGemModal());
    this.modalItems.push(getGemsBtn);

    // Purple BACK button
    const backBtn = this.add.container(px0 + 110, py0 + ph - 40).setDepth(152);
    const bbg = this.add.graphics();
    bbg.fillStyle(0x6a1b9a, 1);
    bbg.fillRoundedRect(-75, -22, 150, 44, 22);
    bbg.lineStyle(3.5, 0xffd54f, 1);
    bbg.strokeRoundedRect(-75, -22, 150, 44, 22);
    const btxt = this.add
      .text(0, 0, 'BACK', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffea75',
        stroke: '#2a0845',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    backBtn.add([bbg, btxt]);
    backBtn.setSize(150, 44).setInteractive({ useHandCursor: true });
    backBtn.on('pointerover', () => {
      bbg.clear();
      bbg.fillStyle(0x8e24aa, 1);
      bbg.fillRoundedRect(-75, -22, 150, 44, 22);
      bbg.lineStyle(3.5, 0xffffff, 1);
      bbg.strokeRoundedRect(-75, -22, 150, 44, 22);
    });
    backBtn.on('pointerout', () => {
      bbg.clear();
      bbg.fillStyle(0x6a1b9a, 1);
      bbg.fillRoundedRect(-75, -22, 150, 44, 22);
      bbg.lineStyle(3.5, 0xffd54f, 1);
      bbg.strokeRoundedRect(-75, -22, 150, 44, 22);
    });
    backBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(backBtn);

    // Clara the Sanctuary Warden at the right-side counter
    const claraX = px0 + 1055;
    const claraY = py0 + 448;
    const clara = this.add.image(claraX, claraY, 'emporium_keeper').setScale(1.1).setDepth(152);
    clara.setInteractive({ useHandCursor: true });

    // Soft, clean storybook speech bubble above-left of Clara
    const bubbleW = 248;
    const bubbleH = 88;
    const bubbleX = px0 + 960;
    const bubbleY = py0 + 332;
    const bubble = this.add.graphics().setDepth(152);
    // Soft ambient shadow
    bubble.fillStyle(0x2a1507, 0.14);
    bubble.fillRoundedRect(-bubbleW / 2 + 3, -bubbleH / 2 + 4, bubbleW, bubbleH, 18);
    // Warm ivory speech bubble + subtle thin border
    bubble.fillStyle(0xfffbf0, 0.98);
    bubble.fillRoundedRect(-bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, 18);
    bubble.lineStyle(1.5, 0xc8a97e, 0.95);
    bubble.strokeRoundedRect(-bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, 18);
    // Clean speech tail pointing toward Clara
    bubble.fillStyle(0xfffbf0, 0.98);
    bubble.fillTriangle(bubbleW / 2 - 28, bubbleH / 2 - 2, bubbleW / 2 - 10, bubbleH / 2 - 2, bubbleW / 2 + 4, bubbleH / 2 + 16);
    bubble.lineStyle(1.5, 0xc8a97e, 0.95);
    bubble.lineBetween(bubbleW / 2 - 28, bubbleH / 2, bubbleW / 2 + 4, bubbleH / 2 + 16);
    bubble.lineBetween(bubbleW / 2 - 10, bubbleH / 2, bubbleW / 2 + 4, bubbleH / 2 + 16);

    const claraName = this.add
      .text(-bubbleW / 2 + 16, -bubbleH / 2 + 13, 'CLARA', {
        fontFamily: FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#b45309',
      })
      .setOrigin(0, 0.5);

    const speechText = this.add
      .text(0, 8, keeperQuotes[quoteIndex], {
        fontFamily: FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#3b2313',
        align: 'center',
        lineSpacing: 3,
        wordWrap: { width: bubbleW - 28 },
      })
      .setOrigin(0.5);

    const bubbleCont = this.add.container(bubbleX, bubbleY, [bubble, claraName, speechText]).setDepth(152);
    bubbleCont.setSize(bubbleW, bubbleH).setInteractive({ useHandCursor: true });

    const advanceQuote = () => {
      quoteIndex = (quoteIndex + 1) % keeperQuotes.length;
      speechText.setText(keeperQuotes[quoteIndex]);
      this.tweens.add({
        targets: clara,
        scaleY: 1.2,
        duration: 120,
        yoyo: true,
      });
    };
    clara.on('pointerdown', advanceQuote);
    bubbleCont.on('pointerdown', advanceQuote);
    this.modalItems.push(clara, bubbleCont);

    // Balanced 2-shelf pet store layout:
    // Top shelf: 4 large 3D bird habitats (C, D, E, F)
    // Lower shelf: 2 large 3D bird habitats (A, B) + Elixir & Wallpaper counter displays
    const slotCoords: Record<string, { x: number; y: number; w: number; h: number }> = {
      C: { x: px0 + 165, y: py0 + 175, w: 235, h: 168 },
      D: { x: px0 + 435, y: py0 + 175, w: 235, h: 168 },
      E: { x: px0 + 705, y: py0 + 175, w: 235, h: 168 },
      F: { x: px0 + 975, y: py0 + 175, w: 235, h: 168 },
      A: { x: px0 + 150, y: py0 + 402, w: 220, h: 168 },
      B: { x: px0 + 385, y: py0 + 402, w: 220, h: 168 },
      upgrade: { x: px0 + 578, y: py0 + 402, w: 136, h: 168 },
      backdrop: { x: px0 + 728, y: py0 + 402, w: 136, h: 168 },
    };

    const rarityBadgeColors: Record<string, number> = {
      COMMON: 0x558b2f,
      CARNIVORE: 0xc62828,
      SONGBIRD: 0xf57f17,
      BREEDER: 0x8e24aa,
      LEGENDARY: 0xef6c00,
      APEX: 0x4a148c,
      UPGRADE: 0x00838f,
      WALLPAPER: 0x2e7d32,
      '🌈 RAINBOW': 0xdb2777,
      '✨ TRANSLUCENT': 0x0284c7,
      '👑 GOLDEN': 0xb45309,
      '💎 SAPPHIRE': 0x0369a1,
      '🔮 AMETHYST': 0x6d28d9,
    };

    const emporiumSlots = getDailyEmporiumSlots();
    const habitatSlots: ShopHabitatSlot[] = [];

    // Chunky oak display shelves & top hanging beam
    const storeDecor = this.add.graphics().setDepth(151.5);
    // Top timber beam for hanging bird cages
    storeDecor.fillStyle(0x4b2a11, 1);
    storeDecor.fillRect(px0 + 18, py0 + 68, pw - 36, 12);
    storeDecor.fillStyle(0x78441d, 1);
    storeDecor.fillRect(px0 + 18, py0 + 68, pw - 36, 4);

    const drawShelf = (sx: number, sy: number, sw: number) => {
      storeDecor.fillStyle(0x2c1608, 0.32);
      storeDecor.fillRoundedRect(sx, sy + 14, sw, 10, 4);
      storeDecor.fillStyle(0x8a5125, 1);
      storeDecor.fillRoundedRect(sx, sy, sw, 10, 4);
      storeDecor.fillStyle(0x5c3314, 1);
      storeDecor.fillRoundedRect(sx, sy + 8, sw, 10, 3);
      for (const bx of [sx + 38, sx + sw - 52]) {
        storeDecor.fillStyle(0x47260e, 1);
        storeDecor.fillTriangle(bx, sy + 18, bx + 16, sy + 18, bx + 8, sy + 34);
      }
    };
    drawShelf(px0 + 36, py0 + 214, pw - 72);
    drawShelf(px0 + 36, py0 + 441, 825);
    this.modalItems.push(storeDecor);

    const drawBrassChain = (cx: number, topY: number, bottomY: number) => {
      storeDecor.fillStyle(0x8a5b23, 1);
      storeDecor.fillCircle(cx, topY + 2, 4);
      for (let ly = topY + 4; ly < bottomY; ly += 8) {
        storeDecor.lineStyle(2.2, 0xd4a034, 1);
        storeDecor.strokeRoundedRect(cx - 2.5, ly, 5, 6, 2);
      }
    };

    // Render each alcove
    emporiumSlots.forEach((slot) => {
      const pos = slotCoords[slot.id];
      if (!pos) return;

      const card = this.add.container(pos.x, pos.y).setDepth(152.5);

      const badgeKey = slot.badge || 'ITEM';
      const bColor = rarityBadgeColors[badgeKey] ?? 0x558b2f;
      const abg = this.add.graphics();
      const spKey = slot.speciesKey ?? 'sparrow';
      const habitatKind = slot.category === 'bird' ? getHabitatKindForKey(spKey, true) : undefined;
      const isHangingCage = habitatKind === 'bird_cage';

      // Unified brass-trimmed wooden shelf nameplate for ALL store items (no boxy squares!)
      storeDecor.fillStyle(0x2a1609, 0.96);
      storeDecor.fillRoundedRect(pos.x - pos.w / 2 + 12, pos.y + pos.h / 2 - 46, pos.w - 24, 52, 9);
      abg.lineStyle(2, 0xd4a034, 0.95);
      abg.strokeRoundedRect(-pos.w / 2 + 12, pos.h / 2 - 46, pos.w - 24, 52, 9);

      if (slot.category === 'bird') {
        if (isHangingCage) {
          // Hang bird cage on a brass chain from the beam/shelf above!
          const anchorY = slot.id === 'A' || slot.id === 'B' ? py0 + 231 : py0 + 78;
          drawBrassChain(pos.x, anchorY, pos.y - pos.h / 2 + 6);
        } else {
          // Terrariums / hutches rest solidly ON the wooden shelf plank
          const shelfSurfaceY = slot.id === 'A' || slot.id === 'B' ? py0 + 443 : py0 + 216;
          storeDecor.fillStyle(0x2a1507, 0.36);
          storeDecor.fillEllipse(pos.x, shelfSurfaceY, 122, 14);
        }
      } else if (slot.category === 'upgrade') {
        // Burlap sack of Golden Birdseed resting solidly ON the bottom wooden shelf (py0 + 441)
        const sx = pos.x;
        const shelfSurfaceY = py0 + 443;
        const sy = shelfSurfaceY - 24;
        storeDecor.fillStyle(0x2a1507, 0.36);
        storeDecor.fillEllipse(sx, shelfSurfaceY, 64, 12);
        // Sack body
        storeDecor.fillStyle(0xb68952, 1);
        storeDecor.fillRoundedRect(sx - 24, sy - 14, 48, 38, 14);
        storeDecor.lineStyle(2, 0x7c5329, 1);
        storeDecor.strokeRoundedRect(sx - 24, sy - 14, 48, 38, 14);
        // Rolled burlap cuff & golden overflowing seeds
        storeDecor.fillStyle(0xfbbf24, 1);
        storeDecor.fillEllipse(sx, sy - 14, 34, 11);
        storeDecor.fillStyle(0xfde047, 1);
        storeDecor.fillCircle(sx - 6, sy - 16, 3.8);
        storeDecor.fillCircle(sx + 6, sy - 15, 3.8);
        storeDecor.fillCircle(sx, sy - 18, 4.2);
        // Red twine bow around sack waist
        storeDecor.fillStyle(0xb91c1c, 1);
        storeDecor.fillRect(sx - 20, sy - 6, 40, 5);
      } else if (slot.category === 'backdrop') {
        // Framed wall painting hanging on a brass hook (no dark square box!)
        const fx = pos.x;
        const fy = pos.y - 14;
        // Hanging wire & brass nail
        storeDecor.lineStyle(1.8, 0x8a5b23, 1);
        storeDecor.lineBetween(fx - 26, fy - 28, fx, fy - 42);
        storeDecor.lineBetween(fx + 26, fy - 28, fx, fy - 42);
        storeDecor.fillStyle(0xd4a034, 1);
        storeDecor.fillCircle(fx, fy - 42, 3.5);
        // Wooden picture frame
        storeDecor.fillStyle(0x4b2b13, 1);
        storeDecor.fillRoundedRect(fx - 46, fy - 30, 92, 62, 6);
        storeDecor.lineStyle(2.5, 0xd4a034, 1);
        storeDecor.strokeRoundedRect(fx - 46, fy - 30, 92, 62, 6);
        // Miniature landscape preview matching the wallpaper theme
        const isVolcanic = slot.name.includes('Volcanic');
        const isBlossom = slot.name.includes('Blossom');
        storeDecor.fillStyle(isVolcanic ? 0x3b1d4a : isBlossom ? 0x7dd3fc : 0x0284c7, 1);
        storeDecor.fillRect(fx - 38, fy - 22, 76, 46);
        if (isVolcanic) {
          storeDecor.fillStyle(0x451a03, 1);
          storeDecor.fillTriangle(fx - 38, fy + 24, fx + 38, fy + 24, fx, fy - 10);
          storeDecor.fillStyle(0xf97316, 1);
          storeDecor.fillTriangle(fx - 8, fy - 2, fx + 8, fy - 2, fx, fy - 12);
          storeDecor.fillStyle(0xfde047, 0.9);
          storeDecor.fillCircle(fx + 20, fy - 11, 7);
        } else if (isBlossom) {
          storeDecor.fillStyle(0x4ade80, 1);
          storeDecor.fillRect(fx - 38, fy + 8, 76, 16);
          storeDecor.fillStyle(0xf9a8d4, 1);
          storeDecor.fillCircle(fx - 14, fy - 2, 14);
          storeDecor.fillCircle(fx + 10, fy - 4, 16);
        } else {
          storeDecor.fillStyle(0x15803d, 1);
          storeDecor.fillRect(fx - 38, fy + 4, 76, 20);
          storeDecor.fillStyle(0x22c55e, 1);
          storeDecor.fillCircle(fx - 16, fy + 2, 16);
          storeDecor.fillCircle(fx + 14, fy, 18);
        }
      }

      // Subtle rarity tag integrated into the top edge of the nameplate
      const pill = this.add.graphics();
      const bTxt = this.add
        .text(0, pos.h / 2 - 46, badgeKey, {
          fontFamily: FONT,
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      pill.fillStyle(bColor, 1);
      pill.fillRoundedRect(-48, pos.h / 2 - 53, 96, 14, 7);

      // Item Thumbnail (hidden for 3D birds and custom-drawn seed sack / wall painting)
      const spr = this.add.image(0, -pos.h / 2 + 54, slot.icon).setVisible(false);

      // Check if slot is sold out for today (limited daily stock)
      const isSoldOut = isEmporiumSlotSoldOut(slot.id);
      const canAfford = !isSoldOut && this.gems >= slot.cost;

      if (isSoldOut) {
        card.setAlpha(0.65);
      }

      if (slot.category === 'bird') {
        habitatSlots.push({
          x: Math.round(pos.x - pos.w / 2 + 12),
          y: Math.round(pos.y - pos.h / 2 + (isHangingCage ? -16 : 16)),
          w: Math.round(pos.w - 24),
          h: Math.round(pos.h - 42),
          kind: habitatKind!,
          speciesKey: spKey,
          isBird: true,
          stage: 2,
          colorVariant: slot.colorVariant ?? 'normal',
          soldOut: isSoldOut,
        });
      }

      // Name
      const nameTxt = this.add
        .text(0, pos.h / 2 - 28, slot.name, {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fff6e0',
          align: 'center',
          wordWrap: { width: pos.w - 30 },
        })
        .setOrigin(0.5);

      // Price button / Sold Out indicator
      const pbtn = this.add.graphics();
      let pTxt: Phaser.GameObjects.Text;
      let pIcon: Phaser.GameObjects.Image | undefined;
      const btnY = pos.h / 2 - 7;
      const btnHalfW = pos.w / 2 - 28;

      if (isSoldOut) {
        pbtn.fillStyle(0x450a0a, 0.95);
        pbtn.fillRoundedRect(-btnHalfW, btnY - 9, btnHalfW * 2, 18, 9);
        pbtn.lineStyle(1.5, 0xef4444, 0.9);
        pbtn.strokeRoundedRect(-btnHalfW, btnY - 9, btnHalfW * 2, 18, 9);
        pTxt = this.add
          .text(0, btnY, 'SOLD OUT', {
            fontFamily: FONT,
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#fca5a5',
          })
          .setOrigin(0.5);

        const soldBanner = this.add.graphics();
        soldBanner.fillStyle(0xd90429, 0.92);
        soldBanner.fillRoundedRect(-pos.w / 2 + 16, -12, pos.w - 32, 22, 6);
        soldBanner.lineStyle(1.5, 0xffffff, 0.95);
        soldBanner.strokeRoundedRect(-pos.w / 2 + 16, -12, pos.w - 32, 22, 6);
        const soldTxt = this.add
          .text(0, -1, 'SOLD OUT', {
            fontFamily: FONT,
            fontSize: '11.5px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#5c0000',
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        card.add([soldBanner, soldTxt]);
      } else {
        pbtn.fillStyle(canAfford ? 0xf5a623 : 0x4a3b2b, 1);
        pbtn.fillRoundedRect(-btnHalfW, btnY - 9, btnHalfW * 2, 18, 9);
        pbtn.lineStyle(1.5, canAfford ? 0xfff0b3 : 0x6d5740, 1);
        pbtn.strokeRoundedRect(-btnHalfW, btnY - 9, btnHalfW * 2, 18, 9);

        pIcon = this.add.image(-btnHalfW + 15, btnY, 'gem').setScale(0.52);
        pTxt = this.add
          .text(8, btnY, `${slot.cost.toLocaleString()}`, {
            fontFamily: FONT,
            fontSize: '11px',
            fontStyle: 'bold',
            color: canAfford ? '#1a0d05' : '#a19282',
          })
          .setOrigin(0.5);
      }

      card.add([abg, pill, bTxt, spr, nameTxt, pbtn, pTxt]);
      if (pIcon) card.add(pIcon);
      card.setSize(pos.w, pos.h).setInteractive({ useHandCursor: !isSoldOut && canAfford });

      // Hover feedback
      card.on('pointerover', () => {
        card.setScale(1.04);
        if (isSoldOut) {
          speechText.setText(`[${slot.name}]: Sold out for today! Restocks tomorrow.`);
        } else {
          speechText.setText(`[${slot.name}]: ${slot.desc}`);
        }
      });
      card.on('pointerout', () => {
        card.setScale(1.0);
        speechText.setText(keeperQuotes[quoteIndex]);
      });

      // Purchase handler
      card.on('pointerdown', () => {
        if (isSoldOut) {
          return this.toast(`${slot.name} is sold out for today! Clara restocks tomorrow.`);
        }
        if (this.gems < slot.cost) {
          return this.toast(`Need ${slot.cost.toLocaleString()} gems! Visit the Gem Store.`);
        }

        if (slot.category === 'bird') {
          this.gems -= slot.cost;
          recordEmporiumPurchase(slot.id);
          const isMama = slot.speciesKey === 'mama';
          const b = new Bird(
            this,
            Phaser.Math.Between(200, 700),
            -40,
            isMama ? 2 : 0,
            isMama,
            false,
            slot.speciesKey,
            false,
            slot.colorVariant
          );
          this.birds.push(b);
          this.saveSandbox();
          this.refreshUi();
          this.burst(b.spr.x, 200, 0xffd700, 24);
          this.toast(`Adopted a ${slot.name}! (-${slot.cost.toLocaleString()} Gems)`);
          this.closeModal();
          this.promptBirdNamingModal(b);
          return;
        } else if (slot.category === 'upgrade') {
          this.gems -= slot.cost;
          recordEmporiumPurchase(slot.id);
          let count = 0;
          for (const b of this.birds) {
            if (!b.dead && !b.mama && !b.isFeeder && !b.isMamaSpawn && b.stage < 3) {
              b.growNow();
              this.burst(b.spr.x, b.spr.y, 0xb48cff, 20);
              count++;
            }
          }
          this.saveSandbox();
          this.refreshUi();
          this.toast(`Golden Birdseed sprinkled! Matured ${count} growing bird${count === 1 ? '' : 's'}!`);
          this.closeModal();
          this.openPetStoreModal();
          return;
        } else if (slot.category === 'backdrop') {
          this.gems -= slot.cost;
          recordEmporiumPurchase(slot.id);
          let targetLevel = 9;
          if (slot.name.includes('Canopy')) targetLevel = 5;
          else if (slot.name.includes('Volcanic')) targetLevel = 13;
          this.level = targetLevel;
          this.saveSandbox();
          this.toast(`Unlocked and applied the ${slot.name} Wallpaper!`);
          this.closeModal();
          this.openPetStoreModal();
          return;
        }

        gemText.setText(`${this.gems.toLocaleString()} GEMS`);
      });

      this.modalItems.push(card);
    });

    if (habitatSlots.length > 0) {
      this.shopHabitat3D = new ShopHabitatRenderer(this, habitatSlots, 152.0);
      this.shopHabitat3D.update(0.016);
    }

    // Close button (top right)
    const closeBtn = this.add.container(px0 + pw - 28, py0 + 28).setDepth(153);
    const cbg = this.add.graphics();
    cbg.fillStyle(0xb71c1c, 1);
    cbg.fillCircle(0, 0, 18);
    cbg.lineStyle(2, 0xffcdd2, 1);
    cbg.strokeCircle(0, 0, 18);
    const cx = this.add
      .text(0, 0, '✕', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    closeBtn.add([cbg, cx]);
    closeBtn.setSize(36, 36).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(closeBtn);
  }

  promptBirdNamingModal(b: Bird, onDone?: () => void) {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.78).setDepth(85).setInteractive();
    this.modalItems.push(shade);

    const pw = 580;
    const ph = 380;
    const panel = this.add.graphics().setDepth(86);
    panel.fillStyle(0x24140b, 1);
    panel.fillRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 20);
    panel.lineStyle(4, 0xd4a034, 1);
    panel.strokeRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 20);
    panel.lineStyle(2, 0x8a5b23, 1);
    panel.strokeRoundedRect(W / 2 - pw / 2 + 5, H / 2 - ph / 2 + 5, pw - 10, ph - 10, 16);
    this.modalItems.push(panel);

    // Title banner
    const title = this.add
      .text(W / 2, H / 2 - ph / 2 + 35, '✨ NAME YOUR NEW PET! ✨', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffea75',
        stroke: '#3e1f08',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(87);
    this.modalItems.push(title);

    const sub = this.add
      .text(
        W / 2,
        H / 2 - ph / 2 + 70,
        `You adopted a lovely ${b.species.name}!\nEvery bird in your sanctuary deserves a memorable name.`,
        {
          fontFamily: FONT,
          fontSize: '14px',
          align: 'center',
          color: '#fed7aa',
        }
      )
      .setOrigin(0.5)
      .setDepth(87);
    this.modalItems.push(sub);

    // 3D-baked creature preview icon (already includes wings/limbs)
    const texKey = b.mama ? 'mama' : b.species.key;
    const bodyKey = this.textures.exists(`bird_${texKey}`) ? `bird_${texKey}` : 'bird_sparrow';
    const birdPreview = this.add.container(W / 2 - 165, H / 2 - 20).setDepth(87);
    const bodyImg = this.add.image(0, 0, bodyKey).setScale(1.25);
    if (b.colorVariant === 'translucent') {
      bodyImg.setAlpha(0.55);
      bodyImg.setTint(0x93c5fd);
    } else if (b.colorVariant === 'golden') {
      bodyImg.setTint(0xffd700);
    } else if (b.colorVariant === 'sapphire') {
      bodyImg.setTint(0x38bdf8);
    } else if (b.colorVariant === 'emerald') {
      bodyImg.setTint(0x4ade80);
    } else if (b.colorVariant === 'ruby') {
      bodyImg.setTint(0xf43f5e);
    } else if (b.colorVariant === 'amethyst') {
      bodyImg.setTint(0xc084fc);
    }
    birdPreview.add(bodyImg);
    this.modalItems.push(birdPreview);

    // Suggestions pool based on species
    const speciesNames: Record<string, string[]> = {
      sparrow: ['Pip', 'Chirpy', 'Barnaby', 'Oliver', 'Penny', 'Rusty', 'Twiggy', 'Bramble'],
      canary: ['Sunny', 'Lemon', 'Goldie', 'Buttercup', 'Apollo', 'Blondie', 'Milo'],
      piranha_finch: ['Ruby', 'Biter', 'Jasper', 'Crimson', 'Nibbler', 'Scarlet', 'Spike'],
      mama: ['Mama Songbird', 'Grace', 'Matron Songbird', 'Penelope', 'Haven', 'Paloma'],
      falcon: ['Hunter', 'Talon', 'Swift', 'Shadow', 'Zephyr', 'Valkyrie', 'Peregrine'],
      owl: ['Hoot', 'Athena', 'Archimedes', 'Moonbeam', 'Barnaby', 'Wisdom'],
      kingfisher: ['Cobalt', 'River', 'Azure', 'Splash', 'Indigo', 'Marina'],
      phoenix: ['Ignis', 'Blaze', 'Sol', 'Ember', 'Ashen', 'Solaris'],
    };
    const pool = speciesNames[b.species.key] || ['Pip', 'Sunny', 'Barnaby', 'Chirpy', 'Bella', 'Zephyr', 'Cobalt', 'Skye'];
    let currentChosenName = Phaser.Utils.Array.GetRandom(pool);

    // Name display box
    const nameBoxW = 240;
    const nameBoxH = 46;
    const nameBoxX = W / 2 + 50;
    const nameBoxY = H / 2 - 25;

    const nbg = this.add.graphics().setDepth(87);
    nbg.fillStyle(0x130a05, 0.95);
    nbg.fillRoundedRect(nameBoxX - nameBoxW / 2, nameBoxY - nameBoxH / 2, nameBoxW, nameBoxH, 12);
    nbg.lineStyle(2.5, 0xffd54f, 1);
    nbg.strokeRoundedRect(nameBoxX - nameBoxW / 2, nameBoxY - nameBoxH / 2, nameBoxW, nameBoxH, 12);
    this.modalItems.push(nbg);

    const nameText = this.add
      .text(nameBoxX, nameBoxY, currentChosenName, {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(88);
    this.modalItems.push(nameText);

    // Type Custom Name Button
    const typeBtn = this.add.container(nameBoxX + nameBoxW / 2 + 25, nameBoxY).setDepth(87);
    const tbg = this.add.graphics();
    tbg.fillStyle(0x4a148c, 1);
    tbg.fillRoundedRect(-18, -18, 36, 36, 10);
    tbg.lineStyle(2, 0xce93d8, 1);
    tbg.strokeRoundedRect(-18, -18, 36, 36, 10);
    const tIcon = this.add.text(0, 0, '⌨️', { fontSize: '16px' }).setOrigin(0.5);
    typeBtn.add([tbg, tIcon]);
    typeBtn.setSize(36, 36).setInteractive({ useHandCursor: true });
    typeBtn.on('pointerdown', () => {
      const typed = window.prompt(`Enter a name for your new ${b.species.name}:`, currentChosenName);
      if (typed && typed.trim().length > 0) {
        currentChosenName = typed.trim();
        nameText.setText(currentChosenName);
      }
    });
    this.modalItems.push(typeBtn);

    // Quick suggestion pills row
    const pillsContainer = this.add.container(W / 2, H / 2 + 45).setDepth(87);
    const sampleChoices = Phaser.Utils.Array.Shuffle([...pool]).slice(0, 3);
    sampleChoices.forEach((sName, i) => {
      const px = (i - 1) * 125;
      const pbg = this.add.graphics();
      pbg.fillStyle(0x3e2415, 1);
      pbg.fillRoundedRect(-52, -16, 104, 32, 16);
      pbg.lineStyle(1.5, 0xd4a034, 0.8);
      pbg.strokeRoundedRect(-52, -16, 104, 32, 16);
      const ptxt = this.add
        .text(0, 0, sName, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffea75',
        })
        .setOrigin(0.5);
      const pBtn = this.add.container(px, 0, [pbg, ptxt]);
      pBtn.setSize(104, 32).setInteractive({ useHandCursor: true });
      pBtn.on('pointerdown', () => {
        currentChosenName = sName;
        nameText.setText(currentChosenName);
      });
      pillsContainer.add(pBtn);
    });
    this.modalItems.push(pillsContainer);

    // Randomize suggestion button (dice)
    const randBtn = this.add.container(W / 2 + 215, H / 2 + 45).setDepth(87);
    const rbg = this.add.graphics();
    rbg.fillStyle(0x1e3a5f, 1);
    rbg.fillCircle(0, 0, 16);
    rbg.lineStyle(2, 0x60a5fa, 1);
    rbg.strokeCircle(0, 0, 16);
    const rTxt = this.add.text(0, 0, '🎲', { fontSize: '15px' }).setOrigin(0.5);
    randBtn.add([rbg, rTxt]);
    randBtn.setSize(32, 32).setInteractive({ useHandCursor: true });
    randBtn.on('pointerdown', () => {
      currentChosenName = Phaser.Utils.Array.GetRandom(pool);
      nameText.setText(currentChosenName);
    });
    this.modalItems.push(randBtn);

    // Big Golden CONFIRM NAME button
    const confirmBtn = this.add.container(W / 2, H / 2 + 120).setDepth(87);
    const cbg = this.add.graphics();
    cbg.fillStyle(0x2e7d32, 1);
    cbg.fillRoundedRect(-120, -22, 240, 44, 22);
    cbg.lineStyle(3, 0xffd54f, 1);
    cbg.strokeRoundedRect(-120, -22, 240, 44, 22);
    const ctxt = this.add
      .text(0, 0, 'CONFIRM NAME ✨', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#14532d',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    confirmBtn.add([cbg, ctxt]);
    confirmBtn.setSize(240, 44).setInteractive({ useHandCursor: true });

    confirmBtn.on('pointerdown', () => {
      b.applyName(currentChosenName);
      this.saveSandbox();
      this.refreshUi();
      this.closeModal();
      this.burst(b.spr.x, b.spr.y > 0 ? b.spr.y : 220, 0xffd700, 20);
      this.floatText(
        b.spr.x,
        (b.spr.y > 0 ? b.spr.y : 220) - 35,
        `Welcome, ${b.name}! 🐦`,
        '#ffd54f',
        '#3e200c'
      );
      this.toast(`Welcome to the aviary, ${b.name} the ${b.species.name}!`);
      if (onDone) onDone();
    });
    this.modalItems.push(confirmBtn);
  }

  usePotion(x: number, y: number) {
    let best: Bird | undefined;
    let minD = 75;
    for (const b of this.birds) {
      if (b.dead || b.mama || b.isFeeder || b.isMamaSpawn || b.stage >= 3) continue;
      const d = Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y);
      if (d < minD) {
        minD = d;
        best = b;
      }
    }
    if (best) {
      best.growNow();
      this.burst(best.spr.x, best.spr.y, 0xb48cff, 16);
      this.floatText(best.spr.x, best.spr.y - 30, 'LEVEL UP!', '#b48cff', '#ffffff');
      this.potionMode = false;
      this.toast('Potion used! Bird grew!');
      this.saveSandbox();
    } else {
      const clickedFarmChick = this.birds.find(
        (b) => !b.dead && b.isMamaSpawn && Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y) < 75
      );
      if (clickedFarmChick) {
        this.toast('Growth potions do not work on farm chicks! They must be fed naturally.');
      } else {
        this.toast('Click directly on an eligible growing bird to grow it!');
      }
    }
  }

  openGemModal() {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.65).setDepth(80).setInteractive();
    this.modalItems.push(shade);

    const panel = this.add.graphics().setDepth(81);
    panel.fillStyle(0x4a2e19, 1);
    panel.fillRoundedRect(W / 2 - 320, 120, 640, 480, 24);
    panel.lineStyle(4, 0xd49b42, 1);
    panel.strokeRoundedRect(W / 2 - 320, 120, 640, 480, 24);
    this.modalItems.push(panel);

    const title = this.add.text(W / 2, 170, 'GEM STORE', { fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#ffd700', stroke: '#1a0d05', strokeThickness: 6 }).setOrigin(0.5).setDepth(82);
    const note = this.add.text(W / 2, 215, PAYMENTS_LIVE ? 'Instant delivery to your Aviary' : '(Dev Test Mode: Click to get free gems!)', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: PAYMENTS_LIVE ? '#ffffff' : '#7df9ff' }).setOrigin(0.5).setDepth(82);
    this.modalItems.push(title, note);

    GEM_PACKS.forEach((pack, i) => {
      const cx = W / 2 - 190 + i * 190;
      const cy = 340;
      const card = this.add.container(cx, cy).setDepth(82);
      const bg = this.add.graphics();
      bg.fillStyle(0x6b4423, 1);
      bg.fillRoundedRect(-80, -90, 160, 180, 16);
      bg.lineStyle(3, 0xf6c85f, 1);
      bg.strokeRoundedRect(-80, -90, 160, 180, 16);

      const icon = this.add.image(0, -45, 'gem').setScale(1.6);
      const amt = this.add.text(0, 0, `+${pack.gems}`, { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
      const desc = this.add.text(0, 24, 'Gems', { fontFamily: FONT, fontSize: '15px', color: '#ffde99' }).setOrigin(0.5);

      const buyBtn = this.add.graphics();
      buyBtn.fillStyle(0x388e3c, 1);
      buyBtn.fillRoundedRect(-65, 45, 130, 36, 10);
      const priceTxt = this.add.text(0, 63, pack.price, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);

      card.add([bg, icon, amt, desc, buyBtn, priceTxt]);
      card.setSize(160, 180).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        this.gems += pack.gems;
        this.saveSandbox();
        this.refreshUi();
        this.toast(`Added +${pack.gems} Gems!`);
        this.closeModal();
      });
      this.modalItems.push(card);
    });

    const closeBtn = this.add.container(W / 2 + 280, 155).setDepth(83);
    const cbg = this.add.graphics();
    cbg.fillStyle(0xb71c1c, 1);
    cbg.fillCircle(0, 0, 20);
    const cx = this.add.text(0, 0, '✕', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    closeBtn.add([cbg, cx]);
    closeBtn.setSize(40, 40).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(closeBtn);
  }

  closeModal() {
    this.modal = false;
    this.shopHabitat3D?.destroy();
    this.shopHabitat3D = undefined;
    this.modalItems.forEach((item) => item.destroy());
    this.modalItems = [];
    if (this.feedMiniMenuOpen) this.closeFeedMiniMenu();
  }

  openBirdSetupModal(initialBird?: Bird) {
    this.modal = true;
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.8).setDepth(80).setInteractive();
    this.modalItems.push(shade);

    const pw = 1180;
    const ph = 645;
    const panel = this.add.graphics().setDepth(81);
    // Outer wooden cabinet with brass trim
    panel.fillStyle(0x22140a, 1);
    panel.fillRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 24);
    panel.lineStyle(5, 0xd4a034, 1);
    panel.strokeRoundedRect(W / 2 - pw / 2, H / 2 - ph / 2, pw, ph, 24);
    panel.lineStyle(2, 0x7a4d1d, 1);
    panel.strokeRoundedRect(W / 2 - pw / 2 + 6, H / 2 - ph / 2 + 6, pw - 12, ph - 12, 18);
    // Inner navy velvet tank backdrop
    panel.fillStyle(0x0b1f33, 1);
    panel.fillRoundedRect(W / 2 - pw / 2 + 12, H / 2 - ph / 2 + 12, pw - 24, ph - 24, 16);
    this.modalItems.push(panel);

    // Title Banner: BIRD SETUP
    const banner = this.add.container(W / 2, H / 2 - ph / 2 + 38).setDepth(82);
    const bbg = this.add.graphics();
    bbg.fillStyle(0x3e1d08, 1);
    bbg.fillRoundedRect(-160, -22, 320, 44, 14);
    bbg.lineStyle(3, 0xffd54f, 1);
    bbg.strokeRoundedRect(-160, -22, 320, 44, 14);
    const btxt = this.add.text(0, 0, 'BIRD SETUP', {
      fontFamily: FONT,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#ffea75',
      stroke: '#1a0d05',
      strokeThickness: 5,
    }).setOrigin(0.5);
    banner.add([bbg, btxt]);
    this.modalItems.push(banner);

    // Filter pet birds (non-feeder, non-dead, non-mama farm spawn)
    const petBirds = this.birds.filter((b) => !b.isFeeder && !b.dead && !b.isMamaSpawn);
    let selectedIndex = 0;
    if (initialBird) {
      const idx = petBirds.indexOf(initialBird);
      if (idx !== -1) selectedIndex = idx;
    }

    // Top Right: HIDE ALL / SHOW ALL button
    const hideAllBtn = this.add.container(W / 2 + pw / 2 - 100, H / 2 - ph / 2 + 38).setDepth(82);
    const habg = this.add.graphics();
    const hatxt = this.add.text(0, 0, '', {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffea75',
      stroke: '#240733',
      strokeThickness: 3,
    }).setOrigin(0.5);
    hideAllBtn.add([habg, hatxt]);
    hideAllBtn.setSize(140, 36).setInteractive({ useHandCursor: true });
    this.modalItems.push(hideAllBtn);

    const updateHideAllBtn = () => {
      const allHidden = petBirds.length > 0 && petBirds.every((b) => b.hidden);
      habg.clear();
      habg.fillStyle(0x6a1b9a, 1);
      habg.fillRoundedRect(-68, -18, 136, 36, 18);
      habg.lineStyle(2.5, 0xffd54f, 1);
      habg.strokeRoundedRect(-68, -18, 136, 36, 18);
      hatxt.setText(allHidden ? 'SHOW ALL' : 'HIDE ALL');
    };
    updateHideAllBtn();

    hideAllBtn.on('pointerdown', () => {
      const allHidden = petBirds.length > 0 && petBirds.every((b) => b.hidden);
      petBirds.forEach((b) => {
        b.hidden = !allHidden;
        b.spr.setVisible(allHidden);
      });
      this.saveSandbox();
      updateHideAllBtn();
      renderSlots();
      renderShowcase();
    });

    // 20 Porthole slots containers
    const slotContainers: Phaser.GameObjects.Container[] = [];
    const slotPositions = [
      // Left side: 2 columns of 5 (Col 0 and Col 1)
      ...[0, 1, 2, 3, 4].flatMap((row) => [
        { x: W / 2 - 470, y: H / 2 - 180 + row * 92 },
        { x: W / 2 - 365, y: H / 2 - 180 + row * 92 },
      ]),
      // Right side: 2 columns of 5 (Col 2 and Col 3)
      ...[0, 1, 2, 3, 4].flatMap((row) => [
        { x: W / 2 + 365, y: H / 2 - 180 + row * 92 },
        { x: W / 2 + 470, y: H / 2 - 180 + row * 92 },
      ]),
    ];

    const renderSlots = () => {
      slotContainers.forEach((c) => c.destroy());
      slotContainers.length = 0;

      slotPositions.forEach((pos, i) => {
        const slotC = this.add.container(pos.x, pos.y).setDepth(82);
        const sbg = this.add.graphics();
        const isSelected = i === selectedIndex;
        const b = petBirds[i];

        // Outer brass oval bezel
        sbg.fillStyle(0x000000, 0.45);
        sbg.fillEllipse(0, 3, 92, 74);
        sbg.fillStyle(0x784f18, 1);
        sbg.fillEllipse(0, 0, 92, 74);
        sbg.fillStyle(isSelected ? 0xffea75 : 0xc28f2c, 1);
        sbg.fillEllipse(0, 0, 88, 70);
        sbg.lineStyle(isSelected ? 3.5 : 2, isSelected ? 0xffd700 : 0x5a340e, 1);
        sbg.strokeEllipse(0, 0, 88, 70);

        // Inner aquatic bubble backdrop
        sbg.fillStyle(b ? (b.hidden ? 0x1f1418 : 0x0e2e4a) : 0x081523, 1);
        sbg.fillEllipse(0, 0, 80, 62);
        sbg.fillStyle(0xffffff, 0.08);
        sbg.fillEllipse(-12, -14, 35, 16);

        slotC.add(sbg);

        if (b) {
          // Miniature 3D-baked creature portrait (already includes wings/limbs)
          const miniBody = this.add.image(0, 0, b.mama ? 'bird_mama' : 'bird_' + b.species.key).setScale(0.62);
          if (b.colorVariant && b.colorVariant !== 'normal') {
            if (b.colorVariant === 'translucent') {
              miniBody.setAlpha(0.55);
              miniBody.setTint(0x93c5fd);
            } else if (b.colorVariant === 'rainbow') {
              miniBody.setTint(0xf43f5e);
            } else if (b.colorVariant === 'golden') {
              miniBody.setTint(0xffd700);
            } else if (b.colorVariant === 'sapphire') {
              miniBody.setTint(0x38bdf8);
            } else if (b.colorVariant === 'emerald') {
              miniBody.setTint(0x4ade80);
            } else if (b.colorVariant === 'ruby') {
              miniBody.setTint(0xf43f5e);
            } else if (b.colorVariant === 'amethyst') {
              miniBody.setTint(0xc084fc);
            } else if (b.colorVariant === 'inverted') {
              miniBody.setTint(0x06b6d4);
            }
          } else {
            if (b.body.isTinted) miniBody.setTint(b.body.tintTopLeft);
          }
          slotC.add(miniBody);

          if (b.colorVariant && b.colorVariant !== 'normal') {
            const vIcon = b.colorVariant === 'rainbow' ? '🌈' : b.colorVariant === 'translucent' ? '✨' : b.colorVariant === 'golden' ? '👑' : '💎';
            slotC.add(this.add.text(-24, -24, vIcon, { fontSize: '13px' }));
          }

          if (b.stage === 3 && !b.mama) {
            slotC.add(this.add.image(8, -20, 'crown').setScale(0.6).setRotation(0.2));
          }
          if (b.rare) {
            slotC.add(this.add.image(-8, -20, 'spark').setScale(0.55).setTint(0xffd23f));
          }

          if (b.hidden) {
            const hBadge = this.add.graphics();
            hBadge.fillStyle(0xd32f2f, 0.88);
            hBadge.fillRoundedRect(-28, 12, 56, 16, 8);
            const hTxt = this.add.text(0, 20, 'HIDDEN', {
              fontFamily: FONT,
              fontSize: '9px',
              fontStyle: 'bold',
              color: '#ffffff',
            }).setOrigin(0.5);
            slotC.add([hBadge, hTxt]);
          }

          slotC.setSize(92, 74).setInteractive({ useHandCursor: true });
          slotC.on('pointerdown', () => {
            selectedIndex = i;
            renderSlots();
            renderShowcase();
          });
        }

        this.modalItems.push(slotC);
        slotContainers.push(slotC);
      });
    };

    // Center showcase container
    let showcaseItems: Phaser.GameObjects.GameObject[] = [];

    const renderShowcase = () => {
      showcaseItems.forEach((item) => item.destroy());
      showcaseItems = [];

      const currentBird = petBirds[selectedIndex];
      const cx = W / 2;

      if (!currentBird) {
        const noBirdTxt = this.add.text(cx, H / 2, 'NO BIRDS IN AVIARY\nVisit the Bird Emporium (STORE) to adopt birds!', {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffd54f',
          align: 'center',
        }).setOrigin(0.5).setDepth(82);
        showcaseItems.push(noBirdTxt);
        this.modalItems.push(noBirdTxt);
        return;
      }

      // 1. Bird Name at top of showcase
      const birdDisplayName = currentBird.name ? `"${currentBird.name.toUpperCase()}"` : currentBird.species.name.toUpperCase();
      const nameTxt = this.add.text(cx, H / 2 - 215, birdDisplayName, {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffe57f',
        stroke: '#1a0d05',
        strokeThickness: 5,
      }).setOrigin(0.5).setDepth(82);
      showcaseItems.push(nameTxt);

      // 2. Large Oval Showcase Window
      const ow = 260;
      const oh = 160;
      const oy = H / 2 - 110;

      const showFrame = this.add.graphics().setDepth(82);
      showFrame.fillStyle(0x000000, 0.45);
      showFrame.fillEllipse(cx, oy + 4, ow + 6, oh + 6);
      showFrame.fillStyle(0x784f18, 1);
      showFrame.fillEllipse(cx, oy, ow + 4, oh + 4);
      showFrame.fillStyle(0xd4a034, 1);
      showFrame.fillEllipse(cx, oy, ow, oh);
      showFrame.lineStyle(3, 0xffe57f, 1);
      showFrame.strokeEllipse(cx, oy, ow, oh);
      // Inner glowing water/sky
      showFrame.fillStyle(0x0a2d4d, 1);
      showFrame.fillEllipse(cx, oy, ow - 16, oh - 16);
      showFrame.fillStyle(0x0284c7, 0.28);
      showFrame.fillEllipse(cx, oy - 15, ow - 35, oh - 40);
      showFrame.fillStyle(0xffffff, 0.12);
      showFrame.fillEllipse(cx - 35, oy - 35, 70, 32);
      showcaseItems.push(showFrame);

      // Floating animated bubbles in showcase
      for (let bi = 0; bi < 5; bi++) {
        const bx = cx - 60 + bi * 30 + (bi % 2 ? 10 : -10);
        const by = oy + 35 - bi * 12;
        const bCircle = this.add.circle(bx, by, 3 + (bi % 3) * 1.5, 0xffffff, 0.35).setDepth(83);
        this.tweens.add({
          targets: bCircle,
          y: by - 40,
          alpha: 0,
          duration: 1800 + bi * 300,
          repeat: -1,
        });
        showcaseItems.push(bCircle);
      }

      // Animated 3D-baked creature preview in center
      const birdPreviewC = this.add.container(cx, oy).setDepth(84);
      const prevBody = this.add.image(0, 0, currentBird.mama ? 'bird_mama' : 'bird_' + currentBird.species.key).setScale(1.4);
      if (currentBird.colorVariant && currentBird.colorVariant !== 'normal') {
        if (currentBird.colorVariant === 'translucent') {
          const ghostGlow = this.add.image(0, 0, currentBird.mama ? 'bird_mama' : 'bird_' + currentBird.species.key)
            .setScale(1.48)
            .setAlpha(0.28)
            .setTint(0x38bdf8);
          birdPreviewC.add(ghostGlow);
          prevBody.setAlpha(0.55);
          prevBody.setTint(0x93c5fd);
        } else if (currentBird.colorVariant === 'rainbow') {
          prevBody.setTint(0xf43f5e);
        } else if (currentBird.colorVariant === 'golden') {
          prevBody.setTint(0xffd700);
        } else if (currentBird.colorVariant === 'sapphire') {
          prevBody.setTint(0x38bdf8);
        } else if (currentBird.colorVariant === 'emerald') {
          prevBody.setTint(0x4ade80);
        } else if (currentBird.colorVariant === 'ruby') {
          prevBody.setTint(0xf43f5e);
        } else if (currentBird.colorVariant === 'amethyst') {
          prevBody.setTint(0xc084fc);
        } else if (currentBird.colorVariant === 'inverted') {
          prevBody.setTint(0x06b6d4);
        }
      } else {
        if (currentBird.body.isTinted) prevBody.setTint(currentBird.body.tintTopLeft);
      }
      birdPreviewC.add(prevBody);

      // Subtle breathing & hover tween
      this.tweens.add({
        targets: prevBody,
        scaleX: 1.44,
        scaleY: 1.36,
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: birdPreviewC,
        y: oy - 6,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      if (currentBird.stage === 3 && !currentBird.mama) {
        birdPreviewC.add(this.add.image(18, -48, 'crown').setScale(1.2).setRotation(0.25));
      }
      if (currentBird.glasses) {
        birdPreviewC.add(this.add.image(16, -2, 'glasses_archimedes').setScale(1.1));
      }
      if (currentBird.accessory) {
        const tex = currentBird.accessory.texture.key;
        birdPreviewC.add(this.add.image(14, -44, tex).setScale(1.1));
      }
      if (currentBird.eyepatch) {
        birdPreviewC.add(this.add.image(20, -4, 'eyepatch').setScale(0.95));
      }
      if (currentBird.rare) {
        birdPreviewC.add(this.add.image(-12, -46, 'spark').setScale(1.1).setTint(0xffd23f));
      }
      showcaseItems.push(birdPreviewC);

      // 3. Dossier Plaque
      const topY = H / 2 - 14;
      const plaqueH = 154;
      const dossier = this.add.graphics().setDepth(82);
      dossier.fillStyle(0x1a1007, 1);
      dossier.fillRoundedRect(cx - 225, topY, 450, plaqueH, 12);
      dossier.lineStyle(2.5, 0x8a5b23, 1);
      dossier.strokeRoundedRect(cx - 225, topY, 450, plaqueH, 12);
      dossier.lineStyle(1, 0xd4a034, 0.7);
      dossier.strokeRoundedRect(cx - 221, topY + 4, 442, plaqueH - 8, 10);
      // Highlighted diet banner strip inside dossier
      dossier.fillStyle(0x0c4a6e, 0.45);
      dossier.fillRoundedRect(cx - 211, topY + 55, 422, 23, 6);
      dossier.lineStyle(1, 0x38bdf8, 0.45);
      dossier.strokeRoundedRect(cx - 211, topY + 55, 422, 23, 6);
      showcaseItems.push(dossier);

      const labelStyle = { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffd54f' };
      const valStyle = { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffffff' };

      const isNonBird = ['horned_frog', 'mantis', 'chameleon', 'tree_monitor'].includes(currentBird.species.key);
      const variantLabels: Record<string, string> = {
        normal: isNonBird ? 'STANDARD MORPH' : 'STANDARD PLUMAGE',
        rainbow: '🌈 RAINBOW CHROMA',
        translucent: '✨ TRANSLUCENT GHOST',
        golden: '👑 RADIANT GOLD',
        sapphire: '💎 ELECTRIC SAPPHIRE',
        emerald: '🌿 RADIANT EMERALD',
        ruby: '🌹 CRIMSON RUBY',
        amethyst: '🔮 MYSTIC AMETHYST',
        inverted: '⚡ INVERTED NEON',
      };
      const vLabel = variantLabels[currentBird.colorVariant || 'normal'] || variantLabels.normal;

      const l1 = this.add.text(cx - 205, topY + 12, 'PURCHASED:', labelStyle).setDepth(83);
      const v1 = this.add.text(cx - 125, topY + 12, currentBird.purchaseDate || 'OCT 25, 2026', valStyle).setDepth(83);

      const lVar = this.add.text(cx - 8, topY + 12, isNonBird ? 'MORPH:' : 'FEATHERS:', labelStyle).setDepth(83);
      const vVar = this.add.text(cx + 60, topY + 12, vLabel, { ...valStyle, color: '#fef08a' }).setDepth(83);

      const l2 = this.add.text(cx - 205, topY + 34, 'HOMETOWN:', labelStyle).setDepth(83);
      const v2 = this.add.text(cx - 125, topY + 34, (currentBird.hometown || 'Canopy Aviary').toUpperCase(), valStyle).setDepth(83);

      const l3 = this.add.text(cx - 8, topY + 34, 'MENTAL:', labelStyle).setDepth(83);
      const v3 = this.add.text(cx + 60, topY + 34, (currentBird.mentalState || 'TOTALLY STOKED').toUpperCase(), { ...valStyle, color: '#86efac' }).setDepth(83);

      const dietStr = (currentBird.species.foodDiet || 'Seeds & Grains').toUpperCase();
      const lDiet = this.add.text(cx - 205, topY + 60, 'FEEDS ON:', { ...labelStyle, color: '#fde047' }).setDepth(83);
      const vDiet = this.add.text(cx - 125, topY + 59, dietStr, { ...valStyle, color: '#7dd3fc' }).setDepth(83);

      const l4 = this.add.text(cx - 205, topY + 86, 'ADDITIONAL NOTES:', labelStyle).setDepth(83);
      const v4 = this.add.text(cx - 205, topY + 102, (currentBird.additionalNotes || currentBird.species.desc).toUpperCase(), {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#e2e8f0',
        wordWrap: { width: 410 },
      }).setDepth(83);

      showcaseItems.push(l1, v1, lVar, vVar, l2, v2, l3, v3, lDiet, vDiet, l4, v4);

      // 4. Action Buttons: [ HIDE / SHOW ], [ RENAME ], [ COLOR SHIFT (10💎) ], [ RELEASE ]
      const ay = H / 2 + 175;

      // Button 1: HIDE / SHOW
      const hideBtn = this.add.container(cx - 172, ay).setDepth(83);
      const hbg = this.add.graphics();
      hbg.fillStyle(0x6a1b9a, 1);
      hbg.fillRoundedRect(-52, -19, 104, 38, 19);
      hbg.lineStyle(2.5, 0xffd54f, 1);
      hbg.strokeRoundedRect(-52, -19, 104, 38, 19);
      const htxt = this.add.text(0, 0, currentBird.hidden ? 'SHOW' : 'HIDE', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffea75',
        stroke: '#240733',
        strokeThickness: 3,
      }).setOrigin(0.5);
      hideBtn.add([hbg, htxt]);
      hideBtn.setSize(104, 38).setInteractive({ useHandCursor: true });
      hideBtn.on('pointerdown', () => {
        currentBird.hidden = !currentBird.hidden;
        currentBird.spr.setVisible(!currentBird.hidden);
        currentBird.shadow?.setVisible(!currentBird.hidden);
        this.saveSandbox();
        this.refreshUi();
        renderSlots();
        renderShowcase();
        updateHideAllBtn();
      });
      showcaseItems.push(hideBtn);

      // Button 2: RENAME
      const renameBtn = this.add.container(cx - 58, ay).setDepth(83);
      const rbg = this.add.graphics();
      rbg.fillStyle(0x6a1b9a, 1);
      rbg.fillRoundedRect(-52, -19, 104, 38, 19);
      rbg.lineStyle(2.5, 0xffd54f, 1);
      rbg.strokeRoundedRect(-52, -19, 104, 38, 19);
      const rtxt = this.add.text(0, 0, 'RENAME', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffea75',
        stroke: '#240733',
        strokeThickness: 3,
      }).setOrigin(0.5);
      renameBtn.add([rbg, rtxt]);
      renameBtn.setSize(104, 38).setInteractive({ useHandCursor: true });
      renameBtn.on('pointerdown', () => {
        const typed = window.prompt('Enter a new name for this bird:', currentBird.name);
        if (typed !== null) {
          currentBird.applyName(typed);
          this.saveSandbox();
          renderSlots();
          renderShowcase();
        }
      });
      showcaseItems.push(renameBtn);

      // Button 3: COLOR SHIFT (10💎)
      const colorBtn = this.add.container(cx + 58, ay).setDepth(83);
      const cbg = this.add.graphics();
      cbg.fillStyle(0x0284c7, 1);
      cbg.fillRoundedRect(-54, -19, 108, 38, 19);
      cbg.lineStyle(2.5, 0x7dd3fc, 1);
      cbg.strokeRoundedRect(-54, -19, 108, 38, 19);
      const ctxt = this.add.text(0, 0, 'COLOR (10💎)', {
        fontFamily: FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#082f49',
        strokeThickness: 3,
      }).setOrigin(0.5);
      colorBtn.add([cbg, ctxt]);
      colorBtn.setSize(108, 38).setInteractive({ useHandCursor: true });
      colorBtn.on('pointerdown', () => {
        if (this.gems < 10) {
          return this.toast('Need 10 Gems to shift feather plumage!');
        }
        this.gems -= 10;
        const VARIANTS: BirdColorVariant[] = ['normal', 'rainbow', 'translucent', 'golden', 'sapphire', 'emerald', 'ruby', 'amethyst', 'inverted'];
        const currentIdx = VARIANTS.indexOf(currentBird.colorVariant || 'normal');
        const nextVar = VARIANTS[(currentIdx + 1) % VARIANTS.length];
        currentBird.applyColorVariant(nextVar);
        this.saveSandbox();
        this.refreshUi();
        this.burst(cx, oy, 0xffd54f, 16);
        renderSlots();
        renderShowcase();
        this.toast(`Shifted plumage to ${variantLabels[nextVar]}! (-10 Gems)`);
      });
      showcaseItems.push(colorBtn);

      // Button 4: RELEASE / SELL
      const sellPrice = Math.max(10, Math.round(currentBird.species.gemCost * 0.5));
      const sellBtn = this.add.container(cx + 172, ay).setDepth(83);
      const sbg = this.add.graphics();
      sbg.fillStyle(0x6a1b9a, 1);
      sbg.fillRoundedRect(-52, -19, 104, 38, 19);
      sbg.lineStyle(2.5, 0xffd54f, 1);
      sbg.strokeRoundedRect(-52, -19, 104, 38, 19);
      const stxt = this.add.text(0, 0, `SELL (${sellPrice}💎)`, {
        fontFamily: FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7df9ff',
        stroke: '#240733',
        strokeThickness: 3,
      }).setOrigin(0.5);
      sellBtn.add([sbg, stxt]);
      sellBtn.setSize(104, 38).setInteractive({ useHandCursor: true });
      sellBtn.on('pointerdown', () => {
        const confirmName = currentBird.name ? `"${currentBird.name}"` : currentBird.species.name;
        if (window.confirm(`Release ${confirmName} for ${sellPrice} Gems?`)) {
          currentBird.dead = true;
          currentBird.shadow?.destroy();
          currentBird.spr.destroy();
          this.birds = this.birds.filter((b) => b !== currentBird);
          this.gems += sellPrice;
          this.saveSandbox();
          this.refreshUi();
          const remaining = this.birds.filter((b) => !b.isFeeder && !b.dead && !b.isMamaSpawn);
          selectedIndex = Math.min(selectedIndex, Math.max(0, remaining.length - 1));
          renderSlots();
          renderShowcase();
          updateHideAllBtn();
        }
      });
      showcaseItems.push(sellBtn);

      showcaseItems.forEach((item) => this.modalItems.push(item));
    };

    // 5. Bottom Purple Button: RETURN TO AVIARY
    const returnBtn = this.add.container(W / 2, H / 2 + ph / 2 - 40).setDepth(83);
    const retBg = this.add.graphics();
    retBg.fillStyle(0x6a1b9a, 1);
    retBg.fillRoundedRect(-130, -22, 260, 44, 22);
    retBg.lineStyle(3.5, 0xffd54f, 1);
    retBg.strokeRoundedRect(-130, -22, 260, 44, 22);
    const retTxt = this.add.text(0, 0, 'RETURN TO AVIARY', {
      fontFamily: FONT,
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffea75',
      stroke: '#240733',
      strokeThickness: 4,
    }).setOrigin(0.5);
    returnBtn.add([retBg, retTxt]);
    returnBtn.setSize(260, 44).setInteractive({ useHandCursor: true });
    returnBtn.on('pointerdown', () => this.closeModal());
    this.modalItems.push(returnBtn);

    renderSlots();
    renderShowcase();
  }

  pollyChat(polly: Bird) {
    const quotes = ['"Pieces of eight!"', '"Crackers!"', '"Shiver me timbers!"', '"Squawk! Gold!"'];
    const q = Phaser.Utils.Array.GetRandom(quotes);
    this.floatText(polly.spr.x, polly.spr.y - 45, q, '#ffd700', '#000000');
    this.burst(polly.spr.x, polly.spr.y - 30, 0xffd700, 4);
  }

  startRainDance() {
    if (this.rainDanceT > 0) return;
    this.rainDanceT = 10;
    unlockAchievement('rainmaker', this);

    // Rainbow in sky
    if (!this.rainbow) {
      const rb = this.add.graphics().setDepth(2);
      const colors = [0xff0000, 0xff7f00, 0xffff00, 0x00ff00, 0x0000ff, 0x4b0082, 0x9400d3];
      for (let i = 0; i < colors.length; i++) {
        rb.lineStyle(5, colors[i], 0.35);
        rb.beginPath();
        rb.arc(W / 2, 580, 420 - i * 5, Math.PI, 0, false);
        rb.strokePath();
      }
      this.rainbow = rb;
    }
    this.rainbow.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.rainbow, alpha: 1, duration: 800 });

    // Rain streaks
    for (let i = 0; i < 35; i++) {
      const rx = Phaser.Math.Between(20, W - 20);
      const ry = Phaser.Math.Between(20, 560);
      const line = this.add.line(rx, ry, 0, 0, -3, 14, 0xffffff, 0.45).setDepth(15);
      this.rainStreaks.push(line);
    }

    // Birds open umbrellas
    this.birds.forEach((b) => b.setUmbrella(true));
  }

  triggerBreadCheat() {
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 180, () => {
        const bx = Phaser.Math.Between(100, W - 100);
        const img = this.add.image(bx, 20, 'drop_baguette').setDepth(8);
        this.foods.push({
          img,
          fill: 100,
          units: 3,
          landed: false,
          life: 14,
          groundY: 592 + Math.random() * 22,
          eaten: false,
        });
        this.burst(bx, 30, 0xf5d6a7, 6);
      });
    }
  }

  triggerMurderCheat() {
    const startX = -120;
    const startY = 160;
    for (let i = 0; i < 7; i++) {
      const offsetX = -Math.abs(i - 3) * 55;
      const offsetY = (i - 3) * 35;
      const f = makeFlyer(this, 'crow', startX + offsetX, startY + offsetY, 18);
      f.spr.setScale(0.95);
      f.body.setTint(0x1a1a24);
      f.wing.setTint(0x0a0a14);

      this.tweens.add({
        targets: f.spr,
        x: W + 150 + offsetX,
        duration: 3200 + Math.random() * 300,
        ease: 'Linear',
        onComplete: () => f.spr.destroy(),
      });

      this.time.delayedCall(1200 + i * 220, () => {
        const dropX = f.spr.x;
        const dropY = Math.min(f.spr.y, 450);
        const isKey = i % 2 === 0;
        const tex = isKey ? 'drop_trinket_key' : 'drop_trinket_ring';
        if (this.sandbox) {
          this.dropGem(dropX, dropY, isKey ? 3 : 5, tex);
        } else {
          this.dropCoin(dropX, dropY, isKey ? 150 : 250);
        }
        this.burst(dropX, dropY, 0xffd700, 5);
      });
    }
  }

  triggerDiscoCheat() {
    this.discoMode = !this.discoMode;
    if (this.discoMode) {
      unlockAchievement('disco_frenzy', this);
      if (!this.discoOverlay) {
        this.discoOverlay = this.add.rectangle(W / 2, H / 2, W, H, 0x3d1052, 0.42).setDepth(20);
      }
      this.discoOverlay.setVisible(true);

      if (!this.discoBall) {
        this.discoBall = this.add.image(W / 2, 40, 'discoball').setDepth(21).setScale(1.4);
      }
      this.discoBall.setVisible(true);

      if (this.discoLights.length === 0) {
        const cols = [0xff007f, 0x00f0ff, 0xffd700, 0x76ff03];
        for (let i = 0; i < 4; i++) {
          const arc = this.add.circle(W / 2, 350, 110, cols[i], 0.28).setDepth(20);
          this.discoLights.push(arc);
        }
      }
      this.discoLights.forEach((l) => l.setVisible(true));
      this.burst(W / 2, 80, 0xffffff, 14);
    } else {
      this.discoOverlay?.setVisible(false);
      this.discoBall?.setVisible(false);
      this.discoLights.forEach((l) => l.setVisible(false));
    }
  }

  triggerDerpCheat() {
    this.derpMode = !this.derpMode;
    this.birds.forEach((b) => b.setGooglyEyes(this.derpMode));
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.pauseModalContainer) {
        this.closePauseModal();
        return;
      }
      if (!this.modal && !this.ended) {
        this.openPauseModal();
        return;
      }
    }
    if (this.modal || this.gamePaused) return;
    this.cheatBuffer = (this.cheatBuffer + e.key.toUpperCase()).slice(-10);
    if (this.cheatBuffer.endsWith('BREAD')) {
      this.triggerBreadCheat();
    } else if (this.cheatBuffer.endsWith('MURDER')) {
      this.triggerMurderCheat();
    } else if (this.cheatBuffer.endsWith('DISCO')) {
      this.triggerDiscoCheat();
    } else if (this.cheatBuffer.endsWith('DERP')) {
      this.triggerDerpCheat();
    }
  };

  private buildHud() {
    const ws = getWorldAndStage(this.level);
    const pill = this.add.graphics().setDepth(40);
    pill.fillStyle(0x000000, 0.28);
    pill.fillRoundedRect(W - 195, 14, 180, 44, 22);

    // Left container: Menu button
    const menuBtn = this.add.container(58, 36).setDepth(42);
    const mbg = this.add.graphics();
    mbg.fillStyle(0x27170c, 0.92);
    mbg.fillRoundedRect(-38, -18, 76, 36, 12);
    mbg.lineStyle(2, 0xffa726, 0.9);
    mbg.strokeRoundedRect(-38, -18, 76, 36, 12);
    menuBtn.add([
      mbg,
      this.add
        .text(0, 0, 'MENU', {
          fontFamily: FONT,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5),
    ]);
    menuBtn.setSize(76, 36).setInteractive({ useHandCursor: true });
    menuBtn.on('pointerdown', () => {
      if (this.pauseModalContainer) {
        this.closePauseModal();
      } else {
        this.openPauseModal();
      }
    });

    const modePillW = 230;
    pill.fillRoundedRect(106, 14, modePillW, 44, 22);
    const modeLabel = this.sandbox
      ? 'My Aviary'
      : this.challengeId === 'night_bats'
      ? '🦇 Night of Bats'
      : this.challengeId === 'predator_onslaught'
      ? '⚡ Predator Onslaught'
      : this.challengeId === 'royal_hatchling'
      ? '👑 Royal Hatchling'
      : this.challengeId === 'apex_havoc'
      ? '🦅 Apex Havoc'
      : this.challengeId === 'boss_rush'
      ? '⚔️ Predator Gauntlet'
      : this.timeTrial
      ? `${ws.label} Timed ⏱️`
      : `${ws.label}`;
    const modeTxt = this.add
      .text(106 + modePillW / 2, 36, modeLabel, {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(41);
    if (modeTxt.width > modePillW - 24) {
      modeTxt.setScale((modePillW - 24) / modeTxt.width);
    }

    if (this.sandbox) {
      pill.fillRoundedRect(346, 14, 140, 44, 22);
      this.add.image(370, 36, 'gem').setDepth(41);
      this.topGemText = this.add.text(394, 36, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(41);
    } else if (this.timeTrial) {
      pill.fillRoundedRect(346, 14, 140, 44, 22);
      this.timerText = this.add
        .text(416, 36, '⏱️ 5:00', {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffd54f',
        })
        .setOrigin(0.5)
        .setDepth(41);
    } else if (this.challengeId) {
      const chalW = 260;
      pill.fillRoundedRect(346, 14, chalW, 44, 22);
      const initGoal =
        this.challengeId === 'night_bats'
          ? '🦇 Wave 1/4 (Slay Bats!)'
          : this.challengeId === 'predator_onslaught'
          ? '⚡ Wave 1/5 (Survive!)'
          : this.challengeId === 'royal_hatchling'
          ? '👑 Protect Royal Heir!'
          : this.challengeId === 'apex_havoc'
          ? '🦅 Sustain Carnivores (3500c Egg)'
          : '⚔️ Boss 1/4 (Alpha Weasels)';
      this.challengeGoalText = this.add
        .text(346 + chalW / 2, 36, initGoal, {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0.5)
        .setDepth(41);
    } else if (this.roguelike && this.roguelikeState) {
      const rlW = 300;
      pill.fillRoundedRect(346, 14, rlW, 44, 22);
      this.roguelikeHudText = this.add
        .text(346 + rlW / 2, 36, `⚔️ FLOOR 1 • 0:40 • 0 Relics`, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fb7185',
        })
        .setOrigin(0.5)
        .setDepth(41);
    }

    this.birdText = this.add.text(W - 105, 36, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(41);

    let initialHint = 'Click the sky to drop food. Hover over feathers to collect them!';
    if (this.challengeId === 'night_bats') {
      initialHint = 'Challenge: Vanquish all nocturnal bat waves and defeat the Vampire Bat King!';
    } else if (this.challengeId === 'predator_onslaught') {
      initialHint = 'Challenge: Repel 5 rapid onslaught waves of fierce predators with your slingshot!';
    } else if (this.challengeId === 'royal_hatchling') {
      initialHint = 'VIP Trial: Guard & feed the crowned Royal Heir! If the heir dies, you lose!';
    } else if (this.challengeId === 'apex_havoc') {
      initialHint = 'Apex Sanctuary: Sparrows are banned! Use Mama Birds to hatch chicks for your Falcons & Geckos!';
    } else if (this.challengeId === 'boss_rush') {
      initialHint = 'Boss Gauntlet: Face all 4 apex boss encounters back-to-back in the Colosseum!';
    } else if (!this.sandbox) {
      if (ws.worldId === 1 && ws.stageNum === 1) {
        initialHint = 'Tutorial: Click sky to drop seeds for your hungry chick!';
      } else if (ws.worldId === 2) {
        initialHint = 'Tip: Buy baby Sparrows to feed your hungry Peregrine Falcons!';
      } else if (ws.worldId === 3) {
        initialHint = 'Tip: Mama Songbird lays eggs that hatch into free baby birds!';
      } else if (ws.worldId === 4) {
        initialHint = 'Tip: Rebirth mature King Sparrows into Phoenixes via the Pyre!';
      } else if (ws.worldId === 5) {
        initialHint = 'Click to fire at Titanoraptor! Your companions will rally automatically!';
      }
    }

    const hintY = ws.worldId === 5 ? 148 : 102;
    const hintContainer = this.add.container(W / 2, hintY).setDepth(43);
    const hintTxt = this.add.text(0, 0, `💡 ${initialHint}`, {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#f8fafc',
    }).setOrigin(0.5);
    const hw = Math.min(W - 200, hintTxt.width + 36);
    const hbg = this.add.graphics();
    hbg.fillStyle(0x0f172a, 0.84);
    hbg.fillRoundedRect(-hw / 2, -16, hw, 32, 16);
    hbg.lineStyle(1.5, 0x38bdf8, 0.7);
    hbg.strokeRoundedRect(-hw / 2, -16, hw, 32, 16);
    hintContainer.add([hbg, hintTxt]);
    this.hint = hintContainer;
    this.tweens.add({
      targets: hintContainer,
      alpha: 0,
      delay: 5500,
      duration: 1000,
      onComplete: () => {
        try { hintContainer.destroy(); } catch {}
      },
    });
  }

  refreshUi() {
    if (this.coinText && this.coinText.scene && this.coinText.active) {
      try {
        this.coinText.setText(this.coins.toLocaleString());
        this.coinText.setScale(Math.min(1, 88 / Math.max(1, this.coinText.width)));
      } catch (e) {
        console.warn('refreshUi coinText error:', e);
      }
    }
    if (this.gemText && this.gemText.scene && this.gemText.active) {
      try {
        this.gemText.setText(this.gems.toLocaleString());
        this.gemText.setScale(Math.min(1, 88 / Math.max(1, this.gemText.width)));
      } catch (e) {
        console.warn('refreshUi gemText error:', e);
      }
    }
    if (this.topGemText && this.topGemText.scene && this.topGemText.active) {
      try {
        this.topGemText.setText(this.gems.toLocaleString());
        this.topGemText.setScale(Math.min(1, 80 / Math.max(1, this.topGemText.width)));
      } catch (e) {
        console.warn('refreshUi topGemText error:', e);
      }
    }
    if (this.birdText && this.birdText.scene && this.birdText.active) {
      try {
        const ws = getWorldAndStage(this.level);
        if (ws.worldId === 5) {
          const activePets = this.pets.filter((p) => !p.fainted && p.stunTimer <= 0).length;
          this.birdText.setText(`🐾 ${activePets}/16 Pets`);
          this.birdText.setColor(activePets <= 4 ? '#ef4444' : activePets <= 8 ? '#f59e0b' : '#4ade80');
        } else if (this.sandbox) {
          const petCount = this.birds.filter((b) => !b.isFeeder).length;
          const feederCount = this.birds.filter((b) => b.isFeeder).length;
          this.birdText.setText(feederCount > 0 ? `Flock ${petCount} (+${feederCount})` : `Flock ${petCount}`);
        } else {
          this.birdText.setText(`Flock ${this.birds.length}`);
        }
      } catch (e) {
        console.warn('refreshUi birdText error:', e);
      }
    }
    for (const s of this.shops) {
      const t = s.texts();
      try {
        const cardW = s.btn.c.width || 110;
        if (s.sub && s.sub.scene && s.sub.active) {
          s.sub.setText(t.sub);
          s.sub.setScale(1);
          const maxSubW = cardW - 42;
          if (s.sub.width > maxSubW) s.sub.setScale(maxSubW / s.sub.width);
        }
        if (s.tiny && s.tiny.scene && s.tiny.active) {
          s.tiny.setText(t.tiny);
          s.tiny.setScale(1);
          const maxTinyW = cardW - 10;
          if (s.tiny.width > maxTinyW) s.tiny.setScale(maxTinyW / s.tiny.width);
        }
        if (t.icon && s.icon && s.icon.scene && s.icon.active) s.icon.setTexture(t.icon);
        if (t.title && s.title && s.title.scene && s.title.active) {
          s.title.setText(t.title);
          s.title.setScale(1);
          const maxTitleW = cardW - 10;
          if (s.title.width > maxTitleW) s.title.setScale(maxTitleW / s.title.width);
        }
      } catch (e) {
        console.warn('refreshUi shop error:', e);
      }
    }
  }

  private setBtn(b: Btn, s: ButtonState) {
    if (b.state !== s) {
      b.state = s;
      b.draw(s);
    }
  }

  toast(_msg: string) {
    // Text indicators removed: feedback is conveyed via visual effects and audio.
  }

  floatText(_x: number, _y: number, _s: string, _color: string, _stroke: string) {
    // Text indicators removed: feedback is conveyed via visual effects and audio.
  }

  // ---------- game actions ----------
  dropFood(x: number, y: number, free = false, forcedQuality?: number) {
    const playerFoodCount = this.foods.filter((f) => !f.eaten && !f.isPetFood).length;
    if (playerFoodCount >= this.maxFood && !free) {
      if (this.time.now - this.lastFoodWarn > 2500) {
        this.lastFoodWarn = this.time.now;
        this.toast(this.maxFood < 5 ? 'Wait for the food to be eaten, or buy More Food!' : 'Wait for the food to be eaten!');
      }
      return;
    }
    if (!this.sandbox && !free && !this.roguelikeState?.freeFood) {
      if (this.coins < FOOD_COST) return this.toast('Not enough coins!');
      this.coins -= FOOD_COST;
      const costTag = this.add
        .text(x, y - 14, `-${FOOD_COST} 🪶`, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fde047',
          stroke: '#422006',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(24);
      this.tweens.add({
        targets: costTag,
        y: y - 38,
        alpha: 0,
        duration: 550,
        ease: 'Quad.easeOut',
        onComplete: () => costTag.destroy(),
      });
    }
    const qLevel = forcedQuality ?? this.quality;
    const q = Math.max(0, Math.min(2, qLevel - 1));
    playFoodDropSound(q);
    // Tier 1 chooses from 6 radically diverse artisan bread crumb shapes!
    let tex = FOOD_TEX[q];
    if (q === 0) {
      tex = `crumb_${Phaser.Math.Between(0, 5)}`;
    } else if (q === 2) {
      // Tier 3 Superfood: Both 50% Leaf Glider Boat & 50% Dandelion Puff Parasol!
      tex = Math.random() < 0.5 ? 'grub_leaf' : 'grub_dandelion';
    }
    const img = this.add.image(x, y, tex).setDepth(8);
    if (q === 1) {
      // Tier 2 Maple Samara helicopter seed rotor center
      img.setOrigin(0.225, 0.5);
    }
    const newFood: Food = {
      img,
      texKey: tex,
      isDandelionGrub: tex === 'grub_dandelion',
      fill: FOOD_FILL[q],
      units: qLevel,
      landed: false,
      life: 10,
      groundY: 592 + Math.random() * 22,
      eaten: false,
      spinAngle: Math.random() * Math.PI * 2,
      vy: q === 0 ? 35 : 0,
      spinRate: (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 2.5),
      isPetFood: free,
    };
    this.foods.push(newFood);
    this.refreshUi();
    return newFood;
  }

  dropCinderAcorn(x: number, y: number) {
    const img = this.add.image(x, y, 'cinder_acorn').setDepth(9);
    this.tweens.add({
      targets: img,
      scaleX: 1.15,
      scaleY: 0.9,
      duration: 350,
      yoyo: true,
      repeat: -1,
    });
    this.foods.push({
      img,
      fill: 100,
      units: 4,
      landed: false,
      life: 14,
      groundY: 592 + Math.random() * 22,
      eaten: false,
      spinAngle: Math.random() * Math.PI * 2,
      isCinderAcorn: true,
      vy: 20,
    });
    this.refreshUi();
  }

  nearestFood(x: number, y: number, gourmetOnly = false, forPhoenix = false): Food | undefined {
    let best: Food | undefined;
    let bd = Infinity;
    for (const f of this.foods) {
      if (f.eaten) continue;
      if ((f as any).isSolarSpark && !forPhoenix) continue;
      if (this.sandbox && f.isCinderAcorn && !forPhoenix) continue;
      if (gourmetOnly && f.units < 3) continue; // Toucan only eats berries
      let d = Phaser.Math.Distance.Between(x, y, f.img.x, f.img.y);
      if (forPhoenix && ((f as any).isSolarSpark || f.isCinderAcorn)) {
        d -= 600; // Phoenix strongly prioritizes its summoned Solar Sparks & Cinder Acorns!
      }
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  removeFood(f: Food) {
    f.eaten = true;
    f.img.destroy();
    this.foods = this.foods.filter((o) => o !== f);
  }

  eatFood(f: Food, bird: Bird) {
    if (f.eaten) return;
    playBirdEatSound();
    playBirdChirpSound(bird.stage === 0 ? 'peep' : 'happy', 0.85);
    this.burst(f.img.x, f.img.y, 0xffe45e, 5);
    this.removeFood(f);

    // Expressive tactile peck & swallow squash-and-stretch
    this.tweens.add({
      targets: bird.body,
      scaleX: 1.14,
      scaleY: 0.88,
      yoyo: true,
      duration: 100,
      ease: 'Back.easeOut',
    });

    // Cinder Acorn: dropped by Sugar Glider!
    // If non-adult (stage < 2) eats it -> burns and dies!
    // If adult (stage >= 2) eats it -> consumed by holy fire and reborn as Golden Phoenix!
    if (f.isCinderAcorn) {
      if (bird.species.key === 'phoenix') {
        bird.fullness = 100;
        this.burst(bird.spr.x, bird.spr.y, 0xffd700, 20);
        this.burst(bird.spr.x, bird.spr.y, 0xff5722, 16);
        this.floatText(bird.spr.x, bird.spr.y - 35, '🔥 SOLAR RADIANCE! 🔥', '#ffd54f', '#d84315');
        if (this.sandbox) {
          this.dropGem(bird.spr.x, bird.spr.y + 15, 8, 'drop_solar_ember');
        } else {
          this.dropCoin(bird.spr.x, bird.spr.y + 15, 200, 'drop_solar_ember');
        }
        return;
      }
      if (bird.stage < 2) {
        this.cameras.main.shake(180, 0.005);
        this.burst(bird.spr.x, bird.spr.y, 0xff5722, 24);
        this.burst(bird.spr.x, bird.spr.y, 0x444444, 18);
        bird.dead = true;
        bird.shadow?.destroy();
        bird.spr.destroy();
        this.birds = this.birds.filter((b) => b !== bird);
        this.floatText(bird.spr.x, bird.spr.y - 25, '🔥 TOO SPICY! SCORCHED! 💀', '#ef4444', '#450a0a');
        this.toast('A young bird was too small to handle the burning Cinder Acorn and perished!');
        this.refreshUi();
        return;
      } else {
        this.cameras.main.shake(320, 0.008);
        for (let i = 0; i < 28; i++) {
          this.burst(bird.spr.x, bird.spr.y, [0xff5722, 0xffd700, 0xffa000, 0xffffff][i % 4], 16);
        }
        const bx = bird.spr.x;
        const by = bird.spr.y;
        const wasMama = bird.mama || bird.isBreeder;
        bird.dead = true;
        bird.shadow?.destroy();
        bird.spr.destroy();
        this.birds = this.birds.filter((b) => b !== bird);
        this.floatText(bx, by - 35, '🔥 CONSUMED BY HOLY FLAMES! 🔥', '#ef4444', '#450a0a');

        this.time.delayedCall(400, () => {
          const phoenix = new Bird(this, bx, Math.max(120, by - 20), 3, wasMama, true, 'phoenix');
          this.birds.push(phoenix);
          unlockAchievement('phoenix_rising', this);
          this.burst(bx, by, 0xffd54f, 32);
          this.burst(bx, by, 0xff5722, 28);
          if (wasMama) {
            this.floatText(bx, by - 45, '🔥 REBORN AS PHOENIX MAMA! 🔥', '#ffd54f', '#d84315');
            this.toast('The Mama bird rose from holy flames as the legendary Phoenix Mama! Lays Golden Eggs!');
          } else {
            this.floatText(bx, by - 45, '🔥 REBORN AS A PHOENIX! 🔥', '#ffd54f', '#d84315');
            this.toast('The adult bird burned in holy flames and rose from the ashes as the Golden Phoenix!');
          }
          this.dropCoin(bx, by + 20, 200, 'drop_solar_ember');
          this.refreshUi();
        });
        return;
      }
    }

    bird.fullness = 100; // Fully restores belly so bird stays satisfied
    bird.addUnits(f.units);
    bird.pause = 1.2 + Math.random() * 0.8;
    bird.state = 'wander';

    // Natural joyful peck hop (NO stretching or squashing the bird model!):
    this.tweens.add({
      targets: bird.flip,
      y: -6,
      duration: 90,
      yoyo: true,
      ease: 'Sine.easeOut',
    });

    // Special Coronation: King Songbird coronation ritual!
    // Available later in game (World 3+ / level >= 7, or in My Aviary sandbox):
    // When an Adult bird (stage === 2) eats a Tier 3 Golden Berry (f.units >= 3)
    // while in or near a completed cozy nest cup (stage 6):
    const laterInGame = this.sandbox || this.level >= 7;
    const nearCompletedNest = this.spots.some(
      (s) => s.nest && (s.nestStage ?? 0) >= 6 && Phaser.Math.Distance.Between(bird.spr.x, bird.spr.y, s.x, s.y) < 75
    );
    if (laterInGame && bird.stage === 2 && !bird.isBreeder && f.units >= 3 && nearCompletedNest) {
      bird.stage = 3;
      bird.updateTextures();
      playBirdEvolveSound();
      this.burst(bird.spr.x, bird.spr.y, 0xffd700, 26);
      this.burst(bird.spr.x, bird.spr.y - 20, 0xffffff, 16);
      this.floatText(bird.spr.x, bird.spr.y - 45, '👑 CORONATION! KING SONGBIRD! 👑', '#ffd700', '#78350f');
      this.toast('👑 An Adult Songbird was crowned King in the royal nest! Drops royal diamond feathers!');
      this.cameras.main.shake(160, 0.004);
    }

    // Phoenix Easter Egg: Reborn in a burst of flames!
    if (bird.easterEgg === 'phoenix') {
      this.burst(bird.spr.x, bird.spr.y, 0x444444, 15);
      bird.spr.setAlpha(0.25);
      this.time.delayedCall(450, () => {
        if (bird.dead) return;
        bird.spr.setAlpha(1);
        this.burst(bird.spr.x, bird.spr.y, 0xff5722, 24);
        this.floatText(bird.spr.x, bird.spr.y - 45, 'REBORN!', '#ff9100', '#d84315');
      });
    }
  }

  nearestBird(x: number, y: number): Bird | undefined {
    let best: Bird | undefined;
    let bd = Infinity;
    for (const b of this.birds) {
      if (b.dead) continue;
      const d = Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  /**
   * Smart predator target selection: weights distance, vulnerability (tangled/ragdoll),
   * shields, and predator-specific hunting preferences.
   */
  pickPredatorTarget(pr: Predator, maxRange = Infinity): Bird | undefined {
    let best: Bird | undefined;
    let bestScore = Infinity;
    const trees = this.currentLayout?.trees;
    const prTreeX = trees && trees[pr.snakeTreeIndex] ? trees[pr.snakeTreeIndex].trunkX : pr.spr.x;

    for (const b of this.birds) {
      if (b.dead || (b as any).hidden) continue;
      const d = Phaser.Math.Distance.Between(pr.spr.x, pr.spr.y, b.spr.x, b.spr.y);
      if (d > maxRange) continue;

      let score = d;
      const anyB = b as any;
      if (anyB.tangledInSilk) score -= 220;
      if ((anyB.ragdollT ?? 0) > 0) score -= 140;
      if ((anyB.shield ?? 0) > 0) score += 130;

      if (pr.kind === 'hawk') {
        if (b.stage === 0 || b.isFeeder) score -= 200;
      } else if (pr.kind === 'cat' || pr.kind === 'weasel') {
        if (b.spr.y > 460) score -= 160;
      } else if (pr.kind === 'spider') {
        const spTreeX = trees && trees[pr.spiderTreeIndex] ? trees[pr.spiderTreeIndex].trunkX : pr.spr.x;
        if (Math.abs(b.spr.x - spTreeX) < 230) score -= 110;
        if (anyB.perchSpot) score -= 70;
      } else if (pr.kind === 'snake') {
        if (Math.abs(b.spr.x - prTreeX) < 260 && b.spr.y < 540) score -= 100;
      }

      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  nearestBabyBird(x: number, y: number): Bird | undefined {
    let best: Bird | undefined;
    let bd = Infinity;
    for (const b of this.birds) {
      if (b.dead) continue;
      // Hawk ONLY eats baby birds (stage 0) or feeder chicks!
      if (b.stage === 0 || b.isFeeder) {
        const d = Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    }
    return best;
  }

  nearestPredator(x: number, y: number, forAttack = true): Predator | undefined {
    let best: Predator | undefined;
    let bd = 750;
    for (const p of this.predators) {
      if (p.dying || p.gone) continue;
      // Do not target the Gourmet Vulture if he is resting / regenerating (prevents healing him)
      if (forAttack && p.kind === 'vulture' && p.vultureState === 'dormant') continue;
      const d = Phaser.Math.Distance.Between(x, y, p.spr.x, p.spr.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** What a crow wants to eat: nearest food or coin lying around. */
  crowTarget(x: number, y: number): { x: number; y: number; eat: () => void } | undefined {
    let best: { x: number; y: number; eat: () => void } | undefined;
    let bd = Infinity;
    for (const f of this.foods) {
      const d = Phaser.Math.Distance.Between(x, y, f.img.x, f.img.y);
      if (d < bd) {
        bd = d;
        best = { x: f.img.x, y: f.img.y, eat: () => this.removeFood(f) };
      }
    }
    for (const c of this.coinList) {
      if (c.collected || !c.landed) continue;
      const d = Phaser.Math.Distance.Between(x, y, c.img.x, c.img.y);
      if (d < bd) {
        bd = d;
        best = {
          x: c.img.x,
          y: c.img.y,
          eat: () => {
            c.collected = true;
            this.burst(c.img.x, c.img.y, 0x555555, 6);
            c.img.destroy();
          },
        };
      }
    }
    return best;
  }

  throwAcorn(x: number, y: number, target: Predator) {
    const a = this.add.image(x, y, 'acorn').setDepth(16);
    this.tweens.add({
      targets: a,
      x: target.spr.x,
      y: target.spr.y,
      rotation: 8,
      duration: 450,
      onComplete: () => {
        a.destroy();
        if (!target.dying && !target.gone) {
          // If Gourmet Vulture entered dormant resting state, acorn harmlessly shatters without healing him!
          if (target.kind === 'vulture' && target.vultureState === 'dormant') {
            this.burst(target.spr.x, target.spr.y, 0xc8934f, 4);
            return;
          }
          const acornDmg = Math.max(1, Math.round((this.hasSynergy('tactical_recon') ? 1.35 : 1) * this.getPetDamageMult()));
          target.hit(acornDmg, x, y);
          this.burst(target.spr.x, target.spr.y, 0xc8934f, 5);
        }
      },
    });
  }

  launchQuillVolley(x: number, y: number, target: Predator) {
    const baseDx = target.spr.x - x;
    const baseDy = target.spr.y - y;
    const dist = Math.max(60, Math.hypot(baseDx, baseDy));
    const baseAngle = Math.atan2(baseDy, baseDx);
    const spreads = [-0.14, 0, 0.14];

    this.burst(x, y - 6, 0xfef3c7, 6);
    this.floatText(x, y - 28, '🪡 QUILL VOLLEY!', '#fef3c7', '#451a03');

    spreads.forEach((spread, idx) => {
      const ang = baseAngle + spread;
      const destX = x + Math.cos(ang) * dist;
      const destY = y + Math.sin(ang) * dist;

      // Crisp banded black-and-ivory quill projectile
      const q = this.add.graphics({ x, y }).setDepth(16);
      q.lineStyle(4, 0x18181b, 1);
      q.lineBetween(-14, 0, -4, 0);
      q.lineStyle(3.5, 0xfef3c7, 1);
      q.lineBetween(-4, 0, 6, 0);
      q.lineStyle(2.5, 0x18181b, 1);
      q.lineBetween(6, 0, 12, 0);
      q.lineStyle(2, 0xfef3c7, 1);
      q.lineBetween(12, 0, 18, 0);
      q.rotation = ang;

      this.tweens.add({
        targets: q,
        x: destX,
        y: destY,
        duration: 320 + idx * 35,
        ease: 'Quad.easeOut',
        onComplete: () => {
          q.destroy();
          if (!target.dying && !target.gone) {
            if (target.kind === 'vulture' && target.vultureState === 'dormant') {
              this.burst(destX, destY, 0xfef3c7, 3);
              return;
            }
            if (Phaser.Math.Distance.Between(destX, destY, target.spr.x, target.spr.y) < 75) {
              target.hit(2, x, y);
              this.burst(target.spr.x, target.spr.y, 0xfef3c7, 5);
            }
          }
        },
      });
    });
  }

  launchShieldBubble(x: number, y: number, target: Bird) {
    this.burst(x, y - 6, 0x38bdf8, 8);
    const b = this.add.graphics({ x, y }).setDepth(16);
    b.fillStyle(0x38bdf8, 0.35);
    b.fillCircle(0, 0, 14);
    b.lineStyle(2.5, 0xbae6fd, 0.9);
    b.strokeCircle(0, 0, 14);
    b.fillStyle(0xffffff, 0.75);
    b.fillCircle(-4, -5, 3.5);

    this.tweens.add({
      targets: b,
      x: target.spr.x,
      y: target.spr.y,
      scaleX: 1.35,
      scaleY: 1.35,
      duration: 620,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!target.dead && target.spr) {
          b.x = Phaser.Math.Linear(b.x, target.spr.x, 0.12);
          b.y = Phaser.Math.Linear(b.y, target.spr.y, 0.12);
        }
      },
      onComplete: () => {
        b.destroy();
        if (!target.dead) {
          (target as any).shield = 1;
          this.burst(target.spr.x, target.spr.y, 0xbae6fd, 10);
          this.floatText(target.spr.x, target.spr.y - 28, '🫧 BUBBLE SHIELD!', '#38bdf8', '#0c4a6e');
        }
      },
    });
  }

  killBird(b: Bird, cause: 'eaten' | 'starved') {
    if (b.dead) return;
    const anyB = b as any;
    if (cause === 'eaten') {
      if ((anyB.shieldInvulnUntil ?? 0) > this.time.now) return;
      if (anyB.fireflyShield) {
        anyB.fireflyShield = false;
        if (anyB.fireflyRing) {
          anyB.fireflyRing.destroy();
          anyB.fireflyRing = undefined;
        }
        anyB.shieldInvulnUntil = this.time.now + 1400;
        this.burst(b.spr.x, b.spr.y, 0xfde047, 16);
        this.floatText(b.spr.x, b.spr.y - 28, '✨ LIGHT SHIELD!', '#fde047', '#78350f');
        for (const pr of this.predators) {
          if (!pr.dying && Math.hypot(pr.spr.x - b.spr.x, pr.spr.y - b.spr.y) < 130) {
            pr.hit(3, b.spr.x, b.spr.y);
          }
        }
        return;
      }
      if ((anyB.guardProtectedUntil ?? 0) > this.time.now) {
        anyB.guardProtectedUntil = 0;
        anyB.shieldInvulnUntil = this.time.now + 1200;
        b.spr.y = Math.max(90, b.spr.y - 36);
        this.burst(b.spr.x, b.spr.y, 0xfbbf24, 14);
        this.floatText(b.spr.x, b.spr.y - 28, '🐕 GUARDED!', '#fbbf24', '#78350f');
        for (const pr of this.predators) {
          if (!pr.dying && Math.hypot(pr.spr.x - b.spr.x, pr.spr.y - b.spr.y) < 120) {
            pr.stun = Math.max(pr.stun ?? 0, 1.8);
            pr.spr.y = Math.max(100, pr.spr.y - 65);
          }
        }
        return;
      }
      if ((anyB.shield ?? 0) > 0) {
        anyB.shield = 0;
        anyB.shieldInvulnUntil = this.time.now + 1400;
        b.spr.y = Math.max(90, b.spr.y - 34);
        this.burst(b.spr.x, b.spr.y, 0x38bdf8, 16);
        this.floatText(b.spr.x, b.spr.y - 28, '🫧 BUBBLE SAVED!', '#38bdf8', '#0c4a6e');
        this.toast('🫧 River’s Bubble Shield popped and saved your bird!');
        return;
      }
    }
    const ws = getWorldAndStage(this.level);
    if (ws.worldId === 5) {
      // In World 5 boss arena, songbird deaths do NOT cause game over
      b.dead = true;
      b.hungerBubble?.destroy();
      b.shadow?.destroy();
      b.leaveSpot();
      this.birds = this.birds.filter((o) => o !== b);
      b.spr?.destroy();
      return;
    }
    b.dead = true;
    b.hungerBubble?.destroy();
    b.shadow?.destroy();
    b.leaveSpot();
    this.birds = this.birds.filter((o) => o !== b);
    playBirdDeathSound(cause);
    if (cause === 'eaten') {
      this.burst(b.spr.x, b.spr.y, 0xffffff, 14);
      b.spr.destroy();
      this.toast('A bird was eaten!');
    } else {
      this.dyingBirds.push(b);
      this.toast('A bird starved!');
      // Physics-driven ragdoll tumble to the ground
      b.tumbleVx = (b.dir >= 0 ? 1 : -1) * (35 + Math.random() * 45) + (Math.random() - 0.5) * 40;
      b.tumbleVy = -45 - Math.random() * 55;
      b.tumbleRot = (b.dir >= 0 ? 1 : -1) * (5.5 + Math.random() * 4.5);
      b.groundTimer = 0;
    }
    this.refreshUi();
    if (b.isRoyal && !this.ended && this.challengeId === 'royal_hatchling') {
      this.toast('👑 The Royal Hatchling has fallen!');
      this.lose(['The Royal Hatchling has perished!', 'The royal heir must be protected at all costs!']);
      return;
    }
    if (!this.sandbox && ws.worldId !== 5 && this.birds.length === 0) this.lose();
    if (this.sandbox) this.saveSandbox();
  }

  hitCompanionPet(p: Pet, dmg = 35) {
    if (this.ended || p.fainted) return;
    const px = p.img?.x ?? (p.flyer?.spr.x ?? 500);
    const py = p.img?.y ?? (p.flyer?.spr.y ?? 600);

    // 1. Check if an awake defender blocks the attack
    const defender = this.pets.find(
      (d) => (d.key === 'porcupine' || d.key === 'hound' || d.key === 'mole') && d !== p && !d.fainted && d.stunTimer <= 0
    );
    if (defender && Phaser.Math.Distance.Between(px, py, defender.img.x, defender.img.y) < 160) {
      this.burst(px, py - 10, 0x38bdf8, 16);
      this.floatText(px, py - 30, `🛡️ ${defender.name} DEFLECTED!`, '#38bdf8', '#0c4a6e');
      playWeaponSound(0);
      return;
    }

    // 2. Apply HP damage!
    p.hp = Math.max(0, p.hp - dmg);
    p.syncHpBar();
    this.cameras.main.shake(150, 0.005);
    this.burst(px, py, 0xef4444, 12);
    this.floatText(px, py - 24, `-${dmg} HP`, '#fca5a5', '#7f1d1d');

    if (p.hp > 0) {
      p.img?.setTint(0xfca5a5);
      p.flyer?.body?.setTint(0xfca5a5);
      this.time.delayedCall(140, () => {
        if (!p.fainted) {
          p.img?.clearTint();
          p.flyer?.body?.clearTint();
        }
      });
      return;
    }

    // 3. Pet HP reached 0 -> knocked out!
    p.fainted = true;
    p.stunTimer = 999999;
    this.cameras.main.shake(200, 0.008);
    this.burst(px, py, 0xef4444, 20);
    this.burst(px, py, 0xfde047, 12);
    this.floatText(px, py - 30, `💥 ${p.name} DOWN! (Click to Revive!)`, '#f87171', '#450a0a');

    // Visual dizzy/faint effect
    p.img.setTint(0x94a3b8);
    p.img.rotation = 0.45;
    if (p.flyer) {
      p.flyer.body.setTint(0x94a3b8);
      p.flyer.spr.y = 590;
    }
    p.syncHpBar();

    // Check if ALL companions are down!
    this.checkWorld5Loss();
  }

  healCompanionPet(p: Pet, amount = 30) {
    if (p.fainted || p.hp >= p.maxHp) return;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    p.syncHpBar();
    const px = p.img?.x ?? (p.flyer?.spr.x ?? 500);
    const py = p.img?.y ?? (p.flyer?.spr.y ?? 600);
    this.burst(px, py - 15, 0x4ade80, 12);
    this.floatText(px, py - 30, `+${amount} ❤️`, '#4ade80', '#064e3b');
  }

  reviveCompanionPet(p: Pet) {
    if (!p.fainted && p.stunTimer <= 0) return;
    p.fainted = false;
    p.stunTimer = 0;
    p.hp = Math.round(p.maxHp * 0.65);
    p.img.clearTint();
    p.img.rotation = 0;
    if (p.flyer) {
      p.flyer.body.clearTint();
      p.flyer.spr.y = p.wy;
    }
    p.syncHpBar();
    const px = p.img?.x ?? (p.flyer?.spr.x ?? 500);
    const py = p.img?.y ?? (p.flyer?.spr.y ?? 600);
    this.burst(px, py - 15, 0x4ade80, 24);
    this.burst(px, py - 15, 0xff69b4, 16);
    this.floatText(px, py - 35, `❤️ ${p.name} REVIVED!`, '#4ade80', '#064e3b');
    this.refreshUi();
  }

  checkWorld5Loss() {
    if (this.ended) return;
    const ws = getWorldAndStage(this.level);
    if (ws.worldId !== 5) return;
    const activeCount = this.pets.filter((p) => !p.fainted && p.stunTimer <= 0).length;
    if (activeCount === 0) {
      this.lose([
        'All 16 companions have fallen!',
        'Titanoraptor has overrun the prehistoric skies!',
        'Protect and click to revive your companions!',
      ]);
    }
    this.refreshUi();
  }

  coinKey(v: number) {
    // 500+ = Solar Ember, 250+ = Golden Egg, 75+ = Royal Peacock Feather, 20+ = Gold Feather (Adult), <20 = Silver Feather (Medium)
    return v >= 500 ? 'drop_solar_ember' : v >= 250 ? 'goldegg' : v >= 75 ? 'feather_peacock' : v >= 20 ? 'feather_gold' : 'feather_silver';
  }

  dropCoin(x: number, y: number, value: number, texOverride?: string) {
    if (this.roguelikeState) {
      value = Math.max(1, Math.round(value * this.roguelikeState.coinMult));
    }
    playEggDropSound();
    const tex = texOverride ?? this.coinKey(value);
    const img = this.add.image(x, y, tex).setDepth(12);
    if (value < 100 && !texOverride) img.setScale(0.9);
    const coinObj: Coin = {
      img,
      value,
      landed: false,
      groundY: 596 + Math.random() * 20,
      life: texOverride === 'drop_beetle' || texOverride === 'drop_moth' ? 24.0 : texOverride === 'drop_nectar' ? 18.0 : 5.5,
      collected: false,
      isGem: false,
      isBeetle: texOverride === 'drop_beetle' || texOverride === 'drop_moth',
      isPearl: texOverride === 'drop_pearl',
      isNectar: texOverride === 'drop_nectar',
      phase: Math.random() * 6.28,
    };
    (coinObj as any).isMothFood = texOverride === 'drop_moth';
    (coinObj as any).isGoldenBeetle = texOverride === 'drop_beetle';
    this.coinList.push(coinObj);
  }

  dropGem(x: number, y: number, value: number, texKey = 'gem') {
    playEggDropSound();
    const img = this.add.image(x, y, texKey).setDepth(12);
    if (texKey === 'gem') img.setScale(1.1);
    this.coinList.push({ img, value, landed: false, groundY: 596 + Math.random() * 20, life: 7.0, collected: false, isGem: true });
  }

  nearestCoin(x: number, y: number, allowFoodCoins = false): Coin | undefined {
    let best: Coin | undefined;
    let bd = Infinity;
    for (const c of this.coinList) {
      if (c.collected) continue;
      if (!allowFoodCoins && (c.isBeetle || c.isNectar)) continue;
      const d = Phaser.Math.Distance.Between(x, y, c.img.x, c.img.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  nearestGroundCoin(x: number, allowFoodCoins = false): Coin | undefined {
    let best: Coin | undefined;
    let bd = Infinity;
    for (const c of this.coinList) {
      if (c.collected || !c.landed) continue;
      if (!allowFoodCoins && (c.isBeetle || c.isNectar)) continue;
      const d = Math.abs(x - c.img.x);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  removeCoin(c: Coin) {
    if (c.collected) return;
    c.collected = true;
    c.img.destroy();
    this.coinList = this.coinList.filter((o) => o !== c);
  }

  private flyCollectibleToBank(img: Phaser.GameObjects.Image, label: string, color: string, sparkCol: number) {
    if (!img?.scene) return;
    const startX = img.x;
    const startY = img.y;
    const bankX = 46;
    const bankY = 676;

    //Stage3D hides world coins at alpha 0.001 & depth 12 — restore crisp visibility above Stage3D & toolbar!
    img.setVisible(true);
    img.setAlpha(1);
    img.setDepth(68);
    const baseScale = Math.max(0.95, img.scaleX || 1);
    img.setScale(baseScale * 1.18);

    const ctrlX = (startX + bankX) * 0.5 - 35;
    const ctrlY = Math.min(startY, bankY) - 90;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(startX, startY),
      new Phaser.Math.Vector2(ctrlX, ctrlY),
      new Phaser.Math.Vector2(bankX, bankY)
    );

    const prog = { t: 0 };
    let trailStep = 0;
    this.tweens.add({
      targets: prog,
      t: 1,
      duration: 430,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!img?.scene) return;
        const pt = curve.getPoint(prog.t);
        img.setPosition(pt.x, pt.y);
        img.setScale(baseScale * (1.18 - prog.t * 0.48));
        img.rotation += 0.14;
        trailStep++;
        if (trailStep % 3 === 0) {
          const spark = this.add.circle(pt.x, pt.y, 2.8, sparkCol, 0.85).setDepth(67);
          this.tweens.add({
            targets: spark,
            scale: 0.1,
            alpha: 0,
            duration: 220,
            onComplete: () => spark.destroy(),
          });
        }
      },
      onComplete: () => {
        img?.destroy();
        if (!this.scene?.isActive()) return;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const sp = this.add.circle(bankX, bankY, 3.2, sparkCol, 0.95).setDepth(69);
          this.tweens.add({
            targets: sp,
            x: bankX + Math.cos(a) * 20,
            y: bankY + Math.sin(a) * 20,
            alpha: 0,
            scale: 0.2,
            duration: 240,
            onComplete: () => sp.destroy(),
          });
        }
        if (this.bankBox?.scene) {
          this.tweens.killTweensOf(this.bankBox);
          this.bankBox.setScale(1);
          this.tweens.add({
            targets: this.bankBox,
            scale: 1.13,
            duration: 95,
            yoyo: true,
            ease: 'Quad.easeOut',
          });
        }
        const popTxt = this.add
          .text(85, 644, label, {
            fontFamily: FONT,
            fontSize: '15px',
            fontStyle: 'bold',
            color,
            stroke: '#27170c',
            strokeThickness: 3.5,
          })
          .setOrigin(0.5)
          .setDepth(70);
        this.tweens.add({
          targets: popTxt,
          y: 618,
          alpha: 0,
          duration: 620,
          ease: 'Quad.easeOut',
          onComplete: () => popTxt.destroy(),
        });
      },
    });
  }

  collectCoin(c: Coin, fx?: number, fy?: number) {
    if (c.collected) return;
    c.collected = true;
    const x = fx ?? c.img.x;
    const y = fy ?? c.img.y;
    if (c.isGem || this.sandbox) {
      playGemCollectSound();
      const gemVal = c.isGem ? c.value : Math.min(5, Math.max(1, Math.round(c.value / 50)));
      this.gems += gemVal;
      this.saveSandbox();
      this.burst(c.img.x, c.img.y, 0x00f0ff, 6);
      this.floatText(x, y - 10, '+' + gemVal + ' Gems', '#7df9ff', '#004d66');
      this.flyCollectibleToBank(c.img, `+${gemVal} 💎`, '#7df9ff', 0x38bdf8);
    } else {
      playCoinCollectSound();
      this.coins += c.value;
      if (this.coins >= 1000) {
        unlockAchievement('coin_hoarder', this);
      }
      if (c.isPearl) {
        const isAmber = c.value >= 200;
        this.burst(c.img.x, c.img.y, isAmber ? 0xf59e0b : 0x38bdf8, 10);
        this.burst(c.img.x, c.img.y, isAmber ? 0xfde047 : 0xf472b6, 8);
        this.burst(c.img.x, c.img.y, 0xffffff, 8);
        this.floatText(
          x,
          y - 10,
          isAmber ? `🔶 +${c.value} Sun Amber!` : `🦪 +${c.value} River Pearl!`,
          isAmber ? '#f59e0b' : '#38bdf8',
          isAmber ? '#78350f' : '#0f172a',
        );
      } else if (c.isNectar) {
        this.burst(c.img.x, c.img.y, 0xf59e0b, 10);
        this.burst(c.img.x, c.img.y, 0xfbbf24, 8);
        this.burst(c.img.x, c.img.y, 0xffffff, 6);
        this.floatText(x, y - 10, '🍯 +200 Amber Nectar!', '#f59e0b', '#78350f');
      } else if (c.isBeetle) {
        this.burst(c.img.x, c.img.y, 0xf472b6, 8);
        this.burst(c.img.x, c.img.y, 0xfde047, 6);
        this.floatText(x, y - 10, '🦋 +150 Orchid Moth!', '#f472b6', '#831843');
      } else {
        this.burst(c.img.x, c.img.y, 0xfde047, 6);
        this.burst(c.img.x, c.img.y, 0xffffff, 4);
        this.floatText(x, y - 10, '🪶 +' + c.value, '#fef08a', '#854d0e');
      }
      this.flyCollectibleToBank(c.img, `+${c.value} 🪶`, '#fef08a', c.value >= 20 ? 0xfbbf24 : 0xe2e8f0);
    }
    this.refreshUi();
  }

  layEgg(spot: Spot, mother?: Bird, fromMama = false) {
    playEggDropSound();
    const isPhoenix = mother?.species.key === 'phoenix';
    spot.egg = this.add.image(spot.x, spot.y - 4, isPhoenix ? 'goldegg' : 'egg').setDepth(5).setScale(0.9);
    spot.eggT = isPhoenix ? 20 : 15;
    spot.eggMother = mother;
    spot.eggFromMama = fromMama;
    this.burst(spot.x, spot.y - 10, isPhoenix ? 0xffd54f : 0xffffff, isPhoenix ? 12 : 6);
    if (mother) {
      this.toast(isPhoenix ? '🔥 Phoenix Mama laid a radiant Golden Egg in the nest!' : `${mother.species.name} laid an egg in the nest!`);
    }
  }

  birdChirp(canary: Bird) {
    playBirdChirpSound('warble', 1.1);
    playVictoryChirp();
    const x = canary.spr.x;
    const y = canary.spr.y;
    for (let i = 0; i < 3; i++) {
      const n = this.add
        .text(x + Phaser.Math.Between(-20, 20), y - 25, i % 2 ? '♫' : '♪', {
          fontFamily: FONT,
          fontSize: '24px',
          color: '#ffe45e',
          stroke: '#8a5a00',
          strokeThickness: 3,
        })
        .setDepth(60);
      this.tweens.add({
        targets: n,
        y: n.y - 45 - Math.random() * 20,
        alpha: 0,
        duration: 1100,
        delay: i * 150,
        onComplete: () => n.destroy(),
      });
    }
    for (const b of this.birds) {
      if (b !== canary && !b.isBreeder && b.stage >= 1 && !b.dead) {
        if (Phaser.Math.Distance.Between(x, y, b.spr.x, b.spr.y) < 320) {
          b.dropCurrency();
        }
      }
    }
  }

  sing(x: number, y: number) {
    playBirdChirpSound('warble', 1.0);
    for (let i = 0; i < 6; i++) {
      const n = this.add.text(x + Phaser.Math.Between(-30, 30), y - 20, i % 2 ? '\u266A' : '\u266B', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#6b4aa0', strokeThickness: 4 }).setDepth(60);
      this.tweens.add({ targets: n, y: n.y - 90 - Math.random() * 40, x: n.x + Phaser.Math.Between(-60, 60), alpha: 0, duration: 1600, delay: i * 120, onComplete: () => n.destroy() });
    }
    this.toast('Melody sings!');
    this.birds.forEach((b, i) => {
      if (!b.isBreeder && b.stage >= 1) this.time.delayedCall(300 + i * 120, () => !b.dead && b.dropCurrency());
    });
  }

  playAttackFx(tier: number, clickX: number, clickY: number, target?: Predator) {
    const tx = target ? target.spr.x : clickX;
    const ty = target ? target.spr.y : clickY;
    const dmg = WEAPON_DMG[tier];

    switch (tier) {
      case 0: {
        // Wooden Stick: Stick sprite swings down over target
        const stick = this.add.image(tx + 22, ty - 32, 'weapon_stick').setDepth(35).setScale(1.2).setRotation(-0.6);
        this.tweens.add({
          targets: stick,
          rotation: 0.7,
          x: tx,
          y: ty - 10,
          duration: 90,
          onComplete: () => {
            this.burst(tx, ty, 0x6d4c41, 7);
            this.burst(tx, ty, 0x43a047, 5);
            stick.destroy();
          },
        });
        this.floatText(tx, ty - 35, `WHACK! -${dmg}`, '#ffffff', '#4e342e');
        break;
      }
      case 1: {
        // Slingshot: Pebble projectile streaks to target
        const pebble = this.add.image(clickX - 35, clickY + 30, 'pebble').setDepth(35).setScale(1.1);
        this.tweens.add({
          targets: pebble,
          x: tx,
          y: ty,
          duration: 80,
          onComplete: () => {
            this.burst(tx, ty, 0x9e9e9e, 8);
            pebble.destroy();
          },
        });
        this.floatText(tx, ty - 35, `SNAP! -${dmg}`, '#ffd54f', '#b45309');
        break;
      }
      case 2: {
        // Hunting Bow: Arrow streaks into target
        const arrow = this.add.image(tx - 70, ty, 'arrow').setDepth(35).setScale(1.2);
        this.tweens.add({
          targets: arrow,
          x: tx,
          duration: 75,
          onComplete: () => {
            this.burst(tx, ty, 0xff5252, 10);
            this.burst(tx, ty, 0xffffff, 5);
            arrow.destroy();
          },
        });
        this.floatText(tx, ty - 35, `THWACK! -${dmg}`, '#f97316', '#7c2d12');
        break;
      }
      case 3: {
        // Rifle: Gunshot blast and smoke
        this.burst(tx, ty, 0xffa000, 14);
        this.burst(tx, ty, 0x64748b, 8);
        this.cameras.main.shake(100, 0.004);
        this.floatText(tx, ty - 35, `BANG! -${dmg}`, '#ef4444', '#450a0a');
        break;
      }
      case 4:
      default: {
        // Laser Blaster: Neon laser beam from cursor to predator
        const laser = this.add.graphics().setDepth(38);
        laser.lineStyle(4, 0x00f0ff, 1);
        laser.lineBetween(clickX, H - 90, tx, ty);
        laser.lineStyle(1.5, 0xffffff, 1);
        laser.lineBetween(clickX, H - 90, tx, ty);
        this.tweens.add({
          targets: laser,
          alpha: 0,
          duration: 120,
          onComplete: () => laser.destroy(),
        });
        this.burst(tx, ty, 0x00f0ff, 18);
        this.cameras.main.shake(120, 0.005);
        this.floatText(tx, ty - 35, `ZAP! -${dmg}`, '#00ffff', '#1e1b4b');
        break;
      }
    }
  }

  startWaveWarning(enemies: WaveEnemy[]) {
    if (this.waveWarning || enemies.length === 0 || this.ended) return;
    this.waveWarning = true;
    this.warningTimer = 4.5;
    this.pendingEnemies = enemies.map((e) => ({
      ...e,
      spawnX: (e as any).spawnX ?? Phaser.Math.Between(180, W - 180),
      spawnY:
        (e as any).spawnY ??
        (e.kind === 'cat' || e.kind === 'raccoon' || e.kind === 'weasel'
          ? 560
          : e.kind === 'spider' || e.kind === 'snake'
            ? 240
            : 120),
    }));
    this.lastSirenBeepSec = -1;

    // Dismiss any active tutorial hint so it never collides with predator alerts
    if (this.hint && (this.hint as any).destroy) {
      try { (this.hint as any).destroy(); } catch {}
      this.hint = undefined;
    }

    // Red pulsating screen border vignette
    if (!this.warningVignette || !this.warningVignette.scene) {
      this.warningVignette = this.add.graphics().setDepth(50);
    }
    this.warningVignette.clear();
    this.warningVignette.lineStyle(16, 0xef4444, 0.65);
    this.warningVignette.strokeRect(8, 8, W - 16, H - 16);
    this.warningVignette.fillStyle(0xef4444, 0.08);
    this.warningVignette.fillRect(0, 0, W, H);
    this.warningVignette.setVisible(true);

    const enemyNames = enemies.map((e) => e.label).join(' & ');

    // Warning alert banner container
    if (!this.warningContainer || !this.warningContainer.scene || !this.warningSubText?.scene) {
      if (this.warningContainer) {
        try {
          this.warningContainer.destroy(true);
        } catch {
          /* ignore */
        }
      }
      const bannerBg = this.add.graphics();
      bannerBg.fillStyle(0x1a0505, 0.94);
      bannerBg.fillRoundedRect(-270, -38, 540, 76, 16);
      bannerBg.lineStyle(3, 0xef4444, 1);
      bannerBg.strokeRoundedRect(-270, -38, 540, 76, 16);

      const sirenL = this.add.image(-235, -2, 'siren_light').setScale(1.15);
      const sirenR = this.add.image(235, -2, 'siren_light').setScale(1.15);

      this.warningTitleText = this.add
        .text(0, -18, '🚨 WARNING: PREDATOR INCOMING! 🚨', {
          fontFamily: FONT,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#fecaca',
          stroke: '#991b1b',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      this.warningSubText = this.add
        .text(0, 3, `${enemyNames} sighted nearby!`, {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#ffffff',
          stroke: '#1e293b',
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      this.warningCountdownText = this.add
        .text(0, 22, 'INVASION IN 4s...', {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffd54f',
          stroke: '#78350f',
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      this.warningContainer = this.add.container(W / 2, 85, [
        bannerBg,
        sirenL,
        sirenR,
        this.warningTitleText,
        this.warningSubText,
        this.warningCountdownText,
      ]).setDepth(60);
    } else {
      this.warningSubText.setText(`${enemyNames} sighted nearby!`);
      this.warningContainer.setVisible(true);
    }

    playSirenSound();
  }

  dismissWaveWarning() {
    this.waveWarning = false;
    if (this.warningContainer?.scene) {
      this.warningContainer.setVisible(false);
    }
    if (this.warningVignette?.scene) {
      this.warningVignette.setVisible(false);
    }
  }

  spawnPredator(kind: PredatorKind, hp: number, spawnX?: number, spawnY?: number): Predator {
    playPredatorSpawnSound(kind);
    const p = new Predator(this, kind, hp);
    if (spawnX !== undefined) p.spr.x = spawnX;
    if (spawnY !== undefined && kind !== 'spider' && kind !== 'snake') p.spr.y = spawnY;
    this.predators.push(p);
    return p;
  }

  sandboxSummonBird(speciesKey: string, stage: number, variant: BirdColorVariant) {
    const bx = Phaser.Math.Between(220, W - 340);
    const by = Phaser.Math.Between(140, 340);
    const isRoyal = stage >= 3;
    const clampedStage = Math.min(2, Math.max(0, stage));
    const b = new Bird(this, bx, by, clampedStage, false, isRoyal, speciesKey, false, variant);
    if (isRoyal) {
      b.stage = 3;
      b.isRoyal = true;
      b.updateTextures();
    }
    this.birds.push(b);
    this.refreshUi();
    this.burst(bx, by, 0x38bdf8, 8);
  }

  sandboxClearBirds() {
    for (const b of this.birds) {
      b.leaveSpot();
      b.dead = true;
      b.spr.destroy();
    }
    this.birds = [];
    this.dyingBirds = [];
    this.refreshUi();
  }

  sandboxSummonPet(petKey: string) {
    if (petKey === 'sugar_glider') {
      const sg = new SugarGlider(this, Phaser.Math.Between(150, W - 150), 120);
      this.gliders.push(sg);
      this.burst(sg.spr.x, sg.spr.y, 0x10b981, 8);
      return;
    }
    if (petKey === 'cinder_gecko') {
      const cg = new CinderGecko(this, Phaser.Math.Between(150, W - 150), 220);
      this.geckos.push(cg);
      this.burst(cg.spr.x, cg.spr.y, 0xf97316, 8);
      return;
    }
    const pet = new Pet(this, petKey);
    this.pets.push(pet);
    const px = pet.img?.x ?? pet.flyer?.spr.x ?? 300;
    const py = pet.img?.y ?? pet.flyer?.spr.y ?? 300;
    this.burst(px, py, 0x10b981, 8);
  }

  sandboxClearPets() {
    for (const p of this.pets) {
      p.img?.destroy();
      p.flyer?.spr.destroy();
    }
    this.pets = [];
    for (const g of this.gliders) g.destroy();
    this.gliders = [];
    for (const g of this.geckos) g.destroy();
    this.geckos = [];
  }

  sandboxClearPredators() {
    for (const p of this.predators) {
      p.gone = true;
      p.bar?.destroy();
      p.spr?.destroy();
    }
    this.predators = [];
    this.dismissWaveWarning();
  }

  onPredatorDown(p: Predator) {
    playPredatorDefeatedSound();
    if (this.roguelikeState) {
      this.roguelikeState.predatorsSlain += 1;
      if (this.roguelikeState.bountyBonus > 0) {
        this.dropCoin(p.spr.x, p.spr.y - 10, this.roguelikeState.bountyBonus);
      }
    }
    let reward = 40;
    let label = 'The predator was chased away!';
    if (p.kind === 'wyvern') {
      if (p.isTinyHornet) {
        reward = 15;
        label = '🐝 Swatted a worker hornet!';
      } else {
        reward = 150;
        label = '🐝 The Queen Hornet was defeated!';
      }
    } else if (p.kind === 'cat') {
      reward = 40;
      label = 'The alley cat was scared away!';
    } else if (p.kind === 'snake') {
      reward = 40;
      label = 'The tree viper was driven off!';
    } else if (p.kind === 'raccoon') {
      reward = 50;
      label = 'The raccoon dropped its sack and fled!';
    } else if (p.kind === 'spider') {
      reward = 45;
      label = 'The giant spider scuttled back up!';
    } else if (p.kind === 'weasel') {
      reward = 40;
      label = 'The sly weasel was repelled!';
    } else if (p.kind === 'glutton') {
      reward = 80;
      label = '🐻 Black Bear fell into a food-coma!';
    } else if (p.kind === 'bombardier') {
      reward = 80;
      label = '🪲 The Bombardier Beetle was defeated!';
    } else if (p.kind === 'drone') {
      reward = 75;
      label = '🤖 The Missile Drone was shot down!';
    } else if (p.kind === 'vulture') {
      reward = 100;
      label = '👨‍🍳 The Gourmet Vulture dropped his platter and fled!';
    } else if (p.kind === 'bat') {
      reward = 60;
      label = '🦇 The nocturnal bat was driven into the shadows!';
      this.dropCoin(p.spr.x, p.spr.y, 150, 'drop_moonstone');
      this.batsDefeated = (this.batsDefeated || 0) + 1;
      if (this.batsDefeated >= 5) {
        unlockAchievement('bat_hunter', this);
        const sv = loadSave();
        const ch = sv.challenges ?? {};
        if (ch['night_bats_unlocked'] !== 'unlocked') {
          ch['night_bats_unlocked'] = 'unlocked';
          patchSave({ challenges: ch });
          this.toast('🦇 Secret Challenge Unlocked: Night of the Bats!');
        }
      }
    } else if (p.kind === 'crow') {
      reward = 25;
      label = 'The crow was chased away!';
    } else {
      reward = 50;
      label = 'The hawk was chased away!';
    }

    const isQueenHornet = p.kind === 'wyvern' && !p.isTinyHornet;
    this.dropCoin(p.spr.x, Math.min(p.spr.y, 560), reward, isQueenHornet ? 'drop_solar_ember' : undefined);
    this.burst(p.spr.x, p.spr.y, 0xffd23f, isQueenHornet ? 24 : 10);
    if (p.kind === 'vulture') {
      this.floatText(p.spr.x, p.spr.y - 45, 'BON APPÉTIT! +100', '#f59e0b', '#78350f');
    }
    if (isQueenHornet) {
      this.cameras.main.shake(300, 0.008);
    }
    this.toast(label);
  }

  eatGluttonFood(f: Food, p: Predator) {
    if (f.eaten) return;
    this.removeFood(f);
    p.foodsEaten++;
    this.burst(p.spr.x, p.spr.y, 0x84cc16, 8);
    playWeaponSound(0);

    // Expand belly
    const scaleFactor = 1.0 + (p.foodsEaten / p.maxFoods) * 0.65;
    p.spr.setScale(scaleFactor);
    this.floatText(p.spr.x, p.spr.y - 35, `BURP! ${p.foodsEaten}/${p.maxFoods}`, '#84cc16', '#1a2e05');

    if (p.foodsEaten >= p.maxFoods) {
      this.burstGlutton(p);
    }
  }

  burstGlutton(p: Predator) {
    p.dying = true;
    p.bar.clear();
    this.cameras.main.shake(400, 0.012);
    this.burst(p.spr.x, p.spr.y, 0xffd700, 28);
    this.burst(p.spr.x, p.spr.y, 0x84cc16, 24);
    this.floatText(p.spr.x, p.spr.y - 45, '💥 GORGON BURST! 💥', '#ffdd57', '#d90429');
    this.toast('The Black Bear overate and dropped a stash of treasure!');

    this.dropCoin(p.spr.x - 24, p.spr.y, 30);
    this.dropCoin(p.spr.x + 24, p.spr.y, 30);
    this.dropCoin(p.spr.x, p.spr.y - 15, 30);
    if (this.sandbox) {
      this.dropGem(p.spr.x, p.spr.y - 10, 4);
    } else {
      this.dropCoin(p.spr.x, p.spr.y, 60);
    }
    this.onPredatorDown(p);
  }

  spawnPoisonCloud(x: number, y: number, vx = 0) {
    const gfx = this.add.graphics().setDepth(18);
    const puffs = Array.from({ length: 14 }, (_, i) => {
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
      const dist = Math.random() * 48;
      return {
        ox: Math.cos(ang) * dist,
        oy: Math.sin(ang) * dist * 0.68,
        sr: 28 + Math.random() * 34,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? 0x65a30d : i % 3 === 1 ? 0x84cc16 : 0xa3e635,
      };
    });
    this.poisonClouds.push({ x, y, vx, r: 120, ttl: 5.8, maxTtl: 5.8, puffs, gfx });
    this.burst(x, y, 0x84cc16, 12);
    this.burst(x, y, 0xf59e0b, 6);
  }

  launchMissile(x: number, y: number, target: Bird) {
    const img = this.add.image(x, y, 'homing_missile').setDepth(20).setScale(1.2).setInteractive({ useHandCursor: true });
    const m: Missile = { img, target, speed: 135, destroyed: false };
    img.on('pointerdown', () => this.interceptMissile(m));
    this.missiles.push(m);
    this.burst(x, y, 0xff5722, 10);
    this.burst(x, y, 0xffd54f, 8);
    playWeaponSound(0);
  }

  interceptMissile(m: Missile) {
    if (m.destroyed) return;
    m.destroyed = true;
    playMissileExplosionSound();
    const mx = m.img.x;
    const my = m.img.y;
    m.img.destroy();
    this.missiles = this.missiles.filter((o) => o !== m);
    this.burst(mx, my, 0xff5722, 22);
    this.burst(mx, my, 0xffd54f, 18);
    this.cameras.main.shake(160, 0.005);
    this.floatText(mx, my - 20, '💥 INTERCEPTED! +50c', '#ffd54f', '#78350f');
    this.coins += 50;
    this.refreshUi();
    playWeaponSound(1);
    this.toast('Direct intercept! Saved your bird +50 coins!');
  }

  burst(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, 'spark').setTint(color).setDepth(30).setScale(0.6);
      const a = Math.random() * Math.PI * 2;
      const r = 20 + Math.random() * 25;
      this.tweens.add({ targets: s, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, alpha: 0, scale: 0.1, duration: 500, onComplete: () => s.destroy() });
    }
  }

  // ---------- win / lose ----------
  private overlay(title: string, lines: string[], color: string) {
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.55).setDepth(70);
    const panel = this.add.graphics().setDepth(71);
    panel.fillStyle(0x5b3a21, 1);
    panel.fillRoundedRect(W / 2 - 330, 170, 660, 360, 24);
    panel.lineStyle(5, 0x8a5a33, 1);
    panel.strokeRoundedRect(W / 2 - 330, 170, 660, 360, 24);
    this.add.text(W / 2, 230, title, { fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color, stroke: '#3a2412', strokeThickness: 8 }).setOrigin(0.5).setDepth(72);
    lines.forEach((l, i) => this.add.text(W / 2, 300 + i * 36, l, { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffffff', align: 'center' }).setOrigin(0.5).setDepth(72));
    return shade;
  }

  private bigButton(label: string, y: number, onClick: () => void) {
    const btn = this.add.container(W / 2, y).setDepth(72);
    const g = this.add.graphics();
    g.fillStyle(0x2a6b25, 1);
    g.fillRoundedRect(-120, -22, 240, 64, 18);
    g.fillStyle(0x58c552, 1);
    g.fillRoundedRect(-120, -28, 240, 64, 18);
    btn.add([g, this.add.text(0, 4, label, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#fff', stroke: '#2a6b25', strokeThickness: 5 }).setOrigin(0.5)]);
    btn.setSize(240, 64).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      playButtonClickSound();
      onClick();
    });
  }

  private playEggPurchaseCelebration(pieceNum: number) {
    const eggShop = this.shops.find((s) => s.title.text === 'Egg');
    const ex = eggShop ? eggShop.btn.c.x : W - 200;
    const ey = eggShop ? eggShop.btn.c.y : 676;

    // 1. Energetic Insaniquarium-style Egg Card Shake & Scale Pop!
    if (eggShop?.btn.c?.scene) {
      const card = eggShop.btn.c;
      this.tweens.killTweensOf(card);
      card.setScale(1);
      card.setRotation(0);
      this.tweens.add({
        targets: card,
        scaleX: pieceNum >= 3 ? 1.24 : 1.15,
        scaleY: pieceNum >= 3 ? 1.24 : 1.15,
        duration: 110,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: card,
        rotation: { from: -0.14, to: 0.14 },
        duration: 65,
        yoyo: true,
        repeat: pieceNum >= 3 ? 5 : 3,
        onComplete: () => card.setRotation(0),
      });
    }

    // 2. Expanding Golden Shockwave Halo around the Egg Card
    const ring = this.add
      .circle(ex, ey, 22, 0x000000, 0)
      .setStrokeStyle(4, pieceNum >= 3 ? 0xfef08a : 0xfbbf24, 0.95)
      .setDepth(72);
    this.tweens.add({
      targets: ring,
      scale: pieceNum >= 3 ? 3.8 : 2.6,
      alpha: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // 3. Fountain of 3D Golden Feathers & Shimmering Shell Sparkles!
    const count = pieceNum >= 3 ? 20 : 12;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const dist = 55 + Math.random() * (pieceNum >= 3 ? 130 : 85);
      const isFeather = i % 3 === 0 && this.textures.exists('feather_gold');
      const pObj = isFeather
        ? this.add.image(ex, ey - 10, 'feather_gold').setScale(0.58).setDepth(73)
        : this.add.circle(ex, ey - 10, 3.5 + Math.random() * 2.5, i % 2 === 0 ? 0xfde047 : 0xffffff, 0.95).setDepth(73);
      this.tweens.add({
        targets: pObj,
        x: ex + Math.cos(ang) * dist,
        y: ey + Math.sin(ang) * dist - 20,
        rotation: (Math.random() - 0.5) * 3.5,
        scale: 0.1,
        alpha: 0,
        duration: 520 + Math.random() * 240,
        ease: 'Cubic.easeOut',
        onComplete: () => pObj.destroy(),
      });
    }
  }

  private renderSanctuaryVictoryModal(opts: {
    badge: string;
    title: string;
    subtitle: string;
    showcaseKey: string;
    companionName?: string;
    companionRole?: string;
    companionDesc?: string;
    gemBonus: number;
    primaryLabel: string;
    onPrimary: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
  }) {
    this.clearActiveTutorial(true);
    this.victoryShowcase3D?.destroy();
    this.victoryShowcase3D = undefined;

    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x060b14, 0.78).setDepth(160).setInteractive();
    const root = this.add.container(W / 2, H / 2).setDepth(162);
    root.setScale(0.88);
    root.setAlpha(0);
    this.tweens.add({
      targets: root,
      scale: 1,
      alpha: 1,
      duration: 320,
      ease: 'Back.easeOut',
    });

    // Rotating Golden Sunburst Rays behind the Victory Card
    const rays = this.add.graphics().setDepth(161);
    rays.setPosition(W / 2, H / 2 - 40);
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2;
      const a1 = a0 + 0.13;
      rays.fillStyle(0xfbbf24, 0.11);
      rays.beginPath();
      rays.moveTo(0, 0);
      rays.lineTo(Math.cos(a0) * 430, Math.sin(a0) * 430);
      rays.lineTo(Math.cos(a1) * 430, Math.sin(a1) * 430);
      rays.closePath();
      rays.fillPath();
    }
    this.tweens.add({
      targets: rays,
      rotation: Math.PI * 2,
      duration: 24000,
      repeat: -1,
    });

    const cardW = 760;
    const cardH = 476;
    const g = this.add.graphics();
    // Drop shadow
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(-cardW / 2 + 6, -cardH / 2 + 10, cardW, cardH, 24);
    // Rich woodland mahogany & dark slate frame
    g.fillStyle(0x1e1b18, 0.97);
    g.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
    g.fillStyle(0x0f172a, 0.95);
    g.fillRoundedRect(-cardW / 2 + 10, -cardH / 2 + 10, cardW - 20, cardH - 20, 18);
    g.lineStyle(3.5, 0xf59e0b, 1);
    g.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
    g.lineStyle(1.5, 0xfde68a, 0.45);
    g.strokeRoundedRect(-cardW / 2 + 10, -cardH / 2 + 10, cardW - 20, cardH - 20, 18);

    // Top Ribbon Crest
    g.fillStyle(0x78350f, 1);
    g.fillRoundedRect(-170, -cardH / 2 - 18, 340, 36, 18);
    g.lineStyle(2, 0xfde047, 1);
    g.strokeRoundedRect(-170, -cardH / 2 - 18, 340, 36, 18);
    root.add(g);

    const badgeTxt = this.add
      .text(0, -cardH / 2, opts.badge, {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fef08a',
        letterSpacing: 1.2,
      })
      .setOrigin(0.5);

    const titleTxt = this.add
      .text(0, -cardH / 2 + 48, opts.title, {
        fontFamily: FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#451a03',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const subTxt = this.add
      .text(0, -cardH / 2 + 82, opts.subtitle, {
        fontFamily: FONT,
        fontSize: '14.5px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);
    root.add([badgeTxt, titleTxt, subTxt]);

    // Center Showcase Area: Left 3D Live Companion Pedestal + Right Companion Dossier & Stage Stats
    const leftX = -195;
    const centerY = -8;
    const podG = this.add.graphics();
    podG.fillStyle(0x1e293b, 0.9);
    podG.fillRoundedRect(leftX - 132, centerY - 102, 264, 204, 16);
    podG.lineStyle(2, 0x38bdf8, 0.7);
    podG.strokeRoundedRect(leftX - 132, centerY - 102, 264, 204, 16);
    root.add(podG);

    // Mount live rotating 3D PetShowcase3D!
    const showcase = new PetShowcase3D(this, W / 2 + leftX, H / 2 + centerY - 4, 248, 186, 166);
    showcase.setPet(opts.showcaseKey, false);
    showcase.update(0.03);
    this.victoryShowcase3D = showcase;

    // Right Dossier Box
    const rightX = -32;
    const rightW = 372;
    const infoG = this.add.graphics();
    infoG.fillStyle(0x172033, 0.92);
    infoG.fillRoundedRect(rightX, centerY - 102, rightW, 132, 14);
    infoG.lineStyle(1.5, 0xfbbf24, 0.65);
    infoG.strokeRoundedRect(rightX, centerY - 102, rightW, 132, 14);
    root.add(infoG);

    if (opts.companionName) {
      const rescueTag = this.add.text(rightX + 18, centerY - 88, '✨ NEW COMPANION RESCUED!', {
        fontFamily: FONT,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#4ade80',
      });
      const pName = this.add.text(rightX + 18, centerY - 66, `${opts.companionName} — ${opts.companionRole ?? 'Ally'}`, {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffffff',
      });
      const pDesc = this.add.text(rightX + 18, centerY - 36, `“${opts.companionDesc ?? ''}”`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#e2e8f0',
        wordWrap: { width: rightW - 36 },
        lineSpacing: 3,
      });
      root.add([rescueTag, pName, pDesc]);
    } else {
      const clearTag = this.add.text(rightX + 18, centerY - 82, '🌟 SANCTUARY FLOCK THRIVING!', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#4ade80',
      });
      const clearDesc = this.add.text(
        rightX + 18,
        centerY - 52,
        'All 3 Sanctuary Egg pieces were assembled! Your rescued flock is ready to journey deeper into the canopy.',
        {
          fontFamily: FONT,
          fontSize: '13.5px',
          color: '#e2e8f0',
          wordWrap: { width: rightW - 36 },
          lineSpacing: 4,
        }
      );
      root.add([clearTag, clearDesc]);
    }

    // Stats Ribbon (Time • Flock • Feathers • Gem Bonus)
    const mins = Math.floor(this.stagePlayTime / 60);
    const secs = Math.floor(this.stagePlayTime % 60)
      .toString()
      .padStart(2, '0');
    const livingFlock = this.birds.filter((b) => !b.dead).length;
    const statsPills: [string, string, string][] = [
      ['⏱️ TIME', `${mins}:${secs}`, '#cbd5e1'],
      ['🕊️ FLOCK', `${livingFlock}`, '#86efac'],
      ['🪶 BANK', `${this.coins}`, '#fde047'],
      ['💎 REWARD', `+${opts.gemBonus} Gems`, '#38bdf8'],
    ];
    const pillW = (rightW - 18) / 4;
    statsPills.forEach(([lbl, val, col], idx) => {
      const px = rightX + idx * (pillW + 6);
      const py = centerY + 42;
      const pg = this.add.graphics();
      pg.fillStyle(0x0f172a, 0.95);
      pg.fillRoundedRect(px, py, pillW, 58, 10);
      pg.lineStyle(1, 0x334155, 0.9);
      pg.strokeRoundedRect(px, py, pillW, 58, 10);
      const lt = this.add
        .text(px + pillW / 2, py + 16, lbl, {
          fontFamily: FONT,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#94a3b8',
        })
        .setOrigin(0.5);
      const vt = this.add
        .text(px + pillW / 2, py + 38, val, {
          fontFamily: FONT,
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: col,
        })
        .setOrigin(0.5);
      root.add([pg, lt, vt]);
    });

    // Action Buttons Row
    const cleanupAndRun = (fn: () => void) => {
      playButtonClickSound();
      this.victoryShowcase3D?.destroy();
      this.victoryShowcase3D = undefined;
      rays.destroy();
      dim.destroy();
      root.destroy();
      fn();
    };

    const makeActionBtn = (bx: number, by: number, bw: number, bh: number, label: string, primary: boolean, onClick: () => void) => {
      const bc = this.add.container(bx, by);
      const bgBtn = this.add.graphics();
      bgBtn.fillStyle(primary ? 0x16a34a : 0x334155, 1);
      bgBtn.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);
      bgBtn.lineStyle(2.5, primary ? 0x86efac : 0x94a3b8, 1);
      bgBtn.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);
      const bt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: primary ? '20px' : '16px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: primary ? '#052e16' : '#0f172a',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      bc.add([bgBtn, bt]);
      bc.setSize(bw, bh).setInteractive({ useHandCursor: true });
      bc.on('pointerover', () => this.tweens.add({ targets: bc, scale: 1.05, duration: 100 }));
      bc.on('pointerout', () => this.tweens.add({ targets: bc, scale: 1.0, duration: 100 }));
      bc.on('pointerdown', () => cleanupAndRun(onClick));
      root.add(bc);
    };

    if (opts.secondaryLabel && opts.onSecondary) {
      makeActionBtn(-105, cardH / 2 - 54, 250, 54, opts.primaryLabel, true, opts.onPrimary);
      makeActionBtn(145, cardH / 2 - 54, 190, 54, opts.secondaryLabel, false, opts.onSecondary);
    } else {
      makeActionBtn(0, cardH / 2 - 54, 280, 56, opts.primaryLabel, true, opts.onPrimary);
    }
  }

  private win() {
    if (this.sandbox || this.testSandbox) return;
    this.ended = true;
    playStageClearFanfare();
    if (this.timeTrial) {
      this.endTimeTrial();
      return;
    }

    if (this.level === 5) unlockAchievement('world1_clear', this);
    if (this.level === 10) unlockAchievement('world2_clear', this);
    if (this.level === 15) unlockAchievement('world3_clear', this);
    if (this.level === 20) unlockAchievement('world4_clear', this);

    const sv = loadSave();
    const nextLevel = Math.max(sv.level, this.level + 1);
    const ws = getWorldAndStage(this.level);
    const gemBonus = ws.isLastStageOfWorld ? 15 : 5;
    patchSave({ level: nextLevel, gems: this.gems + gemBonus });
    this.gems += gemBonus;

    const pet = PETS[this.level - 1];

    this.time.delayedCall(380, () => {
      AviaryScene.suspendedGame = undefined;
      patchSave({ suspendedSession: undefined });
      this.renderSanctuaryVictoryModal({
        badge: ws.isLastStageOfWorld ? `★ WORLD ${ws.worldId} CONQUERED ★` : `★ ${ws.label.toUpperCase()} CLEARED ★`,
        title: ws.isLastStageOfWorld ? `World ${ws.worldId} Complete!` : `${ws.label}: ${ws.stage.name}`,
        subtitle: pet
          ? `Sanctuary Egg hatched! A loyal new companion joins your expedition.`
          : `All 3 Sanctuary Egg pieces assembled! Onward to ${ws.world.name} Stage ${ws.stageNum + 1}.`,
        showcaseKey: pet ? pet.key : 'robin',
        companionName: pet?.name,
        companionRole: pet?.role,
        companionDesc: pet?.desc,
        gemBonus,
        primaryLabel: ws.isLastStageOfWorld ? 'NEXT WORLD ▶' : 'NEXT STAGE ▶',
        onPrimary: () => this.scene.start('Menu', { level: this.level + 1 }),
        secondaryLabel: 'MAIN MENU',
        onSecondary: () => this.scene.start('Menu'),
      });
    });
  }

  winWorld5FinalBoss() {
    this.ended = true;
    playStageClearFanfare();

    unlockAchievement('world3_clear', this);
    unlockAchievement('world4_clear', this);
    unlockAchievement('master_keeper', this);

    const sv = loadSave();
    const nextLevel = Math.max(sv.level, 22);
    const gemBonus = 100;
    patchSave({ level: nextLevel, gems: this.gems + gemBonus });
    this.gems += gemBonus;

    this.time.delayedCall(550, () => {
      AviaryScene.suspendedGame = undefined;
      patchSave({ suspendedSession: undefined });
      this.renderSanctuaryVictoryModal({
        badge: '👑 GRAND FINALE CONQUERED',
        title: 'TITANORAPTOR VANQUISHED!',
        subtitle: 'All companions fought heroically side-by-side — you are Master of the Aviary!',
        showcaseKey: 'phoenix_chick',
        companionName: 'Master of the Sanctuary',
        companionRole: 'All 5 Worlds Cleared',
        companionDesc: 'The prehistoric apex predator slumbers once more, and the skies are forever safe.',
        gemBonus,
        primaryLabel: 'RETURN TO MENU ▶',
        onPrimary: () => this.scene.start('Menu', { level: 17 }),
      });
    });
  }

  private getRoguelikeWaveEnemies(floor: number, extra = 0): WaveEnemy[] {
    const scaleHp = (base: number) => Math.round(base * (1 + (floor - 1) * 0.14));
    const list: WaveEnemy[] = [];
    if (floor % 5 === 0) {
      const bossKind = floor % 10 === 0 ? 'wyvern' : 'bat';
      list.push({
        kind: bossKind,
        hp: scaleHp(bossKind === 'wyvern' ? 110 : 95),
        label: floor % 10 === 0 ? `👑 Floor ${floor} Apex Wyvern` : `👑 Floor ${floor} Vampire King`,
      });
      list.push({ kind: 'crow', hp: scaleHp(22), label: `Floor ${floor} Crow` });
    } else {
      const pool: PredatorKind[] = floor <= 2 ? ['bat', 'crow'] : floor <= 4 ? ['bat', 'crow', 'hawk', 'cat'] : ['hawk', 'cat', 'snake', 'spider', 'weasel'];
      const count = Math.min(4, 1 + Math.floor(floor / 2));
      for (let i = 0; i < count; i++) {
        const kind = pool[Math.floor(Math.random() * pool.length)];
        const baseHp = kind === 'spider' ? 42 : kind === 'hawk' ? 28 : kind === 'snake' ? 26 : 18;
        list.push({ kind, hp: scaleHp(baseHp), label: `Floor ${floor} ${kind}` });
      }
    }
    for (let i = 0; i < extra; i++) {
      list.push({ kind: 'bat', hp: scaleHp(20), label: '💎 Greed Stalker' });
    }
    return list;
  }

  private openRoguelikeDraft() {
    if (!this.roguelikeState || this.roguelikeState.draftOpen || this.ended) return;
    const rs = this.roguelikeState;
    rs.draftOpen = true;
    this.modal = true;
    playStageClearFanfare();

    // Auto-collect any remaining coins on the field
    for (const c of this.coinList) {
      if (!c.collected && c.img?.active) this.collectCoin(c);
    }

    const choices = pickRelicChoices(rs, 3);
    const items: Phaser.GameObjects.GameObject[] = [];
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x090d16, 0.78).setDepth(140).setInteractive();
    items.push(dim);

    const title = this.add
      .text(W / 2, 110, `⚔️ FLOOR ${rs.floor} CLEARED! CHOOSE A RELIC`, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#451a03',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(142);
    const sub = this.add
      .text(W / 2, 148, `Draft 1 blessing for Floor ${rs.floor + 1} • ${rs.relics.length} Relics Active`, {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5)
      .setDepth(142);
    items.push(title, sub);

    const rarityColors: Record<string, { border: number; badge: string }> = {
      Common: { border: 0x38bdf8, badge: '#38bdf8' },
      Rare: { border: 0xa855f7, badge: '#c084fc' },
      Mythic: { border: 0xf59e0b, badge: '#fbbf24' },
      Cursed: { border: 0xef4444, badge: '#f87171' },
    };

    const cardW = 280;
    const cardH = 330;
    const gap = 36;
    const startX = W / 2 - (cardW + gap);

    const pickRelic = (relic: RelicDef) => {
      playButtonClickSound();
      rs.relics.push(relic.id);
      relic.apply(rs, {
        addCoins: (amt) => {
          this.coins += amt;
        },
        spawnBirds: (count, stage = 1) => {
          for (let i = 0; i < count; i++) {
            this.birds.push(new Bird(this, Phaser.Math.Between(180, W - 180), Phaser.Math.Between(170, 320), stage));
          }
        },
        recruitRandomPet: () => {
          const available = PETS.map((p) => p.key).filter((k) => !this.petKeys.includes(k));
          if (available.length === 0) return null;
          const pick = available[Math.floor(Math.random() * available.length)];
          this.petKeys.push(pick);
          this.pets.push(new Pet(this, pick));
          return pick;
        },
        buffAllPetsHp: (bonusMaxHp) => {
          for (const p of this.pets) {
            p.maxHp += bonusMaxHp;
            p.hp = p.maxHp;
            p.fainted = false;
            p.stunTimer = 0;
            p.img?.clearTint();
            p.syncHpBar();
          }
        },
        healAllFlock: () => {
          for (const b of this.birds) {
            if (!b.dead) b.fullness = 100;
          }
          for (const p of this.pets) {
            p.hp = p.maxHp;
            p.fainted = false;
            p.stunTimer = 0;
            p.img?.clearTint();
            p.syncHpBar();
          }
        },
      });

      items.forEach((o) => o.destroy());
      rs.draftOpen = false;
      this.modal = false;
      rs.floor += 1;
      saveBestRoguelikeFloor(rs.floor);
      rs.floorTimer = rs.floor % 5 === 0 ? 50 : 40;
      this.waveTimer = 7.5;
      this.toast(`${relic.icon} ${relic.name} acquired! Entering Floor ${rs.floor}!`);
      this.refreshUi();
    };

    choices.forEach((relic, idx) => {
      const cx = startX + idx * (cardW + gap);
      const cy = 365;
      const rc = rarityColors[relic.rarity] ?? rarityColors.Common;
      const card = this.add.container(cx, cy).setDepth(143);
      const bg = this.add.graphics();
      bg.fillStyle(0x1e293b, 0.96);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
      bg.lineStyle(3, rc.border, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);

      const rarTxt = this.add
        .text(0, -cardH / 2 + 26, relic.rarity.toUpperCase(), {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: rc.badge,
        })
        .setOrigin(0.5);
      const iconTxt = this.add.text(0, -60, relic.icon, { fontSize: '56px' }).setOrigin(0.5);
      const nameTxt = this.add
        .text(0, 12, relic.name, {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5);
      const descTxt = this.add
        .text(0, 72, relic.desc, {
          fontFamily: FONT,
          fontSize: '15px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: cardW - 36 },
        })
        .setOrigin(0.5);
      const chooseTxt = this.add
        .text(0, cardH / 2 - 28, 'CLICK TO DRAFT', {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0.5);

      card.add([bg, rarTxt, iconTxt, nameTxt, descTxt, chooseTxt]);
      card.setSize(cardW, cardH).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => this.tweens.add({ targets: card, scale: 1.05, duration: 100 }));
      card.on('pointerout', () => this.tweens.add({ targets: card, scale: 1.0, duration: 100 }));
      card.on('pointerdown', () => pickRelic(relic));
      items.push(card);
    });
  }

  private lose(customLines?: string[]) {
    if (this.sandbox || this.testSandbox) return;
    this.ended = true;
    AviaryScene.suspendedGame = undefined;
    patchSave({ suspendedSession: undefined });
    if (this.roguelike && this.roguelikeState) {
      const rs = this.roguelikeState;
      const best = saveBestRoguelikeFloor(rs.floor);
      this.time.delayedCall(600, () => {
        this.overlay(
          `💀 Roguelike Run Over (Floor ${rs.floor})`,
          [
            `Best Floor: ${best}  •  Predators Slain: ${rs.predatorsSlain}`,
            `Relics Collected: ${rs.relics.length}  •  Coins: ${this.coins}`,
          ],
          '#fb7185'
        );
        this.bigButton('🎲 NEW RUN', 460, () => this.scene.restart({ roguelike: true }));
      });
      return;
    }
    this.time.delayedCall(800, () => {
      this.clearActiveTutorial(true);
      this.overlay('Game Over', customLines ?? ['All of your birds are gone.', 'Keep them fed and chase off predators!'], '#ff8a80');
      this.bigButton('TRY AGAIN', 436, () => {
        if (this.challengeId) {
          this.scene.restart({ challengeId: this.challengeId, pets: this.petKeys });
        } else {
          const sv = loadSave();
          const unlocked = getUnlockedPets(sv.level);
          if (unlocked.length === 0) {
            this.scene.restart({ ...this.initData, level: this.level, pets: [] });
          } else {
            this.openStagePetSelectionModal((newPets) => {
              this.scene.restart({
                ...this.initData,
                level: this.level,
                pets: newPets,
                restoredCoins: undefined,
                restoredWeapon: undefined,
                restoredEggs: undefined,
                restoredBirds: undefined,
                restoredBirdCount: undefined,
                promptResume: false,
              });
            });
          }
        }
      });
      this.bigButton('MAIN MENU', 502, () => {
        this.scene.start('Menu', this.challengeId ? { view: 'challenges' } : undefined);
      });
    });
  }

  private openLogbookModal() {
    this.modal = true;
    new LogbookUI(this, {
      onClose: () => {
        this.modal = false;
      },
      isModal: true,
    });
  }

  private closePauseModal() {
    if (this.pauseModalContainer) {
      this.pauseModalContainer.destroy();
      this.pauseModalContainer = undefined;
    }
    this.modal = false;
    this.gamePaused = false;
  }

  private openPauseModal(isReturn = false) {
    if (this.ended) return;
    if (this.pauseModalContainer) {
      this.pauseModalContainer.destroy();
      this.pauseModalContainer = undefined;
    }

    this.modal = true;
    this.gamePaused = true;

    const ws = getWorldAndStage(this.level);
    const livingBirds = this.birds.filter((b) => !b.dead).length;

    const container = this.add.container(0, 0).setDepth(80);
    this.pauseModalContainer = container;

    // Dark backdrop overlay (blocks clicks to game elements behind)
    const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.68).setInteractive();
    container.add(bg);

    // Dialog Card
    const cardW = 460;
    const cardH = 490;
    const cardX = W / 2;
    const cardY = H / 2;

    const panel = this.add.graphics();
    // Shadow
    panel.fillStyle(0x000000, 0.45);
    panel.fillRoundedRect(cardX - cardW / 2 + 6, cardY - cardH / 2 + 8, cardW, cardH, 24);
    // Outer Border & Wood Fill
    panel.fillStyle(0x27170c, 0.98);
    panel.fillRoundedRect(cardX - cardW / 2, cardY - cardH / 2, cardW, cardH, 24);
    panel.lineStyle(4, 0xffa726, 1);
    panel.strokeRoundedRect(cardX - cardW / 2, cardY - cardH / 2, cardW, cardH, 24);
    // Inner bevel
    panel.lineStyle(1.5, 0x5a341a, 0.8);
    panel.strokeRoundedRect(cardX - cardW / 2 + 8, cardY - cardH / 2 + 8, cardW - 16, cardH - 16, 18);
    container.add(panel);

    // Title banner
    const titleText = isReturn ? 'WELCOME BACK!' : 'GAME PAUSED';
    const title = this.add
      .text(cardX, cardY - cardH / 2 + 42, titleText, {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffd54f',
        stroke: '#3e1e07',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    container.add(title);

    // Subtitle & Stage Name
    const stageDesc = this.sandbox
      ? 'Sanctuary Aviary'
      : this.timeTrial
      ? 'Time Trial Challenge'
      : this.challengeId === 'night_bats'
      ? '🦇 Challenge: Night of the Bats'
      : this.challengeId === 'predator_onslaught'
      ? '⚡ Challenge: Predator Onslaught'
      : this.challengeId === 'royal_hatchling'
      ? '👑 Challenge: The Royal Hatchling'
      : this.challengeId === 'apex_havoc'
      ? '🦅 Challenge: Apex Havoc'
      : this.challengeId === 'boss_rush'
      ? '⚔️ Challenge: Predator Gauntlet'
      : `${ws.label} • ${ws.stage.name}`;
    const subtitle = this.add
      .text(cardX, cardY - cardH / 2 + 75, stageDesc, {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    container.add(subtitle);

    // Status pill
    const statPill = this.add.graphics();
    statPill.fillStyle(0x1a0f08, 0.8);
    statPill.fillRoundedRect(cardX - 175, cardY - cardH / 2 + 96, 350, 30, 15);
    statPill.lineStyle(1, 0x8d5c34, 0.6);
    statPill.strokeRoundedRect(cardX - 175, cardY - cardH / 2 + 96, 350, 30, 15);
    container.add(statPill);

    const statTextStr = this.sandbox
      ? `🐦 ${livingBirds} Birds  •  💎 ${this.gems} Gems`
      : this.timeTrial
      ? `⏱️ ${Math.floor(this.timeTrialTime)}s Remaining  •  🪙 ${this.coins} Coins`
      : this.challengeId === 'night_bats'
      ? `🦇 Wave ${Math.min(4, this.waveIndex + 1)}/4  •  Defeat Bat King!`
      : this.challengeId === 'predator_onslaught'
      ? `⚡ Wave ${Math.min(5, this.waveIndex + 1)}/5  •  Survive Onslaught!`
      : this.challengeId === 'royal_hatchling'
      ? `👑 Royal Heir Wave ${Math.min(4, this.waveIndex + 1)}/4  •  Keep Heir Safe!`
      : this.challengeId === 'apex_havoc'
      ? `🦅 Apex Colony  •  🪙 ${this.coins}/3500c Crown Egg Goal`
      : this.challengeId === 'boss_rush'
      ? `⚔️ Boss Encounter ${Math.min(4, this.waveIndex + 1)}/4  •  Fight to the Death!`
      : `🐦 ${livingBirds} Birds Alive  •  🪙 ${this.coins} Coins  •  🥚 ${this.eggs}/3 Eggs`;
    const statText = this.add
      .text(cardX, cardY - cardH / 2 + 111, statTextStr, {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fed7aa',
      })
      .setOrigin(0.5);
    container.add(statText);

    // Helper button factory
    const makeBtn = (
      yOffset: number,
      label: string,
      color: number,
      borderColor: number,
      textColor: string,
      onClick: () => void
    ) => {
      const btn = this.add.container(cardX, cardY + yOffset);
      const bg = this.add.graphics();
      const bw = 330;
      const bh = 46;

      bg.fillStyle(0x000000, 0.35);
      bg.fillRoundedRect(-bw / 2 + 2, -bh / 2 + 3, bw, bh, 14);
      bg.fillStyle(color, 1);
      bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);
      bg.lineStyle(2.5, borderColor, 1);
      bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 14);

      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: textColor,
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      btn.add([bg, txt]);
      btn.setSize(bw, bh).setInteractive({ useHandCursor: true });
      btn.on('pointerover', () => {
        this.tweens.add({ targets: btn, scale: 1.03, duration: 80 });
      });
      btn.on('pointerout', () => {
        this.tweens.add({ targets: btn, scale: 1.0, duration: 80 });
      });
      btn.on('pointerdown', onClick);
      container.add(btn);
      return btn;
    };

    // Button 1: RESUME LEVEL (Primary Green)
    makeBtn(-60, '▶   RESUME LEVEL', 0x166534, 0x22c55e, '#f0fdf4', () => {
      this.closePauseModal();
      this.floatText(W / 2, H / 2 - 80, 'GAME RESUMED ▶', '#4ade80', '#14532d');
    });

    // Button 2: LEVEL DESIGNER (Sky Blue & Royal Indigo)
    makeBtn(-5, '🎨   LEVEL DESIGNER', 0x1e3a8a, 0x38bdf8, '#f0f9ff', () => {
      this.closePauseModal();
      this.levelDesigner.open();
    });

    // Button 3: RESTART LEVEL (Amber / Orange)
    const restartLabel = this.sandbox ? '🎨   SELECT WALLPAPER' : '🔄   RESTART LEVEL';
    makeBtn(50, restartLabel, 0x9a3412, 0xf97316, '#fff7ed', () => {
      this.closePauseModal();
      if (this.sandbox) {
        this.openThemesModal();
      } else if (this.challengeId) {
        this.scene.restart({ challengeId: this.challengeId, pets: this.petKeys });
      } else {
        const sv = loadSave();
        const unlocked = getUnlockedPets(sv.level);
        if (unlocked.length === 0) {
          AviaryScene.suspendedGame = undefined;
          patchSave({ suspendedSession: undefined });
          this.scene.restart({
            ...this.initData,
            level: this.level,
            pets: [],
            restoredCoins: undefined,
            restoredWeapon: undefined,
            restoredEggs: undefined,
            restoredBirds: undefined,
            restoredBirdCount: undefined,
            promptResume: false,
          });
        } else {
          this.openStagePetSelectionModal((newPets) => {
            AviaryScene.suspendedGame = undefined;
            patchSave({ suspendedSession: undefined });
            this.scene.restart({
              ...this.initData,
              level: this.level,
              pets: newPets,
              restoredCoins: undefined,
              restoredWeapon: undefined,
              restoredEggs: undefined,
              restoredBirds: undefined,
              restoredBirdCount: undefined,
              promptResume: false,
            });
          });
        }
      }
    });

    // Button 4: FIELD LOGBOOK (Purple / Mahogany)
    makeBtn(105, '📖   FIELD LOGBOOK', 0x581c87, 0xa855f7, '#faf5ff', () => {
      this.closePauseModal();
      this.openLogbookModal();
    });

    // Button 5: RETURN TO MAIN MENU (Slate Navy)
    makeBtn(160, '🏕️   MAIN MENU (PAUSE)', 0x1e293b, 0x64748b, '#f8fafc', () => {
      this.closePauseModal();
      this.goToMenu();
    });
  }

  saveCampaignSession() {
    if (this.sandbox || this.timeTrial || this.challengeId || this.ended) return;
    const ws = getWorldAndStage(this.level);
    if (ws.worldId === 5) return;
    const livingBirds: SavedBird[] = this.birds
      .filter((b) => !b.dead)
      .map((b) => ({
        stage: b.stage,
        units: b.units,
        mama: b.isBreeder,
        rare: b.rare,
        species: b.species.key,
      }));
    if (livingBirds.length === 0) return;
    patchSave({
      suspendedSession: {
        level: this.level,
        coins: this.coins,
        weapon: this.weapon,
        eggs: this.eggs,
        quality: this.quality,
        maxFood: this.maxFood,
        petKeys: [...this.petKeys],
        birdCount: livingBirds.length,
        birds: livingBirds,
        stageName: ws.stage.name,
        label: ws.label,
      },
    });
  }

  goToMenu() {
    if (this.sandbox) {
      this.saveSandbox();
    }
    const ws = getWorldAndStage(this.level);
    if (ws.worldId === 5) {
      AviaryScene.suspendedGame = undefined;
      patchSave({ suspendedSession: undefined });
      this.scene.start('Menu', { level: this.level });
      return;
    }
    const livingBirds: SavedBird[] = this.birds
      .filter((b) => !b.dead)
      .map((b) => ({
        stage: b.stage,
        units: b.units,
        mama: b.isBreeder,
        rare: b.rare,
        species: b.species.key,
      }));
    AviaryScene.suspendedGame = {
      mode: this.sandbox ? 'sandbox' : this.timeTrial ? 'timeTrial' : this.challengeId ? 'challenge' : 'campaign',
      level: this.level,
      coins: this.coins,
      gems: this.gems,
      weapon: this.weapon,
      eggs: this.eggs,
      quality: this.quality,
      maxFood: this.maxFood,
      petKeys: [...this.petKeys],
      birds: livingBirds,
      timeTrialTime: this.timeTrialTime,
      challengeId: this.challengeId,
      flockCount: livingBirds.length,
      label: this.sandbox
        ? 'My Aviary'
        : this.timeTrial
        ? 'Time Trial'
        : this.challengeId === 'predator_onslaught'
        ? 'Predator Onslaught'
        : this.challengeId === 'night_bats'
        ? 'Night of Bats'
        : this.challengeId === 'royal_hatchling'
        ? 'The Royal Hatchling'
        : this.challengeId === 'apex_havoc'
        ? 'Apex Havoc'
        : this.challengeId === 'boss_rush'
        ? 'Predator Gauntlet'
        : ws.label,
      stageName: this.sandbox ? 'Sanctuary' : this.timeTrial ? 'Score Attack' : this.challengeId ? 'Special Trial' : ws.stage.name,
    };
    this.gamePaused = true;
    this.modal = false;

    // Save suspended campaign session persistently in localStorage
    if (!this.sandbox && !this.timeTrial && !this.challengeId) {
      this.saveCampaignSession();
    }

    this.scene.stop('Aviary');
    this.scene.start('Menu', { view: 'main_menu' });
  }

  winNightChallenge() {
    this.ended = true;
    unlockAchievement('bat_challenge_clear', this);
    const sv = loadSave();
    const ch = sv.challenges || {};
    ch['night_bats'] = 'completed';
    const bonusGems = 35;
    patchSave({ challenges: ch, gems: (sv.gems || 0) + bonusGems });
    this.gems = (sv.gems || 0) + bonusGems;

    this.time.delayedCall(500, () => {
      this.overlay(
        '🦇 NIGHT SURVIVED! 🌙',
        [
          'The Vampire Bat King has been vanquished!',
          'Your flock survived the deep midnight swarm!',
          `Challenge Reward: +${bonusGems} Gems!`,
          '🏆 Unlocked Trophy: Nocturnal Navigator',
        ],
        '#c084fc'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ challengeId: 'night_bats' }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x3b0764, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0x7e22ce, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  winPredatorOnslaught() {
    this.ended = true;
    unlockAchievement('predator_challenge_clear', this);
    const sv = loadSave();
    const ch = sv.challenges || {};
    ch['predator_onslaught'] = 'completed';
    const bonusGems = 25;
    patchSave({ challenges: ch, gems: (sv.gems || 0) + bonusGems });
    this.gems = (sv.gems || 0) + bonusGems;

    this.time.delayedCall(500, () => {
      this.overlay(
        '⚡ ONSLAUGHT SURVIVED! 🏆',
        [
          'All 5 predator gauntlet waves vanquished!',
          'Your solitary flock stood ground against the apex raiders!',
          `Challenge Reward: +${bonusGems} Gems!`,
          '🏆 Unlocked Trophy: Endurance Warden',
        ],
        '#f59e0b'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ challengeId: 'predator_onslaught' }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x78350f, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0xb45309, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  winRoyalChallenge() {
    this.ended = true;
    unlockAchievement('royal_hatchling_clear', this);
    const sv = loadSave();
    const ch = sv.challenges || {};
    ch['royal_hatchling'] = 'completed';
    const bonusGems = 30;
    patchSave({ challenges: ch, gems: (sv.gems || 0) + bonusGems });
    this.gems = (sv.gems || 0) + bonusGems;

    this.time.delayedCall(500, () => {
      this.overlay(
        '👑 ROYAL HEIR ASCENDED! 🏆',
        [
          'The Royal Hatchling survived and reached full royal majesty!',
          'Your vigilant guard kept the heir safe from every predator!',
          `Challenge Reward: +${bonusGems} Gems!`,
          '🏆 Unlocked Trophy: Royal Guardian',
        ],
        '#facc15'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ challengeId: 'royal_hatchling', pets: this.petKeys }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x713f12, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0xa16207, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  winApexChallenge() {
    this.ended = true;
    unlockAchievement('apex_havoc_clear', this);
    const sv = loadSave();
    const ch = sv.challenges || {};
    ch['apex_havoc'] = 'completed';
    const bonusGems = 35;
    patchSave({ challenges: ch, gems: (sv.gems || 0) + bonusGems });
    this.gems = (sv.gems || 0) + bonusGems;

    this.time.delayedCall(500, () => {
      this.overlay(
        '🦅 APEX SANCTUARY MASTERED! 🏆',
        [
          'You proved high-tier carnivores can flourish together!',
          'The Golden Apex Egg has been claimed!',
          `Challenge Reward: +${bonusGems} Gems!`,
          '🏆 Unlocked Trophy: Apex Dominator',
        ],
        '#fb923c'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ challengeId: 'apex_havoc', pets: this.petKeys }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x7c2d12, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0xc2410c, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  winBossRushChallenge() {
    this.ended = true;
    unlockAchievement('boss_rush_clear', this);
    const sv = loadSave();
    const ch = sv.challenges || {};
    ch['boss_rush'] = 'completed';
    const bonusGems = 50;
    patchSave({ challenges: ch, gems: (sv.gems || 0) + bonusGems });
    this.gems = (sv.gems || 0) + bonusGems;

    this.time.delayedCall(500, () => {
      this.overlay(
        '⚔️ GAUNTLET CHAMPION! 🏆',
        [
          'All 4 Boss Encounters have been vanquished in sequence!',
          'Weasels, Glutton Chef, Spider & Vampire King brought to heel!',
          `Challenge Reward: +${bonusGems} Gems!`,
          '🏆 Unlocked Trophy: Gauntlet Champion',
        ],
        '#f43f5e'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ challengeId: 'boss_rush', pets: this.petKeys }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x881337, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0xbe123c, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  openStagePetSelectionModal(onConfirm: (pets: string[]) => void, onCancel?: () => void) {
    this.modal = true;
    const sv = loadSave();
    const unlocked = getUnlockedPets(sv.level);
    const chosen = new Set<string>();
    for (const k of this.petKeys) {
      if (unlocked.some((p) => p.key === k) && chosen.size < 3) {
        chosen.add(k);
      }
    }
    if (chosen.size === 0) {
      for (let i = 0; i < Math.min(unlocked.length, 3); i++) {
        chosen.add(unlocked[i].key);
      }
    }

    const { showcase3D, items } = renderStagePetSelectUI(this, {
      mode: 'restart',
      level: this.level,
      maxUnlockedLevel: sv.level,
      chosen,
      depthBase: 150,
      onConfirm: (pets) => {
        this.closeModal();
        onConfirm(pets);
      },
      onCancel: () => {
        this.closeModal();
        onCancel?.();
      },
      toast: (msg) => this.toast(msg),
    });
    this.modalItems.push(...items);
    this.shopHabitat3D = showcase3D;
  }

  private endTimeTrial() {
    this.ended = true;
    AviaryScene.suspendedGame = undefined;
    patchSave({ suspendedSession: undefined });
    const sv = loadSave();
    const stageScores = sv.timeTrialScores || {};
    const currentStageBest = stageScores[this.level] ?? 0;
    const isStageRecord = this.coins > currentStageBest;
    const newStageBest = Math.max(currentStageBest, this.coins);
    stageScores[this.level] = newStageBest;
    const newOverallBest = Math.max(sv.timeTrialHighScore ?? 0, this.coins);
    const gemsAwarded = Math.max(5, Math.floor(this.coins / 100));

    patchSave({
      timeTrialScores: stageScores,
      timeTrialHighScore: newOverallBest,
      gems: (sv.gems || 0) + gemsAwarded,
      level: Math.max(1, sv.level),
    });
    this.gems = (sv.gems || 0) + gemsAwarded;

    if (this.coins >= 1500) {
      unlockAchievement('speed_demon', this);
    }

    const ws = getWorldAndStage(this.level);
    this.time.delayedCall(400, () => {
      this.overlay(
        `⏱️ ${ws.label} Timed - Time's Up!`,
        [
          `Final Score: ${this.coins} Coins`,
          `Stage Record: ${newStageBest} Coins ${isStageRecord ? '🏆 NEW RECORD!' : ''}`,
          `Reward: +${gemsAwarded} Gems!`,
        ],
        '#ffd54f'
      );
      this.bigButton('PLAY AGAIN', 480, () => this.scene.restart({ timeTrial: true, level: this.level }));
      const menuBtn = this.add.container(W / 2, 550).setDepth(73);
      const mg = this.add.graphics();
      mg.fillStyle(0x1f5f8f, 1);
      mg.fillRoundedRect(-120, -10, 240, 50, 16);
      mg.fillStyle(0x3fa7e8, 1);
      mg.fillRoundedRect(-120, -14, 240, 50, 16);
      menuBtn.add([
        mg,
        this.add
          .text(0, 11, 'CHALLENGES', {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: 'bold',
            color: '#fff',
          })
          .setOrigin(0.5),
      ]);
      menuBtn.setSize(240, 50).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', () => this.scene.start('Menu', { view: 'challenges' }));
    });
  }

  // ---------- main loop ----------
  private buildWeaponCursorTextures() {
    for (let tier = 0; tier <= 4; tier++) {
      const key = `weapon_cursor_${tier}`;
      if (this.textures.exists(key)) continue;
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      if (tier === 0) {
        // Wooden Stick
        g.lineStyle(6, 0x78350f, 1);
        g.lineBetween(10, 38, 38, 10);
        g.lineStyle(2, 0xb45309, 1);
        g.lineBetween(12, 36, 36, 12);
        g.fillStyle(0x22c55e, 1);
        g.fillEllipse(34, 14, 10, 5);
      } else if (tier === 1) {
        // Slingshot
        g.lineStyle(5, 0x78350f, 1);
        g.lineBetween(24, 42, 24, 24);
        g.lineBetween(24, 24, 14, 10);
        g.lineBetween(24, 24, 34, 10);
        g.lineStyle(2, 0xfbbf24, 1);
        g.lineBetween(14, 10, 24, 18);
        g.lineBetween(34, 10, 24, 18);
      } else if (tier === 2) {
        // Hunting Bow
        g.lineStyle(4, 0x92400e, 1);
        g.beginPath();
        g.arc(18, 24, 16, -1.1, 1.1, false);
        g.strokePath();
        g.lineStyle(1.5, 0xe2e8f0, 1);
        g.lineBetween(25, 10, 25, 38);
        g.lineStyle(2.5, 0xd97706, 1);
        g.lineBetween(12, 24, 42, 24);
        g.fillStyle(0x94a3b8, 1);
        g.fillTriangle(44, 24, 37, 20, 37, 28);
      } else if (tier === 3) {
        // Rifle Blaster
        g.fillStyle(0x334155, 1);
        g.fillRoundedRect(8, 20, 32, 8, 3);
        g.fillStyle(0x94a3b8, 1);
        g.fillRect(16, 15, 14, 4);
        g.fillStyle(0x78350f, 1);
        g.fillRoundedRect(8, 25, 12, 10, 2);
        g.fillStyle(0xf59e0b, 1);
        g.fillCircle(41, 24, 4);
      } else {
        // Laser Blaster
        g.fillStyle(0x1e293b, 1);
        g.fillRoundedRect(8, 19, 30, 10, 4);
        g.fillStyle(0x06b6d4, 1);
        g.fillRoundedRect(14, 15, 16, 4, 2);
        g.fillStyle(0x67e8f9, 1);
        g.fillCircle(40, 24, 5);
        g.lineStyle(2, 0x22d3ee, 0.7);
        g.strokeCircle(40, 24, 8);
      }
      g.generateTexture(key, 48, 48);
      g.destroy();
    }
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);

    for (const c of this.clouds) {
      c.x += 8 * dt * c.scale;
      if (c.x > W + 120) c.x = -120;
    }

    // 2.5D Drifting Particles & Ambient Motes
    const ws = getWorldAndStage(this.level);
    for (const m of this.ambientMotes) {
      if (ws.worldId === 4) {
        // Volcanic rising cinder embers
        m.y -= 26 * dt;
        m.x += Math.sin(time * 0.003 + m.y) * 0.65;
        if (m.y < -10) m.y = 590;
        if (m.x > W + 20) m.x = -20;
        if (m.x < -20) m.x = W + 20;
      } else if (ws.worldId === 3) {
        // Drifting cherry blossom petals
        m.x += 20 * dt;
        m.y += 14 * dt + Math.sin(time * 0.003 + m.x) * 0.55;
        if (m.x > W + 20) m.x = -20;
        if (m.y > 580) m.y = Phaser.Math.Between(10, 80);
      } else {
        m.x += 16 * dt;
        m.y += 10 * dt + Math.sin(time * 0.002 + m.x) * 0.35;
        if (m.x > W + 20) m.x = -20;
        if (m.y > 580) m.y = Phaser.Math.Between(10, 80);
      }
    }

    // Volumetric Sunbeams gentle pulse
    if (this.sunbeams) {
      this.sunbeams.alpha = 0.85 + 0.15 * Math.sin(time * 0.0015);
    }

    // Weapon cursor & cat weapon-steal display
    if (this.weaponCursorImg) {
      const ptr = this.input.activePointer;
      const isTouch = (ptr as any)?.pointerType === 'touch';
      const clingingCat = this.predators.find((pr) => !pr.dying && pr.kind === 'cat' && pr.catState === 'cursor_cling');
      const inWeaponCombat =
        !this.ended &&
        !this.modal &&
        !this.gamePaused &&
        !this.potionMode &&
        (this.predators.some((pr) => !pr.dying && pr.kind !== 'glutton') || !!this.shadowRocBoss || ws.worldId === 5);

      const tierKey = `weapon_cursor_${Math.min(4, Math.max(0, this.weapon))}`;
      if (this.weaponCursorImg.texture.key !== tierKey) {
        this.weaponCursorImg.setTexture(tierKey);
      }

      if (clingingCat && !this.ended && !this.modal && !this.gamePaused) {
        this.weaponCursorImg.setVisible(true);
        this.weaponCursorImg.setPosition(clingingCat.spr.x + clingingCat.dir * 8, clingingCat.spr.y - 18);
        this.weaponCursorImg.setRotation(Math.sin(time * 0.02) * 0.22);
        this.input.setDefaultCursor(!isTouch && ptr.y < BAR_Y ? 'none' : 'default');
      } else if (inWeaponCombat && !isTouch && ptr.y < BAR_Y) {
        this.weaponCursorImg.setVisible(true);
        this.weaponCursorImg.setPosition(ptr.x, ptr.y);
        this.weaponCursorImg.setRotation(0);
        this.input.setDefaultCursor('none');
      } else {
        this.weaponCursorImg.setVisible(false);
        this.input.setDefaultCursor('default');
      }
    }

    if (this.ended || this.modal || this.gamePaused) {
      this.stage3D?.update(dt);
      this.shopHabitat3D?.update(dt);
      this.victoryShowcase3D?.update(dt);
      return;
    }

    if (this.activeTutorial) {
      this.updateActiveTutorial(dt);
      this.stage3D?.update(0);
      this.shopHabitat3D?.update(0);
      return;
    }

    this.stagePlayTime += dt;
    this.tutCooldown = Math.max(0, this.tutCooldown - dt);
    if (this.tutCooldown <= 0 && this.checkTutorialTriggers()) {
      this.updateActiveTutorial(0.016);
      this.stage3D?.update(0);
      this.shopHabitat3D?.update(0);
      return;
    }

    // Chrono Slow-Mo handling
    if (this.chronoSlowMoActive) {
      this.chronoSlowMoTimer -= dt;
      if (this.chronoVignette) {
        this.chronoVignette.alpha = 0.65 + 0.35 * Math.sin(time * 0.008);
      }

      // Draw subtle glowing ward around Mossy if snail companion is active
      const snail = this.pets.find((p) => p.key === 'snail');
      if (snail) {
        if (!this.chronoWardGfx) {
          this.chronoWardGfx = this.add.graphics().setDepth(4);
        }
        this.chronoWardGfx.clear();
        const wardPulse = 0.28 + 0.16 * Math.sin(time * 0.007);
        this.chronoWardGfx.lineStyle(2, 0x06b6d4, wardPulse);
        this.chronoWardGfx.strokeCircle(snail.img.x, snail.img.y - 10, 220);
        this.chronoWardGfx.lineStyle(1, 0x38bdf8, wardPulse * 0.5);
        this.chronoWardGfx.strokeCircle(snail.img.x, snail.img.y - 10, 216);
      }

      if (this.chronoSlowMoTimer <= 0) {
        this.endChronoSlowMo();
      }
    } else if (this.chronoWardGfx) {
      this.chronoWardGfx.clear();
    }

    // Chrono Slime Trails update
    for (const slime of this.chronoSlimeTrails) {
      slime.life -= dt;
      slime.gfx.alpha = Math.max(0, slime.life / slime.maxLife);
      for (const pred of this.predators) {
        if (!pred.dying && pred.spr.y > 450 && Math.abs(pred.spr.x - slime.x) < 28) {
          pred.stun = Math.max(pred.stun, 0.35);
        }
      }
    }
    this.chronoSlimeTrails = this.chronoSlimeTrails.filter((s) => {
      if (s.life <= 0) {
        s.gfx.destroy();
        return false;
      }
      return true;
    });

    const worldDt = dt * this.timeDilationFactor;

    // Challenge Goal Status Update
    if (this.challengeGoalText) {
      if (this.challengeId === 'night_bats') {
        const batKingAlive = this.predators.some((p) => !p.gone && p.kind === 'bat' && p.maxHp > 30);
        if (batKingAlive) {
          this.challengeGoalText.setText('👑 Slay Vampire Bat King!');
          this.challengeGoalText.setColor('#ef4444');
        } else if (this.waveIndex >= 4) {
          this.challengeGoalText.setText('🦇 Slay remaining bats!');
          this.challengeGoalText.setColor('#e879f9');
        } else {
          this.challengeGoalText.setText(`🦇 Wave ${Math.min(4, this.waveIndex + 1)}/4 (Slay Bats!)`);
          this.challengeGoalText.setColor('#f0abfc');
        }
      } else if (this.challengeId === 'predator_onslaught') {
        if (this.predators.length > 0) {
          this.challengeGoalText.setText(`⚔️ Wave ${Math.min(5, this.waveIndex)}/5 (Repel Predators!)`);
          this.challengeGoalText.setColor('#ef4444');
        } else if (this.waveIndex >= 5) {
          this.challengeGoalText.setText('🏆 Clear Remaining Predators!');
          this.challengeGoalText.setColor('#22c55e');
        } else {
          this.challengeGoalText.setText(`⚡ Wave ${Math.min(5, this.waveIndex + 1)}/5 (Survive!)`);
          this.challengeGoalText.setColor('#fde047');
        }
      } else if (this.challengeId === 'royal_hatchling') {
        const heir = this.birds.find((b) => b.isRoyal);
        if (!heir || heir.dead) {
          this.challengeGoalText.setText('👑 The Royal Heir has fallen!');
          this.challengeGoalText.setColor('#ef4444');
        } else {
          const stageName = heir.stage === 0 ? '🐣 Chick' : heir.stage === 1 ? '🐥 Fledgling' : heir.stage === 2 ? '🦅 Adult' : '👑 King Songbird';
          this.challengeGoalText.setText(`👑 Royal Heir: ${stageName} • Fullness: ${Math.round(heir.fullness)}% • Wave ${Math.min(4, this.waveIndex)}/4`);
          this.challengeGoalText.setColor(heir.fullness < 35 ? '#ef4444' : '#fde047');
        }
      } else if (this.challengeId === 'apex_havoc') {
        this.challengeGoalText.setText(`🦅 Apex Colony: ${this.birds.length} Birds • ${this.geckos.length} Geckos • ${this.gliders.length} Gliders (3,500c Crown Egg)`);
        this.challengeGoalText.setColor('#fb923c');
      } else if (this.challengeId === 'boss_rush') {
        const bossTitles = ['Alpha Weasels & Fox', 'The Gluttonous Chef', 'Spider Broodmother & Hawk', '👑 Vampire Bat King'];
        const currentTitle = bossTitles[Math.min(3, Math.max(0, this.waveIndex - (this.predators.length > 0 ? 1 : 0)))];
        this.challengeGoalText.setText(
          this.predators.length > 0
            ? `⚔️ BOSS BATTLE: ${currentTitle}!`
            : `🏆 Next Encounter: Wave ${Math.min(4, this.waveIndex + 1)}/4: ${bossTitles[Math.min(3, this.waveIndex)]}`
        );
        this.challengeGoalText.setColor(this.predators.length > 0 ? '#ef4444' : '#f43f5e');
      }
    }

    if (this.timeTrial && !this.ended && !this.modal) {
      this.timeTrialTime -= dt;
      if (this.timeTrialTime <= 0) {
        this.timeTrialTime = 0;
        this.endTimeTrial();
        return;
      }
      const mins = Math.floor(this.timeTrialTime / 60);
      const secs = Math.floor(this.timeTrialTime % 60);
      this.timerText?.setText(`⏱️ ${mins}:${secs < 10 ? '0' : ''}${secs}`);
      if (this.timeTrialTime < 30) {
        this.timerText?.setColor('#ff5252');
      }
    }

    if (this.roguelike && this.roguelikeState && !this.ended && !this.modal && !this.roguelikeState.draftOpen) {
      const rs = this.roguelikeState;
      rs.floorTimer = Math.max(0, rs.floorTimer - dt);
      const mins = Math.floor(rs.floorTimer / 60);
      const secs = Math.floor(rs.floorTimer % 60);
      const isBossFloor = rs.floor % 5 === 0;
      this.roguelikeHudText?.setText(
        `${isBossFloor ? '👑 BOSS' : '⚔️'} FLOOR ${rs.floor} • ${mins}:${secs < 10 ? '0' : ''}${secs} • ${rs.relics.length} Relics`
      );
      this.roguelikeHudText?.setColor(isBossFloor ? '#fde047' : rs.floorTimer <= 8 ? '#4ade80' : '#fb7185');

      // Relic: Chorus of Life (periodic flock hunger & pet HP heal)
      if (rs.relics.includes('chorus_of_life')) {
        rs.chorusTimer -= dt;
        if (rs.chorusTimer <= 0) {
          rs.chorusTimer = 9;
          for (const b of this.birds) {
            if (!b.dead) b.fullness = Math.min(100, b.fullness + 18);
          }
          for (const p of this.pets) {
            if (!p.fainted && p.hp < p.maxHp) this.healCompanionPet(p, 18);
          }
          this.toast('🎵 Chorus of Life restored your flock!');
        }
      }

      // Relic: Wildfire Quill (periodic auto-bolt at active predators)
      if (rs.relics.includes('wildfire_quill') && this.predators.length > 0) {
        rs.wildfireTimer -= dt;
        if (rs.wildfireTimer <= 0) {
          rs.wildfireTimer = 4.5;
          const target = this.predators.find((pr) => !pr.dying);
          if (target) {
            target.hit(12, target.spr.x, target.spr.y);
            this.burst(target.spr.x, target.spr.y, 0xf97316, 10);
            this.floatText(target.spr.x, target.spr.y - 24, '🔥 -12', '#fb923c', '#7c2d12');
          }
        }
      }

      // Relic: Magnet Aura (auto-collect coins & gems)
      if (rs.magnetAura) {
        for (const c of this.coinList) {
          if (!c.collected && c.img?.active) {
            this.collectCoin(c);
          }
        }
      }

      if (rs.floorTimer <= 0 && this.predators.length === 0) {
        this.openRoguelikeDraft();
        return;
      }
    }

    // Disco Mode lights sweep & ball rotation
    if (this.discoMode) {
      this.discoBall?.setRotation(Math.sin(time * 0.003) * 0.25);
      const cols = [0xff007f, 0x00f0ff, 0xffd700, 0x76ff03];
      this.discoLights.forEach((light, i) => {
        const a = time * 0.002 + i * (Math.PI / 2);
        light.x = W / 2 + Math.cos(a) * 360;
        light.y = 350 + Math.sin(a * 1.5) * 140;
        light.fillColor = cols[(Math.floor(time * 0.0015) + i) % cols.length];
      });
    }

    // Rain Dance (Sunshower) animation
    if (this.rainDanceT > 0) {
      this.rainDanceT -= dt;
      for (const r of this.rainStreaks) {
        r.y += 350 * dt;
        if (r.y > 600) r.y = Phaser.Math.Between(10, 80);
      }
      if (this.rainDanceT <= 0) {
        this.rainbow?.setVisible(false);
        this.rainStreaks.forEach((r) => r.destroy());
        this.rainStreaks = [];
        this.birds.forEach((b) => b.setUmbrella(false));
      }
    }

    // Unified Wave Director & Warning Alert System
    if (!this.sandbox && this.birds.filter((b) => !b.dead).length >= 8) {
      unlockAchievement('flock_eight', this);
    }
    const d = difficulty(this.level);
    if (this.waveWarning) {
      this.warningTimer -= dt;
      const secLeft = Math.max(1, Math.ceil(this.warningTimer));
      if (secLeft !== this.lastSirenBeepSec) {
        this.lastSirenBeepSec = secLeft;
        if (this.warningCountdownText?.scene) {
          this.warningCountdownText.setText(`INVASION IN ${secLeft}s...`);
        }
        playSirenSound();
        if (this.hasCompanion('owl')) {
          // Hoot's Night Sentry radar crosshair + warning rings at exact incoming predator spawn spots!
          for (const e of this.pendingEnemies as any[]) {
            const rx = e.spawnX ?? W / 2;
            const ry = e.spawnY ?? 140;
            const radar = this.add.circle(rx, ry, 22, 0x000000, 0).setStrokeStyle(3.5, 0x38bdf8, 0.95).setDepth(28);
            const cross = this.add.text(rx, ry, '⌖', { fontFamily: FONT, fontSize: '26px', color: '#fbbf24' }).setOrigin(0.5).setDepth(28);
            this.tweens.add({
              targets: radar,
              scale: 4.2,
              alpha: 0,
              duration: 750,
              ease: 'Cubic.easeOut',
              onComplete: () => radar.destroy(),
            });
            this.tweens.add({
              targets: cross,
              scale: 1.35,
              alpha: 0,
              duration: 750,
              ease: 'Quad.easeOut',
              onComplete: () => cross.destroy(),
            });
          }
        }
        if (this.warningContainer?.scene) {
          this.tweens.add({
            targets: this.warningContainer,
            scaleX: 1.05,
            scaleY: 1.05,
            duration: 90,
            yoyo: true,
          });
        }
      }

      // Vignette pulsing red
      if (this.warningVignette) {
        this.warningVignette.alpha = 0.5 + 0.4 * Math.sin(time * 0.012);
      }

      if (this.warningTimer <= 0) {
        this.dismissWaveWarning();
        for (const e of this.pendingEnemies as any[]) {
          this.spawnPredator(e.kind, e.hp, e.spawnX, e.spawnY);
        }
        this.cameras.main.shake(250, 0.007);
        this.toast(`⚠️ ${this.pendingEnemies.map((e) => e.label).join(' & ')} arrived! Click to fight!`);
        this.pendingEnemies = [];
        this.hadPredators = true;
      }
    } else if (!this.sandbox && (!this.testSandbox || this.testAutoWaves) && !this.ended && this.predators.length === 0) {
      if (this.hadPredators) {
        // Just cleared previous wave!
        this.hadPredators = false;
        playVictoryChirp();
        if (this.challengeId === 'night_bats' && this.waveIndex >= 4) {
          this.winNightChallenge();
          return;
        }
        if (this.challengeId === 'predator_onslaught' && this.waveIndex >= 5) {
          this.winPredatorOnslaught();
          return;
        }
        if (this.challengeId === 'royal_hatchling' && this.waveIndex >= 4) {
          this.winRoyalChallenge();
          return;
        }
        if (this.challengeId === 'boss_rush' && this.waveIndex >= 4) {
          this.winBossRushChallenge();
          return;
        }
        this.toast(
          this.challengeId === 'night_bats'
            ? '🦇 Bat swarm repelled! Prepare for next nocturnal wave...'
            : this.challengeId === 'predator_onslaught'
            ? '⚡ Wave cleared! Next onslaught wave inbound...'
            : this.challengeId === 'royal_hatchling'
            ? '👑 Royal Heir safe! Prepare for the next strike...'
            : this.challengeId === 'boss_rush'
            ? '⚔️ Boss defeated! Prepare for the next titan...'
            : 'Flock safe! The predators have retreated.'
        );
        this.waveTimer = this.challengeId === 'night_bats' ? 14 : this.challengeId === 'predator_onslaught' ? 12 : this.challengeId === 'boss_rush' ? 10 : d.waveInterval + Math.random() * 6;
      } else if (d.firstWaveDelay < 90000 || !!this.challengeId) {
        // In Stage 1-1 tutorial, gate the Scout Hawk wave until AFTER the player buys Egg Piece 1!
        if (this.level === 1 && !this.challengeId && !this.roguelike && !this.sandbox && this.eggs < 1) {
          this.waveTimer = 5.0;
        } else {
          this.waveTimer -= dt;
        }
        if (this.waveTimer <= 0) {
          let enemies: WaveEnemy[] = [];
          if (this.challengeId === 'night_bats') {
            const w = this.waveIndex++;
            if (w === 0) {
              enemies = [
                { kind: 'bat', hp: 12, label: 'Nocturnal Scout Bat' },
                { kind: 'bat', hp: 12, label: 'Nocturnal Scout Bat' },
              ];
            } else if (w === 1) {
              enemies = [
                { kind: 'bat', hp: 15, label: 'Shadow Bat' },
                { kind: 'bat', hp: 15, label: 'Shadow Bat' },
                { kind: 'bat', hp: 15, label: 'Shadow Bat' },
              ];
            } else if (w === 2) {
              enemies = [
                { kind: 'bat', hp: 18, label: 'Swarm Bat' },
                { kind: 'bat', hp: 18, label: 'Swarm Bat' },
                { kind: 'bat', hp: 18, label: 'Swarm Bat' },
                { kind: 'bat', hp: 18, label: 'Swarm Bat' },
              ];
            } else if (w === 3) {
              enemies = [
                { kind: 'bat', hp: 45, label: '👑 Vampire Bat King' },
                { kind: 'bat', hp: 18, label: 'Vampire Thrall Bat' },
                { kind: 'bat', hp: 18, label: 'Vampire Thrall Bat' },
              ];
            }
          } else if (this.challengeId === 'predator_onslaught') {
            const w = this.waveIndex++;
            if (w === 0) {
              enemies = [
                { kind: 'hawk', hp: 20, label: 'Swift Forest Hawk' },
                { kind: 'hawk', hp: 20, label: 'Swift Forest Hawk' },
              ];
            } else if (w === 1) {
              enemies = [
                { kind: 'hawk', hp: 24, label: 'Swift Forest Hawk' },
                { kind: 'bat', hp: 16, label: 'Shadow Bat' },
                { kind: 'hawk', hp: 24, label: 'Swift Forest Hawk' },
              ];
            } else if (w === 2) {
              enemies = [
                { kind: 'cat', hp: 45, label: 'Prowling Bobcat' },
                { kind: 'hawk', hp: 24, label: 'Swift Forest Hawk' },
              ];
            } else if (w === 3) {
              enemies = [
                { kind: 'crow', hp: 35, label: 'Cunning Raven' },
                { kind: 'crow', hp: 35, label: 'Cunning Raven' },
                { kind: 'hawk', hp: 28, label: 'Screeching Hawk' },
              ];
            } else {
              enemies = [
                { kind: 'hawk', hp: 90, label: 'Elder Sky Apex Falcon' },
                { kind: 'hawk', hp: 26, label: 'Swift Forest Hawk' },
                { kind: 'bat', hp: 18, label: 'Shadow Bat' },
              ];
            }
          } else if (this.challengeId === 'royal_hatchling') {
            const w = this.waveIndex++;
            if (w === 0) {
              enemies = [
                { kind: 'cat', hp: 30, label: 'Sly Prowler Fox' },
              ];
            } else if (w === 1) {
              enemies = [
                { kind: 'hawk', hp: 24, label: 'Swift Diver Hawk' },
                { kind: 'hawk', hp: 24, label: 'Swift Diver Hawk' },
              ];
            } else if (w === 2) {
              enemies = [
                { kind: 'weasel', hp: 35, label: 'Sneak Weasel' },
                { kind: 'hawk', hp: 28, label: 'Screeching Hawk' },
              ];
            } else {
              enemies = [
                { kind: 'bat', hp: 25, label: 'Midnight Raider Bat' },
                { kind: 'cat', hp: 45, label: 'Alpha Bobcat' },
                { kind: 'crow', hp: 30, label: 'Cunning Raven' },
              ];
            }
          } else if (this.challengeId === 'apex_havoc') {
            const w = this.waveIndex++;
            enemies = [
              { kind: 'hawk', hp: 28 + w * 6, label: `Apex Rival Hawk ${w + 1}` },
              { kind: 'weasel', hp: 30 + w * 4, label: 'Territory Weasel' },
            ];
            if (w >= 2) {
              enemies.push({ kind: 'cat', hp: 40 + w * 5, label: 'Ravine Lynx' });
            }
          } else if (this.challengeId === 'boss_rush') {
            const w = this.waveIndex++;
            if (w === 0) {
              enemies = [
                { kind: 'weasel', hp: 45, label: '⚔️ Alpha Weasel Chief' },
                { kind: 'weasel', hp: 40, label: '⚔️ Weasel Enforcer' },
                { kind: 'cat', hp: 40, label: '⚔️ Ravine Stalker' },
              ];
            } else if (w === 1) {
              enemies = [
                { kind: 'glutton', hp: 110, label: '⚔️ The Gluttonous Chef' },
                { kind: 'crow', hp: 35, label: 'Crow Sous-Chef' },
              ];
            } else if (w === 2) {
              enemies = [
                { kind: 'spider', hp: 95, label: '⚔️ Spider Broodmother' },
                { kind: 'hawk', hp: 50, label: '⚔️ War Hawk Veteran' },
              ];
            } else {
              enemies = [
                { kind: 'bat', hp: 125, label: '👑 Vampire Bat King' },
                { kind: 'bat', hp: 20, label: 'Vampire Thrall Bat' },
                { kind: 'bat', hp: 20, label: 'Vampire Thrall Bat' },
                { kind: 'bat', hp: 20, label: 'Vampire Thrall Bat' },
                { kind: 'bat', hp: 20, label: 'Vampire Thrall Bat' },
              ];
            }
          } else if (this.roguelike && this.roguelikeState) {
            if (this.roguelikeState.floorTimer > 5) {
              enemies = this.getRoguelikeWaveEnemies(this.roguelikeState.floor, this.roguelikeState.extraPredatorsNextFloor);
              this.roguelikeState.extraPredatorsNextFloor = 0;
            } else {
              enemies = [];
            }
          } else if (ws.worldId === 5) {
            // In World 5 Final Boss, Malakor directly orchestrates all phantom summons and void orbs!
            enemies = [];
            this.waveTimer = 999999;
          } else {
            enemies = d.getWaveEnemies(this.waveIndex++);
          }
          if (enemies && enemies.length > 0) {
            this.startWaveWarning(enemies);
          } else {
            this.waveTimer = 999999;
          }
        }
      }
    }

    for (const b of [...this.birds]) {
      const inWeb = !b.dead && this.webs.some((w) => w.active && Phaser.Math.Distance.Between(b.spr.x, b.spr.y, w.x, w.y) < 48);
      if (inWeb && Math.random() < 0.08) this.burst(b.spr.x, b.spr.y, 0xffffff, 1);
      b.update(inWeb ? worldDt * 0.35 : worldDt, time);
    }
    for (const db of [...this.dyingBirds]) {
      if (!db.spr?.scene) {
        this.dyingBirds = this.dyingBirds.filter((o) => o !== db);
        continue;
      }
      const groundY = 594 + (db.phase % 1) * 8;
      if (db.groundTimer <= 0) {
        // Freefall ragdoll physics with gravity, air drag, and spin
        db.tumbleVy += 1150 * worldDt;
        db.tumbleVx *= Math.max(0, 1 - 0.8 * worldDt);
        db.spr.x = Phaser.Math.Clamp(db.spr.x + db.tumbleVx * worldDt, 40, W - 40);
        db.spr.y += db.tumbleVy * worldDt;
        db.spr.rotation += db.tumbleRot * worldDt;

        if (db.spr.y >= groundY) {
          db.spr.y = groundY;
          if (Math.abs(db.tumbleVy) > 130) {
            // Limp ragdoll bounce on ground impact
            db.tumbleVy = -db.tumbleVy * 0.28;
            db.tumbleVx *= 0.55;
            db.tumbleRot *= -0.45;
            this.burst(db.spr.x, groundY, 0xa89f91, 6);
            this.burst(db.spr.x, groundY, 0xdcd6cd, 4);
            this.cameras.main.shake(70, 0.002);
          } else {
            // Settled limp on the ground
            db.tumbleVy = 0;
            db.tumbleVx = 0;
            db.tumbleRot = 0;
            db.groundTimer = 0.001;
          }
        }
      } else {
        db.groundTimer += worldDt;
        if (db.groundTimer > 1.1) {
          db.spr.alpha = Math.max(0, 1 - (db.groundTimer - 1.1) / 0.6);
          if (db.spr.alpha <= 0.01) {
            this.dyingBirds = this.dyingBirds.filter((o) => o !== db);
            db.spr.destroy();
          }
        }
      }
    }
    if (((this as any).dawnChorusTimer ?? 0) > 0) {
      (this as any).dawnChorusTimer = Math.max(0, (this as any).dawnChorusTimer - worldDt);
    }
    for (const p of this.pets) p.update(p.key === 'snail' ? dt : worldDt, time);
    for (const g of this.gliders) g.update(worldDt, time);
    for (const g of this.geckos) g.update(worldDt, time);
    if (this.shadowRocBoss) {
      this.shadowRocBoss.update(worldDt, time);
    }
    for (const vo of this.voidOrbs) {
      vo.update(worldDt);
    }
    this.voidOrbs = this.voidOrbs.filter((vo) => !vo.destroyed);
    for (const p of this.predators) {
      p.update(worldDt, time);
      if (!p.dying && p.stun <= 0) {
        this.checkNestRaid(p, worldDt);
      }
    }
    this.predators = this.predators.filter((p) => {
      if (p.gone) {
        p.spr.destroy();
        p.bar.destroy();
        return false;
      }
      return true;
    });

    // Physics bumps removed; 3D depth-layering in Stage3D prevents mesh clipping without bumping entities.

    // Guided homing missiles from Bombardier Raptor (Destructor mechanic!)
    for (const m of this.missiles) {
      if (m.destroyed) continue;
      const tx = m.target.dead ? W / 2 : m.target.spr.x;
      const ty = m.target.dead ? 300 : m.target.spr.y;
      const angle = Phaser.Math.Angle.Between(m.img.x, m.img.y, tx, ty);
      m.img.rotation = angle;
      m.img.x += Math.cos(angle) * m.speed * worldDt;
      m.img.y += Math.sin(angle) * m.speed * worldDt;

      if (Math.random() < 0.28) {
        this.burst(m.img.x, m.img.y, 0x64748b, 1);
      }

      if (Phaser.Math.Distance.Between(m.img.x, m.img.y, tx, ty) < 28) {
        m.destroyed = true;
        m.img.destroy();
        this.burst(tx, ty, 0xef4444, 25);
        this.burst(tx, ty, 0xff5722, 20);
        this.cameras.main.shake(300, 0.01);
        this.floatText(tx, ty - 35, '💥 DIRECT HIT! ONE-HIT KILL!', '#ef4444', '#450a0a');
        if (!m.target.dead) {
          // Missiles kill in one hit!
          this.killBird(m.target, 'eaten');
          this.toast('A lethal guided missile obliterated your bird in one hit!');
        }
      }
    }
    this.missiles = this.missiles.filter((m) => !m.destroyed);

    // Toxic billowing poison fog sprayed by Bombardier Beetles
    for (const c of this.poisonClouds) {
      c.ttl -= worldDt;
      const age = c.maxTtl - c.ttl;
      const expand = 0.55 + Math.min(0.65, age * 0.35);
      c.x += c.vx * worldDt;
      c.vx *= Math.pow(0.25, worldDt);
      c.y += 14 * worldDt;
      const alpha = Math.max(0, Math.min(1, c.ttl / 1.4)) * Math.min(1, age * 3.0);
      c.gfx.clear();
      for (const pf of c.puffs) {
        const driftX = Math.sin(age * 1.4 + pf.phase) * 9;
        const driftY = Math.cos(age * 1.1 + pf.phase) * 6;
        const px = c.x + pf.ox * expand + driftX;
        const py = c.y + pf.oy * expand + driftY;
        const pr = pf.sr * expand;
        // Soft layered fog puffs (outer wisp + inner mist, no hard circle border)
        c.gfx.fillStyle(pf.color, 0.09 * alpha);
        c.gfx.fillCircle(px, py, pr * 1.28);
        c.gfx.fillStyle(pf.color, 0.13 * alpha);
        c.gfx.fillCircle(px, py, pr * 0.78);
      }
      if (Math.random() < 0.25) {
        this.burst(c.x + Phaser.Math.Between(-55, 55), c.y + Phaser.Math.Between(-35, 35), 0x84cc16, 1);
      }
      if (c.ttl > 0) {
        const hitR = c.r * expand;
        for (const b of this.birds) {
          if (b.dead || (b as any).hidden) continue;
          if (Phaser.Math.Distance.Between(b.spr.x, b.spr.y, c.x, c.y) <= hitR) {
            if (b.poisonTimer <= 0) {
              b.poisonTimer = 4.5;
              this.floatText(b.spr.x, b.spr.y - 24, '☠️ POISONED!', '#a3e635', '#1a2e05');
            } else {
              // Moderate extra melt while lingering inside the fog
              b.poisonTimer = Math.max(0.01, b.poisonTimer - worldDt * 0.5);
            }
          }
        }
      } else {
        c.gfx.destroy();
      }
    }
    this.poisonClouds = this.poisonClouds.filter((c) => c.ttl > 0);

    // Sticky spider silk projectiles shot by giant spiders!
    for (const sp of this.silkProjectiles) {
      if (!sp.img.active) continue;
      sp.life -= worldDt;
      sp.img.x += sp.vx * worldDt;
      sp.img.y += sp.vy * worldDt;
      sp.img.rotation += 12 * worldDt;

      if (Math.random() < 0.28) {
        this.burst(sp.img.x, sp.img.y, 0xffffff, 1);
      }

      // Check collision with any vulnerable bird
      let hitBird: Bird | undefined;
      for (const b of this.birds) {
        if (b.dead || b.hidden || b.state === 'tangled') continue;
        if (Phaser.Math.Distance.Between(sp.img.x, sp.img.y, b.spr.x, b.spr.y) < 32 * b.scale) {
          hitBird = b;
          break;
        }
      }

      if (hitBird) {
        hitBird.tangleInSilk();
        sp.life = 0;
        sp.img.destroy();
      } else if (sp.life <= 0 || sp.img.y >= 610 || sp.img.x < 40 || sp.img.x > W - 40) {
        // Impact ground or boundaries: spawns a sticky web!
        this.spawnSpiderWeb(Phaser.Math.Clamp(sp.img.x, 80, W - 80), Math.min(600, Math.max(140, sp.img.y)));
        sp.life = 0;
        sp.img.destroy();
      }
    }
    this.silkProjectiles = this.silkProjectiles.filter((sp) => sp.life > 0 && sp.img.active);

    const hummerSlow = this.hasCompanion('hummingbird') ? 0.85 : 1.0;
    const airSynergySlow = this.hasSynergy('canopy_air_force') ? 0.85 : 1.0;
    const foodFallSpeed = (this.hasCompanion('snail') ? 48 : 78) * hummerSlow * airSynergySlow;
    for (const f of this.foods) {
      const overSlime = this.isAboveChronoSlime(f.img.x, f.img.y, 40);
      const inWeb = this.webs.some((w) => w.active && Phaser.Math.Distance.Between(f.img.x, f.img.y, w.x, w.y) < 42);
      const slimeFallMult = overSlime ? 0.32 : inWeb ? 0.25 : 1.0;
      const effectiveWorldDt = worldDt * slimeFallMult;

      if (!f.landed) {
        const anyF = f as any;
        if ((anyF.updraftT ?? 0) > 0) {
          anyF.updraftT -= worldDt;
          f.img.y = Math.max(95, f.img.y - 230 * worldDt);
          f.img.x += Math.sin(this.time.now * 0.02 + f.img.y * 0.05) * 28 * worldDt;
          f.vy = 0;
          continue;
        }
        if (overSlime && Math.random() < 0.16) {
          this.burst(f.img.x + (Math.random() - 0.5) * 16, f.img.y + 6, 0x38bdf8, 1);
        }
        if (f.units === 1) {
          // Tier 1: Breadcrumbs fall directly to the ground under gravity!
          const gravity = this.hasCompanion('snail') ? 160 : 380;
          const terminalVel = (this.hasCompanion('snail') ? 130 : 280) * slimeFallMult;
          f.vy = Math.min((f.vy ?? 35) + gravity * effectiveWorldDt, terminalVel);
          f.img.y += f.vy * effectiveWorldDt;
          f.img.rotation += (f.spinRate ?? 2.0) * effectiveWorldDt;
          if (f.img.y >= f.groundY) {
            f.img.y = f.groundY;
            f.landed = true;
            f.vy = 0;
            f.life = 5.5; // Birds have 5.5 seconds to dive and ground-forage
            f.img.rotation = (Math.random() - 0.5) * 0.4;
          }
        } else if (f.units === 2) {
          // Tier 2: Horizontal helicopter rotor autorotation (Maple samara seed spin)
          f.spinAngle = (f.spinAngle ?? 0) + 24 * effectiveWorldDt;
          f.img.scaleX = Math.cos(f.spinAngle);
          f.img.rotation = -0.15 + 0.12 * Math.sin(f.spinAngle);
          f.img.y += foodFallSpeed * effectiveWorldDt;
          f.img.x += Math.sin(f.spinAngle) * 14 * effectiveWorldDt; // Gentle spiral aerodynamic drift
          if (f.img.y >= f.groundY) {
            f.img.y = f.groundY;
            f.landed = true;
            f.life = 5.5; // Birds have 5.5 seconds to dive and ground-forage
            f.img.scaleX = 1;
            f.img.rotation = 0.2;
          }
        } else if (f.isCinderAcorn) {
          // Heavy volcanic cinder acorn falls with gravity
          const gravity = this.hasCompanion('snail') ? 140 : 300;
          const terminalVel = (this.hasCompanion('snail') ? 100 : 230) * slimeFallMult;
          f.vy = Math.min((f.vy ?? 30) + gravity * effectiveWorldDt, terminalVel);
          f.img.y += f.vy * effectiveWorldDt;
          f.img.rotation += 2.2 * effectiveWorldDt;

          if (Math.random() < 0.22) {
            this.burst(f.img.x, f.img.y, 0xff5722, 1);
          }
          if (f.img.y >= f.groundY) {
            f.img.y = f.groundY;
            f.landed = true;
            f.vy = 0;
            f.life = 5.5;
            f.img.rotation = 0;
          }
        } else {
          // Tier 3: Plump Golden Grubs drift down slowly on Leaf Gliders & Dandelion Puff Parasols!
          const chuteSpeed = this.hasCompanion('snail') ? 34 : 52;
          f.sway = (f.sway ?? Math.random() * 6.28) + 2.8 * effectiveWorldDt;
          f.img.y += chuteSpeed * effectiveWorldDt;
          f.img.x += Math.sin(f.sway) * 16 * effectiveWorldDt; // gentle aerodynamic swaying
          f.img.rotation = Math.sin(f.sway) * 0.16; // soft parasol rocking

          if (f.img.y >= f.groundY) {
            f.img.y = f.groundY;
            f.landed = true;
            f.life = 5.5; // Birds have 5.5 seconds to dive and ground-forage
            f.img.rotation = 0;
          }
        }
      } else {
        // When resting over slime, food decomposes at half speed!
        f.life -= overSlime ? worldDt * 0.45 : worldDt;
        if (f.life < 0.75) f.img.setAlpha(Math.floor(f.life * 8) % 2 ? 0.25 : 1); // snappy blink before vanishing
      }
    }
    this.foods = this.foods.filter((f) => {
      if (f.life <= 0) {
        this.burst(f.img.x, f.img.y, 0xcab594, 3);
        f.img.destroy();
        f.eaten = true;
        return false;
      }
      return true;
    });

    // coins sink slowly, fade on the ground, and are collected on hover
    const p = this.input.activePointer;
    const pointerActive = p.y < BAR_Y && (!p.wasTouch || p.isDown);
    const coinFallSpeed = this.hasCompanion('snail') ? 78 : 130;
    for (const c of this.coinList) {
      if (c.collected) continue;
      const overSlime = this.isAboveChronoSlime(c.img.x, c.img.y, 40);
      const slimeFallMult = overSlime ? 0.32 : 1.0;
      const effectiveWorldDt = worldDt * slimeFallMult;

      if (c.isBeetle) {
        // Flying Orchid Moth: flutters buoyantly around tree canopies so player can click it or Chameleon can tongue-snatch it!
        c.phase = (c.phase ?? 0) + 3.1 * effectiveWorldDt;
        let vx = Math.cos(c.phase * 0.65) * 62;
        let vy = Math.sin(c.phase * 1.45) * 34;
        // Gently bias moths toward tree canopies instead of drifting in empty mid-sky
        const trees = this.currentLayout?.trees;
        if (trees && trees.length > 0) {
          let nearestTree = trees[0];
          let minDx = Math.abs(c.img.x - nearestTree.trunkX);
          for (const tr of trees) {
            const dx = Math.abs(c.img.x - tr.trunkX);
            if (dx < minDx) {
              minDx = dx;
              nearestTree = tr;
            }
          }
          if (minDx > 155) {
            vx += Math.sign(nearestTree.trunkX - c.img.x) * 32;
          }
        }
        if (c.img.y < 145) vy += 48;
        else if (c.img.y > 410) vy -= 54;
        c.img.x = Phaser.Math.Clamp(c.img.x + vx * effectiveWorldDt, 90, W - 90);
        c.img.y = Phaser.Math.Clamp(c.img.y + vy * effectiveWorldDt, 110, 460);
        c.img.rotation = Math.sin(c.phase * 1.2) * 0.22;
        c.life -= effectiveWorldDt;
        if (c.life < 3.0) {
          c.img.setAlpha(Math.floor(c.life * 8) % 2 ? 0.25 : 1);
        }
        if (c.life <= 0) {
          this.burst(c.img.x, c.img.y, 0xf9a8d4, 5);
          c.collected = true;
          c.img.destroy();
          continue;
        }
      } else if (!c.landed) {
        if (overSlime && Math.random() < 0.16) {
          this.burst(c.img.x + (Math.random() - 0.5) * 14, c.img.y + 6, 0x38bdf8, 1);
        }
        c.img.y += coinFallSpeed * effectiveWorldDt;
        // Soft lateral feather fluttering wobble
        c.phase = (c.phase ?? 0) + 4.2 * effectiveWorldDt;
        c.img.x += Math.sin(c.phase) * 44 * effectiveWorldDt;
        c.img.rotation = Math.sin(c.phase * 0.85) * 0.32;

        // In Chrono Slow-Mo, temporal wake gently pulls coins toward Mossy or the pointer!
        if (this.chronoSlowMoActive) {
          const snail = this.pets.find((pt) => pt.key === 'snail');
          const magnetTargetX = snail ? snail.img.x : p.x;
          const magnetTargetY = snail ? snail.img.y - 12 : p.y;
          const mdx = magnetTargetX - c.img.x;
          const mdy = magnetTargetY - c.img.y;
          const dist = Math.hypot(mdx, mdy);
          if (dist > 15 && dist < 480) {
            c.img.x += (mdx / dist) * 90 * dt;
            c.img.y += (mdy / dist) * 90 * dt;
          }
        }

        if (c.img.y >= c.groundY) {
          c.img.y = c.groundY;
          c.landed = true;
          c.img.rotation = 0.28; // gently resting feather tilt on ground
        }
      } else {
        // When resting over slime, coin life lasts more than double the time!
        c.life -= overSlime ? worldDt * 0.45 : worldDt;
        if (c.life < 2.5) {
          c.img.setAlpha(Math.floor(c.life * 8) % 2 ? 0.2 : 1); // rapid urgent blink before vanishing
        }
        if (c.life <= 0) {
          this.burst(c.img.x, c.img.y, 0x9ca3af, 5); // puff of dust when expired
          c.collected = true;
          c.img.destroy();
          continue;
        }
      }
      if (pointerActive && Phaser.Math.Distance.Between(p.x, p.y, c.img.x, c.img.y) < 38) this.collectCoin(c);
    }
    this.coinList = this.coinList.filter((c) => !c.collected);

    // eggs hatching
    if (ws.worldId !== 5) {
      for (const s of this.spots) {
        if (!s.egg) continue;
        s.egg.rotation = Math.sin(time * 0.01) * 0.05 * (s.eggT < 5 ? 3 : 1);
        // If a bird is currently resting in the nest, it keeps the egg warm!
        const warmthMult = s.bird && !s.bird.dead ? 1.85 : 1.0;
        s.eggT -= dt * warmthMult;
        if (s.eggT <= 0) {
          this.burst(s.x, s.y - 10, 0xfff5dc, 10);
          s.egg.destroy();
          s.egg = undefined;
          const isPhoenixMother = s.eggMother?.species.key === 'phoenix';
          const species = isPhoenixMother ? 'phoenix' : 'sparrow';
          const baby = new Bird(this, s.x, s.y - 20, 0, false, isPhoenixMother, species, false);
          baby.parent = s.eggMother;
          if (s.eggFromMama) {
            baby.isMamaSpawn = true;
            s.eggFromMama = false;
          }
          this.birds.push(baby);
          s.eggMother = undefined;
          this.toast(isPhoenixMother ? '🔥 A sacred Phoenix Chick hatched!' : baby.isMamaSpawn ? '🥚 A farm songbird chick hatched from Mama Songbird!' : 'A baby songbird hatched!');
          this.refreshUi();
        } else if (s.eggT < 0) {
          s.eggT = 0;
        }
      }
    }

    for (const s of this.shops) {
      const isLocked = s.unlocked ? !s.unlocked() : false;
      if (s.unlocked) {
        const nowUnlocked = s.unlocked();
        if (nowUnlocked && !s.wasUnlocked) {
          s.wasUnlocked = true;
          playEggPieceSound(1);
          this.burst(s.btn.c.x, s.btn.c.y, 0xffd700, 16);
          this.tweens.add({
            targets: s.btn.c,
            scaleX: 1.15,
            scaleY: 1.15,
            duration: 180,
            yoyo: true,
          });
          const unlockTitle = s.title.text;
          this.toast(`✨ ${unlockTitle} Unlocked!`);
          this.refreshUi();
        }
      }
      const state: ButtonState = isLocked
        ? 'locked'
        : (!s.enabled() || (s.gem ? this.gems : this.coins) < s.cost() ? 'disabled' : 'normal');
      if (s.btn.state !== state) {
        this.setBtn(s.btn, state);
        const titleCol = state === 'locked' ? '#e2e8f0' : state === 'disabled' ? '#f5ebd6' : '#4a2c12';
        const subCol = state === 'locked' ? '#94a3b8' : state === 'disabled' ? '#fde68a' : '#7a4a22';
        const tinyCol = state === 'locked' ? '#cbd5e1' : state === 'disabled' ? '#e5d5bc' : '#5a3a1c';
        s.title?.setColor(titleCol);
        s.sub?.setColor(subCol);
        s.tiny?.setColor(tinyCol);
      }
    }

    if (this.feedMiniMenuOpen || this.sandbox) {
      this.syncLiveFeedMiniMenu();
    }

    this.stage3D?.update(worldDt, dt);
    this.shopHabitat3D?.update(dt);
  }

  /**
   * Solid Entity Physics: Prevents entities (birds, pets, predators) from clipping through each other.
   * If entities collide, they push apart elastically based on size and strength.
   * If one entity is significantly stronger/heavier than the other (e.g. Adult vs Chick, Falcon vs Bird, Bird vs Butterfly),
   * the weaker entity tumbles to the ground, shakes it off, and then flies back up!
   */
  private resolveEntityCollisions(dt: number) {
    interface Collidable {
      id: string;
      x: number;
      y: number;
      radius: number;
      strength: number;
      isGrounded: boolean;
      applyPush: (dx: number, dy: number) => void;
      onKnockdown?: (srcX: number, srcY: number) => void;
      canBeKnockedDown: boolean;
    }

    const collidables: Collidable[] = [];

    // 1. Birds
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      if (b.dead || b.hidden || !b.spr.active) continue;

      const isResting = b.state === 'rest' || !!b.spot;
      const isChick = b.stage === 0;
      const isFledgling = b.stage === 1;
      const isAdult = b.stage === 2;
      const isKing = b.stage === 3 || b.isRoyal;
      const isFalcon = b.species?.key === 'falcon';

      const radius = isChick ? 13 : isFledgling ? 17 : isAdult ? 23 : isFalcon ? 28 : 25;
      const strength = isFalcon ? 10.0 : isKing ? 7.5 : isAdult ? 5.0 : isFledgling ? 2.5 : 1.0;

      const nearFood = this.foods.some((f) => !f.eaten && Math.hypot(f.img.x - b.spr.x, f.img.y - b.spr.y) < 48);
      const isFeeding = b.state === 'seek' || b.state === 'groundForage' || nearFood;

      collidables.push({
        id: `bird_${i}`,
        x: b.spr.x,
        y: b.spr.y,
        radius,
        strength,
        isGrounded: b.state === 'groundForage' || b.state === 'shakeOff',
        applyPush: (dx, dy) => {
          if (!isResting) {
            const pushScale = isFeeding ? 0.22 : 1.0;
            b.spr.x = Phaser.Math.Clamp(b.spr.x + dx * pushScale, 50, W - 50);
            b.spr.y = Phaser.Math.Clamp(b.spr.y + dy * pushScale, 40, 615);
          }
        },
        onKnockdown: (srcX, srcY) => {
          if (!isFeeding) {
            b.knockdown(srcX, srcY);
          }
        },
        canBeKnockedDown: !isResting && !isFeeding && b.state !== 'tumble' && b.state !== 'shakeOff' && b.state !== 'tangled' && b.knockdownCooldown <= 0,
      });
    }

    // 2. Pets
    for (let i = 0; i < this.pets.length; i++) {
      const p = this.pets[i];
      if (p.fainted) continue;

      if (p.key === 'butterfly') {
        collidables.push({
          id: `pet_butterfly_${i}`,
          x: p.img.x,
          y: p.img.y,
          radius: 15,
          strength: 0.4, // Very delicate and light
          isGrounded: p.butterflyState === 'perched_flower' || (p.butterflyState as any) === 'shakeOff',
          applyPush: (dx, dy) => {
            p.img.x = Phaser.Math.Clamp(p.img.x + dx, 50, W - 50);
            p.img.y = Phaser.Math.Clamp(p.img.y + dy, 60, 615);
          },
          onKnockdown: (srcX, srcY) => {
            p.knockdown(srcX, srcY);
          },
          canBeKnockedDown: p.butterflyState !== 'tumble' && (p.butterflyState as any) !== 'shakeOff' && p.knockdownCooldown <= 0,
        });
      } else if (p.flyer) {
        // Flying bird companions like Mama Dove
        collidables.push({
          id: `pet_flyer_${i}`,
          x: p.flyer.spr.x,
          y: p.flyer.spr.y,
          radius: 25,
          strength: 6.0,
          isGrounded: false,
          applyPush: (dx, dy) => {
            p.flyer!.spr.x = Phaser.Math.Clamp(p.flyer!.spr.x + dx, 50, W - 50);
            p.flyer!.spr.y = Phaser.Math.Clamp(p.flyer!.spr.y + dy, 40, 615);
          },
          canBeKnockedDown: false,
        });
      } else {
        // Ground pets (Mossy the snail, Spiky hedgehog, Squirrel)
        const isSnail = p.key === 'snail';
        const isHedgehog = p.key === 'hedgehog';
        collidables.push({
          id: `pet_ground_${i}`,
          x: p.img.x,
          y: p.img.y - (isSnail ? 10 : 20),
          radius: 22,
          strength: isSnail ? 6.5 : isHedgehog ? 5.5 : 4.0,
          isGrounded: true,
          applyPush: (dx, dy) => {
            p.img.x = Phaser.Math.Clamp(p.img.x + dx * 0.3, 50, W - 50);
          },
          canBeKnockedDown: false,
        });
      }
    }

    // 3. Predators
    for (let i = 0; i < this.predators.length; i++) {
      const pred = this.predators[i];
      if (pred.dying || pred.gone) continue;

      const isGlutton = pred.kind === 'glutton';
      const isArboreal = pred.kind === 'spider' || pred.kind === 'snake';
      const radius = isGlutton ? 45 : 32;
      const strength = isGlutton ? 25.0 : 15.0;

      collidables.push({
        id: `pred_${i}`,
        x: pred.spr.x,
        y: pred.spr.y,
        radius,
        strength,
        isGrounded: isArboreal,
        applyPush: (dx, dy) => {
          if (isArboreal) return;
          pred.spr.x = Phaser.Math.Clamp(pred.spr.x + dx * 0.5, 60, W - 60);
          pred.spr.y = Phaser.Math.Clamp(pred.spr.y + dy * 0.5, 40, 615);
        },
        canBeKnockedDown: false,
      });
    }

    // Resolve pairwise collisions
    for (let i = 0; i < collidables.length; i++) {
      for (let j = i + 1; j < collidables.length; j++) {
        const a = collidables[i];
        const b = collidables[j];

        // Do not physically push predators away from their bird prey or knock prey out of bite range
        const isPredVsBird =
          (a.id.startsWith('pred_') && b.id.startsWith('bird_')) ||
          (b.id.startsWith('pred_') && a.id.startsWith('bird_'));
        if (isPredVsBird) continue;

        if (a.id.startsWith('bird_') && b.id.startsWith('bird_')) {
          const ba = this.birds[parseInt(a.id.slice(5), 10)];
          const bb = this.birds[parseInt(b.id.slice(5), 10)];
          const aHunting = ba?.state === 'seek' && (ba.species.behavior === 'carnivore' || ba.species.behavior === 'apex');
          const bHunting = bb?.state === 'seek' && (bb.species.behavior === 'carnivore' || bb.species.behavior === 'apex');
          if (aHunting || bHunting) continue;
        }

        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;

        if (dist < minDist && dist > 0.001) {
          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;

          // Mass distribution
          let ratioA = a.isGrounded ? 0 : b.strength / (a.strength + b.strength);
          let ratioB = b.isGrounded ? 0 : a.strength / (a.strength + b.strength);
          if (a.isGrounded && !b.isGrounded) ratioB = 1.0;
          if (b.isGrounded && !a.isGrounded) ratioA = 1.0;

          // Solid separation push
          a.applyPush(nx * overlap * ratioA, ny * overlap * ratioA);
          b.applyPush(-nx * overlap * ratioB, -ny * overlap * ratioB);

          // Predators colliding with birds or pets ALWAYS cause them to knockdown and tumble!
          const isPredCollision = a.id.startsWith('pred_') || b.id.startsWith('pred_');
          if (isPredCollision) {
            const pred = a.id.startsWith('pred_') ? a : b;
            const prey = a.id.startsWith('pred_') ? b : a;
            if (prey.canBeKnockedDown && prey.onKnockdown) {
              prey.onKnockdown(pred.x, pred.y);
            }
          } else {
            // Knockdown check based on strength disparity
            const strengthRatio = a.strength >= b.strength ? a.strength / b.strength : b.strength / a.strength;
            if (strengthRatio >= 1.7) {
              const stronger = a.strength >= b.strength ? a : b;
              const weaker = a.strength >= b.strength ? b : a;

              if (weaker.canBeKnockedDown && weaker.onKnockdown) {
                weaker.onKnockdown(stronger.x, stronger.y);
              }
            } else {
              // Similar strength bump: soft gentle push & bump sound
              if (Math.random() < 0.10) {
                playEntityBumpSound();
              }
            }
          }
        }
      }
    }
  }

  // ---------- Contextual Zoom & Freeze Tutorial (Stage 1-1 + Lower-Bar Shop Unlocks) ----------
  private isTutorialEnabled(): boolean {
    return (
      !this.sandbox &&
      !this.testSandbox &&
      !this.timeTrial &&
      !this.challengeId &&
      !this.roguelike &&
      !this.tutorialSkipped &&
      !this.ended
    );
  }

  private getSeenShopUnlocks(): Set<string> {
    try {
      const raw = localStorage.getItem('aviary_seen_shop_unlocks_v1');
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set<string>();
  }

  private markShopUnlockSeen(title: string) {
    const set = this.getSeenShopUnlocks();
    set.add(title);
    try {
      localStorage.setItem('aviary_seen_shop_unlocks_v1', JSON.stringify([...set]));
    } catch {}
  }

  private checkTutorialTriggers(): boolean {
    if (!this.isTutorialEnabled()) return false;

    const inCombat = this.predators.some((p) => !p.dying && p.kind !== 'glutton');

    // Stage 1-1 Guided Progression:
    // 1) Feeding -> 2) Growth -> 3) Feather Drop -> 4) Egg -> [Buy Egg 1] -> 5) Hawk!
    if (this.level === 1) {
      // Step 1: Feeding (First Hungry Bird)
      if (!this.tutSeen.has('hungry')) {
        if (this.stagePlayTime > 2.0) {
          const hungryBird = this.birds.find((b) => !b.dead && !b.hidden && b.fullness <= 52);
          if (hungryBird) {
            this.startTutorialStep(
              'hungry',
              hungryBird.spr.x,
              hungryBird.spr.y,
              1.36,
              0xfbbf24,
              '🌱 YOUR CHICK IS HUNGRY!',
              'Hungry birds show an overhead ▼ arrow (White → Yellow → Red as hunger worsens)! Click near your chick to drop a Seed (5 🪶)!'
            );
            return true;
          }
        }
        return false;
      }

      // Step 2: Growth (Chick grows into Fledgling)
      if (!this.tutSeen.has('fledgling')) {
        const fledg = this.birds.find((b) => !b.dead && !b.hidden && b.stage >= 1);
        if (fledg) {
          this.startTutorialStep(
            'fledgling',
            fledg.spr.x,
            fledg.spr.y,
            1.32,
            0x4ade80,
            '🐥 YOUR CHICK GREW!',
            'Well-fed chicks grow into Fledglings! Grown birds produce valuable Feathers and unlock new items in the lower bar! [Click anywhere]'
          );
          return true;
        }
        return false;
      }

      // Step 3: Feather Drop (hover to scoop into Bank!)
      if (!this.tutSeen.has('coin')) {
        const coin = this.coinList.find((c) => !c.collected && !c.isBeetle && !c.isNectar && (c.landed || c.img.y >= 400));
        if (coin) {
          this.startTutorialStep(
            'coin',
            coin.img.x,
            coin.img.y,
            1.38,
            0xfacc15,
            '🪶 FEATHER DROPPED!',
            'Feathers are your sanctuary currency! Simply hover your cursor over the Feather to scoop it into your Bank!',
            { targetCoin: coin }
          );
          return true;
        }
        return false;
      }

      // Step 4: Sanctuary Egg (right after Feather Drop, zooms onto Egg card!)
      if (!this.tutSeen.has('egg_piece')) {
        const eggShop = this.shops.find((s) => s.title.text === 'Egg');
        if (eggShop && (eggShop.unlocked ? eggShop.unlocked() : true)) {
          const canBuyNow = this.eggs === 0 && this.coins >= eggShop.cost();
          this.startTutorialStep(
            'egg_piece',
            eggShop.btn.c.x,
            eggShop.btn.c.y,
            1.38,
            0x38bdf8,
            '🥚 SANCTUARY EGG UNLOCKED!',
            canBuyNow
              ? 'Buy all 3 Egg Pieces to fill the Sanctuary Egg & rescue a Companion Pet! Click the Egg card now to buy Piece 1/3!'
              : `Save up ${eggShop.cost()} 🪶 and buy all 3 Egg Pieces here to fill the Sanctuary Egg & rescue a Companion Pet! [Click anywhere]`
          );
          return true;
        }
        return false;
      }

      // Step 5: Hawk Spawn (gated until AFTER you buy your first Egg piece!)
      if (!this.tutSeen.has('enemy') && this.eggs >= 1) {
        const pr = this.predators.find(
          (p) => !p.dying && p.kind !== 'glutton' && p.spr.x >= 125 && p.spr.x <= W - 125 && p.spr.y >= 80 && p.spr.y <= 530
        );
        if (pr) {
          this.startTutorialStep(
            'enemy',
            pr.spr.x,
            pr.spr.y,
            1.36,
            0xef4444,
            '⚠️ PREDATOR ATTACK!',
            'A Scout Hawk is hunting your flock! Click directly on the Hawk repeatedly to fire your weapon and drive it away!',
            { targetPred: pr }
          );
          return true;
        }
      }
    }

    // Lower-Bar Shop Unlock Spotlights (explains every newly unlocked lower-bar button!)
    if (!inCombat && (this.level > 1 || (this.eggs >= 1 && this.tutSeen.has('enemy')))) {
      const shopDescriptions: Record<string, [string, string]> = {
        'Food Quality': [
          '🌿 FOOD QUALITY UNLOCKED!',
          'Upgrades your seeds into richer Maple Seeds & Superfood Grubs that restore more hunger and grow birds faster!',
        ],
        'More Food': [
          '🌾 MORE FOOD UNLOCKED!',
          'Increases how many seeds you can drop in the air at once so feeding a big flock is effortless!',
        ],
        Slingshot: [
          '🎯 WEAPON UPGRADE UNLOCKED!',
          'Upgrades your weapon power so fewer clicks repel dangerous canopy predators!',
        ],
        Falcon: [
          '🦅 GUARDIAN FALCON UNLOCKED!',
          'Adopts a fierce carnivore raptor that drops high-value chests! Keep Feeder Chicks stocked for it to hunt.',
        ],
        Mama: [
          '🕊️ MAMA DOVE UNLOCKED!',
          'Nurturing flock mother that incubates woven branch nests to hatch free new chicks!',
        ],
        'Tree Creeper': [
          '🦎 TREE CREEPER UNLOCKED!',
          'Nimble bark-climber that patrols tree trunks and drops valuable River Pearls!',
        ],
        Toucan: [
          '🦜 RAINBOW TOUCAN UNLOCKED!',
          'Exotic canopy bird with a hearty appetite that drops rich tropical treasures!',
        ],
        'Cinder Gecko': [
          '🔥 CINDER GECKO UNLOCKED!',
          'Warm-blooded volcanic lizard that climbs branches and drops radiant Sun Amber!',
        ],
        'Sugar Glider': [
          '🐿️ SUGAR GLIDER UNLOCKED!',
          'Acrobatic glider that swoops between branches and harvests sweet Amber Nectar!',
        ],
      };

      const seenUnlocks = this.getSeenShopUnlocks();
      for (const s of this.shops) {
        const sTitle = s.title.text;
        const info = shopDescriptions[sTitle];
        if (!info) continue;
        if (seenUnlocks.has(sTitle) || this.tutSeen.has(`shop_${sTitle}`)) continue;
        const isUnlocked = s.unlocked ? s.unlocked() : true;
        if (isUnlocked) {
          this.markShopUnlockSeen(sTitle);
          const canAfford = s.enabled() && this.coins >= s.cost();
          this.startTutorialStep(
            `shop_${sTitle}`,
            s.btn.c.x,
            s.btn.c.y,
            1.38,
            0xfbbf24,
            info[0],
            `${info[1]} ${canAfford ? '[Click card to buy, or click anywhere]' : '[Click anywhere to continue]'}`,
            { targetShopTitle: sTitle }
          );
          return true;
        }
      }
    }

    return false;
  }

  private startTutorialStep(
    id: string,
    focusX: number,
    focusY: number,
    zoom: number,
    color: number,
    title: string,
    desc: string,
    extra: { targetCoin?: Coin; targetPred?: Predator; targetShopTitle?: string } = {}
  ) {
    this.clearActiveTutorial(true);
    this.tutSeen.add(id);

    const cam = this.cameras.main;
    if (zoom > 1.01) {
      const halfW = W / (2 * zoom);
      const halfH = H / (2 * zoom);
      const cx = Phaser.Math.Clamp(focusX, halfW, W - halfW);
      const cy = Phaser.Math.Clamp(focusY, halfH, H - halfH);
      cam.zoomTo(zoom, 300, 'Cubic.easeOut', true);
      cam.pan(cx, cy, 300, 'Cubic.easeOut', true);
    }

    const ringGfx = this.add.graphics().setDepth(1040);
    const card = this.add.container(W / 2, 86).setDepth(1050);

    const cardW = 640;
    const cardH = 98;
    const bg = this.add.graphics();
    bg.fillStyle(0x0f172a, 0.94);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
    bg.lineStyle(2.5, color, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);

    const hexCol = '#' + color.toString(16).padStart(6, '0');
    const tTxt = this.add
      .text(0, -24, title, {
        fontFamily: FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: hexCol,
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const dTxt = this.add
      .text(0, 12, desc, {
        fontFamily: FONT,
        fontSize: '13.5px',
        color: '#f1f5f9',
        align: 'center',
        wordWrap: { width: cardW - 44 },
      })
      .setOrigin(0.5);

    const skipTxt = this.add
      .text(cardW / 2 - 14, -cardH / 2 + 14, 'Skip Tutorials ✕', {
        fontFamily: FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5);

    card.add([bg, tTxt, dTxt, skipTxt]);

    this.activeTutorial = {
      id,
      focusX,
      focusY,
      zoom,
      color,
      targetCoin: extra.targetCoin,
      targetPred: extra.targetPred,
      targetShopTitle: extra.targetShopTitle,
      ringGfx,
      card,
      pulseT: 0,
    };
  }

  private updateActiveTutorial(dt: number) {
    const tut = this.activeTutorial;
    if (!tut) return;
    tut.pulseT += dt * 4.2;

    // Hover-to-collect during the Feather tutorial (no click needed!)
    if (tut.id === 'coin' && tut.targetCoin) {
      if (tut.targetCoin.collected) {
        this.clearActiveTutorial(false);
        return;
      }
      const ptr = this.input.activePointer;
      if (ptr && tut.pulseT > 0.35) {
        const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
        const dist = Phaser.Math.Distance.Between(wp.x, wp.y, tut.focusX, tut.focusY);
        if (dist < 56) {
          this.collectCoin(tut.targetCoin, tut.focusX, tut.focusY);
          this.clearActiveTutorial(false);
          return;
        }
      }
    }

    const cam = this.cameras.main;
    const z = cam.zoom || 1;
    const placeBottom = tut.focusY < H * 0.44;
    const cy = placeBottom ? cam.worldView.bottom - 68 / z : cam.worldView.top + 68 / z;
    tut.card.setPosition(cam.worldView.centerX, cy);
    tut.card.setScale(1 / z);

    const g = tut.ringGfx;
    g.clear();
    const r = 52 + Math.sin(tut.pulseT) * 7;
    g.lineStyle(3.5 / z, tut.color, 0.95);
    g.strokeCircle(tut.focusX, tut.focusY, r);
    g.lineStyle(1.8 / z, 0xffffff, 0.7);
    g.strokeCircle(tut.focusX, tut.focusY, r + 9);
  }

  private handleTutorialClick(p: Phaser.Input.Pointer) {
    const tut = this.activeTutorial;
    if (!tut) return;

    const cam = this.cameras.main;
    const z = cam.zoom || 1;
    const wx = p.worldX;
    const wy = p.worldY;

    // Check if player clicked "Skip Tutorials ✕" in top-right of card
    const localX = (wx - tut.card.x) * z;
    const localY = (wy - tut.card.y) * z;
    if (localX > 180 && localX <= 325 && localY >= -52 && localY <= -18) {
      this.tutorialSkipped = true;
      this.clearActiveTutorial(false);
      return;
    }

    if (tut.id === 'hungry') {
      const dropX = Phaser.Math.Clamp(wx, 60, W - 60);
      const dropY = Phaser.Math.Clamp(wy, 70, 545);
      this.dropFood(dropX, dropY, this.coins < FOOD_COST);
      this.clearActiveTutorial(false);
    } else if (tut.id === 'coin') {
      if (tut.targetCoin && !tut.targetCoin.collected) {
        this.collectCoin(tut.targetCoin, tut.targetCoin.img.x, tut.targetCoin.img.y);
      }
      this.clearActiveTutorial(false);
    } else if (tut.id === 'egg_piece') {
      const eggShop = this.shops.find((s) => s.title.text === 'Egg');
      if (eggShop && this.eggs === 0 && Phaser.Math.Distance.Between(wx, wy, eggShop.btn.c.x, eggShop.btn.c.y) < 82) {
        const unlocked = eggShop.unlocked ? eggShop.unlocked() : true;
        if (unlocked && eggShop.enabled() && this.coins >= eggShop.cost()) {
          playShopBuySound();
          eggShop.buy();
          this.refreshUi();
        }
      }
      this.clearActiveTutorial(false);
    } else if (tut.id === 'enemy') {
      const pr = tut.targetPred;
      if (pr && !pr.dying) {
        const dist = Phaser.Math.Distance.Between(wx, wy, pr.spr.x, pr.spr.y);
        if (dist > pr.radius + 95) {
          // Guide player to click right on the Hawk!
          this.burst(pr.spr.x, pr.spr.y, 0xef4444, 6);
          return;
        }
        pr.hit(WEAPON_DMG[this.weapon], pr.spr.x, pr.spr.y);
        playWeaponSound(this.weapon);
        this.playAttackFx(this.weapon, pr.spr.x, pr.spr.y, pr);
      }
      this.clearActiveTutorial(false);
    } else {
      this.clearActiveTutorial(false);
    }
  }

  private clearActiveTutorial(instant: boolean) {
    if (this.activeTutorial) {
      this.activeTutorial.ringGfx.destroy();
      this.activeTutorial.card.destroy();
      this.activeTutorial = undefined;
      if (!instant) {
        this.tutCooldown = 1.6;
      }
    }
    const cam = this.cameras?.main;
    if (cam) {
      cam.zoomEffect?.reset();
      cam.panEffect?.reset();
      if (instant) {
        cam.setZoom(1);
        cam.centerOn(W / 2, H / 2);
      } else {
        cam.zoomTo(1, 260, 'Cubic.easeOut', true);
        cam.pan(W / 2, H / 2, 260, 'Cubic.easeOut', true);
      }
    }
  }
}

