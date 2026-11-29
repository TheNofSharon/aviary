import type { AviaryScene } from './AviaryScene';
import { BIRD_CATALOGUE, BirdColorVariant, PredatorKind } from './data';

const PET_OPTIONS: { key: string; label: string }[] = [
  { key: 'butterfly', label: '🦋 Flutter' },
  { key: 'snail', label: '🐌 Mossy' },
  { key: 'hedgehog', label: '🦔 Spiky' },
  { key: 'badger', label: '🦡 Barnaby' },
  { key: 'porcupine', label: '🪡 Bristle' },
  { key: 'squirrel', label: '🐿️ Nutty' },
  { key: 'sugar_glider', label: '🐿️ Sugar Glider' },
  { key: 'cinder_gecko', label: '🦎 Cinder Gecko' },
  { key: 'woodpecker', label: '🪶 Pip' },
  { key: 'otter', label: '🦢 Gully' },
  { key: 'mole', label: '💣 Rocky' },
  { key: 'hound', label: '🐕 Bramble' },
  { key: 'mama', label: '🕊️ Mama' },
  { key: 'owl', label: '🦉 Owl' },
  { key: 'cricket', label: '🦗 Chirpy' },
  { key: 'frog', label: '🐸 Bouncer' },
  { key: 'hummingbird', label: '🐦 Hummer' },
  { key: 'firefly', label: '✨ Sparky' },
  { key: 'ferret', label: '🐾 Fang' },
  { key: 'magpie', label: '🐵🥷 Grimm' },
  { key: 'chameleon', label: '🦊 Echo' },
  { key: 'robin', label: '🐦 Rusty' },
  { key: 'hen', label: '🐔 Goldie' },
  { key: 'nightingale', label: '🐨🎵 Melody' },
  { key: 'phoenix_chick', label: '🔥 Asher' },
  { key: 'dragonfly', label: '🐉 Dart' },
];

const PREDATOR_OPTIONS: { kind: PredatorKind; label: string; hp: number }[] = [
  { kind: 'spider', label: '🕷️ Spider', hp: 25 },
  { kind: 'snake', label: '🐍 Viper', hp: 20 },
  { kind: 'cat', label: '🐱 Cat', hp: 25 },
  { kind: 'hawk', label: '🦅 Hawk', hp: 35 },
  { kind: 'bat', label: '🦇 Bat', hp: 18 },
  { kind: 'crow', label: '🐦‍⬛ Crow', hp: 22 },
  { kind: 'vulture', label: '🪲 Titan Scarab', hp: 30 },
  { kind: 'weasel', label: '🦡 Weasel', hp: 22 },
  { kind: 'glutton', label: '🐻 Black Bear', hp: 40 },
  { kind: 'bombardier', label: '💣 Bomber', hp: 28 },
  { kind: 'drone', label: '🤖 Missile Drone', hp: 70 },
  { kind: 'wyvern', label: '🐝 Queen Hornet', hp: 60 },
];

const VARIANTS: { key: BirdColorVariant; label: string }[] = [
  { key: 'normal', label: 'Normal' },
  { key: 'translucent', label: 'Translucent' },
  { key: 'rainbow', label: 'Rainbow' },
  { key: 'golden', label: 'Golden' },
  { key: 'sapphire', label: 'Sapphire' },
  { key: 'emerald', label: 'Emerald' },
  { key: 'ruby', label: 'Ruby' },
  { key: 'amethyst', label: 'Amethyst' },
  { key: 'inverted', label: 'Inverted' },
];

export class TestSandboxUI {
  private root: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private collapsed = false;

  constructor(private scene: AviaryScene) {
    this.root = document.createElement('div');
    this.root.id = 'test-sandbox-ui';
    Object.assign(this.root.style, {
      position: 'fixed',
      top: '62px',
      right: '12px',
      width: '306px',
      maxHeight: 'calc(100vh - 80px)',
      background: 'rgba(15, 23, 42, 0.90)',
      backdropFilter: 'blur(10px)',
      border: '1px solid rgba(148, 163, 184, 0.35)',
      borderRadius: '14px',
      color: '#f8fafc',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
      zIndex: '9999',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      userSelect: 'none',
    });

    // Header
    const header = document.createElement('div');
    Object.assign(header.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 12px',
      background: 'rgba(30, 41, 59, 0.95)',
      borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
      cursor: 'pointer',
      fontWeight: '700',
      fontSize: '13px',
    });
    header.innerHTML = `<span>🧪 TEST SANDBOX</span><span id="sb-toggle-icon">▼</span>`;
    header.onclick = () => {
      this.collapsed = !this.collapsed;
      this.bodyEl.style.display = this.collapsed ? 'none' : 'flex';
      const icon = header.querySelector('#sb-toggle-icon');
      if (icon) icon.textContent = this.collapsed ? '▶' : '▼';
    };
    this.root.appendChild(header);

    // Body
    this.bodyEl = document.createElement('div');
    Object.assign(this.bodyEl.style, {
      padding: '10px 12px',
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
    });
    this.root.appendChild(this.bodyEl);

    this.buildWorldSection();
    this.buildBirdSection();
    this.buildPetSection();
    this.buildPredatorSection();
    this.buildToolsSection();

    // Prevent clicks inside UI from propagating to Phaser canvas
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
    this.root.addEventListener('wheel', (e) => e.stopPropagation());

    document.body.appendChild(this.root);
  }

  private makeSection(title: string): HTMLDivElement {
    const sec = document.createElement('div');
    Object.assign(sec.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      paddingBottom: '8px',
      borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
    });
    const lbl = document.createElement('div');
    lbl.textContent = title;
    Object.assign(lbl.style, {
      fontWeight: '700',
      fontSize: '11px',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: '#94a3b8',
    });
    sec.appendChild(lbl);
    this.bodyEl.appendChild(sec);
    return sec;
  }

  private makeBtn(text: string, bg: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    Object.assign(b.style, {
      background: bg,
      color: '#fff',
      border: '1px solid rgba(255,255,255,0.16)',
      borderRadius: '7px',
      padding: '0 6px',
      height: '28px',
      lineHeight: '28px',
      fontSize: '11px',
      fontWeight: '600',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      cursor: 'pointer',
      transition: 'filter 0.12s',
    });
    b.onmouseenter = () => (b.style.filter = 'brightness(1.18)');
    b.onmouseleave = () => (b.style.filter = 'none');
    b.onclick = onClick;
    return b;
  }

  private buildWorldSection() {
    const sec = this.makeSection('🌍 World & Mode');
    const row = document.createElement('div');
    Object.assign(row.style, { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' });

    const worlds = [
      { id: 1, lvl: 1, name: 'W1' },
      { id: 2, lvl: 6, name: 'W2' },
      { id: 3, lvl: 11, name: 'W3' },
      { id: 4, lvl: 16, name: 'W4' },
      { id: 5, lvl: 21, name: 'W5' },
    ];
    const curWorld = Math.floor((this.scene.level - 1) / 5) + 1;
    for (const w of worlds) {
      const active = w.id === curWorld;
      row.appendChild(
        this.makeBtn(w.name, active ? '#0ea5e9' : '#334155', () => {
          this.scene.scene.restart({ testSandbox: true, level: w.lvl });
        })
      );
    }
    sec.appendChild(row);

    const waveRow = document.createElement('div');
    Object.assign(waveRow.style, { display: 'flex', gap: '6px' });
    const waveBtn = this.makeBtn(
      `Auto-Waves: ${(this.scene as any).testAutoWaves ? 'ON' : 'OFF'}`,
      (this.scene as any).testAutoWaves ? '#16a34a' : '#475569',
      () => {
        const s = this.scene as any;
        s.testAutoWaves = !s.testAutoWaves;
        waveBtn.textContent = `Auto-Waves: ${s.testAutoWaves ? 'ON' : 'OFF'}`;
        waveBtn.style.background = s.testAutoWaves ? '#16a34a' : '#475569';
      }
    );
    waveBtn.style.flex = '1';
    waveRow.appendChild(waveBtn);

    const hungerBtn = this.makeBtn(
      `Hunger: ${this.scene.testHunger ? 'ON' : 'OFF'}`,
      this.scene.testHunger ? '#16a34a' : '#475569',
      () => {
        this.scene.testHunger = !this.scene.testHunger;
        hungerBtn.textContent = `Hunger: ${this.scene.testHunger ? 'ON' : 'OFF'}`;
        hungerBtn.style.background = this.scene.testHunger ? '#16a34a' : '#475569';
      }
    );
    hungerBtn.style.flex = '1';
    waveRow.appendChild(hungerBtn);
    sec.appendChild(waveRow);
  }

  private buildBirdSection() {
    const sec = this.makeSection('🐦 Summon Birds');

    const speciesSel = document.createElement('select');
    Object.assign(speciesSel.style, {
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid rgba(148, 163, 184, 0.35)',
      borderRadius: '7px',
      padding: '5px 6px',
      fontSize: '11px',
    });
    for (const sp of BIRD_CATALOGUE) {
      const opt = document.createElement('option');
      opt.value = sp.key;
      opt.textContent = sp.name;
      speciesSel.appendChild(opt);
    }
    sec.appendChild(speciesSel);

    const subRow = document.createElement('div');
    Object.assign(subRow.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' });

    const stageSel = document.createElement('select');
    Object.assign(stageSel.style, {
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid rgba(148, 163, 184, 0.35)',
      borderRadius: '7px',
      padding: '4px 6px',
      fontSize: '11px',
    });
    ['0: Chick', '1: Fledgling', '2: Adult', '3: Royal'].forEach((label, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = label;
      if (idx === 2) opt.selected = true;
      stageSel.appendChild(opt);
    });
    subRow.appendChild(stageSel);

    const varSel = document.createElement('select');
    Object.assign(varSel.style, {
      background: '#1e293b',
      color: '#f8fafc',
      border: '1px solid rgba(148, 163, 184, 0.35)',
      borderRadius: '7px',
      padding: '4px 6px',
      fontSize: '11px',
    });
    for (const v of VARIANTS) {
      const opt = document.createElement('option');
      opt.value = v.key;
      opt.textContent = v.label;
      varSel.appendChild(opt);
    }
    subRow.appendChild(varSel);
    sec.appendChild(subRow);

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '6px' });
    btnRow.appendChild(
      this.makeBtn('+ Summon Bird', '#0284c7', () => {
        const sp = speciesSel.value;
        const st = parseInt(stageSel.value, 10);
        const variant = varSel.value as BirdColorVariant;
        (this.scene as any).sandboxSummonBird(sp, st, variant);
      })
    );
    btnRow.appendChild(
      this.makeBtn('Clear', '#991b1b', () => {
        (this.scene as any).sandboxClearBirds();
      })
    );
    sec.appendChild(btnRow);
  }

  private buildPetSection() {
    const sec = this.makeSection('🐾 Summon Pets');
    const grid = document.createElement('div');
    Object.assign(grid.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' });

    for (const pet of PET_OPTIONS) {
      grid.appendChild(
        this.makeBtn(pet.label, '#0f766e', () => {
          (this.scene as any).sandboxSummonPet(pet.key);
        })
      );
    }
    sec.appendChild(grid);

    const clr = this.makeBtn('Clear All Pets', '#7f1d1d', () => {
      (this.scene as any).sandboxClearPets();
    });
    sec.appendChild(clr);
  }

  private buildPredatorSection() {
    const sec = this.makeSection('🕷️ Summon Predators');
    const grid = document.createElement('div');
    Object.assign(grid.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' });

    for (const pr of PREDATOR_OPTIONS) {
      grid.appendChild(
        this.makeBtn(pr.label, '#9333ea', () => {
          this.scene.spawnPredator(pr.kind, pr.hp);
        })
      );
    }
    sec.appendChild(grid);

    const row = document.createElement('div');
    Object.assign(row.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' });
    row.appendChild(
      this.makeBtn('🕸️ Tangle Bird', '#6d28d9', () => {
        const b = this.scene.birds.find((bird) => !bird.dead && bird.state !== 'tangled');
        if (b) {
          b.tangleInSilk();
        } else {
          this.scene.toast('No untangled bird to tangle!');
        }
      })
    );
    row.appendChild(
      this.makeBtn('Clear Enemies', '#991b1b', () => {
        (this.scene as any).sandboxClearPredators();
      })
    );
    sec.appendChild(row);
  }

  private buildToolsSection() {
    const sec = this.makeSection('⚡ Quick Actions');
    sec.style.borderBottom = 'none';
    const grid = document.createElement('div');
    Object.assign(grid.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px' });

    grid.appendChild(
      this.makeBtn('🌱 Drop Seeds', '#d97706', () => {
        for (let i = 0; i < 4; i++) {
          this.scene.dropFood(320 + i * 200, 90, true, 2);
        }
      })
    );
    grid.appendChild(
      this.makeBtn('🪙 Drop Coins', '#ca8a04', () => {
        for (let i = 0; i < 4; i++) {
          this.scene.dropCoin(320 + i * 200, 120, 50, 'coin_gold');
        }
      })
    );
    grid.appendChild(
      this.makeBtn('⏳ Slow-Mo', '#0369a1', () => {
        this.scene.triggerChronoSlowMo(640, 500);
      })
    );
    grid.appendChild(
      this.makeBtn('🌿 Stick Bug', '#15803d', () => {
        (this.scene as any).initStickBug();
        this.scene.toast('Stick Bug spawned on tree!');
      })
    );
    sec.appendChild(grid);

    const exitBtn = this.makeBtn('🚪 Exit to Menu', '#334155', () => {
      this.destroy();
      this.scene.scene.start('MenuScene');
    });
    exitBtn.style.marginTop = '4px';
    sec.appendChild(exitBtn);
  }

  destroy() {
    this.root.remove();
  }
}
