import * as THREE from 'three';

export type SurvivorId = 'bear' | 'cat' | 'kitsune' | 'hummingbird';

export interface SurvivorDef {
  id: SurvivorId;
  name: string;
  role: string;
  archetype: 'melee' | 'assassin' | 'mage' | 'marksman';
  color: string;
  maxHp: number;
  speed: number;
  damage: number;
  fireRate: number;
  maxJumps: number;
  summary: string;
  m1Name: string;
  m1Desc: string;
  m2Name: string;
  m2Desc: string;
  m2Cd: number;
  shiftName: string;
  shiftDesc: string;
  shiftCd: number;
  rName: string;
  rDesc: string;
  rCd: number;
}

export const ROR2_SURVIVORS: SurvivorDef[] = [
  {
    id: 'bear',
    name: 'Grizzly Brawler',
    role: 'MELEE BRUISER',
    archetype: 'melee',
    color: '#f59e0b',
    maxHp: 225,
    speed: 12.2,
    damage: 34,
    fireRate: 0.44,
    maxJumps: 1,
    summary: 'Heavy frontline tank with wide melee cleaves, ground slams, and a trampling bull charge.',
    m1Name: 'Paw Cleave',
    m1Desc: 'Wide melee arc swipe with knockback',
    m2Name: 'Earthshaker Slam',
    m2Desc: 'Shockwave ring damaging & stunning nearby foes',
    m2Cd: 4.5,
    shiftName: 'Bull Charge',
    shiftDesc: 'Stampede forward, trampling enemies on contact',
    shiftCd: 5.0,
    rName: 'Ursine Roar',
    rDesc: 'Heal 18% HP & gain +45% Attack Speed + Armor for 5s',
    rCd: 11.0,
  },
  {
    id: 'cat',
    name: 'Prowling Lynx',
    role: 'MELEE ASSASSIN',
    archetype: 'assassin',
    color: '#38bdf8',
    maxHp: 145,
    speed: 15.2,
    damage: 24,
    fireRate: 0.25,
    maxJumps: 2,
    summary: 'Hyper-mobile melee hunter that bleeds prey, pounces across terrain, and ambushes packs.',
    m1Name: 'Claw Flurry',
    m1Desc: 'Fast melee slashes that inflict Bleed',
    m2Name: 'Predator Pounce',
    m2Desc: 'Ballistic leap toward crosshair with AoE impact',
    m2Cd: 3.8,
    shiftName: 'Shadow Stalk',
    shiftDesc: 'Speed burst + stealth; next strike is a 2x Crit',
    shiftCd: 4.5,
    rName: 'Frenzy Ambush',
    rDesc: 'Chain-slash up to 5 nearby enemies rapidly',
    rCd: 9.0,
  },
  {
    id: 'kitsune',
    name: 'Kitsune Mystic',
    role: 'SPIRIT MAGE',
    archetype: 'mage',
    color: '#c084fc',
    maxHp: 155,
    speed: 13.5,
    damage: 20,
    fireRate: 0.30,
    maxJumps: 2,
    summary: 'Mystic fox conjuring homing foxfire wisps, spirit pillars, and an orbiting phantom swarm.',
    m1Name: 'Foxfire Wisps',
    m1Desc: 'Homing spirit bolts curving toward enemies',
    m2Name: 'Soul Eruption',
    m2Desc: 'Detonate a spirit pillar at crosshair (Burn AoE)',
    m2Cd: 4.2,
    shiftName: 'Nine-Tail Blink',
    shiftDesc: 'Instant spirit teleport leaving an ember burst',
    shiftCd: 4.2,
    rName: 'Phantom Swarm',
    rDesc: 'Summon 6 orbiting wisps that auto-seek foes for 7s',
    rCd: 10.0,
  },
  {
    id: 'hummingbird',
    name: 'Hummingbird Sniper',
    role: 'AERIAL MARKSMAN',
    archetype: 'marksman',
    color: '#34d399',
    maxHp: 125,
    speed: 16.0,
    damage: 22,
    fireRate: 0.20,
    maxJumps: 3,
    summary: 'Airborne sniper with triple-jump & hover, piercing beak lance, and precision needles.',
    m1Name: 'Nectar Needle',
    m1Desc: 'High-velocity precision dart along crosshair',
    m2Name: 'Beak Lance',
    m2Desc: 'Instant piercing emerald beam through all foes',
    m2Cd: 4.0,
    shiftName: 'Zip Flutter',
    shiftDesc: 'Directional air-dash + upward lift',
    shiftCd: 3.2,
    rName: 'Tailwind Barrage',
    rDesc: 'Launch 10 homing emerald needles in a fan',
    rCd: 8.5,
  },
];

export interface Ror2ItemDef {
  id: string;
  name: string;
  icon: string;
  rarity: 'Common' | 'Uncommon' | 'Legendary';
  color: number;
  desc: string;
  attachMesh: (head: THREE.Object3D, body: THREE.Object3D, stack: number) => THREE.Object3D | null;
}

export const ROR2_ITEMS: Ror2ItemDef[] = [
  {
    id: 'soldiers_quill',
    name: "Soldier's Quill",
    icon: '🪶',
    rarity: 'Common',
    color: 0x38bdf8,
    desc: '+20% Attack Speed per stack',
    attachMesh: (head, _body, stack) => {
      if (stack > 1) return null;
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.78, 8),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75 })
      );
      m.position.set(0, 0.48, 0.08);
      m.rotation.x = 0.38;
      head.add(m);
      return m;
    },
  },
  {
    id: 'crit_lens',
    name: "Hunter's Lens",
    icon: '🔍',
    rarity: 'Common',
    color: 0xef4444,
    desc: '+15% Critical Strike Chance (2x dmg)',
    attachMesh: (head, _body, stack) => {
      if (stack > 1) return null;
      const grp = new THREE.Group();
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.05, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 })
      );
      const glass = new THREE.Mesh(
        new THREE.CircleGeometry(0.21, 16),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      grp.add(rim, glass);
      grp.position.set(0.26, 0.08, -0.32);
      head.add(grp);
      return grp;
    },
  },
  {
    id: 'wax_wing',
    name: 'Wax Wing',
    icon: '🪽',
    rarity: 'Common',
    color: 0xfde047,
    desc: '+16% Move Speed & +1 Extra Jump',
    attachMesh: (_head, body, stack) => {
      if (stack > 1) return null;
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.65 });
      for (const s of [-1, 1]) {
        const vane = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 0.36), mat);
        vane.position.set(s * 0.62, 0.38, 0.08);
        vane.rotation.z = s * 0.38;
        vane.rotation.y = s * -0.25;
        grp.add(vane);
      }
      body.add(grp);
      return grp;
    },
  },
  {
    id: 'gasoline_vial',
    name: 'Ember Vial',
    icon: '🔥',
    rarity: 'Uncommon',
    color: 0xf97316,
    desc: 'Slaying enemies triggers a fiery AoE explosion',
    attachMesh: (_head, body, stack) => {
      if (stack > 1) return null;
      const grp = new THREE.Group();
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.64, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.75 })
      );
      tank.rotation.z = Math.PI * 0.5;
      grp.add(tank);
      grp.position.set(0, 0.46, 0.22);
      body.add(grp);
      return grp;
    },
  },
  {
    id: 'medkit',
    name: 'Sanctuary Kit',
    icon: '💚',
    rarity: 'Common',
    color: 0x22c55e,
    desc: '+25 Max HP & +2.5 HP/sec regeneration',
    attachMesh: (_head, body, stack) => {
      if (stack > 1) return null;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.34, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.65 })
      );
      box.position.set(-0.56, 0.16, 0.14);
      body.add(box);
      return box;
    },
  },
  {
    id: 'ukulele',
    name: 'Storm Halo',
    icon: '⚡',
    rarity: 'Uncommon',
    color: 0x06b6d4,
    desc: 'Hits arc Chain Lightning to nearby foes',
    attachMesh: (head, _body, stack) => {
      if (stack > 1) return null;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.055, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.0 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.66, 0);
      head.add(ring);
      return ring;
    },
  },
  {
    id: 'armor_plate',
    name: 'Bronze Pauldrons',
    icon: '🛡️',
    rarity: 'Common',
    color: 0xd97706,
    desc: 'Reduces incoming damage by 20%',
    attachMesh: (_head, body, stack) => {
      if (stack > 1) return null;
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x92400e,
        emissiveIntensity: 0.45,
        metalness: 0.7,
        roughness: 0.28,
      });
      for (const s of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat);
        pad.position.set(s * 0.62, 0.32, -0.18);
        pad.rotation.z = s * -0.42;
        grp.add(pad);
      }
      body.add(grp);
      return grp;
    },
  },
  {
    id: 'crowbar',
    name: 'Apex Talons',
    icon: '💎',
    rarity: 'Legendary',
    color: 0xf43f5e,
    desc: '+40% bonus damage to healthy (>70% HP) enemies',
    attachMesh: (head, _body, stack) => {
      if (stack > 1) return null;
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.44, 5),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.85 })
      );
      crown.position.set(0, 0.52, -0.08);
      head.add(crown);
      return crown;
    },
  },
];

export interface BiomeDef {
  name: string;
  skyTop: number;
  fogColor: number;
  groundColor: number;
  rockColor: number;
  treeColor: number;
  accentColor: number;
}

export const ROR2_BIOMES: BiomeDef[] = [
  {
    name: 'Sunlit Sanctuary Plains',
    skyTop: 0x7dd3fc,
    fogColor: 0xbae6fd,
    groundColor: 0x4ade80,
    rockColor: 0x64748b,
    treeColor: 0x15803d,
    accentColor: 0xfde047,
  },
  {
    name: 'Twilight Pine Highlands',
    skyTop: 0x312e81,
    fogColor: 0x4338ca,
    groundColor: 0x1e3a5f,
    rockColor: 0x475569,
    treeColor: 0x0f766e,
    accentColor: 0xa855f7,
  },
  {
    name: 'Volcanic Roost',
    skyTop: 0x450a0a,
    fogColor: 0x7f1d1d,
    groundColor: 0x292524,
    rockColor: 0x1c1917,
    treeColor: 0x991b1b,
    accentColor: 0xf97316,
  },
];
