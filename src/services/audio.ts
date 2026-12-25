interface SfxPlayOptions {
  volume?: number;
  rate?: number;
  jitter?: number;
  minGapMs?: number;
}

const TRACKS: Record<string, string> = {
  bgm: 'assets/audio/bgm_adventure.mp3',
  bgmMiniboss: 'assets/audio/bgm_miniboss.mp3',
  correct: 'assets/audio/chime_correct.wav',
  wrong: 'assets/audio/boing_wrong.wav',
  door: 'assets/audio/door_open.wav',
  gem: 'assets/audio/gem_sparkle.wav',
  move: 'assets/audio/ui_move.wav',
  confirm: 'assets/audio/ui_confirm.wav',
  gargoyle: 'assets/audio/gargoyle_pop.wav',
  victory: 'assets/audio/victory_fanfare.wav',
  towerFanfare: 'assets/audio/tower_fanfare.wav',
  collectibleUnlock: 'assets/audio/collectible_unlock.wav',
  streakCheer: 'assets/audio/streak_cheer.wav',
  doorKnock: 'assets/audio/door_knock.wav',
  knightTap: 'assets/audio/knight_tap.wav',
};

// Valid 44-byte pure-silence PCM WAV data URI so HTMLAudioElement unlock never hits NotSupportedError on relative paths.
const SILENT_PRIME_URL =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

// Single pre-buffered MP3 audio sprite containing all 13 SFX with leading/inter-clip silence.
// Uses the exact same MP3 codec proven to work for BGM on Android Chrome/Brave and NEVER swaps el.src.
const SFX_SPRITE_URL = 'assets/audio/sfx_sprite.mp3';
const SFX_SPRITE_MAP: Record<string, readonly [number, number]> = {
  correct: [0.25, 0.75],
  wrong: [1.18, 0.38],
  door: [1.74, 0.55],
  gem: [2.47, 0.55],
  move: [3.2, 0.08],
  confirm: [3.46, 0.22],
  gargoyle: [3.86, 0.45],
  victory: [4.49, 1.65],
  towerFanfare: [6.32, 2.75],
  collectibleUnlock: [9.25, 0.95],
  streakCheer: [10.38, 0.85],
  doorKnock: [11.41, 0.44],
  knightTap: [12.03, 0.36],
};

const BGM_VOLUME = 0.34;
const SFX_VOLUME = 0.86;
const DEFAULT_SFX_MIN_GAP_MS = 40;
const PENDING_SFX_MAX_AGE_MS = 1500;
const CONTEXT_WATCHDOG_MS = 550;
const SUSPEND_FALLBACK_MS = 450;
const HTML_SFX_POOL_SIZE = 4;

interface PendingSfx {
  key: string;
  opts: SfxPlayOptions;
  queuedAt: number;
}

interface AudioDebugInfo {
  debugOverlayEnabled: boolean;
  backend: 'webaudio' | 'html5';
  contextState: AudioContextState | 'none';
  contextCurrentTime: number;
  contextVerifiedRunning: boolean;
  sampleRate: number | null;
  baseLatencyMs: number | null;
  outputLatencyMs: number | null;
  unlocked: boolean;
  useHtmlFallback: boolean;
  muted: boolean;
  bgmWanted: boolean;
  bgmPlaying: boolean;
  bgmFallbackPlaying: boolean;
  rawFetchedCount: number;
  decodedCount: number;
  totalTracks: number;
  primed: boolean;
  htmlAudioWoken: boolean;
  htmlSfxUnlockedCount: number;
  recreatedCount: number;
  userActivationState: 'T' | 'H' | 'F' | '-';
  unlockCount: number;
  lastUnlockEvent: string;
  lastUnlockResult: string;
  lastPlayAttempt: string;
  lastError: string | null;
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

function isNotAllowedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: unknown }).name;
  if (name === 'NotAllowedError') return true;
  const msg = (err as { message?: unknown }).message;
  return typeof msg === 'string' && /notallowed|user gesture/i.test(msg);
}

/**
 * Minimal synchronous PCM 16-bit WAV parser used as a fallback if ctx.decodeAudioData()
 * ever rejects on a mobile browser for our small WAV SFX files.
 */
function decodePcm16Wav(ctx: AudioContext, bytes: ArrayBuffer): AudioBuffer | null {
  try {
    if (bytes.byteLength < 44) return null;
    const view = new DataView(bytes);
    // "RIFF" and "WAVE"
    if (view.getUint32(0, false) !== 0x52494646 || view.getUint32(8, false) !== 0x57415645) {
      return null;
    }

    let offset = 12;
    let audioFormat = 0;
    let channels = 0;
    let sampleRate = 0;
    let bitsPerSample = 0;
    let dataOffset = -1;
    let dataSize = 0;

    while (offset + 8 <= bytes.byteLength) {
      const chunkId = view.getUint32(offset, false);
      const chunkSize = view.getUint32(offset + 4, true);
      offset += 8;
      if (chunkId === 0x666d7420 && chunkSize >= 16 && offset + 16 <= bytes.byteLength) {
        // "fmt "
        audioFormat = view.getUint16(offset, true);
        channels = view.getUint16(offset + 2, true);
        sampleRate = view.getUint32(offset + 4, true);
        bitsPerSample = view.getUint16(offset + 14, true);
      } else if (chunkId === 0x64617461) {
        // "data"
        dataOffset = offset;
        dataSize = Math.min(chunkSize, bytes.byteLength - offset);
        break;
      }
      offset += chunkSize + (chunkSize & 1);
    }

    if (
      audioFormat !== 1 ||
      bitsPerSample !== 16 ||
      channels < 1 ||
      channels > 2 ||
      sampleRate < 8000 ||
      dataOffset < 0 ||
      dataSize < 2
    ) {
      return null;
    }

    const frameCount = Math.floor(dataSize / (channels * 2));
    if (frameCount <= 0) return null;

    const audioBuf = ctx.createBuffer(channels, frameCount, sampleRate);
    for (let ch = 0; ch < channels; ch++) {
      const out = audioBuf.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        const samplePos = dataOffset + (i * channels + ch) * 2;
        out[i] = view.getInt16(samplePos, true) / 32768;
      }
    }
    return audioBuf;
  } catch {
    return null;
  }
}

class GameAudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private rawBytes = new Map<string, ArrayBuffer>();
  private blobUrls = new Map<string, string>();
  private decoded = new Map<string, AudioBuffer>();
  private inflightFetches = new Map<string, Promise<ArrayBuffer | null>>();
  private inflightDecodes = new Map<string, Promise<AudioBuffer | null>>();
  private lastSfxAt = new Map<string, number>();

  private currentBgmSource: AudioBufferSourceNode | null = null;
  private currentBgmGain: GainNode | null = null;
  private activeBgmTrack: 'bgm' | 'bgmMiniboss' = 'bgm';
  private bgmStarting = false;
  private bgmGeneration = 0;

  private fallbackBgmEl: HTMLAudioElement | null = null;
  private fallbackBgmSrcSet = false;
  private fallbackBgmSrcKey: string | null = null;
  private fallbackBgmDirectUrl = false;
  private htmlBgmUnlocked = false;
  private htmlBgmUnlockInFlight = false;
  private htmlBgmUnlockGen = 0;
  private htmlBgmPlayGen = 0;
  private htmlBgmPlayInFlight = false;

  private htmlSfxPool: HTMLAudioElement[] = [];
  private htmlSfxCursor = 0;
  private sfxSpriteBlobUrl: string | null = null;
  private sfxSpriteFetchInFlight: Promise<string | null> | null = null;
  private sfxSpriteBound = new WeakSet<HTMLAudioElement>();
  private sfxSpriteIsBlob = new WeakSet<HTMLAudioElement>();
  private sfxSpriteBroken = false;
  private unlockedHtmlSfx = new WeakSet<HTMLAudioElement>();
  private unlockingHtmlSfx = new WeakSet<HTMLAudioElement>();
  private htmlSfxUnlockGen = new WeakMap<HTMLAudioElement, number>();
  private htmlSfxStopTimers = new WeakMap<HTMLAudioElement, number>();
  private htmlSfxAutoResumeTimers = new WeakMap<HTMLAudioElement, number>();
  private htmlSfxWindow = new WeakMap<
    HTMLAudioElement,
    { startSec: number; stopAt: number; gen: number }
  >();
  private htmlSfxGen = 0;
  private bgmAutoResumeTimer: number | null = null;
  private intentionalHtmlBgmPause = false;
  private intentionalHtmlSfxPause = false;

  private muted = false;
  private muteExplicitlySet = false;
  private bgmWanted = false;
  private gestureListenersAttached = false;
  private isInUserGesture = false;
  private inRealDomGesture = false;
  private gestureToken = 0;
  private failedResumeGestures = 0;
  private primedHardware = false;
  private contextVerifiedRunning = false;
  private useHtmlFallback = false;
  private watchdogTimer: number | null = null;
  private suspendFallbackTimer: number | null = null;
  private verifyRunningTimer: number | null = null;
  private staggerDecodeTimer: number | null = null;
  private pendingSfxQueue: PendingSfx[] = [];
  private preloadStarted = false;
  private autoStartAttempted = false;
  private ctxCreatedPreGesture = false;
  private lastTrustedResumeAt = 0;
  private recreatedCount = 0;
  private unlockCount = 0;
  private lastUnlockEvent = 'none';
  private lastUnlockResult = 'pending';
  private lastPlayAttempt = 'none';
  private lastError: string | null = null;
  private debugOverlayEnabled = false;
  private debugKeyListenerAttached = false;

  private muteListeners = new Set<(muted: boolean) => void>();

  private enqueuePendingSfx(key: string, opts: SfxPlayOptions): void {
    const nowMs = performance.now();
    // Prune stale entries and dedupe same key so simultaneous taps don't clobber each other.
    this.pendingSfxQueue = this.pendingSfxQueue.filter(
      (item) => item.key !== key && nowMs - item.queuedAt <= PENDING_SFX_MAX_AGE_MS,
    );
    this.pendingSfxQueue.push({ key, opts, queuedAt: nowMs });
    if (this.pendingSfxQueue.length > 3) {
      this.pendingSfxQueue.shift();
    }
  }

  private formatErr(err: unknown): string {
    const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    return raw.length > 64 ? `${raw.slice(0, 61)}...` : raw;
  }

  private getUserActivationTag(): 'T' | 'H' | 'F' | '-' {
    const ua = (
      navigator as Navigator & {
        userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
      }
    ).userActivation;
    if (!ua || typeof ua.isActive !== 'boolean') return '-';
    if (ua.isActive) return 'T';
    if (ua.hasBeenActive) return 'H';
    return 'F';
  }

  /**
   * Returns true only when the current event carries transient user activation.
   * On Android Chrome & Brave, `touchstart` and touch `pointerdown` do NOT grant
   * user activation (`navigator.userActivation.isActive === false`), whereas
   * `click`, `keydown`, active `touchend`/`pointerup`, and mouse `pointerdown` do.
   */
  private hasTransientUserActivation(e?: Event): boolean {
    const ua = (
      navigator as Navigator & {
        userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
      }
    ).userActivation;

    if (ua && typeof ua.isActive === 'boolean') {
      return ua.isActive;
    }

    // Fallback for browsers without navigator.userActivation (e.g. older iOS Safari):
    if (!e) return true;
    if ((e.type === 'pointerdown' || e.type === 'pointerup') && 'pointerType' in e) {
      return (e as PointerEvent).pointerType !== 'touch';
    }
    return true;
  }

  private isIosDevice(): boolean {
    try {
      const ua = navigator.userAgent || '';
      if (/iPad|iPhone|iPod/.test(ua)) return true;
      return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
    } catch {
      return false;
    }
  }

  public initDebugToggle(): void {
    if (this.debugKeyListenerAttached) return;
    this.debugKeyListenerAttached = true;

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'd' || e.key === 'D' || e.code === 'KeyD') {
        this.toggleDebugOverlay();
      }
    });
  }

  public toggleDebugOverlay(force?: boolean): boolean {
    this.debugOverlayEnabled =
      typeof force === 'boolean' ? force : !this.debugOverlayEnabled;
    return this.debugOverlayEnabled;
  }

  public initGestureUnlock(): void {
    if (this.gestureListenersAttached) return;
    this.gestureListenersAttached = true;

    const gestureEvents: (keyof WindowEventMap)[] = [
      'touchstart',
      'pointerdown',
      'touchend',
      'pointerup',
      'click',
      'keydown',
    ];
    let lastHandledEvent: Event | null = null;
    const onGesture = (e: Event) => {
      // Avoid running twice when both window and document capture listeners see the same event.
      if (e === lastHandledEvent) return;
      lastHandledEvent = e;

      const isEarlyTouch =
        e.type === 'touchstart' ||
        (e.type === 'pointerdown' && 'pointerType' in e && (e as PointerEvent).pointerType === 'touch');

      // ALWAYS attempt synchronous WebAudio create + resume + silent buffer prime on EVERY
      // native touchstart, pointerdown, touchend, pointerup, click, and keydown event—never
      // gate on navigator.userActivation.isActive (which can report false inside mobile iframes).
      const tok = ++this.gestureToken;
      this.inRealDomGesture = true;
      const clearFlag = () => {
        if (this.gestureToken === tok) {
          this.inRealDomGesture = false;
        }
      };
      if (typeof queueMicrotask === 'function') {
        queueMicrotask(clearFlag);
      } else {
        void Promise.resolve().then(clearFlag);
      }

      if (isEarlyTouch) {
        // Wake WebAudio synchronously on touchstart/touch-pointerdown without prematurely
        // counting a failed resume gesture or racing HTML5 unlock before click/touchend.
        this.unlockWebAudioSync(e.type);
        void this.ensureLoaded();
        return;
      }

      this.unlock(e.type, true, this.hasTransientUserActivation(e));
    };
    for (const ev of gestureEvents) {
      window.addEventListener(ev, onGesture, { capture: true, passive: true });
      document.addEventListener(ev, onGesture, { capture: true, passive: true });
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        this.pauseHtmlSfxPool();
        return;
      }
      // Visible again: resume WebAudio if it was running before.
      if (
        this.ctx &&
        this.ctx.state !== 'running' &&
        this.ctx.state !== 'closed' &&
        (this.contextVerifiedRunning || !this.useHtmlFallback)
      ) {
        try {
          void this.ctx
            .resume()
            .then(() => {
              if (this.ctx?.state === 'running') {
                this.onContextRunning();
              }
            })
            .catch(() => {});
        } catch {
          // Will resume on next tap.
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onVisibilityChange);
    window.addEventListener('focus', onVisibilityChange);
  }

  private unlockWebAudioSync(eventType: string): void {
    this.configureAudioSession();
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state !== 'running') {
      try {
        const rp = ctx.resume();
        if (rp && typeof rp.then === 'function') {
          void rp
            .then(() => {
              if (this.ctx === ctx && ctx.state === 'running') {
                this.failedResumeGestures = 0;
                this.lastError = null;
                this.lastUnlockEvent = eventType;
                this.lastUnlockResult = 'running';
                this.onContextRunning();
              }
            })
            .catch(() => {});
        }
      } catch {
        // Will retry on touchend/click.
      }
    }
    this.primeAudioHardware(ctx);
    if (ctx.state === 'running') {
      this.failedResumeGestures = 0;
      this.lastError = null;
      this.lastUnlockEvent = eventType;
      this.lastUnlockResult = 'running';
      this.onContextRunning();
    }
  }

  public onMuteChange(cb: (muted: boolean) => void): () => void {
    this.muteListeners.add(cb);
    return () => {
      this.muteListeners.delete(cb);
    };
  }

  private notifyMuteListeners(): void {
    for (const cb of this.muteListeners) {
      try {
        cb(this.muted);
      } catch {
        // Ignore listener errors from torn-down scenes.
      }
    }
  }

  private predecodeFetchedWavsSync(ctx: AudioContext): void {
    for (const [key, bytes] of this.rawBytes.entries()) {
      if (this.decoded.has(key) || !TRACKS[key]?.endsWith('.wav')) continue;
      const pcmBuf = decodePcm16Wav(ctx, bytes);
      if (pcmBuf) {
        this.decoded.set(key, pcmBuf);
      }
    }
  }

  private ensureContext(latencyHint?: AudioContextLatencyCategory | 'default'): AudioContext | null {
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }
    const AudioCtx =
      globalThis.AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const effectiveHint: AudioContextLatencyCategory | undefined =
        latencyHint && latencyHint !== 'default' ? latencyHint : undefined;
      let ctx: AudioContext;
      if (effectiveHint) {
        try {
          ctx = new AudioCtx({ latencyHint: effectiveHint });
        } catch {
          ctx = new AudioCtx();
        }
      } else {
        ctx = new AudioCtx();
      }
      const masterGain = ctx.createGain();
      const bgmGain = ctx.createGain();
      const sfxGain = ctx.createGain();

      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.bgmGain = bgmGain;
      this.sfxGain = sfxGain;
      this.primedHardware = false;
      this.contextVerifiedRunning = false;
      this.syncGains();
      this.predecodeFetchedWavsSync(ctx);

      ctx.addEventListener('statechange', () => {
        if (this.ctx !== ctx) return;
        if (ctx.state === 'running') {
          this.onContextRunning();
        } else if (
          this.contextVerifiedRunning &&
          !this.muted &&
          !this.useHtmlFallback &&
          document.visibilityState === 'visible' &&
          ctx.state !== 'closed'
        ) {
          // If mobile briefly suspends/interrupts a running WebAudio context during a non-interactive
          // animation (e.g. castle stairs), gently auto-resume it without waiting for a tap.
          window.setTimeout(() => {
            if (
              this.ctx === ctx &&
              ctx.state !== 'running' &&
              ctx.state !== 'closed' &&
              !this.muted &&
              !this.useHtmlFallback &&
              document.visibilityState === 'visible'
            ) {
              try {
                void ctx.resume().catch(() => {});
              } catch {
                // Will resume on next tap.
              }
            }
          }, 90);
        }
      });

      return ctx;
    } catch (err) {
      this.lastError = this.formatErr(err);
      return null;
    }
  }

  private syncGains(): void {
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 1;
    }
    if (this.bgmGain) {
      this.bgmGain.gain.value = BGM_VOLUME;
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = SFX_VOLUME;
    }
    if (this.fallbackBgmEl) {
      this.fallbackBgmEl.muted = this.muted;
      this.fallbackBgmEl.volume = this.muted || !this.useHtmlFallback ? 0 : BGM_VOLUME;
    }
  }

  private configureAudioSession(): void {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Not supported on this browser.
    }
  }

  private ensureFallbackBgmElement(): HTMLAudioElement | null {
    if (this.fallbackBgmEl) return this.fallbackBgmEl;
    try {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      el.addEventListener('error', () => {
        // If blob: URL fails (e.g. CSP media-src restriction), switch to the direct relative URL
        // so the next synchronous user gesture retries without calling play() outside a gesture.
        if (!this.fallbackBgmDirectUrl) {
          this.fallbackBgmDirectUrl = true;
          this.fallbackBgmSrcSet = false;
          this.fallbackBgmSrcKey = null;
        }
      });
      el.addEventListener('pause', () => {
        // On Android Chrome/Brave, playing a timer-driven SFX element (such as stair-climb chimes)
        // can occasionally pause the BGM <audio> element via transient audio focus. Auto-resume
        // without changing el.src so music & audio never stay dead until the next tap!
        if (
          this.intentionalHtmlBgmPause ||
          !this.useHtmlFallback ||
          !this.bgmWanted ||
          this.muted ||
          !this.htmlBgmUnlocked ||
          !this.fallbackBgmSrcSet ||
          this.htmlBgmPlayInFlight ||
          document.visibilityState !== 'visible'
        ) {
          return;
        }
        if (this.bgmAutoResumeTimer !== null) {
          window.clearTimeout(this.bgmAutoResumeTimer);
        }
        this.bgmAutoResumeTimer = window.setTimeout(() => {
          this.bgmAutoResumeTimer = null;
          if (
            this.fallbackBgmEl === el &&
            !this.intentionalHtmlBgmPause &&
            this.useHtmlFallback &&
            this.bgmWanted &&
            !this.muted &&
            this.htmlBgmUnlocked &&
            this.fallbackBgmSrcSet &&
            el.paused &&
            document.visibilityState === 'visible'
          ) {
            try {
              const p = el.play();
              if (p && typeof p.catch === 'function') {
                void p.catch(() => {});
              }
            } catch {
              // Will resume on next tap.
            }
          }
        }, 120);
      });
      this.fallbackBgmEl = el;
      this.fallbackBgmSrcSet = false;
      this.fallbackBgmSrcKey = null;
      return el;
    } catch {
      return null;
    }
  }

  private clearHtmlSfxStopTimer(el: HTMLAudioElement): void {
    const t = this.htmlSfxStopTimers.get(el);
    if (t !== undefined) {
      window.clearTimeout(t);
      this.htmlSfxStopTimers.delete(el);
    }
  }

  private bindSfxSpriteSourceToPool(url: string): void {
    const isBlob = url.startsWith('blob:');
    for (const el of this.htmlSfxPool) {
      if (isBlob && this.sfxSpriteIsBlob.has(el) && !el.error) continue;
      if (!isBlob && this.sfxSpriteBound.has(el) && !el.error) continue;
      // Never swap el.src outside a user gesture while an element is actively playing or unlocking;
      // unlockHtmlAudioElementsSync() will upgrade it cleanly on the next user gesture.
      if (!el.paused || this.unlockingHtmlSfx.has(el) || this.htmlSfxWindow.has(el)) continue;
      try {
        el.src = url;
        el.load();
        this.sfxSpriteBound.add(el);
        if (isBlob) {
          this.sfxSpriteIsBlob.add(el);
        } else {
          this.sfxSpriteIsBlob.delete(el);
        }
      } catch {
        // Ignore if element cannot bind right now.
      }
    }
  }

  private fetchSfxSpriteBlobUrl(): Promise<string | null> {
    if (this.sfxSpriteBlobUrl) return Promise.resolve(this.sfxSpriteBlobUrl);
    if (this.sfxSpriteFetchInFlight) return this.sfxSpriteFetchInFlight;

    const task = (async () => {
      try {
        let buf: ArrayBuffer | null = null;
        try {
          const res = await fetch(SFX_SPRITE_URL);
          if (res.ok) {
            const arr = await res.arrayBuffer();
            if (arr && arr.byteLength > 0) buf = arr;
          }
        } catch {
          // Fallback to XHR below.
        }
        if (!buf) {
          buf = await this.fetchViaXhr(SFX_SPRITE_URL);
        }
        if (buf && buf.byteLength > 0) {
          const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' }));
          this.sfxSpriteBlobUrl = blobUrl;
          this.sfxSpriteBroken = false;
          this.bindSfxSpriteSourceToPool(blobUrl);
          return blobUrl;
        }
      } catch {
        // Fallback below.
      } finally {
        this.sfxSpriteFetchInFlight = null;
      }
      return null;
    })();

    this.sfxSpriteFetchInFlight = task;
    return task;
  }

  private parkHtmlSfxElement(el: HTMLAudioElement): void {
    this.clearHtmlSfxStopTimer(el);
    this.htmlSfxWindow.delete(el);
    try {
      el.volume = 0;
      if (this.isIosDevice()) {
        el.muted = true;
      }
      if (el.readyState >= 1) {
        el.currentTime = 0.01;
      }
    } catch {
      // Ignore seek errors before metadata is ready.
    }
  }

  private pauseHtmlSfxPool(): void {
    this.intentionalHtmlSfxPause = true;
    try {
      for (const el of this.htmlSfxPool) {
        this.clearHtmlSfxStopTimer(el);
        const rt = this.htmlSfxAutoResumeTimers.get(el);
        if (rt !== undefined) {
          window.clearTimeout(rt);
          this.htmlSfxAutoResumeTimers.delete(el);
        }
        this.htmlSfxWindow.delete(el);
        try {
          el.volume = 0;
          el.pause();
        } catch {
          // Ignore.
        }
      }
    } finally {
      this.intentionalHtmlSfxPause = false;
    }
  }

  private ensureHtmlSfxPool(): HTMLAudioElement[] {
    try {
      const srcUrl = this.sfxSpriteBlobUrl ?? SFX_SPRITE_URL;
      const isBlob = Boolean(this.sfxSpriteBlobUrl);
      while (this.htmlSfxPool.length < HTML_SFX_POOL_SIZE) {
        const el = new Audio();
        // Keep looping silently over the leading silence when idle so async SFX
        // only need to seek currentTime + raise volume, NEVER calling el.play() outside a gesture.
        el.loop = true;
        el.preload = 'auto';
        el.setAttribute('playsinline', '');
        (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
        try {
          el.src = srcUrl;
          this.sfxSpriteBound.add(el);
          if (isBlob) {
            this.sfxSpriteIsBlob.add(el);
          }
        } catch {
          // Ignore.
        }
        el.addEventListener('error', () => {
          this.sfxSpriteBound.delete(el);
          this.sfxSpriteIsBlob.delete(el);
          this.unlockedHtmlSfx.delete(el);
        });
        el.addEventListener('pause', () => {
          // If Android transient AudioFocus pauses an unlocked keep-alive SFX element while
          // HTML5 fallback is active and the page is visible, gently auto-resume it silently.
          if (
            this.intentionalHtmlSfxPause ||
            !this.useHtmlFallback ||
            this.muted ||
            !this.unlockedHtmlSfx.has(el) ||
            this.unlockingHtmlSfx.has(el) ||
            document.visibilityState !== 'visible'
          ) {
            return;
          }
          const prevTimer = this.htmlSfxAutoResumeTimers.get(el);
          if (prevTimer !== undefined) {
            window.clearTimeout(prevTimer);
          }
          const timer = window.setTimeout(() => {
            this.htmlSfxAutoResumeTimers.delete(el);
            if (
              this.intentionalHtmlSfxPause ||
              !this.useHtmlFallback ||
              this.muted ||
              !this.unlockedHtmlSfx.has(el) ||
              !el.paused ||
              document.visibilityState !== 'visible'
            ) {
              return;
            }
            try {
              if (!this.htmlSfxWindow.has(el)) {
                el.volume = 0;
                if (el.readyState >= 1) el.currentTime = 0.01;
              }
              const p = el.play();
              if (p && typeof p.catch === 'function') {
                void p.catch(() => {});
              }
            } catch {
              // Will resume on next tap.
            }
          }, 160);
          this.htmlSfxAutoResumeTimers.set(el, timer);
        });
        el.addEventListener('timeupdate', () => {
          if (el.paused || el.seeking) return;
          const win = this.htmlSfxWindow.get(el);
          const t = el.currentTime;
          if (!win) {
            // Silent keep-alive loop: keep parked inside the silent [0.00..0.20] lead-in.
            if (el.volume !== 0) el.volume = 0;
            if (t >= 0.17) {
              try {
                el.currentTime = 0.01;
              } catch {
                // Ignore.
              }
            }
            return;
          }
          // Ignore stale pre-seek timestamps from an earlier clip in the sprite sheet!
          if (t < win.startSec - 0.08 || t > win.stopAt + 0.65) return;
          if (t >= win.stopAt) {
            this.parkHtmlSfxElement(el);
          }
        });
        this.htmlSfxPool.push(el);
      }
      if (!this.sfxSpriteBlobUrl) {
        void this.fetchSfxSpriteBlobUrl();
      }
    } catch {
      // Ignore if HTMLAudioElement is unavailable.
    }
    return this.htmlSfxPool;
  }

  private getUnlockedHtmlSfxCount(): number {
    let count = 0;
    for (const el of this.htmlSfxPool) {
      if (this.unlockedHtmlSfx.has(el) && !el.paused) count++;
    }
    return count;
  }

  /**
   * Synchronously unlock the fallback BGM element and MP3 SFX sprite pool inside a user gesture.
   * Unlocked SFX pool elements stay running silently over the leading silence (volume=0, loop=true)
   * so asynchronous timer-driven SFX never need to call el.play() outside a user gesture.
   */
  private unlockHtmlAudioElementsSync(
    skipBgm = false,
    forceFromClick = false,
    maxSfxOverride?: number,
  ): void {
    // 1. Unlock fallback BGM element synchronously if not yet unlocked.
    if (!skipBgm && !this.htmlBgmUnlocked && (!this.htmlBgmUnlockInFlight || forceFromClick)) {
      const el = this.ensureFallbackBgmElement();
      if (el) {
        const gen = ++this.htmlBgmUnlockGen;
        this.htmlBgmUnlockInFlight = true;
        try {
          el.loop = false;
          if (!this.fallbackBgmSrcSet) {
            el.src = SILENT_PRIME_URL;
          }
          el.muted = false;
          el.volume = 1;
          const p = el.play();
          const finish = (ok: boolean) => {
            if (gen === this.htmlBgmUnlockGen) {
              this.htmlBgmUnlockInFlight = false;
            }
            if (ok) {
              this.htmlBgmUnlocked = true;
            }
            // Only pause/reset if this was a silent unlock and real BGM hasn't taken over.
            if (gen === this.htmlBgmUnlockGen && !this.fallbackBgmSrcSet) {
              el.loop = true;
              el.muted = this.muted;
              el.volume = this.muted ? 0 : BGM_VOLUME;
              if (!this.useHtmlFallback) {
                try {
                  this.intentionalHtmlBgmPause = true;
                  el.pause();
                  this.intentionalHtmlBgmPause = false;
                  if (el.readyState >= 1) el.currentTime = 0;
                } catch {
                  this.intentionalHtmlBgmPause = false;
                }
              }
            }
          };
          if (p && typeof p.then === 'function') {
            void p.then(
              () => finish(true),
              () => finish(false),
            );
          } else {
            finish(true);
          }
        } catch {
          if (gen === this.htmlBgmUnlockGen) {
            this.htmlBgmUnlockInFlight = false;
          }
        }
      }
    }

    if (this.muted) return;

    // 2. Unlock MP3 SFX sprite pool elements synchronously inside a real user gesture, UNMUTED,
    //    and keep them running silently over the [0.00..0.18] lead-in so async SFX never pause/re-play!
    const pool = this.ensureHtmlSfxPool();
    const hasBlob = Boolean(this.sfxSpriteBlobUrl);
    const spriteUrl = this.sfxSpriteBlobUrl ?? SFX_SPRITE_URL;
    const maxUnlockThisTap = maxSfxOverride ?? (skipBgm ? 2 : 3);
    let unlockedThisTap = 0;
    for (const el of pool) {
      if (unlockedThisTap >= maxUnlockThisTap) break;
      // Don't interrupt an element that is already actively playing a real SFX clip!
      if (!el.paused && this.htmlSfxWindow.has(el)) continue;

      // Upgrade any element that was bound to the raw HTTP URL before sfxSpriteBlobUrl finished fetching!
      // In-memory blob: URLs guarantee instant, reliable seeking on mobile browsers without HTTP range requests.
      const needsBlobUpgrade = hasBlob && !this.sfxSpriteIsBlob.has(el);
      if (!this.sfxSpriteBound.has(el) || el.error || needsBlobUpgrade) {
        try {
          el.src = spriteUrl;
          this.sfxSpriteBound.add(el);
          if (hasBlob) {
            this.sfxSpriteIsBlob.add(el);
          } else {
            this.sfxSpriteIsBlob.delete(el);
          }
          this.unlockedHtmlSfx.delete(el);
        } catch {
          continue;
        }
      }

      if (this.unlockedHtmlSfx.has(el) && !el.paused && !needsBlobUpgrade) continue;
      // Never double-call el.play() on an element whose play() from touchend is already running!
      if (this.unlockingHtmlSfx.has(el) && (!forceFromClick || !el.paused) && !needsBlobUpgrade) {
        continue;
      }

      unlockedThisTap++;
      const unlockGen = (this.htmlSfxUnlockGen.get(el) ?? 0) + 1;
      this.htmlSfxUnlockGen.set(el, unlockGen);
      this.unlockingHtmlSfx.add(el);
      try {
        try {
          if (el.readyState >= 1) el.currentTime = 0.01;
        } catch {
          // Ignore before metadata ready.
        }
        el.loop = true;
        el.muted = this.isIosDevice();
        el.volume = 0;
        const p = el.play();
        const finishEl = (ok: boolean) => {
          if (this.htmlSfxUnlockGen.get(el) !== unlockGen) return;
          this.unlockingHtmlSfx.delete(el);
          if (ok) {
            this.unlockedHtmlSfx.add(el);
            if (this.contextVerifiedRunning && !this.useHtmlFallback) {
              this.intentionalHtmlSfxPause = true;
              try {
                el.volume = 0;
                el.pause();
              } catch {
                // Ignore.
              } finally {
                this.intentionalHtmlSfxPause = false;
              }
              return;
            }
            // If no real SFX claimed this element while play() resolved, keep it parked silently.
            if (!this.htmlSfxWindow.has(el)) {
              el.volume = 0;
              try {
                if (el.readyState >= 1 && el.currentTime >= 0.17) {
                  el.currentTime = 0.01;
                }
              } catch {
                // Ignore.
              }
            }
          }
        };
        if (p && typeof p.then === 'function') {
          void p.then(
            () => finishEl(true),
            () => finishEl(false),
          );
        } else {
          finishEl(true);
        }
      } catch {
        if (this.htmlSfxUnlockGen.get(el) === unlockGen) {
          this.unlockingHtmlSfx.delete(el);
        }
      }
    }
  }

  private primeAudioHardware(ctx: AudioContext): void {
    if (this.primedHardware) return;
    try {
      const rate = ctx.sampleRate && ctx.sampleRate >= 8000 ? ctx.sampleRate : 44100;
      // 128 samples = 1 full WebAudio render quantum, safer than a 1-sample buffer on Android.
      const buf = ctx.createBuffer(1, 128, rate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      if (ctx.state === 'running') {
        this.primedHardware = true;
      }
    } catch {
      // Ignore if context is not ready yet.
    }
  }

  /**
   * Synchronously pre-warms HTML5 BGM (bound to the real BGM track at volume=0) and
   * 1 MP3 SFX sprite pool element inside the very first user gesture while WebAudio is still
   * unverified. If WebAudio verifies running (~180ms), these silent elements are paused
   * immediately. If WebAudio stays suspended or frozen (~450ms), HTML5 fallback takes
   * over immediately by raising volume / seeking—no el.play() or second tap needed.
   */
  private prewarmHtmlAudioSilent(forceFromClick = false): void {
    if (this.muted || this.useHtmlFallback || this.contextVerifiedRunning || this.isIosDevice()) {
      return;
    }
    if (this.ctx && this.ctx.state === 'running' && this.ctx.currentTime > 0.01) {
      this.contextVerifiedRunning = true;
      return;
    }

    const el = this.ensureFallbackBgmElement();
    if (el) {
      const trackKey = this.activeBgmTrack;
      const srcUrl = this.fallbackBgmDirectUrl
        ? TRACKS[trackKey]
        : (this.getBlobUrl(trackKey) ?? TRACKS[trackKey]);
      const alreadyPlayingReal =
        this.fallbackBgmSrcSet && this.fallbackBgmSrcKey === srcUrl && !el.paused;

      if (!alreadyPlayingReal && (!this.htmlBgmUnlockInFlight || forceFromClick)) {
        const gen = ++this.htmlBgmUnlockGen;
        this.htmlBgmUnlockInFlight = true;
        try {
          if (!this.fallbackBgmSrcSet || this.fallbackBgmSrcKey !== srcUrl) {
            el.src = srcUrl;
            this.fallbackBgmSrcSet = true;
            this.fallbackBgmSrcKey = srcUrl;
          }
          el.loop = true;
          el.muted = false;
          el.volume = 0;
          const p = el.play();
          const finish = (ok: boolean) => {
            if (gen === this.htmlBgmUnlockGen) {
              this.htmlBgmUnlockInFlight = false;
            }
            if (ok) {
              this.htmlBgmUnlocked = true;
              if (this.contextVerifiedRunning && !this.useHtmlFallback) {
                this.stopFallbackHtmlBgm();
              } else if (this.useHtmlFallback && this.bgmWanted && !this.muted) {
                el.muted = false;
                el.volume = BGM_VOLUME;
                this.lastError = null;
                this.lastPlayAttempt = `${this.activeBgmTrack}:html5(ok)`;
              }
            }
          };
          if (p && typeof p.then === 'function') {
            void p.then(
              () => finish(true),
              () => finish(false),
            );
          } else {
            finish(true);
          }
        } catch {
          if (gen === this.htmlBgmUnlockGen) {
            this.htmlBgmUnlockInFlight = false;
          }
        }
      }
    }

    // Pre-warm 1 silent MP3 SFX sprite voice on Tap 1 so pending SFX can flush asynchronously
    // without competing with BGM for Android AudioFocus; remaining pool voices stay ready for Blob upgrade.
    this.unlockHtmlAudioElementsSync(true, forceFromClick, 1);
  }

  private activateHtmlFallbackNow(reason: string): void {
    if (this.contextVerifiedRunning) return;
    this.useHtmlFallback = true;
    this.lastUnlockResult = reason;
    this.stopWebAudioBgmOnly();

    if (this.muted) return;

    if (this.bgmWanted) {
      this.startFallbackHtmlBgm();
    }

    if (this.pendingSfxQueue.length > 0) {
      const nowMs = performance.now();
      const batch = this.pendingSfxQueue.splice(0, this.pendingSfxQueue.length);
      for (const queued of batch) {
        if (nowMs - queued.queuedAt <= PENDING_SFX_MAX_AGE_MS) {
          this.playHtmlSfx(queued.key, queued.opts, true);
        }
      }
    }
  }

  private scheduleRunningVerification(ctx: AudioContext): void {
    if (this.contextVerifiedRunning || this.verifyRunningTimer !== null) return;
    const startTime = ctx.currentTime;
    this.verifyRunningTimer = window.setTimeout(() => {
      this.verifyRunningTimer = null;
      if (this.ctx !== ctx || ctx.state !== 'running') return;
      if (ctx.currentTime > startTime + 0.01 || ctx.currentTime > 0.02) {
        this.contextVerifiedRunning = true;
        if (this.watchdogTimer !== null) {
          window.clearTimeout(this.watchdogTimer);
          this.watchdogTimer = null;
        }
        if (this.suspendFallbackTimer !== null) {
          window.clearTimeout(this.suspendFallbackTimer);
          this.suspendFallbackTimer = null;
        }
        const wasFallback = this.useHtmlFallback;
        this.useHtmlFallback = false;
        this.stopFallbackHtmlBgm();
        this.pauseHtmlSfxPool();
        if (wasFallback && this.bgmWanted && !this.muted) {
          this.tryStartBgm();
        }
      }
    }, 180);
  }

  private armSuspendFallbackTimer(ctx: AudioContext): void {
    if (this.useHtmlFallback || this.contextVerifiedRunning) return;
    if (this.suspendFallbackTimer !== null) return;
    this.suspendFallbackTimer = window.setTimeout(() => {
      this.suspendFallbackTimer = null;
      if (this.ctx !== ctx || this.useHtmlFallback || this.contextVerifiedRunning) return;
      if (ctx.state !== 'running' && ctx.currentTime === 0) {
        // AudioContext refused to leave 'suspended' after an activation-capable tap;
        // immediately activate the pre-warmed HTML5 <audio> fallback without waiting for another tap.
        this.activateHtmlFallbackNow('stuck-susp->html5');
      }
    }, SUSPEND_FALLBACK_MS);
  }

  private recreateContext(latencyHint?: AudioContextLatencyCategory | 'default'): AudioContext | null {
    const oldCtx = this.ctx;
    this.bgmGeneration++;
    this.bgmStarting = false;
    this.currentBgmSource = null;
    this.currentBgmGain = null;
    this.decoded.clear();
    this.inflightDecodes.clear();
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.suspendFallbackTimer !== null) {
      window.clearTimeout(this.suspendFallbackTimer);
      this.suspendFallbackTimer = null;
    }
    if (this.verifyRunningTimer !== null) {
      window.clearTimeout(this.verifyRunningTimer);
      this.verifyRunningTimer = null;
    }
    if (this.staggerDecodeTimer !== null) {
      window.clearTimeout(this.staggerDecodeTimer);
      this.staggerDecodeTimer = null;
    }
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.primedHardware = false;
    this.contextVerifiedRunning = false;
    this.ctxCreatedPreGesture = false;
    if (oldCtx && oldCtx.state !== 'closed') {
      try {
        void oldCtx.close().catch(() => {});
      } catch {
        // Ignore close errors.
      }
    }
    this.recreatedCount++;
    return this.ensureContext(latencyHint);
  }

  private armContextWatchdog(ctx: AudioContext): void {
    if (this.contextVerifiedRunning) return;
    if (ctx.state !== 'running') return;
    if (this.watchdogTimer !== null) return;
    const startTime = ctx.currentTime;
    this.watchdogTimer = window.setTimeout(() => {
      this.watchdogTimer = null;
      if (this.ctx !== ctx) return;
      if (ctx.state !== 'running') {
        // Context dropped back to suspended/interrupted; switch to pre-warmed HTML5 fallback immediately.
        if (ctx.currentTime === 0) {
          this.activateHtmlFallbackNow(`${ctx.state}->html5`);
        } else {
          this.lastUnlockResult = `${ctx.state}(await-tap)`;
        }
        return;
      }
      const advancing = ctx.currentTime > startTime + 0.01;
      if (advancing) {
        this.contextVerifiedRunning = true;
        if (this.suspendFallbackTimer !== null) {
          window.clearTimeout(this.suspendFallbackTimer);
          this.suspendFallbackTimer = null;
        }
        const wasFallback = this.useHtmlFallback;
        this.useHtmlFallback = false;
        this.stopFallbackHtmlBgm();
        this.pauseHtmlSfxPool();
        if (wasFallback && this.bgmWanted && !this.muted) {
          this.tryStartBgm();
        }
      } else {
        // WebAudio reported 'running' yet its hardware clock stayed frozen;
        // switch immediately to the pre-warmed HTML5 Audio fallback (no second tap needed).
        this.activateHtmlFallbackNow('watchdog->html5(frozen)');
      }
    }, CONTEXT_WATCHDOG_MS);
  }

  public unlock(
    eventType = 'manual',
    trustedActivation?: boolean,
    hasTransientActivation?: boolean,
  ): void {
    const isClickOrKey = eventType === 'click' || eventType === 'keydown' || eventType === 'muteBtn';
    const isGestureReleaseOrKey =
      isClickOrKey ||
      eventType === 'touchend' ||
      eventType === 'pointerup';
    const hasActivation =
      trustedActivation ?? (this.hasTransientUserActivation() || isGestureReleaseOrKey);
    const canUseActivationNow =
      isClickOrKey || (hasTransientActivation ?? this.hasTransientUserActivation());
    const prevInGesture = this.isInUserGesture;
    this.isInUserGesture = hasActivation;
    try {
      const nowMs = performance.now();
      this.unlockCount++;
      this.lastUnlockEvent = eventType;

      this.configureAudioSession();

      // 1. Synchronously create/resume WebAudio AudioContext inside EVERY user gesture.
      let ctx = this.ctx && this.ctx.state !== 'closed' ? this.ctx : null;
      let recreated = false;
      if (!this.useHtmlFallback) {
        if (
          hasActivation &&
          canUseActivationNow &&
          ctx &&
          ctx.state !== 'running' &&
          ctx.currentTime === 0 &&
          this.ctxCreatedPreGesture
        ) {
          // A pre-gesture AudioContext created by desktop autostart can remain stuck suspended
          // on Android Chrome/Brave; recreate it synchronously on the very first activation tap.
          ctx = this.recreateContext();
          this.failedResumeGestures = 0;
          this.lastTrustedResumeAt = nowMs;
          recreated = true;
        } else if (
          hasActivation &&
          isClickOrKey &&
          ctx &&
          ctx.state !== 'running' &&
          ctx.currentTime === 0 &&
          this.lastTrustedResumeAt > 0 &&
          nowMs - this.lastTrustedResumeAt > 350
        ) {
          this.failedResumeGestures++;
          if (this.recreatedCount === 0 && this.failedResumeGestures >= 1) {
            ctx = this.recreateContext('playback');
            this.failedResumeGestures = 0;
            recreated = true;
          } else if (this.recreatedCount >= 1 && this.failedResumeGestures >= 1) {
            this.activateHtmlFallbackNow('susp->html5');
          }
        } else if (!ctx && hasActivation) {
          ctx = this.ensureContext();
        }
      } else if (
        ctx &&
        ctx.state !== 'running' &&
        ctx.state !== 'closed' &&
        nowMs - this.lastTrustedResumeAt > 1000
      ) {
        // Keep attempting synchronous WebAudio resume + silent prime on user gestures so
        // if WebAudio wakes up, onContextRunning() seamlessly takes over for all SFX & BGM.
        this.lastTrustedResumeAt = nowMs;
        const resumeCtx = ctx;
        try {
          const rp = resumeCtx.resume();
          this.primeAudioHardware(resumeCtx);
          if (rp && typeof rp.then === 'function') {
            void rp
              .then(() => {
                if (this.ctx === resumeCtx && resumeCtx.state === 'running') {
                  this.onContextRunning();
                }
              })
              .catch(() => {});
          }
        } catch {
          // Stay on HTML5 fallback.
        }
      }

      if (ctx && !this.useHtmlFallback) {
        this.lastUnlockResult = recreated ? `recreated:${ctx.state}` : ctx.state;
        if (ctx.state !== 'running' && ctx.state !== 'closed') {
          if (hasActivation && canUseActivationNow) {
            this.lastTrustedResumeAt = nowMs;
          }
          try {
            const resumePromise = ctx.resume();
            if (resumePromise && typeof resumePromise.then === 'function') {
              void resumePromise
                .then(() => {
                  if (this.ctx === ctx) {
                    this.lastUnlockResult = ctx.state;
                    if (ctx.state === 'running') {
                      this.failedResumeGestures = 0;
                      this.lastError = null;
                      this.onContextRunning();
                    } else if (ctx.currentTime === 0) {
                      this.activateHtmlFallbackNow(`${ctx.state}->html5`);
                    }
                  }
                })
                .catch((err) => {
                  const msg = this.formatErr(err);
                  this.lastError = msg;
                  this.lastUnlockResult = `err:${msg}`;
                  if (this.ctx === ctx && !this.contextVerifiedRunning) {
                    this.activateHtmlFallbackNow(`err->html5`);
                  }
                });
            }
          } catch (err) {
            const msg = this.formatErr(err);
            this.lastError = msg;
            this.lastUnlockResult = `err:${msg}`;
            if (!this.contextVerifiedRunning) {
              this.activateHtmlFallbackNow(`err->html5`);
            }
          }

          if (hasActivation && canUseActivationNow && !this.useHtmlFallback) {
            this.armSuspendFallbackTimer(ctx);
          }
        }

        if (!this.primedHardware) {
          this.primeAudioHardware(ctx);
        }

        if (ctx.state === 'running') {
          this.failedResumeGestures = 0;
          this.lastError = null;
          this.lastUnlockResult = 'running';
          this.onContextRunning();
        }
      } else if (!ctx && hasActivation && !this.useHtmlFallback) {
        this.activateHtmlFallbackNow('no-ctx->html5');
      }

      // 2. If WebAudio is not yet verified running, silently pre-warm HTML5 audio inside Tap 1
      //    so if WebAudio stays suspended or frozen, HTML5 kicks in immediately with zero extra taps.
      if (!this.useHtmlFallback && !this.contextVerifiedRunning && hasActivation && canUseActivationNow) {
        this.prewarmHtmlAudioSilent(isClickOrKey);
      }

      // 3. If HTML5 fallback is active, unlock/play synchronously inside activation-capable gestures
      //    and keep SFX pool elements running silently so async SFX never trigger NotAllowedError.
      if (this.useHtmlFallback && hasActivation) {
        if (!this.muted) {
          if (this.bgmWanted) {
            this.startFallbackHtmlBgm(isClickOrKey);
          }
          if (this.pendingSfxQueue.length > 0) {
            const batch = this.pendingSfxQueue.splice(0, this.pendingSfxQueue.length);
            for (const queued of batch) {
              if (nowMs - queued.queuedAt <= PENDING_SFX_MAX_AGE_MS) {
                this.playHtmlSfx(queued.key, queued.opts, true);
              }
            }
          }
        }
        const startingBgmNow = !this.muted && this.bgmWanted;
        this.unlockHtmlAudioElementsSync(startingBgmNow, isClickOrKey);
        this.lastUnlockResult = `html5(u:${this.getUnlockedHtmlSfxCount()})`;
      }

      void this.ensureLoaded();
    } finally {
      this.isInUserGesture = prevInGesture;
    }
  }

  private onContextRunning(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    this.ctxCreatedPreGesture = false;

    if (this.suspendFallbackTimer !== null) {
      window.clearTimeout(this.suspendFallbackTimer);
      this.suspendFallbackTimer = null;
    }

    if (ctx.currentTime > 0.02) {
      this.contextVerifiedRunning = true;
      if (this.watchdogTimer !== null) {
        window.clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
      this.useHtmlFallback = false;
      this.stopFallbackHtmlBgm();
      this.pauseHtmlSfxPool();
    } else {
      this.scheduleRunningVerification(ctx);
      this.armContextWatchdog(ctx);
    }

    this.primeAudioHardware(ctx);
    this.syncGains();

    // Flush any queued SFX immediately before decoding other tracks so tap feedback has minimal latency.
    if (this.pendingSfxQueue.length > 0 && !this.muted && !this.useHtmlFallback) {
      const nowMs = performance.now();
      const batch = this.pendingSfxQueue.splice(0, this.pendingSfxQueue.length);
      for (const queued of batch) {
        if (nowMs - queued.queuedAt <= PENDING_SFX_MAX_AGE_MS) {
          this.playSfxImmediate(queued.key, queued.opts, true);
        }
      }
    } else if (!this.useHtmlFallback) {
      this.pendingSfxQueue.length = 0;
    }

    if (this.bgmWanted && !this.muted && !this.useHtmlFallback) {
      this.tryStartBgm();
    }

    // Stagger-decode remaining fetched tracks instead of saturating the mobile audio thread at once.
    this.scheduleStaggeredPredecode();
  }

  private scheduleStaggeredPredecode(): void {
    if (this.staggerDecodeTimer !== null) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const nextKey = Object.keys(TRACKS).find(
      (k) => k !== 'bgm' && !this.decoded.has(k) && !this.inflightDecodes.has(k) && this.rawBytes.has(k),
    );
    if (!nextKey) return;

    this.staggerDecodeTimer = window.setTimeout(() => {
      this.staggerDecodeTimer = null;
      if (!this.ctx || this.ctx.state !== 'running') return;
      void this.decodeTrack(nextKey).finally(() => {
        this.scheduleStaggeredPredecode();
      });
    }, 110);
  }

  private fetchViaXhr(url: string): Promise<ArrayBuffer | null> {
    return new Promise((resolve) => {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        xhr.onload = () => {
          if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.response)) {
            const buf = xhr.response as ArrayBuffer | null;
            resolve(buf && buf.byteLength > 0 ? buf : null);
          } else {
            resolve(null);
          }
        };
        xhr.onerror = () => resolve(null);
        xhr.ontimeout = () => resolve(null);
        xhr.send();
      } catch {
        resolve(null);
      }
    });
  }

  private fetchTrackBytes(key: string): Promise<ArrayBuffer | null> {
    const cached = this.rawBytes.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = this.inflightFetches.get(key);
    if (inflight) return inflight;

    const url = TRACKS[key];
    if (!url) return Promise.resolve(null);

    const task = (async () => {
      try {
        let buf: ArrayBuffer | null = null;
        let fetchErr: string | null = null;
        try {
          const res = await fetch(url);
          if (res.ok) {
            const arr = await res.arrayBuffer();
            if (arr && arr.byteLength > 0) {
              buf = arr;
            }
          } else {
            fetchErr = `fetch:${key}:${res.status}`;
          }
        } catch (err) {
          fetchErr = `fetch:${key}:${this.formatErr(err)}`;
        }
        if (!buf) {
          buf = await this.fetchViaXhr(url);
        }
        if (!buf || buf.byteLength === 0) {
          if (fetchErr) {
            this.lastError = fetchErr;
          }
          return null;
        }
        this.rawBytes.set(key, buf);
        if (this.ctx && this.ctx.state !== 'closed' && TRACKS[key]?.endsWith('.wav') && !this.decoded.has(key)) {
          const pcmBuf = decodePcm16Wav(this.ctx, buf);
          if (pcmBuf) {
            this.decoded.set(key, pcmBuf);
          }
        }
        return buf;
      } catch (err) {
        this.lastError = `fetch:${key}:${this.formatErr(err)}`;
        return null;
      } finally {
        this.inflightFetches.delete(key);
      }
    })();

    this.inflightFetches.set(key, task);
    return task;
  }

  private getBlobUrl(key: string): string | null {
    const existing = this.blobUrls.get(key);
    if (existing) return existing;
    const bytes = this.rawBytes.get(key);
    if (!bytes) return null;
    try {
      const mime = TRACKS[key]?.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      this.blobUrls.set(key, url);
      return url;
    } catch {
      return null;
    }
  }

  private decodeTrack(key: string): Promise<AudioBuffer | null> {
    const cached = this.decoded.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = this.inflightDecodes.get(key);
    if (inflight) return inflight;

    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return Promise.resolve(null);

    const task = (async () => {
      try {
        const bytes = await this.fetchTrackBytes(key);
        if (!bytes || !this.ctx || this.ctx.state === 'closed') return null;

        // Fast synchronous PCM 16-bit WAV decode avoids async decodeAudioData stalls on mobile.
        if (TRACKS[key]?.endsWith('.wav')) {
          const pcmBuf = decodePcm16Wav(this.ctx, bytes);
          if (pcmBuf) {
            this.decoded.set(key, pcmBuf);
            return pcmBuf;
          }
        }

        // Slice so decodeAudioData detaching the ArrayBuffer never corrupts rawBytes.
        try {
          const copy = bytes.slice(0);
          const audioBuf = await new Promise<AudioBuffer>((resolve, reject) => {
            const maybePromise = this.ctx!.decodeAudioData(
              copy,
              (buf) => resolve(buf),
              (err) => reject(err ?? new Error('decodeAudioData failed')),
            );
            if (maybePromise && typeof maybePromise.then === 'function') {
              maybePromise.then(resolve, reject);
            }
          });
          this.decoded.set(key, audioBuf);
          return audioBuf;
        } catch (err) {
          this.lastError = this.formatErr(err);
          return null;
        }
      } catch {
        return null;
      } finally {
        this.inflightDecodes.delete(key);
      }
    })();

    this.inflightDecodes.set(key, task);
    return task;
  }

  public ensureLoaded(): Promise<void> {
    if (!this.preloadStarted) {
      this.preloadStarted = true;
    }
    // Pre-fetch the MP3 SFX sprite into a Blob URL so mobile HTML5 SFX never hits NotSupportedError.
    void this.fetchSfxSpriteBlobUrl();
    // Fetch all missing track bytes without creating AudioContext prematurely.
    const tasks = Object.keys(TRACKS).map((key) => this.fetchTrackBytes(key).then(() => undefined));
    return Promise.all(tasks).then(() => {
      if (this.ctx && this.ctx.state === 'running') {
        this.scheduleStaggeredPredecode();
      }
      if (this.bgmWanted && !this.muted && !this.useHtmlFallback && this.ctx?.state === 'running') {
        this.tryStartBgm();
      }
    });
  }

  private isWithinUserGesture(): boolean {
    return this.inRealDomGesture || this.isInUserGesture || this.hasTransientUserActivation();
  }

  public tryAutoStart(): void {
    this.tryAutoStartWebAudio();
  }

  private tryAutoStartWebAudio(): void {
    if (this.muted || this.useHtmlFallback) return;
    if (this.ctx && this.ctx.state === 'running') {
      this.onContextRunning();
      return;
    }
    if (this.autoStartAttempted) return;
    this.autoStartAttempted = true;

    this.configureAudioSession();
    const hadCtx = Boolean(this.ctx && this.ctx.state !== 'closed');
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    if (!hadCtx && ctx.state !== 'running') {
      this.ctxCreatedPreGesture = true;
    }

    if (ctx.state === 'running') {
      this.failedResumeGestures = 0;
      this.lastError = null;
      this.lastUnlockEvent = 'autostart';
      this.lastUnlockResult = 'running';
      this.onContextRunning();
      return;
    }

    // Attempt a non-intrusive resume() in case the browser already permits autoplay
    // (e.g. desktop launched via the host Play button). If the browser keeps the context
    // suspended (mobile), do not record an error, count a failed gesture, or force HTML5 fallback—
    // the existing touch/pointer/key gesture listeners will unlock it on the first interaction.
    try {
      const rp = ctx.resume();
      if (rp && typeof rp.then === 'function') {
        void rp
          .then(() => {
            if (this.ctx === ctx && ctx.state === 'running') {
              this.failedResumeGestures = 0;
              this.lastError = null;
              this.lastUnlockEvent = 'autostart';
              this.lastUnlockResult = 'running';
              this.onContextRunning();
            }
          })
          .catch(() => {
            // Browser requires an in-frame user gesture; gesture unlock listeners will handle it.
          });
      }
    } catch {
      // Browser requires an in-frame user gesture; gesture unlock listeners will handle it.
    }
  }

  public startBgm(track?: 'bgm' | 'bgmMiniboss'): void {
    if (track) {
      this.activeBgmTrack = track;
    }
    this.bgmWanted = true;
    if (this.muted) return;
    if (this.useHtmlFallback) {
      if (this.htmlBgmUnlocked || this.isWithinUserGesture()) {
        this.startFallbackHtmlBgm();
      }
      return;
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.tryStartBgm();
    } else {
      this.tryAutoStartWebAudio();
    }
  }

  public setBgmTrack(track: 'bgm' | 'bgmMiniboss'): void {
    const changed = this.activeBgmTrack !== track;
    this.activeBgmTrack = track;
    this.bgmWanted = true;
    if (this.muted) return;

    if (this.useHtmlFallback) {
      // On mobile HTML5 <audio>, swapping el.src outside a user gesture rejects with NotAllowedError
      // and kills BGM completely until the next tap! Only swap immediately inside a user gesture;
      // outside a gesture, keep the current track playing (or gently resume it without swapping src)
      // and let unlock() swap cleanly on the very next tap.
      if (changed && !this.isWithinUserGesture()) {
        if (this.fallbackBgmEl && this.fallbackBgmSrcSet && this.fallbackBgmEl.paused && this.htmlBgmUnlocked) {
          try {
            const p = this.fallbackBgmEl.play();
            if (p && typeof p.catch === 'function') void p.catch(() => {});
          } catch {
            // Will swap on next tap.
          }
        }
        return;
      }
      if (this.htmlBgmUnlocked || this.isWithinUserGesture()) {
        this.startFallbackHtmlBgm();
      }
      return;
    }

    if (!changed) {
      if (this.ctx?.state === 'running' && !this.currentBgmSource && !this.bgmStarting) {
        this.tryStartBgm();
      } else if (!this.ctx || this.ctx.state !== 'running') {
        this.tryAutoStartWebAudio();
      }
      return;
    }

    // On WebAudio, decode the new track first and seamlessly swap out the old source once ready,
    // so entering or exiting a miniboss NEVER leaves the game silent.
    if (this.ctx?.state === 'running') {
      this.tryStartBgm(true);
    } else {
      this.tryAutoStartWebAudio();
    }
  }

  private tryStartBgm(forceSwap = false): void {
    if (!this.bgmWanted || this.muted) return;
    if (this.useHtmlFallback) {
      if (this.htmlBgmUnlocked || this.isWithinUserGesture()) {
        this.startFallbackHtmlBgm();
      }
      return;
    }
    if (!forceSwap && (this.currentBgmSource || this.bgmStarting)) return;
    if (this.useHtmlFallback && this.fallbackBgmEl && this.fallbackBgmSrcSet && !this.fallbackBgmEl.paused) return;

    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.bgmGain) return;

    const gen = ++this.bgmGeneration;
    const trackKey = this.activeBgmTrack;
    this.bgmStarting = true;

    void this.decodeTrack(trackKey).then(async (decodedBuf) => {
      let buffer = decodedBuf;
      if (!buffer && trackKey !== 'bgm') {
        // Never go silent if miniboss BGM fails to decode; fall back to main adventure BGM.
        buffer = await this.decodeTrack('bgm');
      }
      if (gen === this.bgmGeneration) {
        this.bgmStarting = false;
      }
      if (gen !== this.bgmGeneration || !this.bgmWanted || this.muted || this.useHtmlFallback) {
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running' || !this.bgmGain) return;

      if (!buffer) {
        this.lastPlayAttempt = `${trackKey}:decode-null`;
        return;
      }

      try {
        // Stop the previous BGM source right as the new one starts so there is zero silence gap.
        const oldSource = this.currentBgmSource;
        const oldGain = this.currentBgmGain;
        this.currentBgmSource = null;
        this.currentBgmGain = null;
        if (oldSource) {
          try {
            if (oldGain && typeof oldGain.gain.linearRampToValueAtTime === 'function') {
              const nowT = this.ctx.currentTime;
              oldGain.gain.cancelScheduledValues(nowT);
              oldGain.gain.setValueAtTime(oldGain.gain.value, nowT);
              oldGain.gain.linearRampToValueAtTime(0, nowT + 0.18);
              oldSource.stop(nowT + 0.2);
            } else {
              oldSource.stop();
            }
          } catch {
            // Already stopped.
          }
        }

        const source = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        source.buffer = buffer;
        source.loop = true;

        // Avoid gain automation ramps on freshly started mobile contexts.
        const t = this.ctx.currentTime;
        if (
          this.contextVerifiedRunning &&
          t > 0.1 &&
          typeof gain.gain.linearRampToValueAtTime === 'function'
        ) {
          gain.gain.setValueAtTime(0.05, t);
          gain.gain.linearRampToValueAtTime(1, t + 0.35);
        } else {
          gain.gain.value = 1;
        }

        source.connect(gain);
        gain.connect(this.bgmGain);
        source.onended = () => {
          if (this.currentBgmSource === source) {
            this.currentBgmSource = null;
            this.currentBgmGain = null;
          }
        };
        source.start(0);
        this.currentBgmSource = source;
        this.currentBgmGain = gain;
        this.lastError = null;
        this.lastPlayAttempt = `${trackKey}:webaudio`;
      } catch (err) {
        const msg = this.formatErr(err);
        this.lastError = msg;
        this.lastPlayAttempt = `${trackKey}:webaudio-err(${msg})`;
      }
    });
  }

  private startFallbackHtmlBgm(forceFromClick = false): void {
    if (!this.bgmWanted || this.muted) return;
    const alreadyPlayingSilent = Boolean(
      this.fallbackBgmEl && this.fallbackBgmSrcSet && !this.fallbackBgmEl.paused,
    );
    // Require either an already-unlocked/already-playing HTML BGM element or an active user gesture.
    if (!this.htmlBgmUnlocked && !alreadyPlayingSilent && !this.isWithinUserGesture() && !forceFromClick) {
      return;
    }

    const el = this.ensureFallbackBgmElement();
    if (!el) return;

    const trackKey = this.activeBgmTrack;
    const playWithUrl = (srcUrl: string) => {
      if (!this.bgmWanted || this.muted) return;
      const srcChanged = !this.fallbackBgmSrcSet || this.fallbackBgmSrcKey !== srcUrl;
      if (
        !this.htmlBgmUnlocked &&
        !(this.fallbackBgmSrcSet && !el.paused) &&
        !this.isWithinUserGesture() &&
        !forceFromClick
      ) {
        return;
      }
      try {
        // Supersede any in-flight silent unlock so it cannot pause real BGM.
        this.htmlBgmUnlockGen++;
        this.htmlBgmUnlockInFlight = false;

        if (srcChanged) {
          // Never swap el.src outside a user gesture if it is already playing another track.
          if (!el.paused && !this.isWithinUserGesture() && !forceFromClick) {
            el.loop = true;
            el.muted = this.muted;
            el.volume = this.muted ? 0 : BGM_VOLUME;
            this.lastPlayAttempt = `${trackKey}:html5(keep)`;
            return;
          }
          el.src = srcUrl;
          this.fallbackBgmSrcSet = true;
          this.fallbackBgmSrcKey = srcUrl;
        }
        el.loop = true;
        el.muted = this.muted;
        el.volume = this.muted ? 0 : BGM_VOLUME;
        if (!srcChanged && !el.paused) {
          this.htmlBgmUnlocked = true;
          this.lastError = null;
          this.lastPlayAttempt = `${trackKey}:html5(ok)`;
          return;
        }
        if (!srcChanged && this.htmlBgmPlayInFlight && !forceFromClick) {
          return;
        }
        const playGen = ++this.htmlBgmPlayGen;
        this.htmlBgmPlayInFlight = true;
        this.lastPlayAttempt = `${trackKey}:html5`;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          void p
            .then(() => {
              if (playGen !== this.htmlBgmPlayGen) return;
              this.htmlBgmPlayInFlight = false;
              this.htmlBgmUnlocked = true;
              this.lastError = null;
              this.lastPlayAttempt = `${trackKey}:html5(ok)`;
            })
            .catch((err) => {
              if (playGen !== this.htmlBgmPlayGen) return;
              this.htmlBgmPlayInFlight = false;
              const msg = this.formatErr(err);
              this.lastError = msg;
              this.lastPlayAttempt = `${trackKey}:html5-err(${msg})`;
              if (isNotAllowedError(err)) {
                // Reset unlocked state cleanly so the next user gesture retries synchronously.
                this.htmlBgmUnlocked = false;
              }
            });
        } else {
          this.htmlBgmPlayInFlight = false;
          this.htmlBgmUnlocked = true;
        }
      } catch (err) {
        this.htmlBgmPlayInFlight = false;
        const msg = this.formatErr(err);
        this.lastError = msg;
        this.lastPlayAttempt = `${trackKey}:html5-err(${msg})`;
        if (isNotAllowedError(err)) {
          this.htmlBgmUnlocked = false;
        }
      }
    };

    if (this.fallbackBgmDirectUrl) {
      playWithUrl(TRACKS[trackKey]);
      return;
    }

    // Prefer a Blob URL from already-fetched bytes; otherwise play the direct relative URL
    // synchronously inside this user gesture rather than deferring play() into a .then() callback.
    const blobUrl = this.getBlobUrl(trackKey);
    playWithUrl(blobUrl ?? TRACKS[trackKey]);
  }

  private stopWebAudioBgmOnly(): void {
    this.bgmGeneration++;
    this.bgmStarting = false;
    if (this.currentBgmSource) {
      const src = this.currentBgmSource;
      const gain = this.currentBgmGain;
      this.currentBgmSource = null;
      this.currentBgmGain = null;
      try {
        if (
          this.ctx &&
          gain &&
          this.ctx.state === 'running' &&
          typeof gain.gain.linearRampToValueAtTime === 'function'
        ) {
          const t = this.ctx.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value, t);
          gain.gain.linearRampToValueAtTime(0, t + 0.25);
          src.stop(t + 0.26);
        } else {
          src.stop();
        }
      } catch {
        // Already stopped.
      }
    }
  }

  private stopFallbackHtmlBgm(): void {
    this.htmlBgmPlayGen++;
    this.htmlBgmPlayInFlight = false;
    if (this.bgmAutoResumeTimer !== null) {
      window.clearTimeout(this.bgmAutoResumeTimer);
      this.bgmAutoResumeTimer = null;
    }
    if (this.fallbackBgmEl) {
      try {
        this.intentionalHtmlBgmPause = true;
        this.fallbackBgmEl.pause();
      } catch {
        // Ignore.
      } finally {
        this.intentionalHtmlBgmPause = false;
      }
    }
  }

  public toggleMute(): boolean {
    this.muteExplicitlySet = true;
    this.muted = !this.muted;
    this.syncGains();
    this.notifyMuteListeners();

    if (!this.muted) {
      // Tapping the mute/sound button IS a user gesture; never gate unlock on navigator.userActivation.
      this.lastPlayAttempt = 'mute:OFF';
      this.unlock('muteBtn', true);
      const prev = this.isInUserGesture;
      this.isInUserGesture = true;
      try {
        if (this.bgmWanted) {
          if (this.useHtmlFallback) {
            this.startFallbackHtmlBgm(true);
          } else if (this.ctx?.state === 'running') {
            this.tryStartBgm();
          }
        }
        // Give immediate audible confirmation when sound is turned on.
        this.playConfirm();
      } finally {
        this.isInUserGesture = prev;
      }
    } else {
      this.lastUnlockEvent = 'muteBtn';
      this.lastUnlockResult = 'muted';
      this.lastPlayAttempt = 'mute:ON';
      this.stopFallbackHtmlBgm();
      this.pauseHtmlSfxPool();
    }

    return this.muted;
  }

  public setMuted(muted: boolean, fromSavedState = false): void {
    if (fromSavedState && this.muteExplicitlySet) return;
    if (!fromSavedState) {
      this.muteExplicitlySet = true;
    }
    const next = Boolean(muted);
    if (this.muted === next) return;
    this.muted = next;
    this.syncGains();
    this.notifyMuteListeners();

    if (this.muted) {
      this.stopFallbackHtmlBgm();
      this.pauseHtmlSfxPool();
    } else if (this.bgmWanted) {
      if (this.useHtmlFallback) {
        if (this.htmlBgmUnlocked || this.isWithinUserGesture()) {
          this.startFallbackHtmlBgm();
        }
      } else if (this.ctx?.state === 'running') {
        this.tryStartBgm();
      } else {
        this.tryAutoStartWebAudio();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playBufferNode(key: string, buffer: AudioBuffer, opts: SfxPlayOptions): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    try {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;

      const baseRate = opts.rate ?? 1;
      const jitter = opts.jitter ?? 0;
      if (source.playbackRate) {
        source.playbackRate.value =
          jitter > 0
            ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter)
            : baseRate;
      }

      gain.gain.value = clamp01(opts.volume ?? 1);
      source.connect(gain);
      gain.connect(this.sfxGain);
      source.start(0);
      this.lastError = null;
      this.lastPlayAttempt = `${key}:webaudio`;
    } catch (err) {
      const msg = this.formatErr(err);
      this.lastError = msg;
      this.lastPlayAttempt = `${key}:webaudio-err(${msg})`;
    }
  }

  private pickHtmlSfxElement(): HTMLAudioElement | null {
    const pool = this.ensureHtmlSfxPool();
    if (pool.length === 0) return null;
    const canUseAny = this.isWithinUserGesture();

    // 1a. Best: an already-playing idle keep-alive element backed by the in-memory Blob URL
    //     with loaded metadata (guaranteed instant seeking, zero NotAllowedError).
    for (let i = 0; i < pool.length; i++) {
      const idx = (this.htmlSfxCursor + i) % pool.length;
      const candidate = pool[idx];
      if (
        !this.unlockingHtmlSfx.has(candidate) &&
        !candidate.paused &&
        !candidate.ended &&
        !this.htmlSfxWindow.has(candidate) &&
        this.sfxSpriteIsBlob.has(candidate) &&
        candidate.readyState >= 1
      ) {
        this.htmlSfxCursor = (idx + 1) % pool.length;
        return candidate;
      }
    }

    // 1b. Any already-playing idle keep-alive element.
    for (let i = 0; i < pool.length; i++) {
      const idx = (this.htmlSfxCursor + i) % pool.length;
      const candidate = pool[idx];
      if (
        !this.unlockingHtmlSfx.has(candidate) &&
        !candidate.paused &&
        !candidate.ended &&
        !this.htmlSfxWindow.has(candidate)
      ) {
        this.htmlSfxCursor = (idx + 1) % pool.length;
        return candidate;
      }
    }

    // 2. Second best: reuse an already-playing keep-alive element (steal oldest active SFX voice)
    //    so async SFX STILL never call el.play() outside a user gesture.
    for (let i = 0; i < pool.length; i++) {
      const idx = (this.htmlSfxCursor + i) % pool.length;
      const candidate = pool[idx];
      if (!this.unlockingHtmlSfx.has(candidate) && !candidate.paused && !candidate.ended) {
        this.htmlSfxCursor = (idx + 1) % pool.length;
        return candidate;
      }
    }

    // 3. Inside a user gesture, we can wake a paused element with el.play() (preferring Blob-backed).
    if (canUseAny) {
      for (let i = 0; i < pool.length; i++) {
        const idx = (this.htmlSfxCursor + i) % pool.length;
        const candidate = pool[idx];
        if (!this.unlockingHtmlSfx.has(candidate) && this.sfxSpriteIsBlob.has(candidate)) {
          this.htmlSfxCursor = (idx + 1) % pool.length;
          return candidate;
        }
      }
      for (let i = 0; i < pool.length; i++) {
        const idx = (this.htmlSfxCursor + i) % pool.length;
        const candidate = pool[idx];
        if (!this.unlockingHtmlSfx.has(candidate)) {
          this.htmlSfxCursor = (idx + 1) % pool.length;
          return candidate;
        }
      }
    }
    return null;
  }

  private playHtmlSfxViaTrackBlob(key: string, opts: SfxPlayOptions): void {
    if (this.muted) return;
    // Never create a brand-new un-unlocked Audio() and call play() outside a user gesture on mobile.
    if (!this.isWithinUserGesture()) {
      this.enqueuePendingSfx(key, opts);
      this.lastPlayAttempt = `${key}:queued(html5-wav)`;
      return;
    }
    const url = this.getBlobUrl(key) ?? TRACKS[key];
    if (!url) return;
    try {
      const el = new Audio();
      el.loop = false;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      el.src = url;
      el.muted = false;
      el.volume = clamp01((opts.volume ?? 1) * SFX_VOLUME);
      this.lastPlayAttempt = `${key}:html5-wav`;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        void p
          .then(() => {
            this.lastError = null;
            this.lastPlayAttempt = `${key}:html5-wav(ok)`;
          })
          .catch((err) => {
            const msg = this.formatErr(err);
            this.lastError = msg;
            this.lastPlayAttempt = `${key}:html5-wav-err(${msg})`;
            if (isNotAllowedError(err)) {
              this.lastSfxAt.delete(key);
              this.enqueuePendingSfx(key, opts);
            }
          });
      }
    } catch (err) {
      const msg = this.formatErr(err);
      this.lastError = msg;
      this.lastPlayAttempt = `${key}:html5-wav-err(${msg})`;
    }
  }

  private playHtmlSfx(key: string, opts: SfxPlayOptions, bypassMinGap = false): void {
    if (this.muted) return;

    const minGap = opts.minGapMs ?? DEFAULT_SFX_MIN_GAP_MS;
    const nowMs = performance.now();
    const prev = this.lastSfxAt.get(key);
    if (!bypassMinGap && minGap > 0 && prev !== undefined && nowMs - prev < minGap) return;
    this.lastSfxAt.set(key, nowMs);

    const slice = SFX_SPRITE_MAP[key];
    const hasBlob = Boolean(this.sfxSpriteBlobUrl);
    const spriteUrl = this.sfxSpriteBlobUrl ?? SFX_SPRITE_URL;
    if (!slice || this.sfxSpriteBroken) {
      this.playHtmlSfxViaTrackBlob(key, opts);
      return;
    }
    const [startSec, durSec] = slice;

    const el = this.pickHtmlSfxElement();
    if (!el) {
      this.enqueuePendingSfx(key, opts);
      this.lastPlayAttempt = `${key}:queued(html5)`;
      return;
    }

    const canUpgradeToBlobNow = hasBlob && !this.sfxSpriteIsBlob.has(el) && el.paused;
    if (!this.sfxSpriteBound.has(el) || el.error || canUpgradeToBlobNow) {
      try {
        el.src = spriteUrl;
        this.sfxSpriteBound.add(el);
        if (hasBlob) {
          this.sfxSpriteIsBlob.add(el);
        } else {
          this.sfxSpriteIsBlob.delete(el);
        }
      } catch {
        this.playHtmlSfxViaTrackBlob(key, opts);
        return;
      }
    }

    try {
      this.clearHtmlSfxStopTimer(el);

      const winGen = ++this.htmlSfxGen;
      const stopAt = startSec + durSec + 0.1;
      this.htmlSfxWindow.set(el, { startSec, stopAt, gen: winGen });

      const armStopTimer = (delayMs = Math.ceil((durSec + 0.14) * 1000)) => {
        this.clearHtmlSfxStopTimer(el);
        const timer = window.setTimeout(() => {
          if (this.htmlSfxWindow.get(el)?.gen === winGen) {
            // Park silently at 0.01s with volume=0 instead of calling el.pause()!
            this.parkHtmlSfxElement(el);
          }
        }, delayMs);
        this.htmlSfxStopTimers.set(el, timer);
      };

      let seekDeferred = false;
      try {
        if (el.readyState >= 1) {
          el.currentTime = startSec;
          // If seeking on a non-Blob HTTP URL was silently clamped back to 0 (no HTTP byte-range support),
          // immediately fall back to the individual WAV Blob URL so SFX is never silent!
          if (!el.seeking && Math.abs(el.currentTime - startSec) > 0.35) {
            this.parkHtmlSfxElement(el);
            this.playHtmlSfxViaTrackBlob(key, opts);
            return;
          }
        } else {
          seekDeferred = true;
          el.addEventListener(
            'loadedmetadata',
            () => {
              if (this.htmlSfxWindow.get(el)?.gen !== winGen) return;
              try {
                el.currentTime = startSec;
                armStopTimer();
              } catch {
                // Ignore.
              }
            },
            { once: true },
          );
        }
      } catch {
        // Ignore seek error before metadata ready.
      }

      el.loop = true;
      el.muted = false;
      el.volume = clamp01((opts.volume ?? 1) * SFX_VOLUME);

      // If this unlocked element is already playing, seeking currentTime plays immediately
      // without needing a fresh el.play() call (zero NotAllowedError on async mobile SFX!).
      if (!el.paused && !el.ended) {
        this.unlockedHtmlSfx.add(el);
        this.lastError = null;
        this.lastPlayAttempt = `${key}:html5-mp3(seek)`;
        armStopTimer(seekDeferred ? Math.max(2500, Math.ceil((durSec + 0.5) * 1000)) : undefined);
        return;
      }

      this.lastPlayAttempt = `${key}:html5-mp3`;
      const p = el.play();

      if (p && typeof p.then === 'function') {
        void p
          .then(() => {
            this.unlockedHtmlSfx.add(el);
            this.lastError = null;
            this.lastPlayAttempt = `${key}:html5-mp3(ok)`;
            armStopTimer(seekDeferred ? Math.max(2500, Math.ceil((durSec + 0.5) * 1000)) : undefined);
          })
          .catch((err) => {
            const msg = this.formatErr(err);
            this.lastError = msg;
            this.lastPlayAttempt = `${key}:html5-err(${msg})`;
            if (isNotAllowedError(err)) {
              this.unlockedHtmlSfx.delete(el);
              this.lastSfxAt.delete(key);
              this.enqueuePendingSfx(key, opts);
            } else {
              // NotSupportedError or decode failure on sprite -> immediately fall back to WAV Blob!
              this.sfxSpriteBroken = true;
              this.playHtmlSfxViaTrackBlob(key, opts);
            }
          });
      } else {
        this.unlockedHtmlSfx.add(el);
        armStopTimer(seekDeferred ? Math.max(2500, Math.ceil((durSec + 0.5) * 1000)) : undefined);
      }
    } catch (err) {
      const msg = this.formatErr(err);
      this.lastError = msg;
      this.lastPlayAttempt = `${key}:html5-err(${msg})`;
      if (isNotAllowedError(err)) {
        this.unlockedHtmlSfx.delete(el);
        this.lastSfxAt.delete(key);
        this.enqueuePendingSfx(key, opts);
      } else {
        this.sfxSpriteBroken = true;
        this.playHtmlSfxViaTrackBlob(key, opts);
      }
    }
  }

  private playFallbackTone(key: string): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    try {
      const now = ctx.currentTime;
      const notesByKey: Record<string, number[]> = {
        move: [523.25],
        confirm: [523.25, 659.25],
        correct: [523.25, 659.25, 783.99],
        wrong: [280, 220],
        door: [392, 523.25],
        gem: [880, 1174.66],
        gargoyle: [330, 392],
        victory: [523.25, 659.25, 783.99, 1046.5],
        towerFanfare: [523.25, 659.25, 783.99, 1046.5],
        collectibleUnlock: [659.25, 783.99, 1046.5],
        streakCheer: [587.33, 783.99, 987.77],
      };
      const notes = notesByKey[key] ?? [523.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = key === 'wrong' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.22, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.2);
      });
      this.lastPlayAttempt = `${key}:synth`;
    } catch (err) {
      const msg = this.formatErr(err);
      this.lastError = msg;
      this.lastPlayAttempt = `${key}:synth-err(${msg})`;
    }
  }

  private playSfxImmediate(key: string, opts: SfxPlayOptions, bypassMinGap = false): void {
    if (this.muted) return;
    if (this.useHtmlFallback) {
      this.playHtmlSfx(key, opts, bypassMinGap);
      return;
    }
    const minGap = opts.minGapMs ?? DEFAULT_SFX_MIN_GAP_MS;
    const nowMs = performance.now();
    const prev = this.lastSfxAt.get(key);
    if (!bypassMinGap && minGap > 0 && prev !== undefined && nowMs - prev < minGap) return;
    this.lastSfxAt.set(key, nowMs);

    const cached = this.decoded.get(key);
    if (cached) {
      this.playBufferNode(key, cached, opts);
      return;
    }

    this.lastPlayAttempt = `${key}:decoding`;
    void this.decodeTrack(key).then((buf) => {
      if (this.muted) return;
      if (this.useHtmlFallback) {
        this.playHtmlSfx(key, opts, true);
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') {
        this.enqueuePendingSfx(key, opts);
        this.lastPlayAttempt = `${key}:queued(${this.ctx?.state ?? 'none'})`;
        return;
      }
      if (buf) {
        this.playBufferNode(key, buf, opts);
      } else {
        this.playFallbackTone(key);
      }
    });
  }

  private playSfxSafe(key: string, opts: SfxPlayOptions): void {
    if (this.muted) return;
    if (this.useHtmlFallback) {
      this.playHtmlSfx(key, opts);
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') {
      // Queue this SFX so it plays immediately as soon as the user gesture unlocks audio.
      this.enqueuePendingSfx(key, opts);
      this.lastPlayAttempt = `${key}:queued(${ctx ? ctx.state : 'none'})`;
      // Only attempt resume() here if we are inside a user gesture, have transient activation,
      // or were already verified running.
      if (
        ctx &&
        ctx.state !== 'closed' &&
        (this.isInUserGesture || this.contextVerifiedRunning || this.hasTransientUserActivation())
      ) {
        try {
          void ctx
            .resume()
            .then(() => {
              if (this.ctx === ctx && ctx.state === 'running') {
                this.onContextRunning();
              }
            })
            .catch((err) => {
              if (!isNotAllowedError(err)) {
                this.lastError = this.formatErr(err);
              }
            });
        } catch {
          // Will unlock on next user gesture.
        }
      }
      return;
    }
    this.playSfxImmediate(key, opts);
  }

  public getDebugInfo(): AudioDebugInfo {
    const htmlSfxUnlockedCount = this.getUnlockedHtmlSfxCount();
    const unlocked = Boolean(
      this.contextVerifiedRunning ||
        (this.ctx && this.ctx.state === 'running' && this.primedHardware) ||
        (this.useHtmlFallback &&
          (this.htmlBgmUnlocked || (!this.bgmWanted && htmlSfxUnlockedCount > 0))),
    );
    const ctxAny = this.ctx as (AudioContext & { outputLatency?: number }) | null;
    const sampleRate =
      this.ctx && Number.isFinite(this.ctx.sampleRate) ? Math.round(this.ctx.sampleRate) : null;
    const baseLatencyMs =
      this.ctx && typeof this.ctx.baseLatency === 'number' && Number.isFinite(this.ctx.baseLatency)
        ? Number((this.ctx.baseLatency * 1000).toFixed(1))
        : null;
    const outputLatencyMs =
      ctxAny && typeof ctxAny.outputLatency === 'number' && Number.isFinite(ctxAny.outputLatency)
        ? Number((ctxAny.outputLatency * 1000).toFixed(1))
        : null;

    return {
      debugOverlayEnabled: this.debugOverlayEnabled,
      backend: this.useHtmlFallback ? 'html5' : 'webaudio',
      contextState: this.ctx ? this.ctx.state : 'none',
      contextCurrentTime: this.ctx ? Number(this.ctx.currentTime.toFixed(2)) : 0,
      contextVerifiedRunning: this.contextVerifiedRunning,
      sampleRate,
      baseLatencyMs,
      outputLatencyMs,
      unlocked,
      useHtmlFallback: this.useHtmlFallback,
      muted: this.muted,
      bgmWanted: this.bgmWanted,
      bgmPlaying: Boolean(this.currentBgmSource),
      bgmFallbackPlaying: Boolean(
        this.useHtmlFallback &&
          this.fallbackBgmEl &&
          this.fallbackBgmSrcSet &&
          !this.fallbackBgmEl.paused,
      ),
      rawFetchedCount: this.rawBytes.size,
      decodedCount: this.decoded.size,
      totalTracks: Object.keys(TRACKS).length,
      primed: this.primedHardware,
      htmlAudioWoken: this.htmlBgmUnlocked,
      htmlSfxUnlockedCount,
      recreatedCount: this.recreatedCount,
      userActivationState: this.getUserActivationTag(),
      unlockCount: this.unlockCount,
      lastUnlockEvent: this.lastUnlockEvent,
      lastUnlockResult: this.lastUnlockResult,
      lastPlayAttempt: this.lastPlayAttempt,
      lastError: this.lastError,
    };
  }

  private getDebugLines(): string[] {
    const d = this.getDebugInfo();
    const ctxText =
      d.contextState === 'none'
        ? 'none'
        : `${d.contextState}(${d.contextCurrentTime.toFixed(1)}s,v:${d.contextVerifiedRunning ? 'T' : 'F'})`;
    const srText = d.sampleRate !== null ? `${d.sampleRate}Hz` : '--';
    const latText =
      d.baseLatencyMs !== null
        ? d.outputLatencyMs !== null && d.outputLatencyMs > 0
          ? `${d.baseLatencyMs}/${d.outputLatencyMs}ms`
          : `${d.baseLatencyMs}ms`
        : '--';
    const bgmActive = d.bgmPlaying || d.bgmFallbackPlaying;

    const lines: string[] = [
      `AUDIO DEBUG [D / hold Sound]  ${d.backend}  mute:${d.muted ? 'ON' : 'OFF'}`,
      `ctx:${ctxText}  sr:${srText}  lat:${latText}`,
      `unlk:${d.unlocked ? 'YES' : 'NO'}(#${d.unlockCount} ${d.lastUnlockEvent}->${d.lastUnlockResult} r:${d.recreatedCount} ua:${d.userActivationState})`,
      `bgm:${bgmActive ? 'ON' : 'OFF'}(want:${d.bgmWanted ? 'T' : 'F'})  f/d:${d.rawFetchedCount}/${d.decodedCount}/${d.totalTracks}  html:${d.htmlAudioWoken ? 'T' : 'F'}/${d.htmlSfxUnlockedCount}`,
      `play:${d.lastPlayAttempt}`,
    ];
    if (d.lastError) {
      lines.push(`err:${d.lastError}`);
    }
    return lines;
  }

  public drawDebugOverlay(ctx2d: CanvasRenderingContext2D, w: number, h: number): void {
    if (!this.debugOverlayEnabled || !ctx2d || w <= 0 || h <= 0) return;
    const d = this.getDebugInfo();
    const lines = this.getDebugLines();
    const isNarrow = w < 460;
    const fontSize = isNarrow ? 10 : 11.5;
    const lineHeight = isNarrow ? 13.5 : 15.5;
    const padX = isNarrow ? 8 : 10;
    const padY = isNarrow ? 6 : 8;
    const maxBoxW = Math.max(160, w - 16);

    ctx2d.save();
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx2d.textBaseline = 'top';
    ctx2d.textAlign = 'left';

    let contentW = 0;
    for (const line of lines) {
      const m = ctx2d.measureText(line).width;
      if (m > contentW) contentW = m;
    }

    const boxW = Math.min(maxBoxW, Math.ceil(contentW + padX * 2));
    const boxH = Math.ceil(lines.length * lineHeight + padY * 2 - 2);
    const x = isNarrow ? Math.round((w - boxW) / 2) : Math.max(8, Math.round(w - boxW - 10));
    const y = Math.max(8, Math.round(h - 42 - boxH));
    const r = 8;

    ctx2d.beginPath();
    ctx2d.moveTo(x + r, y);
    ctx2d.lineTo(x + boxW - r, y);
    ctx2d.quadraticCurveTo(x + boxW, y, x + boxW, y + r);
    ctx2d.lineTo(x + boxW, y + boxH - r);
    ctx2d.quadraticCurveTo(x + boxW, y + boxH, x + boxW - r, y + boxH);
    ctx2d.lineTo(x + r, y + boxH);
    ctx2d.quadraticCurveTo(x, y + boxH, x, y + boxH - r);
    ctx2d.lineTo(x, y + r);
    ctx2d.quadraticCurveTo(x, y, x + r, y);
    ctx2d.closePath();

    ctx2d.fillStyle = 'rgba(12, 10, 22, 0.9)';
    ctx2d.fill();

    ctx2d.lineWidth = 1.5;
    ctx2d.strokeStyle =
      d.lastError || d.muted
        ? 'rgba(255, 123, 114, 0.95)'
        : d.unlocked
          ? 'rgba(86, 240, 200, 0.92)'
          : 'rgba(255, 213, 79, 0.92)';
    ctx2d.stroke();

    const maxTextW = boxW - padX * 2;
    for (let i = 0; i < lines.length; i++) {
      if (i === 0) {
        ctx2d.fillStyle = '#ffe58f';
      } else if (i === 5) {
        ctx2d.fillStyle = '#ff9c94';
      } else if (i === 4) {
        ctx2d.fillStyle = '#9ef0d8';
      } else {
        ctx2d.fillStyle = '#dff2ff';
      }
      ctx2d.fillText(lines[i], x + padX, y + padY + i * lineHeight, maxTextW);
    }

    ctx2d.restore();
  }

  public playCorrect(): void {
    this.playSfxSafe('correct', { volume: 0.85 });
  }

  public playWrong(): void {
    this.playSfxSafe('wrong', { volume: 0.75 });
  }

  public playDoorOpen(): void {
    this.playSfxSafe('door', { volume: 0.8 });
  }

  public playGem(): void {
    this.playSfxSafe('gem', { volume: 0.75, jitter: 0.06 });
  }

  public playMove(): void {
    this.playSfxSafe('move', { volume: 0.5, jitter: 0.04, minGapMs: 35 });
  }

  public playConfirm(): void {
    this.playSfxSafe('confirm', { volume: 0.7 });
  }

  public playGargoyle(): void {
    this.playSfxSafe('gargoyle', { volume: 0.8 });
  }

  public playVictory(): void {
    this.playSfxSafe('victory', { volume: 0.9 });
  }

  public playTowerFanfare(): void {
    this.playSfxSafe('towerFanfare', { volume: 0.95 });
  }

  public playCollectibleUnlock(): void {
    this.playSfxSafe('collectibleUnlock', { volume: 0.85 });
  }

  public playStreakCheer(): void {
    this.playSfxSafe('streakCheer', { volume: 0.88 });
  }

  public playDoorKnock(): void {
    this.playSfxSafe('doorKnock', { volume: 0.82, jitter: 0.05, minGapMs: 180 });
  }

  public playKnightTap(): void {
    this.playSfxSafe('knightTap', { volume: 0.78, jitter: 0.07, minGapMs: 140 });
  }

  public playPetTap(): void {
    this.playSfxSafe('knightTap', { volume: 0.76, rate: 1.32, jitter: 0.08, minGapMs: 140 });
  }
}

export const gameAudio = new GameAudioService();
