export interface Rng {
  next(): number; // [0, 1)
  int(min: number, max: number): number; // [min, max] inclusive
  float(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  chance(prob: number): boolean;
}

/**
 * Mulberry32 決定論的乱数生成器
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min: number, max: number): number {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    float(min: number, max: number): number {
      return next() * (max - min) + min;
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)];
    },
    chance(prob: number): boolean {
      return next() < prob;
    }
  };
}
