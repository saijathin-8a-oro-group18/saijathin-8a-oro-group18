export type GameMode =
  | 'QUICK FIGHT'
  | 'TOURNAMENT'
  | 'WORLD CUP'
  | 'CAREER MODE'
  | 'PRACTICE MODE'
  | 'MULTIPLAYER';

export type Difficulty = 'ROOKIE' | 'PRO' | 'LEGEND';

export type ScreenId =
  | 'menu'
  | 'heroes'
  | 'modes'
  | 'bracket'
  | 'playing'
  | 'paused'
  | 'result'
  | 'settings';

export type FighterId =
  | 'blaze'
  | 'titan'
  | 'volt'
  | 'lion'
  | 'viper'
  | 'brute'
  | 'frost'
  | 'darklord';

export type ArenaId = 'night' | 'mega' | 'volcano' | 'ice';

export type HeroCrestType =
  | 'lightning'
  | 'shield'
  | 'visor'
  | 'mane'
  | 'horns'
  | 'fang'
  | 'spikes'
  | 'crown';

export interface FighterProfile {
  id: FighterId;
  name: string;
  title: string;
  specialName: string;
  isHero: boolean;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  capeColor: number | null;
  eyeColor: number;
  uiHex: string;
  accentHex: string;
  power: number;
  speed: number;
  defense: number;
  crest: HeroCrestType;
  bulk: number;
}

export interface ArenaProfile {
  id: ArenaId;
  name: string;
  subtitle: string;
  bgHex: number;
  skyTopHex: string;
  skyBottomHex: string;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  floorPrimaryHex: string;
  floorSecondaryHex: string;
  ringAccentHex: number;
  accentUiHex: string;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyLightHex: number;
  keyLightIntensity: number;
  rimLightHex: number;
  rimLightIntensity: number;
  standColorA: number;
  standColorB: number;
  ledColors: string[];
  particleType: 'sparks' | 'confetti' | 'embers' | 'snow';
  particleColor: number;
}

export interface FighterHUDState {
  id: FighterId;
  name: string;
  title: string;
  specialName: string;
  uiHex: string;
  hp: number;
  maxHp: number;
  special: number;
  roundsWon: number;
  blocking: boolean;
  parryFlash: boolean;
  hitFlash: boolean;
  dashing: boolean;
}

export interface MatchBanner {
  id: number;
  text: string;
  kind: 'fight' | 'ko' | 'round' | 'special' | 'parry';
}

export interface CalloutMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'hero' | 'villain' | 'gold';
}

export interface MatchHUDState {
  timeLeft: number;
  round: number;
  maxRounds: number;
  score: number;
  combo: number;
  comboOwner: 'p1' | 'p2';
  comboId: number;
  mode: GameMode;
  stageLabel: string;
  slowMo: boolean;
  hitVignetteId: number;
  hitVignetteColor: string;
  p1: FighterHUDState;
  p2: FighterHUDState;
  banner: MatchBanner | null;
  callout: CalloutMessage | null;
}

export interface MatchResultSummary {
  won: boolean;
  draw: boolean;
  winnerName: string;
  loserName: string;
  isMultiplayer: boolean;
  mode: GameMode;
  score: number;
  maxCombo: number;
  damageDealt: number;
  perfectBlocks: number;
  koFinish: boolean;
  xpEarned: number;
  stageCleared: boolean;
  championCrowned: boolean;
}

export interface CareerStats {
  wins: number;
  losses: number;
  draws: number;
  highScore: number;
  bestCombo: number;
  xp: number;
  tournamentsWon: number;
  worldCupsWon: number;
  totalKOs: number;
}

export interface GameSettings {
  muted: boolean;
  difficulty: Difficulty;
  touchControls: 'auto' | 'on' | 'off';
  cameraShake: boolean;
}

export interface BracketMatch {
  round: 'semi' | 'final';
  leftId: FighterId;
  rightId: FighterId;
  winnerId?: FighterId;
}

export interface CampaignState {
  mode: 'TOURNAMENT' | 'WORLD CUP' | 'CAREER MODE';
  stageIndex: number;
  totalStages: number;
  opponents: FighterId[];
  arenas: ArenaId[];
  playerHeroId: FighterId;
  bracket: BracketMatch[];
}
