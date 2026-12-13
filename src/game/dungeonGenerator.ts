import type {
  BiomeType,
  ChestRarity,
  FloorData,
  HealingFountain,
  MapChest,
  RoomRect,
  SpikeTrap
} from './types';
import { createRng } from './rng';

export const TILE_SIZE = 48;

/**
 * explored配列（0/1）をiPad Safari PeerJS互換の軽量 number[] ビットパックに変換
 */
export function packExplored(explored: number[]): number[] {
  const bytes = new Array<number>(Math.ceil(explored.length / 8)).fill(0);
  for (let i = 0; i < explored.length; i++) {
    if (explored[i] === 1) {
      bytes[i >> 3] |= 1 << (i & 7);
    }
  }
  return bytes;
}

/**
 * ビットパック配列を explored 配列へ OR マージ（欠損ゼロ）
 */
export function unpackExploredInto(packed: number[], target: number[]): void {
  for (let i = 0; i < target.length; i++) {
    const byte = packed[i >> 3] ?? 0;
    if ((byte & (1 << (i & 7))) !== 0) {
      target[i] = 1;
    }
  }
}

export function getBiomeForFloor(floor: number): BiomeType {
  const idx = Math.floor((floor - 1) / 3) % 4;
  switch (idx) {
    case 0:
      return 'ruins';
    case 1:
      return 'cave';
    case 2:
      return 'lava';
    default:
      return 'abyss';
  }
}

export function getBiomeLabel(biome: BiomeType): string {
  switch (biome) {
    case 'ruins':
      return '古の石造り遺跡';
    case 'cave':
      return '苔むす地下洞窟';
    case 'lava':
      return '灼熱の溶岩窟';
    case 'abyss':
      return '深淵の古代神殿';
  }
}

function carveRect(
  tiles: number[],
  mapW: number,
  mapH: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): void {
  const x0 = Math.max(1, rx);
  const y0 = Math.max(1, ry);
  const x1 = Math.min(mapW - 2, rx + rw - 1);
  const y1 = Math.min(mapH - 2, ry + rh - 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      tiles[y * mapW + x] = 1;
    }
  }
}

/**
 * リアルタイム移動・2人すれ違いで引っかからないよう通路幅は2タイル以上で掘る
 */
function carveCorridor(
  tiles: number[],
  mapW: number,
  mapH: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  horizontalFirst: boolean
): void {
  const carveBrush = (tx: number, ty: number) => {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const cx = tx + dx;
        const cy = ty + dy;
        if (cx >= 1 && cx < mapW - 1 && cy >= 1 && cy < mapH - 1) {
          tiles[cy * mapW + cx] = 1;
        }
      }
    }
  };

  let x = ax;
  let y = ay;
  if (horizontalFirst) {
    while (x !== bx) {
      carveBrush(x, y);
      x += x < bx ? 1 : -1;
    }
    while (y !== by) {
      carveBrush(x, y);
      y += y < by ? 1 : -1;
    }
  } else {
    while (y !== by) {
      carveBrush(x, y);
      y += y < by ? 1 : -1;
    }
    while (x !== bx) {
      carveBrush(x, y);
      x += x < bx ? 1 : -1;
    }
  }
  carveBrush(bx, by);
}

/**
 * 決定論的ダンジョン生成（同じfloorとseedなら完全一致）
 */
export function generateDungeon(floor: number, seed: number): FloorData {
  const rng = createRng((seed ^ (floor * 2654435761)) >>> 0);
  const biome = getBiomeForFloor(floor);

  // Ver 2.1: 約1.5倍のしっかり探索サイズ（B1F 44x34 -> 深層 60x46）
  const width = Math.min(60, 44 + Math.floor((floor - 1) / 2) * 2);
  const height = Math.min(46, 34 + Math.floor((floor - 1) / 2) * 2);
  const targetRooms = Math.min(16, 9 + Math.floor(floor / 2));

  const tiles = new Array<number>(width * height).fill(0);
  const explored = new Array<number>(width * height).fill(0);
  const rooms: RoomRect[] = [];

  for (let attempt = 0; attempt < 420 && rooms.length < targetRooms; attempt++) {
    const rw = rng.int(6, 10);
    const rh = rng.int(6, 9);
    const rx = rng.int(2, width - rw - 3);
    const ry = rng.int(2, height - rh - 3);

    const overlaps = rooms.some(
      (r) =>
        rx < r.x + r.w + 2 &&
        rx + rw + 2 > r.x &&
        ry < r.y + r.h + 2 &&
        ry + rh + 2 > r.y
    );
    if (overlaps) continue;

    const room: RoomRect = {
      id: rooms.length,
      x: rx,
      y: ry,
      w: rw,
      h: rh,
      cx: Math.floor(rx + rw / 2),
      cy: Math.floor(ry + rh / 2)
    };
    rooms.push(room);
    carveRect(tiles, width, height, rx, ry, rw, rh);
  }

  // 万一部屋数が少なすぎる場合の保険（テスト・極端シード対策）
  if (rooms.length < 2) {
    const r0: RoomRect = { id: 0, x: 2, y: 2, w: 7, h: 7, cx: 5, cy: 5 };
    const r1: RoomRect = {
      id: 1,
      x: width - 10,
      y: height - 10,
      w: 7,
      h: 7,
      cx: width - 7,
      cy: height - 7
    };
    rooms.length = 0;
    rooms.push(r0, r1);
    carveRect(tiles, width, height, r0.x, r0.y, r0.w, r0.h);
    carveRect(tiles, width, height, r1.x, r1.y, r1.w, r1.h);
  }

  // プリム法で全部屋を最小全域木接続
  const connected = new Set<number>([0]);
  while (connected.size < rooms.length) {
    let bestA = 0;
    let bestB = 0;
    let bestDist = Infinity;

    for (const a of connected) {
      for (let b = 0; b < rooms.length; b++) {
        if (connected.has(b)) continue;
        const dx = rooms[a].cx - rooms[b].cx;
        const dy = rooms[a].cy - rooms[b].cy;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestA = a;
          bestB = b;
        }
      }
    }

    carveCorridor(
      tiles,
      width,
      height,
      rooms[bestA].cx,
      rooms[bestA].cy,
      rooms[bestB].cx,
      rooms[bestB].cy,
      rng.chance(0.5)
    );
    connected.add(bestB);
  }

  // ループ通路を2〜3本追加して探索を立体的に
  const extraCorridors = rooms.length >= 8 ? 3 : 2;
  for (let i = 0; i < extraCorridors; i++) {
    const a = rng.pick(rooms);
    const b = rng.pick(rooms);
    if (a.id !== b.id) {
      carveCorridor(tiles, width, height, a.cx, a.cy, b.cx, b.cy, rng.chance(0.5));
    }
  }

  // BFSでスタート部屋(rooms[0])から最も遠い部屋を階段部屋に選ぶ
  const startRoom = rooms[0];
  const distGrid = new Int32Array(width * height).fill(-1);
  const startIdx = startRoom.cy * width + startRoom.cx;
  distGrid[startIdx] = 0;
  const q: number[] = [startIdx];
  let qHead = 0;
  while (qHead < q.length) {
    const curr = q[qHead++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const d = distGrid[curr];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (tiles[nIdx] === 1 && distGrid[nIdx] === -1) {
        distGrid[nIdx] = d + 1;
        q.push(nIdx);
      }
    }
  }

  let stairsRoom = rooms[rooms.length - 1];
  let maxRoomDist = -1;
  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i];
    const d = distGrid[r.cy * width + r.cx];
    if (d > maxRoomDist) {
      maxRoomDist = d;
      stairsRoom = r;
    }
  }

  const spawnPoint = {
    x: (startRoom.cx + 0.5) * TILE_SIZE,
    y: (startRoom.cy + 0.5) * TILE_SIZE
  };

  const stairsPoint = {
    x: (stairsRoom.cx + 0.5) * TILE_SIZE,
    y: (stairsRoom.cy + 0.5) * TILE_SIZE
  };

  // Ver 3.0: マップ宝箱配置を適正数（2〜3個）に絞り込み、1個1個の価値を高める
  const chests: MapChest[] = [];
  const candidateRooms = rooms.filter((r) => r.id !== startRoom.id);
  const chestCount = Math.min(candidateRooms.length, rng.int(2, 3));
  const usedRoomIds = new Set<number>();

  for (let i = 0; i < chestCount; i++) {
    const available = candidateRooms.filter((r) => !usedRoomIds.has(r.id));
    if (available.length === 0) break;
    const room = rng.pick(available);
    usedRoomIds.add(room.id);

    const tx = rng.int(room.x + 1, room.x + room.w - 2);
    const ty = rng.int(room.y + 1, room.y + room.h - 2);
    const rRoll = rng.next();
    const goldChance = Math.min(0.24, 0.06 + (floor - 1) * 0.02);
    const silverChance = Math.min(0.38, 0.22 + (floor - 1) * 0.02);
    let rarity: ChestRarity = 'wood';
    if (rRoll < goldChance) rarity = 'gold';
    else if (rRoll < goldChance + silverChance) rarity = 'silver';

    chests.push({
      id: `mchest_${floor}_${i}`,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      rarity,
      collectedBy: []
    });
  }

  // ステージギミック1：トゲ床トラップ（スタート部屋・階段直上を避けて各部屋へ4〜7個）
  const traps: SpikeTrap[] = [];
  const trapTarget = Math.min(7, 4 + Math.floor(floor / 3));
  for (let i = 0; i < trapTarget && candidateRooms.length > 0; i++) {
    const room = rng.pick(candidateRooms);
    const tx = rng.int(room.x + 1, room.x + room.w - 2);
    const ty = rng.int(room.y + 1, room.y + room.h - 2);
    const wx = (tx + 0.5) * TILE_SIZE;
    const wy = (ty + 0.5) * TILE_SIZE;
    if (Math.hypot(wx - stairsPoint.x, wy - stairsPoint.y) < 96) continue;
    if (traps.some((t) => Math.hypot(t.x - wx, t.y - wy) < 64)) continue;
    traps.push({
      id: `trap_${floor}_${i}`,
      x: wx,
      y: wy,
      radius: 20,
      phaseOffset: Number(rng.float(0, 4.5).toFixed(2)),
      state: 'idle'
    });
  }

  // ステージギミック2：癒しの泉（65%確率で中間部屋に1個）
  const fountains: HealingFountain[] = [];
  const midRooms = candidateRooms.filter((r) => r.id !== stairsRoom.id);
  if (midRooms.length > 0 && rng.chance(0.65)) {
    const room = rng.pick(midRooms);
    fountains.push({
      id: `fountain_${floor}`,
      x: (room.cx + 0.5) * TILE_SIZE,
      y: (room.cy + 0.5) * TILE_SIZE,
      radius: 24,
      usedBy: []
    });
  }

  return {
    floor,
    seed,
    biome,
    width,
    height,
    tileSize: TILE_SIZE,
    tiles,
    explored,
    rooms,
    spawnPoint,
    stairsPoint,
    chests,
    traps,
    fountains
  };
}
