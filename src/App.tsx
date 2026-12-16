import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { EndModal } from './components/EndModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleMenu } from './components/TitleMenu';
import { DIFFICULTIES, EXES, SURVIVORS } from './game/constants';
import { Lms3DEngine } from './game/engine3d';
import type {
  AbilitySlot,
  Difficulty,
  ExeId,
  GameState,
  HudSnapshot,
  LocalRecords,
  MapId,
  MatchStats,
  SurvivorId,
  VictoryReason,
} from './types/game';

const STORAGE_KEY = 'sonic_exe_lms_records_v1';

const DEFAULT_RECORDS: LocalRecords = {
  wins: 0,
  matchesPlayed: 0,
  bestSurvivalSeconds: 0,
  fastestKnockoutSeconds: null,
  winsBySurvivor: {
    sonic: 0,
    tails: 0,
    knuckles: 0,
    amy: 0,
    eggman: 0,
  },
};

function loadRecords(): LocalRecords {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RECORDS;
    const parsed = JSON.parse(raw) as Partial<LocalRecords>;
    return {
      ...DEFAULT_RECORDS,
      ...parsed,
      winsBySurvivor: {
        ...DEFAULT_RECORDS.winsBySurvivor,
        ...(parsed.winsBySurvivor ?? {}),
      },
    };
  } catch {
    return DEFAULT_RECORDS;
  }
}

function saveRecords(records: LocalRecords): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

function createInitialHud(
  survivorId: SurvivorId,
  exeId: ExeId,
  mapId: MapId,
  difficulty: Difficulty
): HudSnapshot {
  const arch = SURVIVORS[survivorId];
  const exeArch = EXES[exeId];
  const diff = DIFFICULTIES[difficulty];
  const exeMaxHp = Math.round(diff.exeMaxHp * exeArch.hpMultiplier);
  return {
    survivorId,
    exeId,
    mapId,
    survivorHp: arch.maxHp,
    survivorMaxHp: arch.maxHp,
    survivorSpeed: arch.baseSpeed,
    survivorRings: 0,
    isInvulnerable: false,
    isFlying: false,
    isGuarding: false,
    exeHp: exeMaxHp,
    exeMaxHp,
    exePhase: 'CHASE',
    exeIsFrenzy: false,
    exeDistance: 800,
    lmsTimeRemaining: diff.lmsDuration,
    lmsTotalTime: diff.lmsDuration,
    escapePortalActive: false,
    abilities: {
      q: { cooldownRemaining: 0, activeRemaining: 0 },
      e: { cooldownRemaining: 0, activeRemaining: 0 },
      r: { cooldownRemaining: 0, activeRemaining: 0 },
      space: { cooldownRemaining: 0, activeRemaining: 0 },
    },
    announcement: null,
    stats: {
      survivorId,
      exeId,
      mapId,
      elapsedTime: 0,
      damageDealt: 0,
      ringsCollected: 0,
      stunsLanded: 0,
      abilitiesUsed: 0,
      victoryReason: null,
    },
  };
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedSurvivor, setSelectedSurvivor] = useState<SurvivorId>('sonic');
  const [selectedExe, setSelectedExe] = useState<ExeId>('x2011');
  const [selectedMap, setSelectedMap] = useState<MapId>('green_hill');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [muted, setMuted] = useState(false);
  const [records, setRecords] = useState<LocalRecords>(() => loadRecords());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    createInitialHud('sonic', 'x2011', 'green_hill', 'normal')
  );
  const [finalStats, setFinalStats] = useState<MatchStats | null>(null);
  const [matchKey, setMatchKey] = useState(0);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Lms3DEngine | null>(null);
  const gameStateRef = useRef<GameState>(gameState);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const recordOutcome = useCallback(
    (won: boolean, reason: VictoryReason | null, stats: MatchStats) => {
      setRecords((prev) => {
        const next: LocalRecords = {
          wins: prev.wins + (won ? 1 : 0),
          matchesPlayed: prev.matchesPlayed + 1,
          bestSurvivalSeconds: Math.max(
            prev.bestSurvivalSeconds,
            Math.round(stats.elapsedTime)
          ),
          fastestKnockoutSeconds:
            won && reason === 'knockout'
              ? prev.fastestKnockoutSeconds === null
                ? Math.round(stats.elapsedTime)
                : Math.min(prev.fastestKnockoutSeconds, Math.round(stats.elapsedTime))
              : prev.fastestKnockoutSeconds,
          winsBySurvivor: {
            ...prev.winsBySurvivor,
            [stats.survivorId]:
              (prev.winsBySurvivor[stats.survivorId] ?? 0) + (won ? 1 : 0),
          },
        };
        saveRecords(next);
        return next;
      });
    },
    []
  );

  // Mount & lifecycle of Three.js 3D Engine whenever entering active match
  useEffect(() => {
    if (gameState === 'TITLE_MENU') {
      engineRef.current?.dispose();
      engineRef.current = null;
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    const engine = new Lms3DEngine(
      container,
      selectedSurvivor,
      selectedExe,
      selectedMap,
      difficulty,
      {
        onHudUpdate: (snap) => setHud(snap),
        onVictory: (reason, stats) => {
          setFinalStats(stats);
          setGameState('VICTORY');
          recordOutcome(true, reason, stats);
        },
        onGameOver: (stats) => {
          setFinalStats(stats);
          setGameState('GAME_OVER');
          recordOutcome(false, null, stats);
        },
      }
    );
    engineRef.current = engine;
    setHud(engine.getSnapshot());
    soundEngine.startBgm(false, selectedSurvivor);

    return () => {
      soundEngine.stopBgm();
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally recreate 3D session only when starting a new match or returning to menu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchKey, gameState === 'TITLE_MENU']);

  const startMatch = useCallback(() => {
    setFinalStats(null);
    setGameState('PLAYING');
    setMatchKey((k) => k + 1);
  }, []);

  const handlePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      engineRef.current?.clearInputs();
      engineRef.current?.setPaused(true);
      soundEngine.stopBgm();
      setFinalStats(engineRef.current?.getSnapshot().stats ?? null);
      setGameState('PAUSED');
    }
  }, []);

  const handleResume = useCallback(() => {
    if (gameStateRef.current === 'PAUSED') {
      engineRef.current?.setPaused(false);
      setGameState('PLAYING');
      const isFrenzy = engineRef.current?.getSnapshot().exeIsFrenzy ?? false;
      soundEngine.startBgm(isFrenzy, selectedSurvivor);
    }
  }, [selectedSurvivor]);

  const handleBackToMenu = useCallback(() => {
    engineRef.current?.clearInputs();
    soundEngine.stopBgm();
    setGameState('TITLE_MENU');
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      if (!next && gameStateRef.current === 'PLAYING') {
        const isFrenzy = engineRef.current?.getSnapshot().exeIsFrenzy ?? false;
        soundEngine.startBgm(isFrenzy, selectedSurvivor);
      }
      return next;
    });
  }, [selectedSurvivor]);

  const handleTriggerAbility = useCallback((slot: AbilitySlot) => {
    if (gameStateRef.current === 'PLAYING') {
      engineRef.current?.triggerAbility(slot);
    }
  }, []);

  const handleVirtualMove = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualMove(x, y);
  }, []);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (gameStateRef.current === 'PLAYING') {
          handlePause();
          return;
        }
        if (gameStateRef.current === 'PAUSED') {
          handleResume();
          return;
        }
      }

      if (gameStateRef.current !== 'PLAYING' || !engineRef.current) return;

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      engineRef.current.setKey(e.code, true);

      if (!e.repeat) {
        if (e.code === 'KeyQ') engineRef.current.triggerAbility('q');
        if (e.code === 'KeyE') engineRef.current.triggerAbility('e');
        if (e.code === 'KeyR') engineRef.current.triggerAbility('r');
        if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          engineRef.current.triggerAbility('space');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.code, false);
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePause, handleResume]);

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleMenu
        selectedSurvivor={selectedSurvivor}
        onSelectSurvivor={setSelectedSurvivor}
        selectedExe={selectedExe}
        onSelectExe={setSelectedExe}
        selectedMap={selectedMap}
        onSelectMap={setSelectedMap}
        difficulty={difficulty}
        onSelectDifficulty={setDifficulty}
        records={records}
        onStartGame={startMatch}
      />
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090C16]">
      {/* Dedicated isolated WebGL mount container */}
      <div
        ref={mountRef}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          engineRef.current?.setPointerNormalized(nx, ny);
        }}
        className="h-full w-full"
      />

      <HudOverlay
        hud={hud}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={handlePause}
        onTriggerAbility={handleTriggerAbility}
        onVirtualMove={handleVirtualMove}
      />

      {(gameState === 'PAUSED' ||
        gameState === 'VICTORY' ||
        gameState === 'GAME_OVER') && (
        <EndModal
          gameState={gameState}
          stats={finalStats}
          onResume={handleResume}
          onRestart={startMatch}
          onBackToMenu={handleBackToMenu}
        />
      )}
    </div>
  );
}
