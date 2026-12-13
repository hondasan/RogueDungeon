import { calcPlayerStats } from '../data/equipment';
import type {
  BiomeType,
  ChestRarity,
  EnemyState,
  FloorData,
  PlayerState,
  SimulationSnapshot
} from './types';

const ASSET_NAMES = [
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
  'coin.png',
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
  'icon_accessory.png',
  'tile_ruins_floor.png',
  'tile_ruins_wall.png',
  'tile_cave_floor.png',
  'tile_cave_wall.png',
  'tile_lava_floor.png',
  'tile_lava_wall.png',
  'tile_abyss_floor.png',
  'tile_abyss_wall.png',
  'title_bg.png',
  'camp_bg.png'
];

export class AssetManager {
  private images = new Map<string, HTMLImageElement>();
  private tintCache = new Map<string, HTMLCanvasElement>();

  public async preload(): Promise<void> {
    await Promise.all(
      ASSET_NAMES.map(
        (name) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images.set(name, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = `./assets/${name}`;
          })
      )
    );
  }

  public get(name: string): HTMLImageElement | null {
    const img = this.images.get(name);
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  public getTinted(name: string, tint: string): HTMLCanvasElement | null {
    const key = `${name}_${tint}`;
    const cached = this.tintCache.get(key);
    if (cached) return cached;

    const img = this.get(name);
    if (!img) return null;

    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.42;
    ctx.fillRect(0, 0, c.width, c.height);
    this.tintCache.set(key, c);
    return c;
  }
}

export class GameRenderer {
  private camX = 0;
  private camY = 0;
  private camInitialized = false;
  private interpMap = new Map<string, { x: number; y: number }>();

  constructor(
    private canvas: HTMLCanvasElement,
    private assets: AssetManager
  ) {}

  public resetCamera(): void {
    this.camInitialized = false;
    this.interpMap.clear();
  }

  private getInterpPos(id: string, targetX: number, targetY: number, useInterp: boolean): { x: number; y: number } {
    if (!useInterp) {
      this.interpMap.set(id, { x: targetX, y: targetY });
      return { x: targetX, y: targetY };
    }
    const prev = this.interpMap.get(id);
    if (!prev || Math.hypot(targetX - prev.x, targetY - prev.y) > 120) {
      const next = { x: targetX, y: targetY };
      this.interpMap.set(id, next);
      return next;
    }
    prev.x += (targetX - prev.x) * 0.34;
    prev.y += (targetY - prev.y) * 0.34;
    return prev;
  }

  public render(
    floorData: FloorData,
    snapshot: SimulationSnapshot,
    localPlayerId: string,
    nowSec: number,
    useInterpolation = false
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    const targetW = Math.round(viewW * dpr);
    const targetH = Math.round(viewH * dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // ゲスト側は60fps滑らか位置補間
    const players = snapshot.players.map((p) => {
      const pos = this.getInterpPos(p.id, p.x, p.y, useInterpolation);
      return { ...p, x: pos.x, y: pos.y };
    });
    const enemies = snapshot.enemies.map((e) => {
      const pos = this.getInterpPos(e.id, e.x, e.y, useInterpolation);
      return { ...e, x: pos.x, y: pos.y };
    });

    const localPlayer = players.find((p) => p.id === localPlayerId) ?? players[0];

    if (localPlayer) {
      if (!this.camInitialized) {
        this.camX = localPlayer.x;
        this.camY = localPlayer.y;
        this.camInitialized = true;
      } else {
        this.camX += (localPlayer.x - this.camX) * 0.18;
        this.camY += (localPlayer.y - this.camY) * 0.18;
      }
    }

    ctx.fillStyle = this.getBiomeVoidColor(floorData.biome);
    ctx.fillRect(0, 0, viewW, viewH);

    // iPad / デスクトップ / スマホ適正ズーム（画面シェイクなし）
    const zoom = viewW >= 768 ? 1.12 : 0.96;

    ctx.save();
    ctx.translate(viewW / 2, viewH / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camX, -this.camY);

    const halfW = viewW / (2 * zoom);
    const halfH = viewH / (2 * zoom);
    const ts = floorData.tileSize;
    const minTx = Math.max(0, Math.floor((this.camX - halfW) / ts) - 1);
    const maxTx = Math.min(floorData.width - 1, Math.ceil((this.camX + halfW) / ts) + 1);
    const minTy = Math.max(0, Math.floor((this.camY - halfH) / ts) - 1);
    const maxTy = Math.min(floorData.height - 1, Math.ceil((this.camY + halfH) / ts) + 1);

    const floorTile = this.assets.get(`tile_${floorData.biome}_floor.png`);
    const wallTile = this.assets.get(`tile_${floorData.biome}_wall.png`);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const idx = ty * floorData.width + tx;
        if (floorData.explored[idx] === 0) continue;

        const isFloor = floorData.tiles[idx] === 1;
        const px = tx * ts;
        const py = ty * ts;
        const img = isFloor ? floorTile : wallTile;
        if (img) {
          ctx.drawImage(img, px, py, ts, ts);
        } else {
          ctx.fillStyle = isFloor ? '#57534e' : '#292524';
          ctx.fillRect(px, py, ts, ts);
        }
      }
    }

    // ステージギミック：トゲ床トラップ
    for (const trap of snapshot.traps ?? []) {
      const tx = Math.floor(trap.x / ts);
      const ty = Math.floor(trap.y / ts);
      if (floorData.explored[ty * floorData.width + tx] === 0) continue;
      ctx.save();
      ctx.translate(trap.x, trap.y);
      ctx.fillStyle = trap.state === 'warn' ? '#7f1d1d' : '#334155';
      ctx.strokeStyle = trap.state === 'warn' ? '#ef4444' : trap.state === 'active' ? '#f87171' : '#1e293b';
      ctx.lineWidth = trap.state === 'warn' ? 3 : 2;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.strokeRect(-16, -16, 32, 32);
      const holes = [
        [-8, -8],
        [8, -8],
        [-8, 8],
        [8, 8]
      ];
      for (const [hx, hy] of holes) {
        if (trap.state === 'active') {
          ctx.fillStyle = '#e2e8f0';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hx, hy - 9);
          ctx.lineTo(hx - 4, hy + 4);
          ctx.lineTo(hx + 4, hy + 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = trap.state === 'warn' ? '#fca5a5' : '#0f172a';
          ctx.beginPath();
          ctx.arc(hx, hy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // ステージギミック：癒しの泉
    for (const f of snapshot.fountains ?? []) {
      const tx = Math.floor(f.x / ts);
      const ty = Math.floor(f.y / ts);
      if (floorData.explored[ty * floorData.width + tx] === 0) continue;
      const usedByMe = f.usedBy.includes(localPlayerId);
      ctx.save();
      ctx.fillStyle = usedByMe ? '#334155' : '#0284c7';
      ctx.strokeStyle = usedByMe ? '#64748b' : '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!usedByMe) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (0.5 + Math.sin(nowSec * 4) * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.strokeText('癒しの泉', f.x, f.y - f.radius - 8);
        ctx.fillStyle = '#bae6fd';
        ctx.fillText('癒しの泉', f.x, f.y - f.radius - 8);
      }
      ctx.restore();
    }

    // 毒沼・炎上床・氷結エリア（HazardZone）
    for (const hz of snapshot.hazards) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.55, (hz.life / hz.maxLife) * 0.65);
      ctx.fillStyle = hz.kind === 'poison' ? '#9333ea' : hz.kind === 'ice' ? '#0ea5e9' : '#f97316';
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hz.kind === 'poison' ? '#d8b4fe' : hz.kind === 'ice' ? '#bae6fd' : '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // アークデーモンの足元イオナズン大爆発予兆（GroundTelegraph）
    for (const gt of snapshot.groundTelegraphs ?? []) {
      const prog = 1 - Math.max(0, gt.timer) / Math.max(0.01, gt.maxTimer);
      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
      ctx.strokeStyle = gt.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, gt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.beginPath();
      ctx.arc(gt.x, gt.y, gt.radius * prog, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 階段描画
    this.drawStairs(ctx, floorData, nowSec);

    // マップ宝箱
    for (const ch of snapshot.chests) {
      if (ch.collectedBy.includes(localPlayerId)) continue;
      const tx = Math.floor(ch.x / ts);
      const ty = Math.floor(ch.y / ts);
      if (floorData.explored[ty * floorData.width + tx] === 0) continue;
      this.drawChest(ctx, ch.x, ch.y, ch.rarity, nowSec);
    }

    // ドロップ（個別宝箱・コイン・やくそう）
    for (const d of snapshot.drops) {
      if (d.ownerId && d.ownerId !== localPlayerId) continue;
      if (d.kind === 'chest' && d.rarity) {
        this.drawChest(ctx, d.x, d.y, d.rarity, nowSec);
      } else if (d.kind === 'coin') {
        const bob = Math.sin(nowSec * 6 + d.x) * 2.5;
        const img = this.assets.get('coin.png');
        if (img) {
          ctx.drawImage(img, d.x - 11, d.y - 11 + bob, 22, 22);
        } else {
          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.kind === 'potion') {
        const bob = Math.sin(nowSec * 5 + d.x) * 3;
        const img = this.assets.get('potion.png');
        if (img) {
          ctx.drawImage(img, d.x - 15, d.y - 15 + bob, 30, 30);
        } else {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // オートエイムターゲットリング
    if (localPlayer && localPlayer.targetEnemyId) {
      const target = enemies.find((e) => e.id === localPlayer.targetEnemyId);
      if (target) {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(target.x, target.y + 4, target.radius + 7 + Math.sin(nowSec * 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 敵の赤い攻撃予兆（ばくだんいわ自爆円 / オーク突進ライン）
    for (const e of enemies) {
      if (e.telegraphType === 'explode' && e.telegraphMax) {
        const prog = 1 - Math.max(0, e.telegraphTimer) / e.telegraphMax;
        ctx.save();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 105, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        ctx.beginPath();
        ctx.arc(e.x, e.y, 105 * prog, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.telegraphType === 'charge' && e.telegraphAngle !== undefined) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.telegraphAngle);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(0, -16, 175, 32);
        ctx.strokeRect(0, -16, 175, 32);
        ctx.restore();
      }
    }

    // 床系エフェクト
    for (const fx of snapshot.effects) {
      const progress = 1 - fx.life / fx.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
      if (fx.kind === 'heal_area') {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (fx.kind === 'explosion') {
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius * (0.45 + progress * 0.55), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'ring' || fx.kind === 'levelup') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = fx.kind === 'levelup' ? 4 : 3;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius * (0.4 + progress * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 敵描画
    for (const enemy of enemies) {
      const tx = Math.floor(enemy.x / ts);
      const ty = Math.floor(enemy.y / ts);
      if (
        tx < 0 ||
        tx >= floorData.width ||
        ty < 0 ||
        ty >= floorData.height ||
        floorData.explored[ty * floorData.width + tx] === 0
      ) {
        continue;
      }
      this.drawEnemy(ctx, enemy, nowSec);
    }

    // プレイヤー & 衛星オーブ描画
    for (const p of players) {
      this.drawPlayer(ctx, p, nowSec);
      this.drawPlayerOrbs(ctx, p);
    }

    // 斬撃・突きエフェクト
    for (const fx of snapshot.effects) {
      if (fx.kind === 'slash') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const span = fx.arc ?? Math.PI * 0.75;
        ctx.arc(fx.x, fx.y, fx.radius * 0.78, fx.angle - span / 2, fx.angle + span / 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'thrust') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(fx.radius, 0);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'hit') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // チェインライトニング描画
    for (const bolt of snapshot.lightnings) {
      if (bolt.points.length < 2) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bolt.points[0].x, bolt.points[0].y);
      for (let i = 1; i < bolt.points.length; i++) {
        const prev = bolt.points[i - 1];
        const cur = bolt.points[i];
        const midX = (prev.x + cur.x) / 2 + Math.sin(nowSec * 60 + i) * 10;
        const midY = (prev.y + cur.y) / 2 + Math.cos(nowSec * 60 + i) * 10;
        ctx.lineTo(midX, midY);
        ctx.lineTo(cur.x, cur.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 弾描画
    for (const pr of snapshot.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      if (pr.kind === 'arrow') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-8, -4);
        ctx.lineTo(-8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pr.kind === 'boomerang') {
        ctx.translate(pr.x, pr.y);
        ctx.rotate(nowSec * 16);
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 1.4);
        ctx.lineWidth = 5;
        ctx.strokeStyle = pr.color;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // ダメージ・回復ポップアップ
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of snapshot.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `900 ${ft.size}px "Hiragino Maru Gothic ProN", "Yu Gothic", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1c1917';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 相方が画面外にいる場合の方位インジケーター
    if (localPlayer && players.length > 1) {
      const ally = players.find((p) => p.id !== localPlayer.id);
      if (ally) {
        const sx = (ally.x - this.camX) * zoom + viewW / 2;
        const sy = (ally.y - this.camY) * zoom + viewH / 2;
        const margin = 44;
        if (sx < 0 || sx > viewW || sy < 0 || sy > viewH) {
          const ang = Math.atan2(ally.y - localPlayer.y, ally.x - localPlayer.x);
          const ix = Math.max(margin, Math.min(viewW - margin, viewW / 2 + Math.cos(ang) * (viewW * 0.42)));
          const iy = Math.max(margin + 40, Math.min(viewH - margin, viewH / 2 + Math.sin(ang) * (viewH * 0.38)));

          ctx.save();
          ctx.translate(ix, iy);
          ctx.fillStyle = ally.downed ? '#ef4444' : '#38bdf8';
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ally.downed ? 'SOS' : 'P2', 0, 1);
          ctx.restore();
        }
      }
    }

    // 酔わない低HP警告（画面端の静かな赤ビネット）
    if (localPlayer && !localPlayer.downed && localPlayer.hp / Math.max(1, localPlayer.maxHp) <= 0.3) {
      const pulse = 0.2 + Math.sin(nowSec * 5) * 0.08;
      const grad = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.28,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.72
      );
      grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    this.drawMinimap(ctx, viewW, floorData, snapshot, localPlayerId);
    ctx.restore();
  }

  private drawPlayerOrbs(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    const hasMainOrb = p.equipment.mainWeapon.weaponCategory === 'orb';
    const hasSubOrb = p.equipment.subWeapon?.weaponCategory === 'orb';
    if ((!hasMainOrb && !hasSubOrb) || p.downed) return;

    const stats = calcPlayerStats(p.level, p.equipment, p.passives);
    const weapon = hasMainOrb ? p.equipment.mainWeapon : p.equipment.subWeapon!;
    const baseCount = Math.min(4, 2 + Math.floor((weapon.tier - 1) / 2)) + stats.extraProj;
    const orbCount = p.orbBurstTimer > 0 ? baseCount + 3 : baseCount;
    const orbitR = 66 * stats.rangeMul;

    ctx.save();
    for (let i = 0; i < orbCount; i++) {
      const ang = p.orbAngle + (Math.PI * 2 * i) / orbCount;
      const ox = p.x + Math.cos(ang) * orbitR;
      const oy = p.y + Math.sin(ang) * orbitR;
      ctx.fillStyle = p.orbBurstTimer > 0 ? '#fde047' : '#a855f7';
      ctx.strokeStyle = '#fefce8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStairs(ctx: CanvasRenderingContext2D, floorData: FloorData, nowSec: number): void {
    const sx = floorData.stairsPoint.x;
    const sy = floorData.stairsPoint.y;
    const tx = Math.floor(sx / floorData.tileSize);
    const ty = Math.floor(sy / floorData.tileSize);
    if (floorData.explored[ty * floorData.width + tx] === 0) return;

    const img = this.assets.get('stairs.png');
    if (img) {
      ctx.drawImage(img, sx - 22, sy - 22, 44, 44);
    } else {
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx - 18, sy - 18, 36, 36);
    }

    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.55 + Math.sin(nowSec * 4) * 0.25;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawChest(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rarity: ChestRarity,
    nowSec: number
  ): void {
    const bob = Math.sin(nowSec * 4 + x) * 2;
    const glow =
      rarity === 'gold' ? 'rgba(250, 204, 21, 0.35)' : rarity === 'silver' ? 'rgba(56, 189, 248, 0.3)' : null;
    if (glow) {
      ctx.save();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const img = this.assets.get(`chest_${rarity}.png`);
    if (img) {
      ctx.drawImage(img, x - 18, y - 18 + bob, 36, 36);
    } else {
      ctx.fillStyle = rarity === 'gold' ? '#eab308' : rarity === 'silver' ? '#94a3b8' : '#b45309';
      ctx.fillRect(x - 12, y - 10 + bob, 24, 20);
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, nowSec: number): void {
    const bounce = Math.abs(Math.sin(e.walkPhase)) * 3;
    const size = e.radius * 2.5;

    ctx.save();
    if (e.isElite) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.65 + Math.sin(nowSec * 6) * 0.25;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.radius * 0.75, e.radius * 0.85, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteName = `enemy_${e.kind}.png`;
    const sprite = e.tintColor
      ? this.assets.getTinted(spriteName, e.tintColor) ?? this.assets.get(spriteName)
      : this.assets.get(spriteName);

    if (sprite) {
      if (e.hitFlashTimer > 0) ctx.filter = 'brightness(2.2)';
      ctx.drawImage(sprite, e.x - size / 2, e.y - size / 2 - bounce, size, size);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : e.tintColor ?? '#ef4444';
      ctx.beginPath();
      ctx.arc(e.x, e.y - bounce, e.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (e.stunTimer > 0) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ピヨり★', e.x, e.y - e.radius - 16);
    }

    if (e.hp < e.maxHp || e.isElite) {
      const bw = e.isElite ? 42 : 34;
      const bh = 5;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 11;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.isElite ? '#facc15' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerState, nowSec: number): void {
    const moving = Math.hypot(p.vx, p.vy) > 10;
    const bounce = moving ? Math.abs(Math.sin(p.walkPhase)) * 3.5 : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.defBuffTimer > 0) {
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (p.slowTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y + 8, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (p.invulnTimer > 0 && Math.floor(nowSec * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    if (p.downed) ctx.globalAlpha = 0.55;

    const img = this.assets.get(`player${p.colorIndex}.png`);
    if (img) {
      ctx.drawImage(img, p.x - 22, p.y - 24 - bounce, 44, 44);
    } else {
      ctx.fillStyle = p.colorIndex === 1 ? '#3b82f6' : '#ef4444';
      ctx.beginPath();
      ctx.arc(p.x, p.y - bounce, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.strokeText(p.name, p.x, p.y - 28);
    ctx.fillStyle = p.colorIndex === 1 ? '#93c5fd' : '#fca5a5';
    ctx.fillText(p.name, p.x, p.y - 28);

    if (p.downed) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 13px sans-serif';
      ctx.strokeText('SOS! 近づいて蘇生', p.x, p.y - 42);
      ctx.fillText('SOS! 近づいて蘇生', p.x, p.y - 42);

      if (p.reviveProgress > 0) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProgress);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    floorData: FloorData,
    snapshot: SimulationSnapshot,
    localPlayerId: string
  ): void {
    const isNarrow = viewW <= 600;
    const maxDim = isNarrow ? 104 : 150;
    const scale = Math.max(
      1.5,
      Math.min(2.6, maxDim / Math.max(floorData.width, floorData.height))
    );
    const mw = floorData.width * scale;
    const mh = floorData.height * scale;
    const mx = viewW - mw - 12;
    const my = isNarrow ? 64 : 56;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 12, 20, 0.72)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
    ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);

    for (let y = 0; y < floorData.height; y++) {
      for (let x = 0; x < floorData.width; x++) {
        const idx = y * floorData.width + x;
        if (floorData.explored[idx] === 0) continue;
        if (floorData.tiles[idx] === 1) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(mx + x * scale, my + y * scale, scale, scale);
        }
      }
    }

    const stx = Math.floor(floorData.stairsPoint.x / floorData.tileSize);
    const sty = Math.floor(floorData.stairsPoint.y / floorData.tileSize);
    if (floorData.explored[sty * floorData.width + stx] === 1) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(mx + stx * scale - 1, my + sty * scale - 1, scale + 2, scale + 2);
    }

    for (const ch of snapshot.chests) {
      if (ch.collectedBy.includes(localPlayerId)) continue;
      const cx = Math.floor(ch.x / floorData.tileSize);
      const cy = Math.floor(ch.y / floorData.tileSize);
      if (floorData.explored[cy * floorData.width + cx] === 1) {
        ctx.fillStyle = ch.rarity === 'gold' ? '#fde047' : '#38bdf8';
        ctx.fillRect(mx + cx * scale, my + cy * scale, scale, scale);
      }
    }

    for (const p of snapshot.players) {
      const px = (p.x / floorData.tileSize) * scale;
      const py = (p.y / floorData.tileSize) * scale;
      ctx.fillStyle = p.downed ? '#ef4444' : p.id === localPlayerId ? '#4ade80' : '#f472b6';
      ctx.beginPath();
      ctx.arc(mx + px, my + py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private getBiomeVoidColor(biome: BiomeType): string {
    switch (biome) {
      case 'ruins':
        return '#161412';
      case 'cave':
        return '#17110d';
      case 'lava':
        return '#120a0d';
      case 'abyss':
        return '#0b0818';
    }
  }
}
