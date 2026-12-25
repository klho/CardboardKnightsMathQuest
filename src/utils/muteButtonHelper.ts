import type Phaser from 'phaser';
import { gameAudio } from '../services/audio';

const DEBUG_LONG_PRESS_MS = 700;

/**
 * Returns true on mobile portrait, mobile landscape (short viewport), narrow
 * panes, or touch-first viewports where the top-right mute control should
 * render as a compact speaker icon button instead of a wide text pill.
 */
export function isCompactMuteViewport(w: number, h: number): boolean {
  const isPortrait = h > w * 1.05;
  const isCompact = w < 740 || h < 500;
  const isCoarse =
    typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches ?? false);
  return isPortrait || isCompact || isCoarse;
}

/**
 * Binds a mute button zone so a normal tap toggles mute, while holding it for
 * 700ms toggles the on-screen Audio Debug overlay without changing mute state.
 */
export function bindMuteButtonWithDebugLongPress(
  scene: Phaser.Scene,
  zone: Phaser.GameObjects.Zone,
  onToggleMute: () => void,
): Phaser.GameObjects.Zone {
  let holdTimer: number | null = null;
  let longPressTriggered = false;

  const clearHoldTimer = () => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
  };

  zone.setInteractive({ useHandCursor: true });

  zone.on('pointerdown', () => {
    clearHoldTimer();
    longPressTriggered = false;
    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      longPressTriggered = true;
      gameAudio.toggleDebugOverlay();
      try {
        navigator.vibrate?.(20);
      } catch {
        // Ignore if vibration is unsupported.
      }
    }, DEBUG_LONG_PRESS_MS);
  });

  zone.on('pointerup', () => {
    clearHoldTimer();
    if (longPressTriggered) {
      longPressTriggered = false;
      return;
    }
    onToggleMute();
  });

  zone.on('pointerout', clearHoldTimer);
  zone.on('pointercancel', clearHoldTimer);
  zone.once('destroy', () => {
    clearHoldTimer();
    scene.events.off('shutdown', clearHoldTimer);
  });
  scene.events.once('shutdown', clearHoldTimer);

  return zone;
}
