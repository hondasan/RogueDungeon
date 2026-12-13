import type { EquipSlot, EquipmentItem, PlayerEquipment, PlayerState } from '../game/types';
import type { GameRecords } from '../storage/records';
import { escapeHtml } from './hud';

const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '武器',
  armor: 'よろい',
  shield: 'たて',
  accessory: 'そうしょく'
};

function getCurrentForSlot(eq: PlayerEquipment, slot: EquipSlot): EquipmentItem | null {
  switch (slot) {
    case 'weapon':
      return eq.weapon;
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
  actionHtml = ''
): string {
  const cur = compareAgainst ? getCurrentForSlot(compareAgainst, item.slot) : null;
  const curAtk = cur?.atkBonus ?? 0;
  const curDef = cur?.defBonus ?? 0;
  const curHp = cur?.hpBonus ?? 0;
  const curSpd = Math.round((cur?.spdBonus ?? 0) * 100);
  const curCrit = Math.round((cur?.critBonus ?? 0) * 100);

  const diffs = compareAgainst
    ? [
        renderDiffTag('こうげき', item.atkBonus, curAtk),
        renderDiffTag('しゅび', item.defBonus, curDef),
        renderDiffTag('HP', item.hpBonus, curHp),
        renderDiffTag('すばやさ', Math.round(item.spdBonus * 100), curSpd, '%'),
        renderDiffTag('かいしん', Math.round(item.critBonus * 100), curCrit, '%')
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

  return `
    <div class="equip-card rarity-${item.rarity}">
      <div class="equip-card-head">
        <img class="equip-icon" src="./assets/${item.icon}" alt="${escapeHtml(item.name)}" />
        <div>
          <div class="equip-slot-badge">${SLOT_LABEL[item.slot]}</div>
          <div class="equip-name">${escapeHtml(item.name)}</div>
        </div>
      </div>
      <div class="equip-desc">${escapeHtml(item.description)}</div>
      <div class="diff-tags">${diffs}</div>
      ${actionHtml}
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
          <div class="game-badge">2Dリアルタイム協力ローグライク</div>
          <h1 class="game-title">エンドレス・ダンジョン・クエスト</h1>
          <p class="game-subtitle">自動生成ダンジョンに挑め！毎回Lv1・出発ガチャ＆キャンプ装備厳選！</p>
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
          <b>遊び方：</b>オートエイム標準搭載！PCは <b>WASD/矢印</b> で移動・<b>Space/J</b> で攻撃・<b>K/Shift</b> で武器スキル・<b>L/C</b> で回避・<b>E/H</b> でやくそう。iPad/スマホは仮想ジョイスティック＆ボタンで直感操作！<br/>
          <b>協力ルール：</b>宝箱は完全個別ドロップで取り合いなし。倒れても相方が近づけば蘇生できる！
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
          <p class="game-subtitle">最初の武器を決めて、地下1階へ潜ろう！</p>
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
  handlers: {
    onEquipLoot: (lootId: string) => void;
    onDiscardLoot: (lootId: string) => void;
    onReady: () => void;
  }
): void {
  root.classList.add('interactive');
  const me = players.find((p) => p.id === localPlayerId) ?? players[0];
  const ally = players.find((p) => p.id !== me.id);

  const curSlots: Array<{ label: string; item: EquipmentItem | null }> = [
    { label: '武器', item: me.equipment.weapon },
    { label: 'よろい', item: me.equipment.armor },
    { label: 'たて', item: me.equipment.shield },
    { label: '装飾', item: me.equipment.accessory }
  ];

  const currentBarHtml = curSlots
    .map(
      (s) => `
      <div class="camp-slot-pill">
        ${s.item ? `<img src="./assets/${s.item.icon}" alt="" />` : '<span style="width:28px;text-align:center;">—</span>'}
        <div>
          <div style="font-size:10px;color:#94a3b8;">${s.label}</div>
          <div style="font-weight:800;color:#fefce8;">${s.item ? escapeHtml(s.item.name) : 'なし'}</div>
        </div>
      </div>
    `
    )
    .join('');

  const lootCardsHtml = me.campLoot
    .map((loot) => {
      let actionHtml = '';
      if (loot.status === 'pending') {
        actionHtml = `
          <div class="btn-row" style="margin-top:10px;">
            <button type="button" class="dq-btn green" style="flex:1;padding:8px 10px;font-size:13px;" data-equip="${loot.lootId}">装備する</button>
            <button type="button" class="dq-btn ghost" style="padding:8px 12px;font-size:13px;" data-discard="${loot.lootId}">すてる</button>
          </div>
        `;
      } else if (loot.status === 'equipped') {
        actionHtml = `<div style="margin-top:8px;color:#4ade80;font-weight:900;font-size:13px;">✔ 装備しました！</div>`;
      } else {
        actionHtml = `<div style="margin-top:8px;color:#94a3b8;font-weight:700;font-size:13px;">すてました</div>`;
      }
      return renderEquipmentCard(loot.item, me.equipment, actionHtml);
    })
    .join('');

  const allyBanner = ally
    ? `<div style="margin:8px 0;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,0.06);display:flex;justify-content:space-between;align-items:center;font-size:13px;">
        <span>${escapeHtml(ally.name)}（武器: ${escapeHtml(ally.equipment.weapon.name)}）</span>
        <span class="status-pill ${ally.campReady ? 'ok' : ''}" style="margin:0;">${ally.campReady ? '準備完了 ✔' : '装備えらび中…'}</span>
      </div>`
    : '';

  root.innerHTML = `
    <div class="screen-backdrop" style="background-image: linear-gradient(rgba(12,9,18,0.55), rgba(12,9,18,0.88)), url('./assets/camp_bg.png');">
      <div class="dq-panel wide">
        <div class="title-header">
          <div class="game-badge">安全な焚き火キャンプ</div>
          <h2 style="margin:4px 0;color:#fef08a;">B${floor}F クリア！ HPが30%回復した！</h2>
          <p class="game-subtitle">持ち帰った宝箱を一斉開封！今の装備と見比べて選ぼう（B${floor + 1}Fへ）</p>
        </div>

        <div style="font-size:12px;font-weight:800;color:#fde047;">▼ 現在の装備（HP ${Math.ceil(me.hp)}/${me.maxHp} ・ やくそう ${me.potions}）</div>
        <div class="camp-current-bar">${currentBarHtml}</div>

        ${allyBanner}

        <div style="font-size:12px;font-weight:800;color:#38bdf8;">▼ 宝箱の中身（${me.campLoot.length}個）</div>
        <div class="camp-loot-list">${lootCardsHtml}</div>

        <div style="text-align:center;margin-top:12px;">
          ${
            me.campReady
              ? `<span class="status-pill ok">準備完了！相方を待っています…</span>`
              : `<button id="btn-camp-ready" class="dq-btn" type="button">B${floor + 1}F へ出発する！</button>`
          }
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-equip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.equip!;
      handlers.onEquipLoot(id);
    });
  });
  root.querySelectorAll('[data-discard]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = (btn as HTMLElement).dataset.discard!;
      handlers.onDiscardLoot(id);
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
    .map(
      (p) => `
      <div class="equip-card" style="margin-bottom:8px;">
        <div style="font-weight:900;color:${p.colorIndex === 1 ? '#93c5fd' : '#fca5a5'};margin-bottom:4px;">
          ${escapeHtml(p.name)}（Lv.${p.level} / 撃破数 ${p.kills}）
        </div>
        <div style="font-size:12px;color:#cbd5e1;">
          武器: ${escapeHtml(p.equipment.weapon.name)} ／
          鎧: ${escapeHtml(p.equipment.armor?.name ?? 'なし')} ／
          盾: ${escapeHtml(p.equipment.shield?.name ?? 'なし')} ／
          装飾: ${escapeHtml(p.equipment.accessory?.name ?? 'なし')}
        </div>
      </div>
    `
    )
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
