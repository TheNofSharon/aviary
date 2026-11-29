export type RelicRarity = 'Common' | 'Rare' | 'Mythic' | 'Cursed';

export interface RoguelikeRunState {
  floor: number;
  floorTimer: number;
  relics: string[];
  dmgBonus: number;
  fireRateMult: number;
  splashRatio: number;
  bountyBonus: number;
  coinMult: number;
  freeFood: boolean;
  magnetAura: boolean;
  ironBark: boolean;
  chorusTimer: number;
  wildfireTimer: number;
  predatorSpeedMult: number;
  growthMult: number;
  draftOpen: boolean;
  predatorsSlain: number;
  extraPredatorsNextFloor: number;
}

export interface RelicCallbacks {
  addCoins: (amount: number) => void;
  spawnBirds: (count: number, stage?: number) => void;
  recruitRandomPet: () => string | null;
  buffAllPetsHp: (bonusMaxHp: number) => void;
  healAllFlock: () => void;
}

export interface RelicDef {
  id: string;
  name: string;
  icon: string;
  rarity: RelicRarity;
  desc: string;
  apply: (state: RoguelikeRunState, cb: RelicCallbacks) => void;
}

export const ROGUELIKE_RELICS: RelicDef[] = [
  {
    id: 'razor_talons',
    name: 'Razor Talons',
    icon: '⚔️',
    rarity: 'Common',
    desc: '+3 Weapon Click Damage against all predators.',
    apply: (s) => {
      s.dmgBonus += 3;
    },
  },
  {
    id: 'hyper_trigger',
    name: 'Hyper Trigger',
    icon: '⚡',
    rarity: 'Rare',
    desc: 'Weapon fires 28% faster.',
    apply: (s) => {
      s.fireRateMult *= 0.72;
    },
  },
  {
    id: 'chain_shock',
    name: 'Chain Shock',
    icon: '💥',
    rarity: 'Mythic',
    desc: 'Weapon hits deal 40% splash damage to nearby predators.',
    apply: (s) => {
      s.splashRatio += 0.4;
    },
  },
  {
    id: 'bounty_hunter',
    name: 'Bounty Hunter',
    icon: '🎯',
    rarity: 'Common',
    desc: 'Slaying any predator drops +$40 bonus coins.',
    apply: (s) => {
      s.bountyBonus += 40;
    },
  },
  {
    id: 'golden_seed',
    name: 'Golden Seed',
    icon: '🌱',
    rarity: 'Common',
    desc: 'All bird coin & gem drops are worth +35% more.',
    apply: (s) => {
      s.coinMult += 0.35;
    },
  },
  {
    id: 'twin_hatchery',
    name: 'Twin Hatchery',
    icon: '🐣',
    rarity: 'Rare',
    desc: 'Spawn 2 young songbirds & birds grow 35% faster.',
    apply: (s, cb) => {
      s.growthMult += 0.35;
      cb.spawnBirds(2, 1);
    },
  },
  {
    id: 'feast_charm',
    name: 'Feast Charm',
    icon: '🍞',
    rarity: 'Mythic',
    desc: 'Food pellets cost $0 for the rest of the run!',
    apply: (s) => {
      s.freeFood = true;
    },
  },
  {
    id: 'magnet_aura',
    name: 'Magnet Aura',
    icon: '🧲',
    rarity: 'Rare',
    desc: 'Automatically collects dropped coins & gems.',
    apply: (s) => {
      s.magnetAura = true;
    },
  },
  {
    id: 'random_companion',
    name: 'Wild Ally',
    icon: '🐾',
    rarity: 'Rare',
    desc: 'Recruit a random companion pet & heal your flock.',
    apply: (_s, cb) => {
      cb.recruitRandomPet();
      cb.healAllFlock();
    },
  },
  {
    id: 'iron_bark',
    name: 'Iron Bark',
    icon: '🛡️',
    rarity: 'Common',
    desc: 'All companions gain +40 Max HP and full heal.',
    apply: (s, cb) => {
      s.ironBark = true;
      cb.buffAllPetsHp(40);
    },
  },
  {
    id: 'chorus_of_life',
    name: 'Chorus of Life',
    icon: '🎵',
    rarity: 'Rare',
    desc: 'Every 9s, birds restore 18% hunger & pets heal +18 HP.',
    apply: (s) => {
      s.chorusTimer = Math.min(s.chorusTimer, 9);
    },
  },
  {
    id: 'wildfire_quill',
    name: 'Wildfire Quill',
    icon: '🔥',
    rarity: 'Mythic',
    desc: 'Every 4.5s, companions fire a 12-dmg bolt at a predator.',
    apply: (s) => {
      s.wildfireTimer = Math.min(s.wildfireTimer, 4.5);
    },
  },
  {
    id: 'blood_pact',
    name: 'Blood Pact',
    icon: '🩸',
    rarity: 'Cursed',
    desc: '+6 Weapon Damage & +50% Coins, but predators move 20% faster.',
    apply: (s) => {
      s.dmgBonus += 6;
      s.coinMult += 0.5;
      s.predatorSpeedMult += 0.2;
    },
  },
  {
    id: 'greed_idol',
    name: 'Greed Idol',
    icon: '💎',
    rarity: 'Cursed',
    desc: 'Gain +$350 immediately, but next floor spawns 1 extra predator.',
    apply: (s, cb) => {
      s.extraPredatorsNextFloor += 1;
      cb.addCoins(350);
    },
  },
];

export function createRoguelikeState(): RoguelikeRunState {
  return {
    floor: 1,
    floorTimer: 40,
    relics: [],
    dmgBonus: 0,
    fireRateMult: 1,
    splashRatio: 0,
    bountyBonus: 0,
    coinMult: 1,
    freeFood: false,
    magnetAura: false,
    ironBark: false,
    chorusTimer: 9,
    wildfireTimer: 4.5,
    predatorSpeedMult: 1,
    growthMult: 1,
    draftOpen: false,
    predatorsSlain: 0,
    extraPredatorsNextFloor: 0,
  };
}

export function pickRelicChoices(state: RoguelikeRunState, count = 3): RelicDef[] {
  // Prefer relics not already stacked 2+ times, keeping Cursed relics rare
  const pool = [...ROGUELIKE_RELICS].filter((r) => {
    if (r.id === 'free_food' && state.freeFood) return false;
    if (r.id === 'feast_charm' && state.freeFood) return false;
    if (r.id === 'magnet_aura' && state.magnetAura) return false;
    return true;
  });
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

const BEST_FLOOR_KEY = 'insaterrarium_roguelike_best_floor';

export function getBestRoguelikeFloor(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(BEST_FLOOR_KEY) || 0));
  } catch {
    return 0;
  }
}

export function saveBestRoguelikeFloor(floor: number): number {
  const best = Math.max(getBestRoguelikeFloor(), floor);
  try {
    localStorage.setItem(BEST_FLOOR_KEY, String(best));
  } catch {
    // ignore storage errors
  }
  return best;
}
