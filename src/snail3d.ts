import * as THREE from 'three';

/**
 * Procedural 3D Model of Mossy the Snail (Time Dilator)
 * Features an organic spiraled nautilus shell adorned with fluffy velvet moss and a mini woodland mushroom,
 * a translucent pearlescent mollusk foot with peristaltic traveling locomotion waves,
 * dual articulating eyestalks with glossy onyx eyes, a glistening wet slime trail,
 * and a glowing temporal Chrono Rune that radiates during bullet-time slow motion!
 */

export interface SnailPalette {
  shellBase: number;
  shellRing: number;
  shellMoss: number;
  shellMossLight: number;
  flesh: number;
  fleshSole: number;
  eye: number;
  chronoCyan: number;
  chronoGold: number;
}

export const SNAIL_PALETTES: Record<string, SnailPalette> = {
  mossy: {
    shellBase: 0x4a3319,
    shellRing: 0x785329,
    shellMoss: 0x15803d,
    shellMossLight: 0x4ade80,
    flesh: 0x86efac,
    fleshSole: 0xdcfce7,
    eye: 0x09090b,
    chronoCyan: 0x00f0ff,
    chronoGold: 0xfbbf24,
  },
  golden: {
    shellBase: 0x78350f,
    shellRing: 0xb45309,
    shellMoss: 0xf59e0b,
    shellMossLight: 0xfde047,
    flesh: 0xfef08a,
    fleshSole: 0xfffbeb,
    eye: 0x09090b,
    chronoCyan: 0x38bdf8,
    chronoGold: 0xfef08a,
  },
};

export class Snail3D {
  group = new THREE.Group();
  root = new THREE.Group();

  // Anatomy Groups
  shellGroup = new THREE.Group();
  footGroup = new THREE.Group();
  headGroup = new THREE.Group();
  eyestalkL = new THREE.Group();
  eyestalkR = new THREE.Group();
  lowerPalpL!: THREE.Mesh;
  lowerPalpR!: THREE.Mesh;
  footSegments: THREE.Mesh[] = [];

  // Chrono Temporal Aura & Particles
  chronoRuneMesh!: THREE.Mesh;
  chronoRuneMat!: THREE.MeshStandardMaterial;
  chronoHalo!: THREE.Mesh;
  slimePoints!: THREE.Points;
  slimeGeo!: THREE.BufferGeometry;
  private slimePositions = new Float32Array(35 * 3);
  private slimeAlphas = new Float32Array(35);

  palette: SnailPalette;
  private time = 0;
  private crawlPhase = 0;
  private isChronoActive = false;
  private chronoIntensity = 0;
  private eyestalkRetract = 0;

  constructor(options: { palette?: string; scale?: number } = {}) {
    this.palette = SNAIL_PALETTES[options.palette ?? 'mossy'] ?? SNAIL_PALETTES.mossy;
    this.group.add(this.root);

    this.buildBody();
    this.buildShell();
    this.buildChronoAura();
    this.buildSlimeTrail();

    if (options.scale) {
      this.group.scale.setScalar(options.scale);
    }
  }

  // ------------------------------------------------------------- Construction
  private buildBody() {
    const p = this.palette;

    // Soft translucent pearlescent mollusk tissue
    const fleshMat = new THREE.MeshPhysicalMaterial({
      color: p.flesh,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
      transmission: 0.35,
      transparent: true,
      opacity: 0.92,
    });

    const soleMat = new THREE.MeshStandardMaterial({
      color: p.fleshSole,
      roughness: 0.35,
      metalness: 0.08,
    });

    // 1. Articulated Peristaltic Foot: 7 undulating sole segments
    const segCount = 7;
    for (let i = 0; i < segCount; i++) {
      const u = i / (segCount - 1);
      // Width widens at middle (u ~ 0.5) and tapers at tail (u ~ 0)
      const width = 0.18 + Math.sin(u * Math.PI) * 0.14;
      const height = 0.08 + Math.sin(u * Math.PI) * 0.07;
      const length = 0.13;

      const segGeo = new THREE.SphereGeometry(1, 16, 12);
      segGeo.scale(width * 0.5, height * 0.5, length * 0.5);

      const seg = new THREE.Mesh(segGeo, fleshMat);
      // Positioned along Z axis (tail to head)
      seg.position.set(0, height * 0.45, -0.42 + i * 0.12);
      this.footGroup.add(seg);
      this.footSegments.push(seg);
    }
    this.root.add(this.footGroup);

    // 2. Head & Neck
    this.headGroup.position.set(0, 0.12, 0.36);

    const neckGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.18, 14);
    neckGeo.rotateX(0.25);
    const neckMesh = new THREE.Mesh(neckGeo, fleshMat);
    neckMesh.position.set(0, 0.05, -0.04);
    this.headGroup.add(neckMesh);

    const headGeo = new THREE.SphereGeometry(0.13, 16, 14);
    headGeo.scale(1.0, 0.9, 1.15);
    const headMesh = new THREE.Mesh(headGeo, fleshMat);
    headMesh.position.set(0, 0.14, 0.05);
    this.headGroup.add(headMesh);

    // 3. Upper Eyestalks (Cephalic Tentacles)
    const makeEyestalk = (isLeft: boolean) => {
      const stalkGrp = new THREE.Group();
      stalkGrp.position.set(isLeft ? -0.075 : 0.075, 0.22, 0.10);

      // Slender tapering stalk
      const stalkGeo = new THREE.CylinderGeometry(0.022, 0.038, 0.24, 12);
      stalkGeo.translate(0, 0.12, 0);
      const stalkMesh = new THREE.Mesh(stalkGeo, fleshMat);
      stalkGrp.add(stalkMesh);

      // Eyeball cup
      const eyeCupGeo = new THREE.SphereGeometry(0.045, 14, 12);
      eyeCupGeo.scale(1, 1, 1.15);
      const eyeCup = new THREE.Mesh(eyeCupGeo, fleshMat);
      eyeCup.position.set(0, 0.24, 0.015);
      stalkGrp.add(eyeCup);

      // Glossy black onyx eye with sparkling specular clearcoat
      const eyeMat = new THREE.MeshPhysicalMaterial({
        color: p.eye,
        roughness: 0.05,
        metalness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      });
      const eyeGeo = new THREE.SphereGeometry(0.032, 14, 12);
      const pupil = new THREE.Mesh(eyeGeo, eyeMat);
      pupil.position.set(0, 0.245, 0.042);
      stalkGrp.add(pupil);

      // Cute tiny glint highlight
      const glintGeo = new THREE.SphereGeometry(0.01, 8, 8);
      const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(isLeft ? 0.012 : -0.012, 0.255, 0.065);
      stalkGrp.add(glint);

      stalkGrp.rotation.z = isLeft ? 0.28 : -0.28;
      stalkGrp.rotation.x = 0.18;
      return stalkGrp;
    };

    this.eyestalkL = makeEyestalk(true);
    this.eyestalkR = makeEyestalk(false);
    this.headGroup.add(this.eyestalkL, this.eyestalkR);

    // 4. Lower Sensory Tentacles (Labial Palps near mouth)
    const makePalp = (isLeft: boolean) => {
      const palpGeo = new THREE.ConeGeometry(0.024, 0.09, 10);
      palpGeo.rotateX(Math.PI / 2);
      const palp = new THREE.Mesh(palpGeo, fleshMat);
      palp.position.set(isLeft ? -0.055 : 0.055, 0.08, 0.16);
      palp.rotation.y = isLeft ? -0.25 : 0.25;
      palp.rotation.x = 0.35;
      return palp;
    };
    this.lowerPalpL = makePalp(true);
    this.lowerPalpR = makePalp(false);
    this.headGroup.add(this.lowerPalpL, this.lowerPalpR);

    this.root.add(this.headGroup);
  }

  private buildShell() {
    const p = this.palette;

    // Spiral Nautilus / Garden Snail Shell
    // Sits atop mid-rear of foot, tilted slightly backward
    this.shellGroup.position.set(0, 0.24, -0.08);
    this.shellGroup.rotation.x = -0.15;

    const shellMat = new THREE.MeshStandardMaterial({
      color: p.shellBase,
      roughness: 0.65,
      metalness: 0.15,
    });

    const whorlMat = new THREE.MeshStandardMaterial({
      color: p.shellRing,
      roughness: 0.55,
      metalness: 0.22,
    });

    // 1. Plump, solid sculpted Garden Snail Shell (overlapping spherical whorls tapering to a conical spire)
    // Built from a solid central dome + spiraling tapered whorl spheres so there is never a hollow donut gap
    const steps = 26;
    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1); // 0 = inner apex, 1 = outer mouth/aperture
      const angle = u * Math.PI * 3.8; // ~1.9 full spiral turns
      const spiralR = 0.02 + u * 0.165;
      const whorlR = 0.055 + Math.pow(u, 1.15) * 0.145;
      const sx = (1 - u) * 0.11; // slight lateral spire taper
      const sy = Math.sin(angle) * spiralR + 0.03;
      const sz = Math.cos(angle) * spiralR - 0.02;

      const segGeo = new THREE.SphereGeometry(whorlR, 14, 12);
      const segMat = i % 2 === 0 ? shellMat : whorlMat;
      const seg = new THREE.Mesh(segGeo, segMat);
      seg.position.set(sx, sy, sz);
      seg.scale.set(0.95, 1.02, 1.02);
      this.shellGroup.add(seg);
    }

    // Creamy rolled aperture lip where the shell meets the snail's body
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xe7d3b0,
      roughness: 0.5,
      metalness: 0.1,
    });
    const lipGeo = new THREE.TorusGeometry(0.145, 0.028, 10, 20);
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.position.set(0.0, -0.05, 0.12);
    lip.rotation.x = Math.PI * 0.35;
    this.shellGroup.add(lip);

    // Solid inner core so the shell never has light leaks
    const coreGeo = new THREE.SphereGeometry(0.18, 16, 12);
    coreGeo.scale(0.85, 1.0, 1.0);
    const core = new THREE.Mesh(coreGeo, shellMat);
    core.position.set(0.02, 0.02, -0.02);
    this.shellGroup.add(core);

    // 2. Velvet Green Moss Clumps: Fluffy organic nodules crowning the shell!
    const mossMat = new THREE.MeshStandardMaterial({
      color: p.shellMoss,
      roughness: 0.92,
      metalness: 0.05,
    });

    const mossLightMat = new THREE.MeshStandardMaterial({
      color: p.shellMossLight,
      roughness: 0.88,
      metalness: 0.05,
    });

    const mossClusters: [number, number, number, number, boolean][] = [
      [0.0, 0.26, 0.04, 0.10, false],
      [-0.08, 0.22, -0.06, 0.075, true],
      [0.09, 0.24, -0.02, 0.085, false],
      [0.02, 0.28, -0.12, 0.065, true],
      [-0.05, 0.18, 0.12, 0.06, false],
      [0.07, 0.19, 0.10, 0.055, true],
    ];

    for (const [mx, my, mz, mr, isLight] of mossClusters) {
      const geo = new THREE.SphereGeometry(mr, 12, 10);
      geo.scale(1.2, 0.7, 1.1);
      const mesh = new THREE.Mesh(geo, isLight ? mossLightMat : mossMat);
      mesh.position.set(mx, my, mz);
      this.shellGroup.add(mesh);
    }

    // 3. Adorable Tiny Woodland Mushroom Sprout atop the moss!
    const shroomGroup = new THREE.Group();
    shroomGroup.position.set(0.04, 0.32, 0.02);
    shroomGroup.rotation.z = -0.15;
    shroomGroup.rotation.x = 0.12;

    // Stem
    const stemGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.09, 8);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.045;
    shroomGroup.add(stem);

    // Scarlet cap with ivory dot spots
    const capGeo = new THREE.SphereGeometry(0.045, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.085;
    shroomGroup.add(cap);

    // Little white dots on cap
    const dotGeo = new THREE.SphereGeometry(0.009, 6, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const d1 = new THREE.Mesh(dotGeo, dotMat);
    d1.position.set(0.02, 0.105, 0.02);
    const d2 = new THREE.Mesh(dotGeo, dotMat);
    d2.position.set(-0.02, 0.10, -0.015);
    shroomGroup.add(d1, d2);

    this.shellGroup.add(shroomGroup);

    this.root.add(this.shellGroup);
  }

  private buildChronoAura() {
    const p = this.palette;

    // Glowing Temporal Rune Ring around outer shell whorl
    const runeGeo = new THREE.TorusGeometry(0.32, 0.016, 12, 32);
    runeGeo.scale(1.0, 1.28, 0.88);

    this.chronoRuneMat = new THREE.MeshStandardMaterial({
      color: p.chronoCyan,
      emissive: p.chronoCyan,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.5,
      transparent: true,
      opacity: 0.0,
    });
    this.chronoRuneMesh = new THREE.Mesh(runeGeo, this.chronoRuneMat);
    this.chronoRuneMesh.rotation.y = Math.PI / 2;
    this.chronoRuneMesh.visible = false;
    this.shellGroup.add(this.chronoRuneMesh);

    // Chrono Clockwork Halo: ethereal time ring that flares during slow motion
    const haloGeo = new THREE.RingGeometry(0.38, 0.44, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: p.chronoCyan,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.chronoHalo = new THREE.Mesh(haloGeo, haloMat);
    this.chronoHalo.rotation.y = Math.PI / 2;
    this.shellGroup.add(this.chronoHalo);
  }

  private buildSlimeTrail() {
    // Shimmering Golden/Cyan Temporal Sparkles & Slime Motes
    this.slimeGeo = new THREE.BufferGeometry();
    const pos = this.slimePositions;
    for (let i = 0; i < 35; i++) {
      pos[i * 3 + 0] = (Math.random() - 0.5) * 0.22;
      pos[i * 3 + 1] = 0.02 + Math.random() * 0.08;
      pos[i * 3 + 2] = -0.15 - Math.random() * 0.65;
    }
    this.slimeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const slimeMat = new THREE.PointsMaterial({
      color: this.palette.chronoCyan,
      size: 0.05,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.slimePoints = new THREE.Points(this.slimeGeo, slimeMat);
    this.root.add(this.slimePoints);
  }

  // ------------------------------------------------------------- Animation & Game Sync
  /**
   * Drives Mossy from the game loop:
   * Smooth peristaltic crawling, eyestalk curious bobbing, shell weight rocking,
   * and radiant temporal flare during Chrono Snail Time!
   */
  syncFromGame(
    state: {
      x: number;
      y: number;
      vx: number;
      dir: number; // 1 = facing right, -1 = facing left
      isChronoActive?: boolean;
      isThreatened?: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 1 / 20);
    this.time += dt;

    const dir = state.dir ?? 1;
    const isMoving = Math.abs(state.vx ?? 0) > 2;
    this.isChronoActive = !!state.isChronoActive;

    // Smooth heading: facing right (dir > 0) vs facing left (dir < 0)
    // Snail body long axis is Z (tail at -Z, head at +Z)
    // When facing right: rotate Y by +PI/2
    // When facing left: rotate Y by -PI/2
    const targetYaw = dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
    if (Math.abs(this.root.rotation.y) < 0.001) {
      this.root.rotation.y = targetYaw;
    } else {
      this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, targetYaw, Math.min(1, dt * 8.0));
    }

    // 1. Peristaltic Crawling Waves along the Foot
    const crawlSpeed = isMoving ? 5.5 : 1.2;
    this.crawlPhase += dt * crawlSpeed;

    const segCount = this.footSegments.length;
    for (let i = 0; i < segCount; i++) {
      const seg = this.footSegments[i];
      // Wave travels from rear tail (i = 0) forward to head (i = segCount - 1)
      const wave = Math.sin(this.crawlPhase - i * 0.85);
      const lift = Math.max(0, wave) * 0.024;
      seg.position.y = 0.04 + lift;
      seg.scale.x = 1.0 + wave * 0.08;
    }

    // 2. Shell Weight Inertia & Breathing Bob
    const shellBob = Math.sin(this.crawlPhase * 0.5) * 0.015;
    const shellPitch = Math.sin(this.crawlPhase * 0.5) * 0.04;
    this.shellGroup.position.y = 0.24 + shellBob;
    this.shellGroup.rotation.x = -0.15 + shellPitch;

    // 3. Eyestalks & Head Dynamics
    // Head bobs gently forward and raises high when Chrono Time is active
    const targetHeadY = this.isChronoActive ? 0.17 : 0.12 + Math.sin(this.crawlPhase * 0.5) * 0.012;
    this.headGroup.position.y = THREE.MathUtils.lerp(this.headGroup.position.y, targetHeadY, dt * 6);

    // If threatened by predator nearby, eyestalks retract into shell; otherwise extend and look around
    const targetRetract = state.isThreatened ? 0.75 : 0.0;
    this.eyestalkRetract = THREE.MathUtils.lerp(this.eyestalkRetract, targetRetract, dt * 8);

    const stalkScale = 1.0 - this.eyestalkRetract * 0.65;
    this.eyestalkL.scale.set(stalkScale, stalkScale, stalkScale);
    this.eyestalkR.scale.set(stalkScale, stalkScale, stalkScale);

    // Eyestalk independent curious look-around motions
    const eyeLookL = Math.sin(this.time * 2.2) * 0.12;
    const eyeLookR = Math.cos(this.time * 1.8) * 0.12;
    this.eyestalkL.rotation.z = 0.28 + eyeLookL;
    this.eyestalkR.rotation.z = -0.28 + eyeLookR;
    this.eyestalkL.rotation.x = 0.18 + Math.sin(this.time * 1.5) * 0.08;
    this.eyestalkR.rotation.x = 0.18 + Math.cos(this.time * 1.7) * 0.08;

    // Lower palps twitch to sense ground
    const palpWave = Math.sin(this.time * 3.5) * 0.08;
    this.lowerPalpL.rotation.x = 0.35 + palpWave;
    this.lowerPalpR.rotation.x = 0.35 - palpWave;

    // 4. Chrono Rune Glow & Temporal Halo Flare
    const targetIntensity = this.isChronoActive ? 1.0 : 0.0;
    this.chronoIntensity = THREE.MathUtils.lerp(this.chronoIntensity, targetIntensity, dt * 5.0);

    if (this.chronoIntensity > 0.02) {
      const pulse = Math.sin(this.time * 7.0) * 0.25;
      this.chronoRuneMesh.visible = true;
      this.chronoRuneMat.opacity = 0.75 * this.chronoIntensity;
      this.chronoRuneMat.emissiveIntensity = 0.35 + (0.95 + pulse) * this.chronoIntensity;
      (this.chronoHalo.material as THREE.MeshBasicMaterial).opacity = (0.55 + pulse * 0.3) * this.chronoIntensity;
      this.chronoHalo.rotation.z += dt * 1.8; // Rotating time dial
    } else {
      this.chronoRuneMesh.visible = false;
      this.chronoRuneMat.opacity = 0;
      (this.chronoHalo.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // 5. Glistening Slime Particles Update
    const pos = this.slimePositions;
    for (let i = 0; i < 35; i++) {
      // Slime motes drift backwards and gently shimmer
      pos[i * 3 + 2] -= dt * 0.08;
      if (pos[i * 3 + 2] < -0.75) {
        pos[i * 3 + 0] = (Math.random() - 0.5) * 0.18;
        pos[i * 3 + 1] = 0.02 + Math.random() * 0.06;
        pos[i * 3 + 2] = -0.05 - Math.random() * 0.15;
      }
    }
    this.slimeGeo.attributes.position.needsUpdate = true;
  }
}
