/**
 * Sanctuary Synergy Definitions:
 * - Pet-to-Pet Synergies: activated when 2+ companions from a synergy group are brought together.
 * - Flock Synergies: activated in-game when specific companions pair with your live bird flock.
 */

export interface SynergyDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  accentHex: number;
  pets: string[];
  minCount: number;
  shortEffect: string;
  desc: string;
}

export const PET_SYNERGIES: SynergyDef[] = [
  {
    id: 'forest_choir',
    name: 'Forest Choir',
    icon: '🎵',
    color: '#fde047',
    accentHex: 0xfacc15,
    pets: ['robin', 'cricket', 'nightingale'],
    minCount: 2,
    shortEffect: '-20% song cooldown • +20% song coins',
    desc: 'Rusty, Chirpy & Melody harmonize: song/lullaby cooldowns drop 20% and song coins gain +20%.',
  },
  {
    id: 'canopy_air_force',
    name: 'Canopy Air Force',
    icon: '💨',
    color: '#7dd3fc',
    accentHex: 0x38bdf8,
    pets: ['hummingbird', 'butterfly', 'dragonfly'],
    minCount: 2,
    shortEffect: 'Slower seed fall • +25% Dart strike',
    desc: 'Aerial flyers create a thermal updraft: seeds fall 15% slower and Dart deals +25% air-strike damage.',
  },
  {
    id: 'fortress_sanctuary',
    name: 'Fortress Sanctuary',
    icon: '🛡️',
    color: '#fda4af',
    accentHex: 0xf43f5e,
    pets: ['porcupine', 'hound', 'otter'],
    minCount: 2,
    shortEffect: '+35% counter dmg • +0.5s stun',
    desc: 'Bristle, Bramble & Gully lock down the sanctuary: counter-attacks deal +35% damage and stuns last 0.5s longer.',
  },
  {
    id: 'chrono_alchemy',
    name: 'Chrono Alchemy',
    icon: '⏳',
    color: '#5eead4',
    accentHex: 0x14b8a6,
    pets: ['snail', 'badger', 'hen'],
    minCount: 2,
    shortEffect: '+1.5s Chrono Time • +25% treasure value',
    desc: 'Time dilation enriches harvests: Chrono Snail Time lasts +1.5s longer and truffles/golden eggs pay +25%.',
  },
  {
    id: 'shadow_fang',
    name: 'Shadow & Fang',
    icon: '🥷',
    color: '#c4b5fd',
    accentHex: 0x8b5cf6,
    pets: ['magpie', 'ferret', 'chameleon'],
    minCount: 2,
    shortEffect: '+30% clone & bite damage',
    desc: 'Grimm, Fang & Echo strike from the shadows: Shadow Clones and aerial bites deal +30% damage.',
  },
  {
    id: 'solar_guardians',
    name: 'Solar Guardians',
    icon: '☀️',
    color: '#fdba74',
    accentHex: 0xf97316,
    pets: ['firefly', 'phoenix_chick', 'hen'],
    minCount: 2,
    shortEffect: '+50% shield burn • 25% faster revive',
    desc: 'Radiant light empowers protection: Light Shield flash-burn deals +50% damage and Asher revives 25% faster.',
  },
  {
    id: 'nursery_caretakers',
    name: 'Nursery Caretakers',
    icon: '🥚',
    color: '#f9a8d4',
    accentHex: 0xec4899,
    pets: ['mama', 'woodpecker', 'otter'],
    minCount: 2,
    shortEffect: '25% faster egg hatch & richer seeds',
    desc: 'Coordinated nesting: Mama Songbird hatches eggs 25% faster and Pip drums extra-nourishing seeds.',
  },
  {
    id: 'tactical_recon',
    name: 'Tactical Recon',
    icon: '🎯',
    color: '#86efac',
    accentHex: 0x22c55e,
    pets: ['owl', 'squirrel', 'frog'],
    minCount: 2,
    shortEffect: '+35% Acorn & Tongue Punch dmg',
    desc: 'Hoot marks predator weak spots: Nutty’s acorns and Bouncer’s tongue punches deal +35% damage.',
  },
  {
    id: 'burrow_harvest',
    name: 'Burrow Harvest',
    icon: '💎',
    color: '#fcd34d',
    accentHex: 0xeab308,
    pets: ['hedgehog', 'badger', 'mole'],
    minCount: 2,
    shortEffect: '+20% ground coins, truffles & bursts',
    desc: 'Underground crew: Spike, Barnaby & Rocky boost all ground-collected coins, truffles, and pinecone bursts by +20%.',
  },
];

export interface ActiveSynergy extends SynergyDef {
  matchedPets: string[];
}

/** Returns all Pet-to-Pet synergies active for the given companion keys. */
export function getActivePetSynergies(petKeys: string[]): ActiveSynergy[] {
  const unique = new Set(petKeys);
  const result: ActiveSynergy[] = [];
  for (const syn of PET_SYNERGIES) {
    const matchedPets = syn.pets.filter((p) => unique.has(p));
    if (matchedPets.length >= syn.minCount) {
      result.push({ ...syn, matchedPets });
    }
  }
  return result;
}

/** Returns all synergies that include `petKey` and would activate or already activate with `selectedKeys`. */
export function getSynergyPartnersForPet(
  petKey: string,
  selectedKeys: string[],
): { synergy: SynergyDef; active: boolean; matchingSelected: string[] }[] {
  const unique = new Set(selectedKeys);
  const out: { synergy: SynergyDef; active: boolean; matchingSelected: string[] }[] = [];
  for (const syn of PET_SYNERGIES) {
    if (!syn.pets.includes(petKey)) continue;
    const matchingSelected = syn.pets.filter((p) => p !== petKey && unique.has(p));
    const totalWithPet = matchingSelected.length + (unique.has(petKey) ? 1 : 1);
    out.push({
      synergy: syn,
      active: matchingSelected.length > 0 && totalWithPet >= syn.minCount,
      matchingSelected,
    });
  }
  return out;
}

export interface FlockSynergyStatus {
  id: string;
  name: string;
  icon: string;
  desc: string;
  active: boolean;
}

/** Evaluates Pet + Live Bird Flock synergies inside AviaryScene. */
export function evaluateFlockSynergies(
  petKeys: string[],
  totalBirds: number,
  matureOrRoyalBirds: number,
): FlockSynergyStatus[] {
  const has = (k: string) => petKeys.includes(k);
  return [
    {
      id: 'flock_songbirds',
      name: 'Flock Harmony',
      icon: '🎶',
      desc: '4+ Birds + Songster/Mama: +12% faster bird coin drops',
      active: totalBirds >= 4 && (has('robin') || has('cricket') || has('mama') || has('nightingale')),
    },
    {
      id: 'flock_hunters',
      name: 'Apex Watch',
      icon: '🦅',
      desc: '2+ Adult/Royal Birds + Sentry/Striker: +15% pet damage',
      active: matureOrRoyalBirds >= 2 && (has('owl') || has('ferret') || has('squirrel') || has('dragonfly')),
    },
    {
      id: 'flock_ground',
      name: "Forager's Bounty",
      icon: '🌾',
      desc: '3+ Birds + Ground Forager: +15% ground coin bonus',
      active: totalBirds >= 3 && (has('hedgehog') || has('badger') || has('mole')),
    },
  ];
}
