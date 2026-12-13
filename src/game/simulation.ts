import {
  WEAPON_TEMPLATES,
  calcPlayerStats,
  instantiateEquipment,
  requiredExpForLevel,
  rollLootForFloor
} from '../data/equipment';
import { spawnEnemyForFloor } from '../data/enemies';
import { rollStartGacha } from '../data/gacha';
import { TILE_SIZE, generateDungeon } from './dungeonGenerator';
import { createRng, type Rng } from './rng';
import type {
  CampLootItem,
  ChestRarity,
  EnemyState,
  FloatingText,
  FloorData,
  FloorDrop,
  GamePhase,
  PlayerEquipment,
  PlayerInput,
  PlayerState,
  ProjectileState,
  SfxEvent,
  SimulationSnapshot,
  VisualEffect
} from './types';

const EMPTY_INPUT: PlayerInput = {
  moveX: 0,
  moveY: 0,
  attack: false,
  skill: false,
  dash: false,
  heal: false
};

export class GameSimulation {
  public tick = 0;
  public phase: GamePhase = 'gacha';
  public floor = 1;
  public runSeed = 12345;
  public floorData!: FloorData;
  public players: PlayerState[] = [];
  public enemies: EnemyState[] = [];
  public projectiles: ProjectileState[] = [];
  public drops: FloorDrop[] = [];
  public effects: VisualEffect[] = [];
  public floatingTexts: FloatingText[] = [];
  public sfxQueue: SfxEvent[] = [];
  public stairsCountdown: number | null = null;
  public isCoop = false;

  private rng: Rng;
  private inputs = new Map<string, PlayerInput>();
  private prevInputs = new Map<string, PlayerInput>();
  private entityCounter = 1;
  private newlyExplored: number[] = [];

  constructor(
    playerSpecs: Array<{ id: string; name: string; colorIndex: 1 | 2 }>,
    runSeed: number
  ) {
    this.runSeed = runSeed >>> 0;
    this.rng = createRng(this.runSeed);
    this.isCoop = playerSpecs.length > 1;

    this.players = playerSpecs.map((spec) => {
      const defaultWeapon = instantiateEquipment(WEAPON_TEMPLATES[0], 'wood', 0, `init_${spec.id}`);
      const equip: PlayerEquipment = {
        weapon: defaultWeapon,
        armor: null,
        shield: null,
        accessory: null
      };
      const stats = calcPlayerStats(1, equip);
      this.inputs.set(spec.id, { ...EMPTY_INPUT });
      this.prevInputs.set(spec.id, { ...EMPTY_INPUT });
      return {
        id: spec.id,
        name: spec.name,
        colorIndex: spec.colorIndex,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 15,
        aimAngle: 0,
        targetEnemyId: null,
        level: 1,
        exp: 0,
        nextExp: requiredExpForLevel(1),
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        potions: 2,
        maxPotions: 3,
        equipment: equip,
        attackTimer: 0,
        skillTimer: 0,
        skillMaxCooldown: defaultWeapon.skillCooldown ?? 4.5,
        dashTimer: 0,
        dashCooldown: 0,
        dashDirX: 1,
        dashDirY: 0,
        invulnTimer: 0,
        defBuffTimer: 0,
        rosaryUsedFloor: false,
        downed: false,
        reviveProgress: 0,
        pendingChests: [],
        kills: 0,
        walkPhase: 0,
        swingTimer: 0,
        swingAngle: 0,
        gachaResult: null,
        campLoot: [],
        campReady: false
      };
    });
  }

  private nextId(prefix: string): string {
    return `${prefix}_${this.entityCounter++}`;
  }

  public setInput(playerId: string, input: PlayerInput): void {
    this.inputs.set(playerId, { ...input });
  }

  /**
   * 出発ガチャを実行し、全員引き終えたら B1F を開始する
   */
  public rollGachaForPlayer(playerId: string): PlayerState | null {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || p.gachaResult) return p ?? null;

    const gachaRng = createRng((this.runSeed ^ (p.colorIndex * 7919)) >>> 0);
    const result = rollStartGacha(gachaRng, `gacha_${p.id}_${this.runSeed}`);
    p.gachaResult = result;

    for (const item of result.items) {
      this.equipItem(p, item);
    }
    const stats = calcPlayerStats(p.level, p.equipment);
    p.maxHp = stats.maxHp;
    p.hp = stats.maxHp;
    p.skillMaxCooldown = p.equipment.weapon.skillCooldown ?? 4.5;

    return p;
  }

  public startExploringFromGacha(): void {
    this.floor = 1;
    this.loadFloor(1);
    this.phase = 'exploring';
  }

  public loadFloor(floor: number): void {
    this.floor = floor;
    const floorSeed = (this.runSeed + floor * 99991) >>> 0;
    this.floorData = generateDungeon(floor, floorSeed);
    this.rng = createRng(floorSeed ^ 0x9e3779b9);

    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.effects = [];
    this.floatingTexts = [];
    this.stairsCountdown = null;

    // プレイヤー配置
    this.players.forEach((p, idx) => {
      const offsetX = this.players.length > 1 ? (idx === 0 ? -22 : 22) : 0;
      p.x = this.floorData.spawnPoint.x + offsetX;
      p.y = this.floorData.spawnPoint.y;
      p.vx = 0;
      p.vy = 0;
      p.downed = false;
      p.reviveProgress = 0;
      p.rosaryUsedFloor = false;
      p.invulnTimer = 1.0;
      p.dashTimer = 0;
      p.attackTimer = 0;
      p.skillTimer = 0;
      p.campReady = false;
      p.campLoot = [];
      this.revealAround(p.x, p.y, 4);
    });

    // スタート部屋以外の部屋に敵を配置
    const rooms = this.floorData.rooms;
    for (let i = 1; i < rooms.length; i++) {
      const r = rooms[i];
      const baseCount = this.rng.int(2, 3) + Math.min(2, Math.floor((floor - 1) / 3));
      const count = this.isCoop ? baseCount + 1 : baseCount;
      for (let c = 0; c < count; c++) {
        const tx = this.rng.int(r.x + 1, r.x + r.w - 2);
        const ty = this.rng.int(r.y + 1, r.y + r.h - 2);
        const ex = (tx + 0.5) * TILE_SIZE;
        const ey = (ty + 0.5) * TILE_SIZE;
        this.enemies.push(spawnEnemyForFloor(floor, ex, ey, this.rng, this.players.length));
      }
    }
  }

  public equipItem(p: PlayerState, item: PlayerState['equipment']['weapon']): void {
    const prevMax = p.maxHp;
    switch (item.slot) {
      case 'weapon':
        p.equipment.weapon = item;
        p.skillMaxCooldown = item.skillCooldown ?? 4.5;
        break;
      case 'armor':
        p.equipment.armor = item;
        break;
      case 'shield':
        p.equipment.shield = item;
        break;
      case 'accessory':
        p.equipment.accessory = item;
        break;
    }
    const stats = calcPlayerStats(p.level, p.equipment);
    p.maxHp = stats.maxHp;
    const diff = stats.maxHp - prevMax;
    if (diff > 0) {
      p.hp = Math.min(p.maxHp, p.hp + diff);
    } else {
      p.hp = Math.min(p.maxHp, p.hp);
    }
  }

  public applyCampAction(
    playerId: string,
    lootId: string,
    action: 'equip' | 'discard'
  ): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    const loot = p.campLoot.find((l) => l.lootId === lootId);
    if (!loot || loot.status !== 'pending') return false;

    if (action === 'equip') {
      this.equipItem(p, loot.item);
      loot.status = 'equipped';
    } else {
      loot.status = 'discarded';
    }
    return true;
  }

  public setCampReady(playerId: string, ready: boolean): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    // 未確認アイテムがあれば自動で破棄扱いにして進める
    if (ready) {
      for (const l of p.campLoot) {
        if (l.status === 'pending') l.status = 'discarded';
      }
    }
    p.campReady = ready;

    if (this.players.every((pl) => pl.campReady)) {
      this.loadFloor(this.floor + 1);
      this.phase = 'exploring';
      return true;
    }
    return false;
  }

  public step(dt: number): void {
    if (this.phase !== 'exploring') return;
    this.tick++;

    this.updatePlayers(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
    this.checkStairsTransition(dt);
    this.checkGameOver();

    // prevInputs 更新
    for (const p of this.players) {
      const cur = this.inputs.get(p.id) ?? EMPTY_INPUT;
      this.prevInputs.set(p.id, { ...cur });
    }
  }

  private updatePlayers(dt: number): void {
    for (const p of this.players) {
      const stats = calcPlayerStats(p.level, p.equipment);
      p.maxHp = stats.maxHp;

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.defBuffTimer > 0) p.defBuffTimer = Math.max(0, p.defBuffTimer - dt);
      if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
      if (p.skillTimer > 0) p.skillTimer = Math.max(0, p.skillTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);

      if (p.downed) {
        p.vx = 0;
        p.vy = 0;
        continue;
      }

      // 装備リジェネ効果
      if (stats.hpRegen > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + stats.hpRegen * dt);
      }

      const input = this.inputs.get(p.id) ?? EMPTY_INPUT;
      const prev = this.prevInputs.get(p.id) ?? EMPTY_INPUT;

      // やくそう使用（エッジトリガー）
      if (input.heal && !prev.heal && p.potions > 0 && p.hp < p.maxHp) {
        p.potions--;
        const healAmt = Math.max(15, Math.round(p.maxHp * 0.5));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.pushFloatingText(p.x, p.y - 24, `+${healAmt}`, '#4ade80', 18);
        this.pushSfx('potion');
      }

      // 移動ベクトル正規化
      let mx = input.moveX;
      let my = input.moveY;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }

      // 回避ダッシュ開始
      if (input.dash && !prev.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
        p.dashTimer = 0.22;
        p.dashCooldown = 2.1;
        p.invulnTimer = Math.max(p.invulnTimer, 0.26);
        if (len > 0.1) {
          p.dashDirX = mx / len;
          p.dashDirY = my / len;
        } else {
          p.dashDirX = Math.cos(p.aimAngle);
          p.dashDirY = Math.sin(p.aimAngle);
        }
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'ring',
          x: p.x,
          y: p.y,
          radius: 26,
          angle: 0,
          color: '#bae6fd',
          life: 0.2,
          maxLife: 0.2
        });
      }

      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        const dashSpeed = stats.moveSpeed * 2.6;
        p.vx = p.dashDirX * dashSpeed;
        p.vy = p.dashDirY * dashSpeed;
      } else {
        p.vx = mx * stats.moveSpeed;
        p.vy = my * stats.moveSpeed;
        if (len > 0.1) {
          p.walkPhase += dt * 12;
        }
      }

      this.moveCircleWithWallSlide(p, p.vx * dt, p.vy * dt);
      this.revealAround(p.x, p.y, 4);

      // オートエイム（武器射程 + 80px以内の最寄り敵を自動ロック）
      const weapon = p.equipment.weapon;
      const aimRange = (weapon.attackRange ?? 90) + 110;
      let nearest: EnemyState | null = null;
      let nearestDist = aimRange;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = e;
        }
      }

      if (nearest) {
        p.targetEnemyId = nearest.id;
        p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else {
        p.targetEnemyId = null;
        if (len > 0.15) {
          p.aimAngle = Math.atan2(my, mx);
        }
      }

      // 通常攻撃（押しっぱなし連打対応）
      if (input.attack && p.attackTimer <= 0 && p.dashTimer <= 0) {
        this.performBasicAttack(p, stats);
      }

      // 武器固有スキル
      if (input.skill && !prev.skill && p.skillTimer <= 0) {
        this.performWeaponSkill(p, stats);
      }
    }

    // 2人協力時の蘇生処理
    if (this.players.length > 1) {
      for (const target of this.players) {
        if (!target.downed) {
          target.reviveProgress = 0;
          continue;
        }
        const rescuer = this.players.find(
          (other) =>
            other.id !== target.id &&
            !other.downed &&
            Math.hypot(other.x - target.x, other.y - target.y) <= 76
        );
        if (rescuer) {
          target.reviveProgress = Math.min(1, target.reviveProgress + dt / 2.5);
          if (target.reviveProgress >= 1) {
            target.downed = false;
            target.reviveProgress = 0;
            target.hp = Math.max(1, Math.round(target.maxHp * 0.4));
            target.invulnTimer = 1.6;
            this.pushFloatingText(target.x, target.y - 26, 'ふっかつ！', '#fde047', 18);
            this.pushSfx('revive');
          }
        } else {
          target.reviveProgress = Math.max(0, target.reviveProgress - dt * 0.35);
        }
      }
    }
  }

  private performBasicAttack(p: PlayerState, stats: ReturnType<typeof calcPlayerStats>): void {
    const weapon = p.equipment.weapon;
    const cat = weapon.weaponCategory ?? 'sword';
    const baseCd = weapon.attackCooldown ?? 0.38;
    p.attackTimer = Math.max(0.14, baseCd / stats.attackSpeedMul);
    p.swingTimer = 0.18;
    p.swingAngle = p.aimAngle;

    const isCrit = this.rng.chance(stats.critChance);

    switch (cat) {
      case 'sword': {
        this.pushSfx('slash');
        this.meleeArcDamage(p, stats.atk, p.aimAngle, Math.PI * 0.78, 92, isCrit, 180, '#fef08a');
        break;
      }
      case 'axe': {
        this.pushSfx('axe');
        this.meleeArcDamage(
          p,
          Math.round(stats.atk * 1.28),
          p.aimAngle,
          Math.PI * 0.9,
          98,
          isCrit,
          260,
          '#fdba74'
        );
        break;
      }
      case 'claw': {
        this.pushSfx('claw');
        this.meleeArcDamage(
          p,
          Math.round(stats.atk * 0.78),
          p.aimAngle,
          Math.PI * 0.65,
          76,
          isCrit,
          95,
          '#67e8f9'
        );
        break;
      }
      case 'staff': {
        this.pushSfx('magic');
        this.spawnProjectile(p, 'magic_bolt', p.aimAngle, 390, Math.round(stats.atk * 1.02), isCrit, '#f97316', 1.15, false);
        break;
      }
      case 'holy_staff': {
        this.pushSfx('holy');
        this.spawnProjectile(p, 'holy_bolt', p.aimAngle, 380, Math.round(stats.atk * 0.92), isCrit, '#fde047', 1.15, false);
        break;
      }
      case 'bow': {
        this.pushSfx('bow');
        const isBoomerang = weapon.name.includes('ブーメラン');
        this.spawnProjectile(
          p,
          isBoomerang ? 'boomerang' : 'arrow',
          p.aimAngle,
          isBoomerang ? 380 : 480,
          Math.round(stats.atk * 0.95),
          isCrit,
          isBoomerang ? '#38bdf8' : '#fde68a',
          isBoomerang ? 1.1 : 0.95,
          isBoomerang
        );
        break;
      }
    }
  }

  private performWeaponSkill(p: PlayerState, stats: ReturnType<typeof calcPlayerStats>): void {
    const weapon = p.equipment.weapon;
    const cat = weapon.weaponCategory ?? 'sword';
    const rawCd = weapon.skillCooldown ?? 5.0;
    const cd = Math.max(1.8, rawCd * (1 - stats.cdReduction));
    p.skillMaxCooldown = cd;
    p.skillTimer = cd;
    p.swingTimer = 0.25;
    p.swingAngle = p.aimAngle;

    switch (cat) {
      case 'sword': {
        // 回転斬り / かえん斬り（360度周囲斬撃）
        this.pushSfx('slash');
        const isFire = weapon.tier >= 5;
        this.meleeArcDamage(
          p,
          Math.round(stats.atk * 1.85),
          0,
          Math.PI * 2,
          122,
          true,
          280,
          isFire ? '#fb923c' : '#fde047'
        );
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'ring',
          x: p.x,
          y: p.y,
          radius: 122,
          angle: 0,
          color: isFire ? '#f97316' : '#facc15',
          life: 0.28,
          maxLife: 0.28
        });
        break;
      }
      case 'axe': {
        // 大地割り（前方衝撃波＋スタン）
        this.pushSfx('axe');
        const hitX = p.x + Math.cos(p.aimAngle) * 58;
        const hitY = p.y + Math.sin(p.aimAngle) * 58;
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'explosion',
          x: hitX,
          y: hitY,
          radius: 108,
          angle: 0,
          color: '#f59e0b',
          life: 0.35,
          maxLife: 0.35
        });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - hitX, e.y - hitY) <= 108 + e.radius) {
            this.damageEnemy(p, e, Math.round(stats.atk * 2.2), true, 240, p.aimAngle);
            e.stunTimer = Math.max(e.stunTimer, 1.8);
          }
        }
        break;
      }
      case 'staff': {
        // 大範囲魔法爆発（ロックオン位置または前方）
        this.pushSfx('magic');
        const target = p.targetEnemyId
          ? this.enemies.find((e) => e.id === p.targetEnemyId)
          : null;
        const ex = target ? target.x : p.x + Math.cos(p.aimAngle) * 160;
        const ey = target ? target.y : p.y + Math.sin(p.aimAngle) * 160;
        const isIce = weapon.templateId === 'w_staff_4';
        const color = isIce ? '#38bdf8' : weapon.tier >= 5 ? '#c084fc' : '#f97316';
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'explosion',
          x: ex,
          y: ey,
          radius: 118,
          angle: 0,
          color,
          life: 0.4,
          maxLife: 0.4
        });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - ex, e.y - ey) <= 118 + e.radius) {
            this.damageEnemy(p, e, Math.round(stats.atk * 2.15), true, 160, Math.atan2(e.y - ey, e.x - ex));
            if (isIce || weapon.tier >= 4) {
              e.slowTimer = Math.max(e.slowTimer, 3.0);
            }
          }
        }
        break;
      }
      case 'holy_staff': {
        // ヒールエリア（自分＋周囲の味方回復＋防御バフ）
        this.pushSfx('holy');
        const healRadius = 190;
        const healRatio = 0.35 + weapon.tier * 0.04;
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'heal_area',
          x: p.x,
          y: p.y,
          radius: healRadius,
          angle: 0,
          color: '#4ade80',
          life: 0.7,
          maxLife: 0.7
        });
        for (const ally of this.players) {
          if (ally.downed) continue;
          if (Math.hypot(ally.x - p.x, ally.y - p.y) <= healRadius) {
            const amount = Math.max(12, Math.round(ally.maxHp * healRatio));
            ally.hp = Math.min(ally.maxHp, ally.hp + amount);
            ally.defBuffTimer = 5.0;
            this.pushFloatingText(ally.x, ally.y - 26, `+${amount} 癒し!`, '#4ade80', 17);
          }
        }
        break;
      }
      case 'bow': {
        // 5方向マルチショット
        this.pushSfx('bow');
        const isBoomerang = weapon.name.includes('ブーメラン');
        for (let i = -2; i <= 2; i++) {
          const ang = p.aimAngle + i * 0.18;
          this.spawnProjectile(
            p,
            isBoomerang ? 'boomerang' : 'arrow',
            ang,
            isBoomerang ? 410 : 500,
            Math.round(stats.atk * 1.15),
            i === 0,
            isBoomerang ? '#22d3ee' : '#facc15',
            isBoomerang ? 1.15 : 1.0,
            isBoomerang
          );
        }
        break;
      }
      case 'claw': {
        // 疾風連撃（急接近＋無敵＋3連撃相当の大範囲ダメージ）
        this.pushSfx('claw');
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        this.moveCircleWithWallSlide(
          p,
          Math.cos(p.aimAngle) * 72,
          Math.sin(p.aimAngle) * 72
        );
        this.meleeArcDamage(
          p,
          Math.round(stats.atk * 2.05),
          p.aimAngle,
          Math.PI * 1.1,
          104,
          true,
          140,
          '#22d3ee'
        );
        break;
      }
    }
  }

  private meleeArcDamage(
    p: PlayerState,
    rawAtk: number,
    centerAngle: number,
    arcSpan: number,
    range: number,
    isCrit: boolean,
    knockback: number,
    color: string
  ): void {
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'slash',
      x: p.x,
      y: p.y,
      radius: range,
      angle: centerAngle,
      arc: arcSpan,
      color,
      life: 0.18,
      maxLife: 0.18
    });

    const isFullCircle = arcSpan >= Math.PI * 1.99;
    for (const e of [...this.enemies]) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + e.radius) continue;

      if (!isFullCircle) {
        const angleToEnemy = Math.atan2(dy, dx);
        let diff = angleToEnemy - centerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arcSpan / 2 + 0.25) continue;
      }
      this.damageEnemy(p, e, rawAtk, isCrit, knockback, Math.atan2(dy, dx));
    }
  }

  private spawnProjectile(
    p: PlayerState,
    kind: ProjectileState['kind'],
    angle: number,
    speed: number,
    damage: number,
    isCrit: boolean,
    color: string,
    life: number,
    pierce: boolean
  ): void {
    this.projectiles.push({
      id: this.nextId('proj'),
      ownerId: p.id,
      fromEnemy: false,
      kind,
      x: p.x + Math.cos(angle) * 16,
      y: p.y + Math.sin(angle) * 16,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: kind === 'boomerang' ? 11 : 7,
      damage,
      isCrit,
      life,
      maxLife: life,
      pierce,
      hitIds: [],
      returning: false,
      color
    });
  }

  private damageEnemy(
    attacker: PlayerState,
    enemy: EnemyState,
    atkPower: number,
    isCrit: boolean,
    knockback: number,
    knockAngle: number
  ): void {
    let dmg: number;
    if (enemy.isMetal) {
      dmg = isCrit ? 4 : 1;
    } else {
      const base = Math.max(1, atkPower - enemy.def * 0.5);
      const variance = this.rng.float(0.9, 1.1);
      dmg = Math.max(1, Math.round(base * variance * (isCrit ? 1.85 : 1)));
    }

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.12;
    this.moveCircleWithWallSlide(
      enemy,
      Math.cos(knockAngle) * knockback * 0.14,
      Math.sin(knockAngle) * knockback * 0.14
    );

    this.pushFloatingText(
      enemy.x,
      enemy.y - enemy.radius - 4,
      isCrit ? `かいしん! ${dmg}` : `${dmg}`,
      isCrit ? '#fde047' : '#ffffff',
      isCrit ? 17 : 14
    );
    this.pushSfx(isCrit ? 'crit' : 'hit');

    if (enemy.hp <= 0) {
      this.onEnemyDefeated(attacker, enemy);
    }
  }

  private onEnemyDefeated(attacker: PlayerState, enemy: EnemyState): void {
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
    attacker.kills++;

    // 経験値共有（ドラクエシンプル成長）
    this.grantExpToAll(enemy.expValue);

    // 撃破エフェクト
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'hit',
      x: enemy.x,
      y: enemy.y,
      radius: enemy.radius * 1.5,
      angle: 0,
      color: '#fde68a',
      life: 0.22,
      maxLife: 0.22
    });

    // 完全個別宝箱ドロップ（確率24%、メタルスライムは100%銀or金）
    if (enemy.isMetal || this.rng.chance(0.24)) {
      const goldChance = enemy.isMetal
        ? 0.45
        : Math.min(0.22, 0.05 + (this.floor - 1) * 0.02);
      const silverChance = enemy.isMetal
        ? 0.55
        : Math.min(0.4, 0.22 + (this.floor - 1) * 0.02);

      for (const pl of this.players) {
        const roll = this.rng.next();
        let rarity: ChestRarity = 'wood';
        if (roll < goldChance) rarity = 'gold';
        else if (roll < goldChance + silverChance) rarity = 'silver';

        this.drops.push({
          id: this.nextId('drop'),
          kind: 'chest',
          ownerId: pl.id,
          rarity,
          x: enemy.x + this.rng.float(-12, 12),
          y: enemy.y + this.rng.float(-12, 12),
          life: 60
        });
      }
    } else if (this.rng.chance(0.11)) {
      // 回復ポーション（やくそう）ドロップ
      this.drops.push({
        id: this.nextId('drop'),
        kind: 'potion',
        ownerId: null,
        x: enemy.x,
        y: enemy.y,
        life: 45
      });
    }
  }

  public grantExpToAll(amount: number): void {
    for (const p of this.players) {
      p.exp += amount;
      while (p.exp >= p.nextExp) {
        p.exp -= p.nextExp;
        p.level += 1;
        p.nextExp = requiredExpForLevel(p.level);
        const stats = calcPlayerStats(p.level, p.equipment);
        p.maxHp = stats.maxHp;
        p.hp = stats.maxHp; // レベルアップでHP全回復！
        p.downed = false;
        p.reviveProgress = 0;
        this.pushFloatingText(p.x, p.y - 34, `LEVEL UP! Lv.${p.level}`, '#fde047', 19);
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'levelup',
          x: p.x,
          y: p.y,
          radius: 56,
          angle: 0,
          color: '#fef08a',
          life: 0.65,
          maxLife: 0.65
        });
        this.pushSfx('levelup');
      }
    }
  }

  private updateEnemies(dt: number): void {
    const alivePlayers = this.players.filter((p) => !p.downed);
    if (alivePlayers.length === 0) return;

    for (const e of this.enemies) {
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      // 最寄り生存プレイヤーを探す
      let target = alivePlayers[0];
      let bestDist = Infinity;
      for (const pl of alivePlayers) {
        const d = Math.hypot(pl.x - e.x, pl.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = pl;
        }
      }

      // 離れすぎている敵は待機（部屋外からの暴走防止）
      if (bestDist > 420) continue;

      const angle = Math.atan2(target.y - e.y, target.x - e.x);
      const speedMul = e.slowTimer > 0 ? 0.55 : 1;
      e.walkPhase += dt * 8;

      if (e.aiType === 'ranged') {
        if (bestDist > 180) {
          this.moveCircleWithWallSlide(
            e,
            Math.cos(angle) * e.speed * speedMul * dt,
            Math.sin(angle) * e.speed * speedMul * dt
          );
        } else if (bestDist < 105) {
          this.moveCircleWithWallSlide(
            e,
            -Math.cos(angle) * e.speed * 0.7 * speedMul * dt,
            -Math.sin(angle) * e.speed * 0.7 * speedMul * dt
          );
        }
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 320) {
          e.actionTimer = 1.9;
          this.projectiles.push({
            id: this.nextId('eproj'),
            ownerId: 'enemy',
            fromEnemy: true,
            kind: 'enemy_bolt',
            x: e.x,
            y: e.y,
            vx: Math.cos(angle) * 235,
            vy: Math.sin(angle) * 235,
            radius: 7,
            damage: e.atk,
            isCrit: false,
            life: 1.7,
            maxLife: 1.7,
            pierce: false,
            hitIds: [],
            color: e.kind === 'dragon' ? '#f97316' : '#c084fc'
          });
        }
      } else if (e.aiType === 'dash') {
        e.actionTimer -= dt;
        const burst = e.actionTimer < 0.35 ? 2.1 : 1.0;
        if (e.actionTimer <= 0) e.actionTimer = 2.0;
        this.moveCircleWithWallSlide(
          e,
          Math.cos(angle) * e.speed * burst * speedMul * dt,
          Math.sin(angle) * e.speed * burst * speedMul * dt
        );
      } else {
        // chase / tank
        this.moveCircleWithWallSlide(
          e,
          Math.cos(angle) * e.speed * speedMul * dt,
          Math.sin(angle) * e.speed * speedMul * dt
        );
      }

      // 接触ダメージ
      if (bestDist <= e.radius + target.radius + 4 && e.attackTimer <= 0) {
        e.attackTimer = 0.85;
        this.damagePlayer(target, e.atk);
      }
    }
  }

  public damagePlayer(p: PlayerState, rawAtk: number): void {
    if (p.downed || p.invulnTimer > 0) return;
    const stats = calcPlayerStats(p.level, p.equipment);
    const effectiveDef = stats.def * (p.defBuffTimer > 0 ? 1.45 : 1);
    const dmg = Math.max(1, Math.round(rawAtk - effectiveDef * 0.45));

    p.hp -= dmg;
    p.invulnTimer = 0.55;
    this.pushFloatingText(p.x, p.y - 24, `-${dmg}`, '#f87171', 15);
    this.pushSfx('hurt');

    if (p.hp <= 0) {
      if (stats.hasRosary && !p.rosaryUsedFloor) {
        p.rosaryUsedFloor = true;
        p.hp = 1;
        p.invulnTimer = 1.4;
        this.pushFloatingText(p.x, p.y - 34, 'ロザリオが守った！', '#fbbf24', 16);
      } else {
        p.hp = 0;
        p.downed = true;
        p.reviveProgress = 0;
        this.pushFloatingText(p.x, p.y - 26, 'ダウン…！', '#ef4444', 17);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const nextList: ProjectileState[] = [];

    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.life <= 0) continue;

      // ブーメランの折り返し
      if (pr.kind === 'boomerang' && !pr.returning && pr.life < pr.maxLife * 0.5) {
        pr.returning = true;
        pr.hitIds = [];
      }
      if (pr.kind === 'boomerang' && pr.returning) {
        const owner = this.players.find((pl) => pl.id === pr.ownerId);
        if (owner) {
          const ang = Math.atan2(owner.y - pr.y, owner.x - pr.x);
          const spd = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(ang) * spd;
          pr.vy = Math.sin(ang) * spd;
          if (Math.hypot(owner.x - pr.x, owner.y - pr.y) < 20) continue;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // 壁衝突
      if (!pr.pierce && this.isPointWall(pr.x, pr.y)) {
        continue;
      }

      if (pr.fromEnemy) {
        let hitPlayer = false;
        for (const p of this.players) {
          if (p.downed) continue;
          if (Math.hypot(p.x - pr.x, p.y - pr.y) <= p.radius + pr.radius) {
            this.damagePlayer(p, pr.damage);
            hitPlayer = true;
            break;
          }
        }
        if (!hitPlayer) nextList.push(pr);
      } else {
        const owner = this.players.find((pl) => pl.id === pr.ownerId);
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (pr.hitIds.includes(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
            pr.hitIds.push(e.id);
            if (owner) {
              this.damageEnemy(
                owner,
                e,
                pr.damage,
                pr.isCrit,
                95,
                Math.atan2(pr.vy, pr.vx)
              );
            }
            if (!pr.pierce) {
              consumed = true;
              break;
            }
          }
        }
        if (!consumed) nextList.push(pr);
      }
    }

    this.projectiles = nextList;
  }

  private updateDrops(dt: number): void {
    // マップ配置の固定宝箱（完全個別回収）
    for (const chest of this.floorData.chests) {
      for (const p of this.players) {
        if (p.downed) continue;
        if (chest.collectedBy.includes(p.id)) continue;
        if (Math.hypot(p.x - chest.x, p.y - chest.y) <= p.radius + 24) {
          chest.collectedBy.push(p.id);
          p.pendingChests.push(chest.rarity);
          this.pushFloatingText(p.x, p.y - 28, '宝箱GET!', '#fde047', 15);
          this.pushSfx('chest');
        }
      }
    }

    // 敵ドロップ（個別宝箱 & 共有やくそう）
    const remain: FloorDrop[] = [];
    for (const d of this.drops) {
      d.life -= dt;
      if (d.life <= 0) continue;

      let picked = false;
      for (const p of this.players) {
        if (p.downed) continue;
        if (d.ownerId && d.ownerId !== p.id) continue;
        if (Math.hypot(p.x - d.x, p.y - d.y) <= p.radius + 26) {
          if (d.kind === 'chest' && d.rarity) {
            p.pendingChests.push(d.rarity);
            this.pushFloatingText(p.x, p.y - 28, '宝箱GET!', '#fde047', 15);
            this.pushSfx('chest');
            picked = true;
            break;
          } else if (d.kind === 'potion') {
            if (p.potions < p.maxPotions) {
              p.potions++;
              this.pushFloatingText(p.x, p.y - 26, 'やくそう+1', '#4ade80', 14);
            } else {
              const heal = Math.round(p.maxHp * 0.25);
              p.hp = Math.min(p.maxHp, p.hp + heal);
              this.pushFloatingText(p.x, p.y - 26, `+${heal}`, '#4ade80', 14);
            }
            this.pushSfx('potion');
            picked = true;
            break;
          }
        }
      }
      if (!picked) remain.push(d);
    }
    this.drops = remain;
  }

  private updateEffects(dt: number): void {
    this.effects = this.effects.filter((fx) => {
      fx.life -= dt;
      return fx.life > 0;
    });
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life -= dt;
      ft.y -= 28 * dt;
      return ft.life > 0;
    });
  }

  private checkStairsTransition(dt: number): void {
    const alive = this.players.filter((p) => !p.downed);
    if (alive.length === 0) return;

    const sx = this.floorData.stairsPoint.x;
    const sy = this.floorData.stairsPoint.y;
    const onStairs = alive.filter((p) => Math.hypot(p.x - sx, p.y - sy) <= 32);

    if (onStairs.length === 0) {
      this.stairsCountdown = null;
      return;
    }

    if (onStairs.length === alive.length) {
      this.enterCamp();
      return;
    }

    // 2人協力で片方だけ乗った場合は5秒カウントで合流
    if (this.stairsCountdown === null) {
      this.stairsCountdown = 5.0;
    } else {
      this.stairsCountdown = Math.max(0, this.stairsCountdown - dt);
      if (this.stairsCountdown <= 0) {
        this.enterCamp();
      }
    }
  }

  public enterCamp(): void {
    this.pushSfx('stairs');
    this.stairsCountdown = null;
    this.phase = 'camp';

    const lootRng = createRng((this.runSeed + this.floor * 7919) >>> 0);
    for (const p of this.players) {
      // 階段通過でHP30%自動回復・蘇生・やくそう補充
      p.downed = false;
      p.reviveProgress = 0;
      const healAmount = Math.round(p.maxHp * 0.3);
      p.hp = Math.min(p.maxHp, Math.max(1, p.hp) + healAmount);
      p.potions = Math.min(p.maxPotions, p.potions + 1);
      p.campReady = false;

      // 宝箱0個なら階層踏破ボーナスとして木の宝箱を1個付与
      const chests: ChestRarity[] =
        p.pendingChests.length > 0 ? [...p.pendingChests] : ['wood'];
      p.pendingChests = [];

      const loots: CampLootItem[] = chests.map((rarity, idx) => {
        const item = rollLootForFloor(
          this.floor + 1,
          rarity,
          lootRng,
          `camp_${this.floor}_${p.id}_${idx}_${this.entityCounter++}`
        );
        return {
          lootId: `loot_${this.floor}_${p.id}_${idx}`,
          rarity,
          item,
          status: 'pending'
        };
      });
      p.campLoot = loots;
    }
  }

  private checkGameOver(): void {
    if (this.players.length > 0 && this.players.every((p) => p.downed)) {
      this.phase = 'gameover';
      this.pushSfx('gameover');
    }
  }

  private isPointWall(wx: number, wy: number): boolean {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || tx >= this.floorData.width || ty < 0 || ty >= this.floorData.height) {
      return true;
    }
    return this.floorData.tiles[ty * this.floorData.width + tx] === 0;
  }

  private isCircleCollidingWall(cx: number, cy: number, radius: number): boolean {
    const minTx = Math.floor((cx - radius) / TILE_SIZE);
    const maxTx = Math.floor((cx + radius) / TILE_SIZE);
    const minTy = Math.floor((cy - radius) / TILE_SIZE);
    const maxTy = Math.floor((cy + radius) / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (
          tx < 0 ||
          tx >= this.floorData.width ||
          ty < 0 ||
          ty >= this.floorData.height ||
          this.floorData.tiles[ty * this.floorData.width + tx] === 0
        ) {
          const rx = tx * TILE_SIZE;
          const ry = ty * TILE_SIZE;
          const closestX = Math.max(rx, Math.min(cx, rx + TILE_SIZE));
          const closestY = Math.max(ry, Math.min(cy, ry + TILE_SIZE));
          const dx = cx - closestX;
          const dy = cy - closestY;
          if (dx * dx + dy * dy < radius * radius) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private moveCircleWithWallSlide(
    entity: { x: number; y: number; radius: number },
    dx: number,
    dy: number
  ): void {
    if (dx !== 0 && !this.isCircleCollidingWall(entity.x + dx, entity.y, entity.radius)) {
      entity.x += dx;
    }
    if (dy !== 0 && !this.isCircleCollidingWall(entity.x, entity.y + dy, entity.radius)) {
      entity.y += dy;
    }
  }

  private revealAround(wx: number, wy: number, tileRadius: number): void {
    const cx = Math.floor(wx / TILE_SIZE);
    const cy = Math.floor(wy / TILE_SIZE);
    for (let dy = -tileRadius; dy <= tileRadius; dy++) {
      for (let dx = -tileRadius; dx <= tileRadius; dx++) {
        if (dx * dx + dy * dy > tileRadius * tileRadius + 1) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (tx < 0 || tx >= this.floorData.width || ty < 0 || ty >= this.floorData.height) {
          continue;
        }
        const idx = ty * this.floorData.width + tx;
        if (this.floorData.explored[idx] === 0) {
          this.floorData.explored[idx] = 1;
          this.newlyExplored.push(idx);
        }
      }
    }
  }

  private pushFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number
  ): void {
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      size,
      life: 0.78,
      maxLife: 0.78
    });
  }

  private pushSfx(type: SfxEvent['type']): void {
    this.sfxQueue.push({ type });
  }

  public consumeSnapshot(): SimulationSnapshot {
    const sfxEvents = this.sfxQueue.splice(0, this.sfxQueue.length);
    const exploredDiff = this.newlyExplored.splice(0, this.newlyExplored.length);
    return {
      tick: this.tick,
      floor: this.floor,
      seed: this.floorData.seed,
      phase: this.phase,
      stairsCountdown: this.stairsCountdown,
      players: structuredClone(this.players),
      enemies: structuredClone(this.enemies),
      projectiles: structuredClone(this.projectiles),
      chests: structuredClone(this.floorData.chests),
      drops: structuredClone(this.drops),
      effects: structuredClone(this.effects),
      floatingTexts: structuredClone(this.floatingTexts),
      sfxEvents,
      exploredDiff: exploredDiff.length > 0 ? exploredDiff : undefined
    };
  }
}
