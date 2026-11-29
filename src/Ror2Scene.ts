import * as THREE from 'three';
import { Bear3D } from './bear3d';
import { ProwlingCat3D } from './cat3d';
import { Kitsune3D } from './kitsune3d';
import { Hummingbird3D } from './hummingbird3d';
import { AerialPredator3D, AerialPredatorKind } from './aerialPredators3d';
import { Titanoraptor3D } from './titanoraptor3d';
import {
  ROR2_SURVIVORS,
  ROR2_ITEMS,
  ROR2_BIOMES,
  SurvivorDef,
  SurvivorId,
  Ror2ItemDef,
  BiomeDef,
} from './ror2Data';
import {
  playWeaponSound,
  playPredatorHurtSound,
  playPredatorDefeatedSound,
  playCoinCollectSound,
  playStageClearFanfare,
  playButtonClickSound,
} from './audio';

interface Ror2Enemy {
  id: number;
  kind: AerialPredatorKind | 'titanoraptor';
  isBoss: boolean;
  name: string;
  mesh: THREE.Group;
  model?: AerialPredator3D;
  bossModel?: Titanoraptor3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  attackCd: number;
  goldReward: number;
  xpReward: number;
  bleedTimer: number;
  bleedDps: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
}

interface Ror2Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  aoeRadius: number;
  life: number;
  color: number;
  homing: boolean;
  speed: number;
  gravity: number;
}

interface Ror2Chest {
  group: THREE.Group;
  lid: THREE.Mesh;
  beacon: THREE.Mesh;
  pos: THREE.Vector3;
  cost: number;
  opened: boolean;
}

interface Ror2Pickup {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  item: Ror2ItemDef;
  bobPhase: number;
}

interface Ror2JumpPad {
  pos: THREE.Vector3;
  mesh: THREE.Group;
}

interface Ror2Vfx {
  mesh: THREE.Object3D;
  age: number;
  maxAge: number;
  onUpdate: (t: number, dt: number) => void;
}

interface OrbitOrb {
  mesh: THREE.Mesh;
  angle: number;
  fireCd: number;
}

interface FloatingDmg {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface PlayerRig {
  id: SurvivorId;
  group: THREE.Group;
  itemMountHead: THREE.Group;
  itemMountBody: THREE.Group;
  sync: (opts: { speed: number; vy: number; onGround: boolean; attacking: boolean; standing: boolean }, dt: number) => void;
}

export function mountRor2Roguelike(onExit: () => void) {
  const existing = document.getElementById('ror2-root');
  if (existing) existing.remove();

  const root = document.createElement('div');
  root.id = 'ror2-root';
  root.style.cssText =
    'position:fixed;inset:0;z-index:9999;background:#090d16;overflow:hidden;font-family:"Trebuchet MS",Verdana,sans-serif;user-select:none;color:#f8fafc;';
  document.body.appendChild(root);

  // Three.js Renderer
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;outline:none;';
  root.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 320);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.0);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
  dirLight.position.set(35, 58, 28);
  dirLight.castShadow = false;
  scene.add(dirLight);

  // World Group
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Run State
  let survivor: SurvivorDef = ROR2_SURVIVORS[0];
  let biome: BiomeDef = ROR2_BIOMES[0];
  let stageNum = 1;
  let running = false;
  let gameOver = false;
  let destroyed = false;

  // Player Physics & Stats
  let playerRig: PlayerRig | null = null;
  const playerPos = new THREE.Vector3(0, 2, 0);
  const playerVel = new THREE.Vector3(0, 0, 0);
  let onGround = true;
  let jumpsLeft = 1;
  let hp = 225;
  let maxHp = 225;
  let gold = 55;
  let xp = 0;
  let xpNext = 80;
  let level = 1;
  let kills = 0;
  let runTime = 0;
  let invulnTimer = 0;
  let m1Cd = 0;
  let m2Cd = 0;
  let shiftCd = 0;
  let rCd = 0;

  // Ability-specific states
  let attackAnimTimer = 0;
  let chargeTimer = 0;
  let roarBuffTimer = 0;
  let stealthTimer = 0;
  let ambushCritReady = false;
  let pounceActive = false;
  let frenzyStrikesLeft = 0;
  let frenzyStrikeCd = 0;
  const orbitOrbs: OrbitOrb[] = [];

  const itemCounts = new Map<string, number>();

  // Camera State (Over-the-shoulder RoR2 offset)
  let camYaw = 0;
  let camPitch = 0.22;
  const camDist = 9.2;
  let dragging = false;
  let rightMoved = false;
  let rightDownX = 0;
  let rightDownY = 0;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let mouseDownLeft = false;

  // World Entities
  let nextEnemyId = 1;
  const enemies: Ror2Enemy[] = [];
  const projectiles: Ror2Projectile[] = [];
  const chests: Ror2Chest[] = [];
  const pickups: Ror2Pickup[] = [];
  const jumpPads: Ror2JumpPad[] = [];
  const obstacles: { x: number; z: number; r: number }[] = [];
  const vfxList: Ror2Vfx[] = [];
  const floatingDmgs: FloatingDmg[] = [];
  const teleporterPos = new THREE.Vector3(0, 0, -34);
  let teleporterMesh: THREE.Group | null = null;
  let teleporterZoneRing: THREE.Mesh | null = null;
  let teleporterActive = false;
  let teleporterCharge = 0;
  let teleporterDone = false;
  let bossSpawned = false;
  let directorTimer = 2.0;

  // Input
  const keys = new Set<string>();

  function getStack(id: string): number {
    return itemCounts.get(id) ?? 0;
  }

  function getTerrainHeight(x: number, z: number): number {
    return (
      Math.sin(x * 0.065) * 1.4 +
      Math.cos(z * 0.065) * 1.4 +
      Math.sin((x + z) * 0.035) * 1.1
    );
  }

  function createPlayerRig(id: SurvivorId): PlayerRig {
    const group = new THREE.Group();
    const itemMountHead = new THREE.Group();
    const itemMountBody = new THREE.Group();

    if (id === 'bear') {
      const bear = new Bear3D();
      bear.group.scale.setScalar(1.35);
      // Bear3D faces +X by default; rotate +PI/2 so it faces -Z (away from camera)
      bear.group.rotation.y = Math.PI * 0.5;
      group.add(bear.group);
      itemMountHead.position.set(0, 1.55, -0.58);
      itemMountHead.scale.setScalar(1.35);
      itemMountBody.position.set(0, 1.15, 0.05);
      itemMountBody.scale.setScalar(1.45);
      group.add(itemMountHead, itemMountBody);
      return {
        id,
        group,
        itemMountHead,
        itemMountBody,
        sync: ({ speed, attacking, standing }, dt) => {
          bear.syncFromGame(
            {
              dir: 1,
              vx: speed * 28,
              standing: standing || attacking,
              swiping: attacking,
              chomping: false,
              fullnessRatio: 0.5,
            },
            dt
          );
        },
      };
    }

    if (id === 'cat') {
      const cat = new ProwlingCat3D({ props: false });
      cat.group.scale.setScalar(1.5);
      cat.group.rotation.y = Math.PI * 0.5;
      group.add(cat.group);
      itemMountHead.position.set(0, 1.08, -0.58);
      itemMountBody.position.set(0, 0.82, 0.05);
      group.add(itemMountHead, itemMountBody);
      return {
        id,
        group,
        itemMountHead,
        itemMountBody,
        sync: ({ speed, vy, onGround: gnd, attacking }, dt) => {
          cat.syncFromGame(
            {
              dir: 1,
              vx: speed * 26,
              vy: vy * 22,
              isLeaping: !gnd,
              isCrouching: stealthTimer > 0,
              isGrabbing: attacking,
            },
            dt
          );
        },
      };
    }

    if (id === 'kitsune') {
      const kitsune = new Kitsune3D({ scale: 1.45 });
      kitsune.group.rotation.y = Math.PI * 0.5;
      group.add(kitsune.group);
      itemMountHead.position.set(0, 1.25, -0.5);
      itemMountBody.position.set(0, 0.85, 0.15);
      group.add(itemMountHead, itemMountBody);
      return {
        id,
        group,
        itemMountHead,
        itemMountBody,
        sync: ({ speed, vy, onGround: gnd }, dt) => {
          kitsune.syncFromGame(
            {
              dir: 1,
              vx: speed * 26,
              vy: vy * 20,
              kitsuneState: !gnd ? 'pounce' : 'roam',
              hopArc: !gnd ? 0.6 : 0,
            },
            dt
          );
        },
      };
    }

    // hummingbird
    const hum = new Hummingbird3D({ scale: 1.55 });
    hum.group.rotation.y = Math.PI * 0.5;
    hum.group.position.y = 1.1;
    group.add(hum.group);
    itemMountHead.position.set(0, 1.45, -0.32);
    itemMountHead.scale.setScalar(0.8);
    itemMountBody.position.set(0, 1.15, 0.08);
    itemMountBody.scale.setScalar(0.8);
    group.add(itemMountHead, itemMountBody);
    return {
      id,
      group,
      itemMountHead,
      itemMountBody,
      sync: ({ speed, vy, attacking }, dt) => {
        hum.syncFromGame(
          {
            dir: 1,
            vx: speed * 30,
            vy: vy * 20,
            blowing: attacking,
          },
          dt
        );
      },
    };
  }

  function attachItemVisual(item: Ror2ItemDef) {
    if (!playerRig) return;
    const count = getStack(item.id);
    item.attachMesh(playerRig.itemMountHead, playerRig.itemMountBody, count);
  }

  // ==================== HUD DOM ====================
  const hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;';
  root.appendChild(hud);

  // Floating Damage & Enemy HP Layer
  const worldOverlay = document.createElement('div');
  worldOverlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;';
  hud.appendChild(worldOverlay);

  // Crosshair (always unobstructed in screen center!)
  const crosshair = document.createElement('div');
  crosshair.style.cssText =
    'position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);border:2px solid rgba(255,255,255,0.92);border-radius:50%;box-shadow:0 0 8px rgba(0,0,0,0.75);pointer-events:none;';
  const crossDot = document.createElement('div');
  crossDot.style.cssText =
    'position:absolute;left:50%;top:50%;width:4px;height:4px;background:#fef08a;border-radius:50%;transform:translate(-50%,-50%);';
  crosshair.appendChild(crossDot);
  hud.appendChild(crosshair);

  // Top-Left Stats
  const topLeft = document.createElement('div');
  topLeft.style.cssText =
    'position:absolute;top:14px;left:16px;background:rgba(15,23,42,0.8);border:1px solid rgba(148,163,184,0.35);border-radius:10px;padding:10px 14px;min-width:215px;backdrop-filter:blur(4px);';
  hud.appendChild(topLeft);

  // Top-Right Difficulty & Teleporter Compass
  const topRight = document.createElement('div');
  topRight.style.cssText =
    'position:absolute;top:14px;right:16px;background:rgba(15,23,42,0.8);border:1px solid rgba(148,163,184,0.35);border-radius:10px;padding:10px 14px;text-align:right;min-width:235px;backdrop-filter:blur(4px);';
  hud.appendChild(topRight);

  // Top-Center Boss Bar
  const bossBarWrap = document.createElement('div');
  bossBarWrap.style.cssText =
    'position:absolute;top:18px;left:50%;transform:translateX(-50%);width:420px;max-width:70vw;display:none;background:rgba(15,23,42,0.88);border:1.5px solid #ef4444;border-radius:10px;padding:8px 14px;text-align:center;';
  hud.appendChild(bossBarWrap);

  // Item Bar (top-left below stats)
  const itemBar = document.createElement('div');
  itemBar.style.cssText =
    'position:absolute;top:106px;left:16px;display:flex;flex-wrap:wrap;gap:6px;max-width:340px;';
  hud.appendChild(itemBar);

  // Center Prompt ([E] Open Chest / Activate Teleporter)
  const promptEl = document.createElement('div');
  promptEl.style.cssText =
    'position:absolute;left:50%;top:62%;transform:translateX(-50%);background:rgba(15,23,42,0.92);border:1.5px solid #fbbf24;color:#fef08a;padding:8px 18px;border-radius:10px;font-weight:bold;font-size:15px;display:none;box-shadow:0 4px 16px rgba(0,0,0,0.5);';
  hud.appendChild(promptEl);

  // Toast Notification (placed above crosshair so it never blocks view)
  const toastEl = document.createElement('div');
  toastEl.style.cssText =
    'position:absolute;left:50%;top:115px;transform:translateX(-50%);background:rgba(15,23,42,0.92);border:1.5px solid #38bdf8;color:#fff;padding:8px 18px;border-radius:10px;font-weight:bold;font-size:14px;opacity:0;transition:opacity 0.25s;pointer-events:none;';
  hud.appendChild(toastEl);
  let toastTimeout: number | undefined;
  function showToast(msg: string, border = '#38bdf8') {
    toastEl.textContent = msg;
    toastEl.style.borderColor = border;
    toastEl.style.opacity = '1';
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => {
      toastEl.style.opacity = '0';
    }, 2200);
  }

  // Bottom HUD (HP + 4 Abilities)
  const bottomHud = document.createElement('div');
  bottomHud.style.cssText =
    'position:absolute;bottom:16px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:540px;max-width:92vw;';
  hud.appendChild(bottomHud);

  const hpBox = document.createElement('div');
  hpBox.style.cssText =
    'width:100%;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.4);border-radius:10px;padding:7px 12px;';
  bottomHud.appendChild(hpBox);

  const abilityRow = document.createElement('div');
  abilityRow.style.cssText = 'display:flex;gap:8px;width:100%;justify-content:center;';
  bottomHud.appendChild(abilityRow);

  // Controls hint & Exit button
  const exitBtn = document.createElement('button');
  exitBtn.textContent = 'EXIT TO MENU';
  exitBtn.style.cssText =
    'position:absolute;top:14px;left:50%;transform:translateX(-50%);pointer-events:auto;background:rgba(30,41,59,0.88);color:#e2e8f0;border:1px solid #475569;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:bold;cursor:pointer;';
  exitBtn.onclick = () => {
    playButtonClickSound();
    cleanupAndExit();
  };
  hud.appendChild(exitBtn);

  const controlsHint = document.createElement('div');
  controlsHint.textContent = 'WASD Move • Space Jump • Right-Drag Look • M1 / Q(M2) / Shift / R • E Interact';
  controlsHint.style.cssText =
    'position:absolute;bottom:14px;left:14px;max-width:330px;line-height:1.35;font-size:11px;color:#f1f5f9;background:rgba(15,23,42,0.86);border:1px solid rgba(148,163,184,0.35);padding:5px 10px;border-radius:7px;';
  hud.appendChild(controlsHint);

  // ==================== SURVIVOR SELECT SCREEN ====================
  const selectOverlay = document.createElement('div');
  selectOverlay.style.cssText =
    'position:absolute;inset:0;background:radial-gradient(circle at 50% 25%, rgba(30,41,59,0.92), rgba(9,13,22,0.98));display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;z-index:10;';
  root.appendChild(selectOverlay);

  function buildSelectScreen() {
    selectOverlay.innerHTML = '';
    selectOverlay.style.display = 'flex';
    hud.style.display = 'none';

    const title = document.createElement('h1');
    title.textContent = '⚔️ RISK OF FEATHERS & CLAWS 3D';
    title.style.cssText =
      'margin:0 0 6px;font-size:32px;letter-spacing:1.2px;color:#fbbf24;text-shadow:0 3px 14px rgba(0,0,0,0.7);';
    selectOverlay.appendChild(title);

    const sub = document.createElement('p');
    sub.textContent =
      'Pick a Survivor with unique melee, stealth, spirit, or aerial abilities • Over-the-shoulder aim • Collect 3D items that attach to your character';
    sub.style.cssText = 'margin:0 0 22px;color:#cbd5e1;font-size:14px;text-align:center;';
    selectOverlay.appendChild(sub);

    const cards = document.createElement('div');
    cards.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(220px,255px));gap:14px;margin-bottom:22px;max-width:96vw;';
    selectOverlay.appendChild(cards);

    const cardEls: HTMLDivElement[] = [];
    const launchBtn = document.createElement('button');

    const renderCards = () => {
      cardEls.forEach((el, idx) => {
        const s = ROR2_SURVIVORS[idx];
        const sel = s.id === survivor.id;
        el.style.border = sel ? `2.5px solid ${s.color}` : '1.5px solid #334155';
        el.style.boxShadow = sel ? `0 0 22px ${s.color}44` : '0 8px 20px rgba(0,0,0,0.4)';
        el.style.transform = sel ? 'translateY(-4px)' : 'none';
      });
      launchBtn.textContent = `🚀 LAUNCH AS ${survivor.name.toUpperCase()}`;
    };

    ROR2_SURVIVORS.forEach((s) => {
      const card = document.createElement('div');
      card.style.cssText =
        'background:rgba(15,23,42,0.92);border-radius:14px;padding:16px;cursor:pointer;transition:transform 0.15s,border 0.15s;display:flex;flex-direction:column;';
      card.innerHTML = `
        <div style="font-size:11px;font-weight:bold;color:${s.color};letter-spacing:1px;">${s.role}</div>
        <div style="font-size:20px;font-weight:bold;margin:4px 0 6px;">${s.name}</div>
        <div style="font-size:12px;color:#94a3b8;line-height:1.35;margin-bottom:10px;min-height:34px;">${s.summary}</div>
        <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">
          HP: <b style="color:#4ade80">${s.maxHp}</b> • DMG: <b style="color:#fb923c">${s.damage}</b> • SPD: <b style="color:#38bdf8">${s.speed}</b>
        </div>
        <div style="font-size:11.5px;color:#e2e8f0;line-height:1.45;border-top:1px solid #1e293b;padding-top:8px;">
          <div><b style="color:${s.color}">[M1]</b> ${s.m1Name} — <span style="color:#94a3b8">${s.m1Desc}</span></div>
          <div><b style="color:${s.color}">[M2/Q]</b> ${s.m2Name} (${s.m2Cd}s) — <span style="color:#94a3b8">${s.m2Desc}</span></div>
          <div><b style="color:${s.color}">[Shift]</b> ${s.shiftName} (${s.shiftCd}s) — <span style="color:#94a3b8">${s.shiftDesc}</span></div>
          <div><b style="color:${s.color}">[R]</b> ${s.rName} (${s.rCd}s) — <span style="color:#94a3b8">${s.rDesc}</span></div>
        </div>
      `;
      card.onclick = () => {
        playButtonClickSound();
        survivor = s;
        renderCards();
      };
      cards.appendChild(card);
      cardEls.push(card);
    });

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:14px;';
    launchBtn.style.cssText =
      'background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;border:none;border-radius:12px;padding:13px 32px;font-size:17px;font-weight:bold;cursor:pointer;box-shadow:0 6px 20px rgba(234,88,12,0.45);';
    launchBtn.onclick = () => {
      playButtonClickSound();
      selectOverlay.style.display = 'none';
      startRun();
    };

    const backBtn = document.createElement('button');
    backBtn.textContent = '🏠 BACK TO MENU';
    backBtn.style.cssText =
      'background:#1e293b;color:#cbd5e1;border:1.5px solid #475569;border-radius:12px;padding:13px 22px;font-size:15px;font-weight:bold;cursor:pointer;';
    backBtn.onclick = () => {
      playButtonClickSound();
      cleanupAndExit();
    };

    btnRow.append(launchBtn, backBtn);
    selectOverlay.appendChild(btnRow);
    renderCards();
  }
  buildSelectScreen();

  // ==================== BUILD STAGE / BIOME ====================
  function clearWorld() {
    while (worldGroup.children.length > 0) {
      worldGroup.remove(worldGroup.children[0]);
    }
    enemies.length = 0;
    projectiles.length = 0;
    chests.length = 0;
    pickups.length = 0;
    jumpPads.length = 0;
    obstacles.length = 0;
    vfxList.length = 0;
    orbitOrbs.length = 0;
    for (const fd of floatingDmgs) fd.el.remove();
    floatingDmgs.length = 0;
    worldOverlay.innerHTML = '';
    teleporterActive = false;
    teleporterCharge = 0;
    teleporterDone = false;
    bossSpawned = false;
    bossBarWrap.style.display = 'none';
  }

  function spawnChestAt(cx: number, cz: number, cost: number) {
    const cy = getTerrainHeight(cx, cz);
    const grp = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.1, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
    );
    base.position.y = 0.55;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.2, 1.38),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 })
    );
    trim.position.y = 1.05;
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.84, 0.45, 1.34),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 })
    );
    lid.position.y = 1.3;
    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.y = 0.08;
    grp.add(base, trim, lid, beacon);
    grp.position.set(cx, cy, cz);
    worldGroup.add(grp);
    chests.push({ group: grp, lid, beacon, pos: grp.position.clone(), cost, opened: false });
  }

  function buildStage() {
    clearWorld();
    biome = ROR2_BIOMES[(stageNum - 1) % ROR2_BIOMES.length];
    scene.background = new THREE.Color(biome.skyTop);
    scene.fog = new THREE.FogExp2(biome.fogColor, 0.009);

    // 3D Terrain Mesh
    const size = 160;
    const segs = 64;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, getTerrainHeight(vx, vz));
    }
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: biome.groundColor, roughness: 0.92, metalness: 0.02 })
    );
    terrain.receiveShadow = true;
    worldGroup.add(terrain);

    // 3D Trees & Boulders
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: biome.treeColor, roughness: 0.85 });
    const rockMat = new THREE.MeshStandardMaterial({ color: biome.rockColor, roughness: 0.85 });

    for (let i = 0; i < 34; i++) {
      const tx = (Math.random() - 0.5) * 140;
      const tz = (Math.random() - 0.5) * 140;
      if (Math.hypot(tx, tz) < 15) continue;
      const ty = getTerrainHeight(tx, tz);
      const tree = new THREE.Group();
      const sc = 0.85 + Math.random() * 0.85;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.5 * sc, 4.8 * sc, 7), trunkMat);
      trunk.position.y = 2.4 * sc;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.1 * sc, 4.6 * sc, 8), leafMat);
      crown.position.y = 6.8 * sc;
      tree.add(trunk, crown);
      tree.position.set(tx, ty, tz);
      worldGroup.add(tree);
      obstacles.push({ x: tx, z: tz, r: 0.75 * sc + 0.55 });
    }

    for (let i = 0; i < 20; i++) {
      const rx = (Math.random() - 0.5) * 140;
      const rz = (Math.random() - 0.5) * 140;
      if (Math.hypot(rx, rz) < 15) continue;
      const ry = getTerrainHeight(rx, rz);
      const rSize = 1.1 + Math.random() * 1.4;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rSize, 0), rockMat);
      rock.scale.set(1.15, 0.72, 1.0);
      rock.position.set(rx, ry + 0.35, rz);
      worldGroup.add(rock);
      obstacles.push({ x: rx, z: rz, r: rSize * 1.1 + 0.45 });
    }

    // 3D Jump Pads
    for (const [jx, jz] of [
      [-18, -10],
      [20, -14],
      [0, 26],
      [-24, 18],
    ]) {
      const jy = getTerrainHeight(jx, jz);
      const grp = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.0, 2.2, 0.35, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      const glow = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.16, 10, 24),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.y = 0.22;
      grp.add(pad, glow);
      grp.position.set(jx, jy + 0.15, jz);
      worldGroup.add(grp);
      jumpPads.push({ pos: grp.position.clone(), mesh: grp });
    }

    // 2 Starter Chests near spawn + 8 outer chests
    spawnChestAt(-7, -9, 25);
    spawnChestAt(8, -11, 25);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 20 + Math.random() * 32;
      spawnChestAt(Math.cos(ang) * dist, Math.sin(ang) * dist, 25 + (stageNum - 1) * 10);
    }

    // Teleporter Monument
    const tpAng = Math.random() * Math.PI * 2;
    const tpDist = 36 + Math.random() * 14;
    const tpx = Math.cos(tpAng) * tpDist;
    const tpz = Math.sin(tpAng) * tpDist;
    const tpy = getTerrainHeight(tpx, tpz);
    teleporterPos.set(tpx, tpy, tpz);

    teleporterMesh = new THREE.Group();
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.8, 0.7, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    plinth.position.y = 0.35;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.32, 12, 28, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 })
    );
    arch.position.y = 0.7;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 45, 10),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.45 })
    );
    beam.position.y = 22.5;
    teleporterMesh.add(plinth, arch, beam);
    teleporterMesh.position.copy(teleporterPos);
    worldGroup.add(teleporterMesh);

    teleporterZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(13.6, 14.2, 48),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    teleporterZoneRing.rotation.x = -Math.PI / 2;
    teleporterZoneRing.position.set(tpx, tpy + 0.25, tpz);
    worldGroup.add(teleporterZoneRing);

    // Spawn Player Rig
    playerRig = createPlayerRig(survivor.id);
    worldGroup.add(playerRig.group);
    itemCounts.forEach((count, itemId) => {
      const def = ROR2_ITEMS.find((it) => it.id === itemId);
      if (def) {
        for (let c = 1; c <= count; c++) {
          def.attachMesh(playerRig!.itemMountHead, playerRig!.itemMountBody, c);
        }
      }
    });

    playerPos.set(0, getTerrainHeight(0, 0), 0);
    playerVel.set(0, 0, 0);
    onGround = true;
    jumpsLeft = survivor.maxJumps;

    // Initial wave
    for (let i = 0; i < 4; i++) {
      spawnEnemy(i % 2 === 0 ? 'bat' : 'crow');
    }
    showToast(`🌍 Stage ${stageNum}: ${biome.name}`, '#fbbf24');
  }

  function startRun() {
    stageNum = 1;
    gold = 55;
    xp = 0;
    xpNext = 80;
    level = 1;
    kills = 0;
    runTime = 0;
    maxHp = survivor.maxHp;
    hp = maxHp;
    m1Cd = 0;
    m2Cd = 0;
    shiftCd = 0;
    rCd = 0;
    invulnTimer = 0;
    attackAnimTimer = 0;
    chargeTimer = 0;
    roarBuffTimer = 0;
    stealthTimer = 0;
    ambushCritReady = false;
    pounceActive = false;
    frenzyStrikesLeft = 0;
    itemCounts.clear();
    gameOver = false;
    running = true;
    hud.style.display = 'block';
    buildStage();
    renderItemBar();
  }

  // ==================== VFX & DAMAGE NUMBERS ====================
  function spawnFloatingDamage(worldPos: THREE.Vector3, amount: number, isCrit: boolean, colorOverride?: string) {
    const el = document.createElement('div');
    el.textContent = `${isCrit ? '💥 ' : ''}${Math.round(amount)}`;
    el.style.cssText = `position:absolute;font-weight:bold;font-size:${isCrit ? 20 : 15}px;color:${
      colorOverride ?? (isCrit ? '#fde047' : '#ffffff')
    };text-shadow:0 2px 6px rgba(0,0,0,0.9);transform:translate(-50%,-50%);pointer-events:none;white-space:nowrap;`;
    worldOverlay.appendChild(el);
    floatingDmgs.push({
      el,
      worldPos: worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2, (Math.random() - 0.5) * 0.8)),
      age: 0,
      maxAge: 0.85,
    });
  }

  function spawnSlashVfx(pos: THREE.Vector3, yaw: number, color: number, radius = 4.2) {
    const geo = new THREE.RingGeometry(radius * 0.45, radius, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 1.1, 0));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    mesh.rotation.x = -Math.PI / 2 + 0.18;
    worldGroup.add(mesh);
    vfxList.push({
      mesh,
      age: 0,
      maxAge: 0.24,
      onUpdate: (t) => {
        mesh.scale.setScalar(0.85 + t * 0.45);
        mat.opacity = 0.9 * (1 - t);
      },
    });
  }

  function spawnRingVfx(pos: THREE.Vector3, maxRadius: number, color: number, duration = 0.35) {
    const geo = new THREE.RingGeometry(0.6, 1.0, 28);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 0.3, 0));
    mesh.rotation.x = -Math.PI / 2;
    worldGroup.add(mesh);
    vfxList.push({
      mesh,
      age: 0,
      maxAge: duration,
      onUpdate: (t) => {
        const s = 1 + t * (maxRadius - 1);
        mesh.scale.setScalar(s);
        mat.opacity = 0.85 * (1 - t);
      },
    });
  }

  function spawnBeamVfx(start: THREE.Vector3, end: THREE.Vector3, color: number) {
    const dist = start.distanceTo(end);
    const geo = new THREE.CylinderGeometry(0.16, 0.16, dist, 8);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    worldGroup.add(mesh);
    vfxList.push({
      mesh,
      age: 0,
      maxAge: 0.28,
      onUpdate: (t) => {
        mat.opacity = 0.95 * (1 - t);
        mesh.scale.set(1 - t * 0.6, 1 - t * 0.6, 1);
      },
    });
  }

  // ==================== ENEMIES & COMBAT ====================
  function spawnEnemy(kind: AerialPredatorKind | 'titanoraptor', isBoss = false, nearPos?: THREE.Vector3) {
    const ang = Math.random() * Math.PI * 2;
    const dist = nearPos ? 8 + Math.random() * 6 : 24 + Math.random() * 18;
    const bx = nearPos ? nearPos.x : playerPos.x;
    const bz = nearPos ? nearPos.z : playerPos.z;
    const ex = THREE.MathUtils.clamp(bx + Math.cos(ang) * dist, -70, 70);
    const ez = THREE.MathUtils.clamp(bz + Math.sin(ang) * dist, -70, 70);
    const ey = getTerrainHeight(ex, ez) + (kind === 'titanoraptor' ? 5.5 : 3.4);

    const mesh = new THREE.Group();
    let model: AerialPredator3D | undefined;
    let bossModel: Titanoraptor3D | undefined;

    const scaleMult = 1 + (stageNum - 1) * 0.4 + runTime / 140;
    let hpVal = 55;
    let speed = 8.0;
    let dmg = 12;
    let radius = 1.4;
    let name = kind.toUpperCase();

    if (kind === 'titanoraptor') {
      bossModel = new Titanoraptor3D();
      bossModel.group.scale.setScalar(1.35);
      mesh.add(bossModel.group);
      hpVal = Math.round(720 * scaleMult);
      speed = 6.5;
      dmg = 24;
      radius = 3.2;
      name = 'TITANORAPTOR, PRIMAL OVERLORD';
    } else {
      model = new AerialPredator3D(kind);
      model.group.scale.setScalar(isBoss ? 1.55 : 0.85);
      mesh.add(model.group);
      const baseHp = kind === 'wyvern' ? 140 : kind === 'hawk' ? 80 : kind === 'crow' ? 46 : 36;
      hpVal = Math.round(baseHp * (isBoss ? 4.5 : 1) * scaleMult);
      speed = kind === 'bat' ? 8.8 : kind === 'wyvern' ? 7.2 : 7.8;
      dmg = Math.round((kind === 'wyvern' ? 18 : stageNum === 1 ? 6 : 11) * scaleMult);
      radius = isBoss ? 2.4 : 1.45;
      name = isBoss ? `APEX ${kind.toUpperCase()} WARDEN` : kind.toUpperCase();
    }

    mesh.position.set(ex, ey, ez);
    worldGroup.add(mesh);

    enemies.push({
      id: nextEnemyId++,
      kind,
      isBoss,
      name,
      mesh,
      model,
      bossModel,
      pos: mesh.position,
      vel: new THREE.Vector3(),
      hp: hpVal,
      maxHp: hpVal,
      damage: dmg,
      speed,
      radius,
      attackCd: 2.4 + Math.random() * 1.4,
      goldReward: isBoss ? 120 : 18 + stageNum * 4,
      xpReward: isBoss ? 150 : 25,
      bleedTimer: 0,
      bleedDps: 0,
      burnTimer: 0,
      burnDps: 0,
      stunTimer: 0,
    });
  }

  function fireProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    fromPlayer: boolean,
    color: number,
    aoeRadius = 0,
    homing = false,
    gravity = 0
  ) {
    const geo = new THREE.SphereGeometry(aoeRadius > 0 ? 0.34 : 0.22, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(origin);
    worldGroup.add(mesh);
    projectiles.push({
      mesh,
      pos: mesh.position,
      vel: dir.clone().normalize().multiplyScalar(speed),
      fromPlayer,
      damage,
      aoeRadius,
      life: 3.2,
      color,
      homing,
      speed,
      gravity,
    });
  }

  function damageEnemy(e: Ror2Enemy, rawDmg: number, allowCrit = true, forceCrit = false) {
    const crowbarStacks = getStack('crowbar');
    const healthyMult = crowbarStacks > 0 && e.hp / e.maxHp > 0.7 ? 1 + 0.4 * crowbarStacks : 1;
    const critChance = 0.05 + getStack('crit_lens') * 0.15;
    const isCrit = forceCrit || (allowCrit && Math.random() < critChance);
    const finalDmg = Math.round(rawDmg * healthyMult * (isCrit ? 2 : 1));
    e.hp -= finalDmg;
    playPredatorHurtSound();
    spawnFloatingDamage(e.pos, finalDmg, isCrit);

    // Chain Lightning (Ukulele)
    const uke = getStack('ukulele');
    if (uke > 0 && allowCrit && Math.random() < 0.28) {
      let chained = 0;
      for (const other of enemies) {
        if (other !== e && other.hp > 0 && other.pos.distanceTo(e.pos) < 12 + uke * 3) {
          other.hp -= Math.round(finalDmg * 0.6);
          spawnBeamVfx(e.pos, other.pos, 0x38bdf8);
          spawnFloatingDamage(other.pos, Math.round(finalDmg * 0.6), false, '#38bdf8');
          chained++;
          if (chained >= 2 + uke) break;
        }
      }
    }

    if (e.hp <= 0) {
      killEnemy(e);
    }
  }

  function killEnemy(e: Ror2Enemy) {
    const idx = enemies.indexOf(e);
    if (idx === -1) return;
    enemies.splice(idx, 1);
    worldGroup.remove(e.mesh);
    playPredatorDefeatedSound();

    kills++;
    gold += e.goldReward;
    xp += e.xpReward;
    while (xp >= xpNext) {
      xp -= xpNext;
      level++;
      xpNext = Math.round(xpNext * 1.28);
      maxHp += 22;
      hp = Math.min(maxHp, hp + 35);
      showToast(`⬆️ LEVEL ${level}! Max HP +22`, '#4ade80');
    }

    // Ember Vial (gasoline_vial) fiery AoE explosion
    const wisp = getStack('gasoline_vial');
    if (wisp > 0) {
      const blastR = 6.5 + wisp * 2.5;
      spawnRingVfx(e.pos, blastR, 0xfb923c, 0.35);
      for (const other of [...enemies]) {
        if (other.pos.distanceTo(e.pos) <= blastR) {
          damageEnemy(other, 32 * wisp, false);
        }
      }
    }

    if (e.isBoss) {
      bossBarWrap.style.display = 'none';
      showToast(`🏆 ${e.name} DEFEATED! Stay in Teleporter Zone!`, '#4ade80');
    }
  }

  // Raycast from camera center crosshair so shots/aim go where crosshair points
  function getCrosshairAimTarget(maxDist = 90): { point: THREE.Vector3; enemy: Ror2Enemy | null } {
    const rayDir = new THREE.Vector3();
    camera.getWorldDirection(rayDir);
    const rayOrigin = camera.position.clone();

    let bestEnemy: Ror2Enemy | null = null;
    let bestT = maxDist;

    for (const e of enemies) {
      const toE = e.pos.clone().sub(rayOrigin);
      const proj = toE.dot(rayDir);
      if (proj < 2 || proj > bestT) continue;
      const closest = rayOrigin.clone().addScaledVector(rayDir, proj);
      const perpDist = closest.distanceTo(e.pos);
      if (perpDist <= e.radius + 1.45) {
        bestT = proj;
        bestEnemy = e;
      }
    }

    if (bestEnemy) {
      return { point: bestEnemy.pos.clone(), enemy: bestEnemy };
    }

    // Step along ray to find terrain intersection
    for (let d = 6; d <= maxDist; d += 2.5) {
      const p = rayOrigin.clone().addScaledVector(rayDir, d);
      const th = getTerrainHeight(p.x, p.z);
      if (p.y <= th + 0.3) {
        p.y = th + 0.6;
        return { point: p, enemy: null };
      }
    }
    return { point: rayOrigin.clone().addScaledVector(rayDir, maxDist), enemy: null };
  }

  function getForwardXZ(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw)).normalize();
  }

  function triggerAbility(slot: 'm1' | 'm2' | 'shift' | 'r') {
    if (!running || gameOver || !playerRig) return;
    const quillBonus = 1 + getStack('soldiers_quill') * 0.2 + (roarBuffTimer > 0 ? 0.45 : 0);
    const dmgScale = 1 + (level - 1) * 0.14;
    const baseDmg = survivor.damage * dmgScale;
    const forward = getForwardXZ();
    const { point: aimPoint } = getCrosshairAimTarget(85);
    const origin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0));
    const aimDir = aimPoint.clone().sub(origin).normalize();

    if (slot === 'm1') {
      if (m1Cd > 0) return;
      m1Cd = survivor.fireRate / quillBonus;
      attackAnimTimer = 0.26;
      playWeaponSound(1);

      if (survivor.id === 'bear') {
        // Wide Melee Cleave (also cleaves enemy projectiles & heals 4 HP per hit!)
        spawnSlashVfx(playerPos, camYaw, 0xfbbf24, 5.8);
        for (let pi = projectiles.length - 1; pi >= 0; pi--) {
          if (!projectiles[pi].fromPlayer && projectiles[pi].pos.distanceTo(playerPos) < 6.4) {
            worldGroup.remove(projectiles[pi].mesh);
            projectiles.splice(pi, 1);
          }
        }
        for (const e of [...enemies]) {
          const toE = e.pos.clone().sub(playerPos);
          const dist = Math.hypot(toE.x, toE.z);
          if (dist <= 6.4 + e.radius && Math.abs(toE.y) < 6.5) {
            const dot = toE.clone().setY(0).normalize().dot(forward);
            if (dot > -0.25) {
              damageEnemy(e, baseDmg * 1.2);
              e.vel.addScaledVector(forward, 12);
              hp = Math.min(maxHp, hp + 4);
            }
          }
        }
      } else if (survivor.id === 'cat') {
        // Fast Twin Claw Flurry + Bleed (cleaves enemy projectiles & heals 3 HP per hit!)
        const isAmbush = ambushCritReady;
        ambushCritReady = false;
        stealthTimer = 0;
        spawnSlashVfx(playerPos, camYaw, isAmbush ? 0xfde047 : 0x38bdf8, 5.0);
        for (let pi = projectiles.length - 1; pi >= 0; pi--) {
          if (!projectiles[pi].fromPlayer && projectiles[pi].pos.distanceTo(playerPos) < 5.6) {
            worldGroup.remove(projectiles[pi].mesh);
            projectiles.splice(pi, 1);
          }
        }
        for (const e of [...enemies]) {
          const toE = e.pos.clone().sub(playerPos);
          const dist = Math.hypot(toE.x, toE.z);
          if (dist <= 5.6 + e.radius && Math.abs(toE.y) < 6.2) {
            damageEnemy(e, baseDmg * (isAmbush ? 2.0 : 1.05), true, isAmbush);
            e.bleedTimer = 3.5;
            e.bleedDps = Math.max(e.bleedDps, baseDmg * 0.45);
            hp = Math.min(maxHp, hp + 3);
          }
        }
      } else if (survivor.id === 'kitsune') {
        // Homing Foxfire Wisps
        fireProjectile(origin, aimDir, 38, baseDmg, true, 0xc084fc, 0, true, 0);
      } else {
        // Hummingbird Precision Nectar Needle
        fireProjectile(origin, aimDir, 76, baseDmg, true, 0x34d399, 0, false, 0);
      }
    } else if (slot === 'm2') {
      if (m2Cd > 0) return;
      m2Cd = survivor.m2Cd;
      attackAnimTimer = 0.35;
      playWeaponSound(1);

      if (survivor.id === 'bear') {
        // Earthshaker Slam
        playerVel.y = Math.max(playerVel.y, 7);
        spawnRingVfx(playerPos, 9.0, 0xf59e0b, 0.4);
        for (const e of [...enemies]) {
          if (e.pos.distanceTo(playerPos) <= 9.0 + e.radius) {
            damageEnemy(e, baseDmg * 2.2);
            e.stunTimer = 1.6;
            e.vel.y += 8;
          }
        }
        showToast('💥 Earthshaker Slam!', '#f59e0b');
      } else if (survivor.id === 'cat') {
        // Predator Pounce toward crosshair
        const pounceDir = aimDir.clone();
        playerVel.copy(pounceDir.multiplyScalar(32));
        playerVel.y = Math.max(playerVel.y + 8, 11);
        onGround = false;
        pounceActive = true;
        showToast('🐾 Predator Pounce!', '#38bdf8');
      } else if (survivor.id === 'kitsune') {
        // Soul Eruption Pillar at Crosshair
        const eruptPos = aimPoint.clone();
        eruptPos.y = getTerrainHeight(eruptPos.x, eruptPos.z);
        spawnRingVfx(eruptPos, 7.5, 0xe879f9, 0.45);
        spawnBeamVfx(eruptPos, eruptPos.clone().add(new THREE.Vector3(0, 14, 0)), 0xc084fc);
        for (const e of [...enemies]) {
          if (Math.hypot(e.pos.x - eruptPos.x, e.pos.z - eruptPos.z) <= 7.5 + e.radius) {
            damageEnemy(e, baseDmg * 2.4);
            e.burnTimer = 4.0;
            e.burnDps = Math.max(e.burnDps, baseDmg * 0.55);
          }
        }
        showToast('🔥 Soul Eruption!', '#c084fc');
      } else {
        // Hummingbird Piercing Beak Lance (Instant Hitscan Beam)
        const endPt = origin.clone().addScaledVector(aimDir, 75);
        spawnBeamVfx(origin, endPt, 0x34d399);
        for (const e of [...enemies]) {
          const toE = e.pos.clone().sub(origin);
          const proj = toE.dot(aimDir);
          if (proj > 0 && proj < 75) {
            const closest = origin.clone().addScaledVector(aimDir, proj);
            if (closest.distanceTo(e.pos) <= e.radius + 1.6) {
              damageEnemy(e, baseDmg * 3.2);
            }
          }
        }
        showToast('⚡ Piercing Beak Lance!', '#34d399');
      }
    } else if (slot === 'shift') {
      if (shiftCd > 0) return;
      shiftCd = survivor.shiftCd;
      playButtonClickSound();

      if (survivor.id === 'bear') {
        // Bull Charge
        chargeTimer = 0.85;
        invulnTimer = Math.max(invulnTimer, 0.85);
        showToast('🐂 Bull Charge!', '#f59e0b');
      } else if (survivor.id === 'cat') {
        // Shadow Stalk
        stealthTimer = 2.8;
        ambushCritReady = true;
        playerVel.addScaledVector(forward, 16);
        showToast('👁️ Shadow Stalk (Next hit 2x Crit!)', '#38bdf8');
      } else if (survivor.id === 'kitsune') {
        // Nine-Tail Blink
        spawnRingVfx(playerPos, 4.5, 0xc084fc, 0.3);
        for (const e of [...enemies]) {
          if (e.pos.distanceTo(playerPos) <= 5.5) damageEnemy(e, baseDmg * 1.3);
        }
        playerPos.addScaledVector(forward, 14);
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, -74, 74);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, -74, 74);
        playerPos.y = Math.max(playerPos.y, getTerrainHeight(playerPos.x, playerPos.z) + 0.5);
        spawnRingVfx(playerPos, 4.5, 0xe879f9, 0.3);
      } else {
        // Hummingbird Zip Flutter
        playerVel.addScaledVector(forward, 26);
        playerVel.y = 13;
        onGround = false;
        jumpsLeft = Math.max(jumpsLeft, 1);
      }
    } else if (slot === 'r') {
      if (rCd > 0) return;
      rCd = survivor.rCd;
      playWeaponSound(1);

      if (survivor.id === 'bear') {
        // Ursine Roar
        roarBuffTimer = 5.5;
        hp = Math.min(maxHp, hp + Math.round(maxHp * 0.18));
        spawnRingVfx(playerPos, 12.0, 0xfbbf24, 0.5);
        for (const e of [...enemies]) {
          if (e.pos.distanceTo(playerPos) <= 12.0) {
            damageEnemy(e, baseDmg * 1.8);
            e.stunTimer = 2.0;
          }
        }
        showToast('🐻 URSINE ROAR! +45% Atk Spd & Armor', '#fbbf24');
      } else if (survivor.id === 'cat') {
        // Frenzy Ambush
        frenzyStrikesLeft = 5;
        frenzyStrikeCd = 0;
        invulnTimer = Math.max(invulnTimer, 0.9);
        showToast('⚔️ FRENZY AMBUSH!', '#38bdf8');
      } else if (survivor.id === 'kitsune') {
        // Phantom Swarm (6 orbiting wisps)
        for (let i = 0; i < 6; i++) {
          const orbMesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xe879f9 })
          );
          worldGroup.add(orbMesh);
          orbitOrbs.push({ mesh: orbMesh, angle: (i / 6) * Math.PI * 2, fireCd: 0.3 + i * 0.12 });
        }
        window.setTimeout(() => {
          while (orbitOrbs.length > 0) {
            const o = orbitOrbs.pop()!;
            worldGroup.remove(o.mesh);
          }
        }, 7000);
        showToast('🦊 PHANTOM SWARM!', '#c084fc');
      } else {
        // Hummingbird Tailwind Barrage (10 homing needles)
        for (let i = 0; i < 10; i++) {
          const spread = aimDir.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.5));
          fireProjectile(origin, spread, 52, baseDmg * 1.05, true, 0x34d399, 0, true, 0);
        }
        showToast('🌿 TAILWIND BARRAGE!', '#34d399');
      }
    }
  }

  function tryInteract() {
    if (!running || gameOver) return;

    for (const c of chests) {
      if (!c.opened && c.pos.distanceTo(playerPos) < 4.5) {
        if (gold < c.cost) {
          showToast(`Need $${c.cost} gold!`, '#f87171');
          return;
        }
        gold -= c.cost;
        c.opened = true;
        c.lid.rotation.x = -Math.PI * 0.45;
        c.lid.position.y += 0.35;
        c.beacon.visible = false;
        playCoinCollectSound();

        const item = ROR2_ITEMS[Math.floor(Math.random() * ROR2_ITEMS.length)];
        const pGrp = new THREE.Group();
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.5, 0),
          new THREE.MeshStandardMaterial({ color: item.color, emissive: item.color, emissiveIntensity: 0.7 })
        );
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 0.85, 18),
          new THREE.MeshBasicMaterial({ color: item.color, side: THREE.DoubleSide })
        );
        halo.rotation.x = Math.PI / 2;
        pGrp.add(orb, halo);
        pGrp.position.copy(c.pos).add(new THREE.Vector3(0, 1.8, 0));
        worldGroup.add(pGrp);
        pickups.push({ mesh: pGrp, pos: pGrp.position, item, bobPhase: Math.random() * 6 });
        return;
      }
    }

    if (teleporterPos.distanceTo(playerPos) < 6.5) {
      if (!teleporterActive) {
        teleporterActive = true;
        bossSpawned = true;
        playStageClearFanfare();
        const bossKind = stageNum % 2 === 1 ? 'titanoraptor' : 'wyvern';
        spawnEnemy(bossKind, true, teleporterPos);
        showToast('🔴 TELEPORTER ACTIVATED! Defeat the Boss & Charge to 100%!', '#ef4444');
      } else if (teleporterDone) {
        stageNum++;
        playStageClearFanfare();
        buildStage();
      }
    }
  }

  // ==================== INPUT LISTENERS ====================
  const onKeyDown = (e: KeyboardEvent) => {
    if (!running || gameOver) return;
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow') || k === ' ') e.preventDefault();
    keys.add(k);
    if (k === 'e') tryInteract();
    if (k === ' ' && jumpsLeft > 0) {
      const featherBonus = getStack('wax_wing');
      if (onGround) {
        jumpsLeft = survivor.maxJumps + featherBonus;
      }
      if (jumpsLeft > 0) {
        playerVel.y = 14.5 + featherBonus * 1.2;
        onGround = false;
        jumpsLeft--;
      }
    }
    if (k === 'r') triggerAbility('r');
    if (k === 'shift') triggerAbility('shift');
    if (k === 'q') triggerAbility('m2');
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onMouseDown = (e: MouseEvent) => {
    if (!running || gameOver) return;
    if (e.target === canvas && e.button === 0 && document.pointerLockElement !== canvas) {
      try {
        Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } catch {
        // Pointer lock blocked in embedded/headless contexts
      }
    }
    dragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (e.button === 0) {
      mouseDownLeft = true;
      triggerAbility('m1');
    } else if (e.button === 2) {
      rightMoved = false;
      rightDownX = e.clientX;
      rightDownY = e.clientY;
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) mouseDownLeft = false;
    if (e.button === 2 && running && !gameOver && !rightMoved) {
      // Quick right-click triggers M2; right-drag rotates camera without wasting M2!
      triggerAbility('m2');
    }
    if (e.button === 0 || e.button === 2) dragging = false;
  };
  const onMouseMove = (e: MouseEvent) => {
    if (!running || gameOver) return;
    if (dragging && Math.hypot(e.clientX - rightDownX, e.clientY - rightDownY) > 6) {
      rightMoved = true;
    }
    if (document.pointerLockElement === canvas) {
      camYaw -= e.movementX * 0.0028;
      camPitch = THREE.MathUtils.clamp(camPitch + e.movementY * 0.0024, -0.22, 0.85);
    } else if (dragging) {
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      camYaw -= dx * 0.0055;
      camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, -0.22, 0.85);
    }
  };
  const onContext = (e: MouseEvent) => e.preventDefault();
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', onContext);
  window.addEventListener('resize', onResize);

  // ==================== HUD RENDERING ====================
  function renderItemBar() {
    itemBar.innerHTML = '';
    itemCounts.forEach((count, id) => {
      const def = ROR2_ITEMS.find((it) => it.id === id);
      if (!def) return;
      const pill = document.createElement('div');
      pill.title = `${def.name}: ${def.desc}`;
      pill.style.cssText =
        'background:rgba(15,23,42,0.88);border:1px solid rgba(251,191,36,0.5);border-radius:8px;padding:4px 8px;font-size:13px;display:flex;align-items:center;gap:4px;';
      pill.innerHTML = `<span>${def.icon}</span><span style="font-weight:bold;color:#fde047;">x${count}</span>`;
      itemBar.appendChild(pill);
    });
  }

  function updateHud() {
    const mins = Math.floor(runTime / 60);
    const secs = Math.floor(runTime % 60)
      .toString()
      .padStart(2, '0');
    const diffLabel = runTime < 90 ? 'EASY' : runTime < 210 ? 'MEDIUM' : 'HAHA';
    const diffCol = runTime < 90 ? '#4ade80' : runTime < 210 ? '#facc15' : '#ef4444';

    topLeft.innerHTML = `
      <div style="font-size:12px;color:#94a3b8;font-weight:bold;">STAGE ${stageNum} • LVL ${level}</div>
      <div style="font-size:20px;font-weight:bold;color:#fbbf24;">🪙 $${gold}</div>
      <div style="font-size:12px;color:#cbd5e1;">Kills: ${kills} • XP: ${xp}/${xpNext}</div>
    `;

    // Teleporter compass direction
    const tpVec = teleporterPos.clone().sub(playerPos);
    const tpDist = Math.round(Math.hypot(tpVec.x, tpVec.z));
    const tpStatus = teleporterDone
      ? `🌀 Portal Ready (${tpDist}m)`
      : teleporterActive
      ? `⚡ Charging ${Math.round(teleporterCharge)}%`
      : `🔴 Teleporter (${tpDist}m)`;

    topRight.innerHTML = `
      <div style="font-size:13px;font-weight:bold;color:${diffCol};">${diffLabel} • ${mins}:${secs}</div>
      <div style="font-size:13px;color:#e2e8f0;margin-top:2px;">${tpStatus}</div>
    `;

    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const buffTag = roarBuffTimer > 0 ? ' • 🔥 ROAR BUFF' : stealthTimer > 0 ? ' • 👁️ STEALTH' : '';
    hpBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:bold;margin-bottom:4px;">
        <span style="color:${survivor.color}">${survivor.name}${buffTag}</span>
        <span>${Math.max(0, Math.ceil(hp))} / ${maxHp} HP</span>
      </div>
      <div style="height:10px;background:#1e293b;border-radius:6px;overflow:hidden;">
        <div style="height:100%;width:${hpPct}%;background:linear-gradient(90deg,#22c55e,#4ade80);transition:width 0.1s;"></div>
      </div>
    `;

    const slots: [string, string, number][] = [
      ['M1', survivor.m1Name, m1Cd],
      ['M2/Q', survivor.m2Name, m2Cd],
      ['SHIFT', survivor.shiftName, shiftCd],
      ['R', survivor.rName, rCd],
    ];
    abilityRow.innerHTML = slots
      .map(
        ([k, name, cd]) => `
      <div style="flex:1;background:rgba(15,23,42,0.9);border:1px solid ${
        cd > 0.05 ? '#334155' : survivor.color
      };border-radius:8px;padding:6px 8px;text-align:center;">
        <div style="font-size:10px;color:#94a3b8;font-weight:bold;">[${k}]</div>
        <div style="font-size:12px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
        <div style="font-size:11px;color:${cd > 0.05 ? '#f87171' : '#4ade80'};">${cd > 0.05 ? cd.toFixed(1) + 's' : 'READY'}</div>
      </div>`
      )
      .join('');

    const activeBoss = enemies.find((e) => e.isBoss);
    if (activeBoss) {
      bossBarWrap.style.display = 'block';
      const bp = Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100);
      bossBarWrap.innerHTML = `
        <div style="font-size:12px;font-weight:bold;color:#fca5a5;margin-bottom:4px;">${activeBoss.name}</div>
        <div style="height:10px;background:#1e293b;border-radius:6px;overflow:hidden;">
          <div style="height:100%;width:${bp}%;background:linear-gradient(90deg,#dc2626,#f87171);"></div>
        </div>
      `;
    } else {
      bossBarWrap.style.display = 'none';
    }

    let prompt = '';
    for (const c of chests) {
      if (!c.opened && c.pos.distanceTo(playerPos) < 4.5) {
        prompt = `[E] Open Chest ($${c.cost})`;
        break;
      }
    }
    if (!prompt && teleporterPos.distanceTo(playerPos) < 6.5) {
      if (!teleporterActive) prompt = '[E] Activate Teleporter (Summon Boss)';
      else if (teleporterDone) prompt = '[E] Warp to Next Biome';
    }
    promptEl.style.display = prompt ? 'block' : 'none';
    promptEl.textContent = prompt;
  }

  // ==================== MAIN GAME LOOP ====================
  let lastTs = performance.now();
  let rafId = 0;

  function loop(ts: number) {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (!running || gameOver) {
      renderer.render(scene, camera);
      return;
    }

    runTime += dt;
    m1Cd = Math.max(0, m1Cd - dt);
    m2Cd = Math.max(0, m2Cd - dt);
    shiftCd = Math.max(0, shiftCd - dt);
    rCd = Math.max(0, rCd - dt);
    invulnTimer = Math.max(0, invulnTimer - dt);
    attackAnimTimer = Math.max(0, attackAnimTimer - dt);
    chargeTimer = Math.max(0, chargeTimer - dt);
    roarBuffTimer = Math.max(0, roarBuffTimer - dt);
    stealthTimer = Math.max(0, stealthTimer - dt);

    // Arrow key camera fallback
    if (keys.has('arrowleft')) camYaw += 2.2 * dt;
    if (keys.has('arrowright')) camYaw -= 2.2 * dt;
    if (keys.has('arrowup')) camPitch = THREE.MathUtils.clamp(camPitch - 1.5 * dt, -0.22, 0.85);
    if (keys.has('arrowdown')) camPitch = THREE.MathUtils.clamp(camPitch + 1.5 * dt, -0.22, 0.85);

    if (mouseDownLeft) triggerAbility('m1');

    // Frenzy Ambush chain-slashes (Cat R)
    if (frenzyStrikesLeft > 0) {
      frenzyStrikeCd -= dt;
      if (frenzyStrikeCd <= 0) {
        frenzyStrikeCd = 0.11;
        frenzyStrikesLeft--;
        const targets = enemies
          .filter((e) => e.pos.distanceTo(playerPos) < 28)
          .sort((a, b) => a.pos.distanceTo(playerPos) - b.pos.distanceTo(playerPos));
        if (targets.length > 0) {
          const t = targets[frenzyStrikesLeft % targets.length];
          const dashTarget = t.pos.clone();
          dashTarget.y = Math.max(getTerrainHeight(dashTarget.x, dashTarget.z) + 0.6, dashTarget.y - 1.2);
          spawnBeamVfx(playerPos, dashTarget, 0x38bdf8);
          playerPos.copy(dashTarget);
          spawnSlashVfx(playerPos, camYaw, 0x38bdf8, 4.4);
          damageEnemy(t, survivor.damage * 1.45 * (1 + (level - 1) * 0.14), true, true);
        }
      }
    }

    // Orbiting Phantom Swarm (Kitsune R)
    for (let i = 0; i < orbitOrbs.length; i++) {
      const o = orbitOrbs[i];
      o.angle += dt * 3.8;
      o.mesh.position.set(
        playerPos.x + Math.cos(o.angle) * 2.4,
        playerPos.y + 1.6 + Math.sin(o.angle * 2) * 0.3,
        playerPos.z + Math.sin(o.angle) * 2.4
      );
      o.fireCd -= dt;
      if (o.fireCd <= 0 && enemies.length > 0) {
        o.fireCd = 0.65;
        const near = enemies.reduce((a, b) => (a.pos.distanceTo(playerPos) < b.pos.distanceTo(playerPos) ? a : b));
        if (near.pos.distanceTo(playerPos) < 35) {
          const dir = near.pos.clone().sub(o.mesh.position).normalize();
          fireProjectile(o.mesh.position.clone(), dir, 40, survivor.damage * 0.9, true, 0xe879f9, 0, true, 0);
        }
      }
    }

    // Player Movement
    const forward = getForwardXZ();
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw)).normalize();
    const moveDir = new THREE.Vector3();
    if (keys.has('w')) moveDir.add(forward);
    if (keys.has('s')) moveDir.sub(forward);
    if (keys.has('d')) moveDir.add(right);
    if (keys.has('a')) moveDir.sub(right);

    // Passive RoR2 Survivor Regeneration + Sanctuary Kit (medkit)
    const baseRegen = survivor.id === 'bear' ? 3.8 : survivor.id === 'cat' ? 2.6 : 2.0;
    hp = Math.min(maxHp, hp + (baseRegen + getStack('medkit') * 2.5) * dt);

    const speedMult = (1 + getStack('wax_wing') * 0.16) * (stealthTimer > 0 ? 1.65 : 1) * (chargeTimer > 0 ? 2.2 : 1);
    const spd = survivor.speed * speedMult;

    if (chargeTimer > 0) {
      playerVel.x = forward.x * spd;
      playerVel.z = forward.z * spd;
      // Bull Charge tramples enemies on contact
      for (const e of [...enemies]) {
        if (e.pos.distanceTo(playerPos) <= e.radius + 2.2) {
          damageEnemy(e, survivor.damage * 1.9 * (1 + (level - 1) * 0.14));
          e.vel.addScaledVector(forward, 16);
          e.stunTimer = 1.0;
        }
      }
    } else if (moveDir.lengthSq() > 0.001) {
      moveDir.normalize();
      playerVel.x = THREE.MathUtils.lerp(playerVel.x, moveDir.x * spd, Math.min(1, dt * 12));
      playerVel.z = THREE.MathUtils.lerp(playerVel.z, moveDir.z * spd, Math.min(1, dt * 12));
    } else {
      playerVel.x = THREE.MathUtils.lerp(playerVel.x, 0, Math.min(1, dt * 10));
      playerVel.z = THREE.MathUtils.lerp(playerVel.z, 0, Math.min(1, dt * 10));
    }

    // Gravity + Hummingbird Hover
    const grav = survivor.id === 'hummingbird' && !onGround && keys.has(' ') && playerVel.y < 0 ? 9.5 : 32;
    playerVel.y -= grav * dt;
    playerPos.addScaledVector(playerVel, dt);
    playerPos.x = THREE.MathUtils.clamp(playerPos.x, -74, 74);
    playerPos.z = THREE.MathUtils.clamp(playerPos.z, -74, 74);

    // Smooth Cylinder Collision against Tree Trunks & Boulders
    for (const ob of obstacles) {
      const dx = playerPos.x - ob.x;
      const dz = playerPos.z - ob.z;
      const d = Math.hypot(dx, dz);
      if (d < ob.r && d > 0.0001) {
        playerPos.x = ob.x + (dx / d) * ob.r;
        playerPos.z = ob.z + (dz / d) * ob.r;
      }
    }

    const floorY = getTerrainHeight(playerPos.x, playerPos.z);
    if (playerPos.y <= floorY) {
      if (pounceActive) {
        pounceActive = false;
        spawnRingVfx(playerPos, 6.8, 0x38bdf8, 0.35);
        for (const e of [...enemies]) {
          if (e.pos.distanceTo(playerPos) <= 6.8 + e.radius) {
            damageEnemy(e, survivor.damage * 2.5 * (1 + (level - 1) * 0.14));
            e.stunTimer = 1.2;
          }
        }
      }
      playerPos.y = floorY;
      playerVel.y = 0;
      onGround = true;
      jumpsLeft = survivor.maxJumps + getStack('wax_wing');
    } else {
      onGround = false;
    }

    // Jump Pads
    for (const jp of jumpPads) {
      if (jp.pos.distanceTo(playerPos) < 2.4 && playerVel.y <= 4) {
        playerVel.y = 26;
        onGround = false;
        playButtonClickSound();
      }
    }

    // Pickups (pop out briefly, then magnet smoothly to player so opened chest items visibly attach!)
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.bobPhase += dt * 3;
      const distToPlayer = p.pos.distanceTo(playerPos);
      if (distToPlayer < 7.5 && p.bobPhase > 1.1) {
        const pull = playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(p.pos).normalize();
        p.pos.addScaledVector(pull, dt * 18);
      } else {
        p.mesh.position.y = getTerrainHeight(p.pos.x, p.pos.z) + 1.4 + Math.sin(p.bobPhase) * 0.25;
      }
      p.mesh.rotation.y += dt * 2.2;
      if (p.pos.distanceTo(playerPos) < 2.8) {
        itemCounts.set(p.item.id, (itemCounts.get(p.item.id) ?? 0) + 1);
        if (p.item.id === 'medkit') {
          maxHp += 25;
          hp = Math.min(maxHp, hp + 25);
        }
        attachItemVisual(p.item);
        renderItemBar();
        playCoinCollectSound();
        showToast(`${p.item.icon} ${p.item.name}: ${p.item.desc}`, '#fbbf24');
        worldGroup.remove(p.mesh);
        pickups.splice(i, 1);
      }
    }

    // Sync Player 3D Model
    if (playerRig) {
      playerRig.group.position.copy(playerPos);
      playerRig.group.rotation.y = camYaw;
      const horizSpd = Math.hypot(playerVel.x, playerVel.z);
      playerRig.sync(
        {
          speed: horizSpd,
          vy: playerVel.y,
          onGround,
          attacking: attackAnimTimer > 0,
          standing: roarBuffTimer > 0,
        },
        dt
      );
    }

    // Director Enemy Spawner
    directorTimer -= dt;
    if (directorTimer <= 0 && enemies.length < 18) {
      directorTimer = Math.max(2.2, 6.2 - stageNum * 0.7 - runTime / 80);
      const pool: AerialPredatorKind[] = stageNum === 1 ? ['bat', 'crow'] : ['bat', 'crow', 'hawk', 'wyvern'];
      spawnEnemy(pool[Math.floor(Math.random() * pool.length)]);
    }

    // Teleporter Charging
    if (teleporterActive && !teleporterDone) {
      const inZone = Math.hypot(playerPos.x - teleporterPos.x, playerPos.z - teleporterPos.z) <= 14.5;
      if (inZone) {
        teleporterCharge = Math.min(100, teleporterCharge + dt * 4.5);
        if (teleporterCharge >= 100 && !enemies.some((e) => e.isBoss)) {
          teleporterDone = true;
          (teleporterZoneRing!.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
          playStageClearFanfare();
          showToast('🌀 TELEPORTER CHARGED! Press [E] at Teleporter to Warp!', '#4ade80');
        }
      }
    }

    // Update Enemies (with DoTs & Stuns)
    for (const e of [...enemies]) {
      if (e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e.hp -= e.bleedDps * dt;
        if (e.hp <= 0) {
          killEnemy(e);
          continue;
        }
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (e.hp <= 0) {
          killEnemy(e);
          continue;
        }
      }
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.pos.addScaledVector(e.vel, dt);
        e.vel.multiplyScalar(0.9);
        continue;
      }

      const targetHoverH = e.isBoss ? 3.2 : 1.35;
      const toPlayer = playerPos.clone().add(new THREE.Vector3(0, targetHoverH, 0)).sub(e.pos);
      const dist = toPlayer.length();
      const dir = toPlayer.clone().normalize();
      e.vel.lerp(dir.multiplyScalar(e.speed), dt * 3);
      e.pos.addScaledVector(e.vel, dt);
      const minY = getTerrainHeight(e.pos.x, e.pos.z) + (e.isBoss ? 3.0 : 1.25);
      if (e.pos.y < minY) e.pos.y = minY;

      e.attackCd -= dt;
      if (e.attackCd <= 0 && dist < 32) {
        e.attackCd = e.isBoss ? 1.9 : stageNum === 1 ? 3.6 : 2.8;
        fireProjectile(e.pos.clone(), dir, e.isBoss ? 22 : 15, e.damage, false, 0xef4444, 0, false, 0);
      }

      if (dist < e.radius + 1.2 && invulnTimer <= 0) {
        const armorMult = Math.pow(0.8, getStack('armor_plate')) * (roarBuffTimer > 0 ? 0.65 : 1);
        const taken = Math.round(e.damage * armorMult);
        hp -= taken;
        invulnTimer = 0.7;
        spawnFloatingDamage(playerPos, taken, false, '#f87171');
        if (hp <= 0) triggerGameOver();
      }

      if (e.model) {
        e.model.syncFromGame({ dir: dir.x >= 0 ? 1 : -1, vx: dir.x * 10, vy: dir.y * 10, isDiving: dist < 8 }, dt);
      } else if (e.bossModel) {
        e.bossModel.syncFromGame(
          {
            dir: dir.x >= 0 ? 1 : -1,
            phase: e.isBoss ? 2 : 1,
            swoopState: dist < 12 ? 'swoop' : 'cruise',
          },
          dt
        );
      }
    }

    // Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      if (pr.homing && pr.fromPlayer && enemies.length > 0) {
        const nearest = enemies.reduce((a, b) => (a.pos.distanceTo(pr.pos) < b.pos.distanceTo(pr.pos) ? a : b));
        if (nearest.pos.distanceTo(pr.pos) < 30) {
          const desired = nearest.pos.clone().sub(pr.pos).normalize().multiplyScalar(pr.speed);
          pr.vel.lerp(desired, Math.min(1, dt * 6));
        }
      }
      if (pr.gravity) pr.vel.y -= pr.gravity * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      let hit = pr.life <= 0 || pr.pos.y <= getTerrainHeight(pr.pos.x, pr.pos.z);

      if (pr.fromPlayer) {
        for (const e of [...enemies]) {
          if (e.pos.distanceTo(pr.pos) <= e.radius + 0.85) {
            hit = true;
            if (pr.aoeRadius > 0) {
              spawnRingVfx(pr.pos, pr.aoeRadius, pr.color, 0.3);
              for (const other of [...enemies]) {
                if (other.pos.distanceTo(pr.pos) <= pr.aoeRadius + other.radius) {
                  damageEnemy(other, pr.damage);
                }
              }
            } else {
              damageEnemy(e, pr.damage);
            }
            break;
          }
        }
      } else if (pr.pos.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 1.2, 0))) < 1.35) {
        hit = true;
        if (invulnTimer <= 0) {
          const armorMult = Math.pow(0.8, getStack('armor_plate')) * (roarBuffTimer > 0 ? 0.65 : 1);
          const taken = Math.round(pr.damage * armorMult);
          hp -= taken;
          invulnTimer = 0.55;
          spawnFloatingDamage(playerPos, taken, false, '#f87171');
          if (hp <= 0) triggerGameOver();
        }
      }

      if (hit) {
        worldGroup.remove(pr.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Update 3D VFX
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i];
      v.age += dt;
      const t = Math.min(1, v.age / v.maxAge);
      v.onUpdate(t, dt);
      if (v.age >= v.maxAge) {
        worldGroup.remove(v.mesh);
        vfxList.splice(i, 1);
      }
    }

    // Over-the-Shoulder Camera (keeps character in lower-left, crosshair completely clear!)
    const lookTarget = playerPos
      .clone()
      .add(new THREE.Vector3(0, 2.3, 0))
      .addScaledVector(right, 1.75);
    const camOffset = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      Math.sin(camPitch) * camDist,
      Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    camera.position.copy(lookTarget).add(camOffset);
    const camFloor = getTerrainHeight(camera.position.x, camera.position.z) + 1.2;
    if (camera.position.y < camFloor) camera.position.y = camFloor;
    camera.lookAt(lookTarget);

    // Project Floating Damage Numbers to Screen
    for (let i = floatingDmgs.length - 1; i >= 0; i--) {
      const fd = floatingDmgs[i];
      fd.age += dt;
      fd.worldPos.y += dt * 2.2;
      const proj = fd.worldPos.clone().project(camera);
      if (proj.z > 1 || fd.age >= fd.maxAge) {
        fd.el.remove();
        floatingDmgs.splice(i, 1);
        continue;
      }
      fd.el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
      fd.el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
      fd.el.style.opacity = `${1 - fd.age / fd.maxAge}`;
    }

    updateHud();
    renderer.render(scene, camera);
  }

  function triggerGameOver() {
    gameOver = true;
    document.exitPointerLock?.();
    const go = document.createElement('div');
    go.style.cssText =
      'position:absolute;inset:0;background:rgba(9,13,22,0.88);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:20;';
    go.innerHTML = `
      <h1 style="color:#ef4444;font-size:38px;margin:0 0 8px;">RUN ENDED</h1>
      <div style="color:#cbd5e1;font-size:16px;margin-bottom:20px;">Stage ${stageNum} • Level ${level} • ${kills} Kills • ${itemCounts.size} Unique Items</div>
    `;
    const retry = document.createElement('button');
    retry.textContent = '🔄 NEW RUN';
    retry.style.cssText =
      'background:#f59e0b;color:#fff;border:none;border-radius:10px;padding:12px 26px;font-size:16px;font-weight:bold;cursor:pointer;margin-bottom:10px;';
    retry.onclick = () => {
      go.remove();
      running = false;
      buildSelectScreen();
    };
    const menuBtn = document.createElement('button');
    menuBtn.textContent = '🏠 RETURN TO MENU';
    menuBtn.style.cssText =
      'background:#334155;color:#fff;border:1.5px solid #64748b;border-radius:10px;padding:10px 22px;font-size:15px;font-weight:bold;cursor:pointer;';
    menuBtn.onclick = () => cleanupAndExit();
    go.append(retry, menuBtn);
    root.appendChild(go);
  }

  function cleanupAndExit() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    document.exitPointerLock?.();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('contextmenu', onContext);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
    root.remove();
    onExit();
  }

  rafId = requestAnimationFrame(loop);
  return {
    destroy: cleanupAndExit,
    debugStart: (id?: SurvivorId) => {
      if (id) survivor = ROR2_SURVIVORS.find((s) => s.id === id) ?? survivor;
      selectOverlay.style.display = 'none';
      startRun();
    },
  };
}
