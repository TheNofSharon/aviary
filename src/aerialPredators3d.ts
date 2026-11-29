import * as THREE from 'three';

export type AerialPredatorKind = 'hawk' | 'bat' | 'crow' | 'bombardier' | 'wyvern' | 'drone';

export interface AerialPredatorSyncState {
  dir?: number;
  vx?: number;
  vy?: number;
  isDiving?: boolean;
  isAttacking?: boolean;
  dying?: boolean;
}

/**
 * Dedicated 3D Models for the 5 Aerial Predators:
 * - `hawk`: Fierce Red-Tailed Hawk with broad feathered wings, hooked raptor beak, heavy brow ridge, and striking talons.
 * - `bat`: Vampire Bat with scalloped leathery membrane wings, oversized sonar ears, glowing red eyes, and white fangs.
 * - `crow`: Sleek Jet-Black Thief Crow with iridescent purple-blue sheen, long spear beak, and bandit mask.
 * - `bombardier`: Armored Bombardier Beetle with open metallic elytra shells, buzzing translucent wings, and glowing chemical abdomen cannon.
 * - `wyvern`: Volcanic Apex Wyvern Dragon with horned dragon skull, fiery maw, colossal winged membranes, dorsal spines, and spiked tail.
 */
function colorizeGeo(
  g: THREE.BufferGeometry,
  fn: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => THREE.Color
) {
  const pos = g.getAttribute('position');
  const norm = g.getAttribute('normal');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = fn(
      pos.getX(i),
      pos.getY(i),
      pos.getZ(i),
      norm ? norm.getX(i) : 0,
      norm ? norm.getY(i) : 1,
      norm ? norm.getZ(i) : 0
    );
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function sstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class AerialPredator3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly subWingL = new THREE.Group();
  private readonly subWingR = new THREE.Group();
  private readonly tailGroup = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly jawGroup = new THREE.Group();
  private readonly extraFeature = new THREE.Group();
  private readonly rotors: THREE.Group[] = [];

  private readonly kind: AerialPredatorKind;
  private clock = Math.random() * 10;
  private curYaw = -0.22;
  private yawInit = false;

  constructor(kind: AerialPredatorKind) {
    this.kind = kind;
    this.group.add(this.root);
    this.root.add(this.bodyGroup);

    switch (kind) {
      case 'hawk':
        this.buildHawk();
        break;
      case 'bat':
        this.buildBat();
        break;
      case 'crow':
        this.buildCrow();
        break;
      case 'bombardier':
        this.buildBombardier();
        break;
      case 'wyvern':
        this.buildWyvern();
        break;
      case 'drone':
        this.buildDrone();
        break;
    }
  }

  private buildHawk() {
    const featherMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    });
    const cereMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, metalness: 0.04 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.35, metalness: 0.15 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.2, metalness: 0.1 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const C = (hex: number) => new THREE.Color(hex);
    const cUmber = C(0x4a2c16);
    const cDarkUmber = C(0x2d180a);
    const cRufous = C(0x8c3b19);
    const cCream = C(0xf4e8d1);
    const cBuff = C(0xe5cfa8);
    const cRedTail = C(0xb83814);
    const cTailBand = C(0x1f1108);

    // 1. Sleek, Lean, Athletic Hawk Torso (streamlined raptor taper, not fat!)
    const bodyGeo = new THREE.SphereGeometry(1, 20, 14);
    const bPos = bodyGeo.getAttribute('position');
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
      const u = (x + 1) * 0.5; // 0 = tail base (-X), 1 = chest/shoulders (+X)
      const chestBulge = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const width = 0.08 + 0.125 * chestBulge;
      const height = 0.075 + 0.135 * chestBulge;
      const keel = u > 0.5 && y < 0 ? -0.035 * Math.sin(((u - 0.5) / 0.5) * Math.PI) : 0;
      bPos.setXYZ(i, x * 0.58, y * height + keel, z * width);
    }
    bodyGeo.computeVertexNormals();
    colorizeGeo(bodyGeo, (x, y, z) => {
      const dorsal = sstep(-0.04, 0.09, y);
      const col = cCream.clone().lerp(cBuff, sstep(0.15, -0.25, x));
      // Iconic Red-Tailed Hawk belly-band of dark chestnut feather streaks!
      const bandMask = Math.exp(-Math.pow((x + 0.04) / 0.15, 2)) * (1 - dorsal);
      const streak = Math.pow(0.5 + 0.5 * Math.sin(z * 42 + x * 12), 2.5);
      col.lerp(cDarkUmber, bandMask * streak * 0.78);
      const mottle = 0.5 + 0.5 * Math.sin(x * 16 + z * 22);
      const backCol = cUmber.clone().lerp(cRufous, mottle * 0.35);
      return col.lerp(backCol, dorsal);
    });
    const torsoMesh = new THREE.Mesh(bodyGeo, featherMat);
    this.bodyGroup.add(torsoMesh);

    // 2. Sculpted Hawk Head & Neck Ruff (proportional to lean torso)
    this.headGroup.position.set(0.46, 0.11, 0);
    this.bodyGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(1, 28, 20);
    const hPos = headGeo.getAttribute('position');
    for (let i = 0; i < hPos.count; i++) {
      const x = hPos.getX(i), y = hPos.getY(i), z = hPos.getZ(i);
      const fwdTaper = x > 0 ? 1 - x * 0.28 : 1;
      const flatTop = y > 0.32 ? 0.32 + (y - 0.32) * 0.50 : y;
      hPos.setXYZ(i, x * 0.19, flatTop * 0.15, z * 0.14 * fwdTaper);
    }
    headGeo.computeVertexNormals();
    colorizeGeo(headGeo, (x, y, z) => {
      const crown = sstep(-0.03, 0.07, y);
      const throat = sstep(0.01, -0.08, y) * sstep(-0.04, 0.12, x);
      const col = cUmber.clone().lerp(cDarkUmber, crown * 0.7);
      const malar = Math.exp(-Math.pow((x - 0.05) / 0.06, 2)) * sstep(0.06, 0.11, Math.abs(z));
      col.lerp(cBuff, malar * 0.55);
      return col.lerp(cCream, throat * 0.85);
    });
    this.headGroup.add(new THREE.Mesh(headGeo, featherMat));

    // Fierce Sculpted Supraorbital Brow Ridges + Amber-Gold Eyes + Specular Catchlight
    for (const side of [-1, 1]) {
      const browGeo = new THREE.SphereGeometry(0.05, 12, 8);
      browGeo.scale(1.8, 0.38, 0.58);
      const brow = new THREE.Mesh(browGeo, new THREE.MeshStandardMaterial({ color: 0x3a200e, roughness: 0.88 }));
      brow.position.set(0.07, 0.048, side * 0.095);
      brow.rotation.z = -0.22;
      this.headGroup.add(brow);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), eyeMat);
      eye.position.set(0.075, 0.018, side * 0.098);
      this.headGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 10), pupilMat);
      pupil.position.set(0.098, 0.018, side * 0.112);
      this.headGroup.add(pupil);

      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), shineMat);
      shine.position.set(0.104, 0.030, side * 0.118);
      this.headGroup.add(shine);
    }

    // Hooked Raptor Beak (Sculpted Yellow Cere + Curved Black Hooked Culmen)
    const cereGeo = new THREE.SphereGeometry(0.056, 14, 12);
    cereGeo.scale(1.15, 0.90, 0.85);
    const cere = new THREE.Mesh(cereGeo, cereMat);
    cere.position.set(0.165, -0.005, 0);
    this.headGroup.add(cere);

    const beakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.175, 0.012, 0),
      new THREE.Vector3(0.255, 0.0, 0),
      new THREE.Vector3(0.30, -0.040, 0),
      new THREE.Vector3(0.312, -0.092, 0),
    ]);
    const beakGeo = new THREE.TubeGeometry(beakCurve, 12, 0.036, 8, false);
    const bkPos = beakGeo.getAttribute('position');
    for (let i = 0; i < bkPos.count; i++) {
      const bx = bkPos.getX(i);
      const t = Math.max(0, Math.min(1, (bx - 0.175) / 0.14));
      const taper = 1 - t * 0.85;
      const cy = -0.018 * t;
      bkPos.setY(i, cy + (bkPos.getY(i) - cy) * taper);
      bkPos.setZ(i, bkPos.getZ(i) * taper * 0.72);
    }
    beakGeo.computeVertexNormals();
    this.headGroup.add(new THREE.Mesh(beakGeo, beakMat));

    // 3. Broad, Sculpted Buteo Wings with Real 3D Volume & Layered Feathers
    for (const side of [-1, 1]) {
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(0.10, 0.08, side * 0.13);
      this.bodyGroup.add(wGroup);

      // Cambered Inner Wing with real 3D thickness (thick rounded leading edge, tapering trailing edge)
      const innerGeo = new THREE.SphereGeometry(1, 24, 16);
      const iPos = innerGeo.getAttribute('position');
      for (let i = 0; i < iPos.count; i++) {
        const x = iPos.getX(i), y = iPos.getY(i), z = iPos.getZ(i);
        const spanU = (z * side + 1) * 0.5; // 0 = root, 1 = wrist
        const sweepBack = -0.09 * spanU;
        const leadThick = 0.048 * (0.65 + 0.35 * (x + 1) * 0.5) * (1 - 0.25 * spanU);
        const camber = (1 - x * x) * 0.032;
        const chord = 0.23 * (1 - 0.14 * spanU);
        iPos.setXYZ(i, x * chord + sweepBack, y * leadThick + camber, z * 0.26);
      }
      innerGeo.computeVertexNormals();
      colorizeGeo(innerGeo, (x, y) => {
        const isTop = y > 0.015;
        const leadEdge = sstep(0.04, 0.16, x);
        if (isTop) {
          return cUmber.clone().lerp(cRufous, 0.25).lerp(cDarkUmber, leadEdge * 0.65);
        }
        const bar = Math.pow(0.5 + 0.5 * Math.sin(x * 38), 3);
        return cCream.clone().lerp(cUmber, bar * 0.42).lerp(cDarkUmber, leadEdge * 0.78);
      });
      const innerMesh = new THREE.Mesh(innerGeo, featherMat);
      innerMesh.position.set(-0.02, 0, side * 0.25);
      wGroup.add(innerMesh);

      // Outer Wing / Hand Section (connected seamlessly at wrist, with layered feather volume)
      const outerPivot = side < 0 ? this.subWingL : this.subWingR;
      outerPivot.position.set(-0.04, 0, side * 0.44);
      wGroup.add(outerPivot);

      const outerGeo = new THREE.SphereGeometry(1, 22, 14);
      const oPos = outerGeo.getAttribute('position');
      for (let i = 0; i < oPos.count; i++) {
        const x = oPos.getX(i), y = oPos.getY(i), z = oPos.getZ(i);
        const spanU = (z * side + 1) * 0.5;
        const sweepBack = -0.22 * spanU;
        const thick = 0.038 * (1 - 0.50 * spanU);
        const chord = 0.20 * (1 - 0.58 * spanU);
        oPos.setXYZ(i, x * chord + sweepBack, y * thick, z * 0.27);
      }
      outerGeo.computeVertexNormals();
      colorizeGeo(outerGeo, (x, y) => {
        const tip = sstep(-0.08, -0.24, x);
        const base = y > 0.01 ? cUmber.clone() : cBuff.clone().lerp(cUmber, 0.35);
        return base.lerp(cDarkUmber, tip * 0.85);
      });
      const outerMesh = new THREE.Mesh(outerGeo, featherMat);
      outerMesh.position.set(0.0, 0, side * 0.22);
      outerPivot.add(outerMesh);

      // 4 Seamless Tapered Primary Wingtip Feathers
      for (let f = 0; f < 4; f++) {
        const fGeo = new THREE.ConeGeometry(0.028, 0.26 - f * 0.022, 6);
        fGeo.rotateX(side * Math.PI * 0.5);
        fGeo.scale(1.15, 0.35, 1.0);
        colorizeGeo(fGeo, (_x, _y, z) => cUmber.clone().lerp(cDarkUmber, sstep(0.02, 0.12, Math.abs(z))));
        const fMesh = new THREE.Mesh(fGeo, featherMat);
        fMesh.position.set(-0.13 - f * 0.036, 0, side * (0.42 - f * 0.015));
        fMesh.rotation.y = side * (-0.28 - f * 0.09);
        outerPivot.add(fMesh);
      }
    }

    // 4. Iconic Broad Brick-Red Fanned Tail (7 overlapping sculpted feathers with dark subterminal band)
    this.tailGroup.position.set(-0.48, 0.02, 0);
    this.bodyGroup.add(this.tailGroup);
    for (let i = -3; i <= 3; i++) {
      const tGeo = new THREE.SphereGeometry(1, 14, 10);
      tGeo.scale(0.22, 0.012, 0.048);
      colorizeGeo(tGeo, (x) => {
        const band = Math.exp(-Math.pow((x + 0.15) / 0.026, 2));
        const tip = sstep(-0.18, -0.215, x);
        return cRedTail.clone().lerp(cTailBand, band * 0.85).lerp(cCream, tip * 0.75);
      });
      const tMesh = new THREE.Mesh(tGeo, featherMat);
      tMesh.position.set(-0.16, Math.abs(i) * 0.003, i * 0.042);
      tMesh.rotation.y = i * 0.12;
      this.tailGroup.add(tMesh);
    }

    // 5. Sleek Feathered Raptor Trousers + Yellow Scaled Legs + 4 Curved Black Talons
    for (const side of [-1, 1]) {
      const leg = side < 0 ? this.legL : this.legR;
      leg.position.set(0.04, -0.12, side * 0.09);
      this.bodyGroup.add(leg);

      const thighGeo = new THREE.SphereGeometry(1, 14, 12);
      thighGeo.scale(0.068, 0.095, 0.058);
      colorizeGeo(thighGeo, (_x, y) => cBuff.clone().lerp(cUmber, sstep(-0.03, 0.06, y) * 0.65));
      const thigh = new THREE.Mesh(thighGeo, featherMat);
      thigh.position.set(0, -0.04, 0);
      leg.add(thigh);

      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.12, 8), cereMat);
      shank.position.set(0.01, -0.11, 0);
      leg.add(shank);

      for (let c = -1; c <= 1; c++) {
        const clawGeo = new THREE.ConeGeometry(0.014, 0.08, 6);
        clawGeo.rotateZ(-Math.PI * 0.46);
        const claw = new THREE.Mesh(clawGeo, beakMat);
        claw.position.set(0.048, -0.17, c * 0.026);
        claw.rotation.y = c * -0.25;
        leg.add(claw);
      }
      const rearClawGeo = new THREE.ConeGeometry(0.014, 0.072, 6);
      rearClawGeo.rotateZ(Math.PI * 0.46);
      const rearClaw = new THREE.Mesh(rearClawGeo, beakMat);
      rearClaw.position.set(-0.038, -0.17, 0);
      leg.add(rearClaw);
    }
  }

  private buildBat() {
    const furMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
    });
    const membraneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.02,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff2e43,
      emissive: 0xdc2626,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    });
    const fangMat = new THREE.MeshStandardMaterial({ color: 0xfef9f0, roughness: 0.28 });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x1c1426, roughness: 0.42 });

    const furDark = new THREE.Color(0x27143d);
    const furMid = new THREE.Color(0x3e205e);
    const furBelly = new THREE.Color(0x634185);
    const skinEdge = new THREE.Color(0x160a26);
    const skinVein = new THREE.Color(0x3a1c5c);
    const earRose = new THREE.Color(0xb84a7c);
    const earDeep = new THREE.Color(0x6e2349);

    // 1. Sleek, muscular tapered bat torso
    const torsoGeo = new THREE.SphereGeometry(1, 22, 16);
    const tp = torsoGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      let x = tp.getX(i);
      let y = tp.getY(i);
      let z = tp.getZ(i);
      const t = (x + 1) * 0.5; // 0 = rear pelvis, 1 = front chest
      const profile = 0.52 + 0.48 * Math.sin(Math.pow(t, 0.72) * Math.PI);
      x *= 0.28;
      y = y * 0.155 * profile + (t > 0.55 ? 0.015 * (t - 0.55) : 0);
      z = z * 0.165 * profile;
      tp.setXYZ(i, x, y, z);
    }
    torsoGeo.computeVertexNormals();
    colorizeGeo(torsoGeo, (x, y) => {
      const bellyMix = sstep(-0.08, 0.06, -y) * sstep(-0.22, 0.12, x);
      const c = furDark.clone().lerp(furMid, sstep(-0.18, 0.16, x));
      return c.lerp(furBelly, bellyMix * 0.85);
    });
    this.bodyGroup.add(new THREE.Mesh(torsoGeo, furMat));

    // Shoulder fur ruff / collar
    const ruffGeo = new THREE.SphereGeometry(0.145, 16, 12);
    ruffGeo.scale(0.85, 0.82, 1.05);
    colorizeGeo(ruffGeo, (_x, y) => furMid.clone().lerp(furBelly, sstep(-0.08, 0.06, -y) * 0.5));
    const ruff = new THREE.Mesh(ruffGeo, furMat);
    ruff.position.set(0.14, 0.04, 0);
    this.bodyGroup.add(ruff);

    // 2. Sculpted Vampire Bat Head (pug snout, leaf nose, crimson eyes, fangs, sonar ears)
    this.headGroup.position.set(0.24, 0.09, 0);
    this.bodyGroup.add(this.headGroup);

    const skullGeo = new THREE.SphereGeometry(1, 20, 16);
    const sp = skullGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i);
      let y = sp.getY(i);
      let z = sp.getZ(i);
      // Slight snout projection forward (+x), wider cheeks (z)
      const snoutBoost = x > 0.2 ? (x - 0.2) * 0.25 : 0;
      x = x * 0.145 + snoutBoost * 0.12;
      y = y * (x > 0.06 ? 0.118 : 0.132);
      z = z * (x > 0.06 ? 0.125 : 0.145);
      sp.setXYZ(i, x, y, z);
    }
    skullGeo.computeVertexNormals();
    colorizeGeo(skullGeo, (x, y) => {
      const muzzle = sstep(0.04, 0.16, x);
      return furMid.clone().lerp(furDark, muzzle * 0.45 + sstep(-0.04, 0.1, y) * 0.3);
    });
    this.headGroup.add(new THREE.Mesh(skullGeo, furMat));

    // Upturned vampire leaf nose
    const noseGeo = new THREE.ConeGeometry(0.036, 0.075, 6);
    noseGeo.scale(0.65, 1.0, 1.0);
    colorizeGeo(noseGeo, (_x, y) => earDeep.clone().lerp(earRose, sstep(-0.03, 0.035, y)));
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0.16, 0.02, 0);
    nose.rotation.z = -0.32;
    this.headGroup.add(nose);

    // Dark open mouth cavity + twin curved white fangs + brow ridges + glowing eyes + sonar ears
    const mouthGeo = new THREE.SphereGeometry(0.055, 10, 8);
    mouthGeo.scale(0.8, 0.52, 1.15);
    const mouth = new THREE.Mesh(mouthGeo, clawMat);
    mouth.position.set(0.115, -0.045, 0);
    this.headGroup.add(mouth);

    for (const side of [-1, 1]) {
      // Glowing crimson eye
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), eyeMat);
      eye.position.set(0.105, 0.036, side * 0.086);
      this.headGroup.add(eye);

      // Tiny eye-shine glint
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), fangMat);
      glint.position.set(0.126, 0.046, side * 0.092);
      this.headGroup.add(glint);

      // Furred brow ridge over eye
      const browGeo = new THREE.CapsuleGeometry(0.014, 0.048, 4, 8);
      browGeo.rotateZ(Math.PI * 0.42);
      colorizeGeo(browGeo, () => furDark.clone());
      const brow = new THREE.Mesh(browGeo, furMat);
      brow.position.set(0.098, 0.062, side * 0.082);
      brow.rotation.y = side * -0.35;
      this.headGroup.add(brow);

      // Curved upper vampire fang
      const fangGeo = new THREE.ConeGeometry(0.013, 0.058, 7);
      const fang = new THREE.Mesh(fangGeo, fangMat);
      fang.rotation.x = Math.PI;
      fang.rotation.z = 0.14;
      fang.position.set(0.132, -0.052, side * 0.036);
      this.headGroup.add(fang);

      // Oversized sculpted sonar ear (outer fur shell + ridged rose inner ear)
      const earGroup = new THREE.Group();
      earGroup.position.set(-0.02, 0.105, side * 0.092);
      earGroup.rotation.x = side * 0.34;
      earGroup.rotation.z = -0.18;
      earGroup.rotation.y = side * -0.22;
      this.headGroup.add(earGroup);

      const outerEarGeo = new THREE.ConeGeometry(0.088, 0.25, 10);
      outerEarGeo.scale(0.55, 1.0, 1.05);
      colorizeGeo(outerEarGeo, (_x, y) => furDark.clone().lerp(furMid, sstep(-0.1, 0.12, y)));
      const outerEar = new THREE.Mesh(outerEarGeo, furMat);
      outerEar.position.y = 0.105;
      earGroup.add(outerEar);

      const innerEarGeo = new THREE.ConeGeometry(0.058, 0.195, 8);
      innerEarGeo.scale(0.45, 1.0, 0.92);
      colorizeGeo(innerEarGeo, (_x, y) => earDeep.clone().lerp(earRose, sstep(-0.08, 0.09, y)));
      const innerEar = new THREE.Mesh(innerEarGeo, skinMat);
      innerEar.position.set(0.018, 0.098, 0);
      earGroup.add(innerEar);
    }

    // 3. Articulated 2-Joint Scalloped Leathery Bat Wings
    for (const side of [-1, 1]) {
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(0.06, 0.06, side * 0.13);
      this.bodyGroup.add(wGroup);

      // Inner wing arm bone (shoulder -> wrist at (0.08, 0.02, side * 0.38))
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.03, 0.018, side * 0.19),
        new THREE.Vector3(0.08, 0.02, side * 0.38),
      ]);
      const armGeo = new THREE.TubeGeometry(armCurve, 10, 0.02, 8, false);
      colorizeGeo(armGeo, () => skinVein.clone());
      wGroup.add(new THREE.Mesh(armGeo, skinMat));

      // Thumb claw at the wrist
      const thumb = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.065, 6), clawMat);
      thumb.position.set(0.105, 0.042, side * 0.385);
      thumb.rotation.z = -0.55;
      wGroup.add(thumb);

      // Inner scalloped membrane (shoulder -> wrist -> trailing hip)
      const innerShape = new THREE.Shape();
      innerShape.moveTo(0.0, 0.0);
      innerShape.lineTo(0.08, 0.38);
      innerShape.quadraticCurveTo(-0.18, 0.28, -0.28, 0.02);
      innerShape.closePath();
      const innerMemGeo = new THREE.ShapeGeometry(innerShape, 10);
      innerMemGeo.rotateX(side * Math.PI * 0.5);
      const imp = innerMemGeo.attributes.position;
      for (let i = 0; i < imp.count; i++) {
        const vx = imp.getX(i);
        const vz = Math.abs(imp.getZ(i));
        // Subtle 3D airfoil billow
        imp.setY(i, Math.sin(Math.min(1, vz / 0.38) * Math.PI) * 0.022 + (vx < -0.08 ? -0.012 : 0));
      }
      innerMemGeo.computeVertexNormals();
      colorizeGeo(innerMemGeo, (x) => skinEdge.clone().lerp(skinVein, sstep(-0.26, 0.08, x)));
      wGroup.add(new THREE.Mesh(innerMemGeo, membraneMat));

      // Outer hand-wing pivot at wrist
      const outerPivot = side < 0 ? this.subWingL : this.subWingR;
      outerPivot.position.set(0.08, 0.02, side * 0.38);
      wGroup.add(outerPivot);

      // 3 radiating finger tips in local (x, span) coordinates
      const tips: [number, number][] = [
        [-0.02, 0.58], // Primary leading wingtip
        [-0.28, 0.44], // Mid finger tip
        [-0.42, 0.22], // Inner finger tip
      ];

      // Finger bones
      for (let f = 0; f < tips.length; f++) {
        const [tx, ty] = tips[f];
        const fCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(tx * 0.5, 0.015, side * ty * 0.52),
          new THREE.Vector3(tx, -0.01, side * ty),
        ]);
        const r = f === 0 ? 0.015 : 0.01;
        const fGeo = new THREE.TubeGeometry(fCurve, 8, r, 6, false);
        colorizeGeo(fGeo, () => skinVein.clone());
        outerPivot.add(new THREE.Mesh(fGeo, skinMat));
      }

      // Scalloped outer bat membrane stretched between the 3 fingers and back to inner wing
      const outerShape = new THREE.Shape();
      outerShape.moveTo(0, 0);
      outerShape.lineTo(tips[0][0], tips[0][1]);
      outerShape.quadraticCurveTo(-0.08, 0.44, tips[1][0], tips[1][1]);
      outerShape.quadraticCurveTo(-0.24, 0.26, tips[2][0], tips[2][1]);
      outerShape.quadraticCurveTo(-0.28, 0.08, -0.26, 0.0);
      outerShape.closePath();

      const outerMemGeo = new THREE.ShapeGeometry(outerShape, 12);
      outerMemGeo.rotateX(side * Math.PI * 0.5);
      const omp = outerMemGeo.attributes.position;
      for (let i = 0; i < omp.count; i++) {
        const vz = Math.abs(omp.getZ(i));
        omp.setY(i, Math.sin(Math.min(1, vz / 0.58) * Math.PI) * 0.026);
      }
      outerMemGeo.computeVertexNormals();
      colorizeGeo(outerMemGeo, (x, _y, z) => {
        const edgeDist = sstep(0.05, 0.55, Math.abs(z)) * 0.5 + sstep(0.0, -0.38, x) * 0.5;
        return skinVein.clone().lerp(skinEdge, edgeDist);
      });
      outerPivot.add(new THREE.Mesh(outerMemGeo, membraneMat));
    }

    // 4. Hind feet & small scalloped tail membrane (uropatagium)
    for (const side of [-1, 1]) {
      const leg = side < 0 ? this.legL : this.legR;
      leg.position.set(-0.23, -0.05, side * 0.075);
      this.bodyGroup.add(leg);
      const footGeo = new THREE.ConeGeometry(0.022, 0.11, 6);
      footGeo.rotateZ(Math.PI * 0.45);
      colorizeGeo(footGeo, () => skinVein.clone());
      const foot = new THREE.Mesh(footGeo, skinMat);
      foot.position.set(-0.04, -0.02, 0);
      leg.add(foot);
    }

    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, -0.075);
    tailShape.quadraticCurveTo(-0.08, 0, 0, 0.075);
    tailShape.lineTo(0.06, 0);
    tailShape.closePath();
    const tailMemGeo = new THREE.ShapeGeometry(tailShape, 8);
    tailMemGeo.rotateX(Math.PI * 0.5);
    colorizeGeo(tailMemGeo, () => skinEdge.clone());
    const tailMem = new THREE.Mesh(tailMemGeo, membraneMat);
    tailMem.position.set(-0.24, -0.04, 0);
    this.tailGroup.add(tailMem);
    this.bodyGroup.add(this.tailGroup);
  }

  private buildCrow() {
    const featherMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.08,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.12,
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      emissive: 0x713f12,
      emissiveIntensity: 0.25,
      roughness: 0.22,
    });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.12 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const crowBlack = new THREE.Color(0x10131a);
    const crowSlate = new THREE.Color(0x1e2433);
    const crowIndigo = new THREE.Color(0x272452);
    const crowTip = new THREE.Color(0x090b10);
    const billDark = new THREE.Color(0x18181b);
    const billHighlight = new THREE.Color(0x3f3f46);

    // 1. Sleek Corvid Torso
    const torsoGeo = new THREE.SphereGeometry(1, 24, 18);
    const tp = torsoGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      let x = tp.getX(i);
      let y = tp.getY(i);
      let z = tp.getZ(i);
      const t = (x + 1) * 0.5; // 0 = tail base, 1 = chest
      const profile = 0.42 + 0.58 * Math.sin(Math.pow(t, 0.65) * Math.PI);
      x *= 0.34;
      y = y * 0.165 * profile + (t > 0.55 ? 0.02 * (t - 0.55) : 0);
      z *= 0.155 * profile;
      tp.setXYZ(i, x, y, z);
    }
    torsoGeo.computeVertexNormals();
    colorizeGeo(torsoGeo, (x, y) => {
      const sheen = sstep(-0.02, 0.14, y) * sstep(-0.2, 0.2, x);
      return crowBlack.clone().lerp(crowIndigo, sheen * 0.65).lerp(crowSlate, sstep(-0.05, 0.12, -y) * 0.45);
    });
    this.bodyGroup.add(new THREE.Mesh(torsoGeo, featherMat));

    // 2. Corvid Head & Heavy Spear Bill
    this.headGroup.position.set(0.32, 0.12, 0);
    this.bodyGroup.add(this.headGroup);

    const skullGeo = new THREE.SphereGeometry(1, 20, 16);
    const sp = skullGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i);
      let y = sp.getY(i);
      let z = sp.getZ(i);
      const fwd = Math.max(0, x);
      x *= 0.155;
      y = y * (0.125 - fwd * 0.025) + (y > 0 ? -fwd * 0.015 : 0);
      z *= 0.12 - fwd * 0.025;
      sp.setXYZ(i, x, y, z);
    }
    skullGeo.computeVertexNormals();
    colorizeGeo(skullGeo, (_x, y) => crowBlack.clone().lerp(crowIndigo, sstep(0.0, 0.11, y) * 0.5));
    this.headGroup.add(new THREE.Mesh(skullGeo, featherMat));

    // Upper & Lower Corvid Spear Bill
    const upperBeakGeo = new THREE.ConeGeometry(0.038, 0.24, 10);
    upperBeakGeo.rotateZ(-Math.PI * 0.5);
    const ubp = upperBeakGeo.attributes.position;
    for (let i = 0; i < ubp.count; i++) {
      const vx = ubp.getX(i);
      const t = sstep(-0.12, 0.12, vx);
      ubp.setY(i, ubp.getY(i) * 0.78 - t * t * 0.022);
      ubp.setZ(i, ubp.getZ(i) * 0.72);
    }
    upperBeakGeo.computeVertexNormals();
    colorizeGeo(upperBeakGeo, (_x, y) => billDark.clone().lerp(billHighlight, sstep(-0.01, 0.028, y) * 0.6));
    const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
    upperBeak.position.set(0.22, 0.012, 0);
    this.headGroup.add(upperBeak);

    const lowerBeakGeo = new THREE.ConeGeometry(0.026, 0.20, 8);
    lowerBeakGeo.rotateZ(-Math.PI * 0.5);
    lowerBeakGeo.scale(1.0, 0.62, 0.7);
    colorizeGeo(lowerBeakGeo, () => billDark.clone());
    const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakMat);
    lowerBeak.position.set(0.20, -0.014, 0);
    this.headGroup.add(lowerBeak);

    // Keen Golden Crow Eyes + Dark Scowling Brow
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), irisMat);
      eye.position.set(0.09, 0.03, side * 0.095);
      this.headGroup.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), pupilMat);
      pupil.position.set(0.105, 0.03, side * 0.11);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), glintMat);
      glint.position.set(0.112, 0.04, side * 0.114);
      this.headGroup.add(glint);

      const browGeo = new THREE.CapsuleGeometry(0.012, 0.05, 4, 6);
      browGeo.rotateZ(Math.PI * 0.44);
      colorizeGeo(browGeo, () => crowTip.clone());
      const brow = new THREE.Mesh(browGeo, featherMat);
      brow.position.set(0.085, 0.056, side * 0.094);
      brow.rotation.y = side * -0.25;
      this.headGroup.add(brow);
    }

    // 3. 2-Joint Cambered Iridescent Crow Wings + Splayed Wingtip Primaries
    for (const side of [-1, 1]) {
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(0.06, 0.08, side * 0.13);
      this.bodyGroup.add(wGroup);

      const innerShape = new THREE.Shape();
      innerShape.moveTo(0.10, 0.0);
      innerShape.quadraticCurveTo(0.11, 0.22, 0.04, 0.44);
      innerShape.lineTo(-0.24, 0.40);
      innerShape.quadraticCurveTo(-0.24, 0.18, -0.18, 0.0);
      innerShape.closePath();

      const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
      innerGeo.rotateX(side * Math.PI * 0.5);
      const ip = innerGeo.attributes.position;
      for (let i = 0; i < ip.count; i++) {
        const vz = Math.abs(ip.getZ(i));
        ip.setY(i, ip.getY(i) + Math.sin(Math.min(1, vz / 0.44) * Math.PI) * 0.025);
      }
      innerGeo.computeVertexNormals();
      colorizeGeo(innerGeo, (_x, y, z) =>
        crowBlack.clone().lerp(crowIndigo, sstep(0.0, 0.03, y) * 0.75 + sstep(0.05, 0.4, Math.abs(z)) * 0.25)
      );
      wGroup.add(new THREE.Mesh(innerGeo, featherMat));

      // Outer hand-wing pivot
      const outerPivot = side < 0 ? this.subWingL : this.subWingR;
      outerPivot.position.set(-0.04, 0.0, side * 0.42);
      wGroup.add(outerPivot);

      const outerShape = new THREE.Shape();
      outerShape.moveTo(0.08, 0.0);
      outerShape.quadraticCurveTo(0.06, 0.20, -0.02, 0.36);
      outerShape.lineTo(-0.20, 0.28);
      outerShape.quadraticCurveTo(-0.22, 0.12, -0.20, 0.0);
      outerShape.closePath();

      const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      outerGeo.rotateX(side * Math.PI * 0.5);
      outerGeo.computeVertexNormals();
      colorizeGeo(outerGeo, (x, _y, z) =>
        crowIndigo.clone().lerp(crowTip, sstep(0.05, 0.34, Math.abs(z)) * 0.7 + sstep(0.0, -0.18, x) * 0.3)
      );
      outerPivot.add(new THREE.Mesh(outerGeo, featherMat));

      // Splayed corvid primary wingtip feathers
      for (let f = 0; f < 4; f++) {
        const len = 0.21 - f * 0.024;
        const pGeo = new THREE.ConeGeometry(0.032, len, 6);
        pGeo.rotateX(side * Math.PI * 0.5);
        pGeo.scale(1.15, 0.34, 1.0);
        colorizeGeo(pGeo, () => crowTip.clone());
        const pMesh = new THREE.Mesh(pGeo, featherMat);
        pMesh.position.set(-0.015 - f * 0.046, 0, side * (0.26 + len * 0.28 - f * 0.022));
        pMesh.rotation.y = side * (-0.08 - f * 0.14);
        outerPivot.add(pMesh);
      }
    }

    // 4. Wedge-Shaped Corvid Tail
    this.tailGroup.position.set(-0.30, 0.02, 0);
    this.bodyGroup.add(this.tailGroup);
    for (let i = -2; i <= 2; i++) {
      const tLen = 0.34 - Math.abs(i) * 0.035;
      const tGeo = new THREE.SphereGeometry(tLen * 0.52, 10, 8);
      tGeo.scale(1.0, 0.08, 0.22);
      colorizeGeo(tGeo, () => crowBlack.clone().lerp(crowIndigo, 0.35));
      const tMesh = new THREE.Mesh(tGeo, featherMat);
      tMesh.position.set(-tLen * 0.45, 0, i * 0.036);
      tMesh.rotation.y = i * 0.10;
      this.tailGroup.add(tMesh);
    }

    // 5. Tucked Corvid Feet
    for (const side of [-1, 1]) {
      const leg = side < 0 ? this.legL : this.legR;
      leg.position.set(-0.06, -0.12, side * 0.07);
      this.bodyGroup.add(leg);
      const footGeo = new THREE.ConeGeometry(0.018, 0.11, 6);
      footGeo.rotateZ(Math.PI * 0.46);
      colorizeGeo(footGeo, () => billDark.clone());
      const foot = new THREE.Mesh(footGeo, beakMat);
      foot.position.set(-0.05, -0.02, 0);
      leg.add(foot);
    }
  }

  private buildBombardier() {
    const carapaceMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.18,
    });
    const elytraMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.24,
      side: THREE.DoubleSide,
    });
    const wingMembraneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.64,
      roughness: 0.22,
      side: THREE.DoubleSide,
    });
    const cannonGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });

    const navyDark = new THREE.Color(0x182032);
    const navyMid = new THREE.Color(0x2b3957);
    const copperWarm = new THREE.Color(0xd97724);
    const copperDark = new THREE.Color(0x8c3b0e);
    const wingAmber = new THREE.Color(0xfde68a);
    const wingRoot = new THREE.Color(0xd97706);
    const glowOrange = new THREE.Color(0xf97316);

    // 1. Flattened Shield-Shaped Pronotum (Thorax)
    const thoraxGeo = new THREE.SphereGeometry(1, 20, 14);
    const tp = thoraxGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      let x = tp.getX(i);
      let y = tp.getY(i);
      let z = tp.getZ(i);
      const t = (x + 1) * 0.5;
      const wProfile = 0.76 + 0.24 * Math.sin(t * Math.PI);
      x *= 0.175;
      y = y * 0.112 + (y > 0 ? 0.015 * (1 - Math.abs(z)) : 0.01);
      z *= 0.175 * wProfile;
      tp.setXYZ(i, x, y, z);
    }
    thoraxGeo.computeVertexNormals();
    colorizeGeo(thoraxGeo, (_x, y, z) => {
      const rim = sstep(0.10, 0.17, Math.abs(z));
      return copperWarm.clone().lerp(copperDark, rim * 0.75 + sstep(0.04, -0.09, y) * 0.4);
    });
    const thorax = new THREE.Mesh(thoraxGeo, carapaceMat);
    thorax.position.set(0.16, 0.02, 0);
    this.bodyGroup.add(thorax);

    // 2. Sculpted Segmented Chemical Abdomen
    const abdGeo = new THREE.SphereGeometry(1, 22, 16);
    const ap = abdGeo.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      let x = ap.getX(i);
      let y = ap.getY(i);
      let z = ap.getZ(i);
      const t = (x + 1) * 0.5;
      const taper = 0.52 + 0.48 * Math.sin(Math.pow(t, 0.65) * Math.PI);
      x *= 0.30;
      y = y * 0.165 * taper;
      z *= 0.215 * taper;
      ap.setXYZ(i, x, y, z);
    }
    abdGeo.computeVertexNormals();
    colorizeGeo(abdGeo, (x, y) => {
      const band = Math.sin(x * 28) * 0.5 + 0.5;
      const base = navyDark.clone().lerp(navyMid, band * 0.55 + sstep(-0.08, 0.12, y) * 0.35);
      const rearHeat = sstep(-0.14, -0.28, x);
      return base.lerp(glowOrange, rearHeat * 0.65);
    });
    const abdomen = new THREE.Mesh(abdGeo, carapaceMat);
    abdomen.position.set(-0.16, -0.02, 0);
    this.bodyGroup.add(abdomen);

    // 3. Rear Chemical Artillery Nozzle + Pulsing Core
    this.tailGroup.position.set(-0.43, -0.03, 0);
    this.bodyGroup.add(this.tailGroup);

    const collarGeo = new THREE.CylinderGeometry(0.052, 0.082, 0.11, 12);
    collarGeo.rotateZ(Math.PI * 0.5);
    colorizeGeo(collarGeo, () => copperDark.clone());
    this.tailGroup.add(new THREE.Mesh(collarGeo, carapaceMat));

    const bombOrb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), cannonGlowMat);
    bombOrb.position.set(-0.055, 0, 0);
    this.extraFeature.add(bombOrb);
    this.tailGroup.add(this.extraFeature);

    // 4. Sculpted Beetle Head, Compound Eyes, Sharp Curved Mandibles & Antennae
    this.headGroup.position.set(0.33, 0.01, 0);
    this.bodyGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(1, 16, 12);
    headGeo.scale(0.125, 0.095, 0.128);
    colorizeGeo(headGeo, (_x, y) => navyDark.clone().lerp(copperDark, sstep(-0.05, 0.08, y) * 0.45));
    this.headGroup.add(new THREE.Mesh(headGeo, carapaceMat));

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), eyeMat);
      eye.position.set(0.06, 0.028, side * 0.098);
      this.headGroup.add(eye);

      // Sharp, tapering curved mandible pincer (base + pointed tip)
      const mandGroup = new THREE.Group();
      mandGroup.position.set(0.09, -0.022, side * 0.068);
      mandGroup.rotation.y = side * -0.22;
      this.headGroup.add(mandGroup);

      const mandBaseGeo = new THREE.ConeGeometry(0.022, 0.11, 7);
      mandBaseGeo.rotateZ(-Math.PI * 0.5);
      colorizeGeo(mandBaseGeo, () => copperDark.clone().lerp(copperWarm, 0.5));
      const mandBase = new THREE.Mesh(mandBaseGeo, carapaceMat);
      mandBase.position.set(0.045, 0, 0);
      mandGroup.add(mandBase);

      const mandTipGeo = new THREE.ConeGeometry(0.014, 0.085, 6);
      mandTipGeo.rotateZ(-Math.PI * 0.5);
      colorizeGeo(mandTipGeo, () => copperWarm.clone());
      const mandTip = new THREE.Mesh(mandTipGeo, carapaceMat);
      mandTip.position.set(0.105, 0, side * -0.026);
      mandTip.rotation.y = side * 0.65;
      mandGroup.add(mandTip);

      // Swept-back segmented antenna
      const antCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.032, side * 0.052),
        new THREE.Vector3(0.17, 0.085, side * 0.13),
        new THREE.Vector3(0.11, 0.125, side * 0.23),
      ]);
      const antGeo = new THREE.TubeGeometry(antCurve, 10, 0.007, 5, false);
      colorizeGeo(antGeo, () => copperDark.clone());
      this.headGroup.add(new THREE.Mesh(antGeo, carapaceMat));
    }

    // 5. Raised Sleek Beetle Elytra (hinged behind pronotum, angled forward-up clear of hindwings)
    for (const side of [-1, 1]) {
      const elytraGroup = side < 0 ? this.subWingL : this.subWingR;
      // Hinge right behind the pronotum on the dorsal midline
      elytraGroup.position.set(0.06, 0.105, side * 0.065);
      this.bodyGroup.add(elytraGroup);

      const shellGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
      shellGeo.scale(0.26, 0.065, 0.115);
      colorizeGeo(shellGeo, (x, _y, z) => {
        const edge = sstep(0.05, 0.11, Math.abs(z)) + sstep(0.15, 0.25, Math.abs(x));
        return navyMid.clone().lerp(copperWarm, Math.min(1, edge * 0.72));
      });
      const shell = new THREE.Mesh(shellGeo, elytraMat);
      // Lift forward-up-and-outward above the pronotum, clear of the hindwings behind
      shell.position.set(-0.04, 0.14, side * 0.11);
      shell.rotation.z = -0.82;
      shell.rotation.x = side * -0.52;
      shell.rotation.y = side * 0.22;
      elytraGroup.add(shell);

      // Veined Translucent Flight Hindwing (positioned cleanly behind elytra)
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(-0.06, 0.085, side * 0.14);
      this.bodyGroup.add(wGroup);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0.02, 0.0);
      wingShape.quadraticCurveTo(0.08, 0.28, 0.0, 0.62);
      wingShape.quadraticCurveTo(-0.14, 0.64, -0.24, 0.42);
      wingShape.quadraticCurveTo(-0.28, 0.18, -0.15, 0.0);
      wingShape.closePath();

      const wingGeo = new THREE.ShapeGeometry(wingShape, 12);
      wingGeo.rotateX(side * Math.PI * 0.5);
      const wp = wingGeo.attributes.position;
      for (let i = 0; i < wp.count; i++) {
        const vz = Math.abs(wp.getZ(i));
        wp.setY(i, Math.sin(Math.min(1, vz / 0.62) * Math.PI) * 0.022);
      }
      wingGeo.computeVertexNormals();
      colorizeGeo(wingGeo, (_x, _y, z) =>
        wingRoot.clone().lerp(wingAmber, sstep(0.06, 0.56, Math.abs(z)))
      );
      wGroup.add(new THREE.Mesh(wingGeo, wingMembraneMat));

      const sparCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.004, 0),
        new THREE.Vector3(0.04, 0.018, side * 0.28),
        new THREE.Vector3(0.0, 0.008, side * 0.58),
      ]);
      const sparGeo = new THREE.TubeGeometry(sparCurve, 8, 0.009, 5, false);
      colorizeGeo(sparGeo, () => copperDark.clone());
      wGroup.add(new THREE.Mesh(sparGeo, carapaceMat));
    }

    // 6. 6 Jointed Insect Legs (firmly socketed into the underside of the thorax/abdomen)
    for (const side of [-1, 1]) {
      const legGroup = side < 0 ? this.legL : this.legR;
      legGroup.position.set(0.05, -0.06, side * 0.11);
      this.bodyGroup.add(legGroup);
      const legAnchors = [0.14, 0.02, -0.11];
      for (let l = 0; l < 3; l++) {
        const ax = legAnchors[l];
        const coxaGeo = new THREE.SphereGeometry(0.022, 6, 6);
        colorizeGeo(coxaGeo, () => copperDark.clone());
        const coxa = new THREE.Mesh(coxaGeo, carapaceMat);
        coxa.position.set(ax, 0, 0);
        legGroup.add(coxa);

        const legCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ax, 0, 0),
          new THREE.Vector3(ax - 0.02, -0.04, side * 0.085),
          new THREE.Vector3(ax - 0.085, -0.12, side * 0.055),
        ]);
        const legGeo = new THREE.TubeGeometry(legCurve, 6, 0.013, 5, false);
        colorizeGeo(legGeo, () => copperDark.clone().lerp(copperWarm, 0.35));
        legGroup.add(new THREE.Mesh(legGeo, carapaceMat));
      }
    }
  }

  private buildWyvern() {
    // Giant Asian Hornet (replaces Wyvern predator)
    const chitinMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.14,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      roughness: 0.2,
      side: THREE.DoubleSide,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.18,
      metalness: 0.3,
    });
    const stingerMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.28,
      metalness: 0.35,
    });

    const amberGold = new THREE.Color(0xf59e0b);
    const amberBright = new THREE.Color(0xfbbf24);
    const orangeHead = new THREE.Color(0xd97706);
    const jetBlack = new THREE.Color(0x14161f);
    const mahogany = new THREE.Color(0x3b170e);
    const wingTip = new THREE.Color(0xfef3c7);
    const wingBase = new THREE.Color(0xb45309);

    // 1. Armored Wasp Thorax
    const thoraxGeo = new THREE.SphereGeometry(1, 20, 14);
    const tp = thoraxGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      let x = tp.getX(i);
      let y = tp.getY(i);
      let z = tp.getZ(i);
      x *= 0.23;
      y *= 0.19;
      z *= 0.18;
      tp.setXYZ(i, x, y, z);
    }
    thoraxGeo.computeVertexNormals();
    colorizeGeo(thoraxGeo, (x, y) =>
      jetBlack.clone().lerp(mahogany, sstep(-0.1, 0.15, y) * 0.65 + sstep(0.05, 0.22, x) * 0.35)
    );
    const thorax = new THREE.Mesh(thoraxGeo, chitinMat);
    thorax.position.set(0.14, 0.04, 0);
    this.bodyGroup.add(thorax);

    // Narrow Wasp Waist (Petiole) connecting thorax & abdomen
    const waistCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.02, 0),
      new THREE.Vector3(-0.14, 0.01, 0),
    ]);
    const waistGeo = new THREE.TubeGeometry(waistCurve, 6, 0.045, 8, false);
    colorizeGeo(waistGeo, () => jetBlack.clone());
    this.bodyGroup.add(new THREE.Mesh(waistGeo, chitinMat));

    // 2. Tapered Striped Hornet Abdomen (Gaster) + Sharp Stinger in tailGroup
    this.tailGroup.position.set(-0.13, 0.01, 0);
    this.bodyGroup.add(this.tailGroup);

    const abdGeo = new THREE.SphereGeometry(1, 24, 16);
    const ap = abdGeo.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      let x = ap.getX(i);
      let y = ap.getY(i);
      let z = ap.getZ(i);
      const t = (x + 1) * 0.5; // 0 = rear stinger end, 1 = petiole end
      const taper = t < 0.5 ? Math.pow(t * 2, 0.68) : Math.sin(t * Math.PI);
      const r = 0.25 + 0.75 * taper;
      x *= 0.38;
      y *= 0.22 * r;
      z *= 0.22 * r;
      ap.setXYZ(i, x, y, z);
    }
    abdGeo.computeVertexNormals();
    colorizeGeo(abdGeo, (x) => {
      // Crisp alternating hornet warning bands
      const bandPhase = Math.sin((x + 0.36) * 26);
      const isAmber = bandPhase > 0.05 && x > -0.32;
      return isAmber ? amberGold.clone().lerp(amberBright, sstep(0.05, 0.9, bandPhase) * 0.6) : jetBlack.clone();
    });
    const abdomen = new THREE.Mesh(abdGeo, chitinMat);
    abdomen.position.set(-0.34, -0.02, 0);
    abdomen.rotation.z = 0.14;
    this.tailGroup.add(abdomen);

    // Sharp Curved Stinger
    const stingerGeo = new THREE.ConeGeometry(0.026, 0.18, 8);
    stingerGeo.rotateZ(Math.PI * 0.5);
    const stinger = new THREE.Mesh(stingerGeo, stingerMat);
    stinger.position.set(-0.74, -0.075, 0);
    stinger.rotation.z = 0.18;
    this.tailGroup.add(stinger);

    // 3. Sculpted Amber Hornet Head, Compound Eyes, Mandibles & Elbowed Antennae
    this.headGroup.position.set(0.39, 0.03, 0);
    this.bodyGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(1, 18, 14);
    headGeo.scale(0.125, 0.14, 0.155);
    colorizeGeo(headGeo, (_x, y) => orangeHead.clone().lerp(amberBright, sstep(-0.08, 0.1, y) * 0.55));
    this.headGroup.add(new THREE.Mesh(headGeo, chitinMat));

    for (const side of [-1, 1]) {
      // Large kidney-shaped dark compound eye
      const eyeGeo = new THREE.SphereGeometry(0.068, 12, 10);
      eyeGeo.scale(0.85, 1.25, 0.65);
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.045, 0.02, side * 0.118);
      eye.rotation.z = 0.18;
      this.headGroup.add(eye);

      // Sharp hornet mandible
      const mandGeo = new THREE.ConeGeometry(0.024, 0.10, 6);
      mandGeo.rotateZ(-Math.PI * 0.68);
      colorizeGeo(mandGeo, () => mahogany.clone());
      const mand = new THREE.Mesh(mandGeo, chitinMat);
      mand.position.set(0.085, -0.09, side * 0.045);
      mand.rotation.y = side * -0.35;
      this.headGroup.add(mand);

      // Elbowed segmented antenna
      const antCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.05, side * 0.04),
        new THREE.Vector3(0.20, 0.11, side * 0.08),
        new THREE.Vector3(0.28, 0.04, side * 0.16),
      ]);
      const antGeo = new THREE.TubeGeometry(antCurve, 10, 0.009, 5, false);
      colorizeGeo(antGeo, () => jetBlack.clone());
      this.headGroup.add(new THREE.Mesh(antGeo, chitinMat));
    }

    // 4. Four Translucent Veined Hornet Wings (Forewing + Hindwing per side)
    for (const side of [-1, 1]) {
      const wGroup = side < 0 ? this.wingL : this.wingR;
      wGroup.position.set(0.14, 0.17, side * 0.12);
      this.bodyGroup.add(wGroup);

      // Forewing
      const foreShape = new THREE.Shape();
      foreShape.moveTo(0.04, 0.0);
      foreShape.quadraticCurveTo(0.14, 0.42, 0.02, 0.88);
      foreShape.quadraticCurveTo(-0.14, 0.86, -0.22, 0.52);
      foreShape.quadraticCurveTo(-0.20, 0.18, -0.08, 0.0);
      foreShape.closePath();

      const foreGeo = new THREE.ShapeGeometry(foreShape, 12);
      foreGeo.rotateX(side * Math.PI * 0.5);
      const fp = foreGeo.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const vz = Math.abs(fp.getZ(i));
        fp.setY(i, Math.sin(Math.min(1, vz / 0.88) * Math.PI) * 0.024);
      }
      foreGeo.computeVertexNormals();
      colorizeGeo(foreGeo, (_x, _y, z) =>
        wingBase.clone().lerp(wingTip, sstep(0.05, 0.82, Math.abs(z)))
      );
      wGroup.add(new THREE.Mesh(foreGeo, wingMat));

      // Leading chitin spar
      const sparCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.04, 0.005, 0),
        new THREE.Vector3(0.08, 0.022, side * 0.44),
        new THREE.Vector3(0.02, 0.008, side * 0.85),
      ]);
      const sparGeo = new THREE.TubeGeometry(sparCurve, 8, 0.011, 5, false);
      colorizeGeo(sparGeo, () => mahogany.clone());
      wGroup.add(new THREE.Mesh(sparGeo, chitinMat));

      // Smaller Hindwing tucked slightly behind forewing
      const hindShape = new THREE.Shape();
      hindShape.moveTo(-0.04, 0.0);
      hindShape.quadraticCurveTo(-0.02, 0.28, -0.10, 0.54);
      hindShape.quadraticCurveTo(-0.22, 0.50, -0.24, 0.24);
      hindShape.quadraticCurveTo(-0.18, 0.06, -0.10, 0.0);
      hindShape.closePath();

      const hindGeo = new THREE.ShapeGeometry(hindShape, 10);
      hindGeo.rotateX(side * Math.PI * 0.5);
      colorizeGeo(hindGeo, (_x, _y, z) =>
        wingBase.clone().lerp(wingTip, sstep(0.04, 0.50, Math.abs(z)))
      );
      const hindMesh = new THREE.Mesh(hindGeo, wingMat);
      hindMesh.position.y = -0.012;
      wGroup.add(hindMesh);
    }

    // 5. 6 Socketed Jointed Hornet Legs (black femora + amber tibiae)
    for (const side of [-1, 1]) {
      const legGroup = side < 0 ? this.legL : this.legR;
      legGroup.position.set(0.14, -0.07, side * 0.12);
      this.bodyGroup.add(legGroup);
      const anchors = [0.10, 0.0, -0.10];
      for (let l = 0; l < 3; l++) {
        const ax = anchors[l];
        const coxaGeo = new THREE.SphereGeometry(0.022, 6, 6);
        colorizeGeo(coxaGeo, () => jetBlack.clone());
        const coxa = new THREE.Mesh(coxaGeo, chitinMat);
        coxa.position.set(ax, 0, 0);
        legGroup.add(coxa);

        const legCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ax, 0, 0),
          new THREE.Vector3(ax - 0.02, -0.07, side * 0.11),
          new THREE.Vector3(ax - 0.11, -0.20, side * 0.07),
        ]);
        const legGeo = new THREE.TubeGeometry(legCurve, 6, 0.014, 5, false);
        colorizeGeo(legGeo, (_x, y) => jetBlack.clone().lerp(amberGold, sstep(-0.04, -0.18, y)));
        legGroup.add(new THREE.Mesh(legGeo, chitinMat));
      }
    }
  }

  private buildDrone() {
    const hullMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.65,
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.42,
      metalness: 0.72,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.4,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.08,
      metalness: 0.2,
    });
    const rotorMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.55,
    });

    const gunmetal = new THREE.Color(0x334155);
    const slateDark = new THREE.Color(0x1e293b);
    const armorLight = new THREE.Color(0x64748b);

    // Sculpted tactical drone fuselage
    const hullGeo = new THREE.SphereGeometry(0.24, 20, 14);
    hullGeo.scale(1.38, 0.52, 0.88);
    colorizeGeo(hullGeo, (x, y) => {
      const c = y > 0.02 ? gunmetal.clone().lerp(armorLight, sstep(0.02, 0.12, y) * 0.45) : slateDark.clone();
      if (x > 0.14 && Math.abs(y) < 0.06) c.lerp(new THREE.Color(0xef4444), 0.35);
      return c;
    });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.castShadow = true;
    this.bodyGroup.add(hull);

    // Dorsal sensor fin + rear stabilizer
    const finGeo = new THREE.BoxGeometry(0.24, 0.08, 0.04);
    const fin = new THREE.Mesh(finGeo, darkMetal);
    fin.position.set(-0.12, 0.12, 0);
    fin.rotation.z = 0.25;
    this.bodyGroup.add(fin);

    // Front armored visor & glowing crimson cyclops targeting optic
    const visorGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.09, 14);
    visorGeo.rotateZ(Math.PI / 2);
    const visor = new THREE.Mesh(visorGeo, darkMetal);
    visor.position.set(0.29, -0.01, 0);
    this.bodyGroup.add(visor);

    const optic = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), eyeMat);
    optic.scale.set(0.7, 1.0, 1.0);
    optic.position.set(0.325, -0.01, 0);
    this.bodyGroup.add(optic);

    // Twin under-slung homing missile launcher pods with visible red-tipped missiles
    for (const side of [-1, 1]) {
      const podGroup = new THREE.Group();
      podGroup.position.set(0.04, -0.14, side * 0.18);
      this.bodyGroup.add(podGroup);

      const podGeo = new THREE.CylinderGeometry(0.048, 0.052, 0.28, 12);
      podGeo.rotateZ(Math.PI / 2);
      const pod = new THREE.Mesh(podGeo, darkMetal);
      podGroup.add(pod);

      const missileBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10),
        rotorMat
      );
      missileBody.rotation.z = Math.PI / 2;
      missileBody.position.set(0.14, 0, 0);
      podGroup.add(missileBody);

      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.075, 10), accentMat);
      warhead.rotation.z = -Math.PI / 2;
      warhead.position.set(0.24, 0, 0);
      podGroup.add(warhead);
    }

    // 4 Swept Quad-Rotor Arms with Ducted Rings & Spinning Blades
    const armConfigs = [
      { x: 0.18, z: 0.34 },
      { x: 0.18, z: -0.34 },
      { x: -0.20, z: 0.32 },
      { x: -0.20, z: -0.32 },
    ];
    const up = new THREE.Vector3(0, 1, 0);
    for (const cfg of armConfigs) {
      const end = new THREE.Vector3(cfg.x, 0.09, cfg.z);
      const start = new THREE.Vector3(cfg.x * 0.25, 0.02, Math.sign(cfg.z) * 0.12);
      const dir = end.clone().sub(start);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, dir.length(), 8), darkMetal);
      arm.position.copy(start).addScaledVector(dir, 0.5);
      arm.quaternion.setFromUnitVectors(up, dir.clone().normalize());
      this.bodyGroup.add(arm);

      // Ducted shroud ring
      const duct = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.016, 8, 18), darkMetal);
      duct.rotation.x = Math.PI / 2;
      duct.position.copy(end);
      this.bodyGroup.add(duct);

      // Motor hub + spinning twin-blade rotor
      const rotor = new THREE.Group();
      rotor.position.copy(end);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 8), accentMat);
      rotor.add(hub);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.026), rotorMat);
      rotor.add(blade);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.22), rotorMat);
      rotor.add(blade2);
      this.bodyGroup.add(rotor);
      this.rotors.push(rotor);
    }
  }

  syncFromGame(state: AerialPredatorSyncState, dt: number) {
    this.clock += dt;
    const t = this.clock;
    const dir = (state.dir ?? 1) >= 0 ? 1 : -1;
    const vx = state.vx ?? 0;
    const vy = state.vy ?? 0;
    const isDiving = !!state.isDiving;

    // Smoothly turn yaw between right (-0.22) and left (-PI + 0.22) through -PI/2 (camera-facing) so it never snaps or turns its back!
    const targetYaw = dir >= 0 ? -0.22 : -Math.PI + 0.22;
    if (!this.yawInit) {
      this.curYaw = targetYaw;
      this.yawInit = true;
    } else {
      this.curYaw = THREE.MathUtils.lerp(this.curYaw, targetYaw, Math.min(1, dt * 8.0));
    }
    this.root.rotation.y = this.curYaw;

    // Flight pitch from vertical velocity
    const pitch = THREE.MathUtils.clamp((-vy / 260) * 0.45, -0.55, 0.55);
    this.bodyGroup.rotation.z = pitch;

    if (this.kind === 'drone') {
      for (let i = 0; i < this.rotors.length; i++) {
        this.rotors[i].rotation.y += dt * (i % 2 === 0 ? 38 : -38);
      }
      this.bodyGroup.position.y = Math.sin(t * 5.2) * 0.04;
      this.bodyGroup.rotation.x = Math.sin(t * 2.3) * 0.06;
      return;
    }

    if (this.kind === 'bombardier') {
      // High-frequency insect wing buzz!
      const buzz = Math.sin(t * 58) * 0.75;
      this.wingL.rotation.x = 0.25 + buzz;
      this.wingR.rotation.x = -0.25 - buzz;
      // Abdomen cannon pulse & recoil
      const pulse = 1.0 + Math.sin(t * 14) * 0.18;
      this.extraFeature.scale.setScalar(pulse);
      this.tailGroup.rotation.z = Math.sin(t * 10) * 0.15;
      this.legL.rotation.z = Math.sin(t * 12) * 0.15;
      this.legR.rotation.z = -Math.sin(t * 12) * 0.15;
      return;
    }

    const flapSpeed =
      this.kind === 'bat' ? 18 : this.kind === 'crow' ? 14 : this.kind === 'wyvern' ? 8.5 : 11;
    const flapAmp = isDiving ? 0.22 : this.kind === 'bat' ? 0.85 : 0.72;
    const flap = Math.sin(t * flapSpeed) * flapAmp;

    this.wingL.rotation.x = flap;
    this.wingR.rotation.x = -flap;
    this.bodyGroup.position.y = Math.cos(t * flapSpeed) * -0.05;

    if (this.kind === 'hawk') {
      // Natural raptor flight: 3 strong wingbeats alternating with a brief soaring glide!
      const glideCycle = Math.sin(t * 1.45);
      const flapMult = isDiving ? 0.25 : glideCycle > 0.45 ? 0.14 : 1.0;
      const stroke = Math.sin(t * 10.5);
      const hawkFlap = stroke * 0.88 * flapMult;
      this.wingL.rotation.x = hawkFlap;
      this.wingR.rotation.x = -hawkFlap;
      this.bodyGroup.position.y = Math.cos(t * 10.5) * -0.05 * flapMult;

      if (isDiving) {
        this.wingL.rotation.y = -0.45;
        this.wingR.rotation.y = 0.45;
        this.subWingL.rotation.y = -0.28;
        this.subWingR.rotation.y = 0.28;
        this.subWingL.rotation.x = -0.20;
        this.subWingR.rotation.x = 0.20;
      } else {
        this.wingL.rotation.y = -0.06;
        this.wingR.rotation.y = 0.06;
        // Gentle, natural trailing wrist flex (in-phase with wingbeat)
        const wristFlex = Math.sin(t * 10.5 - 0.55) * 0.26 * flapMult;
        this.subWingL.rotation.x = wristFlex;
        this.subWingR.rotation.x = -wristFlex;
        this.subWingL.rotation.y = -0.06;
        this.subWingR.rotation.y = 0.06;
      }
      this.headGroup.rotation.y = isDiving ? 0 : Math.sin(t * 2.5) * 0.22;
      this.headGroup.rotation.z = -pitch * 0.45;
      const strikeAngle = isDiving ? 0.68 : -0.48;
      this.legL.rotation.z = strikeAngle;
      this.legR.rotation.z = strikeAngle;
      this.tailGroup.rotation.z = isDiving ? 0.20 : -0.05 + Math.sin(t * 5) * 0.05;
    } else if (this.kind === 'bat') {
      // Agile bat wingbeat with trailing wrist fold
      const wristFlex = Math.sin(t * flapSpeed - 0.65) * 0.34;
      this.subWingL.rotation.x = wristFlex;
      this.subWingR.rotation.x = -wristFlex;
      this.subWingL.rotation.y = isDiving ? -0.22 : -0.05;
      this.subWingR.rotation.y = isDiving ? 0.22 : 0.05;
      this.headGroup.rotation.y = Math.sin(t * 4.5) * 0.16;
      this.headGroup.rotation.z = -pitch * 0.4 + Math.sin(t * 9) * 0.06;
      this.legL.rotation.z = -0.25 + Math.sin(t * 6) * 0.1;
      this.legR.rotation.z = -0.25 - Math.sin(t * 6) * 0.1;
      this.tailGroup.rotation.z = Math.sin(t * flapSpeed) * 0.12;
    } else if (this.kind === 'wyvern') {
      // Giant Asian Hornet: high-frequency 4-wing buzz & stinger curl on attack
      const buzz = Math.sin(t * 48) * 0.68;
      this.wingL.rotation.x = 0.22 + buzz;
      this.wingR.rotation.x = -0.22 - buzz;
      this.bodyGroup.position.y = Math.sin(t * 14) * 0.035;
      this.tailGroup.rotation.z = isDiving ? -0.38 : Math.sin(t * 9) * 0.08;
      this.headGroup.rotation.z = -pitch * 0.35;
      this.legL.rotation.z = isDiving ? 0.35 : -0.15 + Math.sin(t * 10) * 0.08;
      this.legR.rotation.z = isDiving ? 0.35 : -0.15 - Math.sin(t * 10) * 0.08;
    } else if (this.kind === 'crow') {
      const wristFlex = Math.sin(t * flapSpeed - 0.55) * 0.28;
      this.subWingL.rotation.x = wristFlex;
      this.subWingR.rotation.x = -wristFlex;
      this.headGroup.rotation.y = Math.sin(t * 5) * 0.16;
      this.tailGroup.rotation.z = Math.sin(t * 8) * 0.08;
    }
  }
}
