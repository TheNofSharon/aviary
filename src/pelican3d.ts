import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type PelicanState = 'patrol' | 'suck' | 'holding' | 'release';

/**
 * Smooth lofted pelican body + upright S-curved neck (+X forward, +Y up).
 */
function buildPelicanBodyAndNeckGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.28, ry: 0.11, rz: 0.11, yOff: 0.56 }, // Top of upright S-neck (head base)
    { x: 0.22, ry: 0.12, rz: 0.12, yOff: 0.42 }, // Upper neck curve
    { x: 0.26, ry: 0.14, rz: 0.15, yOff: 0.26 }, // Lower neck base curving forward into chest
    { x: 0.22, ry: 0.25, rz: 0.24, yOff: 0.08 }, // Broad chest
    { x: -0.04, ry: 0.27, rz: 0.27, yOff: 0.02 }, // Plump boat-shaped belly
    { x: -0.32, ry: 0.23, rz: 0.23, yOff: 0.04 }, // Mid back / hips
    { x: -0.56, ry: 0.14, rz: 0.15, yOff: 0.09 }, // Tapered rump
    { x: -0.70, ry: 0.05, rz: 0.07, yOff: 0.13 }, // Tail base
  ];

  const radSegs = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pureWhite = new THREE.Color(0xffffff);
  const softGrey = new THREE.Color(0xe2e8f0);
  const warmCream = new THREE.Color(0xfef3c7);
  const tmp = new THREE.Color();

  positions.push(0.30, 0.62, 0);
  colors.push(pureWhite.r, pureWhite.g, pureWhite.b);

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      positions.push(sl.x, sl.yOff + cosT * sl.ry, sinT * sl.rz);
      tmp.copy(cosT > -0.15 ? pureWhite : softGrey);
      if (i >= 2 && i <= 4 && cosT < 0.2) tmp.lerp(warmCream, 0.22);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = radSegs + 1;
  for (let j = 0; j < radSegs; j++) indices.push(0, 1 + j, 1 + j + 1);
  for (let i = 0; i < slices.length - 1; i++) {
    const r0 = 1 + i * stride;
    const r1 = 1 + (i + 1) * stride;
    for (let j = 0; j < radSegs; j++) {
      indices.push(r0 + j, r1 + j + 1, r0 + j + 1, r0 + j, r1 + j, r1 + j + 1);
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
 * Long, straight, flat-bottomed upper pelican bill (0 -> 0.84 along +X).
 */
function buildUpperBillGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.00, top: 0.085, bot: 0.0, w: 0.082 },
    { x: 0.24, top: 0.062, bot: 0.0, w: 0.068 },
    { x: 0.56, top: 0.052, bot: 0.0, w: 0.072 }, // Slightly broad spooned bill
    { x: 0.78, top: 0.036, bot: 0.0, w: 0.056 },
    { x: 0.86, top: 0.010, bot: -0.01, w: 0.016 },
  ];

  const radSegs = 16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const hornCream = new THREE.Color(0xfef08a);
  const culmenGold = new THREE.Color(0xf59e0b);
  const coralTip = new THREE.Color(0xf97316);
  const tmp = new THREE.Color();

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    const u = i / (slices.length - 1);
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const y = cosT > 0 ? cosT * sl.top : sl.bot + cosT * 0.012;
      const z = sinT * sl.w;
      positions.push(sl.x, y, z);

      tmp.copy(cosT > 0.4 ? culmenGold : hornCream).lerp(coralTip, Math.max(0, (u - 0.65) / 0.35));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < slices.length - 1; i++) {
    const r0 = i * stride;
    const r1 = (i + 1) * stride;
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
 * Clean, graceful pelican throat pouch hanging in a smooth arc from chin to bill tip.
 */
function buildPouchGeometry(): THREE.BufferGeometry {
  const slices = [
    { x: 0.00, drop: 0.08, w: 0.075 },
    { x: 0.18, drop: 0.16, w: 0.115 },
    { x: 0.42, drop: 0.14, w: 0.105 },
    { x: 0.64, drop: 0.08, w: 0.068 },
    { x: 0.80, drop: 0.015, w: 0.020 },
  ];

  const radSegs = 16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rimGold = new THREE.Color(0xfbbf24);
  const pouchOrange = new THREE.Color(0xf97316);
  const deepCoral = new THREE.Color(0xea580c);
  const tmp = new THREE.Color();

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const y = cosT > 0 ? cosT * 0.012 : cosT * sl.drop;
      positions.push(sl.x, y, sinT * sl.w);

      tmp.copy(cosT > 0 ? rimGold : pouchOrange).lerp(deepCoral, clamp01(-cosT * 0.55));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < slices.length - 1; i++) {
    const r0 = i * stride;
    const r1 = (i + 1) * stride;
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

export class Pelican3D {
  readonly group = new THREE.Group();
  private readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly billGroup = new THREE.Group();
  private readonly upperBeakPivot = new THREE.Group();
  private readonly lowerBeakPivot = new THREE.Group();
  private readonly pouchMesh: THREE.Mesh;
  private readonly wingL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly suctionRings: THREE.Mesh[] = [];

  private time = 0;
  private currentYaw = -0.22;
  private facingDir = 1;
  private beakOpen = 0;
  private pouchFullness = 0;

  constructor(opts?: { scale?: number }) {
    const scale = opts?.scale ?? 1.0;
    this.group.scale.setScalar(scale);
    this.group.add(this.root);
    this.root.rotation.y = this.currentYaw;
    this.root.add(this.bodyPivot);

    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.70 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.76 });
    const billMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.04 });
    const hookMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32 });
    const pouchMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0xea580c,
      emissiveIntensity: 0.08,
      roughness: 0.48,
    });
    const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.12 });
    const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const footMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.58 });

    // 1. Body + Upright S-Curved Neck
    const torso = new THREE.Mesh(buildPelicanBodyAndNeckGeometry(), bodyMat);
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // 2. Sculpted Tail Fan
    const tailFeatherGeo = new THREE.SphereGeometry(0.095, 10, 8);
    tailFeatherGeo.scale(2.0, 0.22, 0.65);
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(tailFeatherGeo, Math.abs(i) === 2 ? slateMat : whiteMat);
      f.position.set(-0.74 - (2 - Math.abs(i)) * 0.03, 0.13, i * 0.055);
      f.rotation.y = i * 0.16;
      f.rotation.z = -0.10;
      this.bodyPivot.add(f);
    }

    // 3. Streamlined Pelican Head perched atop the S-neck
    this.headGroup.position.set(0.30, 0.60, 0);
    this.bodyPivot.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), whiteMat);
    skull.scale.set(1.38, 0.92, 0.88);
    skull.position.set(0.04, 0.0, 0);
    this.headGroup.add(skull);

    // Swept nape crest feathers
    const crestGeo = new THREE.SphereGeometry(0.065, 10, 8);
    crestGeo.scale(1.9, 0.40, 0.50);
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(crestGeo, whiteMat);
      c.position.set(-0.14 - i * 0.03, 0.06 - i * 0.04, 0);
      c.rotation.z = 0.35 + i * 0.22;
      this.headGroup.add(c);
    }

    // Soft pale-gold face patch + clean glossy eyes with catchlights
    for (const side of [-1, 1]) {
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), cheekMat);
      patch.scale.set(1.2, 0.85, 0.45);
      patch.position.set(0.11, 0.015, side * 0.105);
      this.headGroup.add(patch);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), eyeMat);
      eye.position.set(0.115, 0.030, side * 0.118);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), catchMat);
      glint.position.set(0.132, 0.042, side * 0.136);
      this.headGroup.add(glint);
    }

    // 4. Long Pelican Bill & Clean Hanging Pouch (angled gracefully downward!)
    this.billGroup.position.set(0.14, -0.01, 0);
    this.billGroup.rotation.z = -0.22; // Classic downward-angled pelican bill!
    this.headGroup.add(this.billGroup);

    this.billGroup.add(this.upperBeakPivot);
    const upperBill = new THREE.Mesh(buildUpperBillGeometry(), billMat);
    upperBill.castShadow = true;
    this.upperBeakPivot.add(upperBill);

    const hook = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 8), hookMat);
    hook.rotation.z = Math.PI - 0.35;
    hook.position.set(0.86, -0.035, 0);
    this.upperBeakPivot.add(hook);

    this.lowerBeakPivot.position.set(0.0, -0.01, 0);
    this.billGroup.add(this.lowerBeakPivot);
    this.pouchMesh = new THREE.Mesh(buildPouchGeometry(), pouchMat);
    this.lowerBeakPivot.add(this.pouchMesh);

    // 5. Swirling Suction Wind Rings
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32 + i * 0.11, 0.020, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65 })
      );
      ring.rotation.y = Math.PI / 2;
      ring.visible = false;
      this.billGroup.add(ring);
      this.suctionRings.push(ring);
    }

    // 6. Broad Arched Gull-Wing Pelican Wings (inner wing + bent outer primary wing!)
    const makeGullWing = (side: number) => {
      const w = new THREE.Group();
      w.position.set(0.02, 0.18, side * 0.20);

      // Inner wing (angled slightly upward & outward)
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), whiteMat);
      inner.scale.set(1.25, 0.22, 1.55);
      inner.position.set(-0.02, 0.05, side * 0.30);
      inner.rotation.x = side * 0.14;
      inner.castShadow = true;
      w.add(inner);

      // Outer wing primaries (bent slightly downward & swept back)
      const featherGeo = new THREE.SphereGeometry(0.115, 10, 8);
      featherGeo.scale(1.85, 0.16, 0.72);
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const f = new THREE.Mesh(featherGeo, i >= 2 ? slateMat : whiteMat);
        f.position.set(-0.10 - u * 0.18, 0.08 - u * 0.08, side * (0.52 + u * 0.56));
        f.rotation.y = side * (-0.22 - u * 0.24);
        f.rotation.x = side * -0.14;
        f.scale.setScalar(1.0 - u * 0.18);
        f.castShadow = true;
        w.add(f);
      }
      return w;
    };
    this.wingL = makeGullWing(-1);
    this.wingR = makeGullWing(1);
    this.bodyPivot.add(this.wingL, this.wingR);

    // 7. Webbed Orange Feet tucked back
    const footGeo = new THREE.SphereGeometry(0.075, 8, 6);
    footGeo.scale(1.4, 0.26, 1.1);
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(-0.34, -0.18, side * 0.12);
      foot.rotation.z = -0.28;
      this.bodyPivot.add(foot);
    }
  }

  syncFromGame(
    state: {
      vx: number;
      vy: number;
      pelicanState: PelicanState;
      heldCount: number;
    },
    dtRaw: number
  ) {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.time += dt;

    if (Math.abs(state.vx) > 8) {
      this.facingDir = state.vx >= 0 ? 1 : -1;
    }

    const targetYaw = this.facingDir >= 0 ? -0.22 : -Math.PI + 0.22;
    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * clamp01(dt * 8);
    this.root.rotation.y = this.currentYaw;

    const st = state.pelicanState;
    const isSucking = st === 'suck';
    const isReleasing = st === 'release';
    const targetOpen = isSucking ? 1.0 : isReleasing ? 0.90 : 0.0;
    this.beakOpen = lerp(this.beakOpen, targetOpen, clamp01(dt * 12));

    this.upperBeakPivot.rotation.z = this.beakOpen * 0.30;
    this.lowerBeakPivot.rotation.z = -this.beakOpen * 0.65;
    this.billGroup.rotation.z = lerp(this.billGroup.rotation.z, isSucking ? 0.04 : -0.22, clamp01(dt * 10));

    // Sleek pouch when empty -> inflates linearly like a balloon with heldCount (no cap), deflates back to normal when empty
    const targetFull = Math.max(0, state.heldCount) * 0.32;
    this.pouchFullness = lerp(this.pouchFullness, targetFull, clamp01(dt * 7));
    const jiggle = state.heldCount > 0 ? Math.sin(this.time * 9) * 0.05 : 0;
    this.pouchMesh.scale.set(
      1.0 + this.pouchFullness * 0.08,
      0.55 + this.pouchFullness * 0.95 + jiggle,
      0.85 + this.pouchFullness * 0.85
    );

    for (let i = 0; i < this.suctionRings.length; i++) {
      const ring = this.suctionRings[i];
      ring.visible = isSucking;
      if (isSucking) {
        const phase = (this.time * 2.8 + i * 0.33) % 1;
        ring.position.x = lerp(1.55, 0.65, phase);
        ring.scale.setScalar(lerp(1.3, 0.35, phase));
        ring.rotation.x += dt * 7;
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.75;
      }
    }

    // Broad, slow, majestic pelican wingbeat
    const flapSpeed = isSucking ? 12 : 6.0;
    const flap = Math.sin(this.time * flapSpeed) * (isSucking ? 0.48 : 0.34);
    this.wingL.rotation.x = -flap;
    this.wingR.rotation.x = flap;

    this.bodyPivot.position.y = Math.sin(this.time * 3.5) * 0.05;
    const targetPitch = isSucking ? 0.08 : clamp01(Math.abs(state.vy) / 220) * (state.vy < 0 ? 0.16 : -0.12);
    this.bodyPivot.rotation.z = lerp(this.bodyPivot.rotation.z, targetPitch, clamp01(dt * 6));
  }
}
