import * as THREE from 'three';

export interface Magpie3DOptions {
  scale?: number;
}

export interface CloneRenderState {
  active: boolean;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  dir?: number;
  smokePoofT?: number; // > 0 when spawning or disappearing in a puff of white smoke!
}

export interface MagpieSyncState {
  vx?: number;
  vy?: number;
  dir?: number;
  isCasting?: boolean;
  castProgress?: number; // 0..1 across the 3-step Naruto Hand Sign sequence
  isJumping?: boolean;
  jumpProgress?: number; // 0..1 across a branch-to-branch leap
  clones?: CloneRenderState[];
}

function makeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    82, 82, 92, 255,
    158, 158, 170, 255,
    228, 228, 238, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const GRADIENT_MAP = makeToonGradient();

function mat(
  color: number,
  opts: {
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  } = {}
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: GRADIENT_MAP,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
  });
}

interface MonkeyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  headbandTails: THREE.Group[];
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  tailSegs: THREE.Group[];
  chakraSeal: THREE.Group;
  chakraRing: THREE.Mesh;
  sealSymbol: THREE.Mesh;
}

interface CloneSlot3D {
  group: THREE.Group;
  rig: MonkeyRig;
  smokePuffs: THREE.Mesh[];
  smokeMat: THREE.MeshToonMaterial;
  facing: number;
}

/**
 * 3D Grimm ("The Shinobi Monkey") — Expressive Golden-Auburn Macaque Monkey in Shinobi gear!
 * - Runs with the iconic NARUTO RUN (torso pitched forward, head looking ahead, both arms swept straight back!)
 * - Weaves the 3-step Naruto Hand Signs (Tiger -> Snake -> Cross-Finger Kage Bunshin Seal)
 * - Summons 3 Shadow Clones (`cloneSlots`) that Naruto-run at enemies, deal light damage, and disappear in a puff of white smoke!
 */
export class Magpie3D {
  readonly group = new THREE.Group();
  readonly illusionGroup = new THREE.Group(); // Container holding all 3 Shadow Clones in world space
  readonly cloneSlots: CloneSlot3D[] = [];

  private mainRig: MonkeyRig;
  private clock = 0;
  private facing = 1;
  private baseScale = 0.92;

  constructor(options: Magpie3DOptions = {}) {
    this.baseScale = options.scale ?? 0.92;
    this.group.scale.setScalar(this.baseScale);

    this.mainRig = this.buildShinobiMonkey(false);
    this.group.add(this.mainRig.root);

    // Build 3 independent Shadow Clone slots, each with its own MonkeyRig + White Ninja Smoke Poof!
    const puffGeo = new THREE.SphereGeometry(0.30, 12, 10);
    for (let c = 0; c < 3; c++) {
      const slotGroup = new THREE.Group();
      slotGroup.visible = false;

      const rig = this.buildShinobiMonkey(true);
      slotGroup.add(rig.root);

      const smokeMat = mat(0xf8fafc, {
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.92,
      });
      const smokePuffs: THREE.Mesh[] = [];
      for (let i = 0; i < 10; i++) {
        const puff = new THREE.Mesh(puffGeo, smokeMat);
        const ang = (i / 10) * Math.PI * 2;
        const r = 0.22 + (i % 3) * 0.14;
        puff.position.set(Math.cos(ang) * r, 0.28 + ((i % 4) - 1.5) * 0.16, Math.sin(ang) * r);
        slotGroup.add(puff);
        smokePuffs.push(puff);
      }

      this.illusionGroup.add(slotGroup);
      this.cloneSlots.push({
        group: slotGroup,
        rig,
        smokePuffs,
        smokeMat,
        facing: 1,
      });
    }
  }

  private buildShinobiMonkey(isClone: boolean): MonkeyRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.34;
    root.add(bodyGroup);

    // High-contrast Golden-Auburn Monkey Fur & Bright Peach Monkey Skin
    const furMain = mat(0xc87533, isClone ? { emissive: 0x38bdf8, emissiveIntensity: 0.14 } : {});
    const furLight = mat(0xe59852, isClone ? { emissive: 0x38bdf8, emissiveIntensity: 0.12 } : {});
    const skinPeach = mat(0xffd5a8, isClone ? { emissive: 0x38bdf8, emissiveIntensity: 0.10 } : {});
    const earInnerMat = mat(0xf48fb1);
    const noseMat = mat(0x3e2013);
    const vestNavy = mat(0x1e293b);
    const vestTrim = mat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.28 });
    const headbandRed = mat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.24 });
    const metalPlateMat = mat(0xf8fafc, { emissive: 0x94a3b8, emissiveIntensity: 0.40 });
    const darkMat = mat(0x0f172a);
    const eyeAmberMat = mat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.35 });
    const whiteMat = mat(0xffffff);

    // 1. Monkey Torso (with open-front ninja vest showing golden-tan monkey belly)
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), furMain);
    torso.scale.set(1.02, 1.15, 0.92);
    bodyGroup.add(torso);

    const furryBelly = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), furLight);
    furryBelly.scale.set(0.95, 1.05, 0.78);
    furryBelly.position.set(0.11, -0.02, 0);
    bodyGroup.add(furryBelly);

    const vestBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.31, 0.42, 14, 1, false, Math.PI * 0.35, Math.PI * 1.3),
      vestNavy
    );
    vestBack.position.set(-0.02, 0.04, 0);
    bodyGroup.add(vestBack);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.048, 8, 16), vestNavy);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0.02, 0.27, 0);
    bodyGroup.add(collar);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.038, 8, 16), headbandRed);
    belt.rotation.x = Math.PI * 0.5;
    belt.position.set(0, -0.16, 0);
    bodyGroup.add(belt);

    // 2. Expressive Monkey Head (Large & Unmistakable!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0.08, 0.48, 0);
    bodyGroup.add(headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), furMain);
    skull.scale.set(1.04, 0.98, 1.02);
    headGroup.add(skull);

    // Fluffy Monkey Cheek Ruffs
    for (const side of [-1, 1]) {
      const cheekTuft = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 8), furLight);
      cheekTuft.position.set(0.04, -0.08, side * 0.31);
      cheekTuft.rotation.set(side * 1.15, 0, -0.2);
      headGroup.add(cheekTuft);
    }

    // Spiky Monkey Crown Hair Tufts
    for (let i = -1; i <= 1; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 7), furMain);
      tuft.position.set(0.02 - Math.abs(i) * 0.03, 0.36, i * 0.09);
      tuft.rotation.set(i * 0.22, 0, -0.25);
      headGroup.add(tuft);
    }

    // Heart-Shaped Peach Monkey Upper Face Mask
    for (const side of [-1, 1]) {
      const faceLobe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinPeach);
      faceLobe.scale.set(0.75, 0.95, 0.88);
      faceLobe.position.set(0.22, 0.03, side * 0.10);
      headGroup.add(faceLobe);
    }

    // Big Protruding Round Monkey Muzzle / Snout
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0.30, -0.11, 0);
    headGroup.add(jawGroup);

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.20, 16, 14), skinPeach);
    muzzle.scale.set(1.15, 0.82, 1.08);
    jawGroup.add(muzzle);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), noseMat);
      nostril.scale.set(1.2, 0.7, 0.9);
      nostril.position.set(0.18, 0.06, side * 0.055);
      jawGroup.add(nostril);
    }

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 14, Math.PI * 0.85), noseMat);
    smile.rotation.set(Math.PI * 0.55, 0, -Math.PI * 0.42);
    smile.position.set(0.14, -0.04, 0);
    jawGroup.add(smile);

    // Two HUGE Round Cup-Shaped Monkey Ears sticking out on the sides!
    for (const side of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(-0.02, 0.02, side * 0.35);
      earGroup.rotation.y = side * 0.35;

      const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), skinPeach);
      outerEar.scale.set(0.45, 1.12, 0.98);
      earGroup.add(outerEar);

      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), earInnerMat);
      innerEar.scale.set(0.48, 0.85, 0.78);
      innerEar.position.set(0.03, 0, 0);
      earGroup.add(innerEar);

      headGroup.add(earGroup);
    }

    // Large Expressive Monkey Eyes
    for (const side of [-1, 1]) {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), whiteMat);
      sclera.scale.set(0.65, 1.08, 0.95);
      sclera.position.set(0.31, 0.05, side * 0.115);
      headGroup.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), eyeAmberMat);
      iris.scale.set(0.68, 1.05, 0.92);
      iris.position.set(0.335, 0.05, side * 0.118);
      headGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), darkMat);
      pupil.position.set(0.355, 0.05, side * 0.12);
      headGroup.add(pupil);

      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), whiteMat);
      shine.position.set(0.368, 0.072, side * 0.11);
      headGroup.add(shine);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.11), furMain);
      brow.position.set(0.33, 0.13, side * 0.115);
      brow.rotation.x = -side * 0.24;
      headGroup.add(brow);
    }

    // 3. Crimson Shinobi Forehead Protector (Hitai-ate)
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.348, 0.348, 0.11, 18), headbandRed);
    headband.position.set(0.01, 0.19, 0);
    headband.rotation.z = -0.08;
    headGroup.add(headband);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.22), metalPlateMat);
    plate.position.set(0.345, 0.19, 0);
    headGroup.add(plate);

    const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), darkMat);
    emblem.rotation.y = Math.PI * 0.5;
    emblem.position.set(0.376, 0.19, 0);
    headGroup.add(emblem);

    // Long Flowing Red Bandana Tails behind the head (stream backward during Naruto Run!)
    const headbandTails: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(-0.33, 0.18, side * 0.07);
      const clothGeo = new THREE.ConeGeometry(0.058, 0.44, 8);
      clothGeo.translate(0, -0.22, 0);
      clothGeo.rotateZ(Math.PI * 0.46);
      const cloth = new THREE.Mesh(clothGeo, headbandRed);
      cloth.scale.set(1, 1, 0.38);
      tailPivot.add(cloth);
      headGroup.add(tailPivot);
      headbandTails.push(tailPivot);
    }

    // 4. Articulated Monkey Arms & Oversized Peach Hands with Jutsu Fingers
    const buildArm = (side: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.06, 0.20, side * 0.29);
      bodyGroup.add(shoulder);

      const upperArmGeo = new THREE.CylinderGeometry(0.068, 0.058, 0.25, 10);
      upperArmGeo.translate(0, -0.12, 0);
      const upperArm = new THREE.Mesh(upperArmGeo, furMain);
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.24, 0);
      shoulder.add(elbow);

      const forearmGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.24, 10);
      forearmGeo.translate(0, -0.12, 0);
      const forearm = new THREE.Mesh(forearmGeo, furMain);
      elbow.add(forearm);

      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.060, 0.10, 10), vestNavy);
      bracer.position.set(0, -0.17, 0);
      elbow.add(bracer);

      const hand = new THREE.Group();
      hand.position.set(0, -0.25, 0);
      elbow.add(hand);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinPeach);
      palm.scale.set(1.15, 0.85, 0.95);
      hand.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.055, 6, 6), skinPeach);
      thumb.position.set(0.055, -0.01, -side * 0.045);
      thumb.rotation.z = -0.6;
      hand.add(thumb);

      for (const fOff of [-0.024, 0.024]) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.095, 6, 6), skinPeach);
        finger.position.set(0.09, 0.01, fOff);
        finger.rotation.z = Math.PI * 0.5;
        hand.add(finger);
      }

      for (const fOff of [-0.048, -0.068]) {
        const curled = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), skinPeach);
        curled.position.set(0.045, -0.03, fOff);
        hand.add(curled);
      }

      return { shoulder, elbow, hand };
    };

    const armL = buildArm(1);
    const armR = buildArm(-1);

    // 5. Bowed Monkey Legs & Prehensile Monkey Feet
    const buildLeg = (side: number) => {
      const hip = new THREE.Group();
      hip.position.set(-0.02, -0.18, side * 0.19);
      bodyGroup.add(hip);

      const thighGeo = new THREE.CylinderGeometry(0.078, 0.062, 0.22, 10);
      thighGeo.translate(0, -0.10, 0);
      const thigh = new THREE.Mesh(thighGeo, furMain);
      thigh.rotation.x = side * 0.25;
      thigh.rotation.z = 0.28;
      hip.add(thigh);

      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.18, 10), furMain);
      shin.position.set(0.05, -0.18, side * 0.04);
      shin.rotation.z = -0.18;
      hip.add(shin);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinPeach);
      foot.scale.set(1.45, 0.52, 0.92);
      foot.position.set(0.10, -0.25, side * 0.05);
      hip.add(foot);

      return hip;
    };

    const hipL = buildLeg(1);
    const hipR = buildLeg(-1);

    // 6. Long, Thick, Curled S-Hook Monkey Tail
    const tailSegs: THREE.Group[] = [];
    let parentTail: THREE.Group = bodyGroup;
    for (let i = 0; i < 5; i++) {
      const segPivot = new THREE.Group();
      if (i === 0) {
        segPivot.position.set(-0.28, -0.14, 0);
      } else {
        segPivot.position.set(-0.20, 0, 0);
      }
      const r = 0.062 - i * 0.006;
      const segGeo = new THREE.CylinderGeometry(r * 0.9, r, 0.22, 10);
      segGeo.rotateZ(Math.PI * 0.5);
      segGeo.translate(-0.10, 0, 0);
      const segMesh = new THREE.Mesh(segGeo, furMain);
      segPivot.add(segMesh);

      const joint = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), furMain);
      joint.position.set(-0.20, 0, 0);
      segPivot.add(joint);

      parentTail.add(segPivot);
      tailSegs.push(segPivot);
      parentTail = segPivot;
    }

    // 7. Glowing Chakra Hand-Sign Seal in front of hands
    const chakraSeal = new THREE.Group();
    chakraSeal.position.set(0.46, 0.22, 0);
    chakraSeal.visible = false;
    bodyGroup.add(chakraSeal);

    const chakraRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 24), vestTrim);
    chakraRing.rotation.y = Math.PI * 0.5;
    chakraSeal.add(chakraRing);

    const crossGroup = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      mat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.95 })
    );
    chakraSeal.add(crossGroup);

    return {
      root,
      bodyGroup,
      headGroup,
      jawGroup,
      headbandTails,
      shoulderL: armL.shoulder,
      elbowL: armL.elbow,
      handL: armL.hand,
      shoulderR: armR.shoulder,
      elbowR: armR.elbow,
      handR: armR.hand,
      hipL,
      hipR,
      tailSegs,
      chakraSeal,
      chakraRing,
      sealSymbol: crossGroup,
    };
  }

  private animateRig(
    rig: MonkeyRig,
    t: number,
    facing: number,
    isCasting: boolean,
    castProgress: number,
    isJumping: boolean,
    jumpProgress: number,
    isRunning: boolean
  ) {
    // Sinuous Monkey S-Hook Tail curl & sway (streams back during Naruto Run!)
    const baseTailAngles = isRunning || isJumping
      ? [0.15, 0.12, 0.08, 0.22, 0.35] // streaming straight back behind the Naruto runner!
      : [-0.55, -0.45, -0.25, 0.65, 1.05]; // classic high monkey S-curl when idle!
    for (let i = 0; i < rig.tailSegs.length; i++) {
      const seg = rig.tailSegs[i];
      const wave = Math.sin(t * (isRunning ? 14 : 5.2) - i * 0.65) * 0.15;
      seg.rotation.z = baseTailAngles[i] + wave;
      seg.rotation.y = Math.cos(t * 3.8 - i * 0.5) * 0.12;
    }

    // Bandana cloth tails flutter (stream wildly in the wind during Naruto Run!)
    for (let i = 0; i < rig.headbandTails.length; i++) {
      const ht = rig.headbandTails[i];
      const s = i === 0 ? -1 : 1;
      ht.rotation.z = (isRunning ? 0.35 : 0) + Math.sin(t * (isRunning ? 22 : 11) + i) * 0.25;
      ht.rotation.y = s * 0.22 + Math.cos(t * 9 + i) * 0.16;
    }

    if (isCasting) {
      // Turn slightly toward the camera (3/4 view) so both monkey hands and Naruto hand signs are clearly visible!
      rig.root.rotation.y = -facing * 0.52;
      rig.bodyGroup.position.y = 0.34 + Math.sin(t * 14) * 0.015;
      rig.bodyGroup.rotation.z = -0.05;
      rig.headGroup.rotation.z = -0.08;
      rig.headGroup.rotation.y = facing * 0.35;
      rig.jawGroup.scale.y = 1.0 + Math.sin(t * 18) * 0.08;

      rig.hipL.rotation.z = 0.15;
      rig.hipR.rotation.z = -0.15;

      rig.handL.scale.setScalar(1.38);
      rig.handR.scale.setScalar(1.38);

      const u = Math.max(0, Math.min(1, castProgress));
      rig.chakraSeal.visible = true;
      rig.chakraRing.rotation.x = t * 8;
      rig.sealSymbol.rotation.x = t * 6;
      rig.sealSymbol.rotation.y = t * 9;

      if (u < 0.34) {
        // SIGN 1: TIGER (Tora) — Vertical clap with index & middle fingers pointing straight UP!
        const su = u / 0.34;
        const clap = Math.sin(su * Math.PI);
        rig.shoulderL.rotation.set(-0.55, 0.35, 1.30);
        rig.shoulderR.rotation.set(0.55, -0.35, 1.30);
        rig.elbowL.rotation.set(-0.82 + (1 - clap) * 0.35, 0, 0.55);
        rig.elbowR.rotation.set(0.82 - (1 - clap) * 0.35, 0, 0.55);
        rig.handL.rotation.set(0, 0, 0.48);
        rig.handR.rotation.set(0, 0, 0.48);
        rig.chakraSeal.scale.setScalar(0.65 + clap * 0.45);
      } else if (u < 0.67) {
        // SIGN 2: SNAKE / BOAR (Mi / I) — Horizontal wrist-twist & interlocking clasp!
        const su = (u - 0.34) / 0.33;
        const twist = Math.sin(su * Math.PI);
        rig.shoulderL.rotation.set(-0.62, 0.45, 1.18 + twist * 0.18);
        rig.shoulderR.rotation.set(0.62, -0.45, 1.18 - twist * 0.18);
        rig.elbowL.rotation.set(-0.92, 0.42 * twist, 0.62);
        rig.elbowR.rotation.set(0.92, -0.42 * twist, 0.62);
        rig.handL.rotation.set(0.85 * twist, 0, 0.1);
        rig.handR.rotation.set(-0.85 * twist, 0, 0.1);
        rig.chakraSeal.scale.setScalar(0.85 + twist * 0.5);
      } else {
        // SIGN 3: KAGE BUNSHIN CROSS SEAL (Clone Seal) — Index & middle fingers crossed in a '+' right in front of face!
        const su = (u - 0.67) / 0.33;
        const pop = Math.min(1, su * 2.2);
        rig.shoulderL.rotation.set(-0.48, 0.28, 1.48);
        rig.shoulderR.rotation.set(0.48, -0.28, 1.42);
        rig.elbowL.rotation.set(-0.78, 0.25, 0.68);
        rig.elbowR.rotation.set(0.78, -0.25, 0.48);
        rig.handL.rotation.set(0.45, 0.22, 0.52);
        rig.handR.rotation.set(-0.55, -0.22, -0.38);
        rig.chakraSeal.scale.setScalar(1.1 + Math.sin(su * Math.PI) * 0.65 * pop);
      }
      return;
    }

    rig.root.rotation.y = 0;
    rig.handL.scale.setScalar(1.1);
    rig.handR.scale.setScalar(1.1);
    rig.chakraSeal.visible = false;

    if (isRunning || isJumping) {
      // ICONIC NARUTO RUN POSE!
      // Torso pitched sharply forward (-0.78 rad), head tilted up (+0.65 rad) staring dead ahead,
      // and BOTH ARMS SWEPT STRAIGHT BACKWARD behind his back (-1.65 rad) with elbows straight!
      const stride = Math.sin(t * 24);
      const bob = Math.abs(stride) * 0.06;
      const jumpPitch = isJumping ? (0.5 - jumpProgress) * 0.45 : 0;

      rig.bodyGroup.position.y = 0.32 + bob;
      rig.bodyGroup.rotation.z = -0.78 + jumpPitch; // Deep Naruto forward lean!
      rig.headGroup.rotation.z = 0.68 - jumpPitch * 0.5; // Head raised looking straight forward!
      rig.headGroup.rotation.y = 0;

      // Both arms swept straight backward behind the back, streaming in the wind!
      const armFlutter = Math.sin(t * 28) * 0.06;
      rig.shoulderL.rotation.set(0.18, 0, -1.62 + armFlutter);
      rig.shoulderR.rotation.set(-0.18, 0, -1.62 - armFlutter);
      rig.elbowL.rotation.set(0, 0, -0.08);
      rig.elbowR.rotation.set(0, 0, -0.08);
      rig.handL.rotation.set(0, 0, -0.25);
      rig.handR.rotation.set(0, 0, -0.25);

      // Fast pumping ninja legs!
      if (isJumping) {
        rig.hipL.rotation.z = 0.55;
        rig.hipR.rotation.z = -0.45;
      } else {
        rig.hipL.rotation.z = stride * 0.95;
        rig.hipR.rotation.z = -stride * 0.95;
      }
      return;
    }

    // Idle Monkey Squat: bounces lightly, looks around curiously, occasionally scratches head!
    const bob = Math.sin(t * 3.8);
    rig.bodyGroup.position.y = 0.33 + bob * 0.025;
    rig.bodyGroup.rotation.z = -0.14 + bob * 0.03;
    rig.headGroup.rotation.z = 0.08 + Math.sin(t * 2.4) * 0.06;
    rig.headGroup.rotation.y = Math.sin(t * 1.9) * 0.28;
    rig.jawGroup.scale.y = 1.0 + Math.max(0, Math.sin(t * 4.5)) * 0.06;

    const scratchWindow = Math.sin(t * 1.3) > 0.55;
    if (scratchWindow) {
      const scratchOsc = Math.sin(t * 18) * 0.22;
      rig.shoulderL.rotation.set(-0.25, 0.2, 2.05 + scratchOsc);
      rig.elbowL.rotation.set(-0.65, 0, 0.85 + scratchOsc);
    } else {
      rig.shoulderL.rotation.set(-0.12, 0, 0.32 + bob * 0.08);
      rig.elbowL.rotation.set(-0.2, 0, 0.42);
    }
    rig.shoulderR.rotation.set(0.12, 0, 0.32 - bob * 0.08);
    rig.elbowR.rotation.set(0.2, 0, 0.42);
    rig.handL.rotation.set(0, 0, 0);
    rig.handR.rotation.set(0, 0, 0);
    rig.hipL.rotation.z = 0.08;
    rig.hipR.rotation.z = -0.08;
  }

  syncFromGame(state: MagpieSyncState, dt: number) {
    this.clock += dt;
    const t = this.clock;

    const vx = state.vx ?? 0;
    const vy = state.vy ?? 0;
    if (state.dir !== undefined && state.dir !== 0) {
      this.facing = state.dir >= 0 ? 1 : -1;
    } else if (Math.abs(vx) > 8) {
      this.facing = vx >= 0 ? 1 : -1;
    }

    const targetRotY = this.facing >= 0 ? 0 : Math.PI;
    this.group.rotation.y += (targetRotY - this.group.rotation.y) * Math.min(1, dt * 14);

    const isRunning = Math.hypot(vx, vy) > 18;
    const isCasting = !!state.isCasting;
    const castProgress = state.castProgress ?? 0;
    const isJumping = !!state.isJumping;
    const jumpProgress = state.jumpProgress ?? 0;

    this.animateRig(
      this.mainRig,
      t,
      this.facing,
      isCasting,
      castProgress,
      isJumping,
      jumpProgress,
      isRunning
    );

    // Sync the 3 Shadow Clones + their individual White Ninja Smoke Poofs!
    const cloneStates = state.clones ?? [];
    let anyCloneVisible = false;
    for (let i = 0; i < this.cloneSlots.length; i++) {
      const slot = this.cloneSlots[i];
      const cs = cloneStates[i];
      const active = !!(cs && cs.active);
      const smokePoofT = cs?.smokePoofT ?? 0;
      const visible = active || smokePoofT > 0;
      slot.group.visible = visible;

      if (visible) {
        anyCloneVisible = true;
        slot.rig.root.visible = active;
        if (active) {
          const cvx = cs?.vx ?? 0;
          const cvy = cs?.vy ?? 0;
          if (Math.abs(cvx) > 3) {
            slot.facing = cvx >= 0 ? 1 : -1;
          } else if (cs?.dir !== undefined && cs.dir !== 0) {
            slot.facing = cs.dir >= 0 ? 1 : -1;
          }
          // Rotate the clone's outer slot.group (or keep rig.root.rotation.y) AFTER animateRig so it NEVER runs backwards!
          const cloneRunning = Math.hypot(cvx, cvy) > 8;
          this.animateRig(slot.rig, t + i * 0.45, slot.facing, false, 0, false, 0, cloneRunning || true);
          slot.rig.root.rotation.y = slot.facing >= 0 ? 0 : Math.PI;
        }

        const showSmoke = smokePoofT > 0;
        const poofProgress = 1 - Math.max(0, Math.min(1, smokePoofT / 0.55));
        slot.smokeMat.opacity = showSmoke ? Math.max(0, (1 - poofProgress) * 0.92) : 0;

        for (let pIdx = 0; pIdx < slot.smokePuffs.length; pIdx++) {
          const puff = slot.smokePuffs[pIdx];
          puff.visible = showSmoke;
          if (showSmoke) {
            const ang = (pIdx / slot.smokePuffs.length) * Math.PI * 2 + t * 2.2;
            const dist = 0.16 + poofProgress * (0.62 + (pIdx % 3) * 0.20);
            puff.position.set(
              Math.cos(ang) * dist,
              0.28 + ((pIdx % 4) - 1.5) * 0.14 + poofProgress * 0.32,
              Math.sin(ang) * dist
            );
            const s = (1 - poofProgress * 0.55) * (0.85 + (pIdx % 3) * 0.25);
            puff.scale.setScalar(Math.max(0.05, s));
          }
        }
      }
    }
    this.illusionGroup.visible = anyCloneVisible;
  }
}
