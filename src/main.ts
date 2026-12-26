import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { EndingScene } from './scenes/EndingScene';
import { GameScene } from './scenes/GameScene';
import { StickerAlbumScene } from './scenes/StickerAlbumScene';
import { TitleScene } from './scenes/TitleScene';
import { TreasureRoomScene } from './scenes/TreasureRoomScene';
import { evaluateModeCollectibles } from './data/collectibles';
import { gameAudio } from './services/audio';
import {
  getActiveTheme,
  getHeroGender,
  getUnlockedStickers,
  recordEndOfRunMastery,
  recordLeaderboardRun,
  recordProgress,
  setActiveTheme,
  setHeroGender,
  unlockCollectibles,
} from './services/storage';
import { liveGameState, syncGameState } from './stateBridge';
import type { HeroGender, ThemeSkinId } from './data/themes';
import type { DifficultyId, EndingType, GameMode, GradeLevelId, SkillFloorId, SpeedrunVariant, StackedOperator } from './types';
import { toggleFullscreen } from './utils/fullscreenHelper';

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as any)?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite');
  const texturer = nodes?.getNode?.('TexturerTileSprite');
  if (!submitter || !texturer || texturer._hwRepeatPatched) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (this: any, ctx: any, go: any, el: any) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f.u0 === 0 &&
      f.v0 === 1 &&
      f.u1 === 1 &&
      f.v1 === 0;
    submitter._renderOptions.wrapFrame = !hwRepeat;
    if (hwRepeat) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

function installTouchMouseDedup(game: Phaser.Game): void {
  const canvas = game.canvas;
  if (!canvas) return;

  let lastCanvasTouchAt = 0;
  const markTouch = (e: TouchEvent) => {
    if (!e.defaultPrevented && game.input?.touch?.enabled) {
      lastCanvasTouchAt = performance.now();
    }
  };
  canvas.addEventListener('touchstart', markTouch, { capture: true, passive: true });
  canvas.addEventListener('touchend', markTouch, { capture: true, passive: true });
  canvas.addEventListener('touchcancel', markTouch, { capture: true, passive: true });

  // Safeguard: if all fingers leave the screen, clear any stale active touch pointers
  // so a missed touchend/touchcancel during a scene transition can never block future mobile taps.
  let staleTouchTimer: number | null = null;
  const clearStaleTouches = (e: TouchEvent) => {
    if (e.touches.length > 0) return;
    if (staleTouchTimer !== null) {
      window.clearTimeout(staleTouchTimer);
    }
    staleTouchTimer = window.setTimeout(() => {
      staleTouchTimer = null;
      const ptrs = game.input?.pointers;
      if (!ptrs) return;
      for (let i = 1; i < ptrs.length; i++) {
        const p = ptrs[i];
        if (p && p.active && !p.isDown) {
          p.active = false;
        }
      }
    }, 60);
  };
  window.addEventListener('touchend', clearStaleTouches, { capture: true, passive: true });
  window.addEventListener('touchcancel', clearStaleTouches, { capture: true, passive: true });

  const blockEmulatedMouse = (e: MouseEvent) => {
    // Only block synthesized mouse events that immediately follow a real canvas touch handled
    // by Phaser's TouchManager. Never block mouse events if TouchManager did not handle a touch!
    const recentCanvasTouch =
      lastCanvasTouchAt > 0 && performance.now() - lastCanvasTouchAt < 500;
    if (recentCanvasTouch) {
      // Stop Phaser's bubble-phase MouseManager from double-firing pointer events after touch,
      // WITHOUT calling preventDefault() so Android Chrome/Brave still fire `click` with
      // navigator.userActivation.isActive === true to unlock WebAudio / HTML5 audio.
      e.stopImmediatePropagation();
    }
  };
  canvas.addEventListener('mousedown', blockEmulatedMouse, { capture: true });
  canvas.addEventListener('mouseup', blockEmulatedMouse, { capture: true });
  canvas.addEventListener('mousemove', blockEmulatedMouse, { capture: true });
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.CANVAS,
  parent: 'game-container',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#2e233a',
  audio: {
    noAudio: true,
  },
  input: {
    activePointers: 4,
    touch: {
      // CSS `touch-action: none` on the canvas already prevents native pan/zoom.
      // Leaving capture=false avoids calling preventDefault() on touchstart/touchend,
      // which otherwise suppresses `click` and prevents Chromium on Android (Chrome/Brave)
      // from granting navigator.userActivation for AudioContext.resume() / Audio.play().
      capture: false,
    },
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  render: {
    antialias: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    roundPixels: false,
  },
  callbacks: {
    postBoot: (game: Phaser.Game) => {
      enableTileSpriteHardwareRepeat(game);
      installTouchMouseDedup(game);
      const ctx = (game.renderer as Phaser.Renderer.Canvas.CanvasRenderer)?.gameContext;
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
      }
      game.events.on(Phaser.Core.Events.POST_RENDER, () => {
        const renderCtx = (game.renderer as Phaser.Renderer.Canvas.CanvasRenderer)?.gameContext;
        if (renderCtx) {
          gameAudio.drawDebugOverlay(renderCtx, game.canvas.width, game.canvas.height);
        }
      });
    },
  },
  scene: [BootScene, TitleScene, TreasureRoomScene, StickerAlbumScene, GameScene, EndingScene],
};

// Attach gesture unlock, audio debug hotkey (Shift+Alt+D), attempt desktop autostart, and begin fetching audio bytes immediately.
gameAudio.initGestureUnlock();
gameAudio.initDebugToggle();
gameAudio.tryAutoStart();
void gameAudio.ensureLoaded();

const phaserGame = new Phaser.Game(config);

function installGlobalHotkeys(game: Phaser.Game): void {
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.key === 's' || e.key === 'S' || e.code === 'KeyS') {
      e.preventDefault();
      const muted = gameAudio.toggleMute();
      recordProgress({ muted });
      return;
    }

    if (e.key === 'f' || e.key === 'F' || e.code === 'KeyF') {
      e.preventDefault();
      gameAudio.playMove();
      toggleFullscreen(game.scale);
      return;
    }

    if (e.key === 'g' || e.key === 'G' || e.code === 'KeyG') {
      e.preventDefault();
      const next: HeroGender = getHeroGender() === 'boy' ? 'girl' : 'boy';
      setHeroGender(next);
      gameAudio.playGem();
      syncGameState({ heroGender: next });
      const activeScenes = game.scene.getScenes(true);
      for (const s of activeScenes) {
        if (s instanceof TitleScene || s instanceof GameScene) {
          s.applyHeroGenderLive(next);
        }
      }
    }
  });
}
installGlobalHotkeys(phaserGame);

window.game = {
  state: liveGameState,
  sim(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = (seconds * 1000) / steps;
    for (let i = 0; i < steps; i++) {
      phaserGame.step(performance.now() + i * dt, dt);
    }
  },
  pause(): void {
    phaserGame.scene.getScenes(true).forEach((s) => s.scene.pause());
  },
  resume(): void {
    phaserGame.scene.getScenes(false).forEach((s) => {
      if (s.scene.isPaused()) s.scene.resume();
    });
  },
  selectMode(
    mode: GameMode,
    skillFloor: SkillFloorId = 'addition',
    lockedTier: number | null = null,
    enabledSkills?: SkillFloorId[],
    speedrunVariant: SpeedrunVariant = 'classic',
    enabledGrades?: number[],
    gradeLevel?: GradeLevelId,
    difficulty?: DifficultyId,
  ): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active) {
      active.scene.start('GameScene', {
        mode,
        skillFloor,
        lockedTier,
        enabledSkills,
        speedrunVariant,
        enabledGrades,
        gradeLevel,
        difficulty,
      });
    }
  },
  setTheme(theme: ThemeSkinId): void {
    setActiveTheme(theme);
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof TitleScene) {
      active.applyThemeLive(theme);
    }
  },
  setHeroGender(gender: HeroGender): void {
    setHeroGender(gender);
    syncGameState({ heroGender: gender });
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && (active instanceof TitleScene || active instanceof GameScene)) {
      active.applyHeroGenderLive(gender);
    }
  },
  openDevMode(): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof TitleScene) {
      active.toggleDevMode(true);
    }
  },
  openTreasureRoom(tab: 'collection' | 'shop' | 'leaderboard' = 'collection'): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active) {
      active.scene.start('TreasureRoomScene', { tab });
    }
  },
  openStickerAlbum(returnTo: 'title' | 'treasure' = 'title'): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active) {
      active.scene.start('StickerAlbumScene', { returnTo });
    }
  },
  setTier(tier: number): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      active.setTierForPreview(tier);
    }
  },
  jumpToRoom(room: number, bossHitIndex = 0, bossId?: string): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      active.jumpToRoomForPreview(room, bossHitIndex, bossId);
    }
  },
  triggerTierTransition(toTier: number): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      active.triggerTierTransitionForPreview(toTier);
    }
  },
  triggerStreakCelebration(kind?: string, streak = 5): string | null {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      return active.triggerStreakCelebrationForPreview(kind, streak);
    }
    return null;
  },
  tapKnight(): boolean {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && (active instanceof GameScene || active instanceof TitleScene)) {
      return active.triggerKnightTap();
    }
    return false;
  },
  tapPet(): boolean {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && (active instanceof GameScene || active instanceof TitleScene)) {
      return active.triggerPetTap();
    }
    return false;
  },
  knockDoor(): boolean {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      return active.triggerDoorKnock();
    }
    return false;
  },
  triggerEnding(opts?: {
    mode?: GameMode;
    endingType?: EndingType | null;
    skillFloor?: SkillFloorId;
    solvedCount?: number;
    gemsEarned?: number;
    bestStreak?: number;
    accuracyPct?: number;
    difficulty?: DifficultyId;
    minibossesDefeated?: number;
    speedrunVariant?: SpeedrunVariant;
  }): void {
    const active = phaserGame.scene.getScenes(true)[0];
    if (!active) return;
    const mode = opts?.mode ?? 'tower';
    const skillFloor = opts?.skillFloor ?? 'addition';
    const endingType = opts?.endingType !== undefined ? opts.endingType : mode === 'tower' ? 'dragon' : null;
    const solvedCount = opts?.solvedCount ?? (mode === 'tower' ? 30 : mode === 'skill' ? 20 : 12);
    const gemsEarned = opts?.gemsEarned ?? solvedCount * 3;
    const bestStreak = opts?.bestStreak ?? 5;
    const accuracyPct = opts?.accuracyPct ?? 94;
    const difficulty = opts?.difficulty ?? 'knight';
    const minibossesDefeated = opts?.minibossesDefeated ?? (mode === 'tower' ? 3 : 0);
    const speedrunVariant = opts?.speedrunVariant;
    const reachedTop = mode !== 'speedrun';
    const isPerfectAccuracy = accuracyPct >= 100 && solvedCount > 0;
    const score = gemsEarned * 10;

    const prevStickers = new Set(getUnlockedStickers());
    if (endingType) {
      recordProgress({ addGems: gemsEarned, ending: endingType, towerRoom: 30 });
    } else {
      recordProgress({ addGems: gemsEarned });
    }
    const leaderboardResult = recordLeaderboardRun({
      mode,
      skillFloor,
      gemsEarned,
      score,
      solvedCount,
      bestStreak,
    });
    const awardedCollectibles = evaluateModeCollectibles({
      mode,
      skillFloor,
      endingType,
      solvedCount,
      reachedTop,
      activeTheme: getActiveTheme(),
      speedrunVariant,
      gradeLevel: 1,
      difficulty,
    });
    const newlyUnlockedCollectibles = unlockCollectibles(awardedCollectibles, isPerfectAccuracy);
    const newlyUnlockedMasteryStickers = recordEndOfRunMastery(
      {
        mode,
        reachedTop,
        accuracyPct,
        solvedCount,
        difficulty,
        minibossesDefeated,
      },
      prevStickers,
    );
    active.scene.start('EndingScene', {
      mode,
      skillFloor,
      endingType,
      gemsEarned,
      score,
      solvedCount,
      bestStreak,
      accuracyPct,
      totalRooms: mode === 'tower' ? 30 : mode === 'skill' ? 20 : solvedCount,
      awardedCollectibles,
      newlyUnlockedCollectibles,
      newlyUnlockedMasteryStickers,
      leaderboardResult,
    });
  },
  getAudioDebug() {
    return { ...gameAudio.getDebugInfo() };
  },
  toggleAudioDebug(force?: boolean) {
    return gameAudio.toggleDebugOverlay(force);
  },
  setStackedProblem(operator: StackedOperator, variant?: string): boolean {
    const active = phaserGame.scene.getScenes(true)[0];
    if (active && active instanceof GameScene) {
      return active.setStackedProblemForPreview(operator, variant);
    }
    return false;
  },
};
