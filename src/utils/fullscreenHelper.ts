import type Phaser from 'phaser';
import { gameAudio } from '../services/audio';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

export function isFullscreenActive(scale?: Phaser.Scale.ScaleManager): boolean {
  if (typeof document !== 'undefined') {
    const doc = document as FullscreenDocument;
    if (
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement
    ) {
      return true;
    }
  }
  return Boolean(scale?.isFullscreen);
}

export function toggleFullscreen(scale?: Phaser.Scale.ScaleManager): boolean {
  const active = isFullscreenActive(scale);
  if (typeof document === 'undefined') return active;

  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement;

  if (active) {
    try {
      if (typeof doc.exitFullscreen === 'function') {
        const res = doc.exitFullscreen();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          (res as Promise<void>).catch(() => {
            try {
              if (scale?.isFullscreen) scale.stopFullscreen();
            } catch {
              // Ignore fallback errors.
            }
          });
        }
        return false;
      }
      if (typeof doc.webkitExitFullscreen === 'function') {
        doc.webkitExitFullscreen();
        return false;
      }
      if (typeof doc.mozCancelFullScreen === 'function') {
        doc.mozCancelFullScreen();
        return false;
      }
      if (typeof doc.msExitFullscreen === 'function') {
        doc.msExitFullscreen();
        return false;
      }
      if (scale?.isFullscreen) {
        scale.stopFullscreen();
        return false;
      }
    } catch {
      try {
        if (scale?.isFullscreen) scale.stopFullscreen();
      } catch {
        // Ignore if fullscreen exit is unavailable.
      }
    }
    return false;
  }

  try {
    if (typeof el.requestFullscreen === 'function') {
      const res = el.requestFullscreen();
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {
          try {
            scale?.startFullscreen();
          } catch {
            // Ignore if fullscreen is blocked by host/iframe policy.
          }
        });
      }
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      el.webkitRequestFullscreen();
      return true;
    }
    if (typeof el.mozRequestFullScreen === 'function') {
      el.mozRequestFullScreen();
      return true;
    }
    if (typeof el.msRequestFullscreen === 'function') {
      el.msRequestFullscreen();
      return true;
    }
    scale?.startFullscreen();
    return true;
  } catch {
    try {
      scale?.startFullscreen();
    } catch {
      // Ignore if fullscreen is unsupported or blocked.
    }
  }
  return isFullscreenActive(scale);
}

export function onFullscreenChange(
  scale: Phaser.Scale.ScaleManager | undefined,
  callback: (isFs: boolean) => void,
): () => void {
  const handleChange = () => {
    callback(isFullscreenActive(scale));
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    document.addEventListener('mozfullscreenchange', handleChange);
    document.addEventListener('MSFullscreenChange', handleChange);
  }
  scale?.on('enterfullscreen', handleChange);
  scale?.on('leavefullscreen', handleChange);

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
      document.removeEventListener('mozfullscreenchange', handleChange);
      document.removeEventListener('MSFullscreenChange', handleChange);
    }
    scale?.off('enterfullscreen', handleChange);
    scale?.off('leavefullscreen', handleChange);
  };
}

export interface FullscreenButtonOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  depth?: number;
  hitW?: number;
  hitH?: number;
  container?: Phaser.GameObjects.Container;
}

export function createFullscreenButton(
  scene: Phaser.Scene,
  opts: FullscreenButtonOptions,
): { bg: Phaser.GameObjects.Graphics; zone: Phaser.GameObjects.Zone; redraw: (isFs?: boolean) => void } {
  const { x, y, w, h, radius = 12, depth, container } = opts;
  const hitW = opts.hitW ?? Math.max(w, 44);
  const hitH = opts.hitH ?? Math.max(h, 44);

  const bg = scene.add.graphics();
  if (depth !== undefined) bg.setDepth(depth);
  if (container) container.add(bg);

  const redraw = (isFs = isFullscreenActive(scene.scale)) => {
    if (!bg.scene) return;
    bg.clear();
    bg.fillStyle(isFs ? 0x1e4d5c : 0x4a2e19, isFs ? 0.96 : 0.92);
    bg.fillRoundedRect(x - w / 2, y - h / 2, w, h, radius);
    bg.lineStyle(2.5, isFs ? 0x4dd0e1 : 0xffd54f, 1);
    bg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, radius);

    // Draw crisp 4-corner fullscreen / exit-fullscreen vector glyph
    const r = Math.min(7.5, Math.min(w, h) * 0.21);
    const arm = Math.max(4, r * 0.62);
    bg.lineStyle(2.4, isFs ? 0xe0f7fa : 0xfff6dc, 1);

    if (!isFs) {
      // Outward corner brackets (enter fullscreen)
      // Top-left
      bg.beginPath();
      bg.moveTo(x - r, y - r + arm);
      bg.lineTo(x - r, y - r);
      bg.lineTo(x - r + arm, y - r);
      bg.strokePath();
      // Top-right
      bg.beginPath();
      bg.moveTo(x + r - arm, y - r);
      bg.lineTo(x + r, y - r);
      bg.lineTo(x + r, y - r + arm);
      bg.strokePath();
      // Bottom-left
      bg.beginPath();
      bg.moveTo(x - r, y + r - arm);
      bg.lineTo(x - r, y + r);
      bg.lineTo(x - r + arm, y + r);
      bg.strokePath();
      // Bottom-right
      bg.beginPath();
      bg.moveTo(x + r - arm, y + r);
      bg.lineTo(x + r, y + r);
      bg.lineTo(x + r, y + r - arm);
      bg.strokePath();
    } else {
      // Inward corner brackets (exit fullscreen)
      const inner = Math.max(2.2, r * 0.34);
      // Top-left pointing inward
      bg.beginPath();
      bg.moveTo(x - r, y - inner);
      bg.lineTo(x - inner, y - inner);
      bg.lineTo(x - inner, y - r);
      bg.strokePath();
      // Top-right pointing inward
      bg.beginPath();
      bg.moveTo(x + r, y - inner);
      bg.lineTo(x + inner, y - inner);
      bg.lineTo(x + inner, y - r);
      bg.strokePath();
      // Bottom-left pointing inward
      bg.beginPath();
      bg.moveTo(x - r, y + inner);
      bg.lineTo(x - inner, y + inner);
      bg.lineTo(x - inner, y + r);
      bg.strokePath();
      // Bottom-right pointing inward
      bg.beginPath();
      bg.moveTo(x + r, y + inner);
      bg.lineTo(x + inner, y + inner);
      bg.lineTo(x + inner, y + r);
      bg.strokePath();
    }
  };

  redraw();

  const zone = scene.add
    .zone(x, y, hitW, hitH)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', () => {
      gameAudio.playMove();
      toggleFullscreen(scene.scale);
      redraw();
    });
  if (depth !== undefined) zone.setDepth(depth + 2);
  if (container) container.add(zone);

  const unsub = onFullscreenChange(scene.scale, (isFs) => {
    if (scene.scene.isActive()) {
      redraw(isFs);
    }
  });

  const cleanup = () => {
    unsub();
    scene.events.off('shutdown', cleanup);
  };
  zone.once('destroy', cleanup);
  scene.events.once('shutdown', cleanup);

  return { bg, zone, redraw };
}
