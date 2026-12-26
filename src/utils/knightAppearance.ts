import type Phaser from 'phaser';
import type { CosmeticId, EquippedCosmetics } from '../data/cosmetics';
import type { HeroGender, ThemeSkinId } from '../data/themes';
import { getSave } from '../services/storage';
import { getAnimMeta } from './animHelper';
import { attachOrSyncHeroTrinket, ensureTrinketTextures } from './heroTrinket';

export function getHeroStaticKey(theme: ThemeSkinId, gender: HeroGender): string {
  if (gender === 'girl') {
    return `hero_girl_${theme}_static`;
  }
  return theme === 'knight' ? 'knight_static' : `hero_${theme}_static`;
}

function getHeroStaticUrl(theme: ThemeSkinId, gender: HeroGender): string {
  if (gender === 'girl') {
    return `assets/hero_girl_${theme}_idle.png`;
  }
  return theme === 'knight' ? 'assets/knight_idle.png' : `assets/hero_${theme}_idle.png`;
}

function getHeroAnimPrefix(theme: ThemeSkinId, gender: HeroGender): string | null {
  if (gender === 'girl') {
    return `hero_girl_${theme}`;
  }
  if (theme === 'knight') {
    return null;
  }
  return `hero_${theme}`;
}

function isKeyOrPrefixPendingInLoader(
  scene: Phaser.Scene,
  exactKey: string,
  prefix?: string,
): boolean {
  const load = scene.load as Phaser.Loader.LoaderPlugin & {
    list?: { entries?: Phaser.Loader.File[]; iterate?: (cb: (f: Phaser.Loader.File) => unknown) => void };
    inflight?: { entries?: Phaser.Loader.File[]; iterate?: (cb: (f: Phaser.Loader.File) => unknown) => void };
    queue?: { entries?: Phaser.Loader.File[]; iterate?: (cb: (f: Phaser.Loader.File) => unknown) => void };
  };
  if (!load) return false;
  const checkSet = (
    set: { entries?: Phaser.Loader.File[]; iterate?: (cb: (f: Phaser.Loader.File) => unknown) => void } | undefined,
  ): boolean => {
    if (!set) return false;
    if (Array.isArray(set.entries)) {
      return set.entries.some(
        (file) => Boolean(file) && (file.key === exactKey || Boolean(prefix && file.key.startsWith(prefix))),
      );
    }
    if (typeof set.iterate === 'function') {
      let found = false;
      set.iterate((file: Phaser.Loader.File) => {
        if (file && (file.key === exactKey || (prefix && file.key.startsWith(prefix)))) {
          found = true;
          return false;
        }
        return true;
      });
      return found;
    }
    return false;
  };
  return checkSet(load.list) || checkSet(load.inflight) || checkSet(load.queue);
}

/**
 * Queues a theme's original, un-tinted storybook hero static fallback & animation packs
 * (for girl heroes across all 6 themes, and non-knight boy themes).
 * Returns `true` if any assets were queued on `scene.load`.
 */
export function queueThemeHeroPacks(
  scene: Phaser.Scene,
  theme: ThemeSkinId,
  overrideGender?: HeroGender,
): boolean {
  let queued = false;
  const gender = overrideGender ?? getSave().heroGender ?? 'boy';
  const staticKey = getHeroStaticKey(theme, gender);
  if (!scene.textures.exists(staticKey) && !isKeyOrPrefixPendingInLoader(scene, staticKey)) {
    scene.load.image(staticKey, getHeroStaticUrl(theme, gender));
    queued = true;
  }

  const prefix = getHeroAnimPrefix(theme, gender);

  if (prefix) {
    for (const action of ['idle', 'walk', 'cheer'] as const) {
      const key = `${prefix}_${action}`;
      if (!scene.anims.exists(key)) {
        const packKey = `${key}_pack`;
        const framePrefix = `${key}__`;
        if (!isKeyOrPrefixPendingInLoader(scene, packKey, framePrefix)) {
          if (scene.cache.json.exists(packKey)) {
            scene.cache.json.remove(packKey);
          }
          // Clean up any partial frame textures left behind if a prior scene shut down mid-pack load
          const frameTexPrefix = `${key}__f`;
          for (const texKey of scene.textures.getTextureKeys()) {
            if (texKey.startsWith(frameTexPrefix)) {
              scene.textures.remove(texKey);
            }
          }
          scene.load.pack(packKey, `assets/${key}/pack.json`);
          queued = true;
        }
      }
    }
  }

  return queued;
}

/**
 * Resolves a dedicated storybook raster animation key for the active theme & hero gender.
 * Returns `null` when the Classic Boy Knight animation keys should be used directly.
 */
function resolveDedicatedThemeAnim(
  scene: Phaser.Scene,
  baseAnimKey: string,
  theme: ThemeSkinId,
  gender: HeroGender,
): { animKey: string; metaKey: string; isOopsFallback: boolean } | null {
  const prefix = getHeroAnimPrefix(theme, gender);
  if (!prefix) return null;

  const action = baseAnimKey.replace(/^knight_/, ''); // 'idle' | 'walk' | 'cheer' | 'oops'
  const directKey = `${prefix}_${action}`;
  if (scene.anims.exists(directKey)) {
    return { animKey: directKey, metaKey: directKey, isOopsFallback: false };
  }

  const idleKey = `${prefix}_idle`;
  if (!scene.anims.exists(idleKey)) {
    return null;
  }

  // For one-shot actions without a separate pack (e.g. `oops`), build a short one-shot clip
  // from the hero's idle frames so `ANIMATION_COMPLETE` fires reliably and seamlessly.
  if (action === 'oops' || action === 'cheer') {
    const oneShotKey = `${prefix}_${action}__oneshot`;
    if (!scene.anims.exists(oneShotKey)) {
      const idleAnim = scene.anims.get(idleKey);
      if (idleAnim && idleAnim.frames.length > 0) {
        const takeCount = Math.min(6, idleAnim.frames.length);
        const frames = idleAnim.frames.slice(0, takeCount).map((f) => ({
          key: f.textureKey,
          frame: f.frame?.name ?? '__BASE',
        }));
        scene.anims.create({
          key: oneShotKey,
          frames,
          frameRate: 12,
          repeat: 0,
        });
      }
    }
    if (scene.anims.exists(oneShotKey)) {
      return { animKey: oneShotKey, metaKey: idleKey, isOopsFallback: action === 'oops' };
    }
  }

  return { animKey: idleKey, metaKey: idleKey, isOopsFallback: false };
}

/**
 * Pre-warms helper one-shot animations for non-default hero variants.
 */
export function prewarmKnightAnims(
  scene: Phaser.Scene,
  overrideTheme?: ThemeSkinId,
  overrideGender?: HeroGender,
): void {
  const save = getSave();
  const theme = overrideTheme ?? save.activeTheme ?? 'knight';
  const gender = overrideGender ?? save.heroGender ?? 'boy';
  const prefix = getHeroAnimPrefix(theme, gender);
  if (prefix && scene.anims.exists(`${prefix}_idle`)) {
    resolveDedicatedThemeAnim(scene, 'knight_oops', theme, gender);
  }
}

/**
 * Plays a hero animation using the active Theme Skin & Hero Gender's crisp, original,
 * un-tinted storybook artwork and keeps the equipped Pet / Trinket companion in sync!
 */
export function playKnightAnim(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  baseAnimKey: string,
  ignoreIfPlaying = true,
  timeScale = 1,
  overrideEquipped?: EquippedCosmetics,
  overrideTheme?: ThemeSkinId,
  overrideGender?: HeroGender,
) {
  const save = getSave();
  const equipped = overrideEquipped ?? save.equippedCosmetics;
  const theme = overrideTheme ?? save.activeTheme ?? 'knight';
  const gender = overrideGender ?? save.heroGender ?? 'boy';
  const dedicated = resolveDedicatedThemeAnim(scene, baseAnimKey, theme, gender);
  const meta = getAnimMeta(scene, dedicated ? dedicated.metaKey : baseAnimKey);
  const targetKey = dedicated ? dedicated.animKey : baseAnimKey;

  // Keep the hero's floating pet/trinket companion in sync!
  attachOrSyncHeroTrinket(scene, sprite, equipped.trinket);

  if (scene.anims.exists(targetKey)) {
    sprite.setOrigin(meta.origin[0], meta.origin[1]);
    sprite.anims.timeScale = timeScale;

    const currentKey = sprite.anims.currentAnim?.key ?? '';
    if (ignoreIfPlaying && currentKey === targetKey && sprite.anims.isPlaying) {
      return meta;
    }

    sprite.play(targetKey, ignoreIfPlaying);

    // Playful storybook tilt-wobble for dedicated theme heroes on `oops` reaction
    if (dedicated?.isOopsFallback) {
      scene.tweens.add({
        targets: sprite,
        angle: { from: -9, to: 9 },
        duration: 95,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (sprite.active) sprite.setAngle(0);
        },
      });
    }
  }
  return meta;
}

/**
 * Creates an animated Hero sprite using the active Theme Skin & Hero Gender's original artwork
 * alongside the equipped floating Pet / Trinket!
 */
export function createStyledKnightSprite(
  scene: Phaser.Scene,
  x: number,
  y: number,
  baseAnimKey = 'knight_idle',
  overrideEquipped?: EquippedCosmetics,
  overrideTheme?: ThemeSkinId,
  overrideGender?: HeroGender,
): Phaser.GameObjects.Sprite {
  const save = getSave();
  const equipped = overrideEquipped ?? save.equippedCosmetics;
  const theme = overrideTheme ?? save.activeTheme ?? 'knight';
  const gender = overrideGender ?? save.heroGender ?? 'boy';
  const prefix = getHeroAnimPrefix(theme, gender);
  const dedicated = resolveDedicatedThemeAnim(scene, baseAnimKey, theme, gender);
  const desiredStaticKey = getHeroStaticKey(theme, gender);
  const fallbackStaticKey = scene.textures.exists(desiredStaticKey)
    ? desiredStaticKey
    : 'knight_static';

  if (prefix && !dedicated) {
    const fallback = scene.add.sprite(x, y, fallbackStaticKey).setOrigin(0.5, 1.0);
    attachOrSyncHeroTrinket(scene, fallback, equipped.trinket);
    return fallback;
  }

  const targetAnimKey = dedicated ? dedicated.animKey : baseAnimKey;
  const targetAnim = scene.anims.exists(targetAnimKey) ? scene.anims.get(targetAnimKey) : null;
  const firstFrame = targetAnim?.frames?.[0];
  const firstFrameKey = firstFrame?.textureKey ?? fallbackStaticKey;
  const firstFrameName = firstFrame?.frame?.name;
  const hasAnim = Boolean(targetAnim) && scene.textures.exists(firstFrameKey);
  const sprite = scene.add.sprite(
    x,
    y,
    hasAnim ? firstFrameKey : fallbackStaticKey,
    hasAnim ? firstFrameName : undefined,
  );
  if (hasAnim) {
    playKnightAnim(scene, sprite, baseAnimKey, false, 1, equipped, theme, gender);
  } else {
    sprite.setOrigin(0.5, 1.0);
    attachOrSyncHeroTrinket(scene, sprite, equipped.trinket);
  }
  return sprite;
}

/**
 * Ensures Pet & Trinket fallback textures and reaction particles exist.
 */
export function ensureCosmeticIcons(scene: Phaser.Scene): void {
  ensureTrinketTextures(scene);
}

export function getCosmeticIconKey(id: CosmeticId): string {
  return `cosmetic_icon_${id}`;
}
