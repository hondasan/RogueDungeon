import type { EnemyAiType, EnemyKind, EnemyState } from '../game/types';
import type { Rng } from '../game/rng';

export interface EnemyArchetype {
  kind: EnemyKind;
  baseName: string;
  aiType: EnemyAiType;
  minFloor: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  speed: number;
  radius: number;
  baseExp: number;
  baseGold: number;
}

export const ENEMY_ARCHETYPES: EnemyArchetype[] = [
  {
    kind: 'slime',
    baseName: 'スライム',
    aiType: 'chase',
    minFloor: 1,
    baseHp: 24,
    baseAtk: 8,
    baseDef: 1,
    speed: 84,
    radius: 17,
    baseExp: 9,
    baseGold: 5
  },
  {
    kind: 'bat',
    baseName: 'おおこうもり',
    aiType: 'dash',
    minFloor: 1,
    baseHp: 20,
    baseAtk: 9,
    baseDef: 0,
    speed: 120,
    radius: 16,
    baseExp: 11,
    baseGold: 6
  },
  {
    kind: 'goblin',
    baseName: 'ゴブリン',
    aiType: 'chase',
    minFloor: 1,
    baseHp: 34,
    baseAtk: 11,
    baseDef: 2,
    speed: 96,
    radius: 18,
    baseExp: 14,
    baseGold: 7
  },
  {
    kind: 'mushroom',
    baseName: 'どくキノコ',
    aiType: 'poison',
    minFloor: 1,
    baseHp: 30,
    baseAtk: 9,
    baseDef: 2,
    speed: 74,
    radius: 18,
    baseExp: 15,
    baseGold: 8
  },
  {
    kind: 'skeleton',
    baseName: 'がいこつ剣士',
    aiType: 'ranged',
    minFloor: 2,
    baseHp: 38,
    baseAtk: 13,
    baseDef: 3,
    speed: 86,
    radius: 18,
    baseExp: 18,
    baseGold: 9
  },
  {
    kind: 'bomb',
    baseName: 'ばくだんいわ',
    aiType: 'bomber',
    minFloor: 2,
    baseHp: 42,
    baseAtk: 24,
    baseDef: 4,
    speed: 78,
    radius: 20,
    baseExp: 20,
    baseGold: 11
  },
  {
    kind: 'orc',
    baseName: 'オーク突撃兵',
    aiType: 'charger',
    minFloor: 2,
    baseHp: 56,
    baseAtk: 16,
    baseDef: 4,
    speed: 84,
    radius: 21,
    baseExp: 22,
    baseGold: 12
  },
  {
    kind: 'wizard',
    baseName: 'まどうし',
    aiType: 'mage3',
    minFloor: 3,
    baseHp: 40,
    baseAtk: 14,
    baseDef: 2,
    speed: 78,
    radius: 18,
    baseExp: 24,
    baseGold: 14
  },
  {
    kind: 'slime_knight',
    baseName: 'スライムナイト',
    aiType: 'dash',
    minFloor: 3,
    baseHp: 62,
    baseAtk: 16,
    baseDef: 5,
    speed: 116,
    radius: 20,
    baseExp: 28,
    baseGold: 15
  },
  {
    kind: 'king_slime',
    baseName: 'キングスライム',
    aiType: 'split',
    minFloor: 3,
    baseHp: 110,
    baseAtk: 18,
    baseDef: 4,
    speed: 76,
    radius: 26,
    baseExp: 44,
    baseGold: 22
  },
  {
    kind: 'shaman',
    baseName: 'きめんどうし',
    aiType: 'healer',
    minFloor: 3,
    baseHp: 46,
    baseAtk: 13,
    baseDef: 3,
    speed: 82,
    radius: 18,
    baseExp: 30,
    baseGold: 16
  },
  {
    kind: 'golem',
    baseName: 'ストーンゴーレム',
    aiType: 'tank',
    minFloor: 4,
    baseHp: 96,
    baseAtk: 19,
    baseDef: 8,
    speed: 58,
    radius: 24,
    baseExp: 34,
    baseGold: 18
  },
  {
    kind: 'mimic',
    baseName: 'ミミック',
    aiType: 'dash',
    minFloor: 4,
    baseHp: 74,
    baseAtk: 22,
    baseDef: 6,
    speed: 128,
    radius: 20,
    baseExp: 45,
    baseGold: 42
  },
  {
    kind: 'hellhound',
    baseName: 'ヘルハウンド',
    aiType: 'dash',
    minFloor: 4,
    baseHp: 58,
    baseAtk: 19,
    baseDef: 3,
    speed: 138,
    radius: 19,
    baseExp: 34,
    baseGold: 17
  },
  {
    kind: 'chimera',
    baseName: 'キメラ',
    aiType: 'breath5',
    minFloor: 4,
    baseHp: 68,
    baseAtk: 17,
    baseDef: 4,
    speed: 102,
    radius: 21,
    baseExp: 36,
    baseGold: 19
  },
  {
    kind: 'living_armor',
    baseName: 'さまようよろい',
    aiType: 'summoner',
    minFloor: 4,
    baseHp: 92,
    baseAtk: 19,
    baseDef: 8,
    speed: 78,
    radius: 21,
    baseExp: 40,
    baseGold: 22
  },
  {
    kind: 'gargoyle',
    baseName: 'ガーゴイル',
    aiType: 'ghost',
    minFloor: 5,
    baseHp: 72,
    baseAtk: 18,
    baseDef: 5,
    speed: 96,
    radius: 20,
    baseExp: 38,
    baseGold: 22
  },
  {
    kind: 'dragon',
    baseName: 'ちびドラゴン',
    aiType: 'mage3',
    minFloor: 5,
    baseHp: 112,
    baseAtk: 22,
    baseDef: 7,
    speed: 88,
    radius: 24,
    baseExp: 48,
    baseGold: 26
  },
  {
    kind: 'medusa',
    baseName: 'メデューサ',
    aiType: 'medusa',
    minFloor: 5,
    baseHp: 68,
    baseAtk: 17,
    baseDef: 4,
    speed: 88,
    radius: 19,
    baseExp: 42,
    baseGold: 23
  },
  {
    kind: 'blizzard_man',
    baseName: 'ブリザードマン',
    aiType: 'blizzard',
    minFloor: 5,
    baseHp: 76,
    baseAtk: 18,
    baseDef: 5,
    speed: 84,
    radius: 20,
    baseExp: 44,
    baseGold: 24
  },
  {
    kind: 'devil_armor',
    baseName: 'デビルアーマー',
    aiType: 'armored',
    minFloor: 6,
    baseHp: 118,
    baseAtk: 23,
    baseDef: 10,
    speed: 80,
    radius: 22,
    baseExp: 54,
    baseGold: 28
  },
  {
    kind: 'reaper',
    baseName: 'しにがみ',
    aiType: 'summoner',
    minFloor: 7,
    baseHp: 145,
    baseAtk: 25,
    baseDef: 8,
    speed: 82,
    radius: 24,
    baseExp: 65,
    baseGold: 36
  },
  {
    kind: 'killer_machine',
    baseName: 'キラーマシン',
    aiType: 'killer_machine',
    minFloor: 7,
    baseHp: 132,
    baseAtk: 24,
    baseDef: 9,
    speed: 108,
    radius: 22,
    baseExp: 72,
    baseGold: 38
  },
  {
    kind: 'dark_knight',
    baseName: 'ダークナイト',
    aiType: 'dark_knight',
    minFloor: 8,
    baseHp: 150,
    baseAtk: 27,
    baseDef: 9,
    speed: 112,
    radius: 21,
    baseExp: 80,
    baseGold: 42
  },
  {
    kind: 'archdemon',
    baseName: 'アークデーモン',
    aiType: 'archdemon',
    minFloor: 9,
    baseHp: 185,
    baseAtk: 30,
    baseDef: 9,
    speed: 86,
    radius: 25,
    baseExp: 96,
    baseGold: 48
  },
  {
    kind: 'red_dragon',
    baseName: 'レッドドラゴン',
    aiType: 'red_dragon',
    minFloor: 10,
    baseHp: 240,
    baseAtk: 34,
    baseDef: 11,
    speed: 92,
    radius: 28,
    baseExp: 125,
    baseGold: 62
  }
];

function getRankModifier(floor: number): {
  prefix: string;
  tint: string | null;
  statMul: number;
} {
  if (floor <= 3) return { prefix: '', tint: null, statMul: 1 };
  if (floor <= 6) return { prefix: 'ベス・', tint: '#fb923c', statMul: 1.18 };
  if (floor <= 9) return { prefix: 'ブラッド・', tint: '#f43f5e', statMul: 1.35 };
  if (floor <= 14) return { prefix: 'ダーク・', tint: '#a855f7', statMul: 1.56 };
  return { prefix: 'アビス・', tint: '#38bdf8', statMul: 1.85 };
}

let enemyUid = 1;

export function spawnEnemyByKind(
  kind: EnemyKind,
  floor: number,
  x: number,
  y: number,
  rng: Rng,
  playerCount: number,
  isElite = false
): EnemyState {
  const arch = ENEMY_ARCHETYPES.find((e) => e.kind === kind) ?? ENEMY_ARCHETYPES[0];
  const rank = getRankModifier(floor);

  const isMetal = !isElite && floor >= 2 && arch.kind === 'slime' && rng.chance(0.05);
  // Ver 3.1: 総合ハード強化（HP×1.5倍, ATK×1.5倍, 速度+15%）＋2人協力専用倍率
  const floorGrowth = Math.pow(1.25, floor - 1);
  const coopHpMul = playerCount > 1 ? 2.3 : 1.0;
  const coopAtkMul = playerCount > 1 ? 1.32 : 1.0;
  const eliteHpMul = isElite ? 2.4 : 1.0;
  const eliteAtkMul = isElite ? 1.25 : 1.0;

  const hp = isMetal
    ? 18 + floor * 2
    : Math.round(
        arch.baseHp *
          1.88 *
          floorGrowth *
          rank.statMul *
          coopHpMul *
          eliteHpMul *
          rng.float(0.92, 1.08)
      );
  const atk = Math.round(
    arch.baseAtk * 1.88 * Math.pow(1.2, floor - 1) * rank.statMul * coopAtkMul * eliteAtkMul
  );
  const def = isMetal
    ? 999
    : Math.round(arch.baseDef * Math.pow(1.14, floor - 1) * rank.statMul);
  const expValue = isMetal
    ? Math.round(105 * Math.pow(1.22, floor - 1))
    : Math.round(arch.baseExp * Math.pow(1.17, floor - 1) * rank.statMul * (isElite ? 2.2 : 1));
  const goldValue = isMetal
    ? Math.round(55 + floor * 12)
    : Math.round(arch.baseGold * (1 + (floor - 1) * 0.18) * (isElite ? 2.8 : 1));

  return {
    id: `en_${enemyUid++}`,
    kind: arch.kind,
    name: isMetal
      ? 'メタルスライム'
      : `${isElite ? '★強敵 ' : ''}${rank.prefix}${arch.baseName}`,
    aiType: arch.aiType,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: isElite ? arch.radius + 5 : arch.radius,
    hp,
    maxHp: hp,
    atk,
    def,
    speed: isMetal
      ? Math.round(arch.speed * 1.65)
      : Math.round((arch.speed + Math.min(48, (floor - 1) * 3) + (isElite ? 12 : 0)) * 1.38),
    expValue,
    goldValue,
    tintColor: isMetal ? '#cbd5e1' : isElite ? '#facc15' : rank.tint,
    isMetal,
    isElite,
    attackTimer: rng.float(0.15, 0.55),
    actionTimer: rng.float(0.6, 1.6),
    stunTimer: 0,
    slowTimer: 0,
    hitFlashTimer: 0,
    walkPhase: rng.float(0, Math.PI * 2),
    telegraphTimer: 0
  };
}

export function spawnEnemyForFloor(
  floor: number,
  x: number,
  y: number,
  rng: Rng,
  playerCount: number,
  isElite = false
): EnemyState {
  const eligible = ENEMY_ARCHETYPES.filter((e) => e.minFloor <= floor);
  const arch = rng.pick(eligible);
  return spawnEnemyByKind(arch.kind, floor, x, y, rng, playerCount, isElite);
}
