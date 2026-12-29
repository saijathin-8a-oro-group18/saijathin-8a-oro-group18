import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  ArenaId,
  CalloutMessage,
  Difficulty,
  FighterId,
  FighterProfile,
  GameMode,
  GameSettings,
  MatchBanner,
  MatchHUDState,
  MatchResultSummary,
  ScreenId,
} from './types';
import { getArenaById, getFighterById } from './data';
import { buildStadium, type StadiumHandle } from './stadium';
import { createStickmanRig, type StickmanRig } from './stickman';
import { createGlowSpriteTexture } from './textures';
import { sound } from './audio';

interface FighterState {
  profile: FighterProfile;
  rig: StickmanRig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hp: number;
  maxHp: number;
  special: number;
  roundsWon: number;
  comboCount: number;
  comboResetTimer: number;
  attackKind: 'none' | 'jab' | 'cross' | 'uppercut' | 'kick' | 'special';
  attackTimer: number;
  attackDuration: number;
  attackHitApplied: boolean;
  attackStep: number;
  attackStepTimer: number;
  attackCooldown: number;
  blocking: boolean;
  blockStartTime: number;
  parryFlashTimer: number;
  hitTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: number;
  ko: boolean;
  koTimer: number;
  victory: boolean;
  aiDecisionTimer: number;
  aiDesiredMove: number;
  aiBlockTimer: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface EnergyProjectile {
  mesh: THREE.Group;
  light: THREE.PointLight;
  active: boolean;
  owner: 'p1' | 'p2';
  x: number;
  y: number;
  dir: number;
  speed: number;
  damage: number;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: MatchHUDState) => void;
  onMatchEnd: (summary: MatchResultSummary) => void;
  onContextLost: (lost: boolean) => void;
}

export interface MatchStartConfig {
  mode: GameMode;
  p1Id: FighterId;
  p2Id: FighterId;
  arenaId: ArenaId;
  stageLabel: string;
  difficulty: Difficulty;
}

const STAGE_HALF_WIDTH = 5.45;
const GRAVITY = 21;
const JUMP_VEL = 8.4;
const _lookTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class StickmanGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private arenaSpotLight: THREE.PointLight;

  private stadium: StadiumHandle;
  private currentArenaId: ArenaId = 'night';

  private p1: FighterState;
  private p2: FighterState;

  // FX pools
  private sparkPool: SparkParticle[] = [];
  private shockwavePool: Shockwave[] = [];
  private projectile: EnergyProjectile;
  private fxDisposables: Array<{ dispose: () => void }> = [];

  // Loop state
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private lastPerfTime = 0;
  private elapsedTime = 0;
  private hudEmitTimer = 0;

  // Match state
  private screen: ScreenId = 'menu';
  private mode: GameMode = 'QUICK FIGHT';
  private difficulty: Difficulty = 'PRO';
  private stageLabel = 'QUICK FIGHT';
  private round = 1;
  private maxRounds = 3;
  private timeLeft = 60;
  private timerAccum = 0;
  private score = 0;
  private maxCombo = 0;
  private damageDealt = 0;
  private perfectBlocks = 0;
  private lastComboOwner: 'p1' | 'p2' = 'p1';
  private comboId = 0;
  private matchPhase: 'idle' | 'intro' | 'fighting' | 'round_over' | 'match_over' = 'idle';
  private phaseTimer = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private cameraShake = 0;
  private crowdExcitement = 0.15;
  private settings: GameSettings = {
    muted: false,
    difficulty: 'PRO',
    touchControls: 'auto',
    cameraShake: true,
  };

  private banner: MatchBanner | null = null;
  private bannerTimer = 0;
  private callout: CalloutMessage | null = null;
  private calloutTimer = 0;
  private nextEventId = 1;
  private hitVignetteId = 0;
  private hitVignetteColor = '#ef4444';

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchBlock = false;
  private lastTapDir = 0;
  private lastTapTime = 0;
  private koFinishFlag = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    const initArena = getArenaById('night');
    this.scene.background = new THREE.Color(initArena.bgHex);
    this.scene.fog = new THREE.Fog(initArena.fogHex, initArena.fogNear, initArena.fogFar);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);
    this.camera.position.set(0, 3.2, 10.6);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Procedural studio environment for rich clearcoat & metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced neutral studio 3-point rig (pops glossy comic suits against dark charcoal)
    this.hemiLight = new THREE.HemisphereLight(
      initArena.hemiSkyHex,
      initArena.hemiGroundHex,
      1.05
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initArena.keyLightHex, initArena.keyLightIntensity);
    this.keyLight.position.set(5, 11, 9);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 34;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 8;
    this.keyLight.shadow.camera.bottom = -4;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(initArena.rimLightHex, initArena.rimLightIntensity);
    this.rimLight.position.set(-4, 6, -9);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    this.fillLight.position.set(-6, 4.5, 8);
    this.scene.add(this.fillLight);

    this.arenaSpotLight = new THREE.PointLight(0xffffff, 1.0, 20, 1.5);
    this.arenaSpotLight.position.set(0, 6.2, 3.2);
    this.scene.add(this.arenaSpotLight);

    // Build initial stadium
    this.stadium = buildStadium(initArena, this.maxAnisotropy);
    this.scene.add(this.stadium.group);

    // Create fighters
    this.p1 = this.createFighterState('blaze', -2.3, 1);
    this.p2 = this.createFighterState('darklord', 2.3, -1);
    this.scene.add(this.p1.rig.root, this.p1.rig.shadow, this.p1.rig.auraRing);
    this.scene.add(this.p2.rig.root, this.p2.rig.shadow, this.p2.rig.auraRing);

    // FX pools
    this.initFxPools();
    this.projectile = this.createProjectile();
    this.scene.add(this.projectile.mesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastPerfTime = performance.now();
    this.scheduleNextTick();
  }

  private createFighterState(id: FighterId, startX: number, facing: number): FighterState {
    const profile = getFighterById(id);
    const rig = createStickmanRig(profile);
    rig.root.position.set(startX, 0, 0);
    rig.shadow.position.set(startX, 0.018, 0);
    rig.auraRing.position.set(startX, 0.03, 0);
    return {
      profile,
      rig,
      x: startX,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      hp: 100,
      maxHp: 100,
      special: 0,
      roundsWon: 0,
      comboCount: 0,
      comboResetTimer: 0,
      attackKind: 'none',
      attackTimer: 0,
      attackDuration: 0.28,
      attackHitApplied: false,
      attackStep: 0,
      attackStepTimer: 0,
      attackCooldown: 0,
      blocking: false,
      blockStartTime: 0,
      parryFlashTimer: 0,
      hitTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: facing,
      ko: false,
      koTimer: 0,
      victory: false,
      aiDecisionTimer: 0.4,
      aiDesiredMove: 0,
      aiBlockTimer: 0,
    };
  }

  private initFxPools(): void {
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.fxDisposables.push(sparkGeo);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.fxDisposables.push(mat);
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
    }

    const waveGeo = new THREE.RingGeometry(0.28, 0.46, 32);
    this.fxDisposables.push(waveGeo);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.fxDisposables.push(mat);
      const mesh = new THREE.Mesh(waveGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwavePool.push({ mesh, life: 0, maxLife: 0.35, maxScale: 3.4 });
    }
  }

  private createProjectile(): EnergyProjectile {
    const mesh = new THREE.Group();
    const coreGeo = new THREE.SphereGeometry(0.32, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const core = new THREE.Mesh(coreGeo, coreMat);
    const haloTex = createGlowSpriteTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(2.2, 2.2, 1);

    const light = new THREE.PointLight(0x38bdf8, 4.5, 10);
    mesh.add(core, halo, light);
    mesh.visible = false;
    this.fxDisposables.push(coreGeo, coreMat, haloTex, haloMat);

    return {
      mesh,
      light,
      active: false,
      owner: 'p1',
      x: 0,
      y: 1.5,
      dir: 1,
      speed: 14.5,
      damage: 24,
      life: 0,
    };
  }

  private spawnSparks(x: number, y: number, colorHex: number, count: number, power = 1): void {
    let spawned = 0;
    for (let i = 0; i < this.sparkPool.length && spawned < count; i++) {
      const s = this.sparkPool[i];
      if (s.life > 0) continue;
      s.life = 0.25 + Math.random() * 0.22;
      s.maxLife = s.life;
      s.mesh.position.set(x, y, (Math.random() - 0.5) * 0.3);
      const ang = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 5.2) * power;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd + 1.4;
      s.vz = (Math.random() - 0.5) * 4 * power;
      (s.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
      s.mesh.scale.setScalar(0.8 + Math.random() * 0.9);
      s.mesh.visible = true;
      spawned++;
    }
  }

  private spawnShockwave(x: number, y: number, colorHex: number, maxScale = 3.2): void {
    for (const w of this.shockwavePool) {
      if (w.life > 0) continue;
      w.life = 0.32;
      w.maxLife = 0.32;
      w.maxScale = maxScale;
      w.mesh.position.set(x, y, 0.25);
      w.mesh.scale.setScalar(0.35);
      (w.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      w.mesh.visible = true;
      break;
    }
  }

  private setBanner(text: string, kind: MatchBanner['kind'], duration = 1.1): void {
    this.banner = { id: this.nextEventId++, text, kind };
    this.bannerTimer = duration;
  }

  private setCallout(text: string, tone: CalloutMessage['tone'] = 'neutral', duration = 1.4): void {
    this.callout = { id: this.nextEventId++, text, tone };
    this.calloutTimer = duration;
  }

  // --- Public API called by React UI ---

  public setScreen(screen: ScreenId): void {
    this.screen = screen;
    if (screen === 'menu' || screen === 'modes' || screen === 'heroes' || screen === 'bracket' || screen === 'settings') {
      this.matchPhase = 'idle';
      this.p1.victory = false;
      this.p2.victory = false;
      this.p1.ko = false;
      this.p2.ko = false;
      this.p1.x = -2.2;
      this.p2.x = 2.2;
      this.p1.y = 0;
      this.p2.y = 0;
      this.p1.facing = 1;
      this.p2.facing = -1;
      this.projectile.active = false;
      this.projectile.mesh.visible = false;
      this.banner = null;
      this.callout = null;
    }
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.difficulty = settings.difficulty;
    sound.setMuted(settings.muted);
  }

  public previewHero(id: FighterId): void {
    if (this.p1.profile.id === id) return;
    this.p1.profile = getFighterById(id);
    this.p1.rig.setProfile(this.p1.profile);
  }

  public previewOpponent(id: FighterId): void {
    if (this.p2.profile.id === id) return;
    this.p2.profile = getFighterById(id);
    this.p2.rig.setProfile(this.p2.profile);
  }

  public setArena(arenaId: ArenaId): void {
    if (this.currentArenaId === arenaId) return;
    this.currentArenaId = arenaId;
    const arena = getArenaById(arenaId);
    this.scene.remove(this.stadium.group);
    this.stadium.dispose();
    this.stadium = buildStadium(arena, this.maxAnisotropy);
    this.scene.add(this.stadium.group);

    this.scene.background = new THREE.Color(arena.bgHex);
    this.scene.fog = new THREE.Fog(arena.fogHex, arena.fogNear, arena.fogFar);
    this.hemiLight.color.setHex(arena.hemiSkyHex);
    this.hemiLight.groundColor.setHex(arena.hemiGroundHex);
    this.keyLight.color.setHex(arena.keyLightHex);
    this.keyLight.intensity = arena.keyLightIntensity;
    this.rimLight.color.setHex(arena.rimLightHex);
    this.rimLight.intensity = arena.rimLightIntensity;
    this.arenaSpotLight.color.setHex(arena.rimLightHex);
  }

  public startMatch(config: MatchStartConfig): void {
    sound.unlock();
    this.mode = config.mode;
    this.difficulty = config.difficulty;
    this.stageLabel = config.stageLabel;
    this.screen = 'playing';

    this.setArena(config.arenaId);
    this.previewHero(config.p1Id);
    this.previewOpponent(config.p2Id);

    this.round = 1;
    this.maxRounds = config.mode === 'PRACTICE MODE' ? 1 : 3;
    this.score = 0;
    this.maxCombo = 0;
    this.damageDealt = 0;
    this.perfectBlocks = 0;
    this.koFinishFlag = false;
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.p1.special = config.mode === 'PRACTICE MODE' ? 100 : 25;
    this.p2.special = config.mode === 'PRACTICE MODE' ? 100 : 15;

    this.startRound();
    this.emitHud();
  }

  private startRound(): void {
    this.resetFighterForRound(this.p1, -2.6, 1);
    this.resetFighterForRound(this.p2, 2.6, -1);
    this.timeLeft = this.mode === 'PRACTICE MODE' ? 99 : 60;
    this.timerAccum = 0;
    this.projectile.active = false;
    this.projectile.mesh.visible = false;
    this.slowMoTimer = 0;
    this.hitstopTimer = 0;
    this.crowdExcitement = 0.5;
    this.matchPhase = 'intro';
    this.phaseTimer = 1.2;
    this.setBanner(
      this.mode === 'PRACTICE MODE' ? 'PRACTICE ARENA' : `ROUND ${this.round}`,
      'round',
      0.95
    );
    sound.playBell();
  }

  private resetFighterForRound(f: FighterState, x: number, facing: number): void {
    f.x = x;
    f.y = 0;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.hp = f.maxHp;
    f.comboCount = 0;
    f.comboResetTimer = 0;
    f.attackKind = 'none';
    f.attackTimer = 0;
    f.attackCooldown = 0;
    f.attackStep = 0;
    f.attackStepTimer = 0;
    f.blocking = false;
    f.parryFlashTimer = 0;
    f.hitTimer = 0;
    f.dashTimer = 0;
    f.dashCooldown = 0;
    f.ko = false;
    f.koTimer = 0;
    f.victory = false;
    f.aiDecisionTimer = 0.35;
    f.aiBlockTimer = 0;
  }

  public pauseToggle(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
    } else if (this.screen === 'paused') {
      this.screen = 'playing';
      this.lastPerfTime = performance.now();
    }
  }

  // --- Touch / Button input helpers ---
  public setTouchMove(val: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(val, -1, 1);
  }
  public setTouchBlock(blocking: boolean): void {
    if (blocking && !this.touchBlock) {
      this.p1.blockStartTime = this.elapsedTime;
    }
    this.touchBlock = blocking;
  }
  public triggerP1Jump(): void {
    this.tryJump(this.p1);
  }
  public triggerP1Attack(heavy = false): void {
    this.tryAttack(this.p1, heavy ? 'kick' : 'combo');
  }
  public triggerP1Dash(): void {
    const dir = this.touchMoveX !== 0 ? Math.sign(this.touchMoveX) : this.p1.facing;
    this.tryDash(this.p1, dir);
  }
  public triggerP1Special(): void {
    this.trySpecial(this.p1, 'p1');
  }

  // --- Keyboard Input ---
  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const lower = e.key.toLowerCase();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (this.keys.has(lower) || e.repeat) {
      return;
    }
    this.keys.add(lower);

    if (lower === 'escape' || lower === 'p') {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.pauseToggle();
      }
      return;
    }

    if (this.screen !== 'playing' || this.matchPhase !== 'fighting') return;

    const is2P = this.mode === 'MULTIPLAYER';

    // Double-tap dash detection
    const tapLeft = is2P ? lower === 'a' : lower === 'a' || lower === 'arrowleft';
    const tapRight = is2P ? lower === 'd' : lower === 'd' || lower === 'arrowright';
    if (tapLeft || tapRight) {
      const dir = tapRight ? 1 : -1;
      if (this.lastTapDir === dir && this.elapsedTime - this.lastTapTime < 0.24) {
        this.tryDash(this.p1, dir);
      }
      this.lastTapDir = dir;
      this.lastTapTime = this.elapsedTime;
    }

    // P1 actions
    if (is2P) {
      if (lower === 'w') this.tryJump(this.p1);
      if (lower === 's') this.p1.blockStartTime = this.elapsedTime;
      if (lower === 'f') this.tryAttack(this.p1, 'combo');
      if (lower === 'g') this.tryAttack(this.p1, 'kick');
      if (lower === 'r') this.trySpecial(this.p1, 'p1');
      if (lower === 'shift') this.tryDash(this.p1, this.p1.facing);

      // P2 actions (shared keyboard!)
      if (lower === 'arrowup') this.tryJump(this.p2);
      if (lower === 'arrowdown') this.p2.blockStartTime = this.elapsedTime;
      if (lower === 'j' || lower === '1') this.tryAttack(this.p2, 'combo');
      if (lower === 'k' || lower === '2') this.tryAttack(this.p2, 'kick');
      if (lower === 'l' || lower === '3' || lower === 'enter') this.trySpecial(this.p2, 'p2');
    } else {
      if (lower === 'w' || lower === 'arrowup') this.tryJump(this.p1);
      if (lower === 'arrowdown' || lower === 'b' || lower === 'l') {
        this.p1.blockStartTime = this.elapsedTime;
      }
      if (code === 'Space' || lower === 'j' || lower === 'z') this.tryAttack(this.p1, 'combo');
      if (lower === 'k' || lower === 'x') this.tryAttack(this.p1, 'kick');
      if (lower === 's' || lower === 'u' || lower === 'e') this.trySpecial(this.p1, 'p1');
      if (lower === 'shift') this.tryDash(this.p1, this.getP1MoveInput() || this.p1.facing);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onResize = (): void => {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  // --- Combat Actions ---

  private getP1MoveInput(): number {
    const is2P = this.mode === 'MULTIPLAYER';
    let move = this.touchMoveX;
    if (this.keys.has('d') || (!is2P && this.keys.has('arrowright'))) move += 1;
    if (this.keys.has('a') || (!is2P && this.keys.has('arrowleft'))) move -= 1;
    return THREE.MathUtils.clamp(move, -1, 1);
  }

  private getP1Blocking(): boolean {
    const is2P = this.mode === 'MULTIPLAYER';
    if (this.touchBlock) return true;
    if (is2P) return this.keys.has('s');
    return this.keys.has('arrowdown') || this.keys.has('b') || this.keys.has('l');
  }

  private getP2MoveInput(): number {
    let move = 0;
    if (this.keys.has('arrowright')) move += 1;
    if (this.keys.has('arrowleft')) move -= 1;
    return move;
  }

  private tryJump(f: FighterState): void {
    if (this.matchPhase !== 'fighting' || f.ko || f.hitTimer > 0.08) return;
    if (f.y <= 0.02) {
      f.vy = JUMP_VEL;
      sound.playJump();
      this.spawnShockwave(f.x, 0.06, 0xe2e8f0, 1.35);
    }
  }

  private tryDash(f: FighterState, dir: number): void {
    if (this.matchPhase !== 'fighting' || f.ko || f.dashCooldown > 0 || f.hitTimer > 0.08) return;
    f.dashDir = dir >= 0 ? 1 : -1;
    f.dashTimer = 0.17;
    f.dashCooldown = 0.58;
    sound.playWhoosh(1.4);
    this.spawnShockwave(f.x, 0.9, f.profile.accentColor, 1.5);
  }

  private tryAttack(f: FighterState, type: 'combo' | 'kick'): void {
    if (this.matchPhase !== 'fighting' || f.ko || f.attackCooldown > 0 || f.hitTimer > 0.12) return;
    f.blocking = false;
    if (type === 'kick') {
      f.attackKind = 'kick';
      f.attackDuration = 0.36;
      f.attackCooldown = 0.42;
      sound.playWhoosh(0.85);
    } else {
      const nextStep = f.attackStepTimer > 0 ? (f.attackStep % 3) + 1 : 1;
      f.attackStep = nextStep;
      f.attackStepTimer = 0.65;
      if (nextStep === 1) {
        f.attackKind = 'jab';
        f.attackDuration = 0.22;
        f.attackCooldown = 0.24;
        sound.playWhoosh(1.2);
      } else if (nextStep === 2) {
        f.attackKind = 'cross';
        f.attackDuration = 0.25;
        f.attackCooldown = 0.28;
        sound.playWhoosh(1.0);
      } else {
        f.attackKind = 'uppercut';
        f.attackDuration = 0.34;
        f.attackCooldown = 0.38;
        f.vy = Math.max(f.vy, 2.8);
        sound.playWhoosh(0.75);
      }
    }
    f.attackTimer = 0;
    f.attackHitApplied = false;
    // Slight forward lunge
    f.vx = f.facing * (type === 'kick' ? 3.2 : 2.1);
  }

  private trySpecial(f: FighterState, owner: 'p1' | 'p2'): void {
    if (this.matchPhase !== 'fighting' || f.ko || f.attackCooldown > 0) return;
    if (f.special < 70) {
      if (owner === 'p1') {
        this.setCallout(`Charge Special: ${Math.round(f.special)}%`, 'neutral', 1.1);
      }
      return;
    }
    f.special = this.mode === 'PRACTICE MODE' ? 100 : 0;
    f.blocking = false;
    f.attackKind = 'special';
    f.attackTimer = 0;
    f.attackDuration = 0.46;
    f.attackCooldown = 0.56;
    f.attackHitApplied = true; // Handled by energy blast projectile!

    // Launch dramatic glowing energy wave projectile (Optic Blast uses fighter eye/visor color!)
    const blastColor = f.profile.id === 'blaze' ? f.profile.eyeColor : f.profile.accentColor;
    const blastY = f.profile.id === 'blaze' ? f.y + 1.88 : f.y + 1.45;
    this.projectile.active = true;
    this.projectile.owner = owner;
    this.projectile.x = f.x + f.facing * 0.85;
    this.projectile.y = blastY;
    this.projectile.dir = f.facing;
    this.projectile.speed = 14.5;
    this.projectile.damage = Math.round(f.profile.power * 2.15);
    this.projectile.life = 1.6;
    this.projectile.mesh.position.set(this.projectile.x, this.projectile.y, 0.05);
    this.projectile.mesh.visible = true;
    this.projectile.light.color.setHex(blastColor);
    const halo = this.projectile.mesh.children[1] as THREE.Sprite;
    (halo.material as THREE.SpriteMaterial).color.setHex(blastColor);

    this.spawnShockwave(f.x + f.facing * 0.5, blastY, blastColor, 3.6);
    this.spawnSparks(f.x + f.facing * 0.6, blastY, blastColor, 14, 1.3);
    this.setBanner(`${f.profile.specialName.toUpperCase()}!`, 'special', 0.9);
    this.cameraShake = 0.35;
    this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.45);
    sound.playSpecial();
  }

  private resolveHit(
    attacker: FighterState,
    defender: FighterState,
    attackerKey: 'p1' | 'p2',
    rawDamage: number,
    heavy: boolean,
    isSpecial: boolean
  ): void {
    const impactX = (attacker.x + defender.x) / 2;
    const impactY = Math.max(defender.y, attacker.y) + 1.35;

    // Timed parry check (within 0.24s of pressing block!)
    const parryWindow = defender.blocking && this.elapsedTime - defender.blockStartTime < 0.24;
    if (defender.blocking && !isSpecial) {
      if (parryWindow) {
        defender.parryFlashTimer = 0.32;
        defender.special = Math.min(100, defender.special + 24);
        attacker.vx = -attacker.facing * 4.5;
        attacker.hitTimer = 0.2;
        if (attackerKey === 'p2') {
          this.perfectBlocks++;
          this.score += 120;
        }
        this.spawnShockwave(impactX, impactY, 0xfbbf24, 2.8);
        this.spawnSparks(impactX, impactY, 0xfbbf24, 12, 1.1);
        this.setCallout('PERFECT PARRY!', 'gold', 1.15);
        this.hitstopTimer = 0.055;
        sound.playBlock(true);
        return;
      }

      // Standard chip-reduced block
      const chip = Math.max(1, Math.round(rawDamage * 0.16));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.special = Math.min(100, defender.special + 8);
      defender.vx = attacker.facing * (heavy ? 4.2 : 2.6);
      if (attackerKey === 'p2') {
        this.score += 25;
      }
      this.spawnSparks(impactX, impactY, defender.profile.accentColor, 6, 0.7);
      this.setCallout('BLOCKED', 'neutral', 0.85);
      sound.playBlock(false);
      return;
    }

    // Direct clean hit!
    const finalDamage = Math.max(
      4,
      Math.round(rawDamage / defender.profile.defense)
    );
    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.hitTimer = heavy || isSpecial ? 0.34 : 0.2;
    defender.attackKind = 'none';
    defender.vx = attacker.facing * (isSpecial ? 9.5 : heavy ? 6.4 : 3.6);
    if (attacker.attackKind === 'uppercut' || isSpecial) {
      defender.vy = Math.max(defender.vy, isSpecial ? 5.2 : 4.4);
    }

    // Build meter & combo
    attacker.comboCount++;
    attacker.comboResetTimer = 1.6;
    attacker.special = Math.min(100, attacker.special + (isSpecial ? 0 : heavy ? 16 : 11));
    defender.special = Math.min(100, defender.special + 8);
    this.lastComboOwner = attackerKey;
    this.comboId++;

    if (attackerKey === 'p1') {
      this.damageDealt += finalDamage;
      this.maxCombo = Math.max(this.maxCombo, attacker.comboCount);
      this.score += isSpecial ? 220 : (heavy ? 85 : 50) + attacker.comboCount * 15;
    }

    // Juicy VFX + audio + hitstop
    this.spawnSparks(
      impactX,
      impactY,
      isSpecial ? attacker.profile.accentColor : heavy ? 0xfbbf24 : 0xffffff,
      isSpecial ? 20 : heavy ? 14 : 9,
      isSpecial ? 1.4 : heavy ? 1.15 : 0.85
    );
    if (heavy || isSpecial) {
      this.spawnShockwave(impactX, impactY, isSpecial ? attacker.profile.accentColor : 0xfbbf24, isSpecial ? 3.8 : 2.3);
    }

    this.hitstopTimer = isSpecial ? 0.085 : heavy ? 0.055 : 0.032;
    this.cameraShake = isSpecial ? 0.42 : heavy ? 0.26 : 0.14;
    this.crowdExcitement = Math.min(1, this.crowdExcitement + (isSpecial ? 0.4 : 0.15));
    this.hitVignetteId++;
    this.hitVignetteColor = attackerKey === 'p1' ? attacker.profile.accentHex : '#ef4444';

    if (isSpecial) {
      sound.playKoBoom();
      this.slowMoTimer = 0.42;
      this.setCallout(`${attacker.profile.specialName.toUpperCase()} — ${finalDamage} DMG!`, 'gold', 1.45);
    } else {
      sound.playHit(heavy, attacker.comboCount);
      if (attacker.comboCount >= 3) {
        this.setCallout(`${attacker.comboCount} HIT COMBO!`, attackerKey === 'p1' ? 'hero' : 'villain', 1.15);
        if (attacker.comboCount === 4 || attacker.comboCount === 6) {
          sound.playCrowdCheer(0.8);
        }
      }
    }

    // Check KO
    if (defender.hp <= 0) {
      if (this.mode === 'PRACTICE MODE') {
        defender.hp = defender.maxHp;
        this.setCallout('TRAINING RESET', 'neutral', 1.0);
        return;
      }
      this.handleRoundKo(attacker, defender, attackerKey);
    }
  }

  private handleRoundKo(winner: FighterState, loser: FighterState, winnerKey: 'p1' | 'p2'): void {
    loser.ko = true;
    loser.koTimer = 0;
    winner.victory = true;
    winner.roundsWon++;
    this.koFinishFlag = true;
    this.matchPhase = 'round_over';
    this.phaseTimer = 2.6;
    this.slowMoTimer = 1.6;
    this.cameraShake = 0.55;
    this.crowdExcitement = 1.0;

    this.setBanner('K.O.!', 'ko', 2.0);
    this.setCallout(
      `${winner.profile.name} takes Round ${this.round}!`,
      winnerKey === 'p1' ? 'hero' : 'villain',
      2.2
    );
    this.spawnShockwave(loser.x, 1.1, 0xef4444, 4.5);
    this.spawnSparks(loser.x, 1.3, 0xfbbf24, 24, 1.45);
    sound.playKoBoom();
    sound.playBell();
  }

  private handleTimeOver(): void {
    const p1Win = this.p1.hp >= this.p2.hp;
    const winner = p1Win ? this.p1 : this.p2;
    const loser = p1Win ? this.p2 : this.p1;
    this.koFinishFlag = false;
    winner.victory = true;
    winner.roundsWon++;
    this.matchPhase = 'round_over';
    this.phaseTimer = 2.2;
    this.crowdExcitement = 0.85;
    this.setBanner('TIME OVER', 'round', 1.8);
    this.setCallout(`${winner.profile.name} wins on decision!`, p1Win ? 'hero' : 'villain', 1.9);
    loser.blocking = false;
    sound.playBell();
    sound.playCrowdCheer(0.95);
  }

  private finishMatch(): void {
    const p1Won = this.p1.roundsWon > this.p2.roundsWon;
    const draw = this.p1.roundsWon === this.p2.roundsWon;
    this.matchPhase = 'match_over';
    this.screen = 'result';
    const summary: MatchResultSummary = {
      won: p1Won,
      draw,
      winnerName: p1Won ? this.p1.profile.name : this.p2.profile.name,
      loserName: p1Won ? this.p2.profile.name : this.p1.profile.name,
      isMultiplayer: this.mode === 'MULTIPLAYER',
      mode: this.mode,
      score: this.score,
      maxCombo: this.maxCombo,
      damageDealt: this.damageDealt,
      perfectBlocks: this.perfectBlocks,
      koFinish: this.koFinishFlag,
      xpEarned: p1Won ? 160 + Math.round(this.score * 0.08) : 60,
      stageCleared: p1Won,
      championCrowned: false,
    };
    this.callbacks.onMatchEnd(summary);
  }

  // --- AI Controller ---
  private updateAI(ai: FighterState, target: FighterState, dt: number): void {
    ai.aiDecisionTimer -= dt;
    ai.aiBlockTimer = Math.max(0, ai.aiBlockTimer - dt);

    const diffScale =
      this.difficulty === 'ROOKIE' ? 0.62 : this.difficulty === 'LEGEND' ? 1.25 : 0.92;
    const dx = target.x - ai.x;
    const dist = Math.abs(dx);

    if (ai.aiDecisionTimer <= 0) {
      ai.aiDecisionTimer = Math.max(0.18, 0.56 / diffScale + Math.random() * 0.25);

      if (target.attackKind !== 'none' && dist < 2.5 && Math.random() < 0.34 * diffScale) {
        ai.aiBlockTimer = 0.42;
        ai.blockStartTime = this.elapsedTime;
      }

      if (dist > 2.1) {
        ai.aiDesiredMove = Math.sign(dx);
        if (Math.random() < 0.14 * diffScale) this.tryDash(ai, Math.sign(dx));
        if (Math.random() < 0.1 * diffScale) this.tryJump(ai);
      } else if (dist < 1.25) {
        ai.aiDesiredMove = Math.random() < 0.35 ? -Math.sign(dx) : 0;
      } else {
        ai.aiDesiredMove = Math.random() < 0.55 ? Math.sign(dx) * 0.4 : 0;
      }

      // Special attack trigger
      if (ai.special >= 70 && dist > 1.8 && dist < 6.5 && Math.random() < 0.32 * diffScale) {
        this.trySpecial(ai, 'p2');
      } else if (dist < 2.05 && Math.random() < 0.58 * diffScale) {
        this.tryAttack(ai, Math.random() < 0.32 ? 'kick' : 'combo');
      }
    }

    ai.blocking = ai.aiBlockTimer > 0 && ai.attackKind === 'none';
    if (!ai.blocking && ai.attackKind === 'none' && ai.dashTimer <= 0 && ai.hitTimer <= 0) {
      const moveSpeed = 4.5 * ai.profile.speed * Math.min(1.08, diffScale);
      ai.vx = THREE.MathUtils.lerp(ai.vx, ai.aiDesiredMove * moveSpeed, Math.min(1, dt * 10));
    }
  }

  private updateFighterPhysics(
    f: FighterState,
    opponent: FighterState,
    fKey: 'p1' | 'p2',
    dt: number,
    allowControl: boolean
  ): void {
    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    f.hitTimer = Math.max(0, f.hitTimer - dt);
    f.parryFlashTimer = Math.max(0, f.parryFlashTimer - dt);
    f.attackStepTimer = Math.max(0, f.attackStepTimer - dt);

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    if (f.ko) {
      f.koTimer += dt;
    }

    // Auto-face opponent unless actively dashing
    if (!f.ko && f.dashTimer <= 0) {
      const dx = opponent.x - f.x;
      if (Math.abs(dx) > 0.12) f.facing = dx >= 0 ? 1 : -1;
    }

    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      f.vx = f.dashDir * 11.2 * f.profile.speed;
    }

    // Attack progress & hit check
    if (f.attackKind !== 'none') {
      f.attackTimer += dt / f.attackDuration;
      if (f.attackTimer >= 0.36 && f.attackTimer <= 0.68 && !f.attackHitApplied && allowControl) {
        const reach = f.attackKind === 'kick' ? 2.25 : f.attackKind === 'uppercut' ? 2.1 : 1.98;
        const dist = Math.abs(opponent.x - f.x);
        const yDiff = Math.abs(opponent.y - f.y);
        if (dist <= reach && yDiff <= 1.55) {
          f.attackHitApplied = true;
          const mult =
            f.attackKind === 'uppercut' ? 1.35 : f.attackKind === 'kick' ? 1.2 : f.attackKind === 'cross' ? 1.05 : 0.85;
          this.resolveHit(
            f,
            opponent,
            fKey,
            f.profile.power * mult,
            f.attackKind === 'uppercut' || f.attackKind === 'kick',
            false
          );
        }
      }
      if (f.attackTimer >= 1) {
        f.attackKind = 'none';
        f.attackTimer = 0;
      }
    }

    // Damping horizontal velocity
    if (f.dashTimer <= 0) {
      f.vx *= Math.pow(0.001, dt);
    }

    // Position integration
    f.x += f.vx * dt;
    f.x = THREE.MathUtils.clamp(f.x, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);

    // Jump gravity
    if (f.y > 0 || f.vy !== 0) {
      f.y += f.vy * dt;
      f.vy -= GRAVITY * dt;
      if (f.y <= 0) {
        f.y = 0;
        if (f.vy < -5) {
          this.spawnShockwave(f.x, 0.05, 0x94a3b8, 1.15);
        }
        f.vy = 0;
      }
    }

    // Keep mesh & contact shadow synchronized
    f.rig.root.position.set(f.x, 0, 0);
    f.rig.shadow.position.set(f.x, 0.018, 0);
    f.rig.auraRing.position.set(f.x, 0.03, 0);

    const moveNorm = THREE.MathUtils.clamp((f.vx * f.facing) / 5.2, -1, 1);
    f.rig.updatePose({
      t: this.elapsedTime,
      dt,
      moveSpeed: moveNorm,
      facing: f.facing,
      y: f.y,
      velY: f.vy,
      attackKind: f.attackKind,
      attackTimer: f.attackTimer,
      blocking: f.blocking,
      parryFlash: f.parryFlashTimer > 0,
      hitTimer: f.hitTimer,
      dashing: f.dashTimer > 0,
      ko: f.ko,
      koTimer: f.koTimer,
      victory: f.victory,
      specialReady: f.special >= 70,
    });
  }

  private separateFighters(): void {
    const minSep = 0.92;
    const dx = this.p2.x - this.p1.x;
    const dist = Math.abs(dx);
    if (dist < minSep && Math.abs(this.p1.y - this.p2.y) < 1.1) {
      const push = (minSep - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      this.p1.x = THREE.MathUtils.clamp(this.p1.x - dir * push, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);
      this.p2.x = THREE.MathUtils.clamp(this.p2.x + dir * push, -STAGE_HALF_WIDTH, STAGE_HALF_WIDTH);
    }
  }

  private updateProjectile(dt: number): void {
    if (!this.projectile.active) return;
    this.projectile.life -= dt;
    this.projectile.x += this.projectile.dir * this.projectile.speed * dt;
    this.projectile.mesh.position.set(this.projectile.x, this.projectile.y, 0.06);
    this.projectile.mesh.rotation.z += dt * 12;

    const target = this.projectile.owner === 'p1' ? this.p2 : this.p1;
    const attacker = this.projectile.owner === 'p1' ? this.p1 : this.p2;
    const dist = Math.abs(this.projectile.x - target.x);
    const yDist = Math.abs(this.projectile.y - (target.y + 1.25));

    if (dist < 0.95 && yDist < 1.35 && this.matchPhase === 'fighting') {
      this.projectile.active = false;
      this.projectile.mesh.visible = false;
      this.resolveHit(attacker, target, this.projectile.owner, this.projectile.damage, true, true);
      return;
    }

    if (this.projectile.life <= 0 || Math.abs(this.projectile.x) > 8.2) {
      this.projectile.active = false;
      this.projectile.mesh.visible = false;
    }
  }

  private updateFx(dt: number): void {
    for (const s of this.sparkPool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 10;
      s.mesh.rotation.y += dt * 8;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = s.life / s.maxLife;
    }

    for (const w of this.shockwavePool) {
      if (w.life <= 0) continue;
      w.life -= dt;
      if (w.life <= 0) {
        w.mesh.visible = false;
        continue;
      }
      const p = 1 - w.life / w.maxLife;
      w.mesh.scale.setScalar(0.35 + p * w.maxScale);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }
  }

  private updateCamera(rawDt: number): void {
    const t = this.elapsedTime;

    if (this.screen === 'menu' || this.screen === 'modes' || this.screen === 'settings' || this.screen === 'bracket') {
      // Sweeping cinematic live stadium broadcast camera
      _desiredCamPos.set(Math.sin(t * 0.22) * 5.2, 3.6 + Math.sin(t * 0.35) * 0.4, 9.8 + Math.cos(t * 0.18) * 1.1);
      _lookTarget.set(0, 1.4, 0);
    } else if (this.screen === 'heroes') {
      // Hero showcase camera framing both fighters dramatically
      _desiredCamPos.set(-1.35 + Math.sin(t * 0.3) * 0.55, 2.35, 6.4);
      _lookTarget.set(-0.9, 1.35, 0);
    } else if (this.screen === 'result') {
      const winner = this.p1.roundsWon >= this.p2.roundsWon ? this.p1 : this.p2;
      _desiredCamPos.set(winner.x + Math.sin(t * 0.45) * 2.8, 2.55, 6.0);
      _lookTarget.set(winner.x, 1.45, 0);
    } else {
      // Dynamic fighting broadcast camera tracking fighter midpoint & spacing
      const midX = THREE.MathUtils.clamp((this.p1.x + this.p2.x) * 0.5, -2.5, 2.5);
      const sep = Math.abs(this.p1.x - this.p2.x);
      const zoomZ = THREE.MathUtils.clamp(6.8 + sep * 0.72, 7.2, 11.4);
      const midY = Math.max(this.p1.y, this.p2.y) * 0.35;
      _desiredCamPos.set(midX, 2.65 + midY + (this.slowMoTimer > 0 ? -0.45 : 0), this.slowMoTimer > 0 ? zoomZ * 0.78 : zoomZ);
      _lookTarget.set(midX, 1.32 + midY * 0.5, 0);
    }

    this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-6.5 * rawDt));

    if (this.cameraShake > 0 && this.settings.cameraShake) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.6;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.45;
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 1.9);
    } else {
      this.cameraShake = 0;
    }

    this.camera.lookAt(_lookTarget);
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      timeLeft: Math.ceil(this.timeLeft),
      round: this.round,
      maxRounds: this.maxRounds,
      score: this.score,
      combo: this.lastComboOwner === 'p1' ? this.p1.comboCount : this.p2.comboCount,
      comboOwner: this.lastComboOwner,
      comboId: this.comboId,
      mode: this.mode,
      stageLabel: this.stageLabel,
      slowMo: this.slowMoTimer > 0,
      hitVignetteId: this.hitVignetteId,
      hitVignetteColor: this.hitVignetteColor,
      p1: {
        id: this.p1.profile.id,
        name: this.p1.profile.name,
        title: this.p1.profile.title,
        specialName: this.p1.profile.specialName,
        uiHex: this.p1.profile.uiHex,
        hp: this.p1.hp,
        maxHp: this.p1.maxHp,
        special: this.p1.special,
        roundsWon: this.p1.roundsWon,
        blocking: this.p1.blocking,
        parryFlash: this.p1.parryFlashTimer > 0,
        hitFlash: this.p1.hitTimer > 0,
        dashing: this.p1.dashTimer > 0,
      },
      p2: {
        id: this.p2.profile.id,
        name: this.p2.profile.name,
        title: this.p2.profile.title,
        specialName: this.p2.profile.specialName,
        uiHex: this.p2.profile.uiHex,
        hp: this.p2.hp,
        maxHp: this.p2.maxHp,
        special: this.p2.special,
        roundsWon: this.p2.roundsWon,
        blocking: this.p2.blocking,
        parryFlash: this.p2.parryFlashTimer > 0,
        hitFlash: this.p2.hitTimer > 0,
        dashing: this.p2.dashTimer > 0,
      },
      banner: this.banner,
      callout: this.callout,
    });
  }

  private step(rawDt: number): void {
    const dtClamped = Math.min(rawDt, 0.05);

    if (this.screen === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Banner & callout timers run in real time
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dtClamped;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dtClamped;
      if (this.calloutTimer <= 0) this.callout = null;
    }

    // Hitstop freeze frame for juicy punch impact
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dtClamped;
      this.updateCamera(dtClamped);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Slow motion multiplier (super blasts & KO final blow!)
    let timeScale = 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= dtClamped;
      timeScale = 0.28;
    }
    const dt = dtClamped * timeScale;
    this.elapsedTime += dt;

    // Crowd excitement settles smoothly
    this.crowdExcitement = THREE.MathUtils.lerp(
      this.crowdExcitement,
      this.screen === 'playing' ? 0.28 : 0.16,
      dtClamped * 0.6
    );
    this.stadium.update(this.elapsedTime, dt, this.crowdExcitement);

    if (this.screen === 'playing') {
      if (this.matchPhase === 'intro') {
        this.phaseTimer -= dtClamped;
        if (this.phaseTimer <= 0) {
          this.matchPhase = 'fighting';
          this.setBanner('FIGHT!', 'fight', 0.8);
          sound.playCrowdCheer(0.75);
        }
      } else if (this.matchPhase === 'fighting') {
        // Countdown timer
        if (this.mode !== 'PRACTICE MODE') {
          this.timerAccum += dtClamped;
          if (this.timerAccum >= 1) {
            this.timerAccum -= 1;
            this.timeLeft = Math.max(0, this.timeLeft - 1);
            if (this.timeLeft <= 0) {
              this.handleTimeOver();
            }
          }
        } else {
          // Practice auto-refill special & HP slowly
          this.p1.special = Math.min(100, this.p1.special + dt * 20);
          this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + dt * 12);
        }

        // Player 1 movement & block
        const p1Block = this.getP1Blocking();
        this.p1.blocking = p1Block && this.p1.attackKind === 'none' && this.p1.dashTimer <= 0;
        if (!this.p1.blocking && this.p1.attackKind === 'none' && this.p1.dashTimer <= 0 && this.p1.hitTimer <= 0.08) {
          const move = this.getP1MoveInput();
          this.p1.vx = THREE.MathUtils.lerp(this.p1.vx, move * 5.6 * this.p1.profile.speed, Math.min(1, dt * 14));
        }

        // Player 2 (local human in 2P mode, otherwise AI)
        if (this.mode === 'MULTIPLAYER') {
          this.p2.blocking = this.keys.has('arrowdown') && this.p2.attackKind === 'none' && this.p2.dashTimer <= 0;
          if (!this.p2.blocking && this.p2.attackKind === 'none' && this.p2.dashTimer <= 0 && this.p2.hitTimer <= 0.08) {
            const move2 = this.getP2MoveInput();
            this.p2.vx = THREE.MathUtils.lerp(this.p2.vx, move2 * 5.6 * this.p2.profile.speed, Math.min(1, dt * 14));
          }
        } else if (this.mode === 'PRACTICE MODE') {
          this.p2.blocking = false;
          this.p2.vx = THREE.MathUtils.lerp(this.p2.vx, 0, Math.min(1, dt * 8));
        } else {
          this.updateAI(this.p2, this.p1, dt);
        }
      } else if (this.matchPhase === 'round_over') {
        this.phaseTimer -= dtClamped;
        if (this.phaseTimer <= 0) {
          const needed = Math.ceil(this.maxRounds / 2);
          if (this.p1.roundsWon >= needed || this.p2.roundsWon >= needed || this.round >= this.maxRounds) {
            this.finishMatch();
          } else {
            this.round++;
            this.startRound();
          }
        }
      }

      this.updateFighterPhysics(this.p1, this.p2, 'p1', dt, this.matchPhase === 'fighting');
      this.updateFighterPhysics(this.p2, this.p1, 'p2', dt, this.matchPhase === 'fighting');
      this.separateFighters();
      this.updateProjectile(dt);
    } else {
      // Idle showcase animations on menu / hero select / result screen
      this.p1.rig.updatePose({
        t: this.elapsedTime,
        dt,
        moveSpeed: 0,
        facing: 1,
        y: 0,
        velY: 0,
        attackKind: 'none',
        attackTimer: 0,
        blocking: false,
        parryFlash: false,
        hitTimer: 0,
        dashing: false,
        ko: false,
        koTimer: 0,
        victory: this.screen === 'result' && this.p1.roundsWon >= this.p2.roundsWon,
        specialReady: this.screen === 'heroes',
      });
      this.p2.rig.updatePose({
        t: this.elapsedTime + 1.3,
        dt,
        moveSpeed: 0,
        facing: -1,
        y: 0,
        velY: 0,
        attackKind: 'none',
        attackTimer: 0,
        blocking: false,
        parryFlash: false,
        hitTimer: 0,
        dashing: false,
        ko: false,
        koTimer: 0,
        victory: this.screen === 'result' && this.p2.roundsWon > this.p1.roundsWon,
        specialReady: false,
      });
    }

    this.updateFx(dt);
    this.updateCamera(dtClamped);
    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot ~20fps during active play (keeps React ultra crisp)
    this.hudEmitTimer += dtClamped;
    if (this.screen === 'playing' && this.hudEmitTimer >= 0.045) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastPerfTime) / 1000;
      this.lastPerfTime = now;
      this.step(rawDt);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.timeoutId = window.setTimeout(tick, 16);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.stadium.dispose();
    this.p1.rig.dispose();
    this.p2.rig.dispose();
    this.fxDisposables.forEach((d) => d.dispose());
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
