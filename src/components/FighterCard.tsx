import type { FighterProfile } from '../game/types';

interface FighterCardProps {
  fighter: FighterProfile;
  selected: boolean;
  onSelect: () => void;
}

function CrestGlyph({ fighter }: { fighter: FighterProfile }) {
  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden="true">
      <polygon
        points="18,2 33,11 33,25 18,34 3,25 3,11"
        fill={fighter.uiHex}
        fillOpacity="0.28"
        stroke={fighter.accentHex}
        strokeWidth="2"
      />
      {fighter.crest === 'lightning' && (
        <path d="M20 7 L11 19 H17 L15 29 L25 16 H19 Z" fill={fighter.accentHex} />
      )}
      {fighter.crest === 'shield' && (
        <path d="M18 8 L27 12 V19 C27 24 22 27 18 29 C14 27 9 24 9 19 V12 Z" fill={fighter.accentHex} />
      )}
      {fighter.crest === 'visor' && (
        <path d="M8 15 L18 11 L28 15 L25 22 L18 19 L11 22 Z" fill={fighter.accentHex} />
      )}
      {fighter.crest === 'mane' && (
        <polygon
          points="18,6 22,13 30,13 24,18 27,26 18,22 9,26 12,18 6,13 14,13"
          fill={fighter.accentHex}
        />
      )}
      {(fighter.crest === 'horns' || fighter.crest === 'fang' || fighter.crest === 'spikes' || fighter.crest === 'crown') && (
        <path d="M10 24 L11 11 L18 17 L25 11 L26 24 Z" fill={fighter.accentHex} />
      )}
    </svg>
  );
}

export function FighterCard({ fighter, selected, onSelect }: FighterCardProps) {
  const powerPct = Math.min(100, Math.round((fighter.power / 16) * 100));
  const speedPct = Math.min(100, Math.round((fighter.speed / 1.3) * 100));
  const defPct = Math.min(100, Math.round((fighter.defense / 1.3) * 100));

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex w-full flex-col gap-2.5 border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
        selected
          ? 'border-amber-400 bg-[#131d36]/95'
          : 'border-white/15 bg-[#080d1d]/85 hover:border-white/35 hover:bg-[#0f172d]/90'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <CrestGlyph fighter={fighter} />
        <div className="min-w-0">
          <div className="font-display truncate text-lg leading-none font-extrabold tracking-wide text-white uppercase">
            {fighter.name}
          </div>
          <div className="mt-0.5 truncate text-[11px] font-medium text-slate-300">
            {fighter.title}
          </div>
        </div>
      </div>

      <div className="space-y-1.5 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
        <div className="flex items-center gap-2">
          <span className="w-8">PWR</span>
          <div className="h-1.5 flex-1 bg-white/10">
            <div className="h-full" style={{ width: `${powerPct}%`, backgroundColor: fighter.accentHex }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-8">SPD</span>
          <div className="h-1.5 flex-1 bg-white/10">
            <div className="h-full bg-sky-400" style={{ width: `${speedPct}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-8">DEF</span>
          <div className="h-1.5 flex-1 bg-white/10">
            <div className="h-full bg-emerald-400" style={{ width: `${defPct}%` }} />
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 pt-1.5 text-[11px] font-medium text-amber-300/90">
        Special · {fighter.specialName}
      </div>
    </button>
  );
}
