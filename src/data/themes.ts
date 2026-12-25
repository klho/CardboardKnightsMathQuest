export type ThemeSkinId = 'knight' | 'ninja' | 'wizard' | 'space' | 'diver' | 'pirate';
export type HeroGender = 'boy' | 'girl';
export const VALID_HERO_GENDERS: readonly HeroGender[] = ['boy', 'girl'] as const;

export interface ThemeSkinDef {
  id: ThemeSkinId;
  name: string;
  shortName: string;
  worldName: string;
  icon: string;
  accent: number;
  border: number;
  bgTextureKey: string;
  doorTextureKey: string;
  description: string;
}

export const THEME_SKINS: readonly ThemeSkinDef[] = [
  {
    id: 'knight',
    name: 'Cardboard Knight',
    shortName: 'Knight',
    worldName: 'Classic Castle',
    icon: '🛡️',
    accent: 0xffa726,
    border: 0x6d3b14,
    bgTextureKey: 'bg_castle',
    doorTextureKey: 'door_sheet',
    description: 'Classic cardboard armor, crimson cape, and sunlit stone castle halls!',
  },
  {
    id: 'ninja',
    name: 'Shadow Ninja',
    shortName: 'Ninja',
    worldName: 'Ninja Dojo',
    icon: '🥷',
    accent: 0xef5350,
    border: 0x263238,
    bgTextureKey: 'bg_theme_ninja',
    doorTextureKey: 'door_theme_ninja',
    description: 'Midnight shinobi garb, crimson headband, and a lantern-lit pagoda dojo!',
  },
  {
    id: 'wizard',
    name: 'Starlight Wizard',
    shortName: 'Wizard',
    worldName: 'Astral Observatory',
    icon: '🧙',
    accent: 0x7e57c2,
    border: 0x311b92,
    bgTextureKey: 'bg_theme_wizard',
    doorTextureKey: 'door_theme_wizard',
    description: 'Pointed starry wizard hat, astral cloak, and a cosmic observatory tower!',
  },
  {
    id: 'space',
    name: 'Space Explorer',
    shortName: 'Space',
    worldName: 'Cosmic Station',
    icon: '🚀',
    accent: 0x29b6f6,
    border: 0x0d47a1,
    bgTextureKey: 'bg_theme_space',
    doorTextureKey: 'door_theme_space',
    description: 'Astronaut visor helmet, starship station windows, and glowing rocket airlocks!',
  },
  {
    id: 'diver',
    name: 'Deep-Sea Diver',
    shortName: 'Diver',
    worldName: 'Coral Reef Castle',
    icon: '🤿',
    accent: 0x26a69a,
    border: 0x004d40,
    bgTextureKey: 'bg_theme_diver',
    doorTextureKey: 'door_theme_diver',
    description: 'Brass diving helmet, sunlit coral reef halls, and round submarine hatches!',
  },
  {
    id: 'pirate',
    name: 'Pirate Captain',
    shortName: 'Pirate',
    worldName: 'Wooden Galleon',
    icon: '🏴‍☠️',
    accent: 0xd84315,
    border: 0x4e2718,
    bgTextureKey: 'bg_theme_pirate',
    doorTextureKey: 'door_theme_pirate',
    description: 'Captain tricorn hat, sunny wooden galleon deck, and brass ship cabin doors!',
  },
] as const;

export const VALID_THEME_SKINS: readonly ThemeSkinId[] = THEME_SKINS.map((t) => t.id);

export function getThemeSkinDef(id?: string | null): ThemeSkinDef {
  return THEME_SKINS.find((t) => t.id === id) ?? THEME_SKINS[0];
}
