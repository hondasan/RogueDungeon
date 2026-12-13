import { describe, expect, it } from 'vitest';
import {
  generateDungeon,
  getBiomeForFloor,
  packExplored,
  unpackExploredInto
} from '../src/game/dungeonGenerator';

function bfsReachable(tiles: number[], width: number, height: number, sx: number, sy: number): Set<number> {
  const visited = new Set<number>();
  const start = sy * width + sx;
  if (tiles[start] !== 1) return visited;
  visited.add(start);
  const q = [start];
  let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    const x = cur % width;
    const y = (cur - x) / width;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const idx = ny * width + nx;
      if (tiles[idx] === 1 && !visited.has(idx)) {
        visited.add(idx);
        q.push(idx);
      }
    }
  }
  return visited;
}

describe('generateDungeon', () => {
  it('同一シード・同一階層から完全に同じダンジョンが生成される（P2P同期前提）', () => {
    const a = generateDungeon(3, 987654);
    const b = generateDungeon(3, 987654);
    expect(a.tiles).toEqual(b.tiles);
    expect(a.spawnPoint).toEqual(b.spawnPoint);
    expect(a.stairsPoint).toEqual(b.stairsPoint);
    expect(a.chests).toEqual(b.chests);
  });

  it('B1F〜B30Fまでスタート地点から階段まで必ず到達可能である', () => {
    for (let floor = 1; floor <= 30; floor++) {
      const d = generateDungeon(floor, 1000 + floor * 37);
      const sx = Math.floor(d.spawnPoint.x / d.tileSize);
      const sy = Math.floor(d.spawnPoint.y / d.tileSize);
      const gx = Math.floor(d.stairsPoint.x / d.tileSize);
      const gy = Math.floor(d.stairsPoint.y / d.tileSize);

      const reachable = bfsReachable(d.tiles, d.width, d.height, sx, sy);
      expect(reachable.has(gy * d.width + gx)).toBe(true);
      expect(d.chests.length).toBeGreaterThanOrEqual(2);
      expect(d.chests.length).toBeLessThanOrEqual(3);
      expect(d.traps.length).toBeGreaterThanOrEqual(1);
      if (floor === 1) {
        expect(d.width).toBe(44);
        expect(d.height).toBe(34);
      } else if (floor === 30) {
        expect(d.width).toBe(60);
        expect(d.height).toBe(46);
      }
    }
  });

  it('packExplored と unpackExploredInto で探索マップをロスなくビットパック復元できる', () => {
    const d = generateDungeon(2, 12345);
    d.explored[0] = 1;
    d.explored[17] = 1;
    d.explored[d.explored.length - 1] = 1;
    const packed = packExplored(d.explored);
    const target = new Array<number>(d.explored.length).fill(0);
    unpackExploredInto(packed, target);
    expect(target).toEqual(d.explored);
  });

  it('3階層ごとにバイオームが循環変化する', () => {
    expect(getBiomeForFloor(1)).toBe('ruins');
    expect(getBiomeForFloor(3)).toBe('ruins');
    expect(getBiomeForFloor(4)).toBe('cave');
    expect(getBiomeForFloor(7)).toBe('lava');
    expect(getBiomeForFloor(10)).toBe('abyss');
    expect(getBiomeForFloor(13)).toBe('ruins');
  });
});
