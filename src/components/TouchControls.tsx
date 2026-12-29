import { useRef, useState } from 'react';
import { ArrowUp, Shield, Swords, Zap } from 'lucide-react';

interface TouchControlsProps {
  specialReady: boolean;
  onMove: (x: number) => void;
  onBlock: (blocking: boolean) => void;
  onJump: () => void;
  onAttack: (heavy: boolean) => void;
  onDash: () => void;
  onSpecial: () => void;
}

export function TouchControls({
  specialReady,
  onMove,
  onBlock,
  onJump,
  onAttack,
  onDash,
  onSpecial,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knobX, setKnobX] = useState(0);

  const handlePadPointer = (clientX: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxOffset = rect.width * 0.34;
    const dx = clientX - (rect.left + rect.width / 2);
    const clamped = Math.max(-maxOffset, Math.min(maxOffset, dx));
    setKnobX(clamped);
    onMove(clamped / maxOffset);
  };

  const resetPad = () => {
    setKnobX(0);
    onMove(0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 sm:px-6 sm:pb-5">
      {/* Left Virtual Stick */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <div
          ref={padRef}
          className="touch-action-none relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-white/25 bg-[#070b18]/78 sm:h-28 sm:w-28"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePadPointer(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') {
              handlePadPointer(e.clientX);
            }
          }}
          onPointerUp={resetPad}
          onPointerCancel={resetPad}
        >
          <div
            className="h-11 w-11 rounded-full border border-white/50 bg-white/85 shadow-lg transition-transform duration-75"
            style={{ transform: `translateX(${knobX}px)` }}
          />
        </div>
        <button
          type="button"
          onPointerDown={onDash}
          aria-label="Dash"
          className="touch-action-none flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#0f172a]/85 text-[11px] font-extrabold tracking-wide text-sky-300 uppercase active:scale-95"
        >
          Dash
        </button>
      </div>

      {/* Right Combat Action Cluster */}
      <div className="pointer-events-auto flex items-end gap-2">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onPointerDown={onJump}
            aria-label="Jump"
            className="touch-action-none flex h-12 w-12 items-center justify-center rounded-full border border-sky-300/45 bg-sky-600/88 text-white active:scale-92 sm:h-14 sm:w-14"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => onBlock(true)}
            onPointerUp={() => onBlock(false)}
            onPointerLeave={() => onBlock(false)}
            onPointerCancel={() => onBlock(false)}
            aria-label="Block"
            className="touch-action-none flex h-12 w-12 items-center justify-center rounded-full border border-indigo-300/45 bg-indigo-600/88 text-white active:scale-92 sm:h-14 sm:w-14"
          >
            <Shield className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onAttack(true)}
            aria-label="Heavy Kick"
            className="touch-action-none flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/50 bg-orange-600/90 text-[11px] font-extrabold text-white uppercase active:scale-92 sm:h-14 sm:w-14"
          >
            Kick
          </button>
          <button
            type="button"
            onPointerDown={() => onAttack(false)}
            aria-label="Attack"
            className="touch-action-none flex h-14 w-14 items-center justify-center rounded-full border-2 border-red-200/60 bg-red-600/92 text-white active:scale-92 sm:h-16 sm:w-16"
          >
            <Swords className="h-6 w-6" />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={onSpecial}
          aria-label="Special Power"
          className={`touch-action-none flex h-16 w-16 items-center justify-center rounded-full border-2 text-black transition-transform active:scale-92 sm:h-[70px] sm:w-[70px] ${
            specialReady
              ? 'border-amber-200 bg-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.65)]'
              : 'border-white/25 bg-[#1e293b]/85 text-slate-400'
          }`}
        >
          <Zap className="h-7 w-7" />
        </button>
      </div>
    </div>
  );
}
