export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type Difficulty = 'normal' | 'nightmare' | 'impossible';

export type SurvivorId = 'sonic' | 'tails' | 'knuckles' | 'amy' | 'eggman';

export type ExeId = 'x2011' | 'kolossos' | 'fleetway' | 'tripwire';

export type MapId =
  | 'green_hill'
  | 'you_cant_run'
  | 'angel_island'
  | 'castle_of_x'
  | 'not_perfect';

export type AbilitySlot = 'q' | 'e' | 'r' | 'space';

export type VictoryReason = 'escape' | 'knockout';

export interface ExeArchetype {
  id: ExeId;
  name: string;
  roleTitle: string;
  tagline: string;
  hpMultiplier: number;
  speedMultiplier: number;
  damageMultiplier: number;
  accentHex: string;
}

export interface AbilityConfig {
  slot: AbilitySlot;
  keyLabel: string;
  name: string;
  shortName: string;
  description: string;
  cooldown: number; // seconds
  duration: number; // seconds
  accentHex: string;
  kind:
    | 'dash_attack'
    | 'speed_boost'
    | 'counter_shield'
    | 'dodge_roll'
    | 'laser_beam'
    | 'flight'
    | 'heal_beacon'
    | 'heavy_punch'
    | 'guard_stance'
    | 'seismic_slam'
    | 'hammer_swing'
    | 'hammer_throw'
    | 'tarot_card'
    | 'jetpack_charge'
    | 'eggman_shield'
    | 'badnik_turret';
}

export interface SurvivorArchetype {
  id: SurvivorId;
  name: string;
  roleTitle: string;
  tagline: string;
  maxHp: number;
  baseSpeed: number;
  speedRating: number; // 1-5 for UI display
  powerRating: number; // 1-5 for UI display
  survivabilityRating: number; // 1-5 for UI display
  primaryHex: string;
  secondaryHex: string;
  abilities: Record<AbilitySlot, AbilityConfig>;
}

export interface AbilityRuntime {
  cooldownRemaining: number;
  activeRemaining: number;
  lastSubEffect?: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface SurvivorState {
  archetypeId: SurvivorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  facingAngle: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  rings: number;
  animTime: number;
  spinAngle: number;
  dashDir: Vec2;
  isFlying: boolean;
  isGuarding: boolean;
  speedBuffTimer: number;
  speedBuffMultiplier: number;
  swingAnimTimer: number;
  abilities: Record<AbilitySlot, AbilityRuntime>;
}

export type ExeAiPhase =
  | 'CHASE'
  | 'WINDUP_SLASH'
  | 'LUNGE'
  | 'CHARGE_PREP'
  | 'CHARGING'
  | 'TELEPORT_PREP'
  | 'STUNNED'
  | 'RECOVERY';

export interface ExecutionerState {
  exeId: ExeId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  facingAngle: number;
  phase: ExeAiPhase;
  phaseTimer: number;
  stunTimer: number;
  slowTimer: number;
  hurtFlashTimer: number;
  specialCooldown: number;
  teleportCooldown: number;
  orbCooldown: number;
  slashCooldown: number;
  teleportTarget: Vec2 | null;
  lungeDir: Vec2;
  animTime: number;
  isFrenzy: boolean;
}

export interface TrapMine {
  id: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  ttl: number;
  armTimer: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'ruin' | 'totem' | 'cliff';
}

export interface SpringPad {
  id: string;
  x: number;
  y: number;
  radius: number;
  launchDir: Vec2;
  compressTimer: number;
}

export interface RingPickup {
  id: number;
  x: number;
  y: number;
  bobOffset: number;
  ttl: number;
}

export interface Projectile {
  id: number;
  owner: 'exe' | 'survivor';
  kind: 'exe_orb' | 'fleetway_bolt' | 'tails_laser' | 'amy_hammer' | 'eggman_plasma';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  stunDuration: number;
  ttl: number;
  spinAngle: number;
  returning?: boolean;
}

export interface BadnikTurret {
  x: number;
  y: number;
  ttl: number;
  fireTimer: number;
  facingAngle: number;
}

export interface MapConfig {
  id: MapId;
  name: string;
  subtitle: string;
  accentHex: string;
  skyHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  rimHex: number;
  borderHex: number;
  moonHex: number;
  obstacles: Obstacle[];
  springs: SpringPad[];
}

export interface HealZone {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  tickTimer: number;
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

export interface Afterimage {
  x: number;
  y: number;
  alpha: number;
  color: string;
  radius: number;
  isSpinning: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface EscapePortal {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  pulseTime: number;
}

export interface MatchStats {
  survivorId: SurvivorId;
  exeId: ExeId;
  mapId: MapId;
  elapsedTime: number;
  damageDealt: number;
  ringsCollected: number;
  stunsLanded: number;
  abilitiesUsed: number;
  victoryReason: VictoryReason | null;
}

export interface HudSnapshot {
  survivorId: SurvivorId;
  exeId: ExeId;
  mapId: MapId;
  survivorHp: number;
  survivorMaxHp: number;
  survivorSpeed: number;
  survivorRings: number;
  isInvulnerable: boolean;
  isFlying: boolean;
  isGuarding: boolean;
  exeHp: number;
  exeMaxHp: number;
  exePhase: ExeAiPhase;
  exeIsFrenzy: boolean;
  exeDistance: number;
  lmsTimeRemaining: number;
  lmsTotalTime: number;
  escapePortalActive: boolean;
  abilities: Record<AbilitySlot, AbilityRuntime>;
  announcement: string | null;
  stats: MatchStats;
}

export interface LocalRecords {
  wins: number;
  matchesPlayed: number;
  bestSurvivalSeconds: number;
  fastestKnockoutSeconds: number | null;
  winsBySurvivor: Record<SurvivorId, number>;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  subtitle: string;
  exeMaxHp: number;
  exeBaseSpeed: number;
  exeFrenzySpeed: number;
  slashDamage: number;
  orbDamage: number;
  lmsDuration: number;
}
