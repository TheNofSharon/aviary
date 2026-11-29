import * as THREE from 'three';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function shadow<T extends THREE.Object3D>(obj: T): T {
  obj.castShadow = true;
  obj.receiveShadow = true;
  return obj;
}

/**
 * Builds a sculpted, vertex-colored beetle elytron (armored wing-shell)
 * with longitudinal chitin grooves and iridescent emerald-to-bronze edge shading.
 */
function buildElytronGeometry(side: number): THREE.BufferGeometry {
  const N = 28;
  const M = 18;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  // Neutral silver-white base so shellMat.color cleanly tints Attack (Red) vs Regen (Emerald)
  const cCenter = new THREE.Color(0xf4f4f5);
  const cRidge = new THREE.Color(0xffffff);
  const cRim = new THREE.Color(0xfde68a);
  const cDark = new THREE.Color(0x9ca3af);
  const tmp = new THREE.Color();

  for (let i = 0; i <= N; i++) {
    const u = i / N; // 0 = front hinge, 1 = tapered rear tip
    const x = lerp(0.18, -1.22, u);
    const widthProfile = Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.18 * u);
    const archH = Math.sin(u * Math.PI * 0.92) * 0.42 + 0.08 * (1 - u);

    for (let j = 0; j <= M; j++) {
      const v = j / M; // 0 = dorsal seam, 1 = outer lateral rim
      const theta = v * Math.PI * 0.52;
      const z = side * (0.015 + Math.sin(theta) * 0.62 * Math.max(0.06, widthProfile));
      const domeY = Math.cos(theta) * archH - 0.24 * Math.pow(v, 1.8);
      // Subtle longitudinal chitin striae (ribs) along the shell
      const rib = Math.sin(v * Math.PI * 7) * 0.014 * Math.sin(u * Math.PI);
      const y = domeY + rib;

      pos.push(x, y, z);

      tmp.copy(cCenter).lerp(cRidge, 0.5 + 0.5 * Math.sin(v * Math.PI * 7));
      tmp.lerp(cDark, sstep(0.55, 1.0, u) * 0.45);
      tmp.lerp(cRim, sstep(0.76, 1.0, v) * 0.85);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = a + 1;
      const c = (i + 1) * (M + 1) + j;
      const d = c + 1;
      if (side > 0) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds a sculpted segmented beetle abdomen with overlapping tergite ridges
 * and a soft glowing amber-coral weak-spot palette.
 */
function buildAbdomenGeometry(): THREE.BufferGeometry {
  const N = 32;
  const M = 24;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  const cCore = new THREE.Color(0xfb923c);
  const cSeam = new THREE.Color(0xfef08a);
  const cPlate = new THREE.Color(0xc2410c);
  const tmp = new THREE.Color();

  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = lerp(0.18, -1.08, u);
    const baseR = Math.sin(Math.pow(u, 0.68) * Math.PI) * 0.56 + 0.04;
    const segWave = Math.abs(Math.sin(u * Math.PI * 6));
    const r = baseR * (0.92 + 0.08 * segWave);

    for (let j = 0; j < M; j++) {
      const th = (j / M) * Math.PI * 2;
      const y = Math.cos(th) * r * 0.72;
      const z = Math.sin(th) * r * 0.94;
      pos.push(x, y, z);

      tmp.copy(cPlate).lerp(cCore, segWave * 0.85);
      tmp.lerp(cSeam, sstep(0.82, 1.0, segWave) * 0.45);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + j;
      const d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds a sculpted, tapered curved stag-beetle mandible with inner teeth.
 */
function buildMandibleGeometry(side: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 0.01, side * 0.055),
    new THREE.Vector3(0.36, 0.025, side * 0.025),
    new THREE.Vector3(0.48, 0.04, -side * 0.075),
  ]);
  const geo = new THREE.TubeGeometry(curve, 16, 0.038, 10, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const ring = Math.floor(i / 11);
    const t = ring / 16;
    const c = curve.getPointAt(Math.min(1, t));
    const taper = 1.0 - t * 0.78;
    // Slightly flatten vertically and add subtle inner tooth bump at t ~ 0.55
    const tooth = Math.exp(-Math.pow((t - 0.55) * 9, 2)) * 0.028;
    const dx = pos.getX(i) - c.x;
    const dy = (pos.getY(i) - c.y) * 0.68;
    const dz = pos.getZ(i) - c.z;
    pos.setXYZ(
      i,
      c.x + dx * taper,
      c.y + dy * taper,
      c.z + dz * taper - side * tooth * (dz * side < 0 ? 1.4 : 0.2)
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a membranous insect hindwing with dark chitinous veins aligned in the XZ plane.
 */
function buildMembraneWing(
  side: number,
  wingMat: THREE.Material,
  veinMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.18, 0.45 * side, -0.45, 1.15 * side, -0.35, 1.48 * side);
  shape.bezierCurveTo(-0.22, 1.62 * side, 0.10, 1.42 * side, 0.16, 0.85 * side);
  shape.bezierCurveTo(0.20, 0.45 * side, 0.12, 0.12 * side, 0, 0);

  const memGeo = new THREE.ShapeGeometry(shape, 18);
  // Rotate +X by +PI/2 so shape +Y maps directly to +Z (matching `side`)
  memGeo.rotateX(Math.PI / 2);
  const mem = new THREE.Mesh(memGeo, wingMat);
  g.add(mem);

  // Dark chitinous wing-vein struts aligned along the exact wing surface
  const up = new THREE.Vector3(0, 1, 0);
  for (const [endX, endZ, r] of [
    [-0.32, 1.40 * side, 0.015],
    [-0.14, 1.24 * side, 0.011],
    [0.06, 0.92 * side, 0.010],
  ] as const) {
    const dir = new THREE.Vector3(endX, 0.005, endZ);
    const len = dir.length();
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, len, 8), veinMat);
    strut.position.set(endX * 0.5, 0.006, endZ * 0.5);
    strut.quaternion.setFromUnitVectors(up, dir.normalize());
    g.add(strut);
  }

  return g;
}

/**
 * Armored Titan / Jewel Scarab Beetle (World 3-5 Boss)
 * - Attack & Vulnerable: Armored elytra wing-shells flip wide open, exposing a sculpted
 *   glowing amber-coral abdomen, veined buzzing wings, and snapping serrated mandibles.
 * - Dormant & Regenerating: Lands on a branch/ground and clamps its armored elytra shut
 *   with legs & head tucked inside while pulsing with an emerald-cyan regeneration aura.
 */
export class Scarab3D {
  public readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly mandL = new THREE.Group();
  private readonly mandR = new THREE.Group();
  private readonly elytronL = new THREE.Group();
  private readonly elytronR = new THREE.Group();
  private readonly wingL: THREE.Group;
  private readonly wingR: THREE.Group;
  private readonly abdomenMat: THREE.MeshPhysicalMaterial;
  private readonly shellMat: THREE.MeshPhysicalMaterial;
  private readonly regenAura: THREE.Mesh;
  private readonly regenAuraMat: THREE.MeshPhysicalMaterial;
  private readonly legs: { hip: THREE.Group; knee: THREE.Group; side: number; idx: number }[] = [];

  private readonly attackShellCol = new THREE.Color(0xdc2626);
  private readonly regenShellCol = new THREE.Color(0x10b981);
  private time = Math.random() * 10;
  private currentYaw = 0;

  constructor(opts: { scale?: number } = {}) {
    this.group.add(this.root);
    this.root.scale.setScalar(opts.scale ?? 0.94);
    this.root.add(this.bodyPivot);

    this.shellMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.24,
      metalness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      iridescence: 0.82,
      iridescenceIOR: 1.45,
      side: THREE.DoubleSide,
    });

    const chitinDark = new THREE.MeshPhysicalMaterial({
      color: 0x13261f,
      roughness: 0.36,
      metalness: 0.16,
      clearcoat: 0.55,
      sheen: 0.2,
    });

    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.30,
      metalness: 0.72,
    });

    this.abdomenMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.42,
      sheenColor: new THREE.Color(0xfef08a),
    });

    const wingMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.10,
      roughness: 0.16,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const veinMat = new THREE.MeshStandardMaterial({
      color: 0x451a03,
      roughness: 0.5,
      metalness: 0.15,
    });

    const eyeMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b0a14,
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 0.95,
    });

    // 1. Sculpted segmented glowing abdomen (weak spot)
    const abdomen = shadow(new THREE.Mesh(buildAbdomenGeometry(), this.abdomenMat));
    abdomen.position.set(0.02, 0.04, 0);
    this.bodyPivot.add(abdomen);

    // 2. Sculpted armored Pronotum (Thorax shield with dorsal ridge)
    const thorax = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.54, 22, 16), chitinDark));
    thorax.scale.set(0.92, 0.72, 1.08);
    thorax.position.set(0.46, 0.10, 0);
    this.bodyPivot.add(thorax);

    const scutellum = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 4), bronzeMat));
    scutellum.rotation.z = Math.PI / 2;
    scutellum.scale.set(0.5, 1.0, 1.1);
    scutellum.position.set(0.14, 0.34, 0);
    this.bodyPivot.add(scutellum);

    // 3. Paired Sculpted Armored Elytra
    for (const [side, pivot] of [
      [1, this.elytronL],
      [-1, this.elytronR],
    ] as const) {
      pivot.position.set(0.16, 0.32, side * 0.01);
      this.bodyPivot.add(pivot);
      const shell = shadow(new THREE.Mesh(buildElytronGeometry(side), this.shellMat));
      pivot.add(shell);
    }

    // 4. Veined Membranous Insect Hindwings
    this.wingL = buildMembraneWing(1, wingMat, veinMat);
    this.wingL.position.set(0.16, 0.28, 0.16);
    this.bodyPivot.add(this.wingL);

    this.wingR = buildMembraneWing(-1, wingMat, veinMat);
    this.wingR.position.set(0.16, 0.28, -0.16);
    this.bodyPivot.add(this.wingR);

    // 5. Sculpted Horned Head + Serrated Stag Mandibles + Antennae
    this.headGroup.position.set(0.84, 0.06, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.30, 18, 14), chitinDark));
    skull.scale.set(1.02, 0.74, 1.14);
    this.headGroup.add(skull);

    // Upcurved rhinoceros cephalic horn
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, 0.12, 0),
      new THREE.Vector3(0.42, 0.20, 0),
      new THREE.Vector3(0.60, 0.44, 0),
    ]);
    const hornGeo = new THREE.TubeGeometry(hornCurve, 12, 0.055, 8, false);
    const hornPos = hornGeo.getAttribute('position');
    for (let i = 0; i < hornPos.count; i++) {
      const vx = hornPos.getX(i);
      const t = clamp01((vx - 0.14) / 0.46);
      const taper = 1.0 - t * 0.78;
      const center = hornCurve.getPointAt(t);
      hornPos.setY(i, center.y + (hornPos.getY(i) - center.y) * taper);
      hornPos.setZ(i, center.z + (hornPos.getZ(i) - center.z) * taper);
    }
    hornGeo.computeVertexNormals();
    this.headGroup.add(shadow(new THREE.Mesh(hornGeo, bronzeMat)));

    // Compound eyes + clubbed antennae
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), eyeMat);
      eye.scale.set(1.15, 0.95, 0.78);
      eye.position.set(0.14, 0.05, side * 0.26);
      this.headGroup.add(eye);

      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.20, 8), bronzeMat);
      ant.rotation.z = -Math.PI / 3;
      ant.rotation.y = side * 0.48;
      ant.position.set(0.24, 0.03, side * 0.23);
      this.headGroup.add(ant);
    }

    // Serrated stag-beetle mandibles
    this.mandL.position.set(0.20, -0.05, 0.13);
    this.mandL.add(shadow(new THREE.Mesh(buildMandibleGeometry(1), bronzeMat)));
    this.headGroup.add(this.mandL);

    this.mandR.position.set(0.20, -0.05, -0.13);
    this.mandR.add(shadow(new THREE.Mesh(buildMandibleGeometry(-1), bronzeMat)));
    this.headGroup.add(this.mandR);

    // 6. Six 2-jointed beetle legs with rounded joints, tibial spines & tarsal claws
    const legUp = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const hip = new THREE.Group();
        hip.position.set(0.32 - i * 0.34, -0.16, side * 0.30);
        this.bodyPivot.add(hip);

        const hipBall = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), chitinDark));
        hip.add(hipBall);

        // Femur extends from hip (0,0,0) to kneeEnd
        const kneeEnd = new THREE.Vector3(-0.04 * i, -0.12, side * 0.28);
        const femurLen = kneeEnd.length();
        const femur = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.046, femurLen, 10), chitinDark));
        femur.position.copy(kneeEnd).multiplyScalar(0.5);
        femur.quaternion.setFromUnitVectors(legUp, kneeEnd.clone().normalize());
        hip.add(femur);

        const knee = new THREE.Group();
        knee.position.copy(kneeEnd);
        hip.add(knee);

        const kneeBall = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), bronzeMat));
        knee.add(kneeBall);

        // Tibia extends from knee (0,0,0) to ankleEnd
        const ankleEnd = new THREE.Vector3(-0.08, -0.32, side * 0.06);
        const tibiaLen = ankleEnd.length();
        const tibia = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.032, tibiaLen, 10), bronzeMat));
        tibia.position.copy(ankleEnd).multiplyScalar(0.5);
        tibia.quaternion.setFromUnitVectors(legUp, ankleEnd.clone().normalize());
        knee.add(tibia);

        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.09, 8), chitinDark);
        claw.rotation.z = Math.PI - 0.35;
        claw.position.set(ankleEnd.x - 0.02, ankleEnd.y - 0.035, ankleEnd.z);
        knee.add(claw);

        this.legs.push({ hip, knee, side, idx: i });
      }
    }

    // 7. Emerald-cyan regeneration aura sphere (visible when dormant & healing)
    this.regenAuraMat = new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
    });
    this.regenAura = new THREE.Mesh(new THREE.SphereGeometry(1.32, 22, 16), this.regenAuraMat);
    this.regenAura.scale.set(1.22, 0.80, 0.92);
    this.regenAura.position.set(-0.18, 0.02, 0);
    this.regenAura.visible = false;
    this.root.add(this.regenAura);
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      dormant: boolean;
      landed?: boolean;
      lunging: boolean;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    const targetYaw = state.dir >= 0 ? -0.18 : -Math.PI + 0.18;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 7);
    this.root.rotation.y = this.currentYaw;

    // Only clamp shut & glow when actually landed on a surface and regenerating!
    const isRegenerating = state.dormant && !!state.landed;
    this.regenAura.visible = isRegenerating;

    if (isRegenerating) {
      // Dormant & Regenerating: Elytra clamped shut, wings hidden, head & legs tucked on the surface
      this.elytronL.rotation.set(
        lerp(this.elytronL.rotation.x, 0, clamp01(dt * 9)),
        lerp(this.elytronL.rotation.y, 0, clamp01(dt * 9)),
        lerp(this.elytronL.rotation.z, 0, clamp01(dt * 9))
      );
      this.elytronR.rotation.set(
        lerp(this.elytronR.rotation.x, 0, clamp01(dt * 9)),
        lerp(this.elytronR.rotation.y, 0, clamp01(dt * 9)),
        lerp(this.elytronR.rotation.z, 0, clamp01(dt * 9))
      );

      this.wingL.visible = false;
      this.wingR.visible = false;

      this.headGroup.position.x = lerp(this.headGroup.position.x, 0.66, clamp01(dt * 8));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.32, clamp01(dt * 8));
      this.mandL.rotation.y = lerp(this.mandL.rotation.y, -0.22, clamp01(dt * 10));
      this.mandR.rotation.y = lerp(this.mandR.rotation.y, 0.22, clamp01(dt * 10));

      for (const leg of this.legs) {
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, -leg.side * 0.25, clamp01(dt * 8));
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, leg.side * 0.25, clamp01(dt * 8));
      }

      const healPulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
      this.shellMat.color.lerp(this.regenShellCol, clamp01(dt * 8));
      this.shellMat.emissive.setHex(0x10b981);
      this.shellMat.emissiveIntensity = 0.22 + healPulse * 0.30;
      this.regenAuraMat.opacity = 0.14 + healPulse * 0.12;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0, clamp01(dt * 6));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, clamp01(dt * 6));
    } else {
      // Flying / Attacking / Retreating to land: wings open & buzzing, no regeneration glow!
      this.elytronL.rotation.x = lerp(this.elytronL.rotation.x, -0.78, clamp01(dt * 11));
      this.elytronR.rotation.x = lerp(this.elytronR.rotation.x, 0.78, clamp01(dt * 11));
      this.elytronL.rotation.z = lerp(this.elytronL.rotation.z, 0.52, clamp01(dt * 11));
      this.elytronR.rotation.z = lerp(this.elytronR.rotation.z, 0.52, clamp01(dt * 11));
      this.elytronL.rotation.y = lerp(this.elytronL.rotation.y, 0.42, clamp01(dt * 11));
      this.elytronR.rotation.y = lerp(this.elytronR.rotation.y, -0.42, clamp01(dt * 11));

      this.wingL.visible = true;
      this.wingR.visible = true;
      const buzz = Math.sin(this.time * 48) * 0.55;
      this.wingL.rotation.x = 0.18 + buzz;
      this.wingR.rotation.x = -0.18 - buzz;

      this.headGroup.position.x = lerp(this.headGroup.position.x, 0.84, clamp01(dt * 10));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, state.lunging ? -0.10 : 0.04, clamp01(dt * 10));

      const snap = state.lunging ? 0.42 + Math.sin(this.time * 20) * 0.36 : 0.16 + Math.sin(this.time * 4) * 0.08;
      this.mandL.rotation.y = lerp(this.mandL.rotation.y, snap, clamp01(dt * 14));
      this.mandR.rotation.y = lerp(this.mandR.rotation.y, -snap, clamp01(dt * 14));

      for (const leg of this.legs) {
        const legWave = Math.sin(this.time * 8 + leg.idx * 1.4) * 0.14;
        leg.hip.rotation.x = lerp(leg.hip.rotation.x, legWave, clamp01(dt * 10));
        leg.knee.rotation.x = lerp(leg.knee.rotation.x, -legWave * 0.6, clamp01(dt * 10));
      }

      this.shellMat.color.lerp(this.attackShellCol, clamp01(dt * 8));
      this.shellMat.emissiveIntensity = 0.0;
      this.abdomenMat.emissiveIntensity = 0.0;
      // Pitch smoothly into dives/climbs and bank gently when turning
      const horiz = Math.max(55, Math.abs(state.vx));
      const flightPitch = Math.max(-0.55, Math.min(0.45, -Math.atan2(state.vy, horiz)));
      const targetPitch = flightPitch + (state.lunging ? -0.10 : -0.04);
      const bank = Math.max(-0.26, Math.min(0.26, diff * 0.35));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, targetPitch, clamp01(dt * 7));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, bank, clamp01(dt * 7));
    }
  }
}
