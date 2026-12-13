export type EquipSlot = 'weapon' | 'armor' | 'shield' | 'accessory';
export type WeaponSlotTarget = 'mainWeapon' | 'subWeapon';

export type WeaponCategory =
  | 'sword'
  | 'axe'
  | 'spear'
  | 'whip'
  | 'staff'
  | 'ice_staff'
  | 'thunder_staff'
  | 'holy_staff'
  | 'bow'
  | 'claw'
  | 'orb'
  | 'bomb';

export type ChestRarity = 'wood' | 'silver' | 'gold';

export type ItemRarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'LEGEND';

export type AffixKind =
  | 'lifesteal'
  | 'range'
  | 'cd'
  | 'extra_proj'
  | 'crit'
  | 'crit_dmg'
  | 'dmg_reduce'
  | 'move_spd'
  | 'gold_bonus'
  | 'exp_bonus';

export interface EquipmentAffix {
  kind: AffixKind;
  label: string;
  value: number;
}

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
  rarity: ItemRarity;
  chestSource: ChestRarity;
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
  spdBonus: number;
  critBonus: number;
  cdReduction: number;
  hpRegen: number;
  reviveOnce?: boolean;
  affixes: EquipmentAffix[];
  sellPrice: number;
  description: string;
}

export interface PlayerEquipment {
  mainWeapon: EquipmentItem;
  subWeapon: EquipmentItem | null;
  armor: EquipmentItem | null;
  shield: EquipmentItem | null;
  accessory: EquipmentItem | null;
}

export type PassiveId =
  | 'atk_up'
  | 'def_up'
  | 'hp_up'
  | 'spd_up'
  | 'range_up'
  | 'aspd_up'
  | 'cd_up'
  | 'crit_up'
  | 'vamp_up'
  | 'luck_up'
  | 'magnet_up';

export interface CampShopOffer {
  offerId: string;
  kind: 'passive' | 'potion' | 'heal';
  passiveId?: PassiveId;
  name: string;
  desc: string;
  cost: number;
  purchased: boolean;
}

export interface ComputedStats {
  maxHp: number;
  atk: number;
  subAtk: number;
  def: number;
  moveSpeed: number;
  attackSpeedMul: number;
  rangeMul: number;
  critChance: number;
  critDmgMul: number;
  cdReduction: number;
  dmgReduce: number;
  lifesteal: number;
  hpRegen: number;
  killHeal: number;
  goldBonus: number;
  expBonus: number;
  extraProj: number;
  pickupRange: number;
  luckLevel: number;
  hasRosary: boolean;
}

export interface PlayerInput {
  moveX: number;
  moveY: number;
  heal: boolean;
}

export interface PlayerState {
  id: string;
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
  gold: number;
  equipment: PlayerEquipment;
  passives: Record<string, number>;
  mainAttackTimer: number;
  mainSkillTimer: number;
  mainSkillMaxCd: number;
  subAttackTimer: number;
  subSkillTimer: number;
  subSkillMaxCd: number;
  orbAngle: number;
  orbBurstTimer: number;
  invulnTimer: number;
  defBuffTimer: number;
  slowTimer: number;
  rosaryUsedFloor: boolean;
  downed: boolean;
  reviveProgress: number;
  pendingChests: ChestRarity[];
  kills: number;
  walkPhase: number;
  swingTimer: number;
  swingAngle: number;
  gachaResult: GachaResult | null;
  campBag: EquipmentItem[];
  campShop: CampShopOffer[];
  campSoldGold: number;
  campRerollCount: number;
  campReady: boolean;
}

export interface GachaResult {
  rarity: ChestRarity;
  items: EquipmentItem[];
  headline: string;
}

export type EnemyKind =
  | 'slime'
  | 'goblin'
  | 'bat'
  | 'skeleton'
  | 'golem'
  | 'dragon'
  | 'mushroom'
  | 'bomb'
  | 'orc'
  | 'wizard'
  | 'slime_knight'
  | 'mimic'
  | 'gargoyle'
  | 'reaper'
  | 'king_slime'
  | 'shaman'
  | 'hellhound'
  | 'chimera'
  | 'living_armor'
  | 'medusa'
  | 'blizzard_man'
  | 'devil_armor'
  | 'killer_machine'
  | 'dark_knight'
  | 'archdemon'
  | 'red_dragon';

export type EnemyAiType =
  | 'chase'
  | 'dash'
  | 'ranged'
  | 'tank'
  | 'poison'
  | 'bomber'
  | 'charger'
  | 'mage3'
  | 'ghost'
  | 'summoner'
  | 'split'
  | 'healer'
  | 'breath5'
  | 'medusa'
  | 'blizzard'
  | 'armored'
  | 'killer_machine'
  | 'dark_knight'
  | 'archdemon'
  | 'red_dragon';

export interface EnemyState {
  id: string;
  kind: EnemyKind;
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
  goldValue: number;
  tintColor: string | null;
  isMetal: boolean;
  isElite: boolean;
  attackTimer: number;
  actionTimer: number;
  stunTimer: number;
  slowTimer: number;
  hitFlashTimer: number;
  walkPhase: number;
  telegraphTimer: number;
  telegraphMax?: number;
  telegraphType?: 'explode' | 'charge';
  telegraphAngle?: number;
}

export interface ProjectileState {
  id: string;
  ownerId: string;
  fromEnemy: boolean;
  kind:
    | 'arrow'
    | 'boomerang'
    | 'magic_bolt'
    | 'ice_bolt'
    | 'holy_bolt'
    | 'bomb_proj'
    | 'enemy_bolt';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  critDmgMul?: number;
  lifesteal?: number;
  aoeRadius?: number;
  appliesSlow?: boolean;
  spawnFire?: boolean;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitIds: string[];
  returning?: boolean;
  color: string;
}

export interface HazardZone {
  id: string;
  kind: 'poison' | 'fire' | 'ice';
  fromEnemy: boolean;
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  damagePerTick: number;
  tickTimer: number;
  life: number;
  maxLife: number;
}

export interface GroundTelegraph {
  id: string;
  x: number;
  y: number;
  radius: number;
  damage: number;
  timer: number;
  maxTimer: number;
  color: string;
}

export interface LightningBolt {
  id: string;
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

export interface MapChest {
  id: string;
  x: number;
  y: number;
  rarity: ChestRarity;
  collectedBy: string[];
}

export interface FloorDrop {
  id: string;
  kind: 'chest' | 'potion' | 'coin';
  ownerId: string | null;
  rarity?: ChestRarity;
  goldAmount?: number;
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
  kind: 'slash' | 'ring' | 'explosion' | 'heal_area' | 'hit' | 'levelup' | 'thrust';
  x: number;
  y: number;
  radius: number;
  angle: number;
  arc?: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface SpikeTrap {
  id: string;
  x: number;
  y: number;
  radius: number;
  phaseOffset: number;
  state: 'idle' | 'warn' | 'active';
}

export interface HealingFountain {
  id: string;
  x: number;
  y: number;
  radius: number;
  usedBy: string[];
}

export interface RoomRect {
  id: number;
  x: number;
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
  width: number;
  height: number;
  tileSize: number;
  tiles: number[];
  explored: number[];
  rooms: RoomRect[];
  spawnPoint: { x: number; y: number };
  stairsPoint: { x: number; y: number };
  chests: MapChest[];
  traps: SpikeTrap[];
  fountains: HealingFountain[];
}

export interface SfxEvent {
  type:
    | 'slash'
    | 'axe'
    | 'magic'
    | 'holy'
    | 'bow'
    | 'claw'
    | 'thunder'
    | 'bomb'
    | 'hit'
    | 'crit'
    | 'hurt'
    | 'chest'
    | 'coin'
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
  waveCount: number;
  nextWaveSec: number;
  players: PlayerState[];
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  hazards: HazardZone[];
  lightnings: LightningBolt[];
  chests: MapChest[];
  traps: SpikeTrap[];
  fountains: HealingFountain[];
  groundTelegraphs: GroundTelegraph[];
  drops: FloorDrop[];
  effects: VisualEffect[];
  floatingTexts: FloatingText[];
  sfxEvents: SfxEvent[];
  exploredDiff?: number[];
  exploredBits?: number[];
  bannerText?: string | null;
}

export type NetMessage =
  | { type: 'hello'; playerName: string }
  | { type: 'lobby_state'; hostName: string; guestConnected: boolean }
  | { type: 'start_gacha'; seed: number }
  | { type: 'gacha_roll' }
  | { type: 'gacha_state'; players: PlayerState[] }
  | { type: 'floor_init'; floor: number; seed: number; players: PlayerState[]; exploredBits: number[] }
  | { type: 'input'; input: PlayerInput }
  | { type: 'snapshot'; snapshot: SimulationSnapshot }
  | { type: 'camp_enter'; floor: number; players: PlayerState[] }
  | { type: 'camp_equip'; itemUid: string; targetSlot?: WeaponSlotTarget }
  | { type: 'camp_unequip_sub' }
  | { type: 'camp_swap_weapons' }
  | { type: 'camp_sell_all' }
  | { type: 'camp_auto_equip' }
  | { type: 'camp_buy_shop'; offerId: string }
  | { type: 'camp_reroll_shop' }
  | { type: 'camp_ready'; ready: boolean }
  | { type: 'camp_state'; players: PlayerState[] }
  | { type: 'gameover'; floor: number; players: PlayerState[] }
  | { type: 'restart_request' };
