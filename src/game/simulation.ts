import {
  WEAPON_TEMPLATES,
  calcPlayerStats,
  evaluateEquipmentPower,
  instantiateEquipment,
  requiredExpForLevel,
  rollLootForFloor
} from '../data/equipment';
import { spawnEnemyByKind, spawnEnemyForFloor } from '../data/enemies';
import { rollStartGacha } from '../data/gacha';
import { getShopRerollCost, rollCampShopOffers } from '../data/passives';
import { TILE_SIZE, generateDungeon, packExplored } from './dungeonGenerator';
import { createRng, type Rng } from './rng';
import type {
  ChestRarity,
  ComputedStats,
  EnemyState,
  EquipmentItem,
  FloatingText,
  FloorData,
  FloorDrop,
  GamePhase,
  GroundTelegraph,
  HazardZone,
  LightningBolt,
  PlayerEquipment,
  PlayerInput,
  PlayerState,
  ProjectileState,
  SfxEvent,
  SimulationSnapshot,
  VisualEffect,
  WeaponSlotTarget
} from './types';

const EMPTY_INPUT: PlayerInput = {
  moveX: 0,
  moveY: 0,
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
  public hazards: HazardZone[] = [];
  public lightnings: LightningBolt[] = [];
  public groundTelegraphs: GroundTelegraph[] = [];
  public drops: FloorDrop[] = [];
  public effects: VisualEffect[] = [];
  public floatingTexts: FloatingText[] = [];
  public sfxQueue: SfxEvent[] = [];
  public isCoop = false;

  public waveCount = 1;
  public waveTimer = 12;
  public bannerText: string | null = null;
  private bannerTimer = 0;

  private rng: Rng;
  private inputs = new Map<string, PlayerInput>();
  private prevInputs = new Map<string, PlayerInput>();
  private entityCounter = 1;
  private pendingNetExplored: number[] = [];
  private pendingNetSfx: SfxEvent[] = [];
  private orbHitCooldowns = new Map<string, number>();

  constructor(
    playerSpecs: Array<{ id: string; name: string; colorIndex: 1 | 2 }>,
    runSeed: number
  ) {
    this.runSeed = runSeed >>> 0;
    this.rng = createRng(this.runSeed);
    this.isCoop = playerSpecs.length > 1;

    this.players = playerSpecs.map((spec) => {
      const defaultWeapon = instantiateEquipment(
        WEAPON_TEMPLATES[0],
        'N',
        'wood',
        [],
        `init_${spec.id}`
      );
      const equip: PlayerEquipment = {
        mainWeapon: defaultWeapon,
        subWeapon: null,
        armor: null,
        shield: null,
        accessory: null
      };
      const stats = calcPlayerStats(1, equip, {});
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
        gold: 0,
        equipment: equip,
        passives: {},
        mainAttackTimer: 0,
        mainSkillTimer: 1.5,
        mainSkillMaxCd: defaultWeapon.skillCooldown ?? 4.6,
        subAttackTimer: 0,
        subSkillTimer: 2.0,
        subSkillMaxCd: 5.0,
        orbAngle: 0,
        orbBurstTimer: 0,
        invulnTimer: 0,
        defBuffTimer: 0,
        slowTimer: 0,
        rosaryUsedFloor: false,
        downed: false,
        reviveProgress: 0,
        pendingChests: [],
        kills: 0,
        walkPhase: 0,
        swingTimer: 0,
        swingAngle: 0,
        gachaResult: null,
        campBag: [],
        campShop: [],
        campSoldGold: 0,
        campRerollCount: 0,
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

  public rollGachaForPlayer(playerId: string): PlayerState | null {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || p.gachaResult) return p ?? null;

    const gachaRng = createRng((this.runSeed ^ (p.colorIndex * 7919)) >>> 0);
    const result = rollStartGacha(gachaRng, `gacha_${p.id}_${this.runSeed}`);
    p.gachaResult = result;

    for (const item of result.items) {
      if (item.slot === 'weapon') {
        if (item === result.items[0]) {
          this.equipItem(p, item, 'mainWeapon');
        } else {
          this.equipItem(p, item, 'subWeapon');
        }
      } else {
        this.equipItem(p, item);
      }
    }
    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    p.maxHp = stats.maxHp;
    p.hp = stats.maxHp;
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
    this.hazards = [];
    this.lightnings = [];
    this.groundTelegraphs = [];
    this.drops = [];
    this.effects = [];
    this.floatingTexts = [];
    this.orbHitCooldowns.clear();
    this.pendingNetExplored = [];
    this.pendingNetSfx = [];
    this.sfxQueue = [];
    this.waveCount = 1;
    this.waveTimer = this.isCoop ? 10 : 12;
    this.bannerText = this.isCoop
      ? `B${floor}F 開始！2人協力：強敵＆増援に注意！`
      : `B${floor}F 開始！`;
    this.bannerTimer = 2.4;

    this.players.forEach((p, idx) => {
      const offsetX = this.players.length > 1 ? (idx === 0 ? -22 : 22) : 0;
      p.x = this.floorData.spawnPoint.x + offsetX;
      p.y = this.floorData.spawnPoint.y;
      p.vx = 0;
      p.vy = 0;
      p.downed = false;
      p.reviveProgress = 0;
      p.slowTimer = 0;
      p.rosaryUsedFloor = false;
      p.invulnTimer = 1.0;
      p.mainAttackTimer = 0.2;
      p.subAttackTimer = 0.35;
      p.mainSkillTimer = 1.8;
      p.subSkillTimer = 2.4;
      p.orbBurstTimer = 0;
      p.campReady = false;
      p.campBag = [];
      p.campShop = [];
      const stats = calcPlayerStats(p.level, p.equipment, p.passives);
      p.maxHp = stats.maxHp;
      p.hp = Math.min(p.maxHp, p.hp);
      this.revealAround(p.x, p.y, 4);
    });

    // 初期配置：ソロは部屋ごと3〜5体、2人協力時は1.55倍
    const rooms = this.floorData.rooms;
    for (let i = 1; i < rooms.length; i++) {
      const r = rooms[i];
      const baseCount = this.rng.int(3, 5) + Math.min(2, Math.floor((floor - 1) / 3));
      const count = this.isCoop ? Math.round(baseCount * 1.55) : baseCount;
      for (let c = 0; c < count; c++) {
        const tx = this.rng.int(r.x + 1, r.x + r.w - 2);
        const ty = this.rng.int(r.y + 1, r.y + r.h - 2);
        const ex = (tx + 0.5) * TILE_SIZE;
        const ey = (ty + 0.5) * TILE_SIZE;
        this.enemies.push(spawnEnemyForFloor(floor, ex, ey, this.rng, this.players.length, false));
      }
    }

    // 階段部屋ガーディアン（エリート常駐：ソロ1体／2人2体）
    const guardianCount = this.isCoop ? 2 : 1;
    for (let g = 0; g < guardianCount; g++) {
      const angle = (Math.PI * 2 * g) / guardianCount + 0.4;
      const gx = this.floorData.stairsPoint.x + Math.cos(angle) * 44;
      const gy = this.floorData.stairsPoint.y + Math.sin(angle) * 44;
      this.enemies.push(spawnEnemyForFloor(floor, gx, gy, this.rng, this.players.length, true));
    }
  }

  public equipItem(
    p: PlayerState,
    item: EquipmentItem,
    targetSlot: WeaponSlotTarget = 'mainWeapon'
  ): EquipmentItem | null {
    const prevMax = p.maxHp;
    let previous: EquipmentItem | null = null;

    switch (item.slot) {
      case 'weapon':
        if (targetSlot === 'subWeapon') {
          previous = p.equipment.subWeapon;
          p.equipment.subWeapon = item;
          p.subSkillMaxCd = (item.skillCooldown ?? 5.0) * 1.2;
        } else {
          previous = p.equipment.mainWeapon;
          p.equipment.mainWeapon = item;
          p.mainSkillMaxCd = item.skillCooldown ?? 4.6;
        }
        break;
      case 'armor':
        previous = p.equipment.armor;
        p.equipment.armor = item;
        break;
      case 'shield':
        previous = p.equipment.shield;
        p.equipment.shield = item;
        break;
      case 'accessory':
        previous = p.equipment.accessory;
        p.equipment.accessory = item;
        break;
    }

    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    p.maxHp = stats.maxHp;
    const diff = stats.maxHp - prevMax;
    if (diff > 0) {
      p.hp = Math.min(p.maxHp, p.hp + diff);
    } else {
      p.hp = Math.min(p.maxHp, p.hp);
    }
    return previous;
  }

  /**
   * キャンプ用：バッグのアイテムを装備し、外れた旧装備をバッグに戻す（何度でも付け替え直し可能）
   */
  public equipFromCampBag(
    playerId: string,
    itemUid: string,
    targetSlot: WeaponSlotTarget = 'mainWeapon'
  ): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    const idx = p.campBag.findIndex((it) => it.uid === itemUid);
    if (idx === -1) return false;

    const chosen = p.campBag.splice(idx, 1)[0];
    const replaced = this.equipItem(p, chosen, targetSlot);
    if (replaced) {
      p.campBag.push(replaced);
    }
    p.campReady = false;
    return true;
  }

  public unequipSubWeapon(playerId: string): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || !p.equipment.subWeapon) return false;
    const oldSub = p.equipment.subWeapon;
    p.equipment.subWeapon = null;
    p.campBag.push(oldSub);
    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    p.maxHp = stats.maxHp;
    p.hp = Math.min(p.maxHp, p.hp);
    p.campReady = false;
    return true;
  }

  public swapWeaponsInCamp(playerId: string): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || !p.equipment.subWeapon) return false;
    const tmp = p.equipment.mainWeapon;
    p.equipment.mainWeapon = p.equipment.subWeapon;
    p.equipment.subWeapon = tmp;
    p.mainSkillMaxCd = p.equipment.mainWeapon.skillCooldown ?? 4.6;
    p.subSkillMaxCd = (p.equipment.subWeapon.skillCooldown ?? 5.0) * 1.2;
    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    p.maxHp = stats.maxHp;
    p.hp = Math.min(p.maxHp, p.hp);
    p.campReady = false;
    return true;
  }

  public sellAllCampBag(playerId: string): number {
    if (this.phase !== 'camp') return 0;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || p.campBag.length === 0) return 0;
    const earned = p.campBag.reduce((sum, item) => sum + item.sellPrice, 0);
    p.gold += earned;
    p.campSoldGold += earned;
    p.campBag = [];
    return earned;
  }

  /**
   * おすすめ最強装備を5枠へ自動装備し、残りをバッグへ戻す
   */
  public autoEquipBestInCamp(playerId: string): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;

    const prevMax = p.maxHp;
    const pool: EquipmentItem[] = [p.equipment.mainWeapon];
    if (p.equipment.subWeapon) pool.push(p.equipment.subWeapon);
    if (p.equipment.armor) pool.push(p.equipment.armor);
    if (p.equipment.shield) pool.push(p.equipment.shield);
    if (p.equipment.accessory) pool.push(p.equipment.accessory);
    pool.push(...p.campBag);

    const byScore = (a: EquipmentItem, b: EquipmentItem) =>
      evaluateEquipmentPower(b) - evaluateEquipmentPower(a);

    const weapons = pool.filter((i) => i.slot === 'weapon').sort(byScore);
    const armors = pool.filter((i) => i.slot === 'armor').sort(byScore);
    const shields = pool.filter((i) => i.slot === 'shield').sort(byScore);
    const accessories = pool.filter((i) => i.slot === 'accessory').sort(byScore);

    p.equipment.mainWeapon = weapons[0];
    p.equipment.subWeapon = weapons[1] ?? null;
    p.equipment.armor = armors[0] ?? null;
    p.equipment.shield = shields[0] ?? null;
    p.equipment.accessory = accessories[0] ?? null;

    const equippedUids = new Set<string>([p.equipment.mainWeapon.uid]);
    if (p.equipment.subWeapon) equippedUids.add(p.equipment.subWeapon.uid);
    if (p.equipment.armor) equippedUids.add(p.equipment.armor.uid);
    if (p.equipment.shield) equippedUids.add(p.equipment.shield.uid);
    if (p.equipment.accessory) equippedUids.add(p.equipment.accessory.uid);

    p.campBag = pool.filter((i) => !equippedUids.has(i.uid));
    p.mainSkillMaxCd = p.equipment.mainWeapon.skillCooldown ?? 4.6;
    if (p.equipment.subWeapon) {
      p.subSkillMaxCd = (p.equipment.subWeapon.skillCooldown ?? 5.0) * 1.2;
    }

    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    p.maxHp = stats.maxHp;
    const diff = stats.maxHp - prevMax;
    p.hp = diff > 0 ? Math.min(p.maxHp, p.hp + diff) : Math.min(p.maxHp, p.hp);
    p.campReady = false;
    return true;
  }

  public buyCampShopOffer(playerId: string, offerId: string): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    const offer = p.campShop.find((o) => o.offerId === offerId);
    if (!offer || offer.purchased || p.gold < offer.cost) return false;

    if (offer.kind === 'potion' && p.potions >= p.maxPotions) {
      return false;
    }

    p.gold -= offer.cost;
    offer.purchased = true;

    if (offer.kind === 'passive' && offer.passiveId) {
      p.passives[offer.passiveId] = (p.passives[offer.passiveId] ?? 0) + 1;
      const stats = calcPlayerStats(p.level, p.equipment, p.passives);
      const diff = stats.maxHp - p.maxHp;
      p.maxHp = stats.maxHp;
      if (diff > 0) p.hp = Math.min(p.maxHp, p.hp + diff);
    } else if (offer.kind === 'potion') {
      p.potions = Math.min(p.maxPotions, p.potions + 1);
    } else if (offer.kind === 'heal') {
      const heal = Math.round(p.maxHp * 0.5);
      p.hp = Math.min(p.maxHp, p.hp + heal);
    }
    return true;
  }

  public rerollCampShop(playerId: string): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;
    const cost = getShopRerollCost(this.floor + 1, p.campRerollCount);
    if (p.gold < cost) return false;

    p.gold -= cost;
    p.campRerollCount += 1;
    const rerollRng = createRng(
      (this.runSeed ^ (this.floor * 3571) ^ (p.campRerollCount * 8191) ^ (p.colorIndex * 131)) >>> 0
    );
    p.campShop = rollCampShopOffers(this.floor + 1, rerollRng);
    return true;
  }

  public setCampReady(playerId: string, ready: boolean): boolean {
    if (this.phase !== 'camp') return false;
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return false;

    if (ready) {
      // 出発時に未装備のバッグ内アイテムをすべて自動売却してゴールド化
      if (p.campBag.length > 0) {
        const earned = p.campBag.reduce((sum, it) => sum + it.sellPrice, 0);
        p.gold += earned;
        p.campSoldGold += earned;
        p.campBag = [];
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

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    this.updateWaveSpawner(dt);
    this.updatePlayers(dt);
    this.updateEnemies(dt);
    this.resolveEntityCollisions();
    this.updateGroundTelegraphs(dt);
    this.updateGimmicks(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
    this.checkStairsTransition();
    this.checkGameOver();

    for (const p of this.players) {
      const cur = this.inputs.get(p.id) ?? EMPTY_INPUT;
      this.prevInputs.set(p.id, { ...cur });
    }
  }

  private updateWaveSpawner(dt: number): void {
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;

    this.waveTimer = this.isCoop ? 10 : 12;
    this.waveCount += 1;

    const alive = this.players.filter((p) => !p.downed);
    if (alive.length === 0) return;

    const maxEnemies = this.isCoop ? 85 : 65;
    const roomBudget = Math.max(0, maxEnemies - this.enemies.length);
    const baseSpawn = Math.min(16, 5 + this.floor + this.waveCount);
    const spawnCount = Math.min(
      roomBudget,
      this.isCoop ? Math.min(24, Math.round(baseSpawn * 1.55)) : baseSpawn
    );
    if (spawnCount <= 0) return;

    const anchor = this.rng.pick(alive);
    const hasElites = this.waveCount >= 2;
    this.bannerText = hasElites
      ? `⚠ 強敵エリート＆増援ウェーブ ${this.waveCount} 到来！`
      : `⚠ 増援ウェーブ ${this.waveCount} 到来！`;
    this.bannerTimer = 2.6;
    this.pushFloatingText(anchor.x, anchor.y - 44, `増援ウェーブ ${this.waveCount}！`, '#fb923c', 16);

    const floorTiles: Array<{ x: number; y: number }> = [];
    for (let ty = 1; ty < this.floorData.height - 1; ty++) {
      for (let tx = 1; tx < this.floorData.width - 1; tx++) {
        if (this.floorData.tiles[ty * this.floorData.width + tx] !== 1) continue;
        const wx = (tx + 0.5) * TILE_SIZE;
        const wy = (ty + 0.5) * TILE_SIZE;
        const dist = Math.hypot(wx - anchor.x, wy - anchor.y);
        if (dist >= 270 && dist <= 520) {
          floorTiles.push({ x: wx, y: wy });
        }
      }
    }

    if (floorTiles.length === 0) return;
    const eliteLimit = this.isCoop ? 2 : 1;
    for (let i = 0; i < spawnCount; i++) {
      const spot = this.rng.pick(floorTiles);
      const makeElite = hasElites && i < eliteLimit;
      this.enemies.push(
        spawnEnemyForFloor(this.floor, spot.x, spot.y, this.rng, this.players.length, makeElite)
      );
    }
  }

  private updatePlayers(dt: number): void {
    // オーブヒットクールダウン減衰
    for (const [k, t] of this.orbHitCooldowns.entries()) {
      if (t - dt <= 0) this.orbHitCooldowns.delete(k);
      else this.orbHitCooldowns.set(k, t - dt);
    }

    for (const p of this.players) {
      const stats = calcPlayerStats(p.level, p.equipment, p.passives);
      p.maxHp = stats.maxHp;

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.defBuffTimer > 0) p.defBuffTimer = Math.max(0, p.defBuffTimer - dt);
      if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.mainAttackTimer > 0) p.mainAttackTimer = Math.max(0, p.mainAttackTimer - dt);
      if (p.mainSkillTimer > 0) p.mainSkillTimer = Math.max(0, p.mainSkillTimer - dt);
      if (p.subAttackTimer > 0) p.subAttackTimer = Math.max(0, p.subAttackTimer - dt);
      if (p.subSkillTimer > 0) p.subSkillTimer = Math.max(0, p.subSkillTimer - dt);
      if (p.orbBurstTimer > 0) p.orbBurstTimer = Math.max(0, p.orbBurstTimer - dt);
      if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);

      if (p.downed) {
        p.vx = 0;
        p.vy = 0;
        continue;
      }

      if (stats.hpRegen > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + stats.hpRegen * dt);
      }

      const input = this.inputs.get(p.id) ?? EMPTY_INPUT;
      const prev = this.prevInputs.get(p.id) ?? EMPTY_INPUT;

      // やくそう使用
      if (input.heal && !prev.heal && p.potions > 0 && p.hp < p.maxHp) {
        p.potions--;
        const healAmt = Math.max(15, Math.round(p.maxHp * 0.5));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.pushFloatingText(p.x, p.y - 24, `+${healAmt}`, '#4ade80', 18);
        this.pushSfx('potion');
      }

      let mx = input.moveX;
      let my = input.moveY;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }

      const moveSpd = p.slowTimer > 0 ? stats.moveSpeed * 0.58 : stats.moveSpeed;
      p.vx = mx * moveSpd;
      p.vy = my * moveSpd;
      if (len > 0.1) p.walkPhase += dt * 12;

      this.moveCircleWithWallSlide(p, p.vx * dt, p.vy * dt);
      this.revealAround(p.x, p.y, 4);

      // オートエイム（索敵範囲420px内の最寄り生存敵）
      let nearest: EnemyState | null = null;
      let nearestDist = 420;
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
        if (len > 0.15) p.aimAngle = Math.atan2(my, mx);
      }

      // 魔導オーブ常時回転判定（メインまたはサブがorbの場合）
      const hasMainOrb = p.equipment.mainWeapon.weaponCategory === 'orb';
      const hasSubOrb = p.equipment.subWeapon?.weaponCategory === 'orb';
      if (hasMainOrb || hasSubOrb) {
        const orbSpinSpeed = p.orbBurstTimer > 0 ? 5.6 : 2.9;
        p.orbAngle = (p.orbAngle + dt * orbSpinSpeed) % (Math.PI * 2);
        this.updateOrbHits(p, stats, hasMainOrb, hasSubOrb);
      }

      // フルオート通常攻撃＆オートスキル（索敵内に敵がいれば自動発動！）
      if (nearest) {
        const mainRange = (p.equipment.mainWeapon.attackRange ?? 92) * stats.rangeMul + 55;
        if (p.mainAttackTimer <= 0 && nearestDist <= mainRange) {
          this.fireWeaponBasic(p, p.equipment.mainWeapon, stats, stats.atk, false);
        }
        if (p.mainSkillTimer <= 0 && this.shouldAutoFireSkill(p.equipment.mainWeapon, nearestDist)) {
          this.fireWeaponSkill(p, p.equipment.mainWeapon, stats, stats.atk, false);
        }

        if (p.equipment.subWeapon) {
          const subRange = (p.equipment.subWeapon.attackRange ?? 92) * stats.rangeMul + 55;
          if (p.subAttackTimer <= 0 && nearestDist <= subRange) {
            this.fireWeaponBasic(p, p.equipment.subWeapon, stats, stats.subAtk, true);
          }
          if (p.subSkillTimer <= 0 && this.shouldAutoFireSkill(p.equipment.subWeapon, nearestDist)) {
            this.fireWeaponSkill(p, p.equipment.subWeapon, stats, stats.subAtk, true);
          }
        }
      }
    }

    // 2人協力時の蘇生（3.0秒・復帰HP35%）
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
            Math.hypot(other.x - target.x, other.y - target.y) <= 78
        );
        if (rescuer) {
          target.reviveProgress = Math.min(1, target.reviveProgress + dt / 3.0);
          if (target.reviveProgress >= 1) {
            target.downed = false;
            target.reviveProgress = 0;
            target.hp = Math.max(1, Math.round(target.maxHp * 0.35));
            target.invulnTimer = 1.2;
            this.pushFloatingText(target.x, target.y - 26, 'ふっかつ！', '#fde047', 18);
            this.pushSfx('revive');
          }
        } else {
          target.reviveProgress = Math.max(0, target.reviveProgress - dt * 0.35);
        }
      }
    }
  }

  private shouldAutoFireSkill(weapon: EquipmentItem, nearestDist: number): boolean {
    if (weapon.weaponCategory === 'holy_staff') {
      return this.players.some((pl) => !pl.downed && pl.hp < pl.maxHp * 0.85);
    }
    return nearestDist <= 340;
  }

  private updateOrbHits(
    p: PlayerState,
    stats: ComputedStats,
    hasMain: boolean,
    hasSub: boolean
  ): void {
    const weapon = hasMain ? p.equipment.mainWeapon : p.equipment.subWeapon!;
    const atkPower = hasMain ? stats.atk : stats.subAtk;
    const baseCount = Math.min(4, 2 + Math.floor((weapon.tier - 1) / 2)) + stats.extraProj;
    const orbCount = p.orbBurstTimer > 0 ? baseCount + 3 : baseCount;
    const orbitR = 66 * stats.rangeMul;

    for (let i = 0; i < orbCount; i++) {
      const ang = p.orbAngle + (Math.PI * 2 * i) / orbCount;
      const ox = p.x + Math.cos(ang) * orbitR;
      const oy = p.y + Math.sin(ang) * orbitR;

      for (const e of [...this.enemies]) {
        const key = `${p.id}_${e.id}`;
        if (this.orbHitCooldowns.has(key)) continue;
        if (Math.hypot(e.x - ox, e.y - oy) <= e.radius + 14) {
          this.orbHitCooldowns.set(key, p.orbBurstTimer > 0 ? 0.26 : 0.46);
          const isCrit = this.rng.chance(stats.critChance);
          this.damageEnemy(
            p,
            e,
            Math.round(atkPower * (hasMain && hasSub ? 1.1 : 0.88)),
            isCrit,
            stats.critDmgMul,
            stats.lifesteal,
            stats.killHeal,
            35,
            ang + Math.PI / 2
          );
        }
      }
    }
  }

  private fireWeaponBasic(
    p: PlayerState,
    weapon: EquipmentItem,
    stats: ComputedStats,
    atkPower: number,
    isSub: boolean
  ): void {
    const cat = weapon.weaponCategory ?? 'sword';
    const baseCd = (weapon.attackCooldown ?? 0.45) * (isSub ? 1.18 : 1);
    const cd = Math.max(0.16, baseCd / stats.attackSpeedMul);
    if (isSub) p.subAttackTimer = cd;
    else {
      p.mainAttackTimer = cd;
      p.swingTimer = 0.16;
      p.swingAngle = p.aimAngle;
    }

    if (cat === 'orb') return; // 常時回転オーブで攻撃

    const isCrit = this.rng.chance(stats.critChance);
    const rangeMul = stats.rangeMul;

    switch (cat) {
      case 'sword':
        this.pushSfx('slash');
        this.meleeArcDamage(p, atkPower, p.aimAngle, Math.PI * 0.78, 96 * rangeMul, isCrit, stats, 225, '#fef08a');
        break;
      case 'axe':
        this.pushSfx('axe');
        this.meleeArcDamage(p, Math.round(atkPower * 1.28), p.aimAngle, Math.PI * 0.9, 102 * rangeMul, isCrit, stats, 300, '#fdba74');
        break;
      case 'spear':
        this.pushSfx('slash');
        this.lineThrustDamage(p, Math.round(atkPower * 1.1), p.aimAngle, 162 * rangeMul, 34 * rangeMul, isCrit, stats, '#e2e8f0');
        break;
      case 'whip':
        this.pushSfx('slash');
        this.meleeArcDamage(p, Math.round(atkPower * 0.96), p.aimAngle, Math.PI * 1.35, 132 * rangeMul, isCrit, stats, 195, '#fbbf24');
        break;
      case 'claw':
        this.pushSfx('claw');
        this.meleeArcDamage(p, Math.round(atkPower * 0.84), p.aimAngle, Math.PI * 0.65, 80 * rangeMul, isCrit, stats, 135, '#67e8f9');
        break;
      case 'staff': {
        this.pushSfx('magic');
        const count = 1 + stats.extraProj;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.16;
          this.spawnProjectile(p, 'magic_bolt', p.aimAngle + offset, 390, Math.round(atkPower * 1.0), isCrit, stats, '#f97316', 1.15, false);
        }
        break;
      }
      case 'ice_staff': {
        this.pushSfx('magic');
        const count = 1 + stats.extraProj;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.16;
          this.spawnProjectile(p, 'ice_bolt', p.aimAngle + offset, 410, Math.round(atkPower * 0.94), isCrit, stats, '#38bdf8', 1.1, true);
        }
        break;
      }
      case 'thunder_staff':
        this.pushSfx('thunder');
        this.fireChainLightning(p, Math.round(atkPower * 0.98), 2 + stats.extraProj, isCrit, stats, '#fde047');
        break;
      case 'holy_staff':
        this.pushSfx('holy');
        this.spawnProjectile(p, 'holy_bolt', p.aimAngle, 380, Math.round(atkPower * 0.92), isCrit, stats, '#fde047', 1.15, false);
        break;
      case 'bow': {
        this.pushSfx('bow');
        const isBoomerang = weapon.name.includes('ブーメラン');
        const count = 1 + stats.extraProj;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.14;
          this.spawnProjectile(
            p,
            isBoomerang ? 'boomerang' : 'arrow',
            p.aimAngle + offset,
            isBoomerang ? 380 : 480,
            Math.round(atkPower * 0.96),
            isCrit,
            stats,
            isBoomerang ? '#38bdf8' : '#fde68a',
            isBoomerang ? 1.1 : 0.95,
            isBoomerang
          );
        }
        break;
      }
      case 'bomb': {
        this.pushSfx('bomb');
        this.spawnProjectile(
          p,
          'bomb_proj',
          p.aimAngle,
          310,
          Math.round(atkPower * 1.2),
          isCrit,
          stats,
          '#fb923c',
          0.65,
          false,
          84 * rangeMul
        );
        break;
      }
    }
  }

  private fireWeaponSkill(
    p: PlayerState,
    weapon: EquipmentItem,
    stats: ComputedStats,
    atkPower: number,
    isSub: boolean
  ): void {
    const cat = weapon.weaponCategory ?? 'sword';
    const rawCd = (weapon.skillCooldown ?? 5.0) * (isSub ? 1.2 : 1);
    const cd = Math.max(1.8, rawCd * (1 - stats.cdReduction));
    if (isSub) {
      p.subSkillMaxCd = cd;
      p.subSkillTimer = cd;
    } else {
      p.mainSkillMaxCd = cd;
      p.mainSkillTimer = cd;
      p.swingTimer = 0.24;
      p.swingAngle = p.aimAngle;
    }

    const rMul = stats.rangeMul;

    switch (cat) {
      case 'sword':
        this.pushSfx('slash');
        this.meleeArcDamage(p, Math.round(atkPower * 1.8), 0, Math.PI * 2, 124 * rMul, true, stats, 260, weapon.tier >= 5 ? '#fb923c' : '#fde047');
        this.effects.push({ id: this.nextId('fx'), kind: 'ring', x: p.x, y: p.y, radius: 124 * rMul, angle: 0, color: '#facc15', life: 0.28, maxLife: 0.28 });
        break;
      case 'axe': {
        this.pushSfx('axe');
        const hx = p.x + Math.cos(p.aimAngle) * 58;
        const hy = p.y + Math.sin(p.aimAngle) * 58;
        this.effects.push({ id: this.nextId('fx'), kind: 'explosion', x: hx, y: hy, radius: 110 * rMul, angle: 0, color: '#f59e0b', life: 0.35, maxLife: 0.35 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - hx, e.y - hy) <= 110 * rMul + e.radius) {
            this.damageEnemy(p, e, Math.round(atkPower * 2.15), true, stats.critDmgMul, stats.lifesteal, stats.killHeal, 220, p.aimAngle);
            e.stunTimer = Math.max(e.stunTimer, 1.8);
          }
        }
        break;
      }
      case 'spear':
        this.pushSfx('slash');
        for (let i = -1; i <= 1; i++) {
          this.lineThrustDamage(p, Math.round(atkPower * 1.45), p.aimAngle + i * 0.16, 190 * rMul, 38 * rMul, true, stats, '#bae6fd');
        }
        break;
      case 'whip':
        this.pushSfx('slash');
        this.meleeArcDamage(p, Math.round(atkPower * 1.75), p.aimAngle, Math.PI * 1.55, 154 * rMul, true, stats, 180, '#f472b6');
        break;
      case 'staff': {
        this.pushSfx('magic');
        const target = p.targetEnemyId ? this.enemies.find((e) => e.id === p.targetEnemyId) : null;
        const ex = target ? target.x : p.x + Math.cos(p.aimAngle) * 160;
        const ey = target ? target.y : p.y + Math.sin(p.aimAngle) * 160;
        const rad = 122 * rMul;
        this.effects.push({ id: this.nextId('fx'), kind: 'explosion', x: ex, y: ey, radius: rad, angle: 0, color: '#f97316', life: 0.4, maxLife: 0.4 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - ex, e.y - ey) <= rad + e.radius) {
            this.damageEnemy(p, e, Math.round(atkPower * 2.1), true, stats.critDmgMul, stats.lifesteal, stats.killHeal, 150, Math.atan2(e.y - ey, e.x - ex));
          }
        }
        break;
      }
      case 'ice_staff': {
        this.pushSfx('magic');
        const rad = 158 * rMul;
        this.effects.push({ id: this.nextId('fx'), kind: 'explosion', x: p.x, y: p.y, radius: rad, angle: 0, color: '#38bdf8', life: 0.45, maxLife: 0.45 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
            this.damageEnemy(p, e, Math.round(atkPower * 1.75), true, stats.critDmgMul, stats.lifesteal, stats.killHeal, 120, Math.atan2(e.y - p.y, e.x - p.x));
            e.slowTimer = Math.max(e.slowTimer, 4.0);
          }
        }
        break;
      }
      case 'thunder_staff':
        this.pushSfx('thunder');
        this.fireChainLightning(p, Math.round(atkPower * 1.65), 4 + stats.extraProj, true, stats, '#38bdf8');
        break;
      case 'holy_staff': {
        this.pushSfx('holy');
        const healRadius = 210 * rMul;
        const healRatio = 0.24 + weapon.tier * 0.02;
        this.effects.push({ id: this.nextId('fx'), kind: 'heal_area', x: p.x, y: p.y, radius: healRadius, angle: 0, color: '#4ade80', life: 0.7, maxLife: 0.7 });
        for (const ally of this.players) {
          if (ally.downed) continue;
          if (Math.hypot(ally.x - p.x, ally.y - p.y) <= healRadius) {
            const amount = Math.max(10, Math.round(ally.maxHp * healRatio));
            ally.hp = Math.min(ally.maxHp, ally.hp + amount);
            ally.defBuffTimer = 4.0;
            this.pushFloatingText(ally.x, ally.y - 26, `+${amount} 癒し!`, '#4ade80', 17);
          }
        }
        break;
      }
      case 'bow': {
        this.pushSfx('bow');
        const isBoomerang = weapon.name.includes('ブーメラン');
        for (let i = -2; i <= 2; i++) {
          const ang = p.aimAngle + i * 0.18;
          this.spawnProjectile(
            p,
            isBoomerang ? 'boomerang' : 'arrow',
            ang,
            isBoomerang ? 410 : 500,
            Math.round(atkPower * 1.12),
            i === 0,
            stats,
            isBoomerang ? '#22d3ee' : '#facc15',
            isBoomerang ? 1.15 : 1.0,
            isBoomerang
          );
        }
        break;
      }
      case 'claw':
        this.pushSfx('claw');
        this.meleeArcDamage(p, Math.round(atkPower * 1.95), p.aimAngle, Math.PI * 1.1, 104 * rMul, true, stats, 130, '#22d3ee');
        break;
      case 'orb':
        this.pushSfx('magic');
        p.orbBurstTimer = 5.0;
        this.pushFloatingText(p.x, p.y - 28, 'オーブバースト!', '#c084fc', 15);
        break;
      case 'bomb': {
        this.pushSfx('bomb');
        for (let i = 0; i < 4; i++) {
          const ang = p.aimAngle + (Math.PI * 2 * i) / 4;
          this.spawnProjectile(
            p,
            'bomb_proj',
            ang,
            260,
            Math.round(atkPower * 1.4),
            i === 0,
            stats,
            '#ef4444',
            0.52,
            false,
            92 * rMul
          );
        }
        break;
      }
    }
  }

  private fireChainLightning(
    p: PlayerState,
    atkPower: number,
    maxTargets: number,
    isCrit: boolean,
    stats: ComputedStats,
    color: string
  ): void {
    const inRange = this.enemies
      .map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) }))
      .filter((x) => x.d <= 320 * stats.rangeMul)
      .sort((a, b) => a.d - b.d)
      .slice(0, maxTargets);

    if (inRange.length === 0) return;

    const points: Array<{ x: number; y: number }> = [{ x: p.x, y: p.y }];
    for (const item of inRange) {
      points.push({ x: item.e.x, y: item.e.y });
      this.damageEnemy(
        p,
        item.e,
        atkPower,
        isCrit,
        stats.critDmgMul,
        stats.lifesteal,
        stats.killHeal,
        60,
        Math.atan2(item.e.y - p.y, item.e.x - p.x)
      );
    }

    this.lightnings.push({
      id: this.nextId('bolt'),
      points,
      color,
      life: 0.2,
      maxLife: 0.2
    });
  }

  private lineThrustDamage(
    p: PlayerState,
    atkPower: number,
    angle: number,
    length: number,
    halfWidth: number,
    isCrit: boolean,
    stats: ComputedStats,
    color: string
  ): void {
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'thrust',
      x: p.x,
      y: p.y,
      radius: length,
      angle,
      color,
      life: 0.16,
      maxLife: 0.16
    });

    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    for (const e of [...this.enemies]) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const proj = dx * ux + dy * uy;
      if (proj < -10 || proj > length + e.radius) continue;
      const perp = Math.abs(dx * -uy + dy * ux);
      if (perp <= halfWidth + e.radius) {
        this.damageEnemy(p, e, atkPower, isCrit, stats.critDmgMul, stats.lifesteal, stats.killHeal, 140, angle);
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
    stats: ComputedStats,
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
      this.damageEnemy(p, e, rawAtk, isCrit, stats.critDmgMul, stats.lifesteal, stats.killHeal, knockback, Math.atan2(dy, dx));
    }
  }

  private spawnProjectile(
    p: PlayerState,
    kind: ProjectileState['kind'],
    angle: number,
    speed: number,
    damage: number,
    isCrit: boolean,
    stats: ComputedStats,
    color: string,
    life: number,
    pierce: boolean,
    aoeRadius?: number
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
      radius: kind === 'boomerang' || kind === 'bomb_proj' ? 11 : 7,
      damage,
      isCrit,
      critDmgMul: stats.critDmgMul,
      lifesteal: stats.lifesteal,
      aoeRadius,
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
    critDmgMul: number,
    lifesteal: number,
    killHeal: number,
    knockback: number,
    knockAngle: number
  ): void {
    let dmg: number;
    if (enemy.isMetal) {
      dmg = isCrit ? 4 : 1;
    } else {
      const base = Math.max(1, atkPower - enemy.def * 0.5);
      const variance = this.rng.float(0.9, 1.1);
      const rawDmg = base * variance * (isCrit ? critDmgMul : 1);
      // デビルアーマーは被ダメージ30%軽減
      const armoredMul = enemy.aiType === 'armored' ? 0.7 : 1;
      dmg = Math.max(1, Math.round(rawDmg * armoredMul));
    }

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.12;
    this.moveCircleWithWallSlide(
      enemy,
      Math.cos(knockAngle) * knockback * 0.13,
      Math.sin(knockAngle) * knockback * 0.13,
      enemy.aiType === 'ghost'
    );

    if (lifesteal > 0 && !attacker.downed) {
      const steal = Math.max(1, Math.round(dmg * lifesteal));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + steal);
    }

    this.pushFloatingText(
      enemy.x,
      enemy.y - enemy.radius - 4,
      isCrit ? `かいしん! ${dmg}` : `${dmg}`,
      isCrit ? '#fde047' : '#ffffff',
      isCrit ? 16 : 13
    );
    this.pushSfx(isCrit ? 'crit' : 'hit');

    if (enemy.hp <= 0) {
      if (killHeal > 0 && !attacker.downed) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + killHeal);
      }
      this.onEnemyDefeated(attacker, enemy);
    }
  }

  private onEnemyDefeated(attacker: PlayerState, enemy: EnemyState): void {
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
    attacker.kills++;

    // キングスライム撃破時：スライム3体へ分裂！
    if (enemy.aiType === 'split') {
      for (let i = 0; i < 3; i++) {
        const ang = (Math.PI * 2 * i) / 3;
        const mini = spawnEnemyByKind(
          'slime',
          this.floor,
          enemy.x + Math.cos(ang) * 24,
          enemy.y + Math.sin(ang) * 24,
          this.rng,
          this.players.length,
          false
        );
        mini.hp = Math.max(12, Math.round(mini.maxHp * 0.65));
        mini.maxHp = mini.hp;
        this.enemies.push(mini);
      }
      this.pushFloatingText(enemy.x, enemy.y - 26, '3体に分裂！', '#60a5fa', 15);
    }

    const attackerStats = calcPlayerStats(attacker.level, attacker.equipment, attacker.passives);
    const expEarned = Math.round(enemy.expValue * (1 + attackerStats.expBonus));
    this.grantExpToAll(expEarned);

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

    // ゴールドコインドロップ（確定55%、エリート/ミミックは100%）
    if (enemy.isElite || enemy.kind === 'mimic' || this.rng.chance(0.55)) {
      this.drops.push({
        id: this.nextId('drop'),
        kind: 'coin',
        ownerId: null,
        goldAmount: enemy.goldValue,
        x: enemy.x + this.rng.float(-10, 10),
        y: enemy.y + this.rng.float(-10, 10),
        life: 60
      });
    }

    // 完全個別宝箱ドロップ（エリート70%、ミミック/メタル100%、通常6%へ適正化）
    const chestDrop =
      enemy.isMetal ||
      enemy.kind === 'mimic' ||
      (enemy.isElite && this.rng.chance(0.7)) ||
      this.rng.chance(0.06);
    if (chestDrop) {
      const goldChance =
        enemy.isElite || enemy.kind === 'mimic' || enemy.isMetal
          ? 0.4
          : Math.min(0.18, 0.04 + (this.floor - 1) * 0.02);
      const silverChance =
        enemy.isElite || enemy.kind === 'mimic' || enemy.isMetal
          ? 0.6
          : Math.min(0.36, 0.2 + (this.floor - 1) * 0.02);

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
          x: enemy.x + this.rng.float(-14, 14),
          y: enemy.y + this.rng.float(-14, 14),
          life: 65
        });
      }
    } else if (this.rng.chance(0.08)) {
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
        const stats = calcPlayerStats(p.level, p.equipment, p.passives);
        p.maxHp = stats.maxHp;
        // 絶妙な難易度調整：LvUp時は最大HPの25%回復（ダウン中なら蘇生）
        const healAmt = Math.max(10, Math.round(p.maxHp * 0.25));
        p.hp = p.downed ? healAmt : Math.min(p.maxHp, p.hp + healAmt);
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

    for (const e of [...this.enemies]) {
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      let target = alivePlayers[0];
      let bestDist = Infinity;
      for (const pl of alivePlayers) {
        const d = Math.hypot(pl.x - e.x, pl.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = pl;
        }
      }

      if (bestDist > 560) continue;

      const angle = Math.atan2(target.y - e.y, target.x - e.x);
      const speedMul = e.slowTimer > 0 ? 0.55 : 1;
      e.walkPhase += dt * 8;

      // ばくだんいわ：赤い爆発予兆円 → 大自爆
      if (e.aiType === 'bomber') {
        if (e.telegraphType === 'explode') {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            this.effects.push({
              id: this.nextId('fx'),
              kind: 'explosion',
              x: e.x,
              y: e.y,
              radius: 105,
              angle: 0,
              color: '#ef4444',
              life: 0.35,
              maxLife: 0.35
            });
            this.pushSfx('bomb');
            for (const pl of this.players) {
              if (!pl.downed && Math.hypot(pl.x - e.x, pl.y - e.y) <= 105 + pl.radius) {
                this.damagePlayer(pl, Math.round(e.atk * 1.45));
              }
            }
            this.enemies = this.enemies.filter((x) => x.id !== e.id);
          }
          continue;
        } else if (bestDist <= 90) {
          e.telegraphType = 'explode';
          e.telegraphTimer = 1.15;
          e.telegraphMax = 1.15;
          continue;
        }
      }

      // オーク突撃兵：赤い直線突進予兆 → 高速突進
      if (e.aiType === 'charger') {
        if (e.telegraphType === 'charge') {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            e.telegraphType = undefined;
            e.actionTimer = 0.45; // 突進時間
          }
          continue;
        }
        e.actionTimer -= dt;
        if (e.telegraphAngle !== undefined && e.actionTimer > 0) {
          this.moveCircleWithWallSlide(
            e,
            Math.cos(e.telegraphAngle) * e.speed * 3.1 * speedMul * dt,
            Math.sin(e.telegraphAngle) * e.speed * 3.1 * speedMul * dt,
            false
          );
          if (e.actionTimer <= dt) e.telegraphAngle = undefined;
        } else {
          this.moveCircleWithWallSlide(
            e,
            Math.cos(angle) * e.speed * speedMul * dt,
            Math.sin(angle) * e.speed * speedMul * dt,
            false
          );
          if (e.actionTimer <= -2.2 && bestDist < 260) {
            e.telegraphType = 'charge';
            e.telegraphTimer = 0.72;
            e.telegraphMax = 0.72;
            e.telegraphAngle = angle;
          }
        }
      } else if (e.aiType === 'poison') {
        this.moveCircleWithWallSlide(
          e,
          Math.cos(angle) * e.speed * speedMul * dt,
          Math.sin(angle) * e.speed * speedMul * dt,
          false
        );
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 240) {
          e.actionTimer = 3.2;
          this.hazards.push({
            id: this.nextId('hz'),
            kind: 'poison',
            fromEnemy: true,
            ownerId: e.id,
            x: e.x,
            y: e.y,
            radius: 56,
            damagePerTick: Math.max(3, Math.round(e.atk * 0.45)),
            tickTimer: 0.3,
            life: 4.0,
            maxLife: 4.0
          });
        }
      } else if (e.aiType === 'healer') {
        // きめんどうし：周囲の傷ついた味方敵を回復
        if (bestDist > 200) {
          this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
        } else if (bestDist < 120) {
          this.moveCircleWithWallSlide(e, -Math.cos(angle) * e.speed * 0.7 * speedMul * dt, -Math.sin(angle) * e.speed * 0.7 * speedMul * dt, false);
        }
        e.actionTimer -= dt;
        if (e.actionTimer <= 0) {
          e.actionTimer = 3.2;
          const allies = this.enemies.filter(
            (ally) => ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.y - e.y) <= 185
          );
          if (allies.length > 0) {
            this.effects.push({ id: this.nextId('fx'), kind: 'heal_area', x: e.x, y: e.y, radius: 185, angle: 0, color: '#4ade80', life: 0.45, maxLife: 0.45 });
            for (const ally of allies) {
              const heal = Math.max(8, Math.round(ally.maxHp * 0.22));
              ally.hp = Math.min(ally.maxHp, ally.hp + heal);
            }
            this.pushFloatingText(e.x, e.y - 26, '敵回復！', '#86efac', 14);
          }
        }
      } else if (e.aiType === 'blizzard') {
        this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 260) {
          e.actionTimer = 3.4;
          this.hazards.push({
            id: this.nextId('hz'),
            kind: 'ice',
            fromEnemy: true,
            ownerId: e.id,
            x: e.x,
            y: e.y,
            radius: 78,
            damagePerTick: Math.max(4, Math.round(e.atk * 0.35)),
            tickTimer: 0.35,
            life: 4.5,
            maxLife: 4.5
          });
        }
      } else if (
        e.aiType === 'ranged' ||
        e.aiType === 'mage3' ||
        e.aiType === 'ghost' ||
        e.aiType === 'breath5' ||
        e.aiType === 'medusa' ||
        e.aiType === 'dark_knight' ||
        e.aiType === 'red_dragon'
      ) {
        const isGhost = e.aiType === 'ghost';
        const keepMin = e.aiType === 'dark_knight' ? 75 : 105;
        const keepMax = e.aiType === 'dark_knight' ? 140 : 190;
        if (bestDist > keepMax) {
          this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, isGhost);
        } else if (bestDist < keepMin) {
          this.moveCircleWithWallSlide(e, -Math.cos(angle) * e.speed * 0.7 * speedMul * dt, -Math.sin(angle) * e.speed * 0.7 * speedMul * dt, isGhost);
        }
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 380) {
          const baseCd =
            e.aiType === 'red_dragon'
              ? 2.1
              : e.aiType === 'breath5'
                ? 2.0
                : e.aiType === 'dark_knight'
                  ? 1.55
                  : e.aiType === 'mage3'
                    ? 1.85
                    : 1.6;
          e.actionTimer = this.isCoop ? baseCd * 0.78 : baseCd;
          const boltSpeed =
            (e.aiType === 'dark_knight' ? 310 : e.aiType === 'red_dragon' ? 275 : 245) *
            (this.isCoop ? 1.15 : 1);
          const shots =
            e.aiType === 'red_dragon'
              ? [-0.48, -0.32, -0.16, 0, 0.16, 0.32, 0.48]
              : e.aiType === 'breath5'
                ? [-0.36, -0.18, 0, 0.18, 0.36]
                : e.aiType === 'mage3' || e.aiType === 'dark_knight'
                  ? [-0.26, 0, 0.26]
                  : [0];
          for (const off of shots) {
            this.projectiles.push({
              id: this.nextId('eproj'),
              ownerId: 'enemy',
              fromEnemy: true,
              kind: 'enemy_bolt',
              x: e.x,
              y: e.y,
              vx: Math.cos(angle + off) * boltSpeed,
              vy: Math.sin(angle + off) * boltSpeed,
              radius: e.aiType === 'red_dragon' ? 9 : 7,
              damage: e.atk,
              isCrit: false,
              appliesSlow: e.aiType === 'medusa',
              spawnFire: e.aiType === 'red_dragon' && Math.abs(off) < 0.01,
              life: 1.9,
              maxLife: 1.9,
              pierce: false,
              hitIds: [],
              color:
                e.aiType === 'medusa'
                  ? '#4ade80'
                  : e.aiType === 'dark_knight'
                    ? '#f43f5e'
                    : e.kind === 'dragon' || e.kind === 'gargoyle' || e.kind === 'chimera' || e.kind === 'red_dragon'
                      ? '#f97316'
                      : '#c084fc'
            });
          }
        }
      } else if (e.aiType === 'killer_machine') {
        // キラーマシン：赤い直線予兆のあと高速突進＋2連レーザー弾
        if (e.telegraphType === 'charge') {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            e.telegraphType = undefined;
            e.actionTimer = 0.4;
            const aim = e.telegraphAngle ?? angle;
            for (const off of [-0.08, 0.08]) {
              this.projectiles.push({
                id: this.nextId('eproj'),
                ownerId: 'enemy',
                fromEnemy: true,
                kind: 'enemy_bolt',
                x: e.x,
                y: e.y,
                vx: Math.cos(aim + off) * 355,
                vy: Math.sin(aim + off) * 355,
                radius: 7,
                damage: e.atk,
                isCrit: false,
                life: 1.5,
                maxLife: 1.5,
                pierce: false,
                hitIds: [],
                color: '#38bdf8'
              });
            }
          }
          continue;
        }
        e.actionTimer -= dt;
        if (e.telegraphAngle !== undefined && e.actionTimer > 0) {
          this.moveCircleWithWallSlide(e, Math.cos(e.telegraphAngle) * e.speed * 2.8 * speedMul * dt, Math.sin(e.telegraphAngle) * e.speed * 2.8 * speedMul * dt, false);
          if (e.actionTimer <= dt) e.telegraphAngle = undefined;
        } else {
          this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
          if (e.actionTimer <= -1.9 && bestDist < 310) {
            e.telegraphType = 'charge';
            e.telegraphTimer = 0.65;
            e.telegraphMax = 0.65;
            e.telegraphAngle = angle;
          }
        }
      } else if (e.aiType === 'summoner') {
        if (bestDist > 170) {
          this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
        }
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 380) {
          e.actionTimer = this.isCoop ? 3.8 : 4.6;
          if (this.enemies.length < (this.isCoop ? 75 : 55)) {
            for (let k = 0; k < 2; k++) {
              const s = spawnEnemyForFloor(
                Math.max(1, this.floor - 2),
                e.x + this.rng.float(-30, 30),
                e.y + this.rng.float(-30, 30),
                this.rng,
                this.players.length,
                false
              );
              this.enemies.push(s);
            }
          }
          const boltSpd = this.isCoop ? 245 : 210;
          for (let k = 0; k < 4; k++) {
            const a = angle + (Math.PI * 2 * k) / 4;
            this.projectiles.push({
              id: this.nextId('eproj'),
              ownerId: 'enemy',
              fromEnemy: true,
              kind: 'enemy_bolt',
              x: e.x,
              y: e.y,
              vx: Math.cos(a) * boltSpd,
              vy: Math.sin(a) * boltSpd,
              radius: 8,
              damage: e.atk,
              isCrit: false,
              life: 2.0,
              maxLife: 2.0,
              pierce: false,
              hitIds: [],
              color: '#38bdf8'
            });
          }
        }
      } else if (e.aiType === 'archdemon') {
        // アークデーモン：プレイヤー足元にイオナズン大爆発予兆を召喚
        if (bestDist > 180) {
          this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
        }
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && bestDist < 400) {
          e.actionTimer = this.isCoop ? 2.8 : 3.5;
          this.groundTelegraphs.push({
            id: this.nextId('gt'),
            x: target.x,
            y: target.y,
            radius: 92,
            damage: Math.round(e.atk * 1.35),
            timer: 1.15,
            maxTimer: 1.15,
            color: '#ef4444'
          });
        }
      } else if (e.aiType === 'dash') {
        e.actionTimer -= dt;
        const burst = e.actionTimer < 0.35 ? 2.1 : 1.0;
        if (e.actionTimer <= 0) e.actionTimer = 1.75;
        this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * burst * speedMul * dt, Math.sin(angle) * e.speed * burst * speedMul * dt, false);
      } else {
        this.moveCircleWithWallSlide(e, Math.cos(angle) * e.speed * speedMul * dt, Math.sin(angle) * e.speed * speedMul * dt, false);
      }

      if (bestDist <= e.radius + target.radius + 4 && e.attackTimer <= 0) {
        e.attackTimer = 0.52;
        this.damagePlayer(target, e.atk);
      }
    }
  }

  /**
   * 敵のすり抜け禁止（プレイヤー vs 敵のソリッド押し出し）＋ 敵同士のソフト分離
   */
  private resolveEntityCollisions(): void {
    // 1. 敵同士の重なり分離（通路封鎖や包囲網が機能するように）
    const count = this.enemies.length;
    for (let i = 0; i < count; i++) {
      const a = this.enemies[i];
      for (let j = i + 1; j < count; j++) {
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.radius + b.radius) * 0.92;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq);
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = minDist - dist;
        this.moveCircleWithWallSlide(a, -nx * overlap * 0.45, -ny * overlap * 0.45, a.aiType === 'ghost');
        this.moveCircleWithWallSlide(b, nx * overlap * 0.45, ny * overlap * 0.45, b.aiType === 'ghost');
      }
    }

    // 2. プレイヤー vs 敵のソリッド衝突（敵の体を真っ直ぐすり抜けられない）
    for (const p of this.players) {
      if (p.downed) continue;
      for (const e of this.enemies) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const minDist = p.radius + e.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = Math.sqrt(distSq);
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        const overlap = minDist - dist;

        const playerRatio = e.aiType === 'tank' || e.isElite ? 0.88 : 0.75;
        const enemyRatio = 1 - playerRatio;

        this.moveCircleWithWallSlide(p, nx * overlap * playerRatio, ny * overlap * playerRatio, false);
        this.moveCircleWithWallSlide(
          e,
          -nx * overlap * enemyRatio,
          -ny * overlap * enemyRatio,
          e.aiType === 'ghost'
        );

        // 壁際などで敵が動けなかった場合、残りの重なりもプレイヤー側を押し出して絶対すり抜けさせない
        const rx = p.x - e.x;
        const ry = p.y - e.y;
        const rDist = Math.hypot(rx, ry);
        if (rDist < minDist) {
          const rnx = rDist > 0.001 ? rx / rDist : nx;
          const rny = rDist > 0.001 ? ry / rDist : ny;
          this.moveCircleWithWallSlide(p, rnx * (minDist - rDist), rny * (minDist - rDist), false);
        }
      }
    }
  }

  public damagePlayer(p: PlayerState, rawAtk: number): void {
    if (p.downed || p.invulnTimer > 0) return;
    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    const effectiveDef = stats.def * (p.defBuffTimer > 0 ? 1.45 : 1);
    const mitigated = Math.max(1, rawAtk - effectiveDef * 0.45);
    const dmg = Math.max(1, Math.round(mitigated * (1 - stats.dmgReduce)));

    p.hp -= dmg;
    p.invulnTimer = 0.32;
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
      if (pr.life <= 0) {
        if (pr.kind === 'bomb_proj') {
          this.detonateBomb(pr);
        }
        continue;
      }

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

      if (!pr.pierce && this.isPointWall(pr.x, pr.y)) {
        if (pr.kind === 'bomb_proj') this.detonateBomb(pr);
        continue;
      }

      if (pr.fromEnemy) {
        let hitPlayer = false;
        for (const p of this.players) {
          if (p.downed) continue;
          if (Math.hypot(p.x - pr.x, p.y - pr.y) <= p.radius + pr.radius) {
            this.damagePlayer(p, pr.damage);
            if (pr.appliesSlow && !p.downed) {
              p.slowTimer = Math.max(p.slowTimer, 2.5);
              this.pushFloatingText(p.x, p.y - 36, '鈍足！', '#86efac', 13);
            }
            if (pr.spawnFire) {
              this.hazards.push({
                id: this.nextId('hz'),
                kind: 'fire',
                fromEnemy: true,
                ownerId: 'enemy',
                x: pr.x,
                y: pr.y,
                radius: 44,
                damagePerTick: Math.max(4, Math.round(pr.damage * 0.32)),
                tickTimer: 0.35,
                life: 3.0,
                maxLife: 3.0
              });
            }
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
            if (pr.kind === 'bomb_proj') {
              this.detonateBomb(pr);
              consumed = true;
              break;
            }
            pr.hitIds.push(e.id);
            if (pr.kind === 'ice_bolt') {
              e.slowTimer = Math.max(e.slowTimer, 2.5);
            }
            if (owner) {
              const ownerStats = calcPlayerStats(owner.level, owner.equipment, owner.passives);
              this.damageEnemy(
                owner,
                e,
                pr.damage,
                pr.isCrit,
                pr.critDmgMul ?? ownerStats.critDmgMul,
                pr.lifesteal ?? ownerStats.lifesteal,
                ownerStats.killHeal,
                48,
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

  private detonateBomb(pr: ProjectileState): void {
    const owner = this.players.find((pl) => pl.id === pr.ownerId);
    const rad = pr.aoeRadius ?? 86;
    this.effects.push({
      id: this.nextId('fx'),
      kind: 'explosion',
      x: pr.x,
      y: pr.y,
      radius: rad,
      angle: 0,
      color: '#fb923c',
      life: 0.35,
      maxLife: 0.35
    });
    if (owner) {
      const ownerStats = calcPlayerStats(owner.level, owner.equipment, owner.passives);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= rad + e.radius) {
          this.damageEnemy(
            owner,
            e,
            pr.damage,
            pr.isCrit,
            pr.critDmgMul ?? ownerStats.critDmgMul,
            pr.lifesteal ?? ownerStats.lifesteal,
            ownerStats.killHeal,
            130,
            Math.atan2(e.y - pr.y, e.x - pr.x)
          );
        }
      }
      // 炎上ダメージ床を生成
      this.hazards.push({
        id: this.nextId('hz'),
        kind: 'fire',
        fromEnemy: false,
        ownerId: owner.id,
        x: pr.x,
        y: pr.y,
        radius: rad * 0.72,
        damagePerTick: Math.max(2, Math.round(pr.damage * 0.28)),
        tickTimer: 0.4,
        life: 3.2,
        maxLife: 3.2
      });
    }
  }

  private updateHazards(dt: number): void {
    const remain: HazardZone[] = [];
    for (const hz of this.hazards) {
      hz.life -= dt;
      if (hz.life <= 0) continue;
      hz.tickTimer -= dt;
      if (hz.tickTimer <= 0) {
        hz.tickTimer = 0.5;
        if (hz.fromEnemy) {
          for (const p of this.players) {
            if (!p.downed && Math.hypot(p.x - hz.x, p.y - hz.y) <= hz.radius + p.radius) {
              this.damagePlayer(p, hz.damagePerTick);
              if (hz.kind === 'ice' && !p.downed) {
                p.slowTimer = Math.max(p.slowTimer, 1.5);
              }
            }
          }
        } else {
          const owner = this.players.find((pl) => pl.id === hz.ownerId);
          if (owner) {
            const stats = calcPlayerStats(owner.level, owner.equipment, owner.passives);
            for (const e of [...this.enemies]) {
              if (Math.hypot(e.x - hz.x, e.y - hz.y) <= hz.radius + e.radius) {
                this.damageEnemy(owner, e, hz.damagePerTick, false, stats.critDmgMul, 0, stats.killHeal, 0, 0);
              }
            }
          }
        }
      }
      remain.push(hz);
    }
    this.hazards = remain;
  }

  private updateDrops(dt: number): void {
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

    const remain: FloorDrop[] = [];
    for (const d of this.drops) {
      d.life -= dt;
      if (d.life <= 0) continue;

      let picked = false;
      for (const p of this.players) {
        if (p.downed) continue;
        if (d.ownerId && d.ownerId !== p.id) continue;

        const stats = calcPlayerStats(p.level, p.equipment, p.passives);
        const dist = Math.hypot(p.x - d.x, p.y - d.y);

        // 吸引処理（コイン＆自分宝箱）
        if (dist <= stats.pickupRange && dist > 18) {
          const ang = Math.atan2(p.y - d.y, p.x - d.x);
          d.x += Math.cos(ang) * 260 * dt;
          d.y += Math.sin(ang) * 260 * dt;
        }

        if (dist <= p.radius + 24) {
          if (d.kind === 'chest' && d.rarity) {
            p.pendingChests.push(d.rarity);
            this.pushFloatingText(p.x, p.y - 28, '宝箱GET!', '#fde047', 15);
            this.pushSfx('chest');
            picked = true;
            break;
          } else if (d.kind === 'coin') {
            const baseG = d.goldAmount ?? 5;
            // コインは全員に付与
            for (const pl of this.players) {
              const plStats = calcPlayerStats(pl.level, pl.equipment, pl.passives);
              const gained = Math.max(1, Math.round(baseG * (1 + plStats.goldBonus)));
              pl.gold += gained;
            }
            this.pushFloatingText(p.x, p.y - 22, `+${baseG}G`, '#fde047', 13);
            this.pushSfx('coin');
            picked = true;
            break;
          } else if (d.kind === 'potion') {
            if (p.potions < p.maxPotions) {
              p.potions++;
              this.pushFloatingText(p.x, p.y - 26, 'やくそう+1', '#4ade80', 14);
            } else {
              const heal = Math.round(p.maxHp * 0.2);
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
    this.lightnings = this.lightnings.filter((ln) => {
      ln.life -= dt;
      return ln.life > 0;
    });
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life -= dt;
      ft.y -= 28 * dt;
      return ft.life > 0;
    });
  }

  /**
   * 2人プレイでもどちらか1人が階段を踏んだら即キャンプへ進行！
   */
  private checkStairsTransition(): void {
    const alive = this.players.filter((p) => !p.downed);
    if (alive.length === 0) return;
    const sx = this.floorData.stairsPoint.x;
    const sy = this.floorData.stairsPoint.y;

    if (alive.some((p) => Math.hypot(p.x - sx, p.y - sy) <= 34)) {
      this.enterCamp();
    }
  }

  public enterCamp(): void {
    this.pushSfx('stairs');
    this.phase = 'camp';

    const lootRng = createRng((this.runSeed + this.floor * 7919) >>> 0);
    for (const p of this.players) {
      p.downed = false;
      p.reviveProgress = 0;
      // 難易度調整：階段回復20%、やくそう自動補充なし（ショップで買う）
      const healAmount = Math.round(p.maxHp * 0.2);
      p.hp = Math.min(p.maxHp, Math.max(1, p.hp) + healAmount);
      p.campReady = false;
      p.campSoldGold = 0;
      p.campRerollCount = 0;

      const stats = calcPlayerStats(p.level, p.equipment, p.passives);
      const chests: ChestRarity[] =
        p.pendingChests.length > 0 ? [...p.pendingChests] : ['wood'];
      p.pendingChests = [];

      p.campBag = chests.map((rarity, idx) =>
        rollLootForFloor(
          this.floor + 1,
          rarity,
          lootRng,
          stats.luckLevel,
          `camp_${this.floor}_${p.id}_${idx}_${this.entityCounter++}`
        )
      );
      p.campShop = rollCampShopOffers(this.floor + 1, lootRng);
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
          if (dx * dx + dy * dy < radius * radius) return true;
        }
      }
    }
    return false;
  }

  private moveCircleWithWallSlide(
    entity: { x: number; y: number; radius: number },
    dx: number,
    dy: number,
    ignoreWalls = false
  ): void {
    if (ignoreWalls) {
      const maxW = this.floorData.width * TILE_SIZE - TILE_SIZE;
      const maxH = this.floorData.height * TILE_SIZE - TILE_SIZE;
      entity.x = Math.max(TILE_SIZE, Math.min(maxW, entity.x + dx));
      entity.y = Math.max(TILE_SIZE, Math.min(maxH, entity.y + dy));
      return;
    }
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
        if (tx < 0 || tx >= this.floorData.width || ty < 0 || ty >= this.floorData.height) continue;
        const idx = ty * this.floorData.width + tx;
        if (this.floorData.explored[idx] === 0) {
          this.floorData.explored[idx] = 1;
          this.pendingNetExplored.push(idx);
        }
      }
    }
  }

  private updateGroundTelegraphs(dt: number): void {
    const remain: GroundTelegraph[] = [];
    for (const gt of this.groundTelegraphs) {
      gt.timer -= dt;
      if (gt.timer <= 0) {
        this.effects.push({
          id: this.nextId('fx'),
          kind: 'explosion',
          x: gt.x,
          y: gt.y,
          radius: gt.radius,
          angle: 0,
          color: '#f97316',
          life: 0.38,
          maxLife: 0.38
        });
        this.pushSfx('bomb');
        for (const p of this.players) {
          if (!p.downed && Math.hypot(p.x - gt.x, p.y - gt.y) <= gt.radius + p.radius * 0.7) {
            this.damagePlayer(p, gt.damage);
          }
        }
      } else {
        remain.push(gt);
      }
    }
    this.groundTelegraphs = remain;
  }

  private updateGimmicks(dt: number): void {
    const timeSec = this.tick / 60;
    // 1. トゲ床トラップ（4.5秒周期: 0..2.6 idle / 2.6..3.4 warn / 3.4..4.5 active）
    for (const trap of this.floorData.traps) {
      const cycle = (timeSec + trap.phaseOffset) % 4.5;
      trap.state = cycle < 2.6 ? 'idle' : cycle < 3.4 ? 'warn' : 'active';
      if (trap.state !== 'active') continue;

      for (const p of this.players) {
        if (!p.downed && Math.hypot(p.x - trap.x, p.y - trap.y) <= trap.radius + p.radius * 0.6) {
          this.damagePlayer(p, Math.round((11 + this.floor * 3) * (this.isCoop ? 1.2 : 1)));
        }
      }

      // 敵にも0.5秒間隔でダメージが入る（誘導戦術が可能！）
      for (const e of [...this.enemies]) {
        const key = `trap_${trap.id}_${e.id}`;
        const curCd = this.orbHitCooldowns.get(key) ?? 0;
        if (curCd > 0) {
          this.orbHitCooldowns.set(key, Math.max(0, curCd - dt));
          continue;
        }
        if (Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.radius + e.radius * 0.7) {
          this.orbHitCooldowns.set(key, 0.5);
          const owner = this.players.find((pl) => !pl.downed) ?? this.players[0];
          if (owner) {
            this.damageEnemy(owner, e, 10 + this.floor * 4, false, 1.5, 0, 0, 0, 0);
          }
        }
      }
    }

    // 2. 癒しの泉（各プレイヤー1回ずつ HP30% 回復）
    for (const f of this.floorData.fountains) {
      for (const p of this.players) {
        if (p.downed || f.usedBy.includes(p.id)) continue;
        if (Math.hypot(p.x - f.x, p.y - f.y) <= f.radius + p.radius) {
          f.usedBy.push(p.id);
          const heal = Math.max(12, Math.round(p.maxHp * 0.3));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.pushFloatingText(p.x, p.y - 28, `癒しの泉 +${heal}`, '#38bdf8', 16);
          this.pushSfx('potion');
        }
      }
    }
  }

  private pushFloatingText(x: number, y: number, text: string, color: string, size: number): void {
    this.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      size,
      life: 0.72,
      maxLife: 0.72
    });
  }

  private pushSfx(type: SfxEvent['type']): void {
    this.sfxQueue.push({ type });
    if (this.isCoop) {
      this.pendingNetSfx.push({ type });
    }
  }

  public getExploredBits(): number[] {
    return packExplored(this.floorData.explored);
  }

  private buildSnapshotObject(
    sfxEvents: SfxEvent[],
    exploredDiff?: number[],
    exploredBits?: number[]
  ): SimulationSnapshot {
    return {
      tick: this.tick,
      floor: this.floor,
      seed: this.floorData.seed,
      phase: this.phase,
      waveCount: this.waveCount,
      nextWaveSec: Math.ceil(Math.max(0, this.waveTimer)),
      players: structuredClone(this.players),
      enemies: structuredClone(this.enemies),
      projectiles: structuredClone(this.projectiles),
      hazards: structuredClone(this.hazards),
      lightnings: structuredClone(this.lightnings),
      chests: structuredClone(this.floorData.chests),
      traps: structuredClone(this.floorData.traps),
      fountains: structuredClone(this.floorData.fountains),
      groundTelegraphs: structuredClone(this.groundTelegraphs),
      drops: structuredClone(this.drops),
      effects: structuredClone(this.effects),
      floatingTexts: structuredClone(this.floatingTexts),
      sfxEvents,
      exploredDiff: exploredDiff && exploredDiff.length > 0 ? exploredDiff : undefined,
      exploredBits,
      bannerText: this.bannerText
    };
  }

  /**
   * 60Hz ローカル描画用（ネットワーク用の pendingNetExplored は絶対に消費しない！）
   */
  public buildLocalSnapshot(): SimulationSnapshot {
    const sfxEvents = this.sfxQueue.splice(0, this.sfxQueue.length);
    return this.buildSnapshotObject(sfxEvents);
  }

  /**
   * 25Hz P2P送信用（前回送信以降に増えた全視界差分＆SFXを取り出し、必要に応じて全ビットパックも同梱）
   */
  public consumeNetworkSnapshot(includeFullExplored = false): SimulationSnapshot {
    const sfxEvents = this.pendingNetSfx.splice(0, this.pendingNetSfx.length);
    const exploredDiff = this.pendingNetExplored.splice(0, this.pendingNetExplored.length);
    const exploredBits = includeFullExplored ? packExplored(this.floorData.explored) : undefined;
    return this.buildSnapshotObject(sfxEvents, exploredDiff, exploredBits);
  }

  /**
   * テスト・後方互換用エイリアス
   */
  public consumeSnapshot(): SimulationSnapshot {
    return this.buildLocalSnapshot();
  }
}
