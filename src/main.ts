import Phaser from 'phaser';
import { AviaryScene, W, H } from './AviaryScene';
import { MenuScene } from './MenuScene';
import { getAudioContext, setAudioSettings, startAmbientBgm } from './audio';
import { loadSave } from './data';

// Initialize audio preferences from persistent save
const save = loadSave();
setAudioSettings(save.soundEnabled ?? true, save.musicEnabled ?? true);

// Enable crisp text resolution across all Phaser text objects on high-DPI/retina displays
const dpr = Math.max(1, Math.min(2, Math.round(window.devicePixelRatio || 1)));
if (Phaser.GameObjects?.TextStyle?.prototype) {
  (Phaser.GameObjects.TextStyle.prototype as any).resolution = dpr;
}

const unlockAudio = () => {
  const c = getAudioContext();
  if (c && c.state === 'suspended') {
    c.resume()
      .then(() => {
        if (save.musicEnabled ?? true) {
          startAmbientBgm();
        }
      })
      .catch(() => {});
  } else if (c) {
    if (save.musicEnabled ?? true) {
      startAmbientBgm();
    }
  }
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

// Landscape 16:9 game that scales to fit phones and desktop windows.
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#000000',
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: true,
    powerPreference: 'high-performance',
  },
  audio: {
    noAudio: true,
  },
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
  scene: [MenuScene, AviaryScene],
});

window.addEventListener('resize', () => {
  game.scale.updateBounds();
});

(window as any).game = game;

