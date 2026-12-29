import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Play,
  RotateCcw,
  Settings,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Globe,
  TrendingUp,
  Target,
} from 'lucide-react';
import {
  ALL_FIGHTERS,
  ARENAS,
  DEFAULT_CAREER,
  HEROES,
  VILLAINS,
  getArenaById,
  getCareerRank,
  getFighterById,
  loadCareerStats,
  loadSettings,
  saveCareerStats,
  saveSettings,
} from './game/data';
import type {
  ArenaId,
  BracketMatch,
  CampaignState,
  CareerStats,
  Difficulty,
  FighterId,
  GameMode,
  GameSettings,
  MatchHUDState,
  MatchResultSummary,
  ScreenId,
} from './game/types';
import { StickmanGameEngine } from './game/engine';
import { sound } from './game/audio';
import { GameHUD } from './components/GameHUD';
import { TouchControls } from './components/TouchControls';
import { FighterCard } from './components/FighterCard';

const INITIAL_HUD: MatchHUDState = {
  timeLeft: 60,
  round: 1,
  maxRounds: 3,
  score: 0,
  combo: 0,
  comboOwner: 'p1',
  comboId: 0,
  mode: 'QUICK FIGHT',
  stageLabel: 'Quick Fight',
  slowMo: false,
  hitVignetteId: 0,
  hitVignetteColor: '#ef4444',
  p1: {
    id: 'blaze',
    name: 'BLAZE',
    title: 'Storm Striker',
    specialName: 'Thunder Nova',
    uiHex: '#2563EB',
    hp: 100,
    maxHp: 100,
    special: 25,
    roundsWon: 0,
    blocking: false,
    parryFlash: false,
    hitFlash: false,
    dashing: false,
  },
  p2: {
    id: 'darklord',
    name: 'DARK LORD',
    title: 'Obsidian Sovereign',
    specialName: 'Eclipse Beam',
    uiHex: '#DC2626',
    hp: 100,
    maxHp: 100,
    special: 15,
    roundsWon: 0,
    blocking: false,
    parryFlash: false,
    hitFlash: false,
    dashing: false,
  },
  banner: null,
  callout: null,
};

function createCampaign(
  mode: 'TOURNAMENT' | 'WORLD CUP' | 'CAREER MODE',
  playerHeroId: FighterId
): CampaignState {
  if (mode === 'TOURNAMENT') {
    const semiOpp: FighterId = 'viper';
    const otherLeft: FighterId = 'brute';
    const otherRight: FighterId = 'darklord';
    const bracket: BracketMatch[] = [
      { round: 'semi', leftId: playerHeroId, rightId: semiOpp },
      { round: 'semi', leftId: otherLeft, rightId: otherRight, winnerId: otherRight },
      { round: 'final', leftId: playerHeroId, rightId: otherRight },
    ];
    return {
      mode,
      stageIndex: 0,
      totalStages: 2,
      opponents: [semiOpp, otherRight],
      arenas: ['night', 'mega'],
      playerHeroId,
      bracket,
    };
  }
  if (mode === 'WORLD CUP') {
    return {
      mode,
      stageIndex: 0,
      totalStages: 4,
      opponents: ['viper', 'frost', 'brute', 'darklord'],
      arenas: ['night', 'ice', 'volcano', 'mega'],
      playerHeroId,
      bracket: [],
    };
  }
  return {
    mode: 'CAREER MODE',
    stageIndex: 0,
    totalStages: 4,
    opponents: ['viper', 'brute', 'frost', 'darklord'],
    arenas: ['night', 'volcano', 'ice', 'mega'],
    playerHeroId,
    bracket: [],
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StickmanGameEngine | null>(null);

  const [screen, setScreen] = useState<ScreenId>('menu');
  const [mode, setMode] = useState<GameMode>('QUICK FIGHT');
  const [selHeroId, setSelHeroId] = useState<FighterId>('blaze');
  const [selOpponentId, setSelOpponentId] = useState<FighterId>('darklord');
  const [selArenaId, setSelArenaId] = useState<ArenaId>('night');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [career, setCareer] = useState<CareerStats>(() => loadCareerStats());
  const [campaign, setCampaign] = useState<CampaignState | null>(null);
  const [hud, setHud] = useState<MatchHUDState>(INITIAL_HUD);
  const [result, setResult] = useState<MatchResultSummary | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const campaignRef = useRef<CampaignState | null>(null);
  campaignRef.current = campaign;
  const careerRef = useRef<CareerStats>(career);
  careerRef.current = career;

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  }, []);

  const showTouchControls =
    screen === 'playing' &&
    mode !== 'MULTIPLAYER' &&
    (settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice));

  const rank = useMemo(() => getCareerRank(career.xp), [career.xp]);

  // Mount Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    sound.setMuted(loadSettings().muted);

    const engine = new StickmanGameEngine(mount, {
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onMatchEnd: (summary) => {
        const curCampaign = campaignRef.current;
        let championCrowned = false;
        let stageCleared = summary.won;

        if (curCampaign && summary.won) {
          const isFinal = curCampaign.stageIndex + 1 >= curCampaign.totalStages;
          if (isFinal) {
            championCrowned = true;
          }
          if (curCampaign.mode === 'TOURNAMENT') {
            const updatedBracket = curCampaign.bracket.map((m, idx) =>
              idx === (curCampaign.stageIndex === 0 ? 0 : 2)
                ? { ...m, winnerId: curCampaign.playerHeroId }
                : m
            );
            setCampaign({ ...curCampaign, bracket: updatedBracket });
          }
        }

        const updatedSummary: MatchResultSummary = {
          ...summary,
          stageCleared,
          championCrowned,
        };
        setResult(updatedSummary);
        setScreen('result');

        if (summary.mode !== 'PRACTICE MODE' && summary.mode !== 'MULTIPLAYER') {
          const prev = careerRef.current;
          const nextStats: CareerStats = {
            wins: prev.wins + (summary.won ? 1 : 0),
            losses: prev.losses + (!summary.won && !summary.draw ? 1 : 0),
            draws: prev.draws + (summary.draw ? 1 : 0),
            highScore: Math.max(prev.highScore, summary.score),
            bestCombo: Math.max(prev.bestCombo, summary.maxCombo),
            xp: prev.xp + summary.xpEarned + (championCrowned ? 300 : 0),
            tournamentsWon:
              prev.tournamentsWon +
              (championCrowned && curCampaign?.mode === 'TOURNAMENT' ? 1 : 0),
            worldCupsWon:
              prev.worldCupsWon +
              (championCrowned && curCampaign?.mode === 'WORLD CUP' ? 1 : 0),
            totalKOs: prev.totalKOs + (summary.won && summary.koFinish ? 1 : 0),
          };
          setCareer(nextStats);
          saveCareerStats(nextStats);
        }
      },
      onContextLost: setContextLost,
    });

    engineRef.current = engine;
    engine.updateSettings(loadSettings());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync settings to engine & storage
  const applySettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const toggleMute = () => {
    sound.playUiClick();
    applySettings({ ...settings, muted: !settings.muted });
  };

  const navigate = (nextScreen: ScreenId) => {
    sound.playUiClick();
    setScreen(nextScreen);
    engineRef.current?.setScreen(nextScreen);
  };

  const selectHero = (id: FighterId) => {
    sound.playUiClick();
    setSelHeroId(id);
    engineRef.current?.previewHero(id);
  };

  const selectOpponent = (id: FighterId) => {
    sound.playUiClick();
    setSelOpponentId(id);
    engineRef.current?.previewOpponent(id);
  };

  const selectArena = (id: ArenaId) => {
    sound.playUiClick();
    setSelArenaId(id);
    engineRef.current?.setArena(id);
  };

  const pickMode = (m: GameMode) => {
    sound.playUiClick();
    setMode(m);
    if (m === 'TOURNAMENT' || m === 'WORLD CUP' || m === 'CAREER MODE') {
      const camp = createCampaign(m, selHeroId);
      setCampaign(camp);
    } else {
      setCampaign(null);
    }
    if (m === 'MULTIPLAYER') {
      setSelOpponentId('titan');
      engineRef.current?.previewOpponent('titan');
    } else {
      setSelOpponentId('darklord');
      engineRef.current?.previewOpponent('darklord');
    }
    navigate('heroes');
  };

  const launchMatch = (
    p1Id: FighterId,
    p2Id: FighterId,
    arenaId: ArenaId,
    stageLabel: string,
    targetMode: GameMode
  ) => {
    sound.playUiClick();
    setScreen('playing');
    engineRef.current?.startMatch({
      mode: targetMode,
      p1Id,
      p2Id,
      arenaId,
      stageLabel,
      difficulty: settings.difficulty,
    });
  };

  const handleStartFromSelect = () => {
    if (mode === 'TOURNAMENT' || mode === 'WORLD CUP' || mode === 'CAREER MODE') {
      const camp = createCampaign(mode, selHeroId);
      setCampaign(camp);
      navigate('bracket');
      return;
    }
    launchMatch(selHeroId, selOpponentId, selArenaId, mode, mode);
  };

  const handleLaunchCampaignStage = () => {
    if (!campaign) return;
    const oppId = campaign.opponents[campaign.stageIndex];
    const arenaId = campaign.arenas[campaign.stageIndex] ?? selArenaId;
    const stageLabel =
      campaign.mode === 'TOURNAMENT'
        ? campaign.stageIndex === 0
          ? 'Semifinal'
          : 'Championship Final'
        : `${campaign.mode === 'WORLD CUP' ? 'Cup' : 'Career'} Stage ${campaign.stageIndex + 1}/${campaign.totalStages}`;
    launchMatch(campaign.playerHeroId, oppId, arenaId, stageLabel, campaign.mode);
  };

  const handleAdvanceCampaign = () => {
    if (!campaign) return;
    const nextIdx = campaign.stageIndex + 1;
    if (nextIdx >= campaign.totalStages) {
      navigate('modes');
      return;
    }
    const nextCamp: CampaignState = { ...campaign, stageIndex: nextIdx };
    setCampaign(nextCamp);
    navigate('bracket');
  };

  const handleRematch = () => {
    if (campaign) {
      handleLaunchCampaignStage();
    } else {
      launchMatch(selHeroId, selOpponentId, selArenaId, mode, mode);
    }
  };

  const handlePauseToggle = () => {
    sound.playUiClick();
    engineRef.current?.pauseToggle();
    setScreen((prev) => (prev === 'playing' ? 'paused' : 'playing'));
  };

  const handleResetCareer = () => {
    sound.playUiClick();
    const fresh = { ...DEFAULT_CAREER };
    setCareer(fresh);
    saveCareerStats(fresh);
  };

  const modeCards: Array<{ id: GameMode; label: string; desc: string; icon: typeof Swords }> = [
    { id: 'QUICK FIGHT', label: 'Quick Fight', desc: 'Pick hero, opponent, and arena for an instant best-of-3.', icon: Swords },
    { id: 'TOURNAMENT', label: 'Tournament', desc: '4-fighter knockout bracket ending in the Mega Stadium final.', icon: Trophy },
    { id: 'WORLD CUP', label: 'World Cup', desc: 'Four-stage global gauntlet across all four stadium arenas.', icon: Globe },
    { id: 'CAREER MODE', label: 'Career Mode', desc: 'Climb from Rookie to Hall of Fame with persistent XP.', icon: TrendingUp },
    { id: 'PRACTICE MODE', label: 'Practice Mode', desc: 'Infinite timer and full special meter to master combos.', icon: Target },
    { id: 'MULTIPLAYER', label: 'Multiplayer (2P)', desc: 'Local head-to-head combat on one shared keyboard.', icon: Users },
  ];

  const isCampaignMode = mode === 'TOURNAMENT' || mode === 'WORLD CUP' || mode === 'CAREER MODE';
  const opponentList = mode === 'MULTIPLAYER' ? ALL_FIGHTERS : VILLAINS;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#27272a] text-white">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Subtle WebGL Context Lost Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050816]/95 p-6 text-center">
          <h2 className="font-display text-3xl font-extrabold uppercase text-amber-300">
            Graphics Context Interrupted
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            The 3D arena paused unexpectedly. Reload the page to restore WebGL rendering.
          </p>
        </div>
      )}

      {/* ---------------- LIVE PLAYING HUD ---------------- */}
      {screen === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            career={career}
            muted={settings.muted}
            onPause={handlePauseToggle}
            onToggleMute={toggleMute}
          />
          {showTouchControls && (
            <TouchControls
              specialReady={hud.p1.special >= 70}
              onMove={(x) => engineRef.current?.setTouchMove(x)}
              onBlock={(b) => engineRef.current?.setTouchBlock(b)}
              onJump={() => engineRef.current?.triggerP1Jump()}
              onAttack={(heavy) => engineRef.current?.triggerP1Attack(heavy)}
              onDash={() => engineRef.current?.triggerP1Dash()}
              onSpecial={() => engineRef.current?.triggerP1Special()}
            />
          )}
        </>
      )}

      {/* ---------------- MAIN MENU (over live sweeping 3D stadium) ---------------- */}
      {screen === 'menu' && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#18181b]/88 via-transparent to-[#18181b]/42 p-5 sm:p-10">
          {/* Top bar: brand wordmark + utility actions */}
          <div className="flex items-center justify-between gap-4">
            <div className="font-display text-xl font-extrabold tracking-wide text-white uppercase sm:text-2xl">
              SSPL Arena
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-10 w-10 items-center justify-center border border-white/20 bg-[#070b18]/85 text-slate-200 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => navigate('settings')}
                className="flex h-10 items-center gap-2 border border-white/20 bg-[#070b18]/85 px-4 text-xs font-semibold tracking-wide text-slate-100 uppercase transition-colors hover:border-white/40 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </div>
          </div>

          {/* Center-bottom focal anchor: leaves stadium center visible above */}
          <div className="mx-auto flex w-full max-w-5xl flex-col items-start justify-end gap-6 pb-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 text-xs font-semibold tracking-widest text-amber-300 uppercase">
                Championship Season · {rank.label} (Lv {rank.level})
              </div>
              <h1
                className="font-display text-balance text-5xl leading-[0.9] font-extrabold tracking-tight text-white uppercase italic sm:text-7xl lg:text-8xl"
                style={{ textShadow: '0 8px 30px rgba(0,0,0,0.85)' }}
              >
                <span className="text-sky-400">Stickman</span>{' '}
                <span className="text-amber-400">Superhero</span>
                <br />
                Pro League
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-300 sm:text-sm tabular-nums">
                <span>4 Arenas</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>8 Fighters</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Slow-Motion K.O.</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Local 2P</span>
              </div>
            </div>

            <div className="flex w-full max-w-xs flex-col gap-2.5 sm:max-w-sm">
              <button
                type="button"
                onClick={() => {
                  setMode('QUICK FIGHT');
                  setCampaign(null);
                  navigate('heroes');
                }}
                className="flex h-14 w-full items-center justify-center gap-2.5 bg-amber-400 px-6 font-display text-xl font-extrabold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-300 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="h-5 w-5 fill-current" />
                Play Match
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('modes')}
                  className="flex h-12 items-center justify-center gap-2 border border-sky-400/50 bg-[#0b1f3f]/90 px-4 text-xs font-bold tracking-wider text-sky-200 uppercase transition-colors hover:border-sky-300 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-300"
                >
                  <Trophy className="h-4 w-4" />
                  Game Modes
                </button>
                <button
                  type="button"
                  onClick={() => navigate('heroes')}
                  className="flex h-12 items-center justify-center gap-2 border border-white/25 bg-[#080d1d]/90 px-4 text-xs font-bold tracking-wider text-slate-100 uppercase transition-colors hover:border-white/50 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Swords className="h-4 w-4" />
                  Roster
                </button>
              </div>
            </div>
          </div>

          {/* Quiet career record footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300 tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Record {career.wins}W – {career.losses}L</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Best Score {career.highScore.toLocaleString()}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Best Combo {career.bestCombo}x</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>K.O.s {career.totalKOs}</span>
            </div>
            <div className="hidden text-slate-400 sm:block">
              Space / J Strike · K Kick · S / E Special · W / ↑ Jump
            </div>
          </div>
        </div>
      )}

      {/* ---------------- HERO & ARENA SELECT ---------------- */}
      {screen === 'heroes' && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col overflow-y-auto bg-gradient-to-r from-[#18181b]/88 via-[#27272a]/55 to-[#27272a]/32 p-4 sm:p-8">
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-6">
            {/* Header */}
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="flex h-10 items-center gap-1.5 border border-white/20 bg-[#080d1d]/85 px-3.5 text-xs font-semibold tracking-wider text-slate-200 uppercase hover:border-white/40 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
                Menu
              </button>
              <div className="text-right">
                <div className="text-[11px] font-semibold tracking-widest text-amber-300 uppercase">
                  {mode}
                </div>
                <h2 className="font-display text-2xl leading-none font-extrabold tracking-wide text-white uppercase sm:text-4xl">
                  Select Fighter &amp; Arena
                </h2>
              </div>
            </div>

            {/* Body Grid */}
            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
              <div className="space-y-5">
                {/* P1 Hero Grid */}
                <section>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="font-display text-lg font-extrabold tracking-wider text-sky-300 uppercase">
                      {mode === 'MULTIPLAYER' ? 'Player 1 Hero' : 'Your Superhero'}
                    </h3>
                    <span className="text-xs text-slate-400">
                      {getFighterById(selHeroId).title}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                    {HEROES.map((h) => (
                      <FighterCard
                        key={h.id}
                        fighter={h}
                        selected={selHeroId === h.id}
                        onSelect={() => selectHero(h.id)}
                      />
                    ))}
                  </div>
                </section>

                {/* Opponent / P2 Grid (for Quick, Practice, 2P) */}
                {!isCampaignMode && (
                  <section>
                    <div className="mb-2 flex items-baseline justify-between">
                      <h3 className="font-display text-lg font-extrabold tracking-wider text-red-400 uppercase">
                        {mode === 'MULTIPLAYER' ? 'Player 2 Fighter' : 'Opponent'}
                      </h3>
                      <span className="text-xs text-slate-400">
                        {getFighterById(selOpponentId).name}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {opponentList.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => selectOpponent(f.id)}
                          className={`border px-3 py-2.5 text-left transition-colors ${
                            selOpponentId === f.id
                              ? 'border-red-400 bg-red-950/65 text-white'
                              : 'border-white/15 bg-[#080d1d]/85 text-slate-200 hover:border-white/35'
                          }`}
                        >
                          <div className="font-display truncate text-sm font-extrabold uppercase">
                            {f.name}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            PWR {f.power} · SPD {f.speed}
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* Arena Picker + Start CTA */}
              <div className="flex flex-col justify-between gap-5">
                <section>
                  <h3 className="font-display mb-2 text-lg font-extrabold tracking-wider text-amber-300 uppercase">
                    {isCampaignMode ? 'Starting Arena Preview' : 'Select Arena'}
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {ARENAS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => selectArena(a.id)}
                        className={`flex flex-col justify-between border p-3.5 text-left transition-colors ${
                          selArenaId === a.id
                            ? 'border-amber-400 bg-[#131d36]/95'
                            : 'border-white/15 bg-[#080d1d]/85 hover:border-white/35'
                        }`}
                      >
                        <div className="h-1.5 w-10" style={{ backgroundColor: a.accentUiHex }} />
                        <div className="mt-3">
                          <div className="font-display text-lg leading-none font-extrabold tracking-wide text-white uppercase">
                            {a.name}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-300">{a.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <div className="border border-white/15 bg-[#070b18]/90 p-4">
                  <div className="mb-3 flex items-center justify-between text-xs text-slate-300">
                    <span>Matchup</span>
                    <span className="font-display text-base font-extrabold tracking-wide text-white uppercase">
                      {getFighterById(selHeroId).name}{' '}
                      <span className="text-amber-400">vs</span>{' '}
                      {isCampaignMode ? 'Bracket' : getFighterById(selOpponentId).name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartFromSelect}
                    className="flex h-13 w-full items-center justify-center gap-2 bg-amber-400 font-display text-xl font-extrabold tracking-wider text-slate-950 uppercase transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <Swords className="h-5 w-5" />
                    {isCampaignMode ? 'View Bracket' : 'Start Fight'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- GAME MODES ---------------- */}
      {screen === 'modes' && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col justify-center overflow-y-auto bg-[#040714]/88 p-4 sm:p-8">
          <div className="mx-auto w-full max-w-4xl">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold tracking-widest text-amber-300 uppercase">
                  Choose Format
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-wide text-white uppercase sm:text-5xl">
                  Game Modes
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="flex h-10 items-center gap-1.5 border border-white/20 bg-[#080d1d]/90 px-4 text-xs font-semibold tracking-wider text-slate-200 uppercase hover:border-white/40 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modeCards.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => pickMode(m.id)}
                    className="flex flex-col items-start justify-between border border-white/15 bg-[#0a1126]/92 p-5 text-left transition-colors hover:border-amber-400 hover:bg-[#111c3a] focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <Icon className="h-6 w-6 text-amber-400" />
                    <div className="mt-5">
                      <div className="font-display text-2xl font-extrabold tracking-wide text-white uppercase">
                        {m.label}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">{m.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TOURNAMENT / WORLD CUP / CAREER PROGRESSION ---------------- */}
      {screen === 'bracket' && campaign && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#040714]/90 p-5">
          <div className="w-full max-w-3xl border border-white/15 bg-[#080e22]/96 p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs font-semibold tracking-widest text-amber-300 uppercase">
                  Stage {campaign.stageIndex + 1} of {campaign.totalStages}
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-wide text-white uppercase sm:text-4xl">
                  {campaign.mode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('modes')}
                className="border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200 uppercase hover:border-white/40"
              >
                Exit
              </button>
            </div>

            <div className="my-6 space-y-3">
              {campaign.opponents.map((oppId, idx) => {
                const opp = getFighterById(oppId);
                const arena = getArenaById(campaign.arenas[idx]);
                const cleared = idx < campaign.stageIndex;
                const current = idx === campaign.stageIndex;
                return (
                  <div
                    key={`${oppId}-${idx}`}
                    className={`flex items-center justify-between gap-4 border p-4 ${
                      current
                        ? 'border-amber-400 bg-amber-400/10'
                        : cleared
                          ? 'border-emerald-500/40 bg-emerald-950/30 opacity-80'
                          : 'border-white/10 bg-[#050916]/70 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-display tabular-nums text-2xl font-extrabold text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="font-display text-xl font-extrabold tracking-wide text-white uppercase">
                          {getFighterById(campaign.playerHeroId).name} vs {opp.name}
                        </div>
                        <div className="text-xs text-slate-300">
                          {arena.name} · {opp.title}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold tracking-wider uppercase ${
                        cleared ? 'text-emerald-400' : current ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {cleared ? 'Cleared' : current ? 'Next Match' : 'Locked'}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLaunchCampaignStage}
              className="flex h-13 w-full items-center justify-center gap-2 bg-amber-400 font-display text-xl font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
            >
              <Play className="h-5 w-5 fill-current" />
              Fight Stage {campaign.stageIndex + 1}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- PAUSE OVERLAY ---------------- */}
      {screen === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#040714]/82 p-5">
          <div className="w-full max-w-sm border border-white/15 bg-[#080e22]/96 p-6 text-center">
            <h2 className="font-display text-4xl font-extrabold tracking-wide text-white uppercase">
              Paused
            </h2>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="h-12 w-full bg-amber-400 font-display text-lg font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
              >
                Resume Match
              </button>
              <button
                type="button"
                onClick={handleRematch}
                className="h-11 w-full border border-white/20 bg-white/5 text-xs font-bold tracking-wider text-white uppercase hover:border-white/40"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="h-11 w-full border border-white/15 text-xs font-bold tracking-wider text-slate-300 uppercase hover:text-white"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- RESULT SCREEN ---------------- */}
      {screen === 'result' && result && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-end bg-gradient-to-t from-[#040714]/96 via-[#040714]/60 to-transparent p-5 sm:pb-12">
          <div className="w-full max-w-lg border border-white/15 bg-[#080e22]/94 p-6 text-center sm:p-8">
            <div className="text-xs font-semibold tracking-widest text-amber-300 uppercase">
              {result.championCrowned ? 'Champion Crowned' : result.mode}
            </div>
            <h2
              className={`font-display mt-1 text-5xl leading-none font-extrabold tracking-wide uppercase italic sm:text-6xl ${
                result.won || result.isMultiplayer ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {result.isMultiplayer
                ? `${result.winnerName} Wins`
                : result.championCrowned
                  ? 'Champion!'
                  : result.won
                    ? 'Victory!'
                    : 'Defeat'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {result.koFinish ? 'Knockout finish' : 'Won on decision'} · {result.winnerName} defeated {result.loserName}
            </p>

            {/* Unboxed match stats strip */}
            <div className="my-5 grid grid-cols-4 gap-2 border-y border-white/10 py-3.5 tabular-nums">
              <div>
                <div className="font-display text-2xl font-extrabold text-white">
                  {result.score.toLocaleString()}
                </div>
                <div className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                  Score
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold text-amber-300">
                  {result.maxCombo}x
                </div>
                <div className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                  Max Combo
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold text-sky-300">
                  {result.damageDealt}
                </div>
                <div className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                  Damage
                </div>
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold text-emerald-400">
                  +{result.xpEarned}
                </div>
                <div className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                  XP
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {campaign && result.won && !result.championCrowned ? (
                <button
                  type="button"
                  onClick={handleAdvanceCampaign}
                  className="flex h-13 w-full items-center justify-center gap-2 bg-amber-400 font-display text-xl font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
                >
                  Next Stage
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="flex h-13 w-full items-center justify-center gap-2 bg-amber-400 font-display text-xl font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
                >
                  <RotateCcw className="h-5 w-5" />
                  Rematch
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('heroes')}
                  className="h-11 border border-white/20 bg-white/5 text-xs font-bold tracking-wider text-white uppercase hover:border-white/40"
                >
                  Change Fighter
                </button>
                <button
                  type="button"
                  onClick={() => navigate('menu')}
                  className="h-11 border border-white/15 text-xs font-bold tracking-wider text-slate-300 uppercase hover:text-white"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- SETTINGS ---------------- */}
      {screen === 'settings' && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#040714]/90 p-5">
          <div className="w-full max-w-md border border-white/15 bg-[#080e22]/96 p-6 sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-3xl font-extrabold tracking-wide text-white uppercase">
                Settings
              </h2>
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="flex h-9 items-center gap-1 border border-white/20 px-3 text-xs font-semibold text-slate-200 uppercase hover:border-white/40"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            </div>

            <div className="space-y-5">
              {/* AI Difficulty */}
              <div>
                <div className="mb-2 text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  AI Difficulty
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['ROOKIE', 'PRO', 'LEGEND'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        sound.playUiClick();
                        applySettings({ ...settings, difficulty: d });
                      }}
                      className={`h-10 border text-xs font-bold tracking-wider uppercase transition-colors ${
                        settings.difficulty === d
                          ? 'border-amber-400 bg-amber-400 text-slate-950'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/35'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Touch Controls */}
              <div>
                <div className="mb-2 text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  On-Screen Touch Controls
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'on', 'off'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        sound.playUiClick();
                        applySettings({ ...settings, touchControls: val });
                      }}
                      className={`h-10 border text-xs font-bold tracking-wider uppercase transition-colors ${
                        settings.touchControls === val
                          ? 'border-sky-400 bg-sky-400 text-slate-950'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/35'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="flex h-11 w-full items-center justify-between border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white uppercase"
                >
                  <span>Sound Effects</span>
                  <span className={settings.muted ? 'text-slate-400' : 'text-emerald-400'}>
                    {settings.muted ? 'Muted' : 'On'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playUiClick();
                    applySettings({ ...settings, cameraShake: !settings.cameraShake });
                  }}
                  className="flex h-11 w-full items-center justify-between border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white uppercase"
                >
                  <span>Camera Shake</span>
                  <span className={settings.cameraShake ? 'text-emerald-400' : 'text-slate-400'}>
                    {settings.cameraShake ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              <div className="border-t border-white/10 pt-4">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-300 tabular-nums">
                  <span>Career Rank · {rank.label} (Lv {rank.level})</span>
                  <span>{career.xp} XP</span>
                </div>
                <div className="h-1.5 w-full bg-white/10">
                  <div className="h-full bg-amber-400" style={{ width: `${rank.progress}%` }} />
                </div>
                <button
                  type="button"
                  onClick={handleResetCareer}
                  className="mt-4 w-full border border-red-500/35 py-2.5 text-xs font-semibold tracking-wider text-red-300 uppercase hover:bg-red-950/40"
                >
                  Reset Career Stats
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
