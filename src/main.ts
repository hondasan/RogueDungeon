import './styles/main.css';
import { sound } from './audio/sound';
import { generateDungeon } from './game/dungeonGenerator';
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
  private lastInputSentAt = 0;
  private gachaRolling = false;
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
        // ホスト側は相方が落ちたらソロとして続行可能にする
        this.sim.players = this.sim.players.filter((p) => p.id === 'p1');
        this.sim.isCoop = false;
        this.netMode = 'solo';
      }
    };

    this.peer.onMessage = (msg: NetMessage) => {
      this.handleNetMessage(msg);
    };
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
        case 'camp_action':
          if (this.sim && this.phase === 'camp') {
            this.sim.applyCampAction('p2', msg.lootId, msg.action);
            this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
            this.refreshCampUI();
          }
          break;
        case 'camp_ready':
          if (this.sim && this.phase === 'camp') {
            const advanced = this.sim.setCampReady('p2', msg.ready);
            if (advanced) {
              this.onHostAdvancedToFloor();
            } else {
              this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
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
          this.guestFloorData = generateDungeon(msg.floor, msg.seed);
          this.guestPlayers = msg.players;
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
        }, 550);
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
            players: structuredClone(this.sim.players)
          });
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

    renderCampScreen(this.uiLayer, floor, players, this.localPlayerId, {
      onEquipLoot: (lootId) => {
        sound.play('chest');
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_action', lootId, action: 'equip' });
        } else if (this.sim) {
          this.sim.applyCampAction(this.localPlayerId, lootId, 'equip');
          if (this.netMode === 'host') {
            this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
          }
          this.refreshCampUI(floor);
        }
      },
      onDiscardLoot: (lootId) => {
        if (this.netMode === 'guest') {
          this.peer.send({ type: 'camp_action', lootId, action: 'discard' });
        } else if (this.sim) {
          this.sim.applyCampAction(this.localPlayerId, lootId, 'discard');
          if (this.netMode === 'host') {
            this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
          }
          this.refreshCampUI(floor);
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
            if (this.netMode === 'host') {
              this.peer.send({ type: 'camp_state', players: structuredClone(this.sim.players) });
            }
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
        players: structuredClone(this.sim.players)
      });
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

  private applyGuestSnapshot(snap: SimulationSnapshot): void {
    if (this.guestFloorData && snap.exploredDiff) {
      for (const idx of snap.exploredDiff) {
        this.guestFloorData.explored[idx] = 1;
      }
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
          this.guestSnapshot.players,
          this.localPlayerId,
          this.records.muted,
          this.records.forceTouch
        );
        this.renderer.render(
          this.guestFloorData,
          this.guestSnapshot,
          this.localPlayerId,
          nowMs / 1000
        );
      }
      return;
    }

    if (!this.sim) return;

    this.sim.setInput(this.localPlayerId, myInput);
    this.sim.step(dt);

    // 状態遷移チェック
    if (this.sim.phase === 'camp') {
      const snap = this.sim.consumeSnapshot();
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
      const snap = this.sim.consumeSnapshot();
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

    const snapshot = this.sim.consumeSnapshot();
    for (const sfx of snapshot.sfxEvents) {
      sound.play(sfx.type);
    }

    if (this.netMode === 'host' && nowMs - this.lastSnapshotSentAt >= 40) {
      this.lastSnapshotSentAt = nowMs;
      this.peer.send({ type: 'snapshot', snapshot });
    }

    const me = snapshot.players.find((p) => p.id === this.localPlayerId);
    this.input.updateButtonVisuals(me);
    this.hud.render(
      snapshot.floor,
      this.sim.floorData.biome,
      snapshot.players,
      this.localPlayerId,
      this.records.muted,
      this.records.forceTouch
    );
    this.renderer.render(this.sim.floorData, snapshot, this.localPlayerId, nowMs / 1000);
  }
}

const app = new GameApp();
void app.init();
