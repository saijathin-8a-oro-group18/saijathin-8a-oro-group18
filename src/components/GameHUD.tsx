import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { CareerStats, MatchHUDState } from '../game/types';

interface GameHUDProps {
  hud: MatchHUDState;
  career: CareerStats;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export function GameHUD({ hud, career, muted, onPause, onToggleMute }: GameHUDProps) {
  const p1Pct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p1SpecialReady = hud.p1.special >= 70;
  const p2SpecialReady = hud.p2.special >= 70;
  const winsNeeded = Math.ceil(hud.maxRounds / 2);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Subtle hit impact flash vignette */}
      {hud.hitVignetteId > 0 && (
        <div
          key={`vignette-${hud.hitVignetteId}`}
          className="animate-hit-vignette pointer-events-none fixed inset-0"
          style={{
            boxShadow: `inset 0 0 90px ${hud.hitVignetteColor}`,
          }}
        />
      )}

      {/* Top Broadcast Bar */}
      <header className="w-full px-3 pt-2.5 sm:px-6 sm:pt-4">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-start justify-between gap-2 sm:gap-5">
            {/* P1 Health Side */}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="font-display truncate text-base font-extrabold tracking-wide text-white uppercase sm:text-2xl"
                    style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
                  >
                    {hud.p1.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1" aria-label={`P1 rounds won: ${hud.p1.roundsWon}`}>
                    {Array.from({ length: winsNeeded }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-2.5 rotate-45 border border-amber-300/70 transition-colors"
                        style={{
                          backgroundColor: idx < hud.p1.roundsWon ? '#F59E0B' : 'rgba(15,23,42,0.75)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <span className="font-display tabular-nums text-sm font-bold text-slate-200 sm:text-lg">
                  {Math.ceil(hud.p1.hp)}
                </span>
              </div>

              {/* Health Track */}
              <div className="h-3.5 w-full overflow-hidden border border-white/25 bg-[#0a1020]/90 sm:h-4">
                <div
                  className="h-full transition-transform duration-150 ease-out"
                  style={{
                    transform: `scaleX(${p1Pct / 100})`,
                    transformOrigin: 'left center',
                    background:
                      p1Pct < 25
                        ? 'linear-gradient(90deg, #dc2626, #f97316)'
                        : `linear-gradient(90deg, ${hud.p1.uiHex}, #38bdf8)`,
                  }}
                />
              </div>

              {/* P1 Special Meter */}
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden bg-[#0a1020]/85">
                  <div
                    className="h-full transition-transform duration-100"
                    style={{
                      transform: `scaleX(${hud.p1.special / 100})`,
                      transformOrigin: 'left center',
                      background: p1SpecialReady
                        ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                        : 'linear-gradient(90deg, #0284c7, #38bdf8)',
                    }}
                  />
                </div>
                <span
                  className={`font-display shrink-0 text-[11px] font-bold tracking-wider uppercase sm:text-xs ${
                    p1SpecialReady ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {p1SpecialReady ? 'Special Ready' : `${Math.round(hud.p1.special)}%`}
                </span>
              </div>
            </div>

            {/* Center Timer Block */}
            <div className="flex shrink-0 flex-col items-center px-1 sm:px-3">
              <div
                className="flex h-11 min-w-[54px] items-center justify-center border border-amber-400/60 bg-[#070b18]/92 px-2 sm:h-14 sm:min-w-[74px]"
                style={{ boxShadow: '0 6px 24px rgba(0,0,0,0.55)' }}
              >
                <span
                  className={`font-display tabular-nums text-2xl leading-none font-extrabold sm:text-4xl ${
                    hud.timeLeft <= 10 && hud.mode !== 'PRACTICE MODE' ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {hud.mode === 'PRACTICE MODE' ? '∞' : String(hud.timeLeft).padStart(2, '0')}
                </span>
              </div>
              <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-300 uppercase sm:text-xs">
                {hud.mode === 'PRACTICE MODE' ? 'Free' : `R${hud.round}/${hud.maxRounds}`}
              </span>
            </div>

            {/* P2 Health Side */}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="font-display tabular-nums text-sm font-bold text-slate-200 sm:text-lg">
                  {Math.ceil(hud.p2.hp)}
                </span>
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex shrink-0 items-center gap-1" aria-label={`P2 rounds won: ${hud.p2.roundsWon}`}>
                    {Array.from({ length: winsNeeded }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-2.5 w-2.5 rotate-45 border border-red-400/70 transition-colors"
                        style={{
                          backgroundColor: idx < hud.p2.roundsWon ? '#EF4444' : 'rgba(15,23,42,0.75)',
                        }}
                      />
                    ))}
                  </div>
                  <span
                    className="font-display truncate text-base font-extrabold tracking-wide text-white uppercase sm:text-2xl"
                    style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
                  >
                    {hud.p2.name}
                  </span>
                </div>
              </div>

              {/* Health Track (drains from left toward right for mirrored symmetry) */}
              <div className="h-3.5 w-full overflow-hidden border border-white/25 bg-[#0a1020]/90 sm:h-4">
                <div
                  className="h-full transition-transform duration-150 ease-out"
                  style={{
                    transform: `scaleX(${p2Pct / 100})`,
                    transformOrigin: 'right center',
                    background: `linear-gradient(270deg, ${hud.p2.uiHex}, #f97316)`,
                  }}
                />
              </div>

              {/* P2 Special Meter */}
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`font-display shrink-0 text-[11px] font-bold tracking-wider uppercase sm:text-xs ${
                    p2SpecialReady ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {p2SpecialReady ? 'Ready' : `${Math.round(hud.p2.special)}%`}
                </span>
                <div className="h-1.5 flex-1 overflow-hidden bg-[#0a1020]/85">
                  <div
                    className="h-full transition-transform duration-100"
                    style={{
                      transform: `scaleX(${hud.p2.special / 100})`,
                      transformOrigin: 'right center',
                      background: p2SpecialReady
                        ? 'linear-gradient(270deg, #f59e0b, #fde047)'
                        : 'linear-gradient(270deg, #dc2626, #f97316)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Unboxed Broadcast Meta Strip + Utility Controls */}
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-slate-200/90 sm:text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
              <span>{hud.stageLabel}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Score {hud.score.toLocaleString()}</span>
              {hud.mode !== 'MULTIPLAYER' && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>
                    Record {career.wins}–{career.losses}
                  </span>
                </>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-8 w-8 items-center justify-center border border-white/15 bg-[#070b18]/85 text-slate-200 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause match"
                className="flex h-8 items-center gap-1 border border-white/15 bg-[#070b18]/85 px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Combo Counter Popup */}
      {hud.combo >= 2 && (
        <div
          key={`combo-${hud.comboId}`}
          className="animate-combo-pop pointer-events-none fixed top-24 left-1/2 z-20 text-center sm:top-28"
        >
          <div
            className="font-display text-4xl font-extrabold tracking-wide text-amber-300 italic sm:text-5xl"
            style={{ textShadow: '0 4px 20px rgba(245,158,11,0.55), 0 2px 6px rgba(0,0,0,0.9)' }}
          >
            {hud.combo} HIT
          </div>
          <div className="font-display -mt-1 text-sm font-bold tracking-widest text-white uppercase">
            {hud.comboOwner === 'p1' ? hud.p1.name : hud.p2.name} Combo
          </div>
        </div>
      )}

      {/* Center Stamp Banner (ROUND 1 / FIGHT! / K.O.! / SPECIAL!) */}
      {hud.banner && (
        <div
          key={`banner-${hud.banner.id}`}
          className="animate-ko-stamp pointer-events-none fixed top-[42%] left-1/2 z-20 text-center whitespace-nowrap"
        >
          <div
            className={`font-display text-5xl font-extrabold tracking-wider uppercase italic sm:text-8xl ${
              hud.banner.kind === 'ko'
                ? 'text-red-500'
                : hud.banner.kind === 'special'
                  ? 'text-sky-300'
                  : 'text-amber-300'
            }`}
            style={{
              textShadow:
                hud.banner.kind === 'ko'
                  ? '0 0 40px rgba(239,68,68,0.65), 0 6px 14px rgba(0,0,0,0.95)'
                  : '0 0 32px rgba(245,158,11,0.5), 0 6px 14px rgba(0,0,0,0.95)',
            }}
          >
            {hud.banner.text}
          </div>
        </div>
      )}

      {/* Callout Toast */}
      {hud.callout && (
        <div
          key={`callout-${hud.callout.id}`}
          className="animate-callout-in pointer-events-none fixed bottom-24 left-1/2 z-20 whitespace-nowrap sm:bottom-16"
        >
          <span
            className={`font-display text-lg font-extrabold tracking-wider uppercase sm:text-xl ${
              hud.callout.tone === 'gold'
                ? 'text-amber-300'
                : hud.callout.tone === 'hero'
                  ? 'text-sky-300'
                  : hud.callout.tone === 'villain'
                    ? 'text-red-400'
                    : 'text-white'
            }`}
            style={{ textShadow: '0 2px 12px rgba(0,0,0,0.95)' }}
          >
            {hud.callout.text}
          </span>
        </div>
      )}

      {/* Quiet bottom keyboard legend (desktop) */}
      <div className="hidden justify-center pb-3 sm:flex">
        <div className="bg-[#050816]/75 px-4 py-1 text-[11px] font-medium tracking-wide text-slate-300">
          {hud.mode === 'MULTIPLAYER' ? (
            <span>
              P1: A/D Move · W Jump · S Block · F Strike · G Kick · R Special &nbsp;&nbsp;|&nbsp;&nbsp; P2: ←/→ Move · ↑ Jump · ↓ Block · J Strike · K Kick · L Special
            </span>
          ) : (
            <span>
              A/D or ←/→ Move · W/↑ Jump · Shift Dash · ↓/B Block · Space/J Strike · K Kick · S/E Special
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
