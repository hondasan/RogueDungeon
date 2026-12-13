import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const RAW_DIR = path.resolve('raw_assets');
const OUT_DIR = path.resolve('public/assets');

const SPRITE_FILES = [
  'player1.png',
  'player2.png',
  'enemy_slime.png',
  'enemy_goblin.png',
  'enemy_bat.png',
  'enemy_skeleton.png',
  'enemy_golem.png',
  'enemy_dragon.png',
  'enemy_mushroom.png',
  'enemy_bomb.png',
  'enemy_orc.png',
  'enemy_wizard.png',
  'enemy_slime_knight.png',
  'enemy_mimic.png',
  'enemy_gargoyle.png',
  'enemy_reaper.png',
  'enemy_king_slime.png',
  'enemy_shaman.png',
  'enemy_hellhound.png',
  'enemy_chimera.png',
  'enemy_living_armor.png',
  'enemy_medusa.png',
  'enemy_blizzard_man.png',
  'enemy_devil_armor.png',
  'enemy_killer_machine.png',
  'enemy_dark_knight.png',
  'enemy_archdemon.png',
  'enemy_red_dragon.png',
  'chest_wood.png',
  'chest_silver.png',
  'chest_gold.png',
  'stairs.png',
  'potion.png',
  'coin.png'
];

const ICON_FILES = [
  'icon_sword.png',
  'icon_axe.png',
  'icon_spear.png',
  'icon_whip.png',
  'icon_staff.png',
  'icon_ice_staff.png',
  'icon_thunder_staff.png',
  'icon_holy_staff.png',
  'icon_bow.png',
  'icon_claw.png',
  'icon_orb.png',
  'icon_bomb.png',
  'icon_armor.png',
  'icon_shield.png',
  'icon_accessory.png'
];

const TILE_FILES = [
  'tile_ruins_floor.png',
  'tile_ruins_wall.png',
  'tile_cave_floor.png',
  'tile_cave_wall.png',
  'tile_lava_floor.png',
  'tile_lava_wall.png',
  'tile_abyss_floor.png',
  'tile_abyss_wall.png'
];

const BG_FILES = ['title_bg.png', 'camp_bg.png'];
const FAVICON_FILE = 'favicon.png';

function isBackgroundCandidate(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // 白〜ごく薄いオフホワイトの背景のみをターゲットにする
  return r >= 232 && g >= 232 && b >= 232 && max - min <= 28;
}

/**
 * 4辺をシードにしたBFSフラッドフィルで白背景を透過抜きし、
 * 境界の白フチを軽減したうえでトリミング・正方形中央配置を行う
 */
async function processSprite(inputPath, outputPath, targetSize) {
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const total = width * height;
  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    const p = idx * 4;
    if (isBackgroundCandidate(data[p], data[p + 1], data[p + 2])) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) tryEnqueue(x - 1, y);
    if (x < width - 1) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y < height - 1) tryEnqueue(x, y + 1);
  }

  // 背景ピクセルを透明化
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // 境界1pxの白フチ（アンチエイリアス由来の明るい輪郭）を滑らかにフェード
  const edgeFade = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (isBg[idx]) continue;
      const hasBgNeighbor =
        isBg[idx - 1] || isBg[idx + 1] || isBg[idx - width] || isBg[idx + width];
      if (!hasBgNeighbor) continue;
      const p = idx * 4;
      const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
      const sat = Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]);
      if (lum > 205 && sat < 35) {
        edgeFade[idx] = Math.max(0, Math.min(255, Math.round((255 - lum) * 3.5)));
      }
    }
  }
  for (let i = 0; i < total; i++) {
    if (edgeFade[i] > 0 || (isBg[i] === 0 && edgeFade[i] === 0)) {
      // edgeFade が計算された明るい境界のみ更新
      const x = i % width;
      const y = (i - x) / width;
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1 && !isBg[i]) {
        const hasBgNeighbor =
          isBg[i - 1] || isBg[i + 1] || isBg[i - width] || isBg[i + width];
        if (hasBgNeighbor) {
          const p = i * 4;
          const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
          const sat = Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]);
          if (lum > 205 && sat < 35) {
            data[p + 3] = Math.min(data[p + 3], edgeFade[i]);
          }
        }
      }
    }
  }

  // バウンディングボックス検出
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    // 万一全て透明になった場合は元画像をそのままリサイズ
    await sharp(inputPath)
      .resize(targetSize, targetSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(outputPath);
    return;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const innerSize = Math.round(targetSize * 0.86);

  const cropped = await sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: targetSize,
      height: targetSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    }
  })
    .composite([{ input: cropped, gravity: 'center' }])
    .png()
    .toFile(outputPath);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let count = 0;
  let missing = [];

  for (const file of SPRITE_FILES) {
    const src = path.join(RAW_DIR, file);
    if (!fs.existsSync(src)) {
      missing.push(file);
      continue;
    }
    await processSprite(src, path.join(OUT_DIR, file), 128);
    count++;
    console.log(`Processed sprite: ${file}`);
  }

  for (const file of ICON_FILES) {
    const src = path.join(RAW_DIR, file);
    if (!fs.existsSync(src)) {
      missing.push(file);
      continue;
    }
    await processSprite(src, path.join(OUT_DIR, file), 96);
    count++;
    console.log(`Processed icon: ${file}`);
  }

  for (const file of TILE_FILES) {
    const src = path.join(RAW_DIR, file);
    if (!fs.existsSync(src)) {
      missing.push(file);
      continue;
    }
    await sharp(src).resize(128, 128, { fit: 'cover' }).png().toFile(path.join(OUT_DIR, file));
    count++;
    console.log(`Processed tile: ${file}`);
  }

  for (const file of BG_FILES) {
    const src = path.join(RAW_DIR, file);
    if (!fs.existsSync(src)) {
      missing.push(file);
      continue;
    }
    await sharp(src).resize(1280, 720, { fit: 'cover' }).png().toFile(path.join(OUT_DIR, file));
    count++;
    console.log(`Processed bg: ${file}`);
  }

  const favSrc = path.join(RAW_DIR, FAVICON_FILE);
  if (fs.existsSync(favSrc)) {
    await processSprite(favSrc, path.resolve('public', FAVICON_FILE), 180);
    count++;
    console.log(`Processed favicon: ${FAVICON_FILE}`);
  }

  console.log(`Done! Processed ${count} assets. Missing: ${missing.length}`);
  if (missing.length > 0) {
    console.warn('Missing raw files:', missing.join(', '));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
