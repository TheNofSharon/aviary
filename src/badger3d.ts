import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type BadgerState = 'roam' | 'sniff' | 'dig_in' | 'burrowed' | 'pop_up';

/**
 * Builds a single cohesive, chunky, wedge-shaped badger body (rump -> broad torso -> thick neck/shoulders)
 * so the head flows naturally into the body with no skinny neck gap.
 */
function buildBadgerBodyGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.34, ry: 0.19, rz: 0.21, yOff: 0.26 }, // Thick badger shoulders / collar
    { x: 0.16, ry: 0.26, rz: 0.29, yOff: 0.28 }, // Broad chest
    { x: -0.08, ry: 0.29, rz: 0.34, yOff: 0.29 }, // Plump barrel belly
    { x: -0.32, ry: 0.27, rz: 0.31, yOff: 0.28 }, // Round haunches
    { x: -0.50, ry: 0.19, rz: 0.22, yOff: 0.25 }, // Rump
    { x: -0.60, ry: 0.08, rz: 0.09, yOff: 0.22 }, // Tail base
  ];

  const radSegs = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const frostSilver = new THREE.Color(0xe2e8f0);
  const grizzledGrey = new THREE.Color(0x9aa5b4);
  const slateMid = new THREE.Color(0x525e70);
  const darkCharcoal = new THREE.Color(0x28303d);
  const deepBelly = new THREE.Color(0x1b212c);
  const tmp = new THREE.Color();

  // Front cap
  positions.push(0.40, 0.26, 0);
  colors.push(slateMid.r, slateMid.g, slateMid.b);

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta); // +1 dorsal top, -1 belly bottom
      const sinT = Math.sin(theta);

      const yScale = cosT < 0 ? 0.78 : 1.06;
      const y = sl.yOff + cosT * sl.ry * yScale;
      const z = sinT * sl.rz;
      positions.push(sl.x, y, z);

      // Rich grizzled silver saddle extending well down the sides so he reads clearly from side view
      if (cosT > 0.25) {
        tmp.copy(grizzledGrey).lerp(frostSilver, clamp01((cosT - 0.25) / 0.75));
      } else if (cosT > -0.20) {
        tmp.copy(slateMid).lerp(grizzledGrey, clamp01((cosT + 0.20) / 0.45));
      } else if (cosT > -0.55) {
        tmp.copy(darkCharcoal).lerp(slateMid, clamp01((cosT + 0.55) / 0.35));
      } else {
        tmp.copy(deepBelly);
      }

      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const ringStride = radSegs + 1;
  for (let j = 0; j < radSegs; j++) {
    indices.push(0, 1 + j, 1 + j + 1);
  }
  for (let i = 0; i < slices.length - 1; i++) {
    const r0 = 1 + i * ringStride;
    const r1 = 1 + (i + 1) * ringStride;
    for (let j = 0; j < radSegs; j++) {
      const a = r0 + j;
      const b = r0 + j + 1;
      const c = r1 + j;
      const d = r1 + j + 1;
      indices.push(a, d, b, a, c, d);
    }
  }
  // Rear cap
  const backApexIdx = positions.length / 3;
  positions.push(-0.62, 0.22, 0);
  colors.push(slateMid.r, slateMid.g, slateMid.b);
  const lastRing = 1 + (slices.length - 1) * ringStride;
  for (let j = 0; j < radSegs; j++) {
    indices.push(backApexIdx, lastRing + j + 1, lastRing + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface BadgerLeg {
  pivot: THREE.Group;
  isFront: boolean;
  side: number;
  phaseOffset: number;
}

interface DirtClod {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class Badger3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly noseMesh: THREE.Mesh;
  private readonly earL: THREE.Group;
  private readonly earR: THREE.Group;
  private readonly tailPivot = new THREE.Group();
  private readonly legs: BadgerLeg[] = [];

  // 3D Dirt mound + flying dirt clods when Barnaby digs into the ground
  private readonly moundGroup = new THREE.Group();
  private readonly clods: DirtClod[] = [];

  private time = 0;
  private currentYaw = -0.22;
  private facingDir = 1;
  private digDepth = 0; // 0 = above ground, 1 = burrowed nose-first in hole
  private moundScale = 0;
  private readonly clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly worldPos = new THREE.Vector3();

  constructor(opts?: { scale?: number }) {
    const scale = opts?.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const clip = [this.clipPlane];
    const furMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      clippingPlanes: clip,
    });
    const darkFurMat = new THREE.MeshStandardMaterial({
      color: 0x222936,
      roughness: 0.82,
      metalness: 0.03,
      clippingPlanes: clip,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.78,
      metalness: 0.02,
      clippingPlanes: clip,
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.22,
      metalness: 0.12,
      clippingPlanes: clip,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x050507,
      roughness: 0.14,
      metalness: 0.15,
      clippingPlanes: clip,
    });
    const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: clip });
    const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.75, clippingPlanes: clip });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45, clippingPlanes: clip });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
    const soilDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.98 });

    // 1. Chunky Grizzled Torso
    const torso = new THREE.Mesh(buildBadgerBodyGeometry(), furMat);
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // 2. Wedge-Shaped Striped Badger Head (dark base with crisp white blaze & cheek stripes!)
    this.headGroup.position.set(0.35, 0.31, 0);
    this.headGroup.scale.setScalar(1.12);
    this.bodyPivot.add(this.headGroup);

    // Dark charcoal skull/mask base so it blends into the shoulders & makes white stripes pop
    const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), darkFurMat);
    headBase.scale.set(1.18, 0.94, 1.0);
    headBase.position.set(0.08, 0.01, 0);
    this.headGroup.add(headBase);

    // Tapered blunt wedge snout (dark charcoal upper/sides, smooth tip)
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.29, 16), darkFurMat);
    snout.rotation.z = -Math.PI / 2 - 0.12;
    snout.scale.set(0.86, 1.0, 0.92);
    snout.position.set(0.27, -0.03, 0);
    this.headGroup.add(snout);

    // Crisp White Forehead-to-Nose Center Blaze (prominent above dark mask)
    const blaze = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.28, 6, 10), whiteMat);
    blaze.rotation.z = Math.PI / 2 - 0.26;
    blaze.scale.set(0.82, 1.0, 1.08);
    blaze.position.set(0.18, 0.132, 0);
    this.headGroup.add(blaze);

    // Crisp White Cheek Stripes + Fluffy White Cheek Ruffs
    for (const side of [-1, 1]) {
      const cheekStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.24, 6, 10), whiteMat);
      cheekStripe.rotation.z = Math.PI / 2 - 0.12;
      cheekStripe.rotation.y = side * 0.24;
      cheekStripe.scale.set(0.9, 1.0, 0.8);
      cheekStripe.position.set(0.14, -0.012, side * 0.178);
      this.headGroup.add(cheekStripe);

      const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), whiteMat);
      ruff.scale.set(1.05, 0.76, 0.8);
      ruff.position.set(0.02, -0.055, side * 0.185);
      this.headGroup.add(ruff);
    }

    // Glossy Black Nose Tip seated snugly on blunt snout
    this.noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), noseMat);
    this.noseMesh.scale.set(0.98, 0.86, 1.08);
    this.noseMesh.position.set(0.41, -0.048, 0);
    this.headGroup.add(this.noseMesh);

    // Shiny Button Eyes + White Catchlights
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), eyeMat);
      eye.position.set(0.195, 0.064, side * 0.174);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), catchlightMat);
      glint.position.set(0.22, 0.078, side * 0.192);
      this.headGroup.add(glint);
    }

    // Rounded Dark Ears with White Tips
    const makeEar = (side: number) => {
      const ear = new THREE.Group();
      ear.position.set(-0.01, 0.19, side * 0.145);

      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), darkFurMat);
      outer.scale.set(0.58, 1.05, 0.98);
      ear.add(outer);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), whiteMat);
      tip.scale.set(0.54, 0.6, 0.88);
      tip.position.set(0.0, 0.052, 0);
      ear.add(tip);

      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), earInnerMat);
      inner.scale.set(0.4, 0.8, 0.75);
      inner.position.set(0.018, -0.01, 0);
      ear.add(inner);
      return ear;
    };
    this.earL = makeEar(-1);
    this.earR = makeEar(1);
    this.headGroup.add(this.earL, this.earR);

    // 3. Fluffy Grizzled Stubby Tail
    this.tailPivot.position.set(-0.56, 0.24, 0);
    this.bodyPivot.add(this.tailPivot);
    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.072, 0.15, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 })
    );
    tail.rotation.z = Math.PI / 2 + 0.35;
    tail.position.set(-0.08, 0.02, 0);
    this.tailPivot.add(tail);

    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), whiteMat);
    tailTip.position.set(-0.16, 0.05, 0);
    this.tailPivot.add(tailTip);

    // 4. Four Sturdy Legs + Long Ivory Digging Claws
    const legSpecs = [
      { x: 0.20, z: 0.21, isFront: true, side: 1, phaseOffset: 0 },
      { x: 0.20, z: -0.21, isFront: true, side: -1, phaseOffset: Math.PI },
      { x: -0.30, z: 0.22, isFront: false, side: 1, phaseOffset: Math.PI },
      { x: -0.30, z: -0.22, isFront: false, side: -1, phaseOffset: 0 },
    ];

    for (const spec of legSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.x, 0.17, spec.z);
      this.bodyPivot.add(pivot);

      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.09, 6, 10), darkFurMat);
      limb.position.set(0, -0.07, 0);
      pivot.add(limb);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), darkFurMat);
      paw.scale.set(1.25, 0.62, 1.0);
      paw.position.set(0.025, -0.145, 0);
      pivot.add(paw);

      const clawLen = spec.isFront ? 0.095 : 0.05;
      for (const cOff of [-0.03, 0, 0.03]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, clawLen, 6), clawMat);
        claw.rotation.z = -Math.PI / 2 - 0.18;
        claw.position.set(0.10, -0.155, cOff);
        pivot.add(claw);
      }

      this.legs.push({ pivot, isFront: spec.isFront, side: spec.side, phaseOffset: spec.phaseOffset });
    }

    // 5. 3D Soil Mound & Flying Dirt Clods (grounded in root space, independent of body dive!)
    this.moundGroup.position.set(0.20, 0.06, 0);
    this.moundGroup.scale.setScalar(0.001);
    this.moundGroup.visible = false;
    this.root.add(this.moundGroup);

    const moundRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 10, 18), soilMat);
    moundRing.rotation.x = Math.PI / 2;
    moundRing.scale.set(1.25, 1.05, 0.82);
    moundRing.position.set(0, 0.05, 0);
    this.moundGroup.add(moundRing);

    const holeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.08, 14), soilDarkMat);
    holeCore.position.set(0, 0.02, 0);
    this.moundGroup.add(holeCore);

    // Pre-allocated dirt clods that spray upward when digging
    const clodGeo = new THREE.DodecahedronGeometry(0.05, 0);
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(clodGeo, i % 2 === 0 ? soilMat : soilDarkMat);
      mesh.visible = false;
      this.root.add(mesh);
      this.clods.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.45 });
    }
  }

  private updateDirtClods(dt: number, active: boolean) {
    for (const c of this.clods) {
      if (c.life > 0) {
        c.life -= dt;
        c.vy -= 7.5 * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.mesh.position.z += c.vz * dt;
        c.mesh.rotation.x += 8 * dt;
        c.mesh.rotation.z += 6 * dt;
        const s = clamp01(c.life / c.maxLife);
        c.mesh.scale.setScalar(Math.max(0.01, s));
        if (c.life <= 0 || c.mesh.position.y < -0.05) {
          c.life = 0;
          c.mesh.visible = false;
        }
      } else if (active && Math.random() < dt * 14) {
        c.life = 0.35 + Math.random() * 0.25;
        c.maxLife = c.life;
        c.mesh.position.set(0.18 + (Math.random() - 0.5) * 0.16, 0.08, (Math.random() - 0.5) * 0.2);
        // Kick dirt backward behind Barnaby!
        c.vx = -0.9 - Math.random() * 1.1;
        c.vy = 1.6 + Math.random() * 1.3;
        c.vz = (Math.random() - 0.5) * 1.2;
        c.mesh.visible = true;
      }
    }
  }

  syncFromGame(
    state: {
      vx: number;
      badgerState: BadgerState;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    // Keep ground clipping plane aligned with Barnaby's soil surface so digging clips cleanly into the earth
    this.group.getWorldPosition(this.worldPos);
    this.clipPlane.constant = -this.worldPos.y + 0.04;

    if (Math.abs(state.vx) > 8) {
      this.facingDir = state.vx >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir >= 0 ? -0.22 : -Math.PI + 0.22;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 8);
    this.root.rotation.y = this.currentYaw;

    const st = state.badgerState;
    const isDigging = st === 'dig_in' || st === 'burrowed';
    const showMound = isDigging || st === 'pop_up';

    // Target burrow depth & mound size
    const targetDepth = st === 'burrowed' ? 1.0 : st === 'dig_in' ? 0.55 : 0.0;
    this.digDepth = lerp(this.digDepth, targetDepth, clamp01(dt * (st === 'pop_up' ? 12 : 6)));

    const targetMound = showMound ? 1.0 : 0.0;
    this.moundScale = lerp(this.moundScale, targetMound, clamp01(dt * 8));
    this.moundGroup.visible = this.moundScale > 0.05;
    this.moundGroup.scale.setScalar(Math.max(0.01, this.moundScale));

    this.updateDirtClods(dt, isDigging);

    if (st === 'dig_in' || st === 'burrowed') {
      // Actually dive nose-first into the soil mound! Rump & wagging tail stick up out of the hole
      const digCycle = this.time * 22;
      const pitchDown = -0.22 - this.digDepth * 0.52;
      this.bodyPivot.position.y = -this.digDepth * 0.22 + Math.abs(Math.sin(digCycle)) * 0.025;
      this.bodyPivot.position.x = this.digDepth * 0.14;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, pitchDown + Math.sin(digCycle) * 0.04, clamp01(dt * 12));
      this.bodyPivot.rotation.x = Math.sin(digCycle * 0.5) * 0.08;

      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.25 + Math.sin(digCycle * 1.1) * 0.07, clamp01(dt * 12));
      this.headGroup.rotation.y = Math.sin(digCycle * 0.6) * 0.12;

      for (const leg of this.legs) {
        if (leg.isFront) {
          leg.pivot.rotation.z = 0.35 + Math.sin(digCycle + leg.phaseOffset) * 0.72;
        } else {
          // Hind legs kick / brace upward at the rim of the hole
          leg.pivot.rotation.z = -0.28 + Math.sin(digCycle * 0.5 + leg.phaseOffset) * 0.18;
        }
      }

      this.tailPivot.rotation.y = Math.sin(this.time * 18) * 0.45;
      this.tailPivot.rotation.z = 0.35;
    } else if (st === 'pop_up') {
      // Happy pop out of the hole!
      const hop = Math.abs(Math.sin(this.time * 10)) * 0.12;
      this.bodyPivot.position.y = hop;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0.18, clamp01(dt * 10));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, clamp01(dt * 10));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, 0.12, clamp01(dt * 10));
      this.headGroup.rotation.y = 0;
      this.tailPivot.rotation.y = Math.sin(this.time * 20) * 0.5;
    } else if (st === 'roam' && Math.abs(state.vx) > 8) {
      // Sturdy foraging trot
      const walkCycle = this.time * 12;
      const stride = Math.sin(walkCycle);

      this.bodyPivot.position.y = Math.abs(stride) * 0.032;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, -0.03, clamp01(dt * 8));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, stride * 0.06, clamp01(dt * 10));

      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.06 + Math.sin(walkCycle * 2) * 0.05, clamp01(dt * 10));
      this.headGroup.rotation.y = Math.sin(this.time * 4.5) * 0.10;
      this.noseMesh.position.y = -0.055 + Math.sin(this.time * 16) * 0.008;

      for (const leg of this.legs) {
        leg.pivot.rotation.z = Math.sin(walkCycle + leg.phaseOffset) * 0.48;
      }

      this.tailPivot.rotation.y = Math.sin(this.time * 8) * 0.22;
      this.tailPivot.rotation.z = 0.08;
    } else {
      // Sniffing the ground before deciding to dig
      const sniffBob = Math.sin(this.time * 7.5);
      this.bodyPivot.position.y = Math.sin(this.time * 3) * 0.01;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, -0.10, clamp01(dt * 8));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, clamp01(dt * 8));

      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.22 + sniffBob * 0.07, clamp01(dt * 10));
      this.headGroup.rotation.y = Math.sin(this.time * 3.2) * 0.24;
      this.noseMesh.position.y = -0.055 + Math.sin(this.time * 22) * 0.01;

      const earTwitch = Math.max(0, Math.sin(this.time * 3.6)) * 0.14;
      this.earL.rotation.z = earTwitch;
      this.earR.rotation.z = -earTwitch;

      for (const leg of this.legs) {
        leg.pivot.rotation.z = lerp(leg.pivot.rotation.z, 0, clamp01(dt * 10));
      }

      this.tailPivot.rotation.y = Math.sin(this.time * 5) * 0.18;
      this.tailPivot.rotation.z = 0.06;
    }
  }
}
