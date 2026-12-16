import { EXES, MAPS, SURVIVORS } from '../game/constants';
import type { GameState, MatchStats } from '../types/game';
import { SurvivorAvatar } from './SurvivorAvatar';

interface EndModalProps {
  gameState: Extract<GameState, 'PAUSED' | 'VICTORY' | 'GAME_OVER'>;
  stats: MatchStats | null;
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function EndModal({
  gameState,
  stats,
  onResume,
  onRestart,
  onBackToMenu,
}: EndModalProps) {
  const survivorId = stats?.survivorId ?? 'sonic';
  const exeId = stats?.exeId ?? 'x2011';
  const mapId = stats?.mapId ?? 'green_hill';
  const arch = SURVIVORS[survivorId];
  const exeArch = EXES[exeId];
  const mapCfg = MAPS[mapId];

  const isVictory = gameState === 'VICTORY';
  const isPaused = gameState === 'PAUSED';

  const title = isPaused
    ? 'Juego en Pausa'
    : isVictory
    ? stats?.victoryReason === 'knockout'
      ? `¡${exeArch.name} Derrotado!`
      : '¡Sobreviviste al LMS!'
    : 'Has Sido Atrapado';

  const subtitle = isPaused
    ? `Jugando con ${arch.name} vs ${exeArch.name} en ${mapCfg.name}.`
    : isVictory
    ? stats?.victoryReason === 'knockout'
      ? `${arch.name} agotó la salud de ${exeArch.name} en ${mapCfg.name}.`
      : `${arch.name} alcanzó el Anillo de Escape en ${mapCfg.name} y sobrevivió a ${exeArch.name}.`
    : `${exeArch.name} eliminó a ${arch.name} en ${mapCfg.name}. Usa Esquive y tus habilidades para resistir.`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060910]/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0E1523] p-6 shadow-2xl">
        <div className="flex items-center gap-4">
          <SurvivorAvatar
            id={gameState === 'GAME_OVER' ? exeArch.id : survivorId}
            alt={gameState === 'GAME_OVER' ? exeArch.name : arch.name}
            className="h-16 w-16 rounded-xl border border-white/15 shrink-0"
          />
          <div>
            <h2
              className={`font-display text-2xl font-extrabold ${
                isVictory
                  ? 'text-emerald-400'
                  : gameState === 'GAME_OVER'
                  ? 'text-red-400'
                  : 'text-white'
              }`}
            >
              {title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {subtitle}
            </p>
          </div>
        </div>

        {stats && !isPaused && (
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#080C14] p-4 text-xs">
            <div>
              <div className="text-slate-400">Tiempo sobrevivido</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-white">
                {formatTime(stats.elapsedTime)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Daño a {exeArch.name}</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-rose-400">
                {stats.damageDealt} HP
              </div>
            </div>
            <div>
              <div className="text-slate-400">Aturdimientos</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-sky-400">
                {stats.stunsLanded}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Anillos recogidos</div>
              <div className="font-mono-tabular mt-0.5 text-base font-bold text-amber-400">
                {stats.ringsCollected}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap cursor-pointer"
            >
              Reanudar
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap cursor-pointer"
          >
            Jugar de Nuevo
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex-1 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/15 whitespace-nowrap cursor-pointer"
          >
            Cambiar Personaje
          </button>
        </div>
      </div>
    </div>
  );
}
