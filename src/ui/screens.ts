import { RARITY_META, calcPlayerStats, evaluateEquipmentPower } from '../data/equipment';
import { getPassiveDef, getShopRerollCost } from '../data/passives';
import type {
  EquipSlot,
  EquipmentItem,
  PassiveId,
  PlayerEquipment,
  PlayerState,
  WeaponSlotTarget
} from '../game/types';
import type { GameRecords } from '../storage/records';
import { escapeHtml } from './hud';

const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '武器',
  armor: 'よろい',
  shield: 'たて',
  accessory: 'そうしょく'
};

function getCurrentForSlot(
  eq: PlayerEquipment,
  slot: EquipSlot,
  weaponTarget: WeaponSlotTarget = 'mainWeapon'
): EquipmentItem | null {
  switch (slot) {
    case 'weapon':
      return weaponTarget === 'subWeapon' ? eq.subWeapon : eq.mainWeapon;
    case 'armor':
      return eq.armor;
    case 'shield':
      return eq.shield;
    case 'accessory':
      return eq.accessory;
  }
}

function renderDiffTag(label: string, nextVal: number, curVal: number, suffix = ''): string {
  const diff = Number((nextVal - curVal).toFixed(1));
  if (nextVal === 0 && curVal === 0) return '';
  if (diff > 0) {
    return `<span class="diff-tag diff-up">${label} ${nextVal}${suffix} (↑+${diff}${suffix})</span>`;
  }
  if (diff < 0) {
    return `<span class="diff-tag diff-down">${label} ${nextVal}${suffix} (↓${diff}${suffix})</span>`;
  }
  return `<span class="diff-tag diff-same">${label} ${nextVal}${suffix} (±0)</span>`;
}

export function renderEquipmentCard(
  item: EquipmentItem,
  compareAgainst: PlayerEquipment | null,
  actionHtml = '',
  weaponTarget: WeaponSlotTarget = 'mainWeapon',
  isUpgrade = false
): string {
  const meta = RARITY_META[item.rarity];
  const cur = compareAgainst ? getCurrentForSlot(compareAgainst, item.slot, weaponTarget) : null;
  const curAtk = cur?.atkBonus ?? 0;
  const curDef = cur?.defBonus ?? 0;
  const curHp = cur?.hpBonus ?? 0;
  const curSpd = Math.round((cur?.spdBonus ?? 0) * 100);
  const curCrit = Math.round((cur?.critBonus ?? 0) * 100);

  const diffs = compareAgainst
    ? [
        renderDiffTag('攻', item.atkBonus, curAtk),
        renderDiffTag('守', item.defBonus, curDef),
        renderDiffTag('HP', item.hpBonus, curHp),
        renderDiffTag('速', Math.round(item.spdBonus * 100), curSpd, '%'),
        renderDiffTag('会心', Math.round(item.critBonus * 100), curCrit, '%')
      ]
        .filter(Boolean)
        .join('')
    : [
        item.atkBonus ? `<span class="diff-tag diff-up">こうげき +${item.atkBonus}</span>` : '',
        item.defBonus ? `<span class="diff-tag diff-up">しゅび +${item.defBonus}</span>` : '',
        item.hpBonus ? `<span class="diff-tag diff-up">HP +${item.hpBonus}</span>` : '',
        item.spdBonus ? `<span class="diff-tag diff-up">速度 +${Math.round(item.spdBonus * 100)}%</span>` : '',
        item.critBonus ? `<span class="diff-tag diff-up">会心 +${Math.round(item.critBonus * 100)}%</span>` : ''
      ]
        .filter(Boolean)
        .join('');

  const affixHtml =
    item.affixes.length > 0
      ? `<div class="affix-list">${item.affixes
          .map((a) => `<span class="affix-pill">${escapeHtml(a.label)}</span>`)
          .join('')}</div>`
      : '';

  return `
    <div class="equip-card ${meta.cssClass}">
      <div class="equip-card-head">
        <img class="equip-icon" src="./assets/${item.icon}" alt="${escapeHtml(item.name)}" />
        <div style="flex:1;min-width:0;">
          <div class="equip-slot-badge">
            <span>${SLOT_LABEL[item.slot]}</span>
            <span style="color:#fde047;">売値 ${item.sellPrice}G</span>
          </div>
          <div class="equip-name">
            <span class="rarity-badge">${meta.label}</span>${escapeHtml(item.name)}${isUpgrade ? '<span class="up-badge">UP! おすすめ</span>' : ''}
          </div>
        </div>
      </div>
      <div class="equip-desc">${escapeHtml(item.description)}</div>
      ${affixHtml}
      <div class="diff-tags">${diffs}</div>
      ${actionHtml}
    </div>
  `;
}

function renderPlayerStatusPanel(p: PlayerState, isMe: boolean): string {
  const stats = calcPlayerStats(p.level, p.equipment, p.passives);
  const passiveEntries = Object.entries(p.passives).filter(([, lv]) => lv > 0);
  const passiveTags =
    passiveEntries.length > 0
      ? passiveEntries
          .map(([id, lv]) => {
            const def = getPassiveDef(id as PassiveId);
            return `<span class="affix-pill">${escapeHtml(def.name)} Lv.${lv}</span>`;
          })
          .join('')
      : '<span style="font-size:11px;color:#94a3b8;">パッシブ未取得</span>';

  const equipLine = isMe
    ? ''
    : `<div style="margin-top:6px;font-size:11px;color:#cbd5e1;line-height:1.45;">
        主: [${RARITY_META[p.equipment.mainWeapon.rarity].label}] ${escapeHtml(p.equipment.mainWeapon.name)} ／
        副: ${p.equipment.subWeapon ? `[${RARITY_META[p.equipment.subWeapon.rarity].label}] ${escapeHtml(p.equipment.subWeapon.name)}` : 'なし'}<br/>
        鎧: ${p.equipment.armor ? escapeHtml(p.equipment.armor.name) : 'なし'} ／
        盾: ${p.equipment.shield ? escapeHtml(p.equipment.shield.name) : 'なし'} ／
        装飾: ${p.equipment.accessory ? escapeHtml(p.equipment.accessory.name) : 'なし'}
      </div>`;

  return `
    <div class="camp-stat-panel ${isMe ? '' : 'ally'}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="font-weight:900;font-size:14px;color:${p.colorIndex === 1 ? '#93c5fd' : '#fca5a5'};">
          ${escapeHtml(p.name)} ${isMe ? '(あなた)' : '(なかま)'} Lv.${p.level}
        </div>
        <div style="font-size:12px;font-weight:800;color:#fde047;">
          🪙 ${p.gold}G ｜ 薬 ${p.potions}/${p.maxPotions}
          ${isMe ? '' : `<span class="status-pill ${p.campReady ? 'ok' : ''}" style="margin:0 0 0 6px;">${p.campReady ? '準備OK' : '支度中'}</span>`}
        </div>
      </div>

      <div class="stat-kv-grid">
        <div class="stat-kv">HP<b>${Math.ceil(p.hp)} / ${stats.maxHp}</b></div>
        <div class="stat-kv">メイン攻撃<b>${stats.atk}</b></div>
        <div class="stat-kv">サブ攻撃<b>${p.equipment.subWeapon ? stats.subAtk : '---'}</b></div>
        <div class="stat-kv">守備 / 軽減<b>${stats.def} / ${Math.round(stats.dmgReduce * 100)}%</b></div>
        <div class="stat-kv">移動 / 攻速<b>${stats.moveSpeed} / x${stats.attackSpeedMul}</b></div>
        <div class="stat-kv">範囲 / 回心<b>x${stats.rangeMul} / ${Math.round(stats.critChance * 100)}%</b></div>
      </div>

      <div class="affix-list" style="margin-top:6px;">${passiveTags}</div>
      ${equipLine}
    </div>
  `;
}

export function renderTitleScreen(
  root: HTMLElement,
  records: GameRecords,
  handlers: {
    onChangeName: (name: string) => void;
    onStartSolo: () => void;
    onHostRoom: () => void;
    onJoinRoom: (code: string) => void;
    onToggleMute: () => void;
    onToggleTouch: () => void;
  },
  prefillCode = ''
): void {
  root.classList.add('interactive');
  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(12,9,18,0.55), rgba(12,9,18,0.86)), url('./assets/title_bg.png');">
      <div class="dq-panel">
        <div class="title-header">
          <div class="game-badge">Ver 2.0 フルオート2武器サバイバー×ローグライク</div>
          <h1 class="game-title">エンドレス・ダンジョン・クエスト</h1>
          <p class="game-subtitle">2本の武器で自動コンボ！N〜伝説の装備厳選＆パッシブ強化で深淵へ挑め！</p>
        </div>

        <div class="record-row">
          <div class="record-card">
            <div class="label">ひとりで最高記録</div>
            <div class="val">${records.bestFloorSolo > 0 ? `B${records.bestFloorSolo}F` : '---'}</div>
          </div>
          <div class="record-card">
            <div class="label">ふたり協力最高記録</div>
            <div class="val">${records.bestFloorCoop > 0 ? `B${records.bestFloorCoop}F` : '---'}</div>
          </div>
        </div>

        <div class="name-input-row">
          <label for="player-name-input">名前</label>
          <input id="player-name-input" class="dq-input" maxlength="10" value="${escapeHtml(records.playerName)}" placeholder="ぼうけんしゃ" />
        </div>

        <div class="btn-stack">
          <button id="btn-solo" class="dq-btn" type="button">ひとりで潜る（ソロプレイ）</button>
          <button id="btn-host" class="dq-btn blue" type="button">ふたりで潜る（P2P部屋を作る）</button>
          <div class="btn-row" style="align-items:center;">
            <input id="join-code-input" class="dq-input" style="flex:1;text-transform:uppercase;letter-spacing:0.12em;" maxlength="6" placeholder="ルームコード6文字" value="${escapeHtml(prefillCode)}" />
            <button id="btn-join" class="dq-btn green" type="button">部屋に入る</button>
          </div>
        </div>

        <div class="controls-guide">
          <b>遊び方：</b>攻撃・スキルは<b>完全フルオート</b>（メイン＆サブ武器2本同時発動）！<br/>
          PCは <b>WASD/矢印</b> で移動・<b>Space/E/H</b> でやくそう。スマホは仮想ジョイスティック＋回復ボタン1個！<br/>
          長居すると15秒ごとに増援が押し寄せる！2人協力時は<b>どちらか1人が階段に乗れば即キャンプへ！</b>
        </div>

        <div class="settings-bar">
          <button id="btn-mute" class="dq-btn ghost" type="button" style="padding:8px 14px;font-size:13px;">
            効果音: ${records.muted ? 'OFF 🔇' : 'ON 🔊'}
          </button>
          <button id="btn-touch-toggle" class="dq-btn ghost" type="button" style="padding:8px 14px;font-size:13px;">
            タッチUI強制表示: ${records.forceTouch ? 'ON 📱' : '自動'}
          </button>
        </div>
      </div>
    </div>
  `;

  const nameInput = root.querySelector('#player-name-input') as HTMLInputElement;
  nameInput.addEventListener('input', () => {
    handlers.onChangeName(nameInput.value.trim() || 'ぼうけんしゃ');
  });

  root.querySelector('#btn-solo')?.addEventListener('click', handlers.onStartSolo);
  root.querySelector('#btn-host')?.addEventListener('click', handlers.onHostRoom);
  root.querySelector('#btn-join')?.addEventListener('click', () => {
    const code = (root.querySelector('#join-code-input') as HTMLInputElement).value.trim();
    handlers.onJoinRoom(code);
  });
  root.querySelector('#btn-mute')?.addEventListener('click', handlers.onToggleMute);
  root.querySelector('#btn-touch-toggle')?.addEventListener('click', handlers.onToggleTouch);
}

export function renderLobbyScreen(
  root: HTMLElement,
  opts: {
    mode: 'host' | 'guest';
    roomCode: string;
    statusText: string;
    connected: boolean;
    errorText?: string;
  },
  handlers: {
    onCopyUrl: () => void;
    onStartCoop: () => void;
    onCancel: () => void;
  }
): void {
  root.classList.add('interactive');
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${opts.roomCode}`;

  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(12,9,18,0.65), rgba(12,9,18,0.9)), url('./assets/title_bg.png');">
      <div class="dq-panel">
        <div class="title-header">
          <div class="game-badge">P2P 2人協力ロビー</div>
          <h2 style="margin:4px 0;color:#fef08a;">${opts.mode === 'host' ? '仲間を待っています…' : 'ルームに接続中…'}</h2>
        </div>

        <div class="room-code-box">
          <div style="font-size:12px;color:#cbd5e1;">ルームコード</div>
          <div class="room-code-big">${escapeHtml(opts.roomCode || '------')}</div>
          ${
            opts.mode === 'host' && opts.roomCode
              ? `<div style="font-size:11px;color:#94a3b8;word-break:break-all;margin:6px 0;">${escapeHtml(inviteUrl)}</div>
                 <button id="btn-copy-url" class="dq-btn ghost" type="button" style="padding:7px 14px;font-size:13px;">招待URLをコピー</button>`
              : ''
          }
        </div>

        <div style="text-align:center;">
          <span class="status-pill ${opts.connected ? 'ok' : ''}">${escapeHtml(opts.statusText)}</span>
          ${opts.errorText ? `<p style="color:#f87171;font-size:13px;font-weight:700;">${escapeHtml(opts.errorText)}</p>` : ''}
        </div>

        <div class="btn-row" style="justify-content:center;margin-top:16px;">
          ${
            opts.mode === 'host'
              ? `<button id="btn-start-coop" class="dq-btn" type="button" ${opts.connected ? '' : 'disabled'}>2人で冒険へ出発！</button>`
              : ''
          }
          <button id="btn-lobby-cancel" class="dq-btn ghost" type="button">タイトルへ戻る</button>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#btn-copy-url')?.addEventListener('click', handlers.onCopyUrl);
  root.querySelector('#btn-start-coop')?.addEventListener('click', handlers.onStartCoop);
  root.querySelector('#btn-lobby-cancel')?.addEventListener('click', handlers.onCancel);
}

export function renderGachaScreen(
  root: HTMLElement,
  players: PlayerState[],
  localPlayerId: string,
  rolling: boolean,
  handlers: {
    onRollGacha: () => void;
    onEnterDungeon: () => void;
  }
): void {
  root.classList.add('interactive');
  const me = players.find((p) => p.id === localPlayerId) ?? players[0];
  const allRolled = players.every((p) => p.gachaResult !== null);

  const myArea = me.gachaResult
    ? `
      <div style="color:#fde047;font-weight:900;font-size:16px;margin-bottom:8px;">
        ${escapeHtml(me.gachaResult.headline)}
      </div>
      <div class="btn-stack" style="gap:8px;">
        ${me.gachaResult.items.map((item) => renderEquipmentCard(item, null)).join('')}
      </div>
    `
    : `
      <button id="btn-gacha-chest" class="gacha-chest-btn" type="button" ${rolling ? 'disabled' : ''}>
        <img class="gacha-chest-img ${rolling ? 'shaking' : ''}" src="./assets/chest_gold.png" alt="出発ガチャ" />
      </button>
      <div>
        <button id="btn-gacha-roll" class="dq-btn" type="button" ${rolling ? 'disabled' : ''}>
          ${rolling ? 'ドキドキ…開封中！' : '出発ガチャをひく！（無料）'}
        </button>
      </div>
    `;

  const resultsGrid =
    players.length > 1
      ? `<div class="gacha-results-grid">
          ${players
            .map((p) => {
              const isMe = p.id === localPlayerId;
              return `
                <div style="background:rgba(0,0,0,0.3);border-radius:12px;padding:10px;border:1px solid rgba(255,255,255,0.16);">
                  <div style="font-weight:900;margin-bottom:8px;color:${p.colorIndex === 1 ? '#93c5fd' : '#fca5a5'};">
                    ${escapeHtml(p.name)} ${isMe ? '(あなた)' : '(なかま)'}
                  </div>
                  ${
                    p.gachaResult
                      ? p.gachaResult.items.map((it) => renderEquipmentCard(it, null)).join('')
                      : '<div style="color:#94a3b8;font-size:13px;">ガチャを引くのを待っています…</div>'
                  }
                </div>
              `;
            })
            .join('')}
        </div>`
      : myArea;

  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(12,9,18,0.65), rgba(12,9,18,0.9)), url('./assets/title_bg.png');">
      <div class="dq-panel wide">
        <div class="title-header">
          <div class="game-badge">冒険の準備</div>
          <h2 style="margin:4px 0;color:#fef08a;">出発ガチャ（ふくびき）</h2>
          <p class="game-subtitle">最初の武器を決めて、地下1階へ潜ろう！（レアリティ N〜UR 出現！）</p>
        </div>

        <div class="gacha-stage">
          ${players.length > 1 && !me.gachaResult ? myArea : ''}
          ${resultsGrid}
        </div>

        <div style="text-align:center;margin-top:16px;">
          ${
            allRolled
              ? `<button id="btn-enter-b1f" class="dq-btn green" type="button">ダンジョン B1F へ出発！</button>`
              : me.gachaResult
                ? `<span class="status-pill">相方がガチャを引くのを待っています…</span>`
                : ''
          }
        </div>
      </div>
    </div>
  `;

  root.querySelector('#btn-gacha-chest')?.addEventListener('click', handlers.onRollGacha);
  root.querySelector('#btn-gacha-roll')?.addEventListener('click', handlers.onRollGacha);
  root.querySelector('#btn-enter-b1f')?.addEventListener('click', handlers.onEnterDungeon);
}

export function renderCampScreen(
  root: HTMLElement,
  floor: number,
  players: PlayerState[],
  localPlayerId: string,
  activeTab: 'equip' | 'shop',
  handlers: {
    onSwitchTab: (tab: 'equip' | 'shop') => void;
    onAutoEquipBest: () => void;
    onEquipItem: (itemUid: string, targetSlot?: WeaponSlotTarget) => void;
    onUnequipSub: () => void;
    onSwapWeapons: () => void;
    onSellAllBag: () => void;
    onBuyShop: (offerId: string) => void;
    onRerollShop: () => void;
    onReady: () => void;
  }
): void {
  root.classList.add('interactive');
  const me = players.find((p) => p.id === localPlayerId) ?? players[0];
  const ally = players.find((p) => p.id !== me.id);

  // 1. ステータス表示（自分＋2人時は相方も表示）
  const statusSectionHtml = `
    <div class="camp-stats-grid">
      ${renderPlayerStatusPanel(me, true)}
      ${ally ? renderPlayerStatusPanel(ally, false) : ''}
    </div>
  `;

  // 2. 装備中5枠
  const curSlots: Array<{ label: string; item: EquipmentItem | null; extraBtn?: string }> = [
    { label: 'メイン武器', item: me.equipment.mainWeapon },
    {
      label: 'サブ武器 (78%)',
      item: me.equipment.subWeapon,
      extraBtn: me.equipment.subWeapon
        ? `<button type="button" class="dq-btn ghost sm" id="btn-swap-weapons" title="メインとサブを入替">⇄入替</button>
           <button type="button" class="dq-btn ghost sm" id="btn-unequip-sub" title="サブを外す">外す</button>`
        : ''
    },
    { label: 'よろい', item: me.equipment.armor },
    { label: 'たて', item: me.equipment.shield },
    { label: 'そうしょく', item: me.equipment.accessory }
  ];

  const currentBarHtml = curSlots
    .map((s) => {
      const rarityBadge = s.item
        ? `<span class="rarity-badge" style="background:${RARITY_META[s.item.rarity].color};">${RARITY_META[s.item.rarity].label}</span>`
        : '';
      return `
        <div class="camp-slot-pill" style="${s.item ? `border-color:${RARITY_META[s.item.rarity].color};` : ''}">
          ${s.item ? `<img src="./assets/${s.item.icon}" alt="" />` : '<span style="width:30px;text-align:center;">—</span>'}
          <div style="flex:1;min-width:0;">
            <div style="font-size:10px;color:#94a3b8;">${s.label}</div>
            <div style="font-weight:800;color:#fefce8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${rarityBadge}${s.item ? escapeHtml(s.item.name) : 'なし'}
            </div>
          </div>
          ${s.extraBtn ? `<div style="display:flex;gap:4px;">${s.extraBtn}</div>` : ''}
        </div>
      `;
    })
    .join('');

  // UP!判定（現在の対応スロットより総合スコアが高ければおすすめ表示）
  const isItemUpgrade = (item: EquipmentItem): boolean => {
    const score = evaluateEquipmentPower(item);
    if (item.slot === 'weapon') {
      const mainScore = evaluateEquipmentPower(me.equipment.mainWeapon);
      const subScore = me.equipment.subWeapon ? evaluateEquipmentPower(me.equipment.subWeapon) : 0;
      return score > Math.min(mainScore, subScore);
    }
    const cur = getCurrentForSlot(me.equipment, item.slot);
    return score > (cur ? evaluateEquipmentPower(cur) : 0);
  };

  // 3. 持ち帰り＆外した装備バッグ（何度でも付け替え直し可）
  const totalBagGold = me.campBag.reduce((s, it) => s + it.sellPrice, 0);
  const bagHtml =
    me.campBag.length > 0
      ? me.campBag
          .map((item) => {
            const actionHtml =
              item.slot === 'weapon'
                ? `<div class="btn-row" style="margin-top:8px;">
                     <button type="button" class="dq-btn green sm" style="flex:1;" data-equip-main="${item.uid}">メインに装備</button>
                     <button type="button" class="dq-btn blue sm" style="flex:1;" data-equip-sub="${item.uid}">サブに装備</button>
                   </div>`
                : `<div class="btn-row" style="margin-top:8px;">
                     <button type="button" class="dq-btn green sm" style="flex:1;" data-equip-main="${item.uid}">装備する</button>
                   </div>`;
            return renderEquipmentCard(item, me.equipment, actionHtml, 'mainWeapon', isItemUpgrade(item));
          })
          .join('')
      : '<div style="font-size:12px;color:#94a3b8;padding:8px;">バッグは空です（装備中の品はいつでも変更できます）</div>';

  // 4. パッシブ＆回復ショップ
  const buyableCount = me.campShop.filter(
    (o) => !o.purchased && me.gold >= o.cost && !(o.kind === 'potion' && me.potions >= me.maxPotions)
  ).length;

  const shopHtml = me.campShop
    .map((offer) => {
      const canAfford = me.gold >= offer.cost;
      const isMaxPotion = offer.kind === 'potion' && me.potions >= me.maxPotions;
      const disabled = offer.purchased || !canAfford || isMaxPotion;
      const btnText = offer.purchased
        ? '購入済み'
        : isMaxPotion
          ? '所持上限'
          : `${offer.cost}G で買う`;

      return `
        <div class="shop-card ${offer.purchased ? 'bought' : ''}">
          <div>
            <div style="font-weight:900;font-size:13px;color:#fef08a;">${escapeHtml(offer.name)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${escapeHtml(offer.desc)}</div>
          </div>
          <button type="button" class="dq-btn sm ${canAfford && !offer.purchased ? '' : 'ghost'}" data-buy-shop="${offer.offerId}" ${disabled ? 'disabled' : ''}>
            ${btnText}
          </button>
        </div>
      `;
    })
    .join('');

  const equipTabBody = `
    <div class="camp-auto-bar">
      <button id="btn-auto-equip" type="button" class="dq-btn" style="flex:1;min-width:210px;">
        ✨ おすすめ最強装備にする
      </button>
      ${
        me.campBag.length > 0
          ? `<button id="btn-sell-all-bag" type="button" class="dq-btn ghost sm">未装備をまとめて売却 (+${totalBagGold}G)</button>`
          : ''
      }
    </div>
    <div class="camp-section-title" style="margin-top:4px;">
      <span>▼ 装備中（5枠・2武器同時オート発動）</span>
    </div>
    <div class="camp-current-bar">${currentBarHtml}</div>

    <div class="camp-section-title">
      <span>▼ 宝箱＆予備バッグ（${me.campBag.length}個｜出発時に未装備は自動売却）</span>
    </div>
    <div class="camp-loot-list">${bagHtml}</div>
  `;

  const rerollCost = getShopRerollCost(floor + 1, me.campRerollCount);
  const canReroll = me.gold >= rerollCost;
  const shopTabBody = `
    <div class="camp-section-title" style="margin-top:4px;">
      <span>▼ キャンプ行商（所持ゴールド: 🪙${me.gold}G）</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button id="btn-reroll-shop" type="button" class="dq-btn sm ${canReroll ? 'blue' : 'ghost'}" ${canReroll ? '' : 'disabled'}>
          🔄 品揃えリロール (${rerollCost}G)
        </button>
        ${
          me.campBag.length > 0
            ? `<button id="btn-sell-all-bag" type="button" class="dq-btn sm">未装備を売ってGを増やす (+${totalBagGold}G)</button>`
            : ''
        }
      </div>
    </div>
    <div class="camp-shop-grid">${shopHtml}</div>
  `;

  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(12,9,18,0.58), rgba(12,9,18,0.9)), url('./assets/camp_bg.png');">
      <div class="dq-panel wide">
        <div class="title-header">
          <div class="game-badge">安全な焚き火キャンプ（B${floor}F → B${floor + 1}F）</div>
          <h2 style="margin:4px 0;color:#fef08a;">B${floor}F 突破！ HPが20%回復した！</h2>
          <p class="game-subtitle">「✨ おすすめ最強装備」で簡単セット！余った装備は自動で売ってパッシブを買おう！</p>
        </div>

        <div class="camp-section-title">
          <span>▼ 冒険者ステータス${ally ? '（自分 ＆ なかま）' : ''}</span>
        </div>
        ${statusSectionHtml}

        <div class="camp-tabs">
          <button id="tab-camp-equip" type="button" class="camp-tab-btn ${activeTab === 'equip' ? 'active' : ''}">
            ⚔ 装備＆バッグ <span class="up-badge" style="background:#38bdf8;color:#082f49;">${me.campBag.length}</span>
          </button>
          <button id="tab-camp-shop" type="button" class="camp-tab-btn ${activeTab === 'shop' ? 'active' : ''}">
            🪙 パッシブショップ ${buyableCount > 0 ? `<span class="up-badge">${buyableCount}買える</span>` : ''}
          </button>
        </div>

        ${activeTab === 'equip' ? equipTabBody : shopTabBody}

        <div style="text-align:center;margin-top:16px;">
          ${
            me.campReady
              ? `<span class="status-pill ok">準備完了！相方を待っています…</span>`
              : `<button id="btn-camp-ready" class="dq-btn green" type="button">
                   ${me.campBag.length > 0 ? `残りを自動売却(+${totalBagGold}G)して ` : ''}B${floor + 1}F へ出発！
                 </button>`
          }
        </div>
      </div>
    </div>
  `;

  root.querySelector('#tab-camp-equip')?.addEventListener('click', () => handlers.onSwitchTab('equip'));
  root.querySelector('#tab-camp-shop')?.addEventListener('click', () => handlers.onSwitchTab('shop'));
  root.querySelector('#btn-auto-equip')?.addEventListener('click', handlers.onAutoEquipBest);
  root.querySelector('#btn-swap-weapons')?.addEventListener('click', handlers.onSwapWeapons);
  root.querySelector('#btn-unequip-sub')?.addEventListener('click', handlers.onUnequipSub);
  root.querySelector('#btn-sell-all-bag')?.addEventListener('click', handlers.onSellAllBag);
  root.querySelector('#btn-reroll-shop')?.addEventListener('click', handlers.onRerollShop);

  root.querySelectorAll('[data-equip-main]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onEquipItem((btn as HTMLElement).dataset.equipMain!, 'mainWeapon');
    });
  });
  root.querySelectorAll('[data-equip-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onEquipItem((btn as HTMLElement).dataset.equipSub!, 'subWeapon');
    });
  });
  root.querySelectorAll('[data-buy-shop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuyShop((btn as HTMLElement).dataset.buyShop!);
    });
  });
  root.querySelector('#btn-camp-ready')?.addEventListener('click', handlers.onReady);
}

export function renderGameOverScreen(
  root: HTMLElement,
  floor: number,
  isNewRecord: boolean,
  players: PlayerState[],
  isGuest: boolean,
  handlers: {
    onRestart: () => void;
    onTitle: () => void;
  }
): void {
  root.classList.add('interactive');
  const summaryHtml = players
    .map((p) => {
      const passiveCount = Object.values(p.passives).reduce((a, b) => a + b, 0);
      return `
        <div class="equip-card" style="margin-bottom:8px;">
          <div style="font-weight:900;color:${p.colorIndex === 1 ? '#93c5fd' : '#fca5a5'};margin-bottom:4px;">
            ${escapeHtml(p.name)}（Lv.${p.level} / 撃破 ${p.kills}体 / 所持 ${p.gold}G / パッシブ ${passiveCount}個）
          </div>
          <div style="font-size:12px;color:#cbd5e1;line-height:1.5;">
            主武器: [${RARITY_META[p.equipment.mainWeapon.rarity].label}] ${escapeHtml(p.equipment.mainWeapon.name)} ／
            副武器: ${p.equipment.subWeapon ? `[${RARITY_META[p.equipment.subWeapon.rarity].label}] ${escapeHtml(p.equipment.subWeapon.name)}` : 'なし'}<br/>
            鎧: ${p.equipment.armor ? `[${RARITY_META[p.equipment.armor.rarity].label}] ${escapeHtml(p.equipment.armor.name)}` : 'なし'} ／
            盾: ${p.equipment.shield ? `[${RARITY_META[p.equipment.shield.rarity].label}] ${escapeHtml(p.equipment.shield.name)}` : 'なし'} ／
            装飾: ${p.equipment.accessory ? `[${RARITY_META[p.equipment.accessory.rarity].label}] ${escapeHtml(p.equipment.accessory.name)}` : 'なし'}
          </div>
        </div>
      `;
    })
    .join('');

  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(18,8,12,0.72), rgba(10,8,14,0.92)), url('./assets/title_bg.png');">
      <div class="dq-panel">
        <div class="title-header">
          <div class="game-badge" style="border-color:#f87171;color:#fca5a5;">ぜんめつ…</div>
          <h2 style="margin:6px 0;font-size:30px;color:#fca5a5;">力尽きてしまった…</h2>
          <div style="font-size:24px;font-weight:900;color:#fef08a;margin:8px 0;">
            到達階層：B${floor}F
            ${isNewRecord ? '<span style="margin-left:8px;font-size:14px;background:#eab308;color:#1c1917;padding:2px 8px;border-radius:999px;">NEW RECORD!</span>' : ''}
          </div>
        </div>

        ${summaryHtml}

        <div class="btn-row" style="justify-content:center;margin-top:16px;">
          ${
            isGuest
              ? `<span class="status-pill">ホストの選択を待っています…</span>`
              : `<button id="btn-retry" class="dq-btn" type="button">もう一度潜る（Lv1・出発ガチャから）</button>`
          }
          <button id="btn-back-title" class="dq-btn ghost" type="button">タイトルへ戻る</button>
        </div>
      </div>
    </div>
  `;

  root.querySelector('#btn-retry')?.addEventListener('click', handlers.onRestart);
  root.querySelector('#btn-back-title')?.addEventListener('click', handlers.onTitle);
}
