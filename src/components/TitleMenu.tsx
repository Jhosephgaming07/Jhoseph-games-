import { Cpu, Rocket, Shield, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import {
  ABILITY_SLOTS,
  DIFFICULTIES,
  EXES,
  EXE_ORDER,
  GENERATED_ASSETS,
  MAP_ORDER,
  MAPS,
  SURVIVOR_ORDER,
  SURVIVORS,
} from '../game/constants';
import type {
  AbilityConfig,
  Difficulty,
  ExeId,
  LocalRecords,
  MapId,
  SurvivorId,
} from '../types/game';
import { SurvivorAvatar } from './SurvivorAvatar';

interface TitleMenuProps {
  selectedSurvivor: SurvivorId;
  onSelectSurvivor: (id: SurvivorId) => void;
  selectedExe: ExeId;
  onSelectExe: (id: ExeId) => void;
  selectedMap: MapId;
  onSelectMap: (id: MapId) => void;
  difficulty: Difficulty;
  onSelectDifficulty: (diff: Difficulty) => void;
  records: LocalRecords;
  onStartGame: () => void;
}

function formatBestTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getAbilityIcon(kind: AbilityConfig['kind']) {
  switch (kind) {
    case 'dash_attack':
    case 'laser_beam':
    case 'heavy_punch':
    case 'hammer_swing':
    case 'hammer_throw':
      return <Swords className="h-4 w-4 shrink-0" />;
    case 'jetpack_charge':
      return <Rocket className="h-4 w-4 shrink-0" />;
    case 'badnik_turret':
      return <Cpu className="h-4 w-4 shrink-0" />;
    case 'speed_boost':
    case 'flight':
      return <Wind className="h-4 w-4 shrink-0" />;
    case 'counter_shield':
    case 'guard_stance':
    case 'eggman_shield':
    case 'heal_beacon':
    case 'seismic_slam':
      return <Shield className="h-4 w-4 shrink-0" />;
    case 'tarot_card':
      return <Sparkles className="h-4 w-4 shrink-0" />;
    case 'dodge_roll':
    default:
      return <Zap className="h-4 w-4 shrink-0" />;
  }
}

export function TitleMenu({
  selectedSurvivor,
  onSelectSurvivor,
  selectedExe,
  onSelectExe,
  selectedMap,
  onSelectMap,
  difficulty,
  onSelectDifficulty,
  records,
  onStartGame,
}: TitleMenuProps) {
  const activeArch = SURVIVORS[selectedSurvivor];
  const activeExe = EXES[selectedExe];
  const activeMap = MAPS[selectedMap];
  const diffCfg = DIFFICULTIES[difficulty];
  const activeExeHp = Math.round(diffCfg.exeMaxHp * activeExe.hpMultiplier);
  const activeExeDamage = Math.round(diffCfg.slashDamage * activeExe.damageMultiplier);

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-y-auto overscroll-y-contain touch-pan-y bg-[#080B12] text-slate-100">
      {/* Background illustration with measured dark scrim */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <img
          src={GENERATED_ASSETS.arenaBackdrop}
          alt="Zona Colina Verde Corrupta"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#080B12]/90 via-[#080B12]/75 to-[#080B12]" />
      </div>

      {/* Top Header Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6 lg:px-10">
        <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 sm:text-lg">
          Sonic vs Sonic.exe
        </span>

        <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 whitespace-nowrap">
          <span>Modo Último Superviviente (LMS)</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Victorias: {records.wins}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Mejor tiempo: {formatBestTime(records.bestSurvivalSeconds)}
          </span>
        </div>

        <button
          type="button"
          onClick={onStartGame}
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 whitespace-nowrap shrink-0 cursor-pointer sm:px-5 sm:py-2.5 sm:text-sm"
        >
          Jugar ({activeArch.name})
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-4 px-4 py-4 pb-8 sm:gap-6 sm:px-6 sm:py-6 lg:justify-center lg:px-10">
        {/* Compact Intro Headline + Adversary Strip */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium tracking-wide text-red-400 sm:text-xs">
              Outcome Memories 3D · Supervivencia 1 vs 1
              <span className="ml-2 text-slate-400 md:hidden font-mono-tabular">
                · Vic: {records.wins}
              </span>
            </p>
            <h1 className="font-display mt-0.5 text-xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl [text-wrap:balance]">
              Elige a tu superviviente y sobrevive al LMS
            </h1>
          </div>

          {/* Active Adversary Summary */}
          <div className="flex items-center gap-3 rounded-xl border border-red-900/50 bg-[#130C12]/90 px-3 py-2 shrink-0 sm:px-4 sm:py-2.5">
            <SurvivorAvatar
              id={activeExe.id}
              alt={activeExe.name}
              className="h-10 w-10 rounded-lg border border-red-700/60 shrink-0 sm:h-12 sm:w-12"
            />
            <div className="text-xs">
              <div className="font-display text-xs font-bold text-red-400 sm:text-sm">
                Ejecutor: {activeExe.name}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300 font-mono-tabular sm:text-xs">
                Salud: {activeExeHp} HP · Daño: {activeExeDamage}
              </div>
            </div>
          </div>
        </div>

        {/* Two-column Selection & Loadout Grid */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left 7 cols: Always 2x2 Survivor Cards (visible all at once on phones!) + Difficulty */}
          <div className="flex flex-col gap-3.5 sm:gap-5 lg:col-span-7">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
              {SURVIVOR_ORDER.map((id, idx) => {
                const s = SURVIVORS[id];
                const isSelected = selectedSurvivor === id;
                const winsCount = records.winsBySurvivor[id] ?? 0;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectSurvivor(id)}
                    className={`group flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:p-4 ${
                      idx === SURVIVOR_ORDER.length - 1 ? 'col-span-2' : ''
                    } ${
                      isSelected
                        ? 'border-blue-500 bg-[#121C2E]/95 shadow-lg shadow-blue-950/40'
                        : 'border-white/10 bg-[#101622]/85 hover:border-white/25 hover:bg-[#141C2B]/90'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3.5">
                      <SurvivorAvatar
                        id={id}
                        alt={s.name}
                        className="h-11 w-11 rounded-lg border border-white/15 shrink-0 sm:h-16 sm:w-16"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h2 className="font-display text-sm font-bold text-white truncate sm:text-lg">
                            {s.name}
                          </h2>
                          {isSelected && (
                            <span className="hidden text-xs font-semibold text-blue-400 whitespace-nowrap shrink-0 sm:inline">
                              Elegido
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate sm:text-xs">
                          {s.roleTitle}
                          {winsCount > 0 ? ` · ${winsCount}v` : ''}
                        </p>
                        <p className="mt-1 hidden text-xs leading-relaxed text-slate-300 line-clamp-2 sm:block">
                          {s.tagline}
                        </p>
                      </div>
                    </div>

                    {/* Numeric Speed & Health Stats */}
                    <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-white/10 pt-2 sm:mt-4 sm:gap-3 sm:pt-3">
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 sm:text-[11px]">
                          <span>Salud</span>
                          <span className="font-mono-tabular font-semibold text-emerald-400">
                            {s.maxHp}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.min(100, (s.maxHp / 135) * 100)}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 sm:text-[11px]">
                          <span>Vel.</span>
                          <span className="font-mono-tabular font-semibold text-sky-400">
                            {s.baseSpeed}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${Math.min(100, (s.baseSpeed / 315) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Executioner Selector (2011X, Kolossos, Fleetway, Tripwire) */}
            <div className="rounded-xl border border-red-900/40 bg-[#120D14]/90 p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-red-300">
                  Elige al Ejecutor (EXE)
                </span>
                <span className="text-[11px] text-slate-400 truncate">
                  {activeExe.tagline}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
                {EXE_ORDER.map((exeId) => {
                  const exe = EXES[exeId];
                  const isExeSelected = selectedExe === exeId;
                  const scaledHp = Math.round(diffCfg.exeMaxHp * exe.hpMultiplier);
                  return (
                    <button
                      key={exeId}
                      type="button"
                      onClick={() => onSelectExe(exeId)}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 ${
                        isExeSelected
                          ? 'border-red-500 bg-[#231018] shadow-md shadow-red-950/50'
                          : 'border-white/10 bg-[#0D0A11]/85 hover:border-red-500/40 hover:bg-[#190E15]'
                      }`}
                    >
                      <SurvivorAvatar
                        id={exeId}
                        alt={exe.name}
                        className="h-9 w-9 rounded-md border border-red-800/50 shrink-0 sm:h-10 sm:w-10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xs font-bold text-white truncate sm:text-sm">
                          {exe.name}
                        </div>
                        <div className="text-[10px] text-red-300/90 truncate">
                          {exe.roleTitle}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-slate-400">
                          {scaledHp} HP
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Map Selector (5 Maps) */}
            <div className="rounded-xl border border-white/10 bg-[#101622]/85 p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  Mapa de la Partida
                </span>
                <span className="text-[11px] text-slate-400 truncate">
                  {activeMap.subtitle}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {MAP_ORDER.map((mId) => {
                  const m = MAPS[mId];
                  const isMapSel = selectedMap === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => onSelectMap(mId)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                        isMapSel
                          ? 'border-blue-500 bg-[#152038] text-white'
                          : 'border-white/10 bg-[#0A0F1A] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: m.accentHex }}
                        />
                        <span className="font-display text-xs font-bold truncate">
                          {m.name}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty & Controls Strip */}
            <div className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#101622]/85 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  Dificultad del Ejecutor
                </div>
                <div className="text-[11px] text-slate-400 sm:text-xs">{diffCfg.subtitle}</div>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#080B12] p-1 sm:flex sm:items-center">
                {(['normal', 'nightmare', 'impossible'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSelectDifficulty(d)}
                    className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:px-3 sm:py-1.5 ${
                      difficulty === d
                        ? 'bg-red-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {DIFFICULTIES[d].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Active Survivor Ability Kit + Start CTA */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#101622]/90 p-4 sm:p-5 lg:col-span-5">
            <div>
              <div className="flex items-center gap-3 border-b border-white/10 pb-3 sm:pb-4">
                <SurvivorAvatar
                  id={activeArch.id}
                  alt={activeArch.name}
                  className="h-12 w-12 rounded-lg border border-white/15 shrink-0 sm:h-14 sm:w-14"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-white sm:text-xl">
                    Habilidades de {activeArch.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 sm:text-xs">
                    {activeArch.maxHp} HP · Velocidad {activeArch.baseSpeed} · {activeArch.roleTitle}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:mt-4 sm:gap-3">
                {ABILITY_SLOTS.map((slot) => {
                  const ab = activeArch.abilities[slot];
                  return (
                    <div
                      key={slot}
                      className="flex items-start gap-2.5 rounded-lg bg-[#0B101B] p-2.5 border border-white/5 sm:gap-3 sm:p-3"
                    >
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-mono-tabular text-xs font-bold text-white sm:h-9 sm:w-9"
                        style={{
                          backgroundColor: `${ab.accentHex}28`,
                          border: `1px solid ${ab.accentHex}70`,
                        }}
                      >
                        {getAbilityIcon(ab.kind)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white sm:text-sm">
                            {ab.name}
                            <span className="ml-1.5 hidden text-xs text-slate-400 sm:inline">
                              ({ab.keyLabel})
                            </span>
                          </span>
                          <span className="font-mono-tabular text-xs font-semibold text-amber-400 whitespace-nowrap shrink-0">
                            {ab.cooldown}s CD
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400 sm:text-xs">
                          {ab.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 border-t border-white/10 pt-3.5 sm:mt-5 sm:pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400 sm:text-xs">
                <span>Táctil: Joystick izq. + Botones der.</span>
                <span>Escapa por el portal o derrota a {activeExe.name}</span>
              </div>
              <button
                type="button"
                onClick={onStartGame}
                className="w-full rounded-lg bg-blue-600 px-6 py-3.5 font-display text-base font-bold text-white transition-colors hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 cursor-pointer"
              >
                Comenzar Partida con {activeArch.name}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
