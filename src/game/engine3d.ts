import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import type {
  AbilitySlot,
  BadnikTurret,
  Difficulty,
  EscapePortal,
  ExecutionerState,
  ExeId,
  HealZone,
  HudSnapshot,
  MapConfig,
  MapId,
  MatchStats,
  Obstacle,
  Projectile,
  RingPickup,
  SpringPad,
  SurvivorId,
  SurvivorState,
  TrapMine,
  Vec2,
  VictoryReason,
} from '../types/game';
import {
  ABILITY_SLOTS,
  ARENA_MARGIN,
  DIFFICULTIES,
  ESCAPE_UNLOCK_AT_REMAINING,
  EXES,
  FRENZY_AT_REMAINING,
  MAPS,
  SURVIVORS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import {
  buildExeRig,
  buildSurvivorRig,
  createMapFloorTexture,
  type CharacterRig,
} from './models3d';

const PX_TO_M = 1 / 25; // 1600x1000 px -> 64m x 40m 3D arena
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function toWorldX(px: number): number {
  return (px - WORLD_WIDTH / 2) * PX_TO_M;
}

function toWorldZ(pxY: number): number {
  return (pxY - WORLD_HEIGHT / 2) * PX_TO_M;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function normalize(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len < 0.0001) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

function resolveCircleObstacle(
  cx: number,
  cy: number,
  r: number,
  obs: Obstacle
): Vec2 {
  const closestX = clamp(cx, obs.x, obs.x + obs.w);
  const closestY = clamp(cy, obs.y, obs.y + obs.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d = Math.hypot(dx, dy);
  if (d < r && d > 0.0001) {
    const push = r - d;
    return { x: cx + (dx / d) * push, y: cy + (dy / d) * push };
  }
  if (d <= 0.0001) {
    const left = cx - obs.x;
    const right = obs.x + obs.w - cx;
    const top = cy - obs.y;
    const bottom = obs.y + obs.h - cy;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { x: obs.x - r, y: cy };
    if (m === right) return { x: obs.x + obs.w + r, y: cy };
    if (m === top) return { x: cx, y: obs.y - r };
    return { x: cx, y: obs.y + obs.h + r };
  }
  return { x: cx, y: cy };
}

function pointInObstacle(x: number, y: number, r: number, obs: Obstacle): boolean {
  const closestX = clamp(x, obs.x, obs.x + obs.w);
  const closestY = clamp(y, obs.y, obs.y + obs.h);
  return Math.hypot(x - closestX, y - closestY) < r;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onVictory: (reason: VictoryReason, stats: MatchStats) => void;
  onGameOver: (stats: MatchStats) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
}

interface BurstParticle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface Shockwave3D {
  mesh: THREE.Mesh;
  maxRadius: number;
  radius: number;
  alpha: number;
}

export class Lms3DEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture;
  private floorTexture: THREE.CanvasTexture | null = null;
  private arenaGroup = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private survivorRig!: CharacterRig;
  private exeRig!: CharacterRig;
  private springMeshes: THREE.Group[] = [];
  private ringMeshes = new Map<number, THREE.Mesh>();
  private projMeshes = new Map<number, THREE.Group>();
  private mineMeshes = new Map<number, THREE.Group>();
  private healMesh: THREE.Group | null = null;
  private turretMesh: THREE.Group | null = null;
  private escapeGroup!: THREE.Group;
  private teleportMarker!: THREE.Mesh;
  private slashTelegraph!: THREE.Mesh;
  private particles3D: BurstParticle3D[] = [];
  private shockwaves3D: Shockwave3D[] = [];

  private sharedRingGeo = new THREE.TorusGeometry(0.45, 0.11, 10, 22);
  private sharedRingMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.9,
    roughness: 0.18,
  });
  private sharedParticleGeo = new THREE.SphereGeometry(0.16, 6, 6);

  private difficulty: Difficulty;
  private survivorId: SurvivorId;
  private exeId: ExeId;
  private mapId: MapId;
  private currentMap: MapConfig;
  private survivor!: SurvivorState;
  private survivorHeightY = 0;
  private survivorVelY = 0;
  private exe!: ExecutionerState;
  private springs: SpringPad[] = [];
  private rings: RingPickup[] = [];
  private projectiles: Projectile[] = [];
  private mines: TrapMine[] = [];
  private healZones: HealZone[] = [];
  private turret: BadnikTurret | null = null;
  private escapePortal!: EscapePortal;

  private lmsTimeRemaining = 80;
  private lmsTotalTime = 80;
  private ringSpawnTimer = 2.0;
  private exeStunArmorTimer = 0;
  private nextId = 1;
  private screenShake = 0;
  private announcement: string | null = null;
  private announcementTimer = 0;
  private ended = false;
  private paused = false;
  private frenzyTriggered = false;
  private escapeTriggered = false;

  private keys = new Set<string>();
  private virtualMove: Vec2 = { x: 0, y: 0 };
  private pointerWorld: Vec2 | null = null;
  private camPos = new THREE.Vector3(0, 12.5, 14.5);
  private camLook = new THREE.Vector3(0, 1, 0);

  private stats!: MatchStats;
  private hudEmitAccum = 0;
  private rafId = 0;
  private lastTickMs = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    survivorId: SurvivorId,
    exeId: ExeId,
    mapId: MapId,
    difficulty: Difficulty,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.survivorId = survivorId;
    this.exeId = exeId;
    this.mapId = mapId;
    this.currentMap = MAPS[mapId];
    this.difficulty = difficulty;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.currentMap.skyHex);
    this.scene.fog = new THREE.FogExp2(this.currentMap.skyHex, this.currentMap.fogDensity);
    this.scene.add(this.arenaGroup);

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.2, 160);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.setupLighting();
    this.buildDynamicMarkers();
    this.reset(survivorId, exeId, mapId, difficulty);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);

    this.lastTickMs = performance.now();
    this.scheduleNextTick();
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(
      this.currentMap.hemiSkyHex,
      this.currentMap.hemiGroundHex,
      1.05
    );
    this.scene.add(this.hemiLight);

    const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
    key.position.set(18, 28, 16);
    key.castShadow = !this.isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 90;
    key.shadow.camera.left = -36;
    key.shadow.camera.right = 36;
    key.shadow.camera.top = 28;
    key.shadow.camera.bottom = -28;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);

    this.rimLight = new THREE.DirectionalLight(this.currentMap.rimHex, 0.9);
    this.rimLight.position.set(-20, 14, -22);
    this.scene.add(this.rimLight);
  }

  private buildArenaEnvironment(): void {
    // Clear previous arena meshes cleanly
    while (this.arenaGroup.children.length > 0) {
      const child = this.arenaGroup.children[0];
      this.arenaGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    }
    this.floorTexture?.dispose();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.floorTexture = createMapFloorTexture(this.mapId, maxAniso);

    const mCfg = this.currentMap;
    this.scene.background = new THREE.Color(mCfg.skyHex);
    this.scene.fog = new THREE.FogExp2(mCfg.skyHex, mCfg.fogDensity);
    this.hemiLight.color.setHex(mCfg.hemiSkyHex);
    this.hemiLight.groundColor.setHex(mCfg.hemiGroundHex);
    this.rimLight.color.setHex(mCfg.rimHex);

    // Extended outdoor terrain (no floating box void)
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        map: this.floorTexture,
        roughness: this.mapId === 'you_cant_run' ? 0.55 : 0.84,
        metalness: this.mapId === 'you_cant_run' ? 0.35 : 0.08,
      })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.receiveShadow = true;
    this.arenaGroup.add(outerGround);

    // Arena boundary perimeter ring
    const arenaW = (WORLD_WIDTH - ARENA_MARGIN * 2) * PX_TO_M;
    const arenaH = (WORLD_HEIGHT - ARENA_MARGIN * 2) * PX_TO_M;
    const borderMat = new THREE.MeshStandardMaterial({
      color: mCfg.borderHex,
      emissive: mCfg.borderHex,
      emissiveIntensity: 0.72,
      roughness: 0.45,
    });
    const borders: Array<[number, number, number, number]> = [
      [0, -arenaH / 2, arenaW + 0.5, 0.35],
      [0, arenaH / 2, arenaW + 0.5, 0.35],
      [-arenaW / 2, 0, 0.35, arenaH],
      [arenaW / 2, 0, 0.35, arenaH],
    ];
    for (const [bx, bz, bw, bd] of borders) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.25, bd), borderMat);
      m.position.set(bx, 0.12, bz);
      this.arenaGroup.add(m);
    }

    // Sky Moon / Portal Core
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 24, 20),
      new THREE.MeshBasicMaterial({ color: mCfg.moonHex, fog: false })
    );
    moon.position.set(-14, 28, -58);
    this.arenaGroup.add(moon);

    // Thematic Map Perimeter Props
    const propCount = 52;
    if (this.mapId === 'you_cant_run') {
      const stackGeo = new THREE.CylinderGeometry(0.55, 0.85, 6.2, 8);
      const stackMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.65 });
      const beaconGeo = new THREE.SphereGeometry(0.45, 8, 8);
      const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
      const stacks = new THREE.InstancedMesh(stackGeo, stackMat, propCount);
      const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, propCount);
      for (let i = 0; i < propCount; i++) {
        const angle = (i / propCount) * Math.PI * 2;
        const rx = arenaW / 2 + 5.5 + (i % 3) * 3.5;
        const rz = arenaH / 2 + 5.5 + ((i * 2) % 3) * 3.5;
        const tx = Math.cos(angle) * rx;
        const tz = Math.sin(angle) * rz;
        const sc = 0.85 + (i % 4) * 0.16;
        _scale.set(sc, sc, sc);
        _vec3A.set(tx, 3.1 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        stacks.setMatrixAt(i, _mat4);
        _vec3A.set(tx, 6.4 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        beacons.setMatrixAt(i, _mat4);
      }
      stacks.computeBoundingSphere();
      beacons.computeBoundingSphere();
      this.arenaGroup.add(stacks, beacons);
    } else if (this.mapId === 'castle_of_x') {
      const towerGeo = new THREE.BoxGeometry(2.1, 7.2, 2.1);
      const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e1629, roughness: 0.72, metalness: 0.2 });
      const spireGeo = new THREE.ConeGeometry(1.5, 2.8, 4);
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x881337, emissive: 0x4c0519, emissiveIntensity: 0.5, roughness: 0.45 });
      const towers = new THREE.InstancedMesh(towerGeo, towerMat, propCount);
      const spires = new THREE.InstancedMesh(spireGeo, spireMat, propCount);
      for (let i = 0; i < propCount; i++) {
        const angle = (i / propCount) * Math.PI * 2;
        const rx = arenaW / 2 + 5.2 + (i % 3) * 3.2;
        const rz = arenaH / 2 + 5.2 + ((i * 3) % 3) * 3.2;
        const tx = Math.cos(angle) * rx;
        const tz = Math.sin(angle) * rz;
        const sc = 0.9 + (i % 4) * 0.14;
        _scale.set(sc, sc, sc);
        _vec3A.set(tx, 3.6 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        towers.setMatrixAt(i, _mat4);
        _vec3A.set(tx, 8.6 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        spires.setMatrixAt(i, _mat4);
      }
      towers.computeBoundingSphere();
      spires.computeBoundingSphere();
      this.arenaGroup.add(towers, spires);
    } else if (this.mapId === 'not_perfect') {
      const monoGeo = new THREE.BoxGeometry(1.6, 5.4, 1.6);
      const monoMat = new THREE.MeshStandardMaterial({ color: 0x1f1235, emissive: 0xec4899, emissiveIntensity: 0.25, roughness: 0.35 });
      const ringGeo = new THREE.TorusGeometry(1.4, 0.14, 8, 16);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const monos = new THREE.InstancedMesh(monoGeo, monoMat, propCount);
      const rings = new THREE.InstancedMesh(ringGeo, ringMat, propCount);
      for (let i = 0; i < propCount; i++) {
        const angle = (i / propCount) * Math.PI * 2;
        const rx = arenaW / 2 + 5.5 + (i % 4) * 3.6;
        const rz = arenaH / 2 + 5.5 + ((i * 2) % 4) * 3.6;
        const tx = Math.cos(angle) * rx;
        const tz = Math.sin(angle) * rz;
        const sc = 0.8 + (i % 5) * 0.15;
        _scale.set(sc, sc, sc);
        _vec3A.set(tx, 2.7 * sc + (i % 3) * 0.8, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        monos.setMatrixAt(i, _mat4);
        _vec3A.set(tx, 6.2 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        rings.setMatrixAt(i, _mat4);
      }
      monos.computeBoundingSphere();
      rings.computeBoundingSphere();
      this.arenaGroup.add(monos, rings);
    } else {
      const isFire = this.mapId === 'angel_island';
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.5, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: isFire ? 0x26150e : 0x291d18, roughness: 0.9 });
      const crownGeo = new THREE.ConeGeometry(1.8, 4.4, 7);
      const crownMat = new THREE.MeshStandardMaterial({
        color: isFire ? 0x7c2d12 : 0x0f2e24,
        emissive: isFire ? 0xc2410c : 0x000000,
        emissiveIntensity: isFire ? 0.35 : 0,
        roughness: 0.8,
      });
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, propCount);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, propCount);

      for (let i = 0; i < propCount; i++) {
        const angle = (i / propCount) * Math.PI * 2;
        const rx = arenaW / 2 + 5 + (i % 4) * 3.5;
        const rz = arenaH / 2 + 5 + ((i * 3) % 4) * 3.5;
        const tx = Math.cos(angle) * rx;
        const tz = Math.sin(angle) * rz;
        const sc = 0.85 + (i % 5) * 0.12;
        _scale.set(sc, sc, sc);
        _vec3A.set(tx, 1.2 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        trunks.setMatrixAt(i, _mat4);
        _vec3A.set(tx, 3.8 * sc, tz);
        _mat4.compose(_vec3A, _quat, _scale);
        crowns.setMatrixAt(i, _mat4);
      }
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      this.arenaGroup.add(trunks, crowns);
    }

    // Arena Obstacles per Map
    const capColorByMap: Record<MapId, number> = {
      green_hill: 0x2f6840,
      you_cant_run: 0xea580c,
      angel_island: 0xd97706,
      castle_of_x: 0x9333ea,
      not_perfect: 0xec4899,
    };
    for (const obs of mCfg.obstacles) {
      const wx = toWorldX(obs.x + obs.w / 2);
      const wz = toWorldZ(obs.y + obs.h / 2);
      const ww = obs.w * PX_TO_M;
      const wd = obs.h * PX_TO_M;

      const group = new THREE.Group();
      group.position.set(wx, 0, wz);

      const height = obs.kind === 'totem' ? 3.2 : obs.kind === 'pillar' ? 2.6 : 2.0;
      const baseColor =
        this.mapId === 'castle_of_x'
          ? 0x221730
          : this.mapId === 'you_cant_run'
          ? 0x272a34
          : this.mapId === 'angel_island'
          ? 0x3b2c1e
          : this.mapId === 'not_perfect'
          ? 0x26143b
          : obs.kind === 'totem'
          ? 0x3b2236
          : 0x374151;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(ww, height, wd),
        new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.72, metalness: 0.16 })
      );
      body.position.y = height / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(ww + 0.16, 0.34, wd + 0.16),
        new THREE.MeshStandardMaterial({
          color: obs.kind === 'totem' ? mCfg.borderHex : capColorByMap[this.mapId],
          roughness: 0.55,
        })
      );
      cap.position.y = height + 0.14;
      cap.castShadow = true;
      group.add(body, cap);

      if (obs.kind === 'ruin') {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(ww * 0.36, 0.24, 8, 16, Math.PI * 0.75),
          new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
        );
        arch.position.y = height + 0.25;
        arch.castShadow = true;
        group.add(arch);
      }
      this.arenaGroup.add(group);
    }

    // 3D Spring Pads
    this.springMeshes = [];
    for (const sp of mCfg.springs) {
      const g = new THREE.Group();
      g.position.set(toWorldX(sp.x), 0, toWorldZ(sp.y));

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.08, 0.22, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
      );
      base.position.y = 0.11;

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.86, 0.26, 16),
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0x7f1d1d,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        })
      );
      pad.position.y = 0.34;
      pad.castShadow = true;

      const star = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.29, 8),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xca8a04,
          emissiveIntensity: 0.3,
          metalness: 0.5,
          roughness: 0.25,
        })
      );
      star.position.y = 0.35;

      g.add(base, pad, star);
      this.arenaGroup.add(g);
      this.springMeshes.push(g);
    }
  }

  private buildDynamicMarkers(): void {
    // Escape Portal 3D Giant Golden Ring + Light Beam
    this.escapeGroup = new THREE.Group();
    this.escapeGroup.visible = false;
    const portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.22, 14, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        metalness: 0.9,
        roughness: 0.15,
      })
    );
    portalRing.position.y = 1.9;
    const portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(1.42, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    portalCore.position.y = 1.9;
    const portalLight = new THREE.PointLight(0xfacc15, 3.5, 14);
    portalLight.position.y = 2.0;
    this.escapeGroup.add(portalRing, portalCore, portalLight);
    this.scene.add(this.escapeGroup);

    // Teleport Ambush Marker
    this.teleportMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.35, 24),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.teleportMarker.rotation.x = -Math.PI / 2;
    this.teleportMarker.position.y = 0.06;
    this.teleportMarker.visible = false;
    this.scene.add(this.teleportMarker);

    // Windup Slash Telegraph Cone
    this.slashTelegraph = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 20, -0.55, 1.1),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.slashTelegraph.rotation.x = -Math.PI / 2;
    this.slashTelegraph.position.y = 0.05;
    this.slashTelegraph.visible = false;
    this.scene.add(this.slashTelegraph);
  }

  public reset(
    survivorId: SurvivorId,
    exeId: ExeId,
    mapId: MapId,
    difficulty: Difficulty
  ): void {
    this.survivorId = survivorId;
    this.exeId = exeId;
    this.mapId = mapId;
    this.currentMap = MAPS[mapId];
    this.difficulty = difficulty;
    const arch = SURVIVORS[survivorId];
    const exeArch = EXES[exeId];
    const diff = DIFFICULTIES[difficulty];

    this.buildArenaEnvironment();

    // Swap 3D Survivor & EXE Rigs
    if (this.survivorRig) this.scene.remove(this.survivorRig.root);
    this.survivorRig = buildSurvivorRig(survivorId);
    this.scene.add(this.survivorRig.root);

    if (this.exeRig) this.scene.remove(this.exeRig.root);
    this.exeRig = buildExeRig(exeId);
    this.scene.add(this.exeRig.root);

    // Clear old dynamic meshes
    for (const m of this.ringMeshes.values()) this.scene.remove(m);
    this.ringMeshes.clear();
    for (const p of this.projMeshes.values()) this.scene.remove(p);
    this.projMeshes.clear();
    for (const m of this.mineMeshes.values()) this.scene.remove(m);
    this.mineMeshes.clear();
    if (this.healMesh) {
      this.scene.remove(this.healMesh);
      this.healMesh = null;
    }
    if (this.turretMesh) {
      this.scene.remove(this.turretMesh);
      this.turretMesh = null;
    }

    this.survivor = {
      archetypeId: survivorId,
      x: 340,
      y: WORLD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 20,
      hp: arch.maxHp,
      maxHp: arch.maxHp,
      baseSpeed: arch.baseSpeed,
      facingAngle: 0,
      invulnTimer: 0,
      hurtFlashTimer: 0,
      rings: 0,
      animTime: 0,
      spinAngle: 0,
      dashDir: { x: 1, y: 0 },
      isFlying: false,
      isGuarding: false,
      speedBuffTimer: 0,
      speedBuffMultiplier: 1,
      swingAnimTimer: 0,
      abilities: {
        q: { cooldownRemaining: 0, activeRemaining: 0 },
        e: { cooldownRemaining: 0, activeRemaining: 0 },
        r: { cooldownRemaining: 0, activeRemaining: 0 },
        space: { cooldownRemaining: 0, activeRemaining: 0 },
      },
    };
    this.survivorHeightY = 0;
    this.survivorVelY = 0;

    const scaledExeHp = Math.round(diff.exeMaxHp * exeArch.hpMultiplier);
    this.exe = {
      exeId,
      x: WORLD_WIDTH - 280,
      y: WORLD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: exeId === 'kolossos' ? 28 : 24,
      hp: scaledExeHp,
      maxHp: scaledExeHp,
      facingAngle: Math.PI,
      phase: 'CHASE',
      phaseTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      hurtFlashTimer: 0,
      specialCooldown: 6.0,
      teleportCooldown: 11,
      orbCooldown: 4.5,
      slashCooldown: 0,
      teleportTarget: null,
      lungeDir: { x: -1, y: 0 },
      animTime: 0,
      isFrenzy: false,
    };

    this.springs = this.currentMap.springs.map((s) => ({ ...s, compressTimer: 0 }));
    this.rings = [];
    this.projectiles = [];
    this.mines = [];
    this.healZones = [];
    this.turret = null;
    this.escapePortal = {
      active: false,
      x: WORLD_WIDTH / 2,
      y: WORLD_HEIGHT / 2,
      radius: 42,
      pulseTime: 0,
    };
    this.escapeGroup.visible = false;

    this.lmsTotalTime = diff.lmsDuration;
    this.lmsTimeRemaining = diff.lmsDuration;
    this.ringSpawnTimer = 1.5;
    this.exeStunArmorTimer = 0;
    this.screenShake = 0;
    this.ended = false;
    this.paused = false;
    this.frenzyTriggered = false;
    this.escapeTriggered = false;

    this.stats = {
      survivorId,
      exeId,
      mapId,
      elapsedTime: 0,
      damageDealt: 0,
      ringsCollected: 0,
      stunsLanded: 0,
      abilitiesUsed: 0,
      victoryReason: null,
    };

    for (let i = 0; i < 6; i++) {
      this.spawnRing();
    }

    const sx = toWorldX(this.survivor.x);
    const sz = toWorldZ(this.survivor.y);
    this.camPos.set(sx, 12.2, sz + 14.5);
    this.camLook.set(sx, 1.0, sz);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.setAnnouncement(`${arch.name.toUpperCase()} · ${this.currentMap.name.toUpperCase()}`, 2.6);
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public setKey(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  public clearInputs(): void {
    this.keys.clear();
    this.virtualMove = { x: 0, y: 0 };
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMove = { x, y };
  }

  public setPointerNormalized(nx: number, ny: number): void {
    // Convert screen NDC (-1..1) roughly into arena look offset around player
    this.pointerWorld = {
      x: this.survivor.x + nx * 300,
      y: this.survivor.y - ny * 220,
    };
  }

  private setAnnouncement(text: string, duration = 2.4): void {
    this.announcement = text;
    this.announcementTimer = duration;
  }

  private spawnParticles3D(
    px: number,
    py: number,
    colorHex: number,
    count: number,
    speed = 7
  ): void {
    const wx = toWorldX(px);
    const wz = toWorldZ(py);
    const pMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sharedParticleGeo, pMat);
      m.position.set(wx, 0.9, wz);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.7) * speed;
      const life = 0.28 + Math.random() * 0.32;
      this.particles3D.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 2 + Math.random() * 4.5,
        vz: Math.sin(a) * spd,
        life,
        maxLife: life,
      });
    }
  }

  private spawnShockwave3D(px: number, py: number, maxRadiusM: number, colorHex: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(toWorldX(px), 0.14, toWorldZ(py));
    this.scene.add(mesh);
    this.shockwaves3D.push({
      mesh,
      maxRadius: maxRadiusM,
      radius: 0.5,
      alpha: 0.9,
    });
  }

  private getMoveInput(): Vec2 {
    let mx = this.virtualMove.x;
    let my = this.virtualMove.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    return { x: mx, y: my };
  }

  private getAimDirection(): Vec2 {
    const move = this.getMoveInput();
    if (Math.hypot(move.x, move.y) > 0.1) {
      return normalize(move.x, move.y);
    }
    if (this.pointerWorld) {
      return normalize(
        this.pointerWorld.x - this.survivor.x,
        this.pointerWorld.y - this.survivor.y
      );
    }
    return {
      x: Math.cos(this.survivor.facingAngle),
      y: Math.sin(this.survivor.facingAngle),
    };
  }

  public triggerAbility(slot: AbilitySlot): boolean {
    if (this.ended || this.paused) return false;
    const arch = SURVIVORS[this.survivorId];
    const cfg = arch.abilities[slot];
    const runtime = this.survivor.abilities[slot];
    if (runtime.cooldownRemaining > 0 || runtime.activeRemaining > 0) {
      return false;
    }

    runtime.cooldownRemaining = cfg.cooldown;
    runtime.activeRemaining = cfg.duration;
    this.stats.abilitiesUsed += 1;

    const aim = this.getAimDirection();
    this.survivor.dashDir = aim;
    this.survivor.facingAngle = Math.atan2(aim.y, aim.x);

    switch (cfg.kind) {
      case 'dash_attack':
        soundEngine.playSpinDash();
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0x38bdf8, 12, 8);
        this.setAnnouncement('¡DROP DASH!', 1.0);
        break;
      case 'speed_boost':
        soundEngine.playPeelOut();
        this.survivor.speedBuffTimer = cfg.duration;
        this.survivor.speedBuffMultiplier = 1.75;
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0x60a5fa, 12, 8);
        this.setAnnouncement('¡PEEL-OUT ACTIVO!', 1.2);
        break;
      case 'counter_shield':
        soundEngine.playShield();
        this.spawnShockwave3D(this.survivor.x, this.survivor.y, 4.6, 0xf59e0b);
        if (dist(this.survivor.x, this.survivor.y, this.exe.x, this.exe.y) < 115) {
          this.damageAndStunExe(26, 1.7, '¡ONDA SÓNICA!', 0xf59e0b);
        }
        break;
      case 'dodge_roll':
        soundEngine.playDodge();
        this.survivor.invulnTimer = Math.max(this.survivor.invulnTimer, cfg.duration);
        this.survivorVelY = Math.max(this.survivorVelY, 5.2);
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0x34d399, 8, 5);
        break;
      case 'laser_beam':
        soundEngine.playLaser();
        this.spawnProjectile({
          id: this.nextId++,
          owner: 'survivor',
          kind: 'tails_laser',
          x: this.survivor.x + aim.x * 24,
          y: this.survivor.y + aim.y * 24,
          vx: aim.x * 920,
          vy: aim.y * 920,
          radius: 12,
          damage: 44,
          stunDuration: 2.2,
          ttl: 0.95,
          spinAngle: Math.atan2(aim.y, aim.x),
        });
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xfbbf24, 10, 7);
        break;
      case 'flight':
        soundEngine.playFlight();
        this.survivor.isFlying = true;
        this.survivor.speedBuffTimer = cfg.duration;
        this.survivor.speedBuffMultiplier = 1.48;
        this.setAnnouncement('VUELO DE COLAS', 1.2);
        break;
      case 'heal_beacon':
        soundEngine.playHeal();
        this.healZones = [
          {
            x: this.survivor.x,
            y: this.survivor.y,
            radius: 115,
            ttl: cfg.duration,
            tickTimer: 0.25,
          },
        ];
        if (this.healMesh) this.scene.remove(this.healMesh);
        this.healMesh = new THREE.Group();
        this.healMesh.position.set(
          toWorldX(this.survivor.x),
          0.08,
          toWorldZ(this.survivor.y)
        );
        const zoneRing = new THREE.Mesh(
          new THREE.RingGeometry(4.1, 4.6, 32),
          new THREE.MeshBasicMaterial({
            color: 0x10b981,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.75,
          })
        );
        zoneRing.rotation.x = -Math.PI / 2;
        const drone = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45, 0),
          new THREE.MeshStandardMaterial({
            color: 0x10b981,
            emissive: 0x059669,
            emissiveIntensity: 0.8,
          })
        );
        drone.position.y = 1.4;
        this.healMesh.add(zoneRing, drone);
        this.scene.add(this.healMesh);
        this.setAnnouncement('DRON CURATIVO DESPLEGADO', 1.5);
        break;
      case 'heavy_punch':
        soundEngine.playHeavyPunch();
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xef4444, 12, 8);
        this.setAnnouncement('¡PUÑO METEORO!', 1.0);
        break;
      case 'guard_stance':
        soundEngine.playShield();
        this.survivor.isGuarding = true;
        this.setAnnouncement('POSTURA FÉRREA', 1.2);
        break;
      case 'seismic_slam':
        soundEngine.playHeavyPunch();
        this.screenShake = Math.max(this.screenShake, 0.55);
        this.spawnShockwave3D(this.survivor.x, this.survivor.y, 6.6, 0xfb7185);
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xfb7185, 16, 9);
        if (dist(this.survivor.x, this.survivor.y, this.exe.x, this.exe.y) <= 165) {
          this.damageAndStunExe(28, 1.35, '¡GOLPE SÍSMICO!', 0xfb7185);
          this.exe.slowTimer = 2.8;
        }
        break;
      case 'hammer_swing': {
        soundEngine.playHammer();
        this.survivor.swingAnimTimer = 0.3;
        this.spawnShockwave3D(
          this.survivor.x + aim.x * 36,
          this.survivor.y + aim.y * 36,
          3.9,
          0xec4899
        );
        const hitDist = dist(
          this.survivor.x + aim.x * 36,
          this.survivor.y + aim.y * 36,
          this.exe.x,
          this.exe.y
        );
        if (hitDist <= 105) {
          this.damageAndStunExe(44, 2.1, '¡MARTILLAZO PIKO-PIKO!', 0xec4899);
        }
        break;
      }
      case 'hammer_throw':
        soundEngine.playHammer();
        this.spawnProjectile({
          id: this.nextId++,
          owner: 'survivor',
          kind: 'amy_hammer',
          x: this.survivor.x + aim.x * 26,
          y: this.survivor.y + aim.y * 26,
          vx: aim.x * 640,
          vy: aim.y * 640,
          radius: 18,
          damage: 40,
          stunDuration: 1.8,
          ttl: 1.15,
          spinAngle: 0,
          returning: false,
        });
        break;
      case 'tarot_card': {
        soundEngine.playTarot();
        const roll = Math.random();
        if (roll < 0.34) {
          this.survivor.hp = Math.min(this.survivor.maxHp, this.survivor.hp + 22);
          this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xfbbf24, 14, 7);
          this.setAnnouncement('CARTA EL SOL: +22 HP', 1.8);
        } else if (roll < 0.67) {
          this.survivor.speedBuffTimer = 3.5;
          this.survivor.speedBuffMultiplier = 1.5;
          this.spawnParticles3D(this.survivor.x, this.survivor.y, 0x38bdf8, 14, 7);
          this.setAnnouncement('CARTA EL MUNDO: +50% VELOCIDAD', 1.8);
        } else {
          (['q', 'e', 'space'] as AbilitySlot[]).forEach((s) => {
            this.survivor.abilities[s].cooldownRemaining = Math.max(
              0,
              this.survivor.abilities[s].cooldownRemaining - 3.5
            );
          });
          this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xc084fc, 14, 7);
          this.setAnnouncement('CARTA LA FUERZA: -3.5s ENFRIAMIENTO', 1.8);
        }
        break;
      }
      case 'jetpack_charge':
        soundEngine.playJetpack();
        this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xf97316, 14, 9);
        this.setAnnouncement('¡EMBESTIDA JETPACK!', 1.1);
        break;
      case 'eggman_shield':
        soundEngine.playShield();
        this.survivor.speedBuffTimer = cfg.duration;
        this.survivor.speedBuffMultiplier = 1.55;
        this.spawnShockwave3D(this.survivor.x, this.survivor.y, 4.4, 0xfacc15);
        this.setAnnouncement('¡ESCUDO MASTER PLAN!', 1.3);
        break;
      case 'badnik_turret': {
        soundEngine.playTurret();
        this.turret = {
          x: this.survivor.x,
          y: this.survivor.y,
          ttl: cfg.duration,
          fireTimer: 0.35,
          facingAngle: Math.atan2(this.exe.y - this.survivor.y, this.exe.x - this.survivor.x),
        };
        if (this.turretMesh) this.scene.remove(this.turretMesh);
        this.turretMesh = new THREE.Group();
        this.turretMesh.position.set(toWorldX(this.survivor.x), 0, toWorldZ(this.survivor.y));
        const tBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.65, 0.35, 12),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
        );
        tBase.position.y = 0.18;
        const tDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 })
        );
        tDome.position.y = 0.62;
        const tBarrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 0.65, 8),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 })
        );
        tBarrel.rotation.x = Math.PI / 2;
        tBarrel.position.set(0, 0.66, 0.42);
        this.turretMesh.add(tBase, tDome, tBarrel);
        this.scene.add(this.turretMesh);
        this.setAnnouncement('TORRETA BADNIK ACTIVA', 1.4);
        break;
      }
    }

    this.emitHud();
    return true;
  }

  private spawnProjectile(p: Projectile): void {
    this.projectiles.push(p);
    const g = new THREE.Group();
    if (p.kind === 'exe_orb') {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 10),
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0xef4444,
          emissiveIntensity: 1.4,
        })
      );
      g.add(m);
    } else if (p.kind === 'fleetway_bolt') {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 1.5, 8),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      m.rotation.z = Math.PI / 2;
      m.rotation.y = -p.spinAngle;
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      g.add(m, core);
    } else if (p.kind === 'tails_laser') {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1.3, 8),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      m.rotation.z = Math.PI / 2;
      m.rotation.y = -p.spinAngle;
      g.add(m);
    } else if (p.kind === 'eggman_plasma') {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xfacc15,
          emissiveIntensity: 1.4,
        })
      );
      g.add(m);
    } else {
      const h = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.65, 10),
        new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xbe185d, emissiveIntensity: 0.4 })
      );
      h.rotation.z = Math.PI / 2;
      g.add(h);
    }
    g.position.set(toWorldX(p.x), 1.0, toWorldZ(p.y));
    this.scene.add(g);
    this.projMeshes.set(p.id, g);
  }

  private spawnTrapMine(x: number, y: number): void {
    if (this.mines.length >= 5) {
      const oldest = this.mines.shift();
      if (oldest) {
        const oldMesh = this.mineMeshes.get(oldest.id);
        if (oldMesh) {
          this.scene.remove(oldMesh);
          this.mineMeshes.delete(oldest.id);
        }
      }
    }
    const id = this.nextId++;
    this.mines.push({
      id,
      x,
      y,
      radius: 30,
      damage: 18,
      ttl: 18,
      armTimer: 0.85,
    });
    const g = new THREE.Group();
    g.position.set(toWorldX(x), 0.06, toWorldZ(y));
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 20),
      new THREE.MeshBasicMaterial({
        color: 0xe11d48,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.5,
      })
    );
    core.position.y = 0.16;
    g.add(ring, core);
    this.scene.add(g);
    this.mineMeshes.set(id, g);
  }

  private damageAndStunExe(
    damage: number,
    stunSeconds: number,
    label: string,
    colorHex: number
  ): void {
    const hasStunArmor = this.exe.phase === 'STUNNED' || this.exeStunArmorTimer > 0;
    let dmgScale = hasStunArmor ? 0.5 : 1.0;
    if (this.exe.isFrenzy) dmgScale *= 0.85;
    const finalDamage = Math.max(4, Math.round(damage * dmgScale));

    this.exe.hp = Math.max(0, this.exe.hp - finalDamage);
    this.exe.hurtFlashTimer = 0.25;
    this.stats.damageDealt += finalDamage;

    const canStun = stunSeconds > 0 && !hasStunArmor;
    if (canStun) {
      const scaledStun = this.exe.isFrenzy ? stunSeconds * 0.78 : stunSeconds;
      this.exe.stunTimer = Math.max(this.exe.stunTimer, scaledStun);
      this.exe.phase = 'STUNNED';
      this.exe.phaseTimer = scaledStun;
      this.exe.teleportTarget = null;
      this.stats.stunsLanded += 1;

      const pushDir = normalize(this.exe.x - this.survivor.x, this.exe.y - this.survivor.y);
      this.exe.vx = pushDir.x * 320;
      this.exe.vy = pushDir.y * 320;
    }

    this.screenShake = Math.max(this.screenShake, canStun ? 0.45 : 0.2);
    soundEngine.playExeStun();
    this.spawnParticles3D(this.exe.x, this.exe.y, colorHex, canStun ? 16 : 8, 8);
    if (canStun) {
      this.setAnnouncement(`${label} (-${finalDamage} HP)`, 1.3);
    } else if (hasStunArmor && stunSeconds > 0) {
      this.setAnnouncement(`BLINDAJE (-${finalDamage} HP)`, 0.9);
    }

    if (this.exe.hp <= 0 && !this.ended) {
      this.finishVictory('knockout');
    }
  }

  private damageSurvivor(amount: number): void {
    if (this.ended) return;

    const rRuntime = this.survivor.abilities.r;
    const rCfg = SURVIVORS[this.survivorId].abilities.r;
    if (rCfg.kind === 'counter_shield' && rRuntime.activeRemaining > 0) {
      soundEngine.playParrySuccess();
      rRuntime.activeRemaining = 0;
      this.survivor.hp = Math.min(this.survivor.maxHp, this.survivor.hp + 15);
      this.survivor.invulnTimer = 0.8;
      this.spawnShockwave3D(this.survivor.x, this.survivor.y, 5.8, 0xf59e0b);
      this.damageAndStunExe(48, 2.6, '¡CONTRAATAQUE +15 HP!', 0xf59e0b);
      return;
    }

    const eRuntime = this.survivor.abilities.e;
    const eCfg = SURVIVORS[this.survivorId].abilities.e;
    if (eCfg.kind === 'eggman_shield' && eRuntime.activeRemaining > 0) {
      soundEngine.playParrySuccess();
      eRuntime.activeRemaining = 0;
      this.survivor.invulnTimer = 0.8;
      this.spawnShockwave3D(this.survivor.x, this.survivor.y, 5.5, 0xfacc15);
      this.damageAndStunExe(38, 2.4, '¡ESCUDO MASTER PLAN!', 0xfacc15);
      return;
    }

    if (
      eCfg.kind === 'guard_stance' &&
      eRuntime.activeRemaining > 0 &&
      dist(this.survivor.x, this.survivor.y, this.exe.x, this.exe.y) < 110
    ) {
      soundEngine.playParrySuccess();
      eRuntime.activeRemaining = 0;
      this.survivor.isGuarding = false;
      this.survivor.invulnTimer = 0.7;
      this.damageAndStunExe(40, 2.5, '¡CONTRAGOLPE DE KNUCKLES!', 0xf59e0b);
      return;
    }

    if (this.survivor.invulnTimer > 0) return;

    const finalDmg = this.survivor.isGuarding
      ? Math.max(3, Math.round(amount * 0.25))
      : amount;
    this.survivor.hp = Math.max(0, this.survivor.hp - finalDmg);
    this.survivor.invulnTimer = 0.95;
    this.survivor.hurtFlashTimer = 0.3;
    this.screenShake = Math.max(this.screenShake, 0.7);
    soundEngine.playPlayerHit();
    this.spawnParticles3D(this.survivor.x, this.survivor.y, 0xef4444, 14, 8);
    this.setAnnouncement(`¡GOLPE RECIBIDO! -${finalDmg} HP`, 1.1);

    const kb = normalize(this.survivor.x - this.exe.x, this.survivor.y - this.exe.y);
    this.survivor.vx = kb.x * 260;
    this.survivor.vy = kb.y * 260;

    if (this.survivor.hp <= 0 && !this.ended) {
      this.ended = true;
      soundEngine.playDefeat();
      this.emitHud();
      this.callbacks.onGameOver({ ...this.stats });
    }
  }

  private finishVictory(reason: VictoryReason): void {
    this.ended = true;
    this.stats.victoryReason = reason;
    soundEngine.playVictory();
    this.emitHud();
    this.callbacks.onVictory(reason, { ...this.stats });
  }

  private spawnRing(): void {
    for (let attempt = 0; attempt < 20; attempt++) {
      const rx = ARENA_MARGIN + 60 + Math.random() * (WORLD_WIDTH - (ARENA_MARGIN + 60) * 2);
      const ry = ARENA_MARGIN + 60 + Math.random() * (WORLD_HEIGHT - (ARENA_MARGIN + 60) * 2);
      if (!this.currentMap.obstacles.some((o) => pointInObstacle(rx, ry, 28, o))) {
        const id = this.nextId++;
        this.rings.push({ id, x: rx, y: ry, bobOffset: Math.random() * Math.PI * 2, ttl: 24 });
        const m = new THREE.Mesh(this.sharedRingGeo, this.sharedRingMat);
        m.position.set(toWorldX(rx), 0.75, toWorldZ(ry));
        m.castShadow = true;
        this.scene.add(m);
        this.ringMeshes.set(id, m);
        return;
      }
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.rafId = window.setTimeout(this.tick, 80);
        }
      };
      this.rafId = window.setTimeout(poll, 5);
    } else {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    if (!this.paused && !this.ended) {
      this.stepSimulation(dt);
    }
    this.syncVisualsAndCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private stepSimulation(dt: number): void {
    this.stats.elapsedTime += dt;
    this.lmsTimeRemaining = Math.max(0, this.lmsTimeRemaining - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 2.2);

    if (this.announcementTimer > 0) {
      this.announcementTimer -= dt;
      if (this.announcementTimer <= 0) this.announcement = null;
    }

    if (!this.frenzyTriggered && this.lmsTimeRemaining <= FRENZY_AT_REMAINING) {
      this.frenzyTriggered = true;
      this.exe.isFrenzy = true;
      soundEngine.updateFrenzyBgm(true);
      this.setAnnouncement(`¡FASE FRENESÍ! ${EXES[this.exeId].name.toUpperCase()} ACELERA`, 3.0);
    }

    if (!this.escapeTriggered && this.lmsTimeRemaining <= ESCAPE_UNLOCK_AT_REMAINING) {
      this.escapeTriggered = true;
      this.escapePortal.active = true;
      const spots = [
        { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
        { x: 260, y: 260 },
        { x: WORLD_WIDTH - 260, y: WORLD_HEIGHT - 260 },
      ];
      let best = spots[0];
      let bestD = -1;
      for (const s of spots) {
        const d = dist(s.x, s.y, this.exe.x, this.exe.y);
        if (d > bestD) {
          bestD = d;
          best = s;
        }
      }
      this.escapePortal.x = best.x;
      this.escapePortal.y = best.y;
      this.escapeGroup.visible = true;
      this.escapeGroup.position.set(toWorldX(best.x), 0, toWorldZ(best.y));
      soundEngine.playEscapeSpawn();
      this.setAnnouncement('¡ANILLO DE ESCAPE ABIERTO! CORRE AL PORTAL', 3.5);
    }

    if (this.lmsTimeRemaining <= 0 && !this.ended) {
      this.finishVictory('escape');
      return;
    }

    this.stepSurvivor(dt);
    this.stepExecutioner(dt);
    this.stepProjectiles(dt);
    this.stepWorld(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepSurvivor(dt: number): void {
    const s = this.survivor;
    const arch = SURVIVORS[this.survivorId];
    s.animTime += dt;
    s.invulnTimer = Math.max(0, s.invulnTimer - dt);
    s.hurtFlashTimer = Math.max(0, s.hurtFlashTimer - dt);
    s.speedBuffTimer = Math.max(0, s.speedBuffTimer - dt);
    s.swingAnimTimer = Math.max(0, s.swingAnimTimer - dt);
    if (s.speedBuffTimer <= 0) s.speedBuffMultiplier = 1;

    for (const slot of ABILITY_SLOTS) {
      s.abilities[slot].cooldownRemaining = Math.max(
        0,
        s.abilities[slot].cooldownRemaining - dt
      );
      s.abilities[slot].activeRemaining = Math.max(
        0,
        s.abilities[slot].activeRemaining - dt
      );
    }

    s.isFlying =
      arch.abilities.e.kind === 'flight' && s.abilities.e.activeRemaining > 0;
    s.isGuarding =
      arch.abilities.e.kind === 'guard_stance' && s.abilities.e.activeRemaining > 0;

    // 3D Vertical jump / flight height
    if (s.isFlying) {
      this.survivorHeightY = THREE.MathUtils.damp(this.survivorHeightY, 2.2, 8, dt);
      this.survivorVelY = 0;
    } else {
      this.survivorVelY -= 22 * dt;
      this.survivorHeightY += this.survivorVelY * dt;
      if (this.survivorHeightY <= 0) {
        this.survivorHeightY = 0;
        this.survivorVelY = 0;
      }
    }

    const qActive = s.abilities.q.activeRemaining > 0;
    const qKind = arch.abilities.q.kind;
    const spaceActive = s.abilities.space.activeRemaining > 0;

    let targetVx = 0;
    let targetVy = 0;

    if (
      qActive &&
      (qKind === 'dash_attack' || qKind === 'heavy_punch' || qKind === 'jetpack_charge')
    ) {
      const dashSpeed =
        qKind === 'dash_attack' ? 760 : qKind === 'jetpack_charge' ? 690 : 580;
      targetVx = s.dashDir.x * dashSpeed;
      targetVy = s.dashDir.y * dashSpeed;
      s.spinAngle += dt * 24;

      if (dist(s.x, s.y, this.exe.x, this.exe.y) < s.radius + this.exe.radius + 10) {
        s.abilities.q.activeRemaining = 0;
        if (qKind === 'dash_attack') {
          this.damageAndStunExe(36, 2.0, '¡DROP DASH!', 0x38bdf8);
        } else if (qKind === 'jetpack_charge') {
          this.damageAndStunExe(42, 2.1, '¡EMBESTIDA JETPACK!', 0xf97316);
        } else {
          this.damageAndStunExe(54, 2.6, '¡PUÑO METEORO!', 0xef4444);
        }
        s.invulnTimer = Math.max(s.invulnTimer, 0.35);
      }
    } else if (spaceActive) {
      targetVx = s.dashDir.x * 570;
      targetVy = s.dashDir.y * 570;
      s.spinAngle += dt * 22;
    } else {
      const move = this.getMoveInput();
      const ringBonus = s.rings >= 10 ? 1.08 : 1.0;
      const guardMult = s.isGuarding ? 0.55 : 1.0;
      const spd = s.baseSpeed * s.speedBuffMultiplier * ringBonus * guardMult;
      targetVx = move.x * spd;
      targetVy = move.y * spd;
      if (Math.hypot(move.x, move.y) > 0.05) {
        s.facingAngle = Math.atan2(move.y, move.x);
      }
    }

    s.vx += (targetVx - s.vx) * Math.min(1, dt * 16);
    s.vy += (targetVy - s.vy) * Math.min(1, dt * 16);

    s.x = clamp(s.x + s.vx * dt, ARENA_MARGIN + s.radius, WORLD_WIDTH - ARENA_MARGIN - s.radius);
    s.y = clamp(s.y + s.vy * dt, ARENA_MARGIN + s.radius, WORLD_HEIGHT - ARENA_MARGIN - s.radius);

    if (!s.isFlying) {
      for (const obs of this.currentMap.obstacles) {
        const res = resolveCircleObstacle(s.x, s.y, s.radius, obs);
        s.x = res.x;
        s.y = res.y;
      }
    }

    if (
      this.escapePortal.active &&
      dist(s.x, s.y, this.escapePortal.x, this.escapePortal.y) <=
        this.escapePortal.radius + s.radius * 0.4
    ) {
      this.finishVictory('escape');
    }
  }

  private stepExecutioner(dt: number): void {
    const e = this.exe;
    const diff = DIFFICULTIES[this.difficulty];
    const exeArch = EXES[e.exeId];
    e.animTime += dt;
    e.hurtFlashTimer = Math.max(0, e.hurtFlashTimer - dt);
    e.slowTimer = Math.max(0, e.slowTimer - dt);
    this.exeStunArmorTimer = Math.max(0, this.exeStunArmorTimer - dt);
    e.specialCooldown = Math.max(0, e.specialCooldown - dt);
    e.teleportCooldown = Math.max(0, e.teleportCooldown - dt);
    e.orbCooldown = Math.max(0, e.orbCooldown - dt);
    e.slashCooldown = Math.max(0, e.slashCooldown - dt);

    const toSurv = normalize(this.survivor.x - e.x, this.survivor.y - e.y);
    const distance = dist(e.x, e.y, this.survivor.x, this.survivor.y);
    const slashDmg = Math.round(diff.slashDamage * exeArch.damageMultiplier);

    if (e.phase === 'STUNNED') {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.vx *= Math.pow(0.05, dt);
      e.vy *= Math.pow(0.05, dt);
      if (e.stunTimer <= 0) {
        e.phase = 'CHASE';
        this.exeStunArmorTimer = 2.2;
      }
    } else if (e.phase === 'WINDUP_SLASH') {
      e.phaseTimer -= dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      e.facingAngle = Math.atan2(toSurv.y, toSurv.x);
      if (e.phaseTimer <= 0) {
        e.phase = 'LUNGE';
        e.phaseTimer = 0.22;
        e.lungeDir = toSurv;
        soundEngine.playExeSlash();
      }
    } else if (e.phase === 'LUNGE') {
      e.phaseTimer -= dt;
      const lungeSpd = (e.isFrenzy ? 640 : 560) * exeArch.speedMultiplier;
      e.vx = e.lungeDir.x * lungeSpd;
      e.vy = e.lungeDir.y * lungeSpd;
      if (distance < e.radius + this.survivor.radius + 14) {
        this.damageSurvivor(slashDmg);
        e.phase = 'RECOVERY';
        e.phaseTimer = 0.55;
        e.slashCooldown = 1.4;
      } else if (e.phaseTimer <= 0) {
        e.phase = 'RECOVERY';
        e.phaseTimer = 0.45;
        e.slashCooldown = 1.25;
      }
    } else if (e.phase === 'CHARGE_PREP') {
      // Kolossos brutal charge windup
      e.phaseTimer -= dt;
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.facingAngle = Math.atan2(toSurv.y, toSurv.x);
      e.lungeDir = toSurv;
      if (e.phaseTimer <= 0) {
        e.phase = 'CHARGING';
        e.phaseTimer = 0.72;
        soundEngine.playHeavyPunch();
      }
    } else if (e.phase === 'CHARGING') {
      e.phaseTimer -= dt;
      const chargeSpd = e.isFrenzy ? 680 : 610;
      e.vx = e.lungeDir.x * chargeSpd;
      e.vy = e.lungeDir.y * chargeSpd;
      if (distance < e.radius + this.survivor.radius + 16) {
        this.damageSurvivor(Math.round(slashDmg * 1.15));
        e.phase = 'RECOVERY';
        e.phaseTimer = 0.7;
      } else if (e.phaseTimer <= 0) {
        e.phase = 'RECOVERY';
        e.phaseTimer = 0.55;
      }
    } else if (e.phase === 'RECOVERY') {
      e.phaseTimer -= dt;
      e.vx *= 0.88;
      e.vy *= 0.88;
      if (e.phaseTimer <= 0) e.phase = 'CHASE';
    } else if (e.phase === 'TELEPORT_PREP') {
      e.phaseTimer -= dt;
      e.vx = 0;
      e.vy = 0;
      if (e.phaseTimer <= 0 && e.teleportTarget) {
        this.spawnParticles3D(e.x, e.y, 0xdc2626, 12, 7);
        e.x = e.teleportTarget.x;
        e.y = e.teleportTarget.y;
        e.teleportTarget = null;
        this.spawnParticles3D(e.x, e.y, 0xdc2626, 16, 8);
        this.setAnnouncement(
          e.exeId === 'fleetway' ? '¡CAOS DESATADO!' : 'I AM GOD',
          1.2
        );
        e.phase = 'RECOVERY';
        e.phaseTimer = 0.35;
      }
    } else {
      let baseSpd =
        (e.isFrenzy ? diff.exeFrenzySpeed : diff.exeBaseSpeed) *
        exeArch.speedMultiplier;
      if (e.slowTimer > 0) baseSpd *= 0.55;
      e.vx = toSurv.x * baseSpd;
      e.vy = toSurv.y * baseSpd;
      e.facingAngle = Math.atan2(toSurv.y, toSurv.x);

      if (distance < 98 && e.slashCooldown <= 0) {
        e.phase = 'WINDUP_SLASH';
        e.phaseTimer = e.isFrenzy ? 0.28 : 0.36;
      } else if (
        e.exeId === 'kolossos' &&
        distance > 180 &&
        distance < 480 &&
        e.specialCooldown <= 0
      ) {
        e.specialCooldown = e.isFrenzy ? 6.5 : 8.5;
        e.phase = 'CHARGE_PREP';
        e.phaseTimer = 0.55;
        this.setAnnouncement('¡EMBESTIDA DE KOLOSSOS!', 1.2);
      } else if (
        e.exeId === 'tripwire' &&
        e.specialCooldown <= 0
      ) {
        e.specialCooldown = e.isFrenzy ? 5.2 : 6.8;
        this.spawnTrapMine(e.x, e.y);
      } else if (
        (e.exeId === 'fleetway' || e.exeId === 'x2011') &&
        distance > 190 &&
        distance < 580 &&
        e.orbCooldown <= 0
      ) {
        const isBolt = e.exeId === 'fleetway';
        e.orbCooldown = isBolt
          ? e.isFrenzy
            ? 2.8
            : 3.8
          : e.isFrenzy
          ? 4.0
          : 5.4;
        const projSpd = isBolt ? 540 : e.isFrenzy ? 430 : 370;
        if (isBolt) soundEngine.playLaser();
        this.spawnProjectile({
          id: this.nextId++,
          owner: 'exe',
          kind: isBolt ? 'fleetway_bolt' : 'exe_orb',
          x: e.x + toSurv.x * 26,
          y: e.y + toSurv.y * 26,
          vx: toSurv.x * projSpd,
          vy: toSurv.y * projSpd,
          radius: 12,
          damage: Math.round(diff.orbDamage * exeArch.damageMultiplier),
          stunDuration: 0,
          ttl: 2.2,
          spinAngle: Math.atan2(toSurv.y, toSurv.x),
        });
      } else if (
        e.exeId !== 'kolossos' &&
        distance > 390 &&
        e.teleportCooldown <= 0
      ) {
        e.teleportCooldown = e.isFrenzy ? 9.5 : 13.0;
        const angle = Math.random() * Math.PI * 2;
        let tx = clamp(
          this.survivor.x + Math.cos(angle) * 175,
          ARENA_MARGIN + 50,
          WORLD_WIDTH - ARENA_MARGIN - 50
        );
        let ty = clamp(
          this.survivor.y + Math.sin(angle) * 175,
          ARENA_MARGIN + 50,
          WORLD_HEIGHT - ARENA_MARGIN - 50
        );
        for (const obs of this.currentMap.obstacles) {
          const res = resolveCircleObstacle(tx, ty, e.radius + 6, obs);
          tx = res.x;
          ty = res.y;
        }
        e.teleportTarget = { x: tx, y: ty };
        e.phase = 'TELEPORT_PREP';
        e.phaseTimer = 0.78;
        soundEngine.playExeTeleport();
      }
    }

    e.x = clamp(e.x + e.vx * dt, ARENA_MARGIN + e.radius, WORLD_WIDTH - ARENA_MARGIN - e.radius);
    e.y = clamp(e.y + e.vy * dt, ARENA_MARGIN + e.radius, WORLD_HEIGHT - ARENA_MARGIN - e.radius);
    for (const obs of this.currentMap.obstacles) {
      const res = resolveCircleObstacle(e.x, e.y, e.radius, obs);
      e.x = res.x;
      e.y = res.y;
    }
  }

  private stepProjectiles(dt: number): void {
    const alive: Projectile[] = [];
    for (const p of this.projectiles) {
      p.ttl -= dt;
      if (p.ttl <= 0) {
        const m = this.projMeshes.get(p.id);
        if (m) {
          this.scene.remove(m);
          this.projMeshes.delete(p.id);
        }
        continue;
      }

      if (p.kind === 'amy_hammer') {
        p.spinAngle += dt * 18;
        if (!p.returning && p.ttl < 0.62) p.returning = true;
        if (p.returning) {
          const toAmy = normalize(this.survivor.x - p.x, this.survivor.y - p.y);
          p.vx = toAmy.x * 680;
          p.vy = toAmy.y * 680;
          if (dist(p.x, p.y, this.survivor.x, this.survivor.y) < 26) {
            const m = this.projMeshes.get(p.id);
            if (m) {
              this.scene.remove(m);
              this.projMeshes.delete(p.id);
            }
            continue;
          }
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const mesh = this.projMeshes.get(p.id);
      if (mesh) {
        mesh.position.set(toWorldX(p.x), 1.0, toWorldZ(p.y));
        if (p.kind === 'amy_hammer') mesh.rotation.y = p.spinAngle;
      }

      if (
        p.kind === 'exe_orb' &&
        this.currentMap.obstacles.some((o) => pointInObstacle(p.x, p.y, p.radius * 0.7, o))
      ) {
        this.spawnParticles3D(p.x, p.y, 0xdc2626, 6, 5);
        if (mesh) {
          this.scene.remove(mesh);
          this.projMeshes.delete(p.id);
        }
        continue;
      }

      if (p.owner === 'exe') {
        if (dist(p.x, p.y, this.survivor.x, this.survivor.y) < p.radius + this.survivor.radius) {
          this.damageSurvivor(p.damage);
          if (mesh) {
            this.scene.remove(mesh);
            this.projMeshes.delete(p.id);
          }
          continue;
        }
      } else {
        if (dist(p.x, p.y, this.exe.x, this.exe.y) < p.radius + this.exe.radius) {
          const label =
            p.kind === 'tails_laser'
              ? '¡CAÑÓN LÁSER!'
              : p.kind === 'eggman_plasma'
              ? '¡PLASMA BADNIK!'
              : '¡MARTILLO BUMERÁN!';
          const col =
            p.kind === 'tails_laser'
              ? 0xfbbf24
              : p.kind === 'eggman_plasma'
              ? 0xf97316
              : 0xec4899;
          if (p.kind === 'eggman_plasma') {
            this.exe.slowTimer = Math.max(this.exe.slowTimer, 1.6);
          }
          this.damageAndStunExe(p.damage, p.stunDuration, label, col);
          if (p.kind === 'amy_hammer') {
            p.returning = true;
            p.damage = 0;
            p.stunDuration = 0;
          } else {
            if (mesh) {
              this.scene.remove(mesh);
              this.projMeshes.delete(p.id);
            }
            continue;
          }
        }
      }

      alive.push(p);
    }
    this.projectiles = alive;
  }

  private stepWorld(dt: number): void {
    // Springs
    this.springs.forEach((sp, idx) => {
      sp.compressTimer = Math.max(0, sp.compressTimer - dt);
      const mesh = this.springMeshes[idx];
      if (mesh) {
        mesh.scale.y = sp.compressTimer > 0 ? 0.65 : 1;
      }
      if (
        sp.compressTimer <= 0 &&
        dist(this.survivor.x, this.survivor.y, sp.x, sp.y) <
          sp.radius + this.survivor.radius
      ) {
        sp.compressTimer = 0.5;
        this.survivor.vx = sp.launchDir.x * 780;
        this.survivor.vy = sp.launchDir.y * 780;
        this.survivorVelY = 10.5;
        this.survivor.invulnTimer = Math.max(this.survivor.invulnTimer, 0.28);
        soundEngine.playSpringBounce();
        this.spawnParticles3D(sp.x, sp.y, 0xfbbf24, 10, 7);
      }
    });

    // Rings
    this.ringSpawnTimer -= dt;
    if (this.ringSpawnTimer <= 0 && this.rings.length < 8) {
      this.ringSpawnTimer = 4.2;
      this.spawnRing();
    }

    const nextRings: RingPickup[] = [];
    for (const r of this.rings) {
      r.ttl -= dt;
      r.bobOffset += dt * 3.8;
      const m = this.ringMeshes.get(r.id);
      if (r.ttl <= 0) {
        if (m) {
          this.scene.remove(m);
          this.ringMeshes.delete(r.id);
        }
        continue;
      }
      if (m) {
        m.rotation.y += dt * 3.2;
        m.position.y = 0.78 + Math.sin(r.bobOffset) * 0.16;
      }
      if (dist(this.survivor.x, this.survivor.y, r.x, r.y) < this.survivor.radius + 18) {
        this.survivor.rings += 1;
        this.stats.ringsCollected += 1;
        this.survivor.hp = Math.min(this.survivor.maxHp, this.survivor.hp + 8);
        soundEngine.playRingCollect();
        this.spawnParticles3D(r.x, r.y, 0xfbbf24, 8, 6);
        if (m) {
          this.scene.remove(m);
          this.ringMeshes.delete(r.id);
        }
        continue;
      }
      nextRings.push(r);
    }
    this.rings = nextRings;

    // Heal Zone
    if (this.healZones.length > 0) {
      const hz = this.healZones[0];
      hz.ttl -= dt;
      hz.tickTimer -= dt;
      if (this.healMesh) {
        this.healMesh.children[1].rotation.y += dt * 3;
      }
      if (hz.tickTimer <= 0) {
        hz.tickTimer = 1.0;
        if (dist(this.survivor.x, this.survivor.y, hz.x, hz.y) <= hz.radius) {
          const heal = Math.min(7, this.survivor.maxHp - this.survivor.hp);
          if (heal > 0) {
            this.survivor.hp += heal;
            soundEngine.playHeal();
          }
        }
      }
      if (hz.ttl <= 0) {
        this.healZones = [];
        if (this.healMesh) {
          this.scene.remove(this.healMesh);
          this.healMesh = null;
        }
      }
    }

    // Badnik Turret (Eggman R)
    if (this.turret) {
      this.turret.ttl -= dt;
      this.turret.fireTimer -= dt;
      this.turret.facingAngle = Math.atan2(
        this.exe.y - this.turret.y,
        this.exe.x - this.turret.x
      );
      if (this.turretMesh) {
        this.turretMesh.rotation.y = -this.turret.facingAngle + Math.PI / 2;
      }
      if (
        this.turret.fireTimer <= 0 &&
        dist(this.turret.x, this.turret.y, this.exe.x, this.exe.y) < 580
      ) {
        this.turret.fireTimer = 1.65;
        const dir = normalize(this.exe.x - this.turret.x, this.exe.y - this.turret.y);
        soundEngine.playTurret();
        this.spawnProjectile({
          id: this.nextId++,
          owner: 'survivor',
          kind: 'eggman_plasma',
          x: this.turret.x + dir.x * 20,
          y: this.turret.y + dir.y * 20,
          vx: dir.x * 640,
          vy: dir.y * 640,
          radius: 12,
          damage: 12,
          stunDuration: 0,
          ttl: 1.1,
          spinAngle: this.turret.facingAngle,
        });
      }
      if (this.turret.ttl <= 0) {
        this.turret = null;
        if (this.turretMesh) {
          this.scene.remove(this.turretMesh);
          this.turretMesh = null;
        }
      }
    }

    // Tripwire Mines
    const nextMines: TrapMine[] = [];
    for (const mine of this.mines) {
      mine.ttl -= dt;
      mine.armTimer = Math.max(0, mine.armTimer - dt);
      const mesh = this.mineMeshes.get(mine.id);
      if (mine.ttl <= 0) {
        if (mesh) {
          this.scene.remove(mesh);
          this.mineMeshes.delete(mine.id);
        }
        continue;
      }
      if (mesh) {
        const s = 1 + Math.sin(performance.now() * 0.008) * 0.1;
        mesh.scale.set(s, 1, s);
      }
      if (
        mine.armTimer <= 0 &&
        !this.survivor.isFlying &&
        dist(this.survivor.x, this.survivor.y, mine.x, mine.y) <
          mine.radius + this.survivor.radius * 0.7
      ) {
        this.spawnShockwave3D(mine.x, mine.y, 2.8, 0xe11d48);
        this.spawnParticles3D(mine.x, mine.y, 0xe11d48, 12, 8);
        this.damageSurvivor(mine.damage);
        if (mesh) {
          this.scene.remove(mesh);
          this.mineMeshes.delete(mine.id);
        }
        continue;
      }
      nextMines.push(mine);
    }
    this.mines = nextMines;
  }

  private syncVisualsAndCamera(dt: number): void {
    const s = this.survivor;
    const arch = SURVIVORS[this.survivorId];
    const sSpeed = Math.hypot(s.vx, s.vy);
    const isSpinning =
      (s.abilities.q.activeRemaining > 0 && arch.abilities.q.kind === 'dash_attack') ||
      s.abilities.space.activeRemaining > 0;

    // Survivor 3D Rig transform & limb animation
    this.survivorRig.root.position.set(
      toWorldX(s.x),
      this.survivorHeightY,
      toWorldZ(s.y)
    );
    // In Three.js +Z is toward viewer, facingAngle 0 is +X
    this.survivorRig.root.rotation.y = -s.facingAngle + Math.PI / 2;

    this.survivorRig.bodyGroup.visible = !isSpinning;
    this.survivorRig.spinBall.visible = isSpinning;
    if (isSpinning) {
      this.survivorRig.spinBall.rotation.x += dt * 24;
      this.survivorRig.spinBall.rotation.y += dt * 10;
    } else {
      const runCycle = s.animTime * (sSpeed > 25 ? 16 : 3);
      const stride = Math.min(1, sSpeed / 240) * 0.85;
      this.survivorRig.leftLeg.rotation.x = Math.sin(runCycle) * stride;
      this.survivorRig.rightLeg.rotation.x = -Math.sin(runCycle) * stride;
      this.survivorRig.leftArm.rotation.x = -Math.sin(runCycle) * stride * 0.8;
      this.survivorRig.rightArm.rotation.x =
        s.swingAnimTimer > 0
          ? -1.8 + (0.3 - s.swingAnimTimer) * 9
          : Math.sin(runCycle) * stride * 0.8;
      this.survivorRig.bodyGroup.rotation.x = stride * 0.16;
      if (this.survivorRig.tailsGroup) {
        this.survivorRig.tailsGroup.rotation.z += dt * (s.isFlying ? 24 : 4);
      }
    }

    if (this.survivorRig.shieldMesh) {
      this.survivorRig.shieldMesh.visible =
        ((arch.abilities.r.kind === 'counter_shield' && s.abilities.r.activeRemaining > 0) ||
          (arch.abilities.e.kind === 'eggman_shield' && s.abilities.e.activeRemaining > 0)) ||
        s.isGuarding;
    }
    this.survivorRig.root.visible =
      !(s.invulnTimer > 0 && Math.floor(s.animTime * 18) % 2 === 0);

    // Executioner 3D Rig transform & animation
    const e = this.exe;
    const eSpeed = Math.hypot(e.vx, e.vy);
    const hoverY =
      e.exeId === 'fleetway'
        ? 0.68 + Math.sin(e.animTime * 5) * 0.18
        : e.exeId === 'tripwire'
        ? 0.45 + Math.sin(e.animTime * 4) * 0.16
        : 0;
    this.exeRig.root.position.set(toWorldX(e.x), hoverY, toWorldZ(e.y));
    this.exeRig.root.rotation.y = -e.facingAngle + Math.PI / 2;
    const exeCycle = e.animTime * (eSpeed > 25 ? 14 : 3.5);
    const exeStride = Math.min(1, eSpeed / 220) * 0.85;
    this.exeRig.leftLeg.rotation.x = Math.sin(exeCycle) * exeStride;
    this.exeRig.rightLeg.rotation.x = -Math.sin(exeCycle) * exeStride;
    this.exeRig.leftArm.rotation.x =
      e.phase === 'WINDUP_SLASH' || e.phase === 'CHARGE_PREP'
        ? -1.4
        : -Math.sin(exeCycle) * 0.7;
    this.exeRig.rightArm.rotation.x =
      e.phase === 'WINDUP_SLASH' || e.phase === 'CHARGING'
        ? -1.4
        : Math.sin(exeCycle) * 0.7;
    this.exeRig.bodyGroup.rotation.z =
      e.phase === 'STUNNED' ? Math.sin(e.animTime * 18) * 0.16 : 0;
    if (this.exeRig.tailsGroup) {
      this.exeRig.tailsGroup.rotation.z = Math.sin(e.animTime * 6) * 0.25;
    }

    // Telegraph markers
    if (e.phase === 'TELEPORT_PREP' && e.teleportTarget) {
      this.teleportMarker.visible = true;
      this.teleportMarker.position.set(
        toWorldX(e.teleportTarget.x),
        0.06,
        toWorldZ(e.teleportTarget.y)
      );
      this.teleportMarker.rotation.z += dt * 6;
    } else {
      this.teleportMarker.visible = false;
    }

    if (e.phase === 'WINDUP_SLASH' || e.phase === 'CHARGE_PREP') {
      this.slashTelegraph.visible = true;
      this.slashTelegraph.position.set(toWorldX(e.x), 0.05, toWorldZ(e.y));
      this.slashTelegraph.rotation.z = -e.facingAngle;
    } else {
      this.slashTelegraph.visible = false;
    }

    // Escape Portal spin
    if (this.escapePortal.active) {
      this.escapeGroup.children[0].rotation.y += dt * 2.2;
      const sc = 1 + Math.sin(performance.now() * 0.005) * 0.08;
      this.escapeGroup.scale.set(sc, sc, sc);
    }

    // Particles 3D
    const nextParts: BurstParticle3D[] = [];
    for (const p of this.particles3D) {
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.1, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const sc = Math.max(0.1, p.life / p.maxLife);
      p.mesh.scale.set(sc, sc, sc);
      nextParts.push(p);
    }
    this.particles3D = nextParts;

    // Shockwaves 3D
    const nextSw: Shockwave3D[] = [];
    for (const sw of this.shockwaves3D) {
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 10);
      sw.alpha -= dt * 2.4;
      if (sw.alpha <= 0.02) {
        this.scene.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        sw.mesh.geometry.dispose();
        continue;
      }
      sw.mesh.scale.set(sw.radius, sw.radius, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = sw.alpha;
      nextSw.push(sw);
    }
    this.shockwaves3D = nextSw;

    // Smoothly damped 3D Chase Camera
    const targetX = toWorldX(s.x);
    const targetZ = toWorldZ(s.y);
    const targetFov = s.speedBuffTimer > 0 ? 59 : 52;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const shakeX =
      this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY =
      this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetX, 7.5, dt);
    this.camPos.y = THREE.MathUtils.damp(
      this.camPos.y,
      11.8 + this.survivorHeightY * 0.5,
      7.5,
      dt
    );
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetZ + 13.8, 7.5, dt);

    _vec3B.set(
      THREE.MathUtils.damp(this.camLook.x, targetX, 10, dt),
      1.0 + this.survivorHeightY * 0.4,
      THREE.MathUtils.damp(this.camLook.z, targetZ, 10, dt)
    );
    this.camLook.copy(_vec3B);

    this.camera.position.set(
      this.camPos.x + shakeX,
      this.camPos.y + shakeY,
      this.camPos.z
    );
    this.camera.lookAt(this.camLook);
  }

  public getSnapshot(): HudSnapshot {
    const arch = SURVIVORS[this.survivorId];
    return {
      survivorId: this.survivorId,
      exeId: this.exeId,
      mapId: this.mapId,
      survivorHp: Math.ceil(this.survivor.hp),
      survivorMaxHp: this.survivor.maxHp,
      survivorSpeed: Math.round(arch.baseSpeed * this.survivor.speedBuffMultiplier),
      survivorRings: this.survivor.rings,
      isInvulnerable: this.survivor.invulnTimer > 0,
      isFlying: this.survivor.isFlying,
      isGuarding: this.survivor.isGuarding,
      exeHp: Math.ceil(this.exe.hp),
      exeMaxHp: this.exe.maxHp,
      exePhase: this.exe.phase,
      exeIsFrenzy: this.exe.isFrenzy,
      exeDistance: Math.round(
        dist(this.survivor.x, this.survivor.y, this.exe.x, this.exe.y)
      ),
      lmsTimeRemaining: this.lmsTimeRemaining,
      lmsTotalTime: this.lmsTotalTime,
      escapePortalActive: this.escapePortal.active,
      abilities: {
        q: { ...this.survivor.abilities.q },
        e: { ...this.survivor.abilities.e },
        r: { ...this.survivor.abilities.r },
        space: { ...this.survivor.abilities.space },
      },
      announcement: this.announcement,
      stats: { ...this.stats },
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getSnapshot());
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.envTexture.dispose();
    this.floorTexture?.dispose();
    this.sharedRingGeo.dispose();
    this.sharedRingMat.dispose();
    this.sharedParticleGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
