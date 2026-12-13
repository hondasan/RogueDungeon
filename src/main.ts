import './styles/main.css';
import { sound } from './audio/sound';
import { TILE_SIZE, generateDungeon, unpackExploredInto } from './game/dungeonGenerator';
import { InputManager } from './game/input';
import { AssetManager, GameRenderer } from './game/renderer';
import { GameSimulation } from './game/simulation';
import type {
  FloorData,
  GamePhase,
  NetMessage,
  PlayerState,
  SimulationSnapshot
} from './game/types';
import { PeerManager } from './net/peerManager';
import { loadRecords, recordRunResult, saveRecords } from './storage/records';
import { HudView } from './ui/hud';
import {
  renderCampScreen,
  renderGachaScreen,
  renderGameOverScreen,
  renderLobbyScreen,
  renderTitleScreen
} from './ui/screens';

type NetMode = 'solo' | 'host' | 'guest';

class GameApp {
  private canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private touchLayer = document.getElementById('touch-layer') as HTMLElement;
  private hudLayer = document.getElementById('hud-layer') as HTMLElement;
  private uiLayer = document.getElementById('ui-layer') as HTMLElement;

  private assets = new AssetManager();
  private renderer = new GameRenderer(this.canvas, this.assets);
  private input = new InputManager(this.touchLayer);
  private peer = new PeerManager();
  private records = loadRecords();

  private netMode: NetMode = 'solo';
  private phase: GamePhase = 'title';
  private localPlayerId = 'p1';
  private hostName = this.records.playerName || 'プレイヤー1';
  private guestName = 'プレイヤー2';

  private sim: GameSimulation | null = null;
  private guestFloorData: FloorData | null = null;
  private guestSnapshot: SimulationSnapshot | null = null;
  private guestPlayers: PlayerState[] = [];

  private lastSnapshotSentAt = 0;
  private lastFullSyncAt = 0;
  private lastInputSentAt = 0;
  private gachaRolling = false;
  private campTab: 'equip' | 'shop' = 'equip';
  private lastResultNewRecord = false;
  private gameOverRecorded = false;

  private hud: HudView;

  constructor() {
    sound.setMuted(this.records.muted);
    this.input.setForceTouch(this.records.forceTouch);

    this.hud = new HudView(this.hudLayer, {
      onToggleMute: () => this.toggleMute(),
      onToggleTouch: () => this.toggleForceTouch(),
      onQuitToTitle: () => this.returnToTitle()
    });

    this.bindPeerEvents();
  }

  public async init(): Promise<void> {
    await this.assets.preload();

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room') ?? '';
    this.showTitle(roomParam);

    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      this.tick(dt, now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private showToast(text: string): void {
    const existing = document.querySelector('.toast-banner');
    existing?.remove();
    const el = document.createElement('div');
    el.className = 'toast-banner';
    el.textContent = text;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 2600);
  }

  private toggleMute(): void {
    this.records.muted = !this.records.muted;
    sound.setMuted(this.records.muted);
    saveRecords(this.records);
    if (this.phase === 'title') this.showTitle();
  }

  private toggleForceTouch(): void {
    this.records.forceTouch = !this.records.forceTouch;
    this.input.setForceTouch(this.records.forceTouch);
    saveRecords(this.records);
    if (this.phase === 'title') this.showTitle();
    this.input.updateTouchVisibility(this.phase === 'exploring');
  }

  private clearUiOverlay(): void {
    this.uiLayer.innerHTML = '';
    this.uiLayer.classList.remove('interactive');
  }

  private showTitle(prefillCode = ''): void {
    this.phase = 'title';
    this.hud.show(false);
    this.input.updateTouchVisibility(false);

    renderTitleScreen(
      this.uiLayer,
      this.records,
      {
        onChangeName: (name) => {
          this.records.playerName = name;
          this.hostName = name;
          saveRecords(this.records);
        },
        onStartSolo: () => {
          sound.unlock();
          this.startSoloRun();
        },
        onHostRoom: () => {
          sound.unlock();
          void this.startHosting();
        },
        onJoinRoom: (code) => {
          sound.unlock();
          void this.joinRoom(code);
        },
        onToggleMute: () => this.toggleMute(),
        onToggleTouch: () => this.toggleForceTouch()
      },
      prefillCode
    );
  }

  private returnToTitle(): void {
    this.peer.destroy();
    this.sim = null;
    this.guestFloorData = null;
    this.guestSnapshot = null;
    this.netMode = 'solo';
    this.showTitle();
  }

  private startSoloRun(): void {
    this.peer.destroy();
    this.netMode = 'solo';
    this.localPlayerId = 'p1';
    this.gameOverRecorded = false;
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.sim = new GameSimulation(
      [{ id: 'p1', name: this.records.playerName || 'ぼうけんしゃ', colorIndex: 1 }],
      seed
    );
    this.enterGachaPhase();
  }

  private async startHosting(): Promise<void> {
    this.netMode = 'host';
    this.localPlayerId = 'p1';
    this.phase = 'lobby';
    this.hud.show(false);
    this.input.updateTouchVisibility(false);

    renderLobbyScreen(
      this.uiLayer,
      {
        mode: 'host',
        roomCode: '生成中…',
        statusText: 'P2Pルームを作成しています…',
        connected: false
      },
      {
        onCopyUrl: () => {},
        onStartCoop: () => {},
        onCancel: () => this.returnToTitle()
      }
    );

    try {
      const code = await this.peer.hostRoom();
      this.updateHostLobbyUI('相方の参加を待っています…', false);
      this.showToast(`ルーム ${code} を作成しました！`);
    } catch (err) {
      renderLobbyScreen(
        this.uiLayer,
        {
          mode: 'host',
          roomCode: '',
          statusText: '接続エラー',
          connected: false,
          errorText: err instanceof Error ? err.message : 'ルーム作成に失敗しました'
        },
        {
          onCopyUrl: () => {},
          onStartCoop: () => {},
          onCancel: () => this.returnToTitle()
        }
      );
    }
  }

  private updateHostLobbyUI(statusText: string, connected: boolean): void {
    if (this.phase !== 'lobby' || this.netMode !== 'host') return;
    renderLobbyScreen(
      this.uiLayer,
      {
        mode: 'host',
        roomCode: this.peer.roomCode,
        statusText,
        connected
      },
      {
        onCopyUrl: () => {
          const url = `${window.location.origin}${window.location.pathname}?room=${this.peer.roomCode}`;
          navigator.clipboard?.writeText(url).then(
            () => this.showToast('招待URLをコピーしました！'),
            () => this.showToast(`コード: ${this.peer.roomCode}`)
          );
        },
        onStartCoop: () => {
          this.startCoopRunAsHost();
        },
        onCancel: () => this.returnToTitle()
      }
    );
  }

  private async joinRoom(rawCode: string): Promise<void> {
    const code = rawCode.trim().toUpperCase();
    if (code.length < 4) {
      this.showToast('ルームコードを入力してください');
      return;
    }
    this.netMode = 'guest';
    this.localPlayerId = 'p2';
    this.phase = 'lobby';
    this.hud.show(false);
    this.input.updateTouchVisibility(false);

    renderLobbyScreen(
      this.uiLayer,
      {
        mode: 'guest',
        roomCode: code,
        statusText: 'ホストへ接続中…',
        connected: false
      },
      {
        onCopyUrl: () => {},
        onStartCoop: () => {},
        onCancel: () => this.returnToTitle()
      }
    );

    try {
      await this.peer.joinRoom(code);
      this.peer.send({ type: 'hello', playerName: this.records.playerName || 'なかま' });
      renderLobbyScreen(
        this.uiLayer,
        {
          mode: 'guest',
          roomCode: code,
          statusText: '接続完了！ホストが出発するのを待っています…',
          connected: true
        },
        {
          onCopyUrl: () => {},
          onStartCoop: () => {},
          onCancel: () => this.returnToTitle()
        }
      );
    } catch (err) {
      renderLobbyScreen(
        this.uiLayer,
        {
          mode: 'guest',
          roomCode: code,
          statusText: '接続失敗',
          connected: false,
          errorText: err instanceof Error ? err.message : '接続できませんでした'
        },
        {
          onCopyUrl: () => {},
          onStartCoop: () => {},
          onCancel: () => this.returnToTitle()
        }
      );
    }
  }

  private startCoopRunAsHost(): void {
    this.gameOverRecorded = false;
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.hostName = this.records.playerName || 'ホスト';
    this.sim = new GameSimulation(
      [
        { id: 'p1', name: this.hostName, colorIndex: 1 },
        { id: 'p2', name: this.guestName, colorIndex: 2 }
      ],
      seed
    );
    this.peer.send({ type: 'start_gacha', seed });
    this.peer.send({ type: 'gacha_state', players: structuredClone(this.sim.players) });
    this.enterGachaPhase();
  }

  private bindPeerEvents(): void {
    this.peer.onPeerJoined = () => {
      this.showToast('相方がルームに参加しました！');
      this.updateHostLobbyUI('相方が合流しました！出発できます', true);
    };

    this.peer.onDisconnected = (reason) => {
      this.showToast(reason);
      if (this.netMode === 'guest') {
        this.returnToTitle();
      } else if (this.netMode === 'host' && this.phase === 'lobby') {
        this.updateHostLobbyUI('相方が切断しました。待機中…', false);
      } else if (this.netMode === 'host' && this.sim) {
        this.sim.players = this.sim.players.filter((p) => p.id === 'p1');
        this.sim.isCoop = false;
        this.netMode = 'solo';
      }
    };

    this.peer.onMessage = (msg: NetMessage) => {
      this.handleNetMessage(msg);
    };
  }

  private syncCampToGuest(): void {
    if (this.netMode === 'host' && this.sim) {
      this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
    }
  }

  private handleNetMessage(msg: NetMessage): void {
    if (this.netMode === 'host') {
      switch (msg.type) {
        case 'hello':
          this.guestName = msg.playerName || 'なかま';
          this.updateHostLobbyUI(`${this.guestName} さんが参加しました！`, true);
          break;
        case 'gacha_roll':
          if (this.sim && this.phase === 'gacha') {
            this.sim.rollGachaForPlayer('p2');
            this.peer.send({ type: 'gacha_state', players: structuredClone(this.sim.players) });
            this.refreshGachaUI();
          }
          break;
        case 'input':
          this.sim?.setInput('p2', msg.input);
          break;
        case 'camp_equip':
          if (this.sim && this.phase === 'camp') {
            this.sim.equipFromCampBag('p2', msg.itemUid, msg.targetSlot);
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_unequip_sub':
          if (this.sim && this.phase === 'camp') {
            this.sim.unequipSubWeapon('p2');
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_swap_weapons':
          if (this.sim && this.phase === 'camp') {
            this.sim.swapWeaponsInCamp('p2');
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_sell_all':
          if (this.sim && this.phase === 'camp') {
            this.sim.sellAllCampBag('p2');
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_auto_equip':
          if (this.sim && this.phase === 'camp') {
            this.sim.autoEquipBestInCamp('p2');
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_buy_shop':
          if (this.sim && this.phase === 'camp') {
            this.sim.buyCampShopOffer('p2', msg.offerId);
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_reroll_shop':
          if (this.sim && this.phase === 'camp') {
            this.sim.rerollCampShop('p2');
            this.syncCampToGuest();
            this.refreshCampUI();
          }
          break;
        case 'camp_ready':
          if (this.sim && this.phase === 'camp') {
            const advanced = this.sim.setCampReady('p2', msg.ready);
            if (advanced) {
              this.onHostAdvancedToFloor();
            } else {
              this.syncCampToGuest();
              this.refreshCampUI();
            }
          }
          break;
      }
      return;
    }

    if (this.netMode === 'guest') {
      switch (msg.type) {
        case 'start_gacha':
          this.gameOverRecorded = false;
          this.guestPlayers = [];
          this.phase = 'gacha';
          this.hud.show(false);
          this.input.updateTouchVisibility(false);
          break;
        case 'gacha_state':
          this.guestPlayers = msg.players;
          this.phase = 'gacha';
          this.refreshGachaUI();
          break;
        case 'floor_init':
          this.guestSnapshot = null;
          this.guestFloorData = generateDungeon(msg.floor, msg.seed);
          if (msg.exploredBits) {
            unpackExploredInto(msg.exploredBits, this.guestFloorData.explored);
          }
          this.guestPlayers = msg.players;
          this.revealGuestPlayersAround(msg.players);
          this.renderer.resetCamera();
          this.enterExploringUI();
          break;
        case 'snapshot':
          this.applyGuestSnapshot(msg.snapshot);
          break;
        case 'camp_enter':
          this.guestPlayers = msg.players;
          this.enterCampUI(msg.floor);
          break;
        case 'camp_state':
          this.guestPlayers = msg.players;
          if (this.phase === 'camp') {
            this.refreshCampUI();
          }
          break;
        case 'gameover':
          this.guestPlayers = msg.players;
          this.enterGameOverUI(msg.floor, msg.players);
          break;
      }
    }
  }

  private enterGachaPhase(): void {
    this.phase = 'gacha';
    this.gachaRolling = false;
    this.hud.show(false);
    this.input.updateTouchVisibility(false);
    this.refreshGachaUI();
  }

  private refreshGachaUI(): void {
    const players = this.netMode === 'guest' ? this.guestPlayers : this.sim?.players ?? [];
    if (players.length === 0) return;

    renderGachaScreen(this.uiLayer, players, this.localPlayerId, this.gachaRolling, {
      onRollGacha: () => {
        if (this.gachaRolling) return;
        this.gachaRolling = true;
        this.refreshGachaUI();
        window.setTimeout(() => {
          this.gachaRolling = false;
          if (this.netMode === 'guest') {
            this.peer.send({ type: 'gacha_roll' });
            sound.playGachaFanfare('silver');
          } else if (this.sim) {
            const p = this.sim.rollGachaForPlayer(this.localPlayerId);
            if (p?.gachaResult) {
              sound.playGachaFanfare(p.gachaResult.rarity);
            }
            if (this.netMode === 'host') {
              this.peer.send({ type: 'gacha_state', players: structuredClone(this.sim.players) });
            }
            this.refreshGachaUI();
          }
        }, 500);
      },
      onEnterDungeon: () => {
        if (this.netMode === 'guest') {
          this.showToast('ホストが開始するのを待っています…');
          return;
        }
        if (!this.sim) return;
        this.sim.startExploringFromGacha();
        this.renderer.resetCamera();
        if (this.netMode === 'host') {
          this.peer.send({
            type: 'floor_init',
            floor: this.sim.floor,
            seed: this.sim.floorData.seed,
            players: structuredClone(this.sim.players),
            exploredBits: this.sim.getExploredBits()
          });
          this.peer.send({ type: 'snapshot', snapshot: this.sim.consumeNetworkSnapshot(true) });
          this.lastSnapshotSentAt = performance.now();
          this.lastFullSyncAt = performance.now();
        }
        this.enterExploringUI();
      }
    });
  }

  private enterExploringUI(): void {
    this.phase = 'exploring';
    this.clearUiOverlay();
    this.hud.show(true);
    this.input.updateTouchVisibility(true);
  }

  private enterCampUI(floor: number): void {
    this.phase = 'camp';
    this.campTab = 'equip';
    this.hud.show(false);
    this.input.updateTouchVisibility(false);
    sound.play('stairs');
    this.refreshCampUI(floor);
  }

  private refreshCampUI(explicitFloor?: number): void {
    const floor =
      explicitFloor ?? (this.netMode === 'guest' ? this.guestSnapshot?.floor ?? 1 : this.sim?.floor ?? 1);
    const players = this.netMode === 'guest' ? this.guestPlayers : this.sim?.players ?? [];
    if (players.length === 0) return;

    renderCampScreen(this.uiLayer, floor, players, this.localPlayerId, this.campTab, {
      onSwitchTab: (tab) => {
        this.campTab = tab;
        this.refreshCampUI(floor);
      },
      onAutoEquipBest: () => {
        sound.play('levelup');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_auto_equip' });
        } else if (this.sim) {
          this.sim.autoEquipBestInCamp(this.localPlayerId);
          this.showToast('おすすめ最強装備に切り替えました！');
          this.syncCampToGuest();
          this.refreshCampUI(floor);
        }
      },
      onEquipItem: (itemUid, targetSlot) => {
        sound.play('chest');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_equip', itemUid, targetSlot });
        } else if (this.sim) {
          this.sim.equipFromCampBag(this.localPlayerId, itemUid, targetSlot);
          this.syncCampToGuest();
          this.refreshCampUI(floor);
        }
      },
      onUnequipSub: () => {
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_unequip_sub' });
        } else if (this.sim) {
          this.sim.unequipSubWeapon(this.localPlayerId);
          this.syncCampToGuest();
          this.refreshCampUI(floor);
        }
      },
      onSwapWeapons: () => {
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_swap_weapons' });
        } else if (this.sim) {
          this.sim.swapWeaponsInCamp(this.localPlayerId);
          this.syncCampToGuest();
          this.refreshCampUI(floor);
        }
      },
      onSellAllBag: () => {
        sound.play('coin');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_sell_all' });
        } else if (this.sim) {
          const earned = this.sim.sellAllCampBag(this.localPlayerId);
          if (earned > 0) this.showToast(`+${earned}G で売却しました！`);
          this.syncCampToGuest();
          this.refreshCampUI(floor);
        }
      },
      onBuyShop: (offerId) => {
        sound.play('potion');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_buy_shop', offerId });
        } else if (this.sim) {
          if (this.sim.buyCampShopOffer(this.localPlayerId, offerId)) {
            this.syncCampToGuest();
            this.refreshCampUI(floor);
          }
        }
      },
      onRerollShop: () => {
        sound.play('coin');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_reroll_shop' });
        } else if (this.sim) {
          if (this.sim.rerollCampShop(this.localPlayerId)) {
            this.showToast('ショップの品揃えを更新しました！');
            this.syncCampToGuest();
            this.refreshCampUI(floor);
          }
        }
      },
      onReady: () => {
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_ready', ready: true });
          const me = this.guestPlayers.find((p) => p.id === this.localPlayerId);
          if (me) me.campReady = true;
          this.refreshCampUI(floor);
        } else if (this.sim) {
          const advanced = this.sim.setCampReady(this.localPlayerId, true);
          if (advanced) {
            this.onHostAdvancedToFloor();
          } else {
            this.syncCampToGuest();
            this.refreshCampUI(floor);
          }
        }
      }
    });
  }

  private onHostAdvancedToFloor(): void {
    if (!this.sim) return;
    this.renderer.resetCamera();
    if (this.netMode === 'host') {
      this.peer.send({
        type: 'floor_init',
        floor: this.sim.floor,
        seed: this.sim.floorData.seed,
        players: structuredClone(this.sim.players),
        exploredBits: this.sim.getExploredBits()
      });
      this.peer.send({ type: 'snapshot', snapshot: this.sim.consumeNetworkSnapshot(true) });
      this.lastSnapshotSentAt = performance.now();
      this.lastFullSyncAt = performance.now();
    }
    this.enterExploringUI();
  }

  private enterGameOverUI(floor: number, players: PlayerState[]): void {
    this.phase = 'gameover';
    this.hud.show(false);
    this.input.updateTouchVisibility(false);

    if (!this.gameOverRecorded) {
      this.gameOverRecorded = true;
      const res = recordRunResult(floor, players.length > 1);
      this.lastResultNewRecord = res.isNewRecord;
      this.records = res.records;
    }

    renderGameOverScreen(
      this.uiLayer,
      floor,
      this.lastResultNewRecord,
      players,
      this.netMode === 'guest',
      {
        onRestart: () => {
          if (this.netMode === 'host') {
            this.startCoopRunAsHost();
          } else {
            this.startSoloRun();
          }
        },
        onTitle: () => this.returnToTitle()
      }
    );
  }

  private revealGuestPlayersAround(players: PlayerState[]): void {
    if (!this.guestFloorData) return;
    const fd = this.guestFloorData;
    for (const p of players) {
      const cx = Math.floor(p.x / TILE_SIZE);
      const cy = Math.floor(p.y / TILE_SIZE);
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (dx * dx + dy * dy > 17) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx >= 0 && tx < fd.width && ty >= 0 && ty < fd.height) {
            fd.explored[ty * fd.width + tx] = 1;
          }
        }
      }
    }
  }

  private applyGuestSnapshot(snap: SimulationSnapshot): void {
    if (this.guestFloorData) {
      if (snap.exploredBits) {
        unpackExploredInto(snap.exploredBits, this.guestFloorData.explored);
      }
      if (snap.exploredDiff) {
        for (const idx of snap.exploredDiff) {
          this.guestFloorData.explored[idx] = 1;
        }
      }
      this.revealGuestPlayersAround(snap.players);
    }
    for (const sfx of snap.sfxEvents) {
      sound.play(sfx.type);
    }
    this.guestSnapshot = snap;
    this.guestPlayers = snap.players;
  }

  private tick(dt: number, nowMs: number): void {
    if (this.phase !== 'exploring') return;

    const myInput = this.input.getInput();

    if (this.netMode === 'guest') {
      if (nowMs - this.lastInputSentAt >= 33) {
        this.lastInputSentAt = nowMs;
        this.peer.send({ type: 'input', input: myInput });
      }
      if (this.guestFloorData && this.guestSnapshot) {
        const me = this.guestSnapshot.players.find((p) => p.id === this.localPlayerId);
        this.input.updateButtonVisuals(me);
        this.hud.render(
          this.guestSnapshot.floor,
          this.guestFloorData.biome,
          this.guestSnapshot.waveCount,
          this.guestSnapshot.nextWaveSec,
          this.guestSnapshot.players,
          this.localPlayerId,
          this.records.muted,
          this.records.forceTouch,
          this.guestSnapshot.bannerText ?? null,
          this.peer.isConnected
        );
        this.renderer.render(
          this.guestFloorData,
          this.guestSnapshot,
          this.localPlayerId,
          nowMs / 1000,
          true
        );
      }
      return;
    }

    if (!this.sim) return;

    this.sim.setInput(this.localPlayerId, myInput);
    this.sim.step(dt);

    if (this.sim.phase === 'camp') {
      const snap = this.sim.buildLocalSnapshot();
      for (const sfx of snap.sfxEvents) sound.play(sfx.type);
      if (this.netMode === 'host') {
        this.peer.send({
          type: 'camp_enter',
          floor: this.sim.floor,
          players: structuredClone(this.sim.players)
        });
      }
      this.enterCampUI(this.sim.floor);
      return;
    }

    if (this.sim.phase === 'gameover') {
      const snap = this.sim.buildLocalSnapshot();
      for (const sfx of snap.sfxEvents) sound.play(sfx.type);
      if (this.netMode === 'host') {
        this.peer.send({
          type: 'gameover',
          floor: this.sim.floor,
          players: structuredClone(this.sim.players)
        });
      }
      this.enterGameOverUI(this.sim.floor, this.sim.players);
      return;
    }

    const snapshot = this.sim.buildLocalSnapshot();
    for (const sfx of snapshot.sfxEvents) {
      sound.play(sfx.type);
    }

    if (this.netMode === 'host' && nowMs - this.lastSnapshotSentAt >= 40) {
      this.lastSnapshotSentAt = nowMs;
      const includeFull = nowMs - this.lastFullSyncAt >= 2000;
      if (includeFull) this.lastFullSyncAt = nowMs;
      this.peer.send({
        type: 'snapshot',
        snapshot: this.sim.consumeNetworkSnapshot(includeFull)
      });
    }

    const me = snapshot.players.find((p) => p.id === this.localPlayerId);
    this.input.updateButtonVisuals(me);
    this.hud.render(
      snapshot.floor,
      this.sim.floorData.biome,
      snapshot.waveCount,
      snapshot.nextWaveSec,
      snapshot.players,
      this.localPlayerId,
      this.records.muted,
      this.records.forceTouch,
      snapshot.bannerText ?? null,
      this.netMode === 'host' && this.peer.isConnected
    );
    this.renderer.render(this.sim.floorData, snapshot, this.localPlayerId, nowMs / 1000, false);
  }
}

const app = new GameApp();
void app.init();
