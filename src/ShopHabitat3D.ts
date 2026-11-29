import * as THREE from 'three';
import Phaser from 'phaser';
import { getSharedRenderer } from './Stage3D';
import { Songbird3D, apply3DColorVariant } from './bird3d';
import type { BirdColorVariant } from './data';
import { Hedgehog3D } from './hedgehog3d';
import { Squirrel3D } from './squirrel3d';
import { Badger3D } from './badger3d';
import { Porcupine3D } from './porcupine3d';
import { Otter3D } from './otter3d';
import { Mole3D } from './mole3d';
import { Hound3D } from './hound3d';
import { Ferret3D } from './ferret3d';
import { Frog3D } from './frog3d';
import { HornedFrog3D } from './hornedFrog3d';
import { TreeMonitor3D } from './treeMonitor3d';
import { Chameleon3D } from './chameleon3d';
import { Kitsune3D } from './kitsune3d';
import { Butterfly3D } from './butterfly3d';
import { Snail3D } from './snail3d';
import { Cricket3D } from './cricket3d';
import { Firefly3D } from './firefly3d';
import { Dragonfly3D } from './dragonfly3d';
import { Mantis3D } from './mantis3d';
import { Mama3D } from './mama3d';
import { Owl3D } from './owl3d';
import { Hummingbird3D } from './hummingbird3d';
import { Woodpecker3D } from './woodpecker3d';
import { Magpie3D } from './magpie3d';
import { Robin3D } from './robin3d';
import { GoldenHen3D } from './hen3d';
import { Nightingale3D } from './nightingale3d';
import { PhoenixChick3D } from './phoenix3d';
import { Pelican3D } from './pelican3d';
import { SugarGlider3D } from './sugarGlider3d';
import { CinderGecko3D } from './cinderGecko3d';

export type HabitatKind = 'bird_cage' | 'reptile_tank' | 'woodland_hutch' | 'insect_terrarium';

export interface ShopHabitatSlot {
  /** Screen-space box inside the modal (x, y are top-left in 1280x720 Phaser coords) */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: HabitatKind;
  /** Bird species key (e.g. 'sparrow') or pet/critter key (e.g. 'hedgehog', 'cinder_gecko') */
  speciesKey: string;
  isBird?: boolean;
  stage?: number;
  colorVariant?: BirdColorVariant;
  soldOut?: boolean;
}

interface SlotRuntime {
  slot: ShopHabitatSlot;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  creatureGroup: THREE.Group;
  tick: (dt: number, t: number) => void;
  phase: number;
}

export function getHabitatKindForKey(key: string, isBird = false): HabitatKind {
  if (isBird) {
    if (key === 'mantis') return 'insect_terrarium';
    if (key === 'chameleon' || key === 'horned_frog' || key === 'tree_monitor') return 'reptile_tank';
    return 'bird_cage';
  }
  if (key === 'frog' || key === 'horned_frog' || key === 'tree_monitor' || key === 'chameleon' || key === 'cinder_gecko') return 'reptile_tank';
  if (key === 'butterfly' || key === 'snail' || key === 'cricket' || key === 'firefly' || key === 'dragonfly' || key === 'mantis') {
    return 'insect_terrarium';
  }
  if (
    key === 'mama' ||
    key === 'owl' ||
    key === 'hummingbird' ||
    key === 'woodpecker' ||
    key === 'magpie' ||
    key === 'robin' ||
    key === 'hen' ||
    key === 'nightingale' ||
    key === 'phoenix_chick' ||
    key === 'pelican'
  ) {
    return 'bird_cage';
  }
  return 'woodland_hutch';
}

function buildEnclosure(kind: HabitatKind): THREE.Group {
  const g = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a034, roughness: 0.32, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  if (kind === 'bird_cage') {
    // Roomy brass & wood round bird cage with perch
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.32, 0.16, 22), woodMat);
    base.position.y = -0.88;
    g.add(base);

    const rimBot = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.034, 8, 28), brassMat);
    rimBot.rotation.x = Math.PI / 2;
    rimBot.position.y = -0.78;
    g.add(rimBot);

    const rimMid = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.022, 8, 28), brassMat);
    rimMid.rotation.x = Math.PI / 2;
    rimMid.position.y = 0.06;
    g.add(rimMid);

    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.034, 8, 28), brassMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = 0.90;
    g.add(rimTop);

    const cap = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.032, 8, 18), brassMat);
    cap.position.y = 1.18;
    g.add(cap);

    // Cage bars (leave a wide viewing window in front +Z so the bird is unobstructed)
    const numBars = 12;
    for (let i = 0; i < numBars; i++) {
      const a = (i / numBars) * Math.PI * 2;
      if (Math.sin(a) > 0.45) continue;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.70, 6), brassMat);
      bar.position.set(Math.cos(a) * 1.14, 0.06, Math.sin(a) * 1.14);
      g.add(bar);
    }

    // Wooden perch rod
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.0, 8), woodMat);
    perch.rotation.z = Math.PI / 2;
    perch.position.y = -0.28;
    g.add(perch);
  } else if (kind === 'reptile_tank') {
    // Terrarium frame with warm sand floor, basking rock, & heat lamp glow
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.6, metalness: 0.25 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.4), frameMat);
    floor.position.y = -0.78;
    g.add(floor);

    const sand = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 1.24), sandMat);
    sand.position.y = -0.68;
    g.add(sand);

    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), rockMat);
    rock.scale.set(1.4, 0.55, 1.1);
    rock.position.set(-0.48, -0.56, -0.15);
    g.add(rock);

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.5, 8), woodMat);
    branch.rotation.z = 1.22;
    branch.position.set(0.15, -0.25, -0.1);
    g.add(branch);

    // Frame posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.06), frameMat);
        post.position.set(sx * 1.0, -0.04, sz * 0.65);
        g.add(post);
      }
    }
    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.4), frameMat);
    topFrame.position.y = 0.72;
    g.add(topFrame);

    // Subtle glass pane
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.38, 1.26), glassMat);
    glass.position.y = -0.02;
    g.add(glass);

    // Heat lamp bulb
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    bulb.position.set(0.65, 0.60, -0.25);
    g.add(bulb);
  } else if (kind === 'insect_terrarium') {
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.22, 18), woodMat);
    base.position.y = -0.76;
    g.add(base);

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 0.08, 18), soilMat);
    soil.position.y = -0.63;
    g.add(soil);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), woodMat);
    stem.rotation.z = -0.35;
    stem.position.set(-0.35, -0.25, -0.15);
    g.add(stem);

    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), leafMat);
    leaf.scale.set(1.4, 0.35, 0.9);
    leaf.position.set(-0.48, 0.05, -0.15);
    g.add(leaf);

    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.9, 1.35, 18, 1, true), glassMat);
    dome.position.y = 0.02;
    g.add(dome);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.1, 18), brassMat);
    lid.position.y = 0.72;
    g.add(lid);
  } else {
    // Woodland hutch
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.88 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.4), woodMat);
    floor.position.y = -0.78;
    g.add(floor);

    const grass = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 1.24), grassMat);
    grass.position.y = -0.67;
    g.add(grass);

    // Back & side wooden rails
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.25, 0.08), woodMat);
    backWall.position.set(0, -0.15, -0.66);
    g.add(backWall);

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.06), woodMat);
    frontRail.position.set(0, -0.58, 0.65);
    g.add(frontRail);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.5), woodMat);
    roof.position.y = 0.68;
    g.add(roof);
  }

  return g;
}

export function createCreature(
  slot: ShopHabitatSlot,
  motion?: { vx: number; vy: number; flying: boolean }
): { group: THREE.Group; tick: (dt: number, t: number) => void } {
  const key = slot.speciesKey;
  const mvx = () => motion?.vx ?? 0;
  const mvy = () => motion?.vy ?? 0;
  const mfly = () => motion?.flying ?? false;
  if (slot.isBird) {
    const cv = slot.colorVariant ?? 'normal';
    if (key === 'mantis') {
      const m = new Mantis3D();
      m.group.scale.setScalar(0.95);
      m.group.position.set(0, -0.52, 0);
      apply3DColorVariant(m.group, cv, 0);
      return {
        group: m.group,
        tick: (dt, t) => {
          m.syncFromGame({ dir: 1, flying: false, eatApproach: 0 }, dt);
          apply3DColorVariant(m.group, cv, t);
        },
      };
    }
    if (key === 'chameleon') {
      const m = new Chameleon3D();
      m.group.scale.setScalar(0.95);
      m.group.position.set(0, -0.54, 0);
      if (cv !== 'normal') apply3DColorVariant(m.group, cv, 0);
      return {
        group: m.group,
        tick: (dt, t) => {
          m.syncFromGame({ dir: 1, vx: 0, vy: 0, eatApproach: 0 }, dt);
          if (cv !== 'normal') apply3DColorVariant(m.group, cv, t);
        },
      };
    }
    if (key === 'horned_frog') {
      const m = new HornedFrog3D();
      m.group.scale.setScalar(1.22);
      m.group.position.set(0, -0.56, 0);
      apply3DColorVariant(m.group, cv, 0);
      return {
        group: m.group,
        tick: (dt, t) => {
          m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt);
          apply3DColorVariant(m.group, cv, t);
        },
      };
    }
    if (key === 'tree_monitor') {
      const m = new TreeMonitor3D();
      m.group.scale.setScalar(0.95);
      m.group.position.set(0.08, -0.54, 0);
      apply3DColorVariant(m.group, cv, 0);
      return {
        group: m.group,
        tick: (dt, t) => {
          m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt);
          apply3DColorVariant(m.group, cv, t);
        },
      };
    }
    const bird = new Songbird3D({
      props: false,
      species: key as any,
      stage: slot.stage ?? 2,
      colorVariant: slot.colorVariant ?? 'normal',
    });
    bird.group.scale.setScalar(0.34);
    bird.group.position.set(0, -0.26, 0);
    return {
      group: bird.group,
      tick: (dt, t) => {
        const hop = Math.max(0, Math.sin(t * 2.6)) ** 8 * 0.10;
        const flutter = Math.sin(t * 1.4) > 0.85;
        bird.group.position.y = -0.26 + hop;
        bird.syncFromGame(
          {
            dir: Math.sin(t * 0.85) > -0.2 ? 1 : -1,
            isFlying: flutter,
            vx: 0,
            vy: 0,
            eatApproach: 0,
            mouthOpen: Math.sin(t * 2.1) > 0.82,
            isPecking: false,
            fullness: 90,
            sick: false,
            colorVariant: slot.colorVariant ?? 'normal',
          },
          dt
        );
      },
    };
  }

  switch (key) {
    case 'hedgehog': {
      const m = new Hedgehog3D({ palette: 'spike', props: false, scale: 1.05 });
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.update(dt) };
    }
    case 'squirrel': {
      const m = new Squirrel3D({ palette: 'nutty', props: false, scale: 1.05 });
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.update(dt) };
    }
    case 'badger': {
      const m = new Badger3D({ scale: 1.0 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: mvx(), badgerState: 'roam' }, dt) };
    }
    case 'porcupine': {
      const m = new Porcupine3D({ scale: 1.0 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: mvx(), isBristling: false, aimDir: 1 }, dt) };
    }
    case 'otter':
    case 'pelican': {
      const m = new Pelican3D({ scale: 0.9 });
      m.group.position.set(0, -0.24, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ vx: mvx() || 20, vy: mvy(), pelicanState: 'patrol', heldCount: 0 }, dt) };
    }
    case 'mole': {
      const m = new Mole3D({ scale: 1.05 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, moleState: 'peek', prepRatio: 0.2 }, dt) };
    }
    case 'hound': {
      const m = new Hound3D({ scale: 0.92 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), barking: false, alert: false }, dt) };
    }
    case 'ferret': {
      const m = new Ferret3D({ scale: 1.0 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy(), ferretState: 'patrol' }, dt) };
    }
    case 'frog': {
      const m = new Frog3D({ scale: 1.15 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy(), frogState: mvx() > 1 ? 'leap' : 'idle' }, dt) };
    }
    case 'horned_frog': {
      const m = new HornedFrog3D();
      m.group.scale.setScalar(1.22);
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt) };
    }
    case 'tree_monitor': {
      const m = new TreeMonitor3D();
      m.group.scale.setScalar(0.95);
      m.group.position.set(0.08, -0.54, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt) };
    }
    case 'chameleon': {
      const m = new Chameleon3D({ scale: 1.0 });
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy(), eatApproach: 0 }, dt) };
    }
    case 'kitsune': {
      const m = new Kitsune3D({ scale: 0.95 });
      m.group.position.set(0, -0.58, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt) };
    }
    case 'butterfly': {
      const m = new Butterfly3D({ scale: 1.15 });
      m.group.position.set(0, -0.1, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ x: 0, y: 0, vx: mvx() || 20, vy: mvy(), facingLeft: false }, dt) };
    }
    case 'snail': {
      const m = new Snail3D({ scale: 1.25 });
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ x: 0, y: 0, vx: mvx() || 15, dir: 1 }, dt) };
    }
    case 'cricket': {
      const m = new Cricket3D({ scale: 1.15 });
      m.group.position.set(0, -0.56, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() }, dt) };
    }
    case 'firefly': {
      const m = new Firefly3D({ scale: 1.2 });
      m.group.position.set(0, -0.1, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 20, vy: mvy(), charging: false }, dt) };
    }
    case 'dragonfly': {
      const m = new Dragonfly3D({ scale: 1.1 });
      m.group.position.set(0, -0.1, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 30, vy: mvy() }, dt) };
    }
    case 'mantis': {
      const m = new Mantis3D({ scale: 1.05 });
      m.group.position.set(0, -0.54, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, flying: mfly(), eatApproach: 0 }, dt) };
    }
    case 'mama': {
      const m = new Mama3D({ scale: 1.05 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt) };
    }
    case 'owl': {
      const m = new Owl3D({ scale: 1.05 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, alert: false, waveWarning: false }, dt) };
    }
    case 'hummingbird': {
      const m = new Hummingbird3D({ scale: 1.15 });
      m.group.position.set(0, -0.05, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 20, vy: mvy(), blowing: false }, dt) };
    }
    case 'woodpecker': {
      const m = new Woodpecker3D({ scale: 1.05 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ x: 0, y: 0, facingLeft: false }, dt) };
    }
    case 'magpie': {
      const m = new Magpie3D({ scale: 1.0 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 20, vy: mvy() }, dt) };
    }
    case 'robin': {
      const m = new Robin3D({ scale: 1.1 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 20, vy: mvy(), isSinging: false }, dt) };
    }
    case 'hen': {
      const m = new GoldenHen3D({ scale: 1.05 });
      m.group.position.set(0, -0.24, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), isLaying: false }, dt) };
    }
    case 'nightingale': {
      const m = new Nightingale3D({ scale: 1.05 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy(), isSinging: mvx() > 1 }, dt) };
    }
    case 'phoenix_chick': {
      const m = new PhoenixChick3D({ scale: 1.1 });
      m.group.position.set(0, -0.22, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx() || 20, vy: mvy(), casting: false }, dt) };
    }
    case 'sugar_glider': {
      const m = new SugarGlider3D({ scale: 1.15 });
      m.group.position.set(0, -0.52, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy(), gliding: mfly() }, dt) };
    }
    case 'cinder_gecko': {
      const m = new CinderGecko3D({ scale: 1.1 });
      m.group.position.set(0, -0.54, 0);
      return { group: m.group, tick: (dt) => m.syncFromGame({ dir: 1, vx: mvx(), vy: mvy() }, dt) };
    }
    default: {
      const b = new Songbird3D({ props: false, species: 'sparrow', stage: 2, colorVariant: 'normal' });
      b.group.scale.setScalar(0.85);
      b.group.position.set(0, -0.22, 0);
      return {
        group: b.group,
        tick: (dt) => b.syncFromGame({ dir: 1, isFlying: false, vx: 0, vy: 0, eatApproach: 0, mouthOpen: false, isPecking: false, fullness: 90, sick: false }, dt),
      };
    }
  }
}

export class ShopHabitatRenderer {
  private readonly runtimes: SlotRuntime[] = [];
  private readonly canvasTex: Phaser.Textures.CanvasTexture;
  readonly image: Phaser.GameObjects.Image;
  private readonly texKey: string;
  private time = 0;

  constructor(private scene: Phaser.Scene, slots: ShopHabitatSlot[], depth = 82.6) {
    const W = 1280;
    const H = 720;
    this.texKey = `shop_habitat_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    this.canvasTex = scene.textures.createCanvas(this.texKey, W, H)!;
    this.image = scene.add.image(W / 2, H / 2, this.texKey).setDepth(depth);

    for (const slot of slots) {
      const s = new THREE.Scene();
      const amb = new THREE.AmbientLight(0xfff5e4, 1.35);
      const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
      keyLight.position.set(2.5, 4.2, 3.5);
      const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
      fillLight.position.set(-2.5, 1.5, 2.5);
      s.add(amb, keyLight, fillLight);

      const enclosure = buildEnclosure(slot.kind);
      s.add(enclosure);

      const creature = createCreature(slot);
      creature.group.rotation.y = 0.32;
      s.add(creature.group);

      const cam = new THREE.PerspectiveCamera(34, slot.w / Math.max(1, slot.h), 0.1, 30);
      cam.position.set(0, 0.14, 5.45);
      cam.lookAt(0, -0.06, 0);

      this.runtimes.push({
        slot,
        scene: s,
        camera: cam,
        creatureGroup: creature.group,
        tick: creature.tick,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  update(dtRaw: number) {
    const renderer = getSharedRenderer();
    if (!renderer || !this.canvasTex) return;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.time += dt;

    const W = 1280;
    const H = 720;

    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 0);

    // Clear full buffer once
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.clear();

    for (const rt of this.runtimes) {
      try {
        rt.tick(dt, this.time + rt.phase);
      } catch {}
      rt.creatureGroup.rotation.y = 0.28 + Math.sin(this.time * 0.9 + rt.phase) * 0.25;

      const { x, y, w, h } = rt.slot;
      const glY = H - (y + h);
      renderer.setViewport(x, glY, w, h);
      renderer.setScissor(x, glY, w, h);
      renderer.render(rt.scene, rt.camera);
    }

    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);

    const ctx = this.canvasTex.context;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(renderer.domElement, 0, 0, W, H);
    this.canvasTex.refresh();
  }

  destroy() {
    try {
      this.image.destroy();
    } catch {}
    try {
      if (this.scene.textures.exists(this.texKey)) {
        this.scene.textures.remove(this.texKey);
      }
    } catch {}
    this.runtimes.length = 0;
  }
}

export interface PlaygroundPetDef {
  key: string;
  name: string;
  role: string;
}

interface PlaygroundPetRuntime {
  def: PlaygroundPetDef;
  root: THREE.Group;
  model: THREE.Group;
  ring: THREE.Mesh;
  motion: { vx: number; vy: number; flying: boolean };
  tick: (dt: number, t: number) => void;
  isAerial: boolean;
  baseY: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  waitTimer: number;
  hopTimer: number;
  phase: number;
  speed: number;
}

const AERIAL_PLAYGROUND_PETS = new Set([
  'butterfly',
  'owl',
  'hummingbird',
  'woodpecker',
  'magpie',
  'robin',
  'nightingale',
  'phoenix_chick',
  'otter',
  'pelican',
  'firefly',
  'dragonfly',
  'sugar_glider',
]);

/**
 * Renders a sunlit 3D Sanctuary Playground where all rescued companions roam, flutter, and play.
 * Supports raycast clicking/hovering in 3D space and golden selection rings for the 3 active Aviary pets.
 */
export class CompanionPlayground3D {
  private phaserScene: Phaser.Scene;
  private texKey: string;
  private canvasTex: Phaser.Textures.CanvasTexture;
  private image: Phaser.GameObjects.Image;
  private threeScene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private box: { x: number; y: number; w: number; h: number };
  private pets: PlaygroundPetRuntime[] = [];
  private activeKeys = new Set<string>();
  private hoveredKey: string | null = null;
  private time = 0;

  constructor(
    phaserScene: Phaser.Scene,
    box: { x: number; y: number; w: number; h: number },
    petDefs: PlaygroundPetDef[],
    initialActiveKeys: string[],
    depth = 152.0
  ) {
    this.phaserScene = phaserScene;
    this.box = box;
    initialActiveKeys.forEach((k) => this.activeKeys.add(k));

    this.texKey = `__companion_playground_3d_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const W = 1280;
    const H = 720;
    this.canvasTex = phaserScene.textures.createCanvas(this.texKey, W, H)!;
    this.image = phaserScene.add.image(W / 2, H / 2, this.texKey).setDepth(depth);

    this.threeScene = new THREE.Scene();
    this.threeScene.background = new THREE.Color(0x9bdaf8);
    this.threeScene.fog = new THREE.Fog(0xbce8fb, 14, 28);

    this.camera = new THREE.PerspectiveCamera(38, box.w / box.h, 0.1, 80);
    this.camera.position.set(0, 3.6, 9.2);
    this.camera.lookAt(0, 0.45, -0.35);

    this.buildMeadowEnvironment();
    this.spawnPets(petDefs);
  }

  private buildMeadowEnvironment() {
    const s = this.threeScene;
    const hemi = new THREE.HemisphereLight(0xdff4ff, 0x6ca352, 1.0);
    s.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff5d6, 1.35);
    sun.position.set(6, 11, 8);
    s.add(sun);

    // Wide meadow grass ground filling the entire viewport edge-to-edge
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 34),
      new THREE.MeshStandardMaterial({ color: 0x6ab84e, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    s.add(lawn);

    // Soft rolling hills in the background beyond the fence
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x57a641, roughness: 0.95 });
    for (const [hx, hz, rx, ry] of [
      [-10, -12, 8.5, 2.8],
      [0, -14, 11.0, 3.4],
      [10.5, -12, 8.5, 2.6],
    ]) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hillMat);
      hill.scale.set(rx, ry, 5.5);
      hill.position.set(hx, -0.2, hz);
      s.add(hill);
    }

    // Lighter grass patches & stepping stone path
    const patchMat = new THREE.MeshStandardMaterial({ color: 0x7dcf5d, roughness: 0.95 });
    for (const [px, pz, r] of [
      [-4.2, 0.6, 1.9],
      [0.4, 1.1, 2.2],
      [3.8, -1.2, 1.8],
      [-2.0, -2.0, 1.6],
    ]) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(r, 20), patchMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(px, 0.01, pz);
      s.add(p);
    }

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c7ad, roughness: 0.9 });
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 10), stoneMat);
      st.position.set(-4.6 + i * 1.35, 0.02, 2.2 + Math.sin(i * 0.9) * 0.35);
      s.add(st);
    }

    // Sparkling garden pond on the right
    const pond = new THREE.Mesh(
      new THREE.CircleGeometry(1.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.15 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(4.3, 0.02, 0.8);
    s.add(pond);
    const pondRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.12, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x9c8b75, roughness: 0.9 })
    );
    pondRim.rotation.x = Math.PI / 2;
    pondRim.position.set(4.3, 0.05, 0.8);
    s.add(pondRim);

    // Wooden fence along the back
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.85 });
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.12, 0.1), woodMat);
    railTop.position.set(0, 0.78, -4.1);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.12, 0.1), woodMat);
    railBot.position.set(0, 0.4, -4.1);
    s.add(railTop, railBot);
    for (let fx = -7.2; fx <= 7.2; fx += 1.44) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), woodMat);
      post.position.set(fx, 0.5, -4.1);
      s.add(post);
    }

    // Playground props: Wooden Seesaw (left), Hollow Log Tunnel (center-back), Bird Perch Arch (right-back)
    const seesawBase = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 4), woodMat);
    seesawBase.position.set(-3.6, 0.21, -0.8);
    seesawBase.rotation.y = Math.PI / 4;
    const seesawPlank = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.08, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    seesawPlank.position.set(-3.6, 0.44, -0.8);
    seesawPlank.rotation.z = 0.14;
    s.add(seesawBase, seesawPlank);

    // Hollow log tunnel
    const logMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.9 });
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.5, 14, 1, true), logMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = 0.22;
    log.position.set(0.1, 0.42, -2.3);
    s.add(log);

    // Wooden bird perch T-stand
    const perchPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.75, 10), woodMat);
    perchPole.position.set(2.8, 0.88, -2.1);
    const perchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 10), woodMat);
    perchBar.rotation.z = Math.PI / 2;
    perchBar.position.set(2.8, 1.7, -2.1);
    s.add(perchPole, perchBar);

    // Cozy park trees framing the meadow
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3f8f34, roughness: 0.85 });
    for (const [tx, tz, sc] of [
      [-6.5, -3.2, 1.15],
      [6.4, -3.1, 1.05],
      [-5.8, 1.9, 0.85],
    ]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.26 * sc, 1.5 * sc, 10), woodMat);
      trunk.position.set(tx, 0.75 * sc, tz);
      const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.95 * sc, 14, 12), foliageMat);
      crown1.position.set(tx, 1.95 * sc, tz);
      const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.7 * sc, 12, 10), foliageMat);
      crown2.position.set(tx + 0.45 * sc, 1.65 * sc, tz + 0.2 * sc);
      s.add(trunk, crown1, crown2);
    }
  }

  private spawnPets(petDefs: PlaygroundPetDef[]) {
    const count = Math.max(1, petDefs.length);
    const shadowGeo = new THREE.CircleGeometry(0.36, 16);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x2e6322, transparent: true, opacity: 0.34, depthWrite: false });

    petDefs.forEach((def, idx) => {
      const root = new THREE.Group();
      const isAerial = AERIAL_PLAYGROUND_PETS.has(def.key);
      const motion = { vx: 0, vy: 0, flying: isAerial };
      const creature = createCreature(
        {
          x: 0,
          y: 0,
          w: 100,
          h: 100,
          kind: 'woodland_hutch',
          speciesKey: def.key,
          isBird: false,
          stage: 2,
          colorVariant: 'normal',
        },
        motion
      );
      creature.group.position.set(0, 0, 0);
      creature.group.scale.setScalar(0.76);
      creature.group.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(creature.group);
      if (!isAerial && Number.isFinite(bbox.min.y)) {
        creature.group.position.y = -bbox.min.y;
      }
      root.add(creature.group);

      // Soft contact shadow on the meadow floor
      const blob = new THREE.Mesh(shadowGeo, shadowMat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.018;
      root.add(blob);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      ring.visible = this.activeKeys.has(def.key);
      root.add(ring);

      // Spread initial positions cleanly across the meadow
      const col = idx % 6;
      const row = Math.floor(idx / 6);
      const initX = -4.5 + col * 1.8 + (row % 2) * 0.5;
      const initZ = -2.3 + row * 1.35;
      const baseY = isAerial ? 1.15 + (idx % 3) * 0.3 : 0.0;

      root.position.set(initX, baseY, initZ);
      this.threeScene.add(root);

      this.pets.push({
        def,
        root,
        model: creature.group,
        ring,
        motion,
        tick: creature.tick,
        isAerial,
        baseY,
        x: initX,
        y: baseY,
        z: initZ,
        tx: initX + (Math.random() - 0.5) * 3.0,
        tz: initZ + (Math.random() - 0.5) * 2.0,
        waitTimer: Math.random() * 1.2,
        hopTimer: 0,
        phase: (idx / count) * Math.PI * 2,
        speed: isAerial ? 1.55 : 1.05 + Math.random() * 0.35,
      });
    });
  }

  setActiveKeys(keys: string[]) {
    this.activeKeys = new Set(keys);
    for (const p of this.pets) {
      const isActive = this.activeKeys.has(p.def.key);
      const isHovered = this.hoveredKey === p.def.key;
      p.ring.visible = isActive || isHovered;
      (p.ring.material as THREE.MeshBasicMaterial).color.setHex(isActive ? 0xfbbf24 : 0x38bdf8);
    }
  }

  setHoveredKey(key: string | null) {
    if (this.hoveredKey === key) return;
    this.hoveredKey = key;
    for (const p of this.pets) {
      const isActive = this.activeKeys.has(p.def.key);
      const isHovered = this.hoveredKey === p.def.key;
      p.ring.visible = isActive || isHovered;
      (p.ring.material as THREE.MeshBasicMaterial).color.setHex(isActive ? 0xfbbf24 : 0x38bdf8);
    }
  }

  triggerHop(key: string) {
    const p = this.pets.find((item) => item.def.key === key);
    if (p) p.hopTimer = 0.45;
  }

  /** Find the nearest pet under a 1280x720 Phaser screen coordinate inside the playground box. */
  pickPetAtScreenPos(sx: number, sy: number): PlaygroundPetDef | null {
    const { x, y, w, h } = this.box;
    if (sx < x || sx > x + w || sy < y || sy > y + h) return null;

    let best: PlaygroundPetRuntime | null = null;
    let bestDist = 42; // px pick radius
    const proj = new THREE.Vector3();

    for (const p of this.pets) {
      proj.set(p.x, p.y + 0.25, p.z).project(this.camera);
      const px = x + ((proj.x + 1) * 0.5) * w;
      const py = y + ((1 - proj.y) * 0.5) * h;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best ? best.def : null;
  }

  update(dtRaw: number) {
    const renderer = getSharedRenderer();
    if (!renderer || !this.canvasTex) return;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.time += dt;

    for (const p of this.pets) {
      try {
        p.tick(dt, this.time + p.phase);
      } catch {}

      if (p.hopTimer > 0) p.hopTimer = Math.max(0, p.hopTimer - dt);

      if (p.waitTimer > 0) {
        p.waitTimer -= dt;
        p.motion.vx = 0;
        p.motion.vy = 0;
        if (p.waitTimer <= 0) {
          p.tx = THREE.MathUtils.clamp(-5.0 + Math.random() * 10.0, -5.0, 5.0);
          p.tz = THREE.MathUtils.clamp(-2.9 + Math.random() * 5.2, -2.9, 2.3);
        }
      } else {
        const dx = p.tx - p.x;
        const dz = p.tz - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.18) {
          p.waitTimer = 0.7 + Math.random() * 1.3;
          p.motion.vx = 0;
        } else {
          const step = Math.min(dist, p.speed * dt);
          p.x += (dx / dist) * step;
          p.z += (dz / dist) * step;
          p.motion.vx = 95;
          p.model.rotation.y = Math.atan2(-dz, dx);
        }
      }

      const bounce = p.waitTimer <= 0 && !p.isAerial ? Math.abs(Math.sin(this.time * 9 + p.phase)) * 0.06 : 0;
      const celebrateHop = p.hopTimer > 0 ? Math.sin((p.hopTimer / 0.45) * Math.PI) * 0.45 : 0;
      const hoverY = p.isAerial ? p.baseY + Math.sin(this.time * 2.6 + p.phase) * 0.22 : 0.0;
      p.y = hoverY + bounce + celebrateHop;

      p.root.position.set(p.x, p.y, p.z);
      // Keep shadow & selection ring grounded on the meadow even when aerial or hopping
      for (const child of p.root.children) {
        if (child !== p.model) child.position.y = (child === p.ring ? 0.03 : 0.018) - p.y;
      }
      if (p.ring.visible) {
        const pulse = 1 + Math.sin(this.time * 4 + p.phase) * 0.06;
        p.ring.scale.set(pulse, pulse, 1);
      }
    }

    const W = 1280;
    const H = 720;
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 0);

    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.clear();

    const { x, y, w, h } = this.box;
    const glY = H - (y + h);
    renderer.setViewport(x, glY, w, h);
    renderer.setScissor(x, glY, w, h);
    renderer.render(this.threeScene, this.camera);

    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);

    const ctx = this.canvasTex.context;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(renderer.domElement, 0, 0, W, H);
    this.canvasTex.refresh();
  }

  destroy() {
    try {
      this.image.destroy();
    } catch {}
    try {
      if (this.sceneExists()) {
        this.phaserScene.textures.remove(this.texKey);
      }
    } catch {}
    this.pets.length = 0;
  }

  private sceneExists(): boolean {
    return !!this.phaserScene?.textures?.exists(this.texKey);
  }
}

const PORTRAIT_POSE_OVERRIDES: Record<string, { yaw?: number; pitch?: number; scale?: number }> = {
  snail: { pitch: 0.08, scale: 1.12 },
  dragonfly: { yaw: -0.65, pitch: 0.24, scale: 1.15 },
  firefly: { yaw: -0.55, pitch: 0.18, scale: 1.14 },
  hen: { yaw: -0.58, scale: 1.12 },
};

/** Computes a bounding box over visible meshes only (ignoring hidden tongues/auras). */
export function computeVisibleBox3(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((o) => {
    if (!o.visible) return;
    // Also skip if any ancestor is hidden
    let p: THREE.Object3D | null = o;
    while (p) {
      if (!p.visible) return;
      p = p.parent;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) {
        meshBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  return box;
}

/**
 * Renders crisp 128x128 transparent 3D portraits for each pet key and registers
 * them in Phaser's texture manager as `'pet3d_' + key`.
 */
export function ensurePetPortraits3D(scene: Phaser.Scene, keys: string[]): void {
  const missing = keys.filter((k) => !scene.textures.exists('pet3d_' + k));
  if (missing.length === 0) return;

  const renderer = getSharedRenderer();
  if (!renderer) return;

  const size = 128;
  const threeScene = new THREE.Scene();
  threeScene.add(new THREE.HemisphereLight(0xfff6e5, 0x3b2a1e, 1.35));
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
  keyLight.position.set(2.5, 4.0, 3.5);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
  rimLight.position.set(-3.0, 2.0, -2.5);
  threeScene.add(rimLight);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  camera.position.set(0, 0.42, 3.15);
  camera.lookAt(0, 0.04, 0);

  renderer.setSize(size, size, false);
  renderer.setPixelRatio(1);
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size, size);
  renderer.setClearColor(0x000000, 0);

  const holder = new THREE.Group();
  threeScene.add(holder);

  for (const key of missing) {
    const flying = AERIAL_PLAYGROUND_PETS.has(key);
    const creature = createCreature(
      { x: 0, y: 0, w: 128, h: 128, kind: 'woodland_hutch', speciesKey: key, isBird: false },
      { vx: 0, vy: 0, flying }
    );
    const pose = PORTRAIT_POSE_OVERRIDES[key];
    creature.group.position.set(0, 0, 0);
    creature.tick(0.28, 0.28);
    creature.group.rotation.y = pose?.yaw ?? -0.58;
    if (pose?.pitch) creature.group.rotation.x = pose.pitch;

    holder.clear();
    holder.position.set(0, 0, 0);
    holder.scale.setScalar(1);
    holder.add(creature.group);
    holder.updateMatrixWorld(true);

    const box = computeVisibleBox3(holder);
    const center = new THREE.Vector3();
    const dims = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(dims);
    const maxDim = Math.max(0.35, dims.x, dims.y, dims.z);
    const fitScale = (1.28 * (pose?.scale ?? 1)) / maxDim;
    holder.scale.setScalar(fitScale);
    holder.position.set(-center.x * fitScale, -center.y * fitScale, -center.z * fitScale);

    renderer.clear();
    renderer.render(threeScene, camera);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = size;
    outCanvas.height = size;
    const ctx = outCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(renderer.domElement, 0, 0, size, size);
      scene.textures.addCanvas('pet3d_' + key, outCanvas);
    }
    // Release this creature's GPU resources before building the next portrait.
    holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    holder.clear();
  }
}

/**
 * Live animated 3D pet showcase for the Central Showcase Display Box
 * in the Steampunk "CHOOSE YOUR PETS" screen.
 */
export class PetShowcase3D {
  private readonly phaserScene: Phaser.Scene;
  private readonly texKey: string;
  private readonly canvasTex: Phaser.Textures.CanvasTexture;
  public readonly image: Phaser.GameObjects.Image;
  private readonly threeScene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly holder = new THREE.Group();
  private readonly pedestalMesh: THREE.Mesh;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly w: number;
  private readonly h: number;
  private currentKey = '';
  private currentLocked = false;
  private currentTick?: (dt: number, t: number) => void;
  private animT = 0;
  private baseYaw = -0.55;
  private motion = { vx: 48, vy: 0, flying: false };
  private renderAccum = 0;
  private hasRendered = false;

  constructor(phaserScene: Phaser.Scene, cx: number, cy: number, w = 230, h = 156, depth = 10) {
    this.phaserScene = phaserScene;
    this.w = w;
    this.h = h;
    this.texKey = `pet_showcase_3d_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    this.canvasTex = phaserScene.textures.createCanvas(this.texKey, w, h)!;
    this.image = phaserScene.add.image(cx, cy, this.texKey).setDepth(depth);

    this.hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x3b2a1e, 1.3);
    this.threeScene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.7);
    this.keyLight.position.set(2.4, 4.0, 3.2);
    this.threeScene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xfbbf24, 0.65);
    rimLight.position.set(-2.5, 2.0, -2.5);
    this.threeScene.add(rimLight);

    // Glowing brass-gold pedestal disc
    const pedGeo = new THREE.CylinderGeometry(0.72, 0.80, 0.06, 28);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.7,
    });
    this.pedestalMesh = new THREE.Mesh(pedGeo, pedMat);
    this.pedestalMesh.position.set(0, -0.52, 0);
    this.threeScene.add(this.pedestalMesh);

    const ringGeo = new THREE.RingGeometry(0.70, 0.78, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.75 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, -0.485, 0);
    this.threeScene.add(ring);

    this.threeScene.add(this.holder);

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
    // Frame the pet & pedestal in the upper-center so overlaid text & button at the bottom stay clear
    this.camera.position.set(0, 0.36, 3.85);
    this.camera.lookAt(0, -0.34, 0);
  }

  setPet(key: string, locked: boolean) {
    if (this.currentKey === key && this.currentLocked === locked) return;
    this.currentKey = key;
    this.currentLocked = locked;

    const flying = AERIAL_PLAYGROUND_PETS.has(key);
    this.motion = { vx: locked ? 0 : 48, vy: 0, flying };
    const creature = createCreature(
      { x: 0, y: 0, w: this.w, h: this.h, kind: 'woodland_hutch', speciesKey: key, isBird: false },
      this.motion
    );
    creature.group.position.set(0, 0, 0);
    creature.tick(0.05, 0.05);

    const pose = PORTRAIT_POSE_OVERRIDES[key];
    this.baseYaw = pose?.yaw ?? -0.55;

    this.disposeHolder();
    this.hasRendered = false;
    this.holder.position.set(0, 0, 0);
    this.holder.scale.setScalar(1);
    this.holder.rotation.set(pose?.pitch ?? 0, this.baseYaw, 0);
    this.holder.add(creature.group);
    this.holder.updateMatrixWorld(true);

    const box = computeVisibleBox3(this.holder);
    const center = new THREE.Vector3();
    const dims = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(dims);
    const maxDim = Math.max(0.35, dims.x, dims.y, dims.z);
    const fitScale = (1.25 * (pose?.scale ?? 1)) / maxDim;
    this.holder.scale.setScalar(fitScale);

    // Place pet cleanly above the pedestal
    const bottomY = box.min.y * fitScale;
    const targetBottom = flying ? -0.18 : -0.47;
    this.holder.position.set(-center.x * fitScale, targetBottom - bottomY, -center.z * fitScale);

    if (locked) {
      this.hemiLight.intensity = 0.35;
      this.keyLight.intensity = 0.4;
      (this.pedestalMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x334155);
    } else {
      this.hemiLight.intensity = 1.3;
      this.keyLight.intensity = 1.7;
      (this.pedestalMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xd97706);
    }

    this.currentTick = creature.tick;
  }

  update(dt: number) {
    if (!this.sceneExists()) return;
    const renderer = getSharedRenderer();
    if (!renderer) return;

    this.animT += dt;
    this.currentTick?.(dt, this.animT);
    this.holder.rotation.y = this.baseYaw + Math.sin(this.animT * 1.1) * 0.42;

    // Cap the showcase at ~40 fps: it is a small preview and each redraw
    // re-uploads a canvas texture and resizes the shared renderer.
    this.renderAccum += dt;
    if (this.renderAccum < 0.025 && this.hasRendered) return;
    this.renderAccum = 0;
    this.hasRendered = true;

    renderer.setSize(this.w, this.h, false);
    renderer.setPixelRatio(1);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, this.w, this.h);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.threeScene, this.camera);

    const ctx = this.canvasTex.context;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.drawImage(renderer.domElement, 0, 0, this.w, this.h);
    this.canvasTex.refresh();
  }

  destroy() {
    this.disposeHolder();
    try {
      this.image.destroy();
    } catch {}
    try {
      if (this.sceneExists()) {
        this.phaserScene.textures.remove(this.texKey);
      }
    } catch {}
  }

  /** Free GPU geometry/materials of the currently displayed creature. */
  private disposeHolder() {
    this.holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.holder.clear();
  }

  private sceneExists(): boolean {
    return !!this.phaserScene?.textures?.exists(this.texKey);
  }
}
