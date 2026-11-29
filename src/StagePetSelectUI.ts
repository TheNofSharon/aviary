import Phaser from 'phaser';
import { PETS, getUnlockedPets, getWorldAndStage } from './data';
import { playButtonClickSound } from './audio';
import { ensurePetPortraits3D, PetShowcase3D } from './ShopHabitat3D';
import { getActivePetSynergies, getSynergyPartnersForPet } from './synergies';

const W = 1280;
const H = 720;
const FONT = 'Trebuchet MS, Verdana, sans-serif';

export interface StagePetSelectOptions {
  mode: 'briefing' | 'restart';
  level: number;
  maxUnlockedLevel: number;
  chosen: Set<string>;
  depthBase?: number;
  onConfirm: (pets: string[]) => void;
  onCancel?: () => void;
  onMenu?: () => void;
  onStages?: () => void;
  onPrevLevel?: () => void;
  onNextLevel?: () => void;
  toast: (msg: string) => void;
}

export interface StagePetSelectHandle {
  showcase3D: PetShowcase3D;
  items: Phaser.GameObjects.GameObject[];
}

/**
 * Shared Steampunk Brass "CHOOSE YOUR PETS" UI used by both MenuScene's stage briefing
 * and AviaryScene's restart-level companion selector, powered by 3D portraits and a
 * live animated 3D PetShowcase3D.
 */
export function renderStagePetSelectUI(scene: Phaser.Scene, opts: StagePetSelectOptions): StagePetSelectHandle {
  const items: Phaser.GameObjects.GameObject[] = [];
  const d = opts.depthBase ?? 0;
  const ws = getWorldAndStage(opts.level);
  const isWorld5 = ws.worldId === 5;
  const unlocked = getUnlockedPets(opts.maxUnlockedLevel);
  const slots = 3;

  ensurePetPortraits3D(
    scene,
    PETS.map((p) => p.key)
  );

  if (isWorld5) {
    opts.chosen.clear();
    PETS.slice(0, 20).forEach((p) => opts.chosen.add(p.key));
  } else if (opts.chosen.size === 0 && unlocked.length > 0) {
    for (let i = 0; i < Math.min(unlocked.length, slots); i++) {
      opts.chosen.add(unlocked[i].key);
    }
  }

  if (opts.mode === 'restart') {
    const shade = scene.add.rectangle(W / 2, H / 2, W, H, 0x060b16, 0.92).setDepth(d).setInteractive();
    items.push(shade);
  }

  // Outer Steampunk Brass Border & Rivets
  const frameGfx = scene.add.graphics().setDepth(d + 1);
  if (opts.mode === 'restart') {
    frameGfx.fillStyle(0x0b1526, 0.96);
    frameGfx.fillRoundedRect(16, 16, W - 32, H - 32, 24);
  }
  frameGfx.lineStyle(6, 0x8d5c34, 1);
  frameGfx.strokeRoundedRect(16, 16, W - 32, H - 32, 24);
  frameGfx.lineStyle(2, 0xd4af37, 0.85);
  frameGfx.strokeRoundedRect(22, 22, W - 44, H - 44, 20);

  const drawRivet = (rx: number, ry: number) => {
    frameGfx.fillStyle(0x451a03, 1);
    frameGfx.fillCircle(rx, ry, 7);
    frameGfx.fillStyle(0xd4af37, 1);
    frameGfx.fillCircle(rx, ry, 5);
    frameGfx.fillStyle(0xfffbeb, 0.9);
    frameGfx.fillCircle(rx - 2, ry - 2, 2);
  };
  drawRivet(28, 28);
  drawRivet(W - 28, 28);
  drawRivet(28, H - 28);
  drawRivet(W - 28, H - 28);
  drawRivet(W / 2, 22);
  drawRivet(W / 2, H - 22);
  items.push(frameGfx);

  // Top Header: "CHOOSE YOUR PETS"
  const titleTxt = scene.add
    .text(W / 2, 44, 'CHOOSE YOUR PETS', {
      fontFamily: FONT,
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#ffd700',
      stroke: '#3e1a05',
      strokeThickness: 7,
    })
    .setOrigin(0.5)
    .setDepth(d + 2);
  const subTxt = scene.add
    .text(W / 2, 78, `${ws.label}: ${ws.stage.name} • ${ws.world.name}`, {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#e2e8f0',
      stroke: '#0f172a',
      strokeThickness: 3,
    })
    .setOrigin(0.5)
    .setDepth(d + 2);
  items.push(titleTxt, subTxt);

  if (opts.mode === 'briefing') {
    if (opts.onMenu) {
      const menuBtn = scene.add.container(W - 85, 46).setDepth(d + 3);
      const mg = scene.add.graphics();
      const drawMenu = (hover: boolean) => {
        mg.clear();
        mg.fillStyle(hover ? 0x3e2313 : 0x27170c, 0.96);
        mg.fillRoundedRect(-50, -18, 100, 36, 18);
        mg.lineStyle(2, hover ? 0xfde047 : 0xd97706, 1);
        mg.strokeRoundedRect(-50, -18, 100, 36, 18);
      };
      drawMenu(false);
      const mtxt = scene.add
        .text(0, 0, 'MENU', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffd54f' })
        .setOrigin(0.5);
      menuBtn.add([mg, mtxt]);
      menuBtn.setSize(100, 36).setInteractive({ useHandCursor: true });
      menuBtn.on('pointerdown', opts.onMenu);
      menuBtn.on('pointerover', () => drawMenu(true));
      menuBtn.on('pointerout', () => drawMenu(false));
      items.push(menuBtn);
    }

    if (opts.onStages) {
      const stageBtn = scene.add.container(85, 46).setDepth(d + 3);
      const sg = scene.add.graphics();
      const drawStages = (hover: boolean) => {
        sg.clear();
        sg.fillStyle(hover ? 0x1e3a5f : 0x132a45, 0.96);
        sg.fillRoundedRect(-50, -18, 100, 36, 18);
        sg.lineStyle(2, hover ? 0x7dd3fc : 0x38bdf8, 1);
        sg.strokeRoundedRect(-50, -18, 100, 36, 18);
      };
      drawStages(false);
      const stxt = scene.add
        .text(0, 0, 'STAGES', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#7dd3fc' })
        .setOrigin(0.5);
      stageBtn.add([sg, stxt]);
      stageBtn.setSize(100, 36).setInteractive({ useHandCursor: true });
      stageBtn.on('pointerdown', opts.onStages);
      stageBtn.on('pointerover', () => drawStages(true));
      stageBtn.on('pointerout', () => drawStages(false));
      items.push(stageBtn);
    }

    const arrowOffset = Math.max(250, Math.ceil(subTxt.width / 2) + 26);
    if (opts.onPrevLevel) {
      const prevBtn = scene.add
        .text(W / 2 - arrowOffset, 78, '◀', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffd54f' })
        .setOrigin(0.5)
        .setDepth(d + 3)
        .setInteractive({ useHandCursor: true });
      prevBtn.on('pointerover', () => prevBtn.setScale(1.18).setColor('#fff08a'));
      prevBtn.on('pointerout', () => prevBtn.setScale(1).setColor('#ffd54f'));
      prevBtn.on('pointerdown', opts.onPrevLevel);
      items.push(prevBtn);
    }
    if (opts.onNextLevel) {
      const nextBtn = scene.add
        .text(W / 2 + arrowOffset, 78, '▶', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffd54f' })
        .setOrigin(0.5)
        .setDepth(d + 3)
        .setInteractive({ useHandCursor: true });
      nextBtn.on('pointerover', () => nextBtn.setScale(1.18).setColor('#fff08a'));
      nextBtn.on('pointerout', () => nextBtn.setScale(1).setColor('#ffd54f'));
      nextBtn.on('pointerdown', opts.onNextLevel);
      items.push(nextBtn);
    }
  } else if (opts.onCancel) {
    const closeBtn = scene.add.container(W - 54, 52).setDepth(d + 5);
    const clbg = scene.add.graphics();
    clbg.fillStyle(0xb71c1c, 1);
    clbg.fillCircle(0, 0, 19);
    clbg.lineStyle(2, 0xffcdd2, 1);
    clbg.strokeCircle(0, 0, 19);
    const clx = scene.add
      .text(0, 0, '✕', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    closeBtn.add([clbg, clx]);
    closeBtn.setSize(38, 38).setInteractive({ useHandCursor: true });
    closeBtn.on('pointerdown', () => {
      playButtonClickSound();
      opts.onCancel?.();
    });
    items.push(closeBtn);
  }

  // =========================================================================
  // CENTRAL SHOWCASE DISPLAY BOX (with live animated 3D PetShowcase3D)
  // =========================================================================
  const boxX = W / 2;
  const boxY = 285;
  const boxW = 520;
  const boxH = 345;

  const vpW = boxW - 24;
  const vpH = boxH - 24;

  const boxGfx = scene.add.graphics().setDepth(d + 2);
  boxGfx.fillStyle(0x000000, 0.45);
  boxGfx.fillRoundedRect(boxX - boxW / 2 + 6, boxY - boxH / 2 + 8, boxW, boxH, 22);
  boxGfx.fillStyle(0x27170c, 0.97);
  boxGfx.fillRoundedRect(boxX - boxW / 2, boxY - boxH / 2, boxW, boxH, 22);
  // Full-board stage spotlight backdrop filling the wooden showcase frame
  boxGfx.fillStyle(0x132033, 0.92);
  boxGfx.fillRoundedRect(boxX - vpW / 2, boxY - vpH / 2, vpW, vpH, 16);
  boxGfx.lineStyle(1.5, 0x38bdf8, 0.4);
  boxGfx.strokeRoundedRect(boxX - vpW / 2, boxY - vpH / 2, vpW, vpH, 16);

  boxGfx.lineStyle(4, 0x8d5c34, 1);
  boxGfx.strokeRoundedRect(boxX - boxW / 2, boxY - boxH / 2, boxW, boxH, 22);
  boxGfx.lineStyle(1.5, 0xd97706, 0.8);
  boxGfx.strokeRoundedRect(boxX - boxW / 2 + 8, boxY - boxH / 2 + 8, boxW - 16, boxH - 16, 16);

  const drawBoxRivet = (rx: number, ry: number) => {
    boxGfx.fillStyle(0x451a03, 1);
    boxGfx.fillCircle(rx, ry, 7);
    boxGfx.fillStyle(0xd4af37, 1);
    boxGfx.fillCircle(rx, ry, 5);
    boxGfx.fillStyle(0xfffbeb, 0.9);
    boxGfx.fillCircle(rx - 2, ry - 2, 2);
  };
  drawBoxRivet(boxX - boxW / 2 + 18, boxY - boxH / 2 + 18);
  drawBoxRivet(boxX + boxW / 2 - 18, boxY - boxH / 2 + 18);
  drawBoxRivet(boxX - boxW / 2 + 18, boxY + boxH / 2 - 18);
  drawBoxRivet(boxX + boxW / 2 - 18, boxY + boxH / 2 - 18);
  items.push(boxGfx);

  const showcase3D = new PetShowcase3D(scene, boxX, boxY, vpW, vpH, d + 3);
  items.push(showcase3D.image);

  // Subtle translucent scrim bands inside the board so overlaid text & button pop cleanly
  const overlayGfx = scene.add.graphics().setDepth(d + 4);
  overlayGfx.fillStyle(0x0b1320, 0.52);
  overlayGfx.fillRoundedRect(boxX - vpW / 2 + 6, boxY - vpH / 2 + 6, vpW - 12, 32, 10);
  overlayGfx.fillStyle(0x0b1320, 0.72);
  overlayGfx.fillRoundedRect(boxX - vpW / 2 + 6, boxY + 12, vpW - 12, vpH / 2 - 18, 12);
  items.push(overlayGfx);

  const promptText = scene.add
    .text(boxX, boxY - vpH / 2 + 22, '', {
      fontFamily: FONT,
      fontSize: isWorld5 ? '14px' : '15.5px',
      fontStyle: 'bold',
      color: '#fef08a',
      stroke: '#111827',
      strokeThickness: 3,
      align: 'center',
    })
    .setOrigin(0.5)
    .setDepth(d + 5);

  const synergyText = scene.add
    .text(boxX, boxY - vpH / 2 + 48, '', {
      fontFamily: FONT,
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#86efac',
      stroke: '#0f172a',
      strokeThickness: 3,
      align: 'center',
      wordWrap: { width: vpW - 24 },
    })
    .setOrigin(0.5)
    .setDepth(d + 5);

  const nameText = scene.add
    .text(boxX, boxY + 30, '', {
      fontFamily: FONT,
      fontSize: '21px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0f172a',
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(d + 5);

  const roleText = scene.add
    .text(boxX, boxY + 53, '', {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fbbf24',
      stroke: '#0f172a',
      strokeThickness: 3,
    })
    .setOrigin(0.5)
    .setDepth(d + 5);

  const descText = scene.add
    .text(boxX, boxY + 82, '', {
      fontFamily: FONT,
      fontSize: '12px',
      color: '#f3e8d9',
      stroke: '#0f172a',
      strokeThickness: 2,
      align: 'center',
      wordWrap: { width: vpW - 44 },
    })
    .setOrigin(0.5)
    .setDepth(d + 5);
  items.push(promptText, synergyText, nameText, roleText, descText);

  // Confirm / Start Level Button
  const contBtn = scene.add.container(boxX, boxY + boxH / 2 - 36).setDepth(d + 6);
  const bgCont = scene.add.graphics();
  const btnW = 320;
  const btnH = 46;
  const drawContBtn = (hover: boolean) => {
    bgCont.clear();
    bgCont.fillStyle(0x000000, 0.4);
    bgCont.fillRoundedRect(-btnW / 2 + 2, -btnH / 2 + 4, btnW, btnH, 23);
    const col =
      opts.mode === 'restart'
        ? hover
          ? 0x16a34a
          : 0x15803d
        : isWorld5
        ? hover
          ? 0x16a34a
          : 0x15803d
        : hover
        ? 0xc026d3
        : 0xa21caf;
    bgCont.fillStyle(col, 1);
    bgCont.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 23);
    bgCont.lineStyle(3, hover ? 0xfff08a : 0xfde047, 1);
    bgCont.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 23);
    bgCont.lineStyle(1.5, 0xffffff, hover ? 0.6 : 0.35);
    bgCont.strokeRoundedRect(-btnW / 2 + 3, -btnH / 2 + 3, btnW - 6, (btnH - 6) / 2, 20);
  };
  drawContBtn(false);

  const getContLabel = () => {
    if (opts.mode === 'restart') return `START LEVEL (${opts.chosen.size}/${slots})`;
    if (isWorld5) return 'COMMENCE FINAL SHOWDOWN!';
    if (opts.level === 1 && unlocked.length === 0) return 'START WORLD 1-1';
    return 'CLICK HERE TO CONTINUE';
  };

  const contTxt = scene.add
    .text(0, 0, getContLabel(), {
      fontFamily: FONT,
      fontSize: isWorld5 ? '16px' : '17px',
      fontStyle: 'bold',
      color: '#fef08a',
      stroke: opts.mode === 'restart' ? '#14532d' : '#4a044e',
      strokeThickness: 4,
    })
    .setOrigin(0.5);

  contBtn.add([bgCont, contTxt]);
  contBtn.setSize(btnW, btnH).setInteractive({ useHandCursor: true });
  contBtn.on('pointerover', () => drawContBtn(true));
  contBtn.on('pointerout', () => drawContBtn(false));
  contBtn.on('pointerdown', () => {
    playButtonClickSound();
    opts.onConfirm([...opts.chosen]);
  });
  scene.tweens.add({ targets: contBtn, scale: 1.03, duration: 800, yoyo: true, repeat: -1 });
  items.push(contBtn);

  const petNameMap = new Map(PETS.map((p) => [p.key, p.name]));
  const highlightedPartners = new Set<string>();

  const updateShowcase = (petDef: (typeof PETS)[0]) => {
    const isUnlocked = opts.maxUnlockedLevel > petDef.stageReq;
    showcase3D.setPet(petDef.key, !isUnlocked);
    if (isUnlocked) {
      nameText.setText(petDef.name);
      roleText.setText(`${petDef.role} (${petDef.stageLabel})`);
      descText.setText(petDef.desc);
    } else {
      nameText.setText(`${petDef.name} (LOCKED)`);
      roleText.setText(`Unlocks in Stage ${petDef.stageLabel}`);
      descText.setText(`Complete Stage ${petDef.stageLabel} to rescue ${petDef.name} the ${petDef.role}!`);
    }

    const partyKeys = isWorld5 ? unlocked.map((u) => u.key) : [...opts.chosen];
    const activeSyns = getActivePetSynergies(partyKeys);
    const petSyns = getSynergyPartnersForPet(petDef.key, partyKeys);
    highlightedPartners.clear();
    for (const ps of petSyns) {
      for (const pk of ps.synergy.pets) {
        if (pk !== petDef.key) highlightedPartners.add(pk);
      }
    }

    if (isWorld5) {
      synergyText.setColor('#fde047');
      synergyText.setText(`⚡ ${activeSyns.length} SANCTUARY SYNERGIES ACTIVE!`);
    } else if (petSyns.length > 0) {
      const first = petSyns[0];
      const partnerNames = first.synergy.pets
        .filter((k) => k !== petDef.key)
        .map((k) => petNameMap.get(k) ?? k)
        .join(' / ');
      if (activeSyns.length > 0) {
        const names = activeSyns.map((s) => `${s.icon} ${s.name}`).join('  •  ');
        synergyText.setColor('#86efac');
        synergyText.setText(`⚡ ACTIVE: ${names}`);
      } else {
        synergyText.setColor('#7dd3fc');
        synergyText.setText(`${first.synergy.icon} ${first.synergy.name} (+ ${partnerNames}): ${first.synergy.shortEffect}`);
      }
    } else {
      synergyText.setText('');
    }

    if (isWorld5) {
      promptText.setText('🦖 ALL 20 COMPANIONS ASSEMBLED TO BATTLE TITANORAPTOR! 🦖');
    } else if (opts.level === 1 && unlocked.length === 0) {
      promptText.setText('Feed sparrows, harvest coins, and rescue companions!');
    } else {
      const remaining = slots - opts.chosen.size;
      if (remaining > 0) {
        promptText.setText(`Choose ${remaining} more pet${remaining === 1 ? '' : 's'}...`);
      } else {
        promptText.setText('Click on pets to add or remove them');
      }
    }
    contTxt.setText(getContLabel());
  };

  const defaultPet = unlocked.find((u) => opts.chosen.has(u.key)) ?? unlocked[0] ?? PETS[0];
  updateShowcase(defaultPet);
  showcase3D.update(0.016);

  // =========================================================================
  // 24 OVAL PORTAL FRAMES LAYOUT (10 LEFT, 10 RIGHT, 4 CENTER-BOTTOM)
  // =========================================================================
  const ovalPositions: { x: number; y: number }[] = [];
  const leftCols = [140, 260];
  const sideRows = [160, 268, 376, 484, 592];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 2; c++) ovalPositions.push({ x: leftCols[c], y: sideRows[r] });
  }
  const rightCols = [1020, 1140];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 2; c++) ovalPositions.push({ x: rightCols[c], y: sideRows[r] });
  }
  const centerCols = [580, 700];
  const centerRows = [515, 620];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) ovalPositions.push({ x: centerCols[c], y: centerRows[r] });
  }

  const refreshFns: (() => void)[] = [];
  const rx = 44;
  const ry = 48;

  PETS.forEach((pet, idx) => {
    const pos = ovalPositions[idx];
    if (!pos) return;

    const isUnlocked = opts.maxUnlockedLevel > pet.stageReq;
    const frameContainer = scene.add.container(pos.x, pos.y).setDepth(d + 3);
    const fg = scene.add.graphics();
    const texKey = scene.textures.exists('pet3d_' + pet.key) ? 'pet3d_' + pet.key : 'pet_' + pet.key;
    const petIcon = scene.add.image(0, -6, texKey).setScale(texKey.startsWith('pet3d_') ? 0.56 : 0.72);
    if (!isUnlocked) {
      petIcon.setTint(0x334155);
      petIcon.setAlpha(0.45);
    }

    const checkBg = scene.add.graphics();
    const checkTxt = scene.add
      .text(rx - 14, -ry + 10, '✓', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#4ade80',
        stroke: '#14532d',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const lockTxt = !isUnlocked ? scene.add.text(0, -4, '🔒', { fontSize: '20px' }).setOrigin(0.5) : undefined;
    const labelTxt = scene.add
      .text(0, ry - 14, isUnlocked ? pet.name : pet.stageLabel, {
        fontFamily: FONT,
        fontSize: '10px',
        fontStyle: 'bold',
        color: isUnlocked ? '#ffd54f' : '#64748b',
      })
      .setOrigin(0.5);
    if (labelTxt.width > rx * 1.38) labelTxt.setScale((rx * 1.38) / labelTxt.width);

    frameContainer.add([fg, petIcon]);
    if (lockTxt) frameContainer.add(lockTxt);
    frameContainer.add([checkBg, checkTxt, labelTxt]);

    const redraw = (hovered = false) => {
      fg.clear();
      checkBg.clear();
      const isSelected = opts.chosen.has(pet.key);

      fg.fillStyle(0x000000, 0.42);
      fg.fillEllipse(3, 4, rx * 2, ry * 2);
      fg.fillStyle(isUnlocked ? (isSelected ? 0x1e293b : 0x0c1929) : 0x050a12, 1);
      fg.fillEllipse(0, 0, (rx - 4) * 2, (ry - 4) * 2);

      const isSynergyPartner = !isWorld5 && isUnlocked && highlightedPartners.has(pet.key);
      const rimColor = isSelected
        ? 0x38bdf8
        : hovered && isUnlocked
        ? 0xfde047
        : isSynergyPartner
        ? 0x4ade80
        : 0xb8860b;
      fg.lineStyle(isSelected ? 4 : isSynergyPartner ? 3.5 : 3, rimColor, 1);
      fg.strokeEllipse(0, 0, (rx - 2) * 2, (ry - 2) * 2);

      if (isSynergyPartner && !isSelected) {
        fg.lineStyle(1.5, 0x86efac, 0.75);
        fg.strokeEllipse(0, 0, rx * 2 + 3, ry * 2 + 3);
      }

      if (isSelected) {
        fg.lineStyle(2, 0x00f0ff, 0.9);
        fg.strokeEllipse(0, 0, rx * 2 + 4, ry * 2 + 4);
        checkBg.fillStyle(0x14532d, 1);
        checkBg.fillCircle(rx - 14, -ry + 10, 10);
        checkBg.lineStyle(1.5, 0x4ade80, 1);
        checkBg.strokeCircle(rx - 14, -ry + 10, 10);
        checkTxt.setVisible(true);
      } else {
        checkTxt.setVisible(false);
      }
    };

    redraw();
    refreshFns.push(redraw);

    frameContainer.setSize(rx * 2, ry * 2).setInteractive({ useHandCursor: isUnlocked });
    frameContainer.on('pointerover', () => {
      updateShowcase(pet);
      refreshFns.forEach((fn) => fn());
      redraw(true);
      if (isUnlocked) {
        scene.tweens.add({ targets: frameContainer, scale: 1.08, duration: 120 });
      }
    });
    frameContainer.on('pointerout', () => {
      redraw(false);
      scene.tweens.add({ targets: frameContainer, scale: 1.0, duration: 120 });
    });
    frameContainer.on('pointerdown', () => {
      if (!isUnlocked) {
        opts.toast(`Rescue ${pet.name} by clearing Stage ${pet.stageLabel}!`);
        return;
      }
      if (isWorld5) {
        opts.toast('All 20 companions fight together against Titanoraptor!');
        return;
      }

      playButtonClickSound();
      if (opts.chosen.has(pet.key)) {
        opts.chosen.delete(pet.key);
      } else if (opts.chosen.size < slots) {
        opts.chosen.add(pet.key);
      } else {
        opts.toast(`Maximum ${slots} companions chosen! Click one to remove.`);
      }
      refreshFns.forEach((fn) => fn());
      updateShowcase(pet);
    });

    items.push(frameContainer);
  });

  if (opts.mode === 'briefing') {
    scene.events.once('shutdown', () => showcase3D.destroy());
  }
  return { showcase3D, items };
}
