export type EquipSlot = 'weapon' | 'armor' | 'shield' | 'accessory';

export type WeaponCategory =
  | 'sword'
  | 'axe'
  | 'staff'
  | 'holy_staff'
  | 'bow'
  | 'claw';

export type ChestRarity = 'wood' | 'silver' | 'gold';

export type BiomeType = 'ruins' | 'cave' | 'lava' | 'abyss';

export type GamePhase =
  | 'title'
  | 'lobby'
  | 'gacha'
  | 'exploring'
  | 'camp'
  | 'gameover';

export interface EquipmentItem {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  tier: number;
  rarity: ChestRarity;
  plusLevel: number;
  icon: string;
  weaponCategory?: WeaponCategory;
  skillName?: string;
  skillDesc?: string;
  skillCooldown?: number;
  attackCooldown?: number;
  attackRange?: number;
  atkBonus: number;
  defBonus: number;
  hpBonus: number;
  spdBonus: number; // 倍率加算 (例: 0.12 = +12%)
  critBonus: number; // 加算 (例: 0.1 = +10%)
  cdReduction: number; // 0〜0.4
  hpRegen: number; // 毎秒HP回復量
  reviveOnce?: boolean; // きんのロザリオ効果
  description: string;
}

export interface PlayerEquipment {
  weapon: EquipmentItem;
  armor: EquipmentItem | null;
  shield: EquipmentItem | null;
  accessory: EquipmentItem | null;
}

export interface ComputedStats {
  maxHp: number;
  atk: number;
  def: number;
  moveSpeed: number;
  attackSpeedMul: number;
  critChance: number;
  cdReduction: number;
  hpRegen: number;
  hasRosary: boolean;
}

export interface PlayerInput {
  moveX: number;
  moveY: number;
  attack: boolean;
  skill: boolean;
  dash: boolean;
  heal: boolean;
}

export interface PlayerState {
  id: string; // 'p1' | 'p2'
  name: string;
  colorIndex: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  targetEnemyId: string | null;
  level: number;
  exp: number;
  nextExp: number;
  hp: number;
  maxHp: number;
  potions: number;
  maxPotions: number;
  equipment: PlayerEquipment;
  attackTimer: number;
  skillTimer: number;
  skillMaxCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  defBuffTimer: number;
  rosaryUsedFloor: boolean;
  downed: boolean;
  reviveProgress: number; // 0..1
  pendingChests: ChestRarity[];
  kills: number;
  walkPhase: number;
  swingTimer: number;
  swingAngle: number;
  gachaResult: GachaResult | null;
  campLoot: CampLootItem[];
  campReady: boolean;
}

export interface GachaResult {
  rarity: ChestRarity;
  items: EquipmentItem[];
  headline: string;
}

export interface CampLootItem {
  lootId: string;
  rarity: ChestRarity;
  item: EquipmentItem;
  status: 'pending' | 'equipped' | 'discarded';
}

export type EnemyAiType = 'chase' | 'dash' | 'ranged' | 'tank';

export interface EnemyState {
  id: string;
  kind: 'slime' | 'goblin' | 'bat' | 'skeleton' | 'golem' | 'dragon';
  name: string;
  aiType: EnemyAiType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  expValue: number;
  tintColor: string | null;
  isMetal: boolean;
  attackTimer: number;
  actionTimer: number;
  stunTimer: number;
  slowTimer: number;
  hitFlashTimer: number;
  walkPhase: number;
}

export interface ProjectileState {
  id: string;
  ownerId: string; // player id or 'enemy'
  fromEnemy: boolean;
  kind:
    | 'arrow'
    | 'boomerang'
    | 'magic_bolt'
    | 'holy_bolt'
    | 'fire_orb'
    | 'enemy_bolt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitIds: string[];
  returning?: boolean;
  color: string;
}

export interface MapChest {
  id: string;
  x: number;
  y: number;
  rarity: ChestRarity;
  collectedBy: string[]; // プレイヤーIDごと個別回収
}

export interface FloorDrop {
  id: string;
  kind: 'chest' | 'potion';
  ownerId: string | null; // chestは個別ドロップ、potionは共有拾得可
  rarity?: ChestRarity;
  x: number;
  y: number;
  life: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface VisualEffect {
  id: string;
  kind: 'slash' | 'ring' | 'explosion' | 'heal_area' | 'hit' | 'levelup';
  x: number;
  y: number;
  radius: number;
  angle: number;
  arc?: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RoomRect {
  id: number;
  x: number; // tile coords
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface FloorData {
  floor: number;
  seed: number;
  biome: BiomeType;
  width: number; // tiles
  height: number; // tiles
  tileSize: number; // px (48)
  tiles: number[]; // 0 = wall, 1 = floor
  explored: number[]; // 0 = hidden, 1 = explored
  rooms: RoomRect[];
  spawnPoint: { x: number; y: number };
  stairsPoint: { x: number; y: number };
  chests: MapChest[];
}

export interface SfxEvent {
  type:
    | 'slash'
    | 'axe'
    | 'magic'
    | 'holy'
    | 'bow'
    | 'claw'
    | 'hit'
    | 'crit'
    | 'hurt'
    | 'chest'
    | 'potion'
    | 'levelup'
    | 'stairs'
    | 'revive'
    | 'gameover';
}

export interface SimulationSnapshot {
  tick: number;
  floor: number;
  seed: number;
  phase: GamePhase;
  stairsCountdown: number | null;
  players: PlayerState[];
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  chests: MapChest[];
  drops: FloorDrop[];
  effects: VisualEffect[];
  floatingTexts: FloatingText[];
  sfxEvents: SfxEvent[];
  exploredDiff?: number[]; // 新たに探索済みになったタイルインデックス
}

// P2P メッセージ型
export type NetMessage =
  | { type: 'hello'; playerName: string }
  | { type: 'lobby_state'; hostName: string; guestConnected: boolean }
  | { type: 'start_gacha'; seed: number }
  | { type: 'gacha_roll' }
  | { type: 'gacha_state'; players: PlayerState[] }
  | { type: 'floor_init'; floor: number; seed: number; players: PlayerState[] }
  | { type: 'input'; input: PlayerInput }
  | { type: 'snapshot'; snapshot: SimulationSnapshot }
  | { type: 'camp_enter'; floor: number; players: PlayerState[] }
  | { type: 'camp_action'; lootId: string; action: 'equip' | 'discard' }
  | { type: 'camp_ready'; ready: boolean }
  | { type: 'camp_state'; players: PlayerState[] }
  | { type: 'gameover'; floor: number; players: PlayerState[] }
  | { type: 'restart_request' };
