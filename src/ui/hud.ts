import { getBiomeLabel } from '../game/dungeonGenerator';
import type { BiomeType, PlayerState } from '../game/types';

export class HudView {
  private lastHtml = '';

  constructor(
    private root: HTMLElement,
    private handlers: {
      onToggleMute: () => void;
      onToggleTouch: () => void;
      onQuitToTitle: () => void;
    }
  ) {}

  public show(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  public render(
    floor: number,
    biome: BiomeType,
    players: PlayerState[],
    localPlayerId: string,
    muted: boolean,
    forceTouch: boolean
  ): void {
    const me = players.find((p) => p.id === localPlayerId) ?? players[0];
    if (!me) return;
    const ally = players.find((p) => p.id !== me.id);

    const hpPct = Math.max(0, Math.min(100, (me.hp / Math.max(1, me.maxHp)) * 100));
    const expPct = Math.max(0, Math.min(100, (me.exp / Math.max(1, me.nextExp)) * 100));

    const equipIcons = [
      me.equipment.weapon,
      me.equipment.armor,
      me.equipment.shield,
      me.equipment.accessory
    ]
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .map(
        (e) =>
          `<img class="hud-equip-mini" src="./assets/${e.icon}" title="${escapeHtml(e.name)}" alt="${escapeHtml(e.name)}" />`
      )
      .join('');

    const allyHtml = ally
      ? `<div class="hud-ally-box">
          <div style="display:flex;justify-content:space-between;">
            <span>${escapeHtml(ally.name)} Lv.${ally.level}</span>
            <span>${ally.downed ? '<b style="color:#f87171">SOS!</b>' : `${Math.ceil(ally.hp)}/${ally.maxHp}`}</span>
          </div>
          <div class="bar-track" style="height:6px;margin-top:3px;">
            <div class="bar-fill-hp" style="width:${Math.max(0, (ally.hp / Math.max(1, ally.maxHp)) * 100)}%"></div>
          </div>
        </div>`
      : '';

    const html = `
      <div class="hud-top">
        <div>
          <div class="hud-status-box">
            <div class="hud-lv-row">
              <span>${escapeHtml(me.name)} Lv.${me.level}</span>
              <span style="color:#fde047;">📦 ${me.pendingChests.length}</span>
            </div>
            <div class="bar-track"><div class="bar-fill-hp" style="width:${hpPct.toFixed(1)}%"></div></div>
            <div class="hud-bar-text">
              <span>HP ${Math.ceil(me.hp)} / ${me.maxHp}</span>
              <span>薬 ${me.potions}</span>
            </div>
            <div class="bar-track" style="height:6px;"><div class="bar-fill-exp" style="width:${expPct.toFixed(1)}%"></div></div>
            <div class="hud-equip-strip">${equipIcons}</div>
          </div>
          ${allyHtml}
        </div>

        <div class="hud-center-badge">
          <span>B${floor}F <small style="font-weight:500;color:#cbd5e1;">${escapeHtml(getBiomeLabel(biome))}</small></span>
          <button type="button" class="hud-mini-btn" data-hud="mute">${muted ? '🔇' : '🔊'}</button>
          <button type="button" class="hud-mini-btn" data-hud="touch" title="タッチUI切替">${forceTouch ? '📱ON' : '📱'}</button>
          <button type="button" class="hud-mini-btn" data-hud="quit">中断</button>
        </div>
      </div>

      <div class="hud-pc-hint">
        移動: WASD/矢印 ｜ 攻撃: Space/J ｜ スキル(${escapeHtml(me.equipment.weapon.skillName ?? '')}): K/Shift ｜ 回避: L/C ｜ やくそう: E/H
      </div>
    `;

    if (html === this.lastHtml) return;
    this.lastHtml = html;
    this.root.innerHTML = html;

    this.root.querySelector('[data-hud="mute"]')?.addEventListener('click', this.handlers.onToggleMute);
    this.root.querySelector('[data-hud="touch"]')?.addEventListener('click', this.handlers.onToggleTouch);
    this.root.querySelector('[data-hud="quit"]')?.addEventListener('click', this.handlers.onQuitToTitle);
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
