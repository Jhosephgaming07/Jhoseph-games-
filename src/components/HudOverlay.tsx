import { useRef, useState } from 'react';
import {
  Cpu,
  Pause,
  Rocket,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { EXES, MAPS, SURVIVORS } from '../game/constants';
import type { AbilityConfig, AbilitySlot, HudSnapshot } from '../types/game';
import { SurvivorAvatar } from './SurvivorAvatar';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onTriggerAbility: (slot: AbilitySlot) => void;
  onVirtualMove: (x: number, y: number) => void;
}

function formatTimer(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function getAbilityIcon(kind: AbilityConfig['kind'], large = false) {
  const cls = large ? 'h-6 w-6' : 'h-5 w-5';
  switch (kind) {
    case 'dash_attack':
    case 'laser_beam':
    case 'heavy_punch':
    case 'hammer_swing':
    case 'hammer_throw':
      return <Swords className={cls} />;
    case 'jetpack_charge':
      return <Rocket className={cls} />;
    case 'badnik_turret':
      return <Cpu className={cls} />;
    case 'speed_boost':
    case 'flight':
      return <Wind className={cls} />;
    case 'counter_shield':
    case 'guard_stance':
    case 'eggman_shield':
    case 'heal_beacon':
    case 'seismic_slam':
      return <Shield className={cls} />;
    case 'tarot_card':
      return <Sparkles className={cls} />;
    case 'dodge_roll':
    default:
      return <Zap className={cls} />;
  }
}

export function HudOverlay({
  hud,
  muted,
  onToggleMute,
  onPause,
  onTriggerAbility,
  onVirtualMove,
}: HudOverlayProps) {
  const arch = SURVIVORS[hud.survivorId];
  const exeArch = EXES[hud.exeId ?? 'x2011'];
  const mapCfg = MAPS[hud.mapId ?? 'green_hill'];
  const survPct = Math.max(0, Math.min(100, (hud.survivorHp / hud.survivorMaxHp) * 100));
  const exePct = Math.max(0, Math.min(100, (hud.exeHp / hud.exeMaxHp) * 100));
  const dangerClose = hud.exeDistance < 210 && hud.exePhase !== 'STUNNED';

  // Multi-touch isolated Analog Virtual Joystick
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const maxRadius = 42;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxRadius) {
      dx = (dx / d) * maxRadius;
      dy = (dy / d) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onVirtualMove(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onVirtualMove(0, 0);
  };

  const renderAbilityButton = (
    slot: AbilitySlot,
    sizeClass: string,
    isPrimary = false
  ) => {
    const cfg = arch.abilities[slot];
    const rt = hud.abilities[slot];
    const onCooldown = rt.cooldownRemaining > 0;
    const isActive = rt.activeRemaining > 0;
    const cdPct = onCooldown
      ? Math.min(100, (rt.cooldownRemaining / cfg.cooldown) * 100)
      : 0;

    return (
      <div key={slot} className="flex flex-col items-center gap-0.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!onCooldown) {
              onTriggerAbility(slot);
            }
          }}
          disabled={onCooldown}
          aria-label={cfg.name}
          className={`relative flex touch-none select-none items-center justify-center overflow-hidden rounded-full border-2 shadow-xl transition-transform active:scale-90 cursor-pointer disabled:cursor-not-allowed ${sizeClass} ${
            isActive
              ? 'border-amber-400 bg-[#1B253B]'
              : onCooldown
              ? 'border-white/15 bg-[#0A0F1A]/90 opacity-85'
              : 'border-white/35 bg-[#11192A]/95 active:border-blue-400'
          }`}
        >
          {onCooldown && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/85"
              style={{ height: `${cdPct}%` }}
            />
          )}

          <div className="relative z-10 flex flex-col items-center justify-center leading-none">
            {onCooldown ? (
              <span className="font-mono-tabular text-sm font-bold text-amber-400">
                {rt.cooldownRemaining.toFixed(1)}s
              </span>
            ) : (
              <span style={{ color: cfg.accentHex }}>
                {getAbilityIcon(cfg.kind, isPrimary)}
              </span>
            )}
            <span className="mt-0.5 hidden font-mono-tabular text-[9px] font-bold text-slate-300 sm:inline">
              {slot === 'space' ? 'ESP' : cfg.keyLabel}
            </span>
          </div>
        </button>
        <span className="max-w-[74px] truncate text-[10px] font-semibold text-slate-100 drop-shadow">
          {cfg.shortName}
        </span>
      </div>
    );
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between touch-none select-none"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle proximity crimson vignette */}
      {dangerClose && (
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            boxShadow: 'inset 0 0 85px 14px rgba(220, 38, 38, 0.42)',
          }}
        />
      )}

      {/* COMPACT TOP BAR (Leaves 88%+ of the screen completely open) */}
      <div className="mx-auto flex w-full max-w-[640px] items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0A0F1A]/90 px-2.5 py-1.5 shadow-lg">
        {/* Survivor Bar */}
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2">
          <SurvivorAvatar
            id={hud.survivorId}
            alt={arch.name}
            className="h-8 w-8 rounded-md border border-white/15 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
              <span className="font-display font-bold text-white truncate">
                {arch.name}
              </span>
              <span className="font-mono-tabular font-semibold text-emerald-400 whitespace-nowrap shrink-0">
                {hud.survivorHp}/{hud.survivorMaxHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${survPct}%`,
                  backgroundColor:
                    survPct <= 28
                      ? '#EF4444'
                      : survPct <= 60
                      ? '#F59E0B'
                      : '#10B981',
                }}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[10px] leading-none text-slate-400">
              <span className="font-mono-tabular text-amber-300">
                Anillos: {hud.survivorRings}
              </span>
              {hud.isFlying && <span className="text-sky-300">Volando</span>}
              {hud.isGuarding && <span className="text-amber-300">Guardia</span>}
            </div>
          </div>
        </div>

        {/* Center Clock */}
        <div className="flex shrink-0 flex-col items-center border-x border-white/10 px-2.5 text-center">
          <span
            className={`font-mono-tabular text-base font-bold leading-none ${
              hud.lmsTimeRemaining <= 18
                ? 'text-amber-400'
                : hud.exeIsFrenzy
                ? 'text-red-400'
                : 'text-white'
            }`}
          >
            {formatTimer(hud.lmsTimeRemaining)}
          </span>
          <span className="mt-0.5 max-w-[78px] truncate text-[10px] leading-none text-slate-400">
            {hud.escapePortalActive ? '¡Portal!' : mapCfg.name}
          </span>
        </div>

        {/* Executioner Bar */}
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
              <span className="font-display font-bold text-red-400 truncate">
                {exeArch.name}
              </span>
              <span className="font-mono-tabular font-semibold text-red-300 whitespace-nowrap shrink-0">
                {hud.exeHp}/{hud.exeMaxHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-red-700 to-red-500 transition-all duration-150"
                style={{ width: `${exePct}%` }}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[10px] leading-none text-slate-400">
              <span className="font-mono-tabular">{hud.exeDistance}m</span>
              <span>
                {hud.exePhase === 'STUNNED'
                  ? 'Aturdido'
                  : hud.exeIsFrenzy
                  ? 'Frenesí'
                  : 'Cazando'}
              </span>
            </div>
          </div>
          <SurvivorAvatar
            id={exeArch.id}
            alt={exeArch.name}
            className="hidden h-8 w-8 rounded-md border border-red-700/50 shrink-0 sm:block"
          />
          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onToggleMute();
              }}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="flex h-7 w-7 items-center justify-center rounded bg-white/10 text-slate-200 active:bg-white/20 cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPause();
              }}
              aria-label="Pausar"
              className="flex h-7 w-7 items-center justify-center rounded bg-white/10 text-slate-200 active:bg-white/20 cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER BRIEF ANNOUNCEMENT */}
      {hud.announcement && (
        <div className="mx-auto rounded-md border border-white/15 bg-[#0A0F1A]/85 px-3.5 py-1 text-center">
          <span className="font-display text-xs font-bold tracking-wide text-amber-300 sm:text-sm">
            {hud.announcement}
          </span>
        </div>
      )}

      {/* BOTTOM MOBILE-FIRST MULTI-TOUCH CONTROLS */}
      <div className="flex items-end justify-between gap-2 px-1 pb-1 sm:px-3">
        {/* Left Thumb: Generous Hitbox Multi-Touch Analog Joystick */}
        <div
          ref={stickBaseRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (activePointerIdRef.current !== null) return;
            activePointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            setStickActive(true);
            updateStickFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerIdRef.current === e.pointerId) {
              updateStickFromPointer(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (activePointerIdRef.current === e.pointerId) {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              resetStick();
            }
          }}
          onPointerCancel={(e) => {
            if (activePointerIdRef.current === e.pointerId) {
              resetStick();
            }
          }}
          aria-label="Joystick táctil"
          className="pointer-events-auto relative flex h-36 w-36 touch-none items-center justify-center sm:h-40 sm:w-40"
        >
          <div
            className={`flex h-28 w-28 items-center justify-center rounded-full border-2 shadow-xl transition-colors ${
              stickActive
                ? 'border-blue-400/80 bg-[#0B1222]/80'
                : 'border-white/25 bg-[#0B101D]/65'
            }`}
          >
            <div className="pointer-events-none absolute h-16 w-16 rounded-full border border-white/10" />
            <div
              className={`pointer-events-none h-12 w-12 rounded-full border-2 shadow-lg ${
                stickActive
                  ? 'border-sky-300 bg-blue-500/95'
                  : 'border-blue-400/80 bg-blue-600/80'
              }`}
              style={{
                transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              }}
            />
          </div>
        </div>

        {/* Right Thumb: Mobile Thumb-Arc Ability Cluster */}
        <div className="pointer-events-auto relative flex items-end gap-2.5 sm:gap-3.5">
          {/* Arc layout: Q on left-bottom, E & R arcing above, huge Esquive anchor on right-bottom */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-end gap-2.5 pr-1">
              {renderAbilityButton('e', 'h-[60px] w-[60px] sm:h-[64px] sm:w-[64px]')}
              {renderAbilityButton('r', 'h-[60px] w-[60px] sm:h-[64px] sm:w-[64px]')}
            </div>
            <div className="flex items-end gap-3">
              {renderAbilityButton('q', 'h-[64px] w-[64px] sm:h-[68px] sm:w-[68px]')}
              {renderAbilityButton(
                'space',
                'h-[76px] w-[76px] sm:h-[80px] sm:w-[80px]',
                true
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
