import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type OtterState = 'roam' | 'blow_bubble';

/**
 * Builds a sleek, sinuous river otter torso (+X chest/neck, -X rump/tail base)
 * with warm chestnut fur and a creamy-tan chest & belly.
 */
function buildOtterBodyGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.42, ry: 0.14, rz: 0.15, yOff: 0.25 }, // Slender neck
    { x: 0.24, ry: 0.19, rz: 0.20, yOff: 0.24 }, // Shoulders
    { x: -0.02, ry: 0.22, rz: 0.23, yOff: 0.23 }, // Supple torso
    { x: -0.30, ry: 0.20, rz: 0.22, yOff: 0.22 }, // Hips
    { x: -0.52, ry: 0.14, rz: 0.15, yOff: 0.20 }, // Rump
    { x: -0.64, ry: 0.08, rz: 0.09, yOff: 0.18 }, // Tail root
  ];

  const radSegs = 20;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const furTop = new THREE.Color(0x795548);
  const furSide = new THREE.Color(0x5d4037);
  const bellyCream = new THREE.Color(0xf3e5ab);
  const tmp = new THREE.Color();

  positions.push(0.46, 0.25, 0);
  colors.push(bellyCream.r, bellyCream.g, bellyCream.b);

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const yScale = cosT < 0 ? 0.82 : 1.04;
      positions.push(sl.x, sl.yOff + cosT * sl.ry * yScale, sinT * sl.rz);

      if (cosT > 0.1) {
        tmp.copy(furSide).lerp(furTop, clamp01((cosT - 0.1) / 0.9));
      } else if (cosT > -0.25) {
        tmp.copy(bellyCream).lerp(furSide, clamp01((cosT + 0.25) / 0.35));
      } else {
        tmp.copy(bellyCream);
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

interface WaterDrop {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class Otter3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly legs: { pivot: THREE.Group; isFront: boolean; phaseOffset: number }[] = [];

  private readonly poolGroup = new THREE.Group();
  private readonly droplets: WaterDrop[] = [];
  private readonly pearlMesh: THREE.Mesh;

  private readonly clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly worldPos = new THREE.Vector3();

  private time = 0;
  private currentYaw = -0.22;
  private facingDir = 1;
  private diveDepth = 0;
  private poolScale = 0;

  constructor(opts?: { scale?: number }) {
    const scale = opts?.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const clip = [this.clipPlane];
    const furMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, clippingPlanes: clip });
    const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.74, clippingPlanes: clip });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf3e5ab, roughness: 0.76, clippingPlanes: clip });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.20, clippingPlanes: clip });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.14, clippingPlanes: clip });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: clip });
    const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, clippingPlanes: clip });

    // 1. Sleek Torso
    const torso = new THREE.Mesh(buildOtterBodyGeometry(), furMat);
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // 2. Cute Whiskered Otter Head
    this.headGroup.position.set(0.42, 0.28, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), darkFurMat);
    skull.scale.set(1.12, 0.90, 1.02);
    skull.position.set(0.06, 0.01, 0);
    this.headGroup.add(skull);

    // Pale cream cheeks & muzzle
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), creamMat);
    muzzle.scale.set(1.05, 0.78, 1.10);
    muzzle.position.set(0.16, -0.04, 0);
    this.headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), noseMat);
    nose.scale.set(0.95, 0.75, 1.15);
    nose.position.set(0.27, -0.02, 0);
    this.headGroup.add(nose);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
      eye.position.set(0.15, 0.045, side * 0.105);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.010, 6, 6), catchMat);
      glint.position.set(0.17, 0.056, side * 0.116);
      this.headGroup.add(glint);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), darkFurMat);
      ear.scale.set(0.55, 0.95, 0.85);
      ear.position.set(-0.02, 0.11, side * 0.125);
      this.headGroup.add(ear);

      // Cute white whiskers
      for (const ang of [-0.18, 0.12]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.13, 4), whiskerMat);
        w.rotation.x = Math.PI / 2;
        w.rotation.z = side * (0.25 + ang);
        w.position.set(0.20, -0.045 + ang * 0.04, side * 0.13);
        this.headGroup.add(w);
      }
    }

    // Pearl held proudly when popping up!
    this.pearlMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.25,
      })
    );
    this.pearlMesh.position.set(0.32, 0.08, 0);
    this.pearlMesh.visible = false;
    this.headGroup.add(this.pearlMesh);

    // 3. Long Tapered Otter Tail
    this.tailPivot.position.set(-0.58, 0.19, 0);
    this.bodyPivot.add(this.tailPivot);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.54, 10), darkFurMat);
    tail.rotation.z = Math.PI / 2 + 0.14;
    tail.position.set(-0.24, -0.02, 0);
    this.tailPivot.add(tail);

    // 4. Four Short Webbed Paws
    const legSpecs = [
      { x: 0.22, z: 0.16, isFront: true, phaseOffset: 0 },
      { x: 0.22, z: -0.16, isFront: true, phaseOffset: Math.PI },
      { x: -0.30, z: 0.17, isFront: false, phaseOffset: Math.PI },
      { x: -0.30, z: -0.17, isFront: false, phaseOffset: 0 },
    ];
    for (const spec of legSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.x, 0.14, spec.z);
      this.bodyPivot.add(pivot);

      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.07, 6, 8), darkFurMat);
      limb.position.y = -0.05;
      pivot.add(limb);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.060, 8, 6), darkFurMat);
      paw.scale.set(1.35, 0.45, 1.15);
      paw.position.set(0.025, -0.11, 0);
      pivot.add(paw);

      this.legs.push({ pivot, isFront: spec.isFront, phaseOffset: spec.phaseOffset });
    }

    // 5. Sparkling 3D Stream Pool & Splash Droplets
    this.poolGroup.position.set(0.16, 0.03, 0);
    this.poolGroup.scale.setScalar(0.001);
    this.poolGroup.visible = false;
    this.root.add(this.poolGroup);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.78,
    });
    const poolDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.04, 20), waterMat);
    this.poolGroup.add(poolDisc);

    const foamRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.04, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
    );
    foamRing.rotation.x = Math.PI / 2;
    foamRing.position.y = 0.02;
    this.poolGroup.add(foamRing);

    const dropGeo = new THREE.SphereGeometry(0.045, 7, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(dropGeo, dropMat);
      mesh.visible = false;
      this.root.add(mesh);
      this.droplets.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 });
    }
  }

  private updateDroplets(dt: number, splashing: boolean) {
    for (const d of this.droplets) {
      if (d.life > 0) {
        d.life -= dt;
        d.vy -= 8.0 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        d.mesh.scale.setScalar(Math.max(0.01, clamp01(d.life / d.maxLife)));
        if (d.life <= 0 || d.mesh.position.y < 0) {
          d.life = 0;
          d.mesh.visible = false;
        }
      } else if (splashing && Math.random() < dt * 16) {
        d.life = 0.35 + Math.random() * 0.25;
        d.maxLife = d.life;
        d.mesh.position.set(0.16 + (Math.random() - 0.5) * 0.28, 0.08, (Math.random() - 0.5) * 0.28);
        d.vx = (Math.random() - 0.5) * 2.2;
        d.vy = 1.8 + Math.random() * 1.4;
        d.vz = (Math.random() - 0.5) * 1.8;
        d.mesh.visible = true;
      }
    }
  }

  syncFromGame(
    state: {
      vx: number;
      otterState: OtterState;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    this.group.getWorldPosition(this.worldPos);
    this.clipPlane.constant = -this.worldPos.y + 0.04;

    if (Math.abs(state.vx) > 6) {
      this.facingDir = state.vx >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir >= 0 ? -0.22 : -Math.PI + 0.22;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 9);
    this.root.rotation.y = this.currentYaw;

    const st = state.otterState;
    const showPool = st === 'blow_bubble';

    this.poolScale = lerp(this.poolScale, showPool ? 1.0 : 0.0, clamp01(dt * 8));
    this.poolGroup.visible = this.poolScale > 0.05;
    this.poolGroup.scale.setScalar(Math.max(0.01, this.poolScale));
    this.poolGroup.rotation.y += dt * 1.2;

    this.pearlMesh.visible = false;
    this.updateDroplets(dt, st === 'blow_bubble');

    if (st === 'blow_bubble') {
      // Splash in stream pool, tilt head skyward, and blow a shimmering bubble!
      this.bodyPivot.position.y = Math.abs(Math.sin(this.time * 10)) * 0.03;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0.24, clamp01(dt * 10));
      this.headGroup.rotation.z = lerp(this.headGroup.rotation.z, 0.48 + Math.sin(this.time * 12) * 0.06, clamp01(dt * 12));
      this.tailPivot.rotation.y = Math.sin(this.time * 14) * 0.35;
      for (const leg of this.legs) {
        leg.pivot.rotation.z = Math.sin(this.time * 12 + leg.phaseOffset) * 0.28;
      }
    } else if (Math.abs(state.vx) > 8) {
      // Playful bounding otter lope
      const walkCycle = this.time * 12;
      const lope = Math.sin(walkCycle);
      this.bodyPivot.position.y = Math.abs(lope) * 0.045;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = Math.cos(walkCycle) * 0.10;
      this.headGroup.rotation.z = -Math.cos(walkCycle) * 0.06;
      this.tailPivot.rotation.y = Math.sin(walkCycle * 0.5) * 0.28;
      this.tailPivot.rotation.z = Math.sin(walkCycle) * 0.12;
      for (const leg of this.legs) {
        leg.pivot.rotation.z = Math.sin(walkCycle + leg.phaseOffset) * 0.52;
      }
    } else {
      // Idle curious head tilt & tail sway
      this.bodyPivot.position.y = Math.sin(this.time * 3) * 0.012;
      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, 0, clamp01(dt * 10));
      this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, 0, clamp01(dt * 8));
      this.headGroup.rotation.z = Math.sin(this.time * 2.5) * 0.08;
      this.headGroup.rotation.y = Math.sin(this.time * 1.8) * 0.16;
      this.tailPivot.rotation.y = Math.sin(this.time * 4) * 0.22;
      for (const leg of this.legs) {
        leg.pivot.rotation.z = lerp(leg.pivot.rotation.z, 0, clamp01(dt * 10));
      }
    }
  }
}
