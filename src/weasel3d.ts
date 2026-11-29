import * as THREE from 'three';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function colorizeGeo(
  g: THREE.BufferGeometry,
  fn: (x: number, y: number, z: number) => THREE.Color
) {
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export interface WeaselPalette {
  fur: number;
  furDark: number;
  belly: number;
  nose: number;
  eye: number;
  tailTip: number;
}

export const WEASEL_PALETTES: Record<string, WeaselPalette> = {
  stoat: {
    fur: 0x9a4f28,     // Rich russet-chestnut coat
    furDark: 0x5c2d14, // Deep chestnut shading
    belly: 0xf6eedc,   // Creamy-white throat & belly
    nose: 0xe11d48,    // Pink nose
    eye: 0x111111,     // Glossy black eyes
    tailTip: 0x18181b, // Signature stoat black tail tip
  },
};

export type WeaselAnimState = 'patrol' | 'periscope' | 'dash' | 'lunge' | 'burrow' | 'climb_trunk' | 'dash_branch';

export class Weasel3D {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();

  private spinePivot = new THREE.Group();
  private frontBody = new THREE.Group();
  private rearBody = new THREE.Group();
  private headGroup = new THREE.Group();
  private tailBase = new THREE.Group();
  private tailMid = new THREE.Group();

  private legFL = new THREE.Group();
  private legFR = new THREE.Group();
  private legBL = new THREE.Group();
  private legBR = new THREE.Group();

  private phase = Math.random() * Math.PI * 2;
  private time = 0;
  private standBlend = 0;
  private burrowBlend = 0;

  constructor(opts: { palette?: string; scale?: number } = {}) {
    const pal = WEASEL_PALETTES[opts.palette ?? 'stoat'] ?? WEASEL_PALETTES.stoat;
    const scale = opts.scale ?? 1.18;

    this.group.add(this.root);
    this.root.scale.setScalar(scale);

    const furMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.0 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x2c161c, roughness: 0.32 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: pal.eye, roughness: 0.14, metalness: 0.2 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.4 });

    const furMid = new THREE.Color(pal.fur);
    const furDark = new THREE.Color(pal.furDark);
    const bellyCream = new THREE.Color(pal.belly);
    const tipBlack = new THREE.Color(pal.tailTip);
    const earInnerCol = new THREE.Color(0xd6b89c);

    // Spine pivot sits at the hips/rear-mid so rearing up ("periscope") pivots cleanly on hind legs
    this.spinePivot.position.set(-0.25, 0.26, 0);
    this.root.add(this.spinePivot);

    // 1. Sculpted Rear Haunches
    const rearGeo = new THREE.SphereGeometry(1, 22, 16);
    const rp = rearGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      let x = rp.getX(i);
      let y = rp.getY(i);
      let z = rp.getZ(i);
      const t = (x + 1) * 0.5;
      const profile = 0.86 + 0.14 * Math.sin(t * Math.PI);
      x = x * 0.36 + 0.08;
      y = y * 0.165 * profile;
      z *= 0.155 * profile;
      rp.setXYZ(i, x, y, z);
    }
    rearGeo.computeVertexNormals();
    colorizeGeo(rearGeo, (_x, y) => {
      const bellyMix = sstep(-0.02, 0.11, -y);
      const dorsal = furMid.clone().lerp(furDark, sstep(0.02, 0.15, y) * 0.65);
      return dorsal.lerp(bellyCream, bellyMix * 0.92);
    });
    this.rearBody.add(new THREE.Mesh(rearGeo, furMat));
    this.spinePivot.add(this.rearBody);

    // 2. Lithe Front Torso / Shoulders (overlaps rear smoothly at spinePivot)
    this.frontBody.position.set(0.28, 0.01, 0);
    this.spinePivot.add(this.frontBody);

    const frontGeo = new THREE.SphereGeometry(1, 22, 16);
    const fp = frontGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      let x = fp.getX(i);
      let y = fp.getY(i);
      let z = fp.getZ(i);
      const t = (x + 1) * 0.5; // 0 = waist, 1 = chest
      const profile = 0.88 + 0.12 * Math.sin(t * Math.PI);
      x = x * 0.38 + 0.24;
      y = y * 0.16 * profile + (t > 0.6 ? 0.025 * (t - 0.6) : 0);
      z *= 0.15 * profile;
      fp.setXYZ(i, x, y, z);
    }
    frontGeo.computeVertexNormals();
    colorizeGeo(frontGeo, (_x, y) => {
      const bellyMix = sstep(-0.01, 0.10, -y);
      const dorsal = furMid.clone().lerp(furDark, sstep(0.02, 0.14, y) * 0.65);
      return dorsal.lerp(bellyCream, bellyMix * 0.92);
    });
    this.frontBody.add(new THREE.Mesh(frontGeo, furMat));

    // 3. Sleek Sculpted Neck & Mustelid Head (NO cone snout or clown nose!)
    this.headGroup.position.set(0.56, 0.12, 0);
    this.frontBody.add(this.headGroup);

    const neckGeo = new THREE.SphereGeometry(1, 18, 14);
    neckGeo.scale(0.16, 0.135, 0.125);
    colorizeGeo(neckGeo, (_x, y) => furMid.clone().lerp(bellyCream, sstep(-0.01, 0.09, -y) * 0.88));
    const neck = new THREE.Mesh(neckGeo, furMat);
    neck.position.set(-0.04, -0.04, 0);
    neck.rotation.z = 0.45;
    this.headGroup.add(neck);

    const skullGeo = new THREE.SphereGeometry(1, 22, 16);
    const sp = skullGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      let x = sp.getX(i);
      let y = sp.getY(i);
      let z = sp.getZ(i);
      const t = (x + 1) * 0.5; // 0 = back of skull, 1 = nose tip
      const taper = t > 0.42 ? 1.0 - (t - 0.42) * 0.68 : 1.0;
      x = x * 0.22 + 0.13;
      y = y * 0.125 * taper + (t > 0.55 ? -0.015 * (t - 0.55) : 0);
      z *= 0.138 * taper;
      sp.setXYZ(i, x, y, z);
    }
    skullGeo.computeVertexNormals();
    colorizeGeo(skullGeo, (x, y) => {
      const chinMix = sstep(0.0, 0.08, -y) * sstep(0.02, 0.22, x);
      const dorsal = furMid.clone().lerp(furDark, sstep(0.04, 0.12, y) * 0.55);
      return dorsal.lerp(bellyCream, chinMix * 0.9);
    });
    this.headGroup.add(new THREE.Mesh(skullGeo, furMat));

    // Small dark-rose button nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), noseMat);
    nose.scale.set(0.85, 0.75, 1.05);
    nose.position.set(0.345, 0.018, 0);
    this.headGroup.add(nose);

    for (const side of [-1, 1]) {
      // Keen dark eyes with glint & subtle brow
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), eyeMat);
      eye.position.set(0.18, 0.055, side * 0.095);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), glintMat);
      glint.position.set(0.198, 0.066, side * 0.106);
      this.headGroup.add(glint);

      // Rounded cupped weasel ears
      const earGeo = new THREE.SphereGeometry(0.062, 10, 10);
      earGeo.scale(0.45, 1.0, 0.88);
      colorizeGeo(earGeo, (x) =>
        furDark.clone().lerp(earInnerCol, sstep(0.005, 0.025, x) * 0.75)
      );
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.position.set(0.01, 0.125, side * 0.095);
      ear.rotation.y = side * -0.25;
      ear.rotation.x = side * 0.18;
      this.headGroup.add(ear);
    }

    // 4. Sculpted Agile Legs & Paws
    const buildLeg = (parent: THREE.Group, x: number, y: number, z: number, isBack: boolean) => {
      const hip = new THREE.Group();
      hip.position.set(x, y, z);

      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(isBack ? -0.02 : 0.01, -0.08, 0),
        new THREE.Vector3(0.02, -0.18, 0),
      ]);
      const legGeo = new THREE.TubeGeometry(legCurve, 8, isBack ? 0.054 : 0.046, 8, false);
      colorizeGeo(legGeo, (_lx, ly) => furMid.clone().lerp(bellyCream, sstep(-0.12, -0.17, ly)));
      hip.add(new THREE.Mesh(legGeo, furMat));

      const pawGeo = new THREE.SphereGeometry(0.048, 10, 8);
      pawGeo.scale(1.38, 0.62, 0.95);
      colorizeGeo(pawGeo, () => bellyCream.clone());
      const paw = new THREE.Mesh(pawGeo, furMat);
      paw.position.set(0.04, -0.195, 0);
      hip.add(paw);

      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 5), clawMat);
      claw.rotation.z = -Math.PI * 0.45;
      claw.position.set(0.095, -0.20, 0);
      hip.add(claw);

      parent.add(hip);
      return hip;
    };

    this.legFL = buildLeg(this.frontBody, 0.44, -0.05, 0.105, false);
    this.legFR = buildLeg(this.frontBody, 0.44, -0.05, -0.105, false);
    this.legBL = buildLeg(this.rearBody, -0.08, -0.05, 0.115, true);
    this.legBR = buildLeg(this.rearBody, -0.08, -0.05, -0.115, true);

    // 5. Long Bushy Tapered Tail with Smoothly Blended Black Stoat Tip
    this.tailBase.position.set(-0.22, 0.03, 0);
    this.rearBody.add(this.tailBase);

    const tailProxGeo = new THREE.SphereGeometry(1, 16, 12);
    tailProxGeo.scale(0.22, 0.068, 0.068);
    colorizeGeo(tailProxGeo, () => furMid.clone());
    const tailProx = new THREE.Mesh(tailProxGeo, furMat);
    tailProx.position.set(-0.16, 0.02, 0);
    this.tailBase.add(tailProx);

    this.tailMid.position.set(-0.32, 0.03, 0);
    this.tailBase.add(this.tailMid);

    const tailTipGeo = new THREE.SphereGeometry(1, 18, 12);
    const ttp = tailTipGeo.attributes.position;
    for (let i = 0; i < ttp.count; i++) {
      let x = ttp.getX(i);
      let y = ttp.getY(i);
      let z = ttp.getZ(i);
      const t = (x + 1) * 0.5; // 0 = tip end (-X), 1 = base (+X)
      const taper = 0.22 + 0.78 * Math.sin(Math.pow(t, 0.6) * Math.PI * 0.55);
      x = x * 0.20 - 0.14;
      y *= 0.068 * taper;
      z *= 0.068 * taper;
      ttp.setXYZ(i, x, y, z);
    }
    tailTipGeo.computeVertexNormals();
    colorizeGeo(tailTipGeo, (x) =>
      tipBlack.clone().lerp(furMid, sstep(-0.18, 0.04, x))
    );
    this.tailMid.add(new THREE.Mesh(tailTipGeo, furMat));
  }

  syncFromGame(
    state: {
      dir: number;
      vx: number;
      vy: number;
      weaselState: WeaselAnimState;
      forward?: THREE.Vector3;
      normal?: THREE.Vector3;
    },
    dt: number
  ) {
    this.time += dt;
    const speed = Math.hypot(state.vx, state.vy);
    const isPeriscope = state.weaselState === 'periscope';
    const isLunge = state.weaselState === 'lunge';
    const isBurrow = state.weaselState === 'burrow';
    const isDash = state.weaselState === 'dash' || state.weaselState === 'dash_branch' || state.weaselState === 'climb_trunk';

    // Align cleanly to 3D trunk/branch surface when climbing, or flat yaw on ground/air
    if (state.forward && state.normal && state.forward.lengthSq() > 1e-6 && state.normal.lengthSq() > 1e-6) {
      const xAxis = state.forward.clone().normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, state.normal);
      if (zAxis.lengthSq() > 1e-6) {
        zAxis.normalize();
        const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
        const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
        const targetQuat = new THREE.Quaternion().setFromRotationMatrix(mat);
        this.root.quaternion.slerp(targetQuat, clamp01(dt * 12));
      }
    } else {
      const targetYaw = state.dir >= 0 ? 0 : Math.PI;
      const targetQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, targetYaw, 0));
      this.root.quaternion.slerp(targetQuat, clamp01(dt * 30));
    }

    // Smooth blend into Periscope ("war-dance" hind-leg stand) & Burrow dive
    this.standBlend = lerp(this.standBlend, isPeriscope ? 1 : 0, clamp01(dt * 12));
    this.burrowBlend = lerp(this.burrowBlend, isBurrow ? 1 : 0, clamp01(dt * 14));

    const strideRate = isDash ? 16.5 : 10.5;
    if (speed > 12 && !isPeriscope) {
      this.phase += dt * strideRate;
    }

    // Bounding "inchworm" gallop: spine arches up as legs pull together, stretches flat as legs kick out
    const bound = speed > 15 && !isPeriscope && !isLunge ? Math.sin(this.phase) : 0;
    const boundCos = speed > 15 && !isPeriscope && !isLunge ? Math.cos(this.phase) : 0;

    // Spine pivot vertical hop + burrow sink
    const hopY = Math.max(0, bound) * (isDash ? 0.16 : 0.08) * (1 - this.standBlend);
    const burrowY = -this.burrowBlend * 0.55;
    this.spinePivot.position.y = 0.26 + hopY + burrowY;

    // Pitch entire body: periscope rears up ~65 deg; lunge tilts along velocity; burrow pitches nose down
    let bodyPitch = 0;
    if (isLunge) {
      bodyPitch = clamp01(Math.abs(state.vy) / 420) * (state.vy < 0 ? 0.42 : -0.45);
    } else if (isBurrow) {
      bodyPitch = -0.85 * this.burrowBlend;
    } else {
      bodyPitch = this.standBlend * 1.12 + boundCos * 0.14 * (1 - this.standBlend);
    }
    this.spinePivot.rotation.z = lerp(this.spinePivot.rotation.z, bodyPitch, clamp01(dt * 14));

    // Mid-spine arch! Front torso bows relative to rear torso during bounding gallop
    const spineArch = isPeriscope
      ? -0.25
      : isLunge
        ? 0.08
        : -0.22 * bound * (1 - this.standBlend);
    this.frontBody.rotation.z = spineArch;

    // Head counter-balances so it always looks ahead / sniffs around when periscoping
    if (isPeriscope) {
      this.headGroup.rotation.z = -0.85;
      this.headGroup.rotation.y = Math.sin(this.time * 11) * 0.28;
    } else {
      this.headGroup.rotation.z = -spineArch * 0.7;
      this.headGroup.rotation.y = Math.sin(this.time * 5) * 0.06;
    }

    // Bounding leg pairs (front pair vs back pair out of phase!)
    if (isPeriscope) {
      this.legFL.rotation.z = -0.95;
      this.legFR.rotation.z = -0.95;
      this.legBL.rotation.z = -1.05;
      this.legBR.rotation.z = -1.05;
    } else if (isLunge) {
      this.legFL.rotation.z = 0.65;
      this.legFR.rotation.z = 0.55;
      this.legBL.rotation.z = -0.75;
      this.legBR.rotation.z = -0.68;
    } else {
      const amp = speed > 15 ? (isDash ? 0.85 : 0.62) : 0.05;
      this.legFL.rotation.z = Math.sin(this.phase) * amp;
      this.legFR.rotation.z = Math.sin(this.phase + 0.35) * amp;
      this.legBL.rotation.z = -Math.sin(this.phase) * amp;
      this.legBR.rotation.z = -Math.sin(this.phase + 0.35) * amp;
    }

    // Whipping black-tipped tail
    const tailWag = Math.sin(this.time * (isDash ? 14 : 7)) * 0.24;
    this.tailBase.rotation.z = isPeriscope ? -0.6 : 0.25 + boundCos * 0.2;
    this.tailBase.rotation.y = tailWag;
    this.tailMid.rotation.y = Math.sin(this.time * (isDash ? 14 : 7) - 0.8) * 0.28;
    this.tailMid.rotation.z = 0.15 + bound * 0.18;
  }
}
