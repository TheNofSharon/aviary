import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Builds a chunky, arched hunchback porcupine body along X (+X head, -X rump).
 * Real porcupines have a high rounded back and thick quill-covered rump.
 */
function buildPorcupineBodyGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.36, ry: 0.17, rz: 0.18, yOff: 0.25 }, // Thick shoulders / neck
    { x: 0.18, ry: 0.27, rz: 0.28, yOff: 0.29 }, // High arched shoulders
    { x: -0.06, ry: 0.32, rz: 0.35, yOff: 0.31 }, // Round hunchback crest
    { x: -0.32, ry: 0.29, rz: 0.32, yOff: 0.28 }, // Broad rump
    { x: -0.52, ry: 0.20, rz: 0.22, yOff: 0.23 }, // Thick tail base
    { x: -0.66, ry: 0.08, rz: 0.09, yOff: 0.19 }, // Tail tip
  ];

  const radSegs = 22;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const furTop = new THREE.Color(0x5c4033);
  const furMid = new THREE.Color(0x3e2723);
  const furBelly = new THREE.Color(0x231511);
  const tmp = new THREE.Color();

  positions.push(0.40, 0.25, 0);
  colors.push(furMid.r, furMid.g, furMid.b);

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const yScale = cosT < 0 ? 0.78 : 1.08;
      positions.push(sl.x, sl.yOff + cosT * sl.ry * yScale, sinT * sl.rz);

      if (cosT > 0.15) {
        tmp.copy(furMid).lerp(furTop, clamp01((cosT - 0.15) / 0.85));
      } else {
        tmp.copy(furBelly).lerp(furMid, clamp01((cosT + 1.0) / 1.15));
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = radSegs + 1;
  for (let j = 0; j < radSegs; j++) indices.push(0, 1 + j + 1, 1 + j);
  for (let i = 0; i < slices.length - 1; i++) {
    const r0 = 1 + i * stride;
    const r1 = 1 + (i + 1) * stride;
    for (let j = 0; j < radSegs; j++) {
      indices.push(r0 + j, r0 + j + 1, r1 + j + 1, r0 + j, r1 + j + 1, r1 + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic banded black-and-ivory porcupine quill.
 */
function buildBandedQuillGeometry(length: number, radius: number): THREE.BufferGeometry {
  const segs = 5;
  const radSegs = 6;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cDark = new THREE.Color(0x18181b);
  const cIvory = new THREE.Color(0xfefce8);
  const cBand = [cIvory, cDark, cIvory, cDark, cIvory, cDark];
  const radii = [radius, radius * 0.95, radius * 0.82, radius * 0.62, radius * 0.34, 0.002];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const r = radii[i];
    const col = cBand[i];
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      colors.push(col.r, col.g, col.b);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    const r0 = i * stride;
    const r1 = (i + 1) * stride;
    for (let j = 0; j < radSegs; j++) {
      indices.push(r0 + j, r1 + j, r1 + j + 1, r0 + j, r1 + j + 1, r0 + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface QuillEntry {
  pivot: THREE.Group;
  restPitch: number;
  flarePitch: number;
  restRoll: number;
}

export class Porcupine3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly quills: QuillEntry[] = [];
  private readonly legs: { pivot: THREE.Group; phaseOffset: number }[] = [];

  private time = 0;
  private currentYaw = -0.22;
  private facingDir = 1;
  private flareBlend = 0;

  constructor(opts?: { scale?: number }) {
    const scale = opts?.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const furMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.90 });
    const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x1c120e, roughness: 0.88 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x452d24, roughness: 0.82 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.22 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.14 });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const quillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.04 });

    // 1. Arched Hunchback Body
    const torso = new THREE.Mesh(buildPorcupineBodyGeometry(), furMat);
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // 2. Blunt, Rounded Porcupine Head (tucked low into shoulders)
    this.headGroup.position.set(0.32, 0.25, 0);
    this.bodyPivot.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), muzzleMat);
    head.scale.set(1.12, 0.96, 0.98);
    head.position.set(0.08, 0.0, 0);
    this.headGroup.add(head);

    // Broad, blunt porcupine muzzle
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), muzzleMat);
    snout.scale.set(1.05, 0.88, 1.02);
    snout.position.set(0.22, -0.035, 0);
    this.headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), noseMat);
    nose.scale.set(0.85, 0.9, 1.15);
    nose.position.set(0.32, -0.025, 0);
    this.headGroup.add(nose);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
      eye.position.set(0.16, 0.05, side * 0.13);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.010, 6, 6), catchMat);
      glint.position.set(0.18, 0.062, side * 0.142);
      this.headGroup.add(glint);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), darkFurMat);
      ear.scale.set(0.55, 1.0, 0.85);
      ear.position.set(-0.02, 0.13, side * 0.13);
      this.headGroup.add(ear);
    }

    // 3. Dense Crested Mantle of ~66 Overlapping Banded Quills (crown -> arch -> rump -> tail)
    const crestQuillGeo = buildBandedQuillGeometry(0.46, 0.017);
    const mantleQuillGeo = buildBandedQuillGeometry(0.68, 0.020);
    const tailQuillGeo = buildBandedQuillGeometry(0.44, 0.018);

    const rows = [
      { x: 0.28, y: 0.40, count: 5, spreadZ: 0.14, restPitch: 0.82, flarePitch: 0.45, geo: crestQuillGeo },
      { x: 0.18, y: 0.48, count: 7, spreadZ: 0.21, restPitch: 0.94, flarePitch: 0.52, geo: mantleQuillGeo },
      { x: 0.06, y: 0.54, count: 9, spreadZ: 0.27, restPitch: 1.05, flarePitch: 0.58, geo: mantleQuillGeo },
      { x: -0.08, y: 0.56, count: 11, spreadZ: 0.30, restPitch: 1.12, flarePitch: 0.64, geo: mantleQuillGeo },
      { x: -0.22, y: 0.53, count: 11, spreadZ: 0.29, restPitch: 1.20, flarePitch: 0.72, geo: mantleQuillGeo },
      { x: -0.36, y: 0.48, count: 9, spreadZ: 0.24, restPitch: 1.28, flarePitch: 0.80, geo: mantleQuillGeo },
      { x: -0.49, y: 0.39, count: 7, spreadZ: 0.18, restPitch: 1.38, flarePitch: 0.92, geo: tailQuillGeo },
      { x: -0.60, y: 0.28, count: 5, spreadZ: 0.11, restPitch: 1.48, flarePitch: 1.08, geo: tailQuillGeo },
    ];

    for (const row of rows) {
      for (let i = 0; i < row.count; i++) {
        const t = row.count === 1 ? 0 : (i / (row.count - 1)) * 2 - 1;
        const pivot = new THREE.Group();
        pivot.position.set(
          row.x + (Math.abs(t) * -0.04),
          row.y - Math.abs(t) * 0.12,
          t * row.spreadZ
        );
        this.bodyPivot.add(pivot);

        const qMesh = new THREE.Mesh(row.geo, quillMat);
        pivot.add(qMesh);

        const restRoll = -t * 0.58;
        pivot.rotation.z = row.restPitch;
        pivot.rotation.x = restRoll;

        this.quills.push({
          pivot,
          restPitch: row.restPitch,
          flarePitch: row.flarePitch,
          restRoll,
        });
      }
    }

    // 4. Four Sturdy Paws
    const legSpecs = [
      { x: 0.18, z: 0.19, phaseOffset: 0 },
      { x: 0.18, z: -0.19, phaseOffset: Math.PI },
      { x: -0.32, z: 0.20, phaseOffset: Math.PI },
      { x: -0.32, z: -0.20, phaseOffset: 0 },
    ];
    for (const spec of legSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.x, 0.16, spec.z);
      this.bodyPivot.add(pivot);

      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.08, 6, 8), darkFurMat);
      limb.position.y = -0.06;
      pivot.add(limb);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), darkFurMat);
      paw.scale.set(1.25, 0.62, 1.0);
      paw.position.set(0.02, -0.13, 0);
      pivot.add(paw);

      this.legs.push({ pivot, phaseOffset: spec.phaseOffset });
    }
  }

  syncFromGame(
    state: {
      vx: number;
      isBristling: boolean;
      aimDir?: number;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    if (state.aimDir && Math.abs(state.vx) <= 6) {
      this.facingDir = state.aimDir >= 0 ? 1 : -1;
    } else if (Math.abs(state.vx) > 6) {
      this.facingDir = state.vx >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir >= 0 ? -0.22 : -Math.PI + 0.22;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 8);
    this.root.rotation.y = this.currentYaw;

    // Flare quills upright & rattle when defending or aiming his back!
    this.flareBlend = lerp(this.flareBlend, state.isBristling ? 1.0 : 0.0, clamp01(dt * 12));
    const rattle = state.isBristling ? Math.sin(this.time * 34) * 0.05 : 0;

    for (const q of this.quills) {
      q.pivot.rotation.z = lerp(q.restPitch, q.flarePitch, this.flareBlend) + rattle;
      q.pivot.rotation.x = q.restRoll * (1 + this.flareBlend * 0.22);
    }

    const isAimingWithBack = !!state.aimDir && state.isBristling;
    const isWalking = Math.abs(state.vx) > 8;

    if (isAimingWithBack) {
      // Crouch head slightly down so his quill-covered back & rump angle upward toward the aerial target!
      this.bodyPivot.position.y = Math.sin(this.time * 10) * 0.015;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, -0.18, clamp01(dt * 10));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, clamp01(dt * 8));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, -0.15, clamp01(dt * 10));
      for (const leg of this.legs) {
        leg.pivot.rotation.z = lerp(leg.pivot.rotation.z, 0, clamp01(dt * 10));
      }
    } else if (isWalking) {
      const walkCycle = this.time * 10;
      const stride = Math.sin(walkCycle);
      this.bodyPivot.position.y = Math.abs(stride) * 0.024;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0, clamp01(dt * 8));
      this.bodyPivot.rotation.x = stride * 0.05;
      this.headGroup.rotation.z = Math.sin(walkCycle * 2) * 0.04;
      for (const leg of this.legs) {
        leg.pivot.rotation.z = Math.sin(walkCycle + leg.phaseOffset) * 0.42;
      }
    } else {
      this.bodyPivot.position.y = Math.sin(this.time * 3) * 0.01;
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0, clamp01(dt * 8));
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, clamp01(dt * 8));
      this.headGroup.rotation.z = Math.sin(this.time * 4) * 0.05;
      for (const leg of this.legs) {
        leg.pivot.rotation.z = lerp(leg.pivot.rotation.z, 0, clamp01(dt * 10));
      }
    }
  }
}
