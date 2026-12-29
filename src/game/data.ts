import type {
  ArenaId,
  ArenaProfile,
  CareerStats,
  FighterId,
  FighterProfile,
  GameSettings,
} from './types';

export const HEROES: FighterProfile[] = [
  {
    id: 'blaze',
    name: 'BLAZE',
    title: 'Optic Striker',
    specialName: 'Optic Blast',
    isHero: true,
    primaryColor: 0x0b3fd6,
    secondaryColor: 0x051029,
    accentColor: 0xf4df58,
    capeColor: null,
    eyeColor: 0xff2a1f,
    uiHex: '#0B3FD6',
    accentHex: '#F4DF58',
    power: 13,
    speed: 1.08,
    defense: 1.04,
    crest: 'visor',
    bulk: 1.08,
  },
  {
    id: 'titan',
    name: 'TITAN',
    title: 'Emerald Juggernaut',
    specialName: 'Meteor Slam',
    isHero: true,
    primaryColor: 0x047857,
    secondaryColor: 0x051912,
    accentColor: 0xfacc15,
    capeColor: null,
    eyeColor: 0xfef08a,
    uiHex: '#047857',
    accentHex: '#FACC15',
    power: 16,
    speed: 0.9,
    defense: 1.25,
    crest: 'shield',
    bulk: 1.26,
  },
  {
    id: 'volt',
    name: 'VOLT GIRL',
    title: 'Arc Velocity',
    specialName: 'Pulse Wave',
    isHero: true,
    primaryColor: 0xbe185d,
    secondaryColor: 0x1a0414,
    accentColor: 0xfde047,
    capeColor: null,
    eyeColor: 0x38bdf8,
    uiHex: '#BE185D',
    accentHex: '#FDE047',
    power: 12,
    speed: 1.26,
    defense: 0.94,
    crest: 'lightning',
    bulk: 0.94,
  },
  {
    id: 'lion',
    name: 'LION KING',
    title: 'Solar Sovereign',
    specialName: 'Solar Roar',
    isHero: true,
    primaryColor: 0xc2410c,
    secondaryColor: 0x1f0a03,
    accentColor: 0xfde047,
    capeColor: 0x991b1b,
    eyeColor: 0xffedd5,
    uiHex: '#C2410C',
    accentHex: '#FDE047',
    power: 14,
    speed: 1.0,
    defense: 1.12,
    crest: 'mane',
    bulk: 1.14,
  },
];

export const VILLAINS: FighterProfile[] = [
  {
    id: 'viper',
    name: 'SHADOW VIPER',
    title: 'Night Assassin',
    specialName: 'Venom Dash',
    isHero: false,
    primaryColor: 0x1e293b,
    secondaryColor: 0x05070c,
    accentColor: 0xa3e635,
    capeColor: null,
    eyeColor: 0xbef264,
    uiHex: '#4D7C0F',
    accentHex: '#A3E635',
    power: 11,
    speed: 1.16,
    defense: 0.94,
    crest: 'fang',
    bulk: 1.0,
  },
  {
    id: 'brute',
    name: 'IRON BRUTE',
    title: 'Siege Crusher',
    specialName: 'Quake Breaker',
    isHero: false,
    primaryColor: 0x44403c,
    secondaryColor: 0x12100e,
    accentColor: 0xfb923c,
    capeColor: null,
    eyeColor: 0xf97316,
    uiHex: '#57534E',
    accentHex: '#FB923C',
    power: 15,
    speed: 0.86,
    defense: 1.22,
    crest: 'spikes',
    bulk: 1.3,
  },
  {
    id: 'frost',
    name: 'FROST PHANTOM',
    title: 'Glacier Wraith',
    specialName: 'Cryo Lance',
    isHero: false,
    primaryColor: 0x0369a1,
    secondaryColor: 0x041524,
    accentColor: 0xe0f2fe,
    capeColor: null,
    eyeColor: 0x7dd3fc,
    uiHex: '#0369A1',
    accentHex: '#BAE6FD',
    power: 12,
    speed: 1.06,
    defense: 1.04,
    crest: 'crown',
    bulk: 1.05,
  },
  {
    id: 'darklord',
    name: 'DARK LORD',
    title: 'Obsidian Sovereign',
    specialName: 'Eclipse Beam',
    isHero: false,
    primaryColor: 0x2e1065,
    secondaryColor: 0x090512,
    accentColor: 0xeab308,
    capeColor: 0x7f1d1d,
    eyeColor: 0xff2d20,
    uiHex: '#7F1D1D',
    accentHex: '#EAB308',
    power: 14,
    speed: 1.02,
    defense: 1.14,
    crest: 'horns',
    bulk: 1.18,
  },
];

export const ALL_FIGHTERS: FighterProfile[] = [...HEROES, ...VILLAINS];

export function getFighterById(id: FighterId): FighterProfile {
  return ALL_FIGHTERS.find((f) => f.id === id) ?? HEROES[0];
}

export const ARENAS: ArenaProfile[] = [
  {
    id: 'night',
    name: 'Charcoal Studio',
    subtitle: 'Seamless Dark Showcase',
    bgHex: 0x3a3a3c,
    skyTopHex: '#3f3f42',
    skyBottomHex: '#18181b',
    fogHex: 0x2d2d30,
    fogNear: 14,
    fogFar: 46,
    floorPrimaryHex: '#313135',
    floorSecondaryHex: '#1f1f22',
    ringAccentHex: 0xf4df58,
    accentUiHex: '#F4DF58',
    hemiSkyHex: 0xd8dce6,
    hemiGroundHex: 0x1c1c1e,
    keyLightHex: 0xfff8ef,
    keyLightIntensity: 2.45,
    rimLightHex: 0x9ec5ff,
    rimLightIntensity: 1.45,
    standColorA: 0x27272a,
    standColorB: 0x1f1f22,
    ledColors: ['#F4DF58', '#38BDF8', '#EF4444', '#FFFFFF'],
    particleType: 'sparks',
    particleColor: 0xd4d4d8,
  },
  {
    id: 'mega',
    name: 'Graphite Vault',
    subtitle: 'Cool Slate Studio Stage',
    bgHex: 0x2e3440,
    skyTopHex: '#38404f',
    skyBottomHex: '#12161f',
    fogHex: 0x262c36,
    fogNear: 14,
    fogFar: 46,
    floorPrimaryHex: '#2e3542',
    floorSecondaryHex: '#191d24',
    ringAccentHex: 0x60a5fa,
    accentUiHex: '#60A5FA',
    hemiSkyHex: 0xcbd5e1,
    hemiGroundHex: 0x111827,
    keyLightHex: 0xffffff,
    keyLightIntensity: 2.5,
    rimLightHex: 0x7dd3fc,
    rimLightIntensity: 1.55,
    standColorA: 0x1e293b,
    standColorB: 0x141b26,
    ledColors: ['#60A5FA', '#E2E8F0', '#38BDF8', '#F4DF58'],
    particleType: 'confetti',
    particleColor: 0xcbd5e1,
  },
  {
    id: 'volcano',
    name: 'Obsidian Ember',
    subtitle: 'Warm Dark Studio Stage',
    bgHex: 0x2b211f,
    skyTopHex: '#3a2926',
    skyBottomHex: '#140d0c',
    fogHex: 0x261b19,
    fogNear: 14,
    fogFar: 44,
    floorPrimaryHex: '#2a201e',
    floorSecondaryHex: '#140e0d',
    ringAccentHex: 0xf97316,
    accentUiHex: '#F97316',
    hemiSkyHex: 0xfed7aa,
    hemiGroundHex: 0x1c1210,
    keyLightHex: 0xffe4c4,
    keyLightIntensity: 2.45,
    rimLightHex: 0xef4444,
    rimLightIntensity: 1.85,
    standColorA: 0x261c1a,
    standColorB: 0x1c1412,
    ledColors: ['#F97316', '#EF4444', '#FACC15', '#DC2626'],
    particleType: 'embers',
    particleColor: 0xfb923c,
  },
  {
    id: 'ice',
    name: 'Frost Studio',
    subtitle: 'Arctic Grey Cyclorama',
    bgHex: 0x2d3840,
    skyTopHex: '#394852',
    skyBottomHex: '#111a21',
    fogHex: 0x263138,
    fogNear: 14,
    fogFar: 46,
    floorPrimaryHex: '#35444f',
    floorSecondaryHex: '#1b262e',
    ringAccentHex: 0x67e8f9,
    accentUiHex: '#67E8F9',
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x15222b,
    keyLightHex: 0xf8fafc,
    keyLightIntensity: 2.5,
    rimLightHex: 0x38bdf8,
    rimLightIntensity: 1.6,
    standColorA: 0x1f2d38,
    standColorB: 0x162129,
    ledColors: ['#67E8F9', '#E0F2FE', '#38BDF8', '#FFFFFF'],
    particleType: 'snow',
    particleColor: 0xe0f2fe,
  },
];

export function getArenaById(id: ArenaId): ArenaProfile {
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}

export const DEFAULT_CAREER: CareerStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  highScore: 0,
  bestCombo: 0,
  xp: 0,
  tournamentsWon: 0,
  worldCupsWon: 0,
  totalKOs: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  difficulty: 'PRO',
  touchControls: 'auto',
  cameraShake: true,
};

export function getCareerRank(xp: number): { label: string; level: number; nextXp: number; progress: number } {
  const tiers = [
    { label: 'Rookie', min: 0, max: 300 },
    { label: 'Contender', min: 300, max: 800 },
    { label: 'Pro Fighter', min: 800, max: 1600 },
    { label: 'Champion', min: 1600, max: 2800 },
    { label: 'Legend', min: 2800, max: 4500 },
  ];
  const level = Math.floor(xp / 250) + 1;
  for (const tier of tiers) {
    if (xp < tier.max) {
      return {
        label: tier.label,
        level,
        nextXp: tier.max,
        progress: Math.min(100, Math.round(((xp - tier.min) / (tier.max - tier.min)) * 100)),
      };
    }
  }
  return { label: 'Hall of Fame', level, nextXp: xp, progress: 100 };
}

const CAREER_KEY = 'sspl_career_v1';
const SETTINGS_KEY = 'sspl_settings_v1';

export function loadCareerStats(): CareerStats {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return { ...DEFAULT_CAREER };
    return { ...DEFAULT_CAREER, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CAREER };
  }
}

export function saveCareerStats(stats: CareerStats): void {
  try {
    localStorage.setItem(CAREER_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
