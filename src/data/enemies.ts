import type { EnemyAiType, EnemyState } from '../game/types';
import type { Rng } from '../game/rng';

export interface EnemyArchetype {
  kind: EnemyState['kind'];
  baseName: string;
  aiType: EnemyAiType;
  minFloor: number;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  speed: number;
  radius: number;
  baseExp: number;
}

export const ENEMY_ARCHETYPES: EnemyArchetype[] = [
  {
    kind: 'slime',
    baseName: 'スライム',
    aiType: 'chase',
    minFloor: 1,
    baseHp: 22,
    baseAtk: 7,
    baseDef: 1,
    speed: 78,
    radius: 17,
    baseExp: 9
  },
  {
    kind: 'bat',
    baseName: 'おおこうもり',
    aiType: 'dash',
    minFloor: 1,
    baseHp: 18,
    baseAtk: 8,
    baseDef: 0,
    speed: 118,
    radius: 16,
    baseExp: 11
  },
  {
    kind: 'goblin',
    baseName: 'ゴブリン',
    aiType: 'chase',
    minFloor: 1,
    baseHp: 32,
    baseAtk: 10,
    baseDef: 2,
    speed: 92,
    radius: 18,
    baseExp: 14
  },
  {
    kind: 'skeleton',
    baseName: 'がいこつ剣士',
    aiType: 'ranged',
    minFloor: 2,
    baseHp: 36,
    baseAtk: 12,
    baseDef: 3,
    speed: 82,
    radius: 18,
    baseExp: 18
  },
  {
    kind: 'golem',
    baseName: 'ストーンゴーレム',
    aiType: 'tank',
    minFloor: 4,
    baseHp: 78,
    baseAtk: 16,
    baseDef: 7,
    speed: 56,
    radius: 23,
    baseExp: 32
  },
  {
    kind: 'dragon',
    baseName: 'ちびドラゴン',
    aiType: 'ranged',
    minFloor: 6,
    baseHp: 96,
    baseAtk: 20,
    baseDef: 6,
    speed: 86,
    radius: 23,
    baseExp: 44
  }
];

function getRankModifier(floor: number): {
  prefix: string;
  tint: string | null;
  statMul: number;
} {
  if (floor <= 3) return { prefix: '', tint: null, statMul: 1 };
  if (floor <= 6) return { prefix: 'ベス・', tint: '#fb923c', statMul: 1.15 };
  if (floor <= 9) return { prefix: 'ブラッド・', tint: '#f43f5e', statMul: 1.3 };
  if (floor <= 14) return { prefix: 'ダーク・', tint: '#a855f7', statMul: 1.5 };
  return { prefix: 'アビス・', tint: '#38bdf8', statMul: 1.75 };
}

let enemyUid = 1;

/**
 * 階層に応じた無限スケーリング敵生成
 */
export function spawnEnemyForFloor(
  floor: number,
  x: number,
  y: number,
  rng: Rng,
  playerCount: number
): EnemyState {
  const eligible = ENEMY_ARCHETYPES.filter((e) => e.minFloor <= floor);
  const arch = rng.pick(eligible);
  const rank = getRankModifier(floor);

  // 低確率でメタル系レア個体（高防御・超経験値・確定宝箱相当の美味しさ）
  const isMetal = floor >= 2 && arch.kind === 'slime' && rng.chance(0.06);

  const floorGrowth = Math.pow(1.19, floor - 1);
  const coopMul = playerCount > 1 ? 1.35 : 1.0;

  const hp = isMetal
    ? 12 + floor * 2
    : Math.round(arch.baseHp * floorGrowth * rank.statMul * coopMul * rng.float(0.92, 1.08));
  const atk = Math.round(arch.baseAtk * Math.pow(1.14, floor - 1) * rank.statMul);
  const def = isMetal
    ? 999
    : Math.round(arch.baseDef * Math.pow(1.12, floor - 1) * rank.statMul);
  const expValue = isMetal
    ? Math.round(90 * Math.pow(1.22, floor - 1))
    : Math.round(arch.baseExp * Math.pow(1.16, floor - 1) * rank.statMul);

  return {
    id: `en_${enemyUid++}`,
    kind: arch.kind,
    name: isMetal ? 'メタルスライム' : `${rank.prefix}${arch.baseName}`,
    aiType: arch.aiType,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: arch.radius,
    hp,
    maxHp: hp,
    atk,
    def,
    speed: isMetal ? arch.speed * 1.45 : arch.speed + Math.min(35, (floor - 1) * 2),
    expValue,
    tintColor: isMetal ? '#cbd5e1' : rank.tint,
    isMetal,
    attackTimer: rng.float(0.2, 0.8),
    actionTimer: rng.float(0.5, 1.8),
    stunTimer: 0,
    slowTimer: 0,
    hitFlashTimer: 0,
    walkPhase: rng.float(0, Math.PI * 2)
  };
}
