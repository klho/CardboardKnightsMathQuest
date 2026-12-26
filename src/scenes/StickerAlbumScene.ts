import Phaser from 'phaser';
import {
  ALBUM_PAGES,
  STICKERS,
  STICKER_BY_ID,
  type PlacedSticker,
  type StickerId,
} from '../data/stickers';
import { gameAudio } from '../services/audio';
import {
  clearStickerPage,
  getAdoptedCosmeticsCount,
  getPlacedStickers,
  getSave,
  getUnlockedStickers,
  placeSticker,
  recordProgress,
  removePlacedSticker,
  updatePlacedSticker,
} from '../services/storage';
import { syncGameState } from '../stateBridge';
import { bindMuteButtonWithDebugLongPress, isCompactMuteViewport } from '../utils/muteButtonHelper';
import { createFullscreenButton } from '../utils/fullscreenHelper';
import {
  MASTERY_SPARKLE_TEX,
  ensureMasterySparkleTexture,
  ensureStickerTextures,
  getStickerTextureKey,
} from '../utils/stickerArt';
import { queueMasteryArtAssets } from '../utils/themeWorldTextures';

interface PlacedSpriteEntry {
  data: PlacedSticker;
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  baseScale: number;
  phase: number;
  isMastery: boolean;
  halo?: Phaser.GameObjects.Arc;
  sparkles?: Phaser.GameObjects.Image[];
  crown?: Phaser.GameObjects.Text;
}

interface TraySlotEntry {
  stickerId: StickerId;
  unlocked: boolean;
  isMastery: boolean;
  container: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  bg: Phaser.GameObjects.Graphics;
  shimmer?: Phaser.GameObjects.Arc;
  cellW: number;
  cellH: number;
}

type AlbumFocusSection = 'page_nav' | 'tray' | 'canvas' | 'actions';

const ALBUM_SECTION_ORDER: readonly AlbumFocusSection[] = ['page_nav', 'tray', 'canvas', 'actions'];

export class StickerAlbumScene extends Phaser.Scene {
  private returnTo: 'title' | 'treasure' = 'treasure';
  private pageIndex = 0;
  private focusSection: AlbumFocusSection = 'tray';
  private pageNavIdx = 0; // 0 = Prev, 1 = Next
  private actionBtnIdx = 0; // 0 = Rotate, 1 = Size, 2 = Remove, 3 = Clear Page
  private traySelectedIdx = 0;
  private activeStickerId: StickerId = 'sticker_star_sparkle';
  private selectedPlacedUid: string | null = null;
  private canvasMode: 'stamp' | 'select' = 'stamp';

  // Keyboard placement cursor in normalized page coordinates
  private cursorNx = 0.5;
  private cursorNy = 0.5;

  private pageRect = { x: 40, y: 100, w: 500, h: 360 };
  private placedEntries: PlacedSpriteEntry[] = [];
  private traySlots: TraySlotEntry[] = [];
  private pageNavBtns: Phaser.GameObjects.Container[] = [];
  private actionBtns: Phaser.GameObjects.Container[] = [];
  private pageFocusBorder?: Phaser.GameObjects.Graphics;
  private trayFocusBorder?: Phaser.GameObjects.Graphics;
  private selectionRing?: Phaser.GameObjects.Graphics;
  private cursorMarker?: Phaser.GameObjects.Container;
  private infoBarText?: Phaser.GameObjects.Text;
  private muteBtnBg?: Phaser.GameObjects.Graphics;
  private muteBtnRect?: { x: number; y: number; w: number; h: number };
  private muteBtnText?: Phaser.GameObjects.Text;
  private onResizeBound?: () => void;

  constructor() {
    super({ key: 'StickerAlbumScene' });
  }

  init(data?: { returnTo?: 'title' | 'treasure' }): void {
    this.returnTo = data?.returnTo === 'title' ? 'title' : 'treasure';
    const unlocked = getUnlockedStickers();
    this.activeStickerId = unlocked[0] ?? 'sticker_star_sparkle';
    this.traySelectedIdx = Math.max(
      0,
      STICKERS.findIndex((s) => s.id === this.activeStickerId),
    );
    this.selectedPlacedUid = null;
    this.canvasMode = 'stamp';
    this.focusSection = 'tray';
    this.pageNavIdx = 0;
    this.actionBtnIdx = 0;
  }

  preload(): void {
    queueMasteryArtAssets(this);
    if (!this.textures.exists('bg_treasure_room')) {
      this.load.image('bg_treasure_room', 'assets/backgrounds/treasure_room.png');
    }
  }

  create(): void {
    ensureStickerTextures(this);
    ensureMasterySparkleTexture(this);
    this.buildSceneVisuals();
    this.bindInput();

    let lastResizeW = Math.round(this.scale.width);
    let lastResizeH = Math.round(this.scale.height);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      const rw = Math.round(this.scale.width);
      const rh = Math.round(this.scale.height);
      if (rw === lastResizeW && rh === lastResizeH) return;
      lastResizeW = rw;
      lastResizeH = rh;
      this.buildSceneVisuals();
    };
    this.scale.on('resize', this.onResizeBound);

    const unsubMute = gameAudio.onMuteChange((muted) => {
      if (this.scene.isActive()) {
        this.updateMuteBtnVisual(muted);
      }
    });
    this.events.once('shutdown', () => {
      unsubMute();
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
      for (const texKey of this.pageBackdropTexByPage.values()) {
        if (this.textures.exists(texKey)) {
          this.textures.remove(texKey);
        }
      }
      this.pageBackdropTexByPage.clear();
    });

    gameAudio.startBgm();
    this.pushState();
  }

  private pushState(): void {
    syncGameState({
      screen: 'sticker_album',
      gems: getSave().totalGems,
    });
  }

  private goBack(): void {
    gameAudio.playConfirm();
    if (this.returnTo === 'title') {
      this.scene.start('TitleScene');
    } else {
      this.scene.start('TreasureRoomScene', { tab: 'collection' });
    }
  }

  private bindInput(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.goBack());

    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      const idx = ALBUM_SECTION_ORDER.indexOf(this.focusSection);
      const step = e.shiftKey ? -1 : 1;
      const nextIdx = (idx + step + ALBUM_SECTION_ORDER.length) % ALBUM_SECTION_ORDER.length;
      const nextSection = ALBUM_SECTION_ORDER[nextIdx];
      if (nextSection === 'canvas') {
        this.enterCanvasSection(true);
      } else {
        this.focusSection = nextSection;
        if (this.focusSection === 'actions') {
          this.ensureSelectedPlacedForAction();
        }
      }
      gameAudio.playMove();
      this.refreshHighlights();
    });

    this.input.keyboard?.on('keydown-Q', () => this.changePage(-1));
    this.input.keyboard?.on('keydown-E', () => this.changePage(1));
    this.input.keyboard?.on('keydown-OPEN_BRACKET', () => this.selectPlacedByDelta(-1));
    this.input.keyboard?.on('keydown-CLOSED_BRACKET', () => this.selectPlacedByDelta(1));

    this.input.keyboard?.on('keydown-LEFT', (e: KeyboardEvent) => this.handleArrow(-1, 0, e.shiftKey));
    this.input.keyboard?.on('keydown-RIGHT', (e: KeyboardEvent) => this.handleArrow(1, 0, e.shiftKey));
    this.input.keyboard?.on('keydown-UP', (e: KeyboardEvent) => this.handleArrow(0, -1, e.shiftKey));
    this.input.keyboard?.on('keydown-DOWN', (e: KeyboardEvent) => this.handleArrow(0, 1, e.shiftKey));

    this.input.keyboard?.on('keydown-SPACE', (e: KeyboardEvent) => {
      e.preventDefault();
      this.handleConfirmKey();
    });
    this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => {
      e.preventDefault();
      this.handleConfirmKey();
    });

    this.input.keyboard?.on('keydown-R', () => this.rotateSelectedPlaced(15));
    this.input.keyboard?.on('keydown-Z', () => this.cycleScaleSelectedPlaced());
    this.input.keyboard?.on('keydown-DELETE', () => this.deleteSelectedOrNearest());
    this.input.keyboard?.on('keydown-BACKSPACE', () => this.deleteSelectedOrNearest());
  }

  private enterCanvasSection(preferSelect = true): void {
    this.focusSection = 'canvas';
    if (preferSelect && this.placedEntries.length > 0) {
      this.canvasMode = 'select';
      const existing = this.placedEntries.find((e) => e.data.uid === this.selectedPlacedUid);
      const target = existing ?? this.placedEntries[this.placedEntries.length - 1];
      this.selectedPlacedUid = target.data.uid;
      this.cursorNx = target.data.nx;
      this.cursorNy = target.data.ny;
    } else {
      this.canvasMode = 'stamp';
    }
  }

  private selectPlacedByDelta(delta: number): void {
    const total = this.placedEntries.length;
    if (total === 0) {
      this.selectedPlacedUid = null;
      this.canvasMode = 'stamp';
      gameAudio.playMove();
      this.refreshHighlights();
      return;
    }
    this.focusSection = 'canvas';
    this.canvasMode = 'select';
    const curIdx = this.placedEntries.findIndex((e) => e.data.uid === this.selectedPlacedUid);
    const nextIdx =
      curIdx === -1
        ? delta >= 0
          ? 0
          : total - 1
        : (curIdx + delta + total) % total;
    const target = this.placedEntries[nextIdx];
    this.selectedPlacedUid = target.data.uid;
    this.cursorNx = target.data.nx;
    this.cursorNy = target.data.ny;
    gameAudio.playMove();
    this.refreshHighlights();
  }

  private changePage(delta: number): void {
    this.pageIndex = (this.pageIndex + delta + ALBUM_PAGES.length) % ALBUM_PAGES.length;
    this.selectedPlacedUid = null;
    gameAudio.playMove();
    this.buildSceneVisuals();
    if (this.focusSection === 'canvas') {
      this.enterCanvasSection(true);
      this.refreshHighlights();
    }
  }

  private ensureSelectedPlacedForAction(): void {
    if (this.selectedPlacedUid && this.placedEntries.some((e) => e.data.uid === this.selectedPlacedUid)) {
      return;
    }
    if (this.placedEntries.length === 0) {
      this.selectedPlacedUid = null;
      return;
    }
    let bestUid = this.placedEntries[this.placedEntries.length - 1].data.uid;
    let bestDist = Infinity;
    for (const e of this.placedEntries) {
      const d = Math.hypot(e.data.nx - this.cursorNx, e.data.ny - this.cursorNy);
      if (d < bestDist) {
        bestDist = d;
        bestUid = e.data.uid;
      }
    }
    this.selectedPlacedUid = bestUid;
  }

  private clearCurrentPage(): void {
    clearStickerPage(this.pageIndex);
    this.selectedPlacedUid = null;
    this.canvasMode = 'stamp';
    gameAudio.playWrong();
    this.renderPlacedStickers();
    this.refreshHighlights();
  }

  private handleArrow(dx: number, dy: number, shiftKey = false): void {
    if (this.focusSection === 'page_nav') {
      if (dx !== 0) {
        this.pageNavIdx = (this.pageNavIdx + (dx > 0 ? 1 : -1) + 2) % 2;
        gameAudio.playMove();
        this.refreshHighlights();
      } else if (dy > 0) {
        this.enterCanvasSection(true);
        gameAudio.playMove();
        this.refreshHighlights();
      }
      return;
    }

    if (this.focusSection === 'actions') {
      if (dx !== 0) {
        const len = Math.max(1, this.actionBtns.length);
        this.actionBtnIdx = (this.actionBtnIdx + (dx > 0 ? 1 : -1) + len) % len;
        gameAudio.playMove();
        this.refreshHighlights();
      } else if (dy < 0) {
        this.enterCanvasSection(true);
        gameAudio.playMove();
        this.refreshHighlights();
      }
      return;
    }

    if (this.focusSection === 'tray') {
      const cols = 4;
      const rows = Math.ceil(STICKERS.length / cols);
      let r = Math.floor(this.traySelectedIdx / cols);
      let c = this.traySelectedIdx % cols;
      c = (c + dx + cols) % cols;
      r = (r + dy + rows) % rows;
      const next = Math.min(STICKERS.length - 1, r * cols + c);
      this.traySelectedIdx = next;
      const def = STICKERS[next];
      if (def && getUnlockedStickers().includes(def.id)) {
        this.activeStickerId = def.id;
      }
      gameAudio.playMove();
      this.refreshHighlights();
      return;
    }

    // Canvas section: when a placed sticker is selected in 'select' mode, Arrow keys move it smoothly!
    if (this.canvasMode === 'select' && this.selectedPlacedUid) {
      const entry = this.placedEntries.find((e) => e.data.uid === this.selectedPlacedUid);
      if (entry) {
        const stepX = shiftKey ? 0.02 : 0.045;
        const stepY = shiftKey ? 0.025 : 0.055;
        entry.data.nx = Phaser.Math.Clamp(entry.data.nx + dx * stepX, 0.06, 0.94);
        entry.data.ny = Phaser.Math.Clamp(entry.data.ny + dy * stepY, 0.08, 0.92);
        entry.baseX = this.pageRect.x + entry.data.nx * this.pageRect.w;
        entry.baseY = this.pageRect.y + entry.data.ny * this.pageRect.h;
        entry.sprite.setPosition(entry.baseX, entry.baseY);
        this.cursorNx = entry.data.nx;
        this.cursorNy = entry.data.ny;
        updatePlacedSticker(entry.data.uid, { nx: entry.data.nx, ny: entry.data.ny });
        gameAudio.playMove();
        this.refreshHighlights();
        return;
      }
    }

    // Stamp mode: Arrow keys aim the placement crosshair
    this.cursorNx = Phaser.Math.Clamp(this.cursorNx + dx * 0.08, 0.08, 0.92);
    this.cursorNy = Phaser.Math.Clamp(this.cursorNy + dy * 0.09, 0.1, 0.9);
    gameAudio.playMove();
    this.refreshHighlights();
  }

  private handleConfirmKey(): void {
    if (this.focusSection === 'page_nav') {
      this.changePage(this.pageNavIdx === 0 ? -1 : 1);
      return;
    }

    if (this.focusSection === 'actions') {
      if (this.actionBtnIdx === 0) {
        this.rotateSelectedPlaced(15);
      } else if (this.actionBtnIdx === 1) {
        this.cycleScaleSelectedPlaced();
      } else if (this.actionBtnIdx === 2) {
        this.deleteSelectedOrNearest();
      } else if (this.actionBtnIdx === 3) {
        this.clearCurrentPage();
      }
      return;
    }

    if (this.focusSection === 'tray') {
      const def = STICKERS[this.traySelectedIdx];
      if (!def) return;
      if (!getUnlockedStickers().includes(def.id)) {
        gameAudio.playWrong();
        this.flashInfoText(`Locked! ${def.unlockHint}`);
        return;
      }
      this.activeStickerId = def.id;
      this.focusSection = 'canvas';
      this.canvasMode = 'stamp';
      this.selectedPlacedUid = null;
      gameAudio.playConfirm();
      this.refreshHighlights();
    } else if (this.canvasMode === 'select') {
      // Switch to stamp mode so player can place another sticker if desired
      this.canvasMode = 'stamp';
      gameAudio.playMove();
      this.refreshHighlights();
    } else {
      this.stampStickerAt(this.cursorNx, this.cursorNy);
    }
  }

  private stampStickerAt(nx: number, ny: number): void {
    const unlocked = getUnlockedStickers();
    if (!unlocked.includes(this.activeStickerId)) {
      gameAudio.playWrong();
      return;
    }
    const created = placeSticker(this.activeStickerId, this.pageIndex, nx, ny, 1, 0);
    if (!created) return;
    this.selectedPlacedUid = created.uid;
    this.canvasMode = 'select';
    this.cursorNx = created.nx;
    this.cursorNy = created.ny;
    gameAudio.playConfirm();
    this.renderPlacedStickers();
    this.spawnStampBurst(
      this.pageRect.x + created.nx * this.pageRect.w,
      this.pageRect.y + created.ny * this.pageRect.h,
    );
    this.refreshHighlights();
  }

  private rotateSelectedPlaced(deltaDeg: number): void {
    this.ensureSelectedPlacedForAction();
    if (!this.selectedPlacedUid) return;
    const entry = this.placedEntries.find((e) => e.data.uid === this.selectedPlacedUid);
    if (!entry) return;
    let nextRot = entry.data.rotation + deltaDeg;
    if (nextRot > 45) nextRot = -45;
    if (nextRot < -45) nextRot = 45;
    updatePlacedSticker(entry.data.uid, { rotation: nextRot });
    entry.data.rotation = nextRot;
    gameAudio.playMove();
  }

  private cycleScaleSelectedPlaced(): void {
    this.ensureSelectedPlacedForAction();
    if (!this.selectedPlacedUid) return;
    const entry = this.placedEntries.find((e) => e.data.uid === this.selectedPlacedUid);
    if (!entry) return;
    const steps = [0.75, 1.0, 1.25, 1.4];
    const curIdx = steps.findIndex((s) => Math.abs(s - entry.data.scale) < 0.12);
    const nextScale = steps[(curIdx + 1) % steps.length];
    updatePlacedSticker(entry.data.uid, { scale: nextScale });
    entry.data.scale = nextScale;
    const pageScale = Phaser.Math.Clamp(Math.min(this.pageRect.w, this.pageRect.h) / 520, 0.45, 0.72);
    entry.baseScale = pageScale * nextScale;
    gameAudio.playMove();
  }

  private deleteSelectedOrNearest(): void {
    let targetUid = this.selectedPlacedUid;
    if (!targetUid && this.placedEntries.length > 0) {
      // Find closest placed sticker to cursor
      let bestDist = Infinity;
      for (const e of this.placedEntries) {
        const d = Math.hypot(e.data.nx - this.cursorNx, e.data.ny - this.cursorNy);
        if (d < bestDist) {
          bestDist = d;
          targetUid = e.data.uid;
        }
      }
    }
    if (!targetUid) return;
    if (removePlacedSticker(targetUid)) {
      if (this.selectedPlacedUid === targetUid) {
        this.selectedPlacedUid = null;
      }
      gameAudio.playWrong();
      this.renderPlacedStickers();
      if (this.placedEntries.length > 0) {
        const fallback = this.placedEntries[this.placedEntries.length - 1];
        this.selectedPlacedUid = fallback.data.uid;
        this.cursorNx = fallback.data.nx;
        this.cursorNy = fallback.data.ny;
      } else {
        this.canvasMode = 'stamp';
      }
      this.refreshHighlights();
    }
  }

  private spawnStampBurst(x: number, y: number): void {
    const colors = [0xffe066, 0xff8a65, 0x4dd0e1, 0xce93d8, 0x81c784];
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI * 2) / 8;
      const dot = this.add.circle(x, y, 4.5, colors[i % colors.length]).setDepth(45);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * 34,
        y: y + Math.sin(angle) * 34,
        alpha: 0,
        scale: 0.2,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }

  private flashInfoText(msg: string): void {
    if (this.infoBarText?.active) {
      this.infoBarText.setText(msg);
    }
  }

  private buildSceneVisuals(): void {
    this.tweens.killAll();
    const existingChildren = [...this.children.list];
    for (const child of existingChildren) {
      if (child.scene) {
        child.destroy();
      }
    }
    this.placedEntries = [];
    this.traySlots = [];
    this.pageNavBtns = [];
    this.actionBtns = [];
    this.pageFocusBorder = undefined;
    this.trayFocusBorder = undefined;
    this.selectionRing = undefined;
    this.cursorMarker = undefined;

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCompact = w < 740 || h < 500;
    const unlocked = getUnlockedStickers();

    // Cozy castle backdrop
    if (this.textures.exists('bg_treasure_room')) {
      const bg = this.add.image(w / 2, h / 2, 'bg_treasure_room').setDepth(0);
      const bgScale = Math.max(w / bg.width, h / bg.height);
      bg.setScale(bgScale);
    } else {
      this.add.rectangle(w / 2, h / 2, w, h, 0x2e233a).setDepth(0);
    }
    this.add.rectangle(0, 0, w, h, 0x1b1128, 0.45).setOrigin(0, 0).setDepth(1);

    // Top Header Bar
    const headerY = isCompact ? 26 : 32;
    const useIconMute = isCompactMuteViewport(w, h);
    const fsW = useIconMute ? 38 : 40;
    const muteW = useIconMute ? 40 : 114;
    const muteH = 34;
    const topGap = useIconMute ? 6 : 8;
    const leftMargin = isPortrait ? 12 : 16;
    const rightMargin = isPortrait ? 12 : 16;
    const fsX = w - rightMargin - fsW / 2;
    const muteX = fsX - fsW / 2 - topGap - muteW / 2;

    // Top-left Back button
    const backW = isPortrait ? 76 : useIconMute ? 84 : 114;
    const backX = leftMargin + backW / 2;
    this.createPillButton(
      backX,
      headerY,
      backW,
      34,
      isPortrait || useIconMute ? '← Back' : '← Back (ESC)',
      0x5d4037,
      0xffd54f,
      () => this.goBack(),
    );

    // Fullscreen & Sound Mute Buttons (top-right)
    createFullscreenButton(this, {
      x: fsX,
      y: headerY,
      w: fsW,
      h: muteH,
      radius: 12,
      depth: 20,
      hitW: Math.min(44, fsW + topGap),
      hitH: 44,
    });

    this.muteBtnRect = { x: muteX - muteW / 2, y: headerY - muteH / 2, w: muteW, h: muteH };
    this.muteBtnBg = this.add.graphics().setDepth(20);
    this.muteBtnText = this.add
      .text(muteX, headerY, '', {
        fontFamily: '"Nunito", sans-serif',
        fontSize: useIconMute ? '18px' : '14px',
        fontStyle: 'bold',
        color: '#fff8e1',
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.updateMuteBtnVisual(gameAudio.isMuted());
    const muteZone = this.add
      .zone(muteX, headerY, Math.max(muteW, 42), Math.max(muteH, 44))
      .setInteractive({ useHandCursor: true })
      .setDepth(22);
    bindMuteButtonWithDebugLongPress(this, muteZone, () => {
      const muted = gameAudio.toggleMute();
      recordProgress({ muted });
      this.updateMuteBtnVisual(muted);
    });

    // Unlocked count badge (left of Mute button on landscape)
    let titleMaxRight = muteX - muteW / 2 - 10;
    const countLabel = `★ ${unlocked.length}/${STICKERS.length} Stickers`;
    if (!isPortrait) {
      const badgeW = 148;
      const badgeX = muteX - muteW / 2 - 12 - badgeW / 2;
      titleMaxRight = badgeX - badgeW / 2 - 12;
      const badgeBg = this.add.graphics().setDepth(20);
      badgeBg.fillStyle(0x3a2315, 0.9);
      badgeBg.fillRoundedRect(badgeX - badgeW / 2, headerY - 16, badgeW, 32, 14);
      badgeBg.lineStyle(2, 0xffca28, 0.9);
      badgeBg.strokeRoundedRect(badgeX - badgeW / 2, headerY - 16, badgeW, 32, 14);
      this.add
        .text(badgeX, headerY, countLabel, {
          fontFamily: '"Nunito", sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffe082',
        })
        .setOrigin(0.5)
        .setDepth(21);
    }

    // Sticker Album title cleanly placed after the top-left Back button
    const titleSize = isPortrait ? 20 : isCompact ? 22 : 28;
    const titleX = leftMargin + backW + (isPortrait ? 10 : 14);
    const titleTxt = this.add
      .text(titleX, headerY, 'Sticker Album', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#fff4c2',
        stroke: '#3e2723',
        strokeThickness: 5,
      })
      .setOrigin(0, 0.5)
      .setDepth(20);
    const maxTitleW = Math.max(80, titleMaxRight - titleX);
    if (titleTxt.width > maxTitleW) {
      titleTxt.setScale(maxTitleW / titleTxt.width);
    }

    // Main Layout Regions
    const topContentY = isCompact ? 54 : 64;
    const bottomFooterH = isCompact ? 34 : 38;
    const availH = h - topContentY - bottomFooterH - 8;

    let trayRect: { x: number; y: number; w: number; h: number };
    if (isPortrait) {
      const pageSectionH = Math.floor(availH * 0.52);
      const pageHeaderH = 34;
      const pageToolbarH = 36;
      const padX = 14;
      this.pageRect = {
        x: padX,
        y: topContentY + pageHeaderH,
        w: w - padX * 2,
        h: Math.max(120, pageSectionH - pageHeaderH - pageToolbarH),
      };
      trayRect = {
        x: padX,
        y: topContentY + pageSectionH + 8,
        w: w - padX * 2,
        h: Math.max(120, availH - pageSectionH - 8),
      };
    } else {
      const padX = Math.max(16, Math.floor(w * 0.025));
      const gapX = 16;
      const pageW = Math.floor((w - padX * 2 - gapX) * 0.61);
      const trayW = w - padX * 2 - gapX - pageW;
      const pageHeaderH = 36;
      const pageToolbarH = 40;
      this.pageRect = {
        x: padX,
        y: topContentY + pageHeaderH,
        w: pageW,
        h: Math.max(160, availH - pageHeaderH - pageToolbarH),
      };
      trayRect = {
        x: padX + pageW + gapX,
        y: topContentY,
        w: trayW,
        h: availH,
      };
    }

    // 1. Page Navigation Header above Album Page
    const pageDef = ALBUM_PAGES[this.pageIndex];
    const navY = this.pageRect.y - 18;
    const navBtnW = isCompact ? 62 : 76;
    const prevBtn = this.createPillButton(
      this.pageRect.x + navBtnW / 2,
      navY,
      navBtnW,
      28,
      '◀ Prev',
      0x4e342e,
      0xffd54f,
      () => {
        this.focusSection = 'page_nav';
        this.pageNavIdx = 0;
        this.changePage(-1);
      },
    );
    const nextBtn = this.createPillButton(
      this.pageRect.x + this.pageRect.w - navBtnW / 2,
      navY,
      navBtnW,
      28,
      'Next ▶',
      0x4e342e,
      0xffd54f,
      () => {
        this.focusSection = 'page_nav';
        this.pageNavIdx = 1;
        this.changePage(1);
      },
    );
    this.pageNavBtns = [prevBtn, nextBtn];
    this.add
      .text(
        this.pageRect.x + this.pageRect.w / 2,
        navY,
        `Page ${this.pageIndex + 1}/${ALBUM_PAGES.length} · ${pageDef.title}`,
        {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isCompact ? '14px' : '17px',
          color: '#fff8e1',
          stroke: '#3e2723',
          strokeThickness: 4,
        },
      )
      .setOrigin(0.5)
      .setDepth(21);

    // 2. Illustrated Album Page Canvas
    this.drawAlbumPageBackdrop(pageDef);

    // Focus border around Album Page when Canvas section is active
    this.pageFocusBorder = this.add.graphics().setDepth(35);
    this.pageFocusBorder.lineStyle(4, 0xffe066, 1);
    this.pageFocusBorder.strokeRoundedRect(
      this.pageRect.x - 3,
      this.pageRect.y - 3,
      this.pageRect.w + 6,
      this.pageRect.h + 6,
      16,
    );
    this.pageFocusBorder.setVisible(false);

    // Interactive drop/stamp zone on Album Page
    const pageZone = this.add
      .zone(
        this.pageRect.x + this.pageRect.w / 2,
        this.pageRect.y + this.pageRect.h / 2,
        this.pageRect.w,
        this.pageRect.h,
      )
      .setInteractive({ useHandCursor: true })
      .setDepth(12);
    pageZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const nx = (pointer.x - this.pageRect.x) / this.pageRect.w;
      const ny = (pointer.y - this.pageRect.y) / this.pageRect.h;
      this.cursorNx = Phaser.Math.Clamp(nx, 0.06, 0.94);
      this.cursorNy = Phaser.Math.Clamp(ny, 0.08, 0.92);
      this.focusSection = 'canvas';
      this.stampStickerAt(this.cursorNx, this.cursorNy);
    });

    // 3. Album Page Toolbar (Rotate, Resize, Remove, Clear Page)
    const toolY = this.pageRect.y + this.pageRect.h + 20;
    const tools: { label: string; color: number; onClick: () => void }[] = [
      { label: '↻ Rotate', color: 0x3949ab, onClick: () => this.rotateSelectedPlaced(15) },
      { label: '⤢ Size', color: 0x00897b, onClick: () => this.cycleScaleSelectedPlaced() },
      { label: '✕ Remove', color: 0xc62828, onClick: () => this.deleteSelectedOrNearest() },
      {
        label: 'Clear Page',
        color: 0x5d4037,
        onClick: () => this.clearCurrentPage(),
      },
    ];
    const toolGap = 8;
    const toolW = Math.min(116, Math.floor((this.pageRect.w - toolGap * (tools.length - 1)) / tools.length));
    const totalToolsW = tools.length * toolW + (tools.length - 1) * toolGap;
    const startToolX = this.pageRect.x + (this.pageRect.w - totalToolsW) / 2 + toolW / 2;
    tools.forEach((t, idx) => {
      const btn = this.createPillButton(
        startToolX + idx * (toolW + toolGap),
        toolY,
        toolW,
        30,
        t.label,
        t.color,
        0xfff3c4,
        () => {
          this.focusSection = 'actions';
          this.actionBtnIdx = idx;
          t.onClick();
          this.refreshHighlights();
        },
      );
      this.actionBtns.push(btn);
    });

    // 4. Sticker Tray Panel
    this.buildStickerTray(trayRect, unlocked);
    this.trayFocusBorder = this.add.graphics().setDepth(18);
    this.trayFocusBorder.lineStyle(3.5, 0xffe066, 0.95);
    this.trayFocusBorder.strokeRoundedRect(
      trayRect.x - 2,
      trayRect.y - 2,
      trayRect.w + 4,
      trayRect.h + 4,
      15,
    );
    this.trayFocusBorder.setVisible(false);

    // 5. Render Placed Stickers + Selection Ring + Keyboard Cursor
    this.selectionRing = this.add.graphics().setDepth(34);
    this.cursorMarker = this.add.container(0, 0).setDepth(38);
    const cross = this.add.graphics();
    cross.lineStyle(3, 0xffe066, 0.95);
    cross.strokeCircle(0, 0, 18);
    cross.lineBetween(-24, 0, -10, 0);
    cross.lineBetween(10, 0, 24, 0);
    cross.lineBetween(0, -24, 0, -10);
    cross.lineBetween(0, 10, 0, 24);
    this.cursorMarker.add(cross);

    this.renderPlacedStickers();

    // 6. Bottom Info / Controls Bar
    const footerY = h - bottomFooterH / 2 - 2;
    const footerBg = this.add.graphics().setDepth(20);
    footerBg.fillStyle(0x241510, 0.88);
    footerBg.fillRoundedRect(12, footerY - 15, w - 24, 30, 10);
    footerBg.lineStyle(1.5, 0xffca28, 0.55);
    footerBg.strokeRoundedRect(12, footerY - 15, w - 24, 30, 10);

    this.infoBarText = this.add
      .text(w / 2, footerY, '', {
        fontFamily: '"Nunito", sans-serif',
        fontSize: isCompact ? '11px' : '13px',
        fontStyle: 'bold',
        color: '#ffe082',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.refreshHighlights();
  }

  private pageBackdropTexByPage = new Map<string, string>();

  private drawAlbumPageBackdrop(pageDef: (typeof ALBUM_PAGES)[number]): void {
    const { x, y, w, h } = this.pageRect;
    const iw = Math.max(64, Math.round(w));
    const ih = Math.max(64, Math.round(h));
    const texKey = `album_page_canvas_${pageDef.id}_${iw}x${ih}`;

    const prevKey = this.pageBackdropTexByPage.get(pageDef.id);
    if (prevKey && prevKey !== texKey && this.textures.exists(prevKey)) {
      this.textures.remove(prevKey);
    }
    this.pageBackdropTexByPage.set(pageDef.id, texKey);

    // Drop shadow behind scrapbook page
    const shadow = this.add.graphics().setDepth(5);
    shadow.fillStyle(0x1b1020, 0.45);
    shadow.fillRoundedRect(x + 5, y + 7, w, h, 16);

    if (!this.textures.exists(texKey)) {
      const cTex = this.textures.createCanvas(texKey, iw, ih);
      if (cTex) {
        const ctx = cTex.getContext();
        ctx.clearRect(0, 0, iw, ih);
        ctx.save();

        // Clip everything strictly inside the rounded scrapbook page
        ctx.beginPath();
        ctx.roundRect(2, 2, iw - 4, ih - 4, 14);
        ctx.clip();

        const toHex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
        const grad = ctx.createLinearGradient(0, 0, 0, ih);
        grad.addColorStop(0, toHex(pageDef.skyTop));
        grad.addColorStop(0.72, toHex(pageDef.skyBottom));
        grad.addColorStop(1, toHex(pageDef.skyBottom));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, iw, ih);

        if (pageDef.id === 'castle_meadow') {
          // Warm sun + soft storybook clouds
          ctx.fillStyle = '#fff59d';
          ctx.beginPath();
          ctx.arc(iw * 0.84, ih * 0.2, Math.min(iw, ih) * 0.09, 0, Math.PI * 2);
          ctx.fill();

          const drawCloud = (cx: number, cy: number, r: number) => {
            ctx.fillStyle = 'rgba(255, 253, 245, 0.82)';
            ctx.beginPath();
            ctx.arc(cx - r, cy, r * 0.72, 0, Math.PI * 2);
            ctx.arc(cx, cy - r * 0.35, r * 0.9, 0, Math.PI * 2);
            ctx.arc(cx + r, cy, r * 0.7, 0, Math.PI * 2);
            ctx.fill();
          };
          drawCloud(iw * 0.22, ih * 0.2, Math.min(iw, ih) * 0.055);
          drawCloud(iw * 0.62, ih * 0.16, Math.min(iw, ih) * 0.045);

          // Distant storybook castle silhouette
          ctx.fillStyle = 'rgba(126, 87, 194, 0.32)';
          ctx.fillRect(iw * 0.41, ih * 0.52, iw * 0.18, ih * 0.28);
          ctx.fillRect(iw * 0.37, ih * 0.44, iw * 0.06, ih * 0.36);
          ctx.fillRect(iw * 0.57, ih * 0.44, iw * 0.06, ih * 0.36);
          ctx.beginPath();
          ctx.moveTo(iw * 0.36, ih * 0.44);
          ctx.lineTo(iw * 0.4, ih * 0.33);
          ctx.lineTo(iw * 0.44, ih * 0.44);
          ctx.moveTo(iw * 0.56, ih * 0.44);
          ctx.lineTo(iw * 0.6, ih * 0.33);
          ctx.lineTo(iw * 0.64, ih * 0.44);
          ctx.moveTo(iw * 0.45, ih * 0.52);
          ctx.lineTo(iw * 0.5, ih * 0.38);
          ctx.lineTo(iw * 0.55, ih * 0.52);
          ctx.fill();

          // Rolling hills cleanly clipped to page bottom
          ctx.fillStyle = '#9ccc65';
          ctx.beginPath();
          ctx.ellipse(iw * 0.25, ih * 0.96, iw * 0.52, ih * 0.26, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7cb342';
          ctx.beginPath();
          ctx.ellipse(iw * 0.75, ih * 0.98, iw * 0.56, ih * 0.26, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (pageDef.id === 'starry_observatory') {
          // Twinkling stars + crescent moon
          ctx.fillStyle = 'rgba(255, 249, 196, 0.9)';
          const stars = [
            [0.12, 0.18],
            [0.24, 0.3],
            [0.38, 0.15],
            [0.54, 0.24],
            [0.68, 0.14],
            [0.88, 0.3],
            [0.18, 0.56],
            [0.78, 0.54],
            [0.45, 0.46],
          ];
          for (const [sx, sy] of stars) {
            ctx.beginPath();
            ctx.arc(iw * sx, ih * sy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ffe082';
          ctx.beginPath();
          ctx.arc(iw * 0.82, ih * 0.22, Math.min(iw, ih) * 0.09, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = toHex(pageDef.skyTop);
          ctx.beginPath();
          ctx.arc(iw * 0.85, ih * 0.2, Math.min(iw, ih) * 0.075, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#311b92';
          ctx.beginPath();
          ctx.ellipse(iw * 0.5, ih * 1.0, iw * 0.72, ih * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Golden Treasure Cove: turquoise sea + sandy shore + warm sun
          ctx.fillStyle = '#ffd54f';
          ctx.beginPath();
          ctx.arc(iw * 0.18, ih * 0.2, Math.min(iw, ih) * 0.085, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#26c6da';
          ctx.fillRect(0, ih * 0.58, iw, ih * 0.26);
          ctx.fillStyle = '#f4c56a';
          ctx.beginPath();
          ctx.ellipse(iw * 0.5, ih * 0.98, iw * 0.75, ih * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp inner white border + outer storybook frame
        ctx.restore();
        ctx.strokeStyle = toHex(pageDef.borderColor);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(3, 3, iw - 6, ih - 6, 14);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 248, 225, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(7, 7, iw - 14, ih - 14, 11);
        ctx.stroke();

        cTex.refresh();
      }
    }

    this.add.image(x, y, texKey).setOrigin(0, 0).setDepth(6);
  }

  private buildStickerTray(
    rect: { x: number; y: number; w: number; h: number },
    unlocked: StickerId[],
  ): void {
    const g = this.add.graphics().setDepth(10);
    g.fillStyle(0x3a2315, 0.92);
    g.fillRoundedRect(rect.x, rect.y, rect.w, rect.h, 14);
    g.lineStyle(3, 0xd4a373, 0.95);
    g.strokeRoundedRect(rect.x, rect.y, rect.w, rect.h, 14);

    const headerH = 26;
    this.add
      .text(rect.x + rect.w / 2, rect.y + 14, 'Sticker Box (★ Row 5: Mastery)', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: rect.w < 300 ? '12.5px' : '14.5px',
        color: '#ffe082',
        stroke: '#2c1810',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(12);

    const cols = 4;
    const rows = Math.ceil(STICKERS.length / cols);
    const pad = 7;
    const gap = 5;
    const gridW = rect.w - pad * 2;
    const gridH = rect.h - headerH - pad * 2;
    const cellW = Math.floor((gridW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((gridH - gap * (rows - 1)) / rows);

    STICKERS.forEach((def, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const cx = rect.x + pad + c * (cellW + gap) + cellW / 2;
      const cy = rect.y + headerH + pad + r * (cellH + gap) + cellH / 2;
      const isUnlocked = unlocked.includes(def.id);
      const isMastery = Boolean(def.isMastery);

      const container = this.add.container(cx, cy).setDepth(15);
      const bg = this.add.graphics();
      container.add(bg);

      let shimmer: Phaser.GameObjects.Arc | undefined;
      if (isMastery && isUnlocked) {
        shimmer = this.add.circle(0, -5, Math.min(cellW, cellH) * 0.34, 0xffd54f, 0.28);
        container.add(shimmer);
      }

      const icon = this.add.image(0, -6, getStickerTextureKey(def.id));
      const iconScale = Math.min((cellW - 12) / 128, (cellH - 20) / 128, 0.44);
      icon.setScale(iconScale);
      if (!isUnlocked) {
        icon.setTint(isMastery ? 0x4a3820 : 0x2a2232).setAlpha(isMastery ? 0.62 : 0.55);
      }
      container.add(icon);

      if (isMastery) {
        const crownMark = this.add
          .text(cellW / 2 - 4, -cellH / 2 + 4, isUnlocked ? '👑' : '🔒', {
            fontSize: cellW < 68 ? '9px' : '11px',
          })
          .setOrigin(1, 0);
        container.add(crownMark);
      }

      const label = this.add
        .text(0, cellH / 2 - 9, isUnlocked ? def.shortName : isMastery ? 'Mastery' : 'Locked', {
          fontFamily: '"Nunito", sans-serif',
          fontSize: cellW < 68 ? '9px' : '10.5px',
          fontStyle: 'bold',
          color: isUnlocked
            ? isMastery
              ? '#ffe082'
              : '#fff8e1'
            : isMastery
              ? '#d4b475'
              : '#b0a39a',
        })
        .setOrigin(0.5);
      if (label.width > cellW - 6) {
        label.setScale((cellW - 6) / label.width);
      }
      container.add(label);

      const hit = this.add
        .zone(0, 0, Math.max(cellW, 44), Math.max(cellH, 44))
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        this.traySelectedIdx = idx;
        this.focusSection = 'tray';
        if (isUnlocked) {
          this.activeStickerId = def.id;
          gameAudio.playConfirm();
        } else {
          gameAudio.playWrong();
        }
        this.refreshHighlights();
      });
      container.add(hit);

      this.traySlots.push({
        stickerId: def.id,
        unlocked: isUnlocked,
        isMastery,
        container,
        icon,
        bg,
        shimmer,
        cellW,
        cellH,
      });
    });
  }

  private renderPlacedStickers(): void {
    for (const e of this.placedEntries) {
      e.sprite.destroy();
      e.halo?.destroy();
      e.crown?.destroy();
      e.sparkles?.forEach((sp) => sp.destroy());
    }
    this.placedEntries = [];

    const placed = getPlacedStickers(this.pageIndex);
    const pageScale = Phaser.Math.Clamp(Math.min(this.pageRect.w, this.pageRect.h) / 520, 0.45, 0.72);

    placed.forEach((item, idx) => {
      const def = STICKER_BY_ID[item.stickerId];
      const isMastery = Boolean(def?.isMastery);
      const px = this.pageRect.x + item.nx * this.pageRect.w;
      const py = this.pageRect.y + item.ny * this.pageRect.h;
      const baseScale = pageScale * item.scale;
      const baseDepth = 25 + idx * 0.02;

      let halo: Phaser.GameObjects.Arc | undefined;
      let sparkles: Phaser.GameObjects.Image[] | undefined;
      let crown: Phaser.GameObjects.Text | undefined;

      if (isMastery) {
        halo = this.add
          .circle(px, py, 52 * baseScale, 0xffd54f, 0.28)
          .setStrokeStyle(2.5, 0xfff59d, 0.75)
          .setDepth(baseDepth - 0.005);

        sparkles = [0, 1, 2].map(() =>
          this.add
            .image(px, py, MASTERY_SPARKLE_TEX)
            .setScale(baseScale * 0.75)
            .setDepth(baseDepth + 0.006),
        );

        crown = this.add
          .text(px, py - 58 * baseScale, '👑', {
            fontSize: `${Math.max(14, Math.round(22 * baseScale))}px`,
          })
          .setOrigin(0.5)
          .setDepth(baseDepth + 0.008);
      }

      const sprite = this.add
        .image(px, py, getStickerTextureKey(item.stickerId))
        .setScale(baseScale)
        .setAngle(item.rotation)
        .setDepth(baseDepth)
        .setInteractive({ useHandCursor: true, draggable: true });

      const entry: PlacedSpriteEntry = {
        data: item,
        sprite,
        baseX: px,
        baseY: py,
        baseScale,
        phase: idx * 1.15,
        isMastery,
        halo,
        sparkles,
        crown,
      };

      sprite.on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        this.selectedPlacedUid = item.uid;
        this.focusSection = 'canvas';
        this.canvasMode = 'select';
        this.cursorNx = item.nx;
        this.cursorNy = item.ny;
        gameAudio.playMove();
        this.refreshHighlights();
      });

      sprite.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        const clampedX = Phaser.Math.Clamp(dragX, this.pageRect.x + 22, this.pageRect.x + this.pageRect.w - 22);
        const clampedY = Phaser.Math.Clamp(dragY, this.pageRect.y + 22, this.pageRect.y + this.pageRect.h - 22);
        entry.baseX = clampedX;
        entry.baseY = clampedY;
        sprite.setPosition(clampedX, clampedY);
      });

      sprite.on('dragend', () => {
        const nx = (entry.baseX - this.pageRect.x) / this.pageRect.w;
        const ny = (entry.baseY - this.pageRect.y) / this.pageRect.h;
        entry.data.nx = Phaser.Math.Clamp(nx, 0.06, 0.94);
        entry.data.ny = Phaser.Math.Clamp(ny, 0.08, 0.92);
        this.cursorNx = entry.data.nx;
        this.cursorNy = entry.data.ny;
        updatePlacedSticker(entry.data.uid, { nx: entry.data.nx, ny: entry.data.ny });
        gameAudio.playConfirm();
      });

      this.placedEntries.push(entry);
    });
  }

  private getLockedHintWithProgress(id: StickerId): string {
    const def = STICKER_BY_ID[id];
    if (!def) return '';
    const save = getSave();
    if (id === 'sticker_mastery_explorer') {
      return `Mastery Locked: ${def.name} — ${def.unlockHint} (${save.endingsSeen.length}/6)`;
    }
    if (id === 'sticker_mastery_collector') {
      const adopted = getAdoptedCosmeticsCount();
      return `Mastery Locked: ${def.name} — Adopt 5+ pets (${adopted}/5) or earn 20+ items (${save.collectibles.length}/20)!`;
    }
    if (def.isMastery) {
      return `Mastery Locked: ${def.name} — ${def.unlockHint}`;
    }
    return `Locked: ${def.name} — ${def.unlockHint}`;
  }

  private refreshHighlights(): void {
    // Update Page Controls (Prev / Next) focus
    this.pageNavBtns.forEach((btn, idx) => {
      const focused = this.focusSection === 'page_nav' && idx === this.pageNavIdx;
      const glow = btn.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(focused);
      btn.setScale(focused ? 1.09 : 1);
    });

    // Update Action Bar (Rotate / Size / Remove / Clear Page) focus
    this.actionBtns.forEach((btn, idx) => {
      const focused = this.focusSection === 'actions' && idx === this.actionBtnIdx;
      const glow = btn.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(focused);
      btn.setScale(focused ? 1.08 : 1);
    });

    // Section borders for Canvas and Sticker Box
    this.pageFocusBorder?.setVisible(this.focusSection === 'canvas');
    this.trayFocusBorder?.setVisible(this.focusSection === 'tray');

    // Update tray slot borders
    this.traySlots.forEach((slot, idx) => {
      const isSelected = slot.stickerId === this.activeStickerId && slot.unlocked;
      const isFocused = this.focusSection === 'tray' && idx === this.traySelectedIdx;
      slot.bg.clear();
      if (slot.isMastery) {
        slot.bg.fillStyle(
          slot.unlocked ? (isSelected ? 0x7d5318 : 0x5c3d12) : 0x2f2314,
          0.96,
        );
      } else {
        slot.bg.fillStyle(
          slot.unlocked ? (isSelected ? 0x6d4c41 : 0x4e342e) : 0x2a1d19,
          0.95,
        );
      }
      slot.bg.fillRoundedRect(-slot.cellW / 2, -slot.cellH / 2, slot.cellW, slot.cellH, 10);
      if (isFocused) {
        slot.bg.lineStyle(3, 0xffe066, 1);
      } else if (isSelected) {
        slot.bg.lineStyle(2.5, slot.isMastery ? 0xffd54f : 0x81c784, 1);
      } else if (slot.isMastery) {
        slot.bg.lineStyle(2, slot.unlocked ? 0xffca28 : 0x8d6e3a, slot.unlocked ? 0.92 : 0.65);
      } else {
        slot.bg.lineStyle(1.5, 0x8d6e63, 0.55);
      }
      slot.bg.strokeRoundedRect(-slot.cellW / 2, -slot.cellH / 2, slot.cellW, slot.cellH, 10);
    });

    // Update keyboard cursor marker (only visible when aiming to stamp a new sticker)
    if (this.cursorMarker) {
      const showCursor = this.focusSection === 'canvas' && this.canvasMode === 'stamp';
      this.cursorMarker.setVisible(showCursor);
      this.cursorMarker.setPosition(
        this.pageRect.x + this.cursorNx * this.pageRect.w,
        this.pageRect.y + this.cursorNy * this.pageRect.h,
      );
    }

    // Update info bar
    if (this.infoBarText) {
      const focusedDef = STICKERS[this.traySelectedIdx];
      const activeDef = STICKER_BY_ID[this.activeStickerId];
      if (this.focusSection === 'tray' && focusedDef && !getUnlockedStickers().includes(focusedDef.id)) {
        this.infoBarText.setText(this.getLockedHintWithProgress(focusedDef.id));
      } else {
        const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
        if (isTouch) {
          const badge = activeDef?.isMastery ? '👑 Mastery: ' : 'Active: ';
          this.infoBarText.setText(
            `${badge}${activeDef?.name ?? 'Sticker'}  |  Tap page to stick · Drag stickers to move · Tap Rotate/Size/Remove`,
          );
        } else {
          let sectionHint: string;
          if (this.focusSection === 'page_nav') {
            sectionHint = '[Page Nav] ← → Prev/Next · SPACE Turn Page';
          } else if (this.focusSection === 'tray') {
            sectionHint = `[Sticker Box] Arrows Pick · SPACE Stamp ${activeDef?.name ?? 'Sticker'}`;
          } else if (this.focusSection === 'canvas') {
            const selIdx = this.selectedPlacedUid
              ? this.placedEntries.findIndex((e) => e.data.uid === this.selectedPlacedUid)
              : -1;
            if (this.canvasMode === 'select' && selIdx >= 0) {
              const selDef = STICKER_BY_ID[this.placedEntries[selIdx].data.stickerId];
              sectionHint = `[Placed ${selIdx + 1}/${this.placedEntries.length}: ${selDef?.shortName ?? 'Sticker'}] Arrows Move · [ ] Switch · R Rotate · Z Size · SPACE New Stamp`;
            } else {
              const switchPart = this.placedEntries.length > 0 ? ' · [ ] Select Placed' : '';
              sectionHint = `[Stamp: ${activeDef?.shortName ?? 'Sticker'}] Arrows Aim · SPACE Stamp${switchPart}`;
            }
          } else {
            sectionHint = '[Tools] ← → Rotate/Size/Remove/Clear · SPACE Apply · [ ] Switch Sticker';
          }
          this.infoBarText.setText(`${sectionHint}  |  TAB Section · ESC Back`);
        }
      }
      const maxFooterW = this.scale.width - 42;
      this.infoBarText.setScale(1);
      if (this.infoBarText.width > maxFooterW) {
        this.infoBarText.setScale(maxFooterW / this.infoBarText.width);
      }
    }
  }

  private createPillButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    fillColor: number,
    borderColor: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(22);

    const glow = this.add.graphics().setName('glow');
    glow.lineStyle(4, 0xfff59d, 1);
    glow.strokeRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 13);
    glow.setVisible(false);
    c.add(glow);

    const bg = this.add.graphics();
    bg.fillStyle(fillColor, 0.95);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    bg.lineStyle(2, borderColor, 0.95);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    c.add(bg);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Nunito", sans-serif',
        fontSize: w < 75 ? '11px' : '13px',
        fontStyle: 'bold',
        color: '#fff8e1',
      })
      .setOrigin(0.5);
    if (txt.width > w - 10) {
      txt.setScale((w - 10) / txt.width);
    }
    c.add(txt);

    const hit = this.add
      .zone(0, 0, Math.max(w, 44), Math.max(h, 44))
      .setInteractive({ useHandCursor: true });
    hit.on('pointerdown', onClick);
    c.add(hit);
    return c;
  }

  private updateMuteBtnVisual(muted: boolean): void {
    if (!this.muteBtnBg || !this.muteBtnRect || !this.muteBtnText) return;
    const { x, y, w, h } = this.muteBtnRect;
    const useIconMute = isCompactMuteViewport(this.scale.width, this.scale.height);
    this.muteBtnBg.clear();
    this.muteBtnBg.fillStyle(muted ? 0x632228 : 0x4a2e19, muted ? 0.96 : 0.92);
    this.muteBtnBg.fillRoundedRect(x, y, w, h, 12);
    this.muteBtnBg.lineStyle(2.5, muted ? 0xff7b72 : 0xffd54f, 0.98);
    this.muteBtnBg.strokeRoundedRect(x, y, w, h, 12);
    this.muteBtnText.setText(
      useIconMute ? (muted ? '🔇' : '🔊') : muted ? '🔇 Muted (S)' : '🔊 Sound (S)',
    );
  }

  update(time: number): void {
    const t = time * 0.003;

    // Gentle golden shimmer pulse on unlocked Mastery Sticker tray slots
    for (let i = 0; i < this.traySlots.length; i++) {
      const slot = this.traySlots[i];
      if (slot.isMastery && slot.unlocked && slot.shimmer) {
        const pulse = 0.22 + (Math.sin(t * 1.9 + i * 1.1) * 0.5 + 0.5) * 0.26;
        const sc = 0.94 + Math.sin(t * 1.9 + i * 1.1) * 0.1;
        slot.shimmer.setAlpha(pulse).setScale(sc);
      }
    }

    // Animate every placed sticker on the album page!
    for (const entry of this.placedEntries) {
      const def = STICKER_BY_ID[entry.data.stickerId];
      const style = def?.animStyle ?? 'bounce';
      const p = t + entry.phase;

      let ox = 0;
      let oy = 0;
      let sx = entry.baseScale;
      let sy = entry.baseScale;
      let rot = entry.data.rotation;

      if (style === 'bounce') {
        oy = -Math.abs(Math.sin(p * 1.35)) * 7;
        const squash = Math.sin(p * 2.7) * 0.04;
        sx = entry.baseScale * (1 - squash);
        sy = entry.baseScale * (1 + squash);
      } else if (style === 'wiggle') {
        rot = entry.data.rotation + Math.sin(p * 1.7) * 9;
      } else if (style === 'float') {
        oy = Math.sin(p * 1.1) * 6;
        ox = Math.cos(p * 0.7) * 3;
      } else if (style === 'pulse') {
        const pulse = 1 + Math.sin(p * 1.9) * 0.08;
        sx = entry.baseScale * pulse;
        sy = entry.baseScale * pulse;
      } else if (style === 'spin') {
        rot = entry.data.rotation + Math.sin(p * 1.2) * 18;
        oy = Math.sin(p * 1.6) * 4;
      } else {
        // twinkle
        const tw = 1 + Math.sin(p * 2.4) * 0.09;
        sx = entry.baseScale * tw;
        sy = entry.baseScale * tw;
        rot = entry.data.rotation + Math.sin(p * 1.1) * 6;
      }

      // Don't override position while actively dragged
      if (!entry.sprite.input?.dragState) {
        entry.sprite.setPosition(entry.baseX + ox, entry.baseY + oy);
      }
      entry.sprite.setScale(sx, sy);
      entry.sprite.setAngle(rot);

      // Extra-special animated flair for Mastery Stickers: pulsing golden halo, orbiting sparkles & floating crown!
      if (entry.isMastery) {
        const cx = entry.sprite.x;
        const cy = entry.sprite.y;
        if (entry.halo) {
          const haloSin = Math.sin(p * 1.8);
          entry.halo
            .setPosition(cx, cy)
            .setScale(0.94 + haloSin * 0.1)
            .setAlpha(0.24 + (haloSin * 0.5 + 0.5) * 0.24);
        }
        if (entry.sparkles) {
          const orbitR = 54 * entry.baseScale;
          const spCount = entry.sparkles.length;
          for (let sIdx = 0; sIdx < spCount; sIdx++) {
            const sp = entry.sparkles[sIdx];
            const angle = p * 1.05 + (sIdx * Math.PI * 2) / spCount;
            sp.setPosition(
              cx + Math.cos(angle) * orbitR,
              cy + Math.sin(angle) * orbitR * 0.85,
            );
            const tw = 0.55 + (Math.sin(p * 3.1 + sIdx * 2.0) * 0.5 + 0.5) * 0.45;
            sp.setScale(entry.baseScale * 0.85 * tw);
            sp.setAngle(angle * 40);
          }
        }
        if (entry.crown) {
          const crownBob = Math.sin(p * 1.9) * 3.5;
          entry.crown
            .setPosition(cx, cy - 58 * entry.baseScale + crownBob)
            .setScale(0.95 + Math.sin(p * 2.2) * 0.08);
        }
      }
    }

    // Highlight selected placed sticker with a clear high-contrast pulsing ring + directional move handles
    if (this.selectionRing) {
      if (this.selectedPlacedUid) {
        this.selectionRing.clear();
        let sel: (typeof this.placedEntries)[number] | undefined;
        for (let i = 0; i < this.placedEntries.length; i++) {
          if (this.placedEntries[i].data.uid === this.selectedPlacedUid) {
            sel = this.placedEntries[i];
            break;
          }
        }
        if (sel) {
          const r = 48 * sel.baseScale;
          const pulseAlpha = 0.82 + Math.sin(t * 2.5) * 0.18;
          const sx = sel.sprite.x;
          const sy = sel.sprite.y;
          // Dark outer contrast ring so highlight pops on bright meadow & starry skies alike
          this.selectionRing.lineStyle(6, 0x3e2723, 0.85);
          this.selectionRing.strokeCircle(sx, sy, r);
          // Vivid golden inner ring
          this.selectionRing.lineStyle(3.5, 0xffe066, pulseAlpha);
          this.selectionRing.strokeCircle(sx, sy, r);
          // Directional move pips when actively in canvas select mode
          if (this.focusSection === 'canvas' && this.canvasMode === 'select') {
            const d = r + 7;
            for (let i = 0; i < CARDINAL_DIRS.length; i++) {
              const px = sx + CARDINAL_DIRS[i][0] * d;
              const py = sy + CARDINAL_DIRS[i][1] * d;
              this.selectionRing.fillStyle(0x3e2723, 0.9);
              this.selectionRing.fillCircle(px, py, 5);
              this.selectionRing.fillStyle(0xffe066, 1);
              this.selectionRing.fillCircle(px, py, 3);
            }
          }
        }
      } else if (this.selectionRing.commandBuffer.length > 0) {
        this.selectionRing.clear();
      }
    }
  }
}

const CARDINAL_DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
