import { describe, expect, it } from 'vitest';
import {
  ACCESSORY_TEMPLATES,
  WEAPON_TEMPLATES,
  calcPlayerStats,
  instantiateEquipment,
  rollLootForFloor
} from '../src/data/equipment';
import { rollStartGacha } from '../src/data/gacha';
import { createRng } from '../src/game/rng';
import { GameSimulation } from '../src/game/simulation';

describe('装備・ガチャ・レベル成長', () => {
  it('出発ガチャが有効な初期装備を返す（木・銀・金）', () => {
    const rarities = new Set<string>();
    for (let i = 1; i <= 200; i++) {
      const res = rollStartGacha(createRng(i * 1337), `t_${i}`);
      rarities.add(res.rarity);
      expect(res.items.length).toBeGreaterThanOrEqual(1);
      expect(res.items[0].slot).toBe('weapon');
    }
    expect(rarities.has('wood')).toBe(true);
    expect(rarities.has('silver')).toBe(true);
    expect(rarities.has('gold')).toBe(true);
  });

  it('階層が進むほど高ティア装備が抽選される', () => {
    const low = rollLootForFloor(1, 'wood', createRng(42));
    const high = rollLootForFloor(15, 'gold', createRng(42));
    expect(high.tier).toBeGreaterThanOrEqual(low.tier);
  });

  it('ドラクエ王道レベルアップでステータスと最大HPが上昇しHP全快する', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 555);
    sim.startExploringFromGacha();
    const p = sim.players[0];
    const prevMaxHp = p.maxHp;
    const prevStats = calcPlayerStats(p.level, p.equipment);
    p.hp = 10;

    sim.grantExpToAll(p.nextExp + 5);
    expect(p.level).toBe(2);
    expect(p.maxHp).toBeGreaterThan(prevMaxHp);
    expect(p.hp).toBe(p.maxHp);
    const nextStats = calcPlayerStats(p.level, p.equipment);
    expect(nextStats.atk).toBeGreaterThan(prevStats.atk);
  });
});

describe('GameSimulation 戦闘・協力・キャンプ', () => {
  it('全6武器カテゴリの通常攻撃＆スキルがエラーなく動作し、聖なる杖が相方を回復する', () => {
    const categories = ['sword', 'axe', 'staff', 'holy_staff', 'bow', 'claw'] as const;
    for (const cat of categories) {
      const sim = new GameSimulation(
        [
          { id: 'p1', name: 'P1', colorIndex: 1 },
          { id: 'p2', name: 'P2', colorIndex: 2 }
        ],
        777
      );
      sim.startExploringFromGacha();
      const p1 = sim.players[0];
      const p2 = sim.players[1];
      const tpl = WEAPON_TEMPLATES.find((w) => w.weaponCategory === cat)!;
      sim.equipItem(p1, instantiateEquipment(tpl, 'silver', 0));

      p2.hp = 20;
      sim.setInput('p1', {
        moveX: 0,
        moveY: 0,
        attack: true,
        skill: true,
        dash: false,
        heal: false
      });
      sim.step(1 / 60);

      if (cat === 'holy_staff') {
        expect(p2.hp).toBeGreaterThan(20);
      }
    }
  });

  it('階段でキャンプ移行時にHP30%回復＆宝箱一斉開封・装備・次階遷移ができる', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 888);
    sim.rollGachaForPlayer('p1');
    sim.startExploringFromGacha();

    const p = sim.players[0];
    p.hp = 10;
    p.pendingChests.push('gold');
    p.x = sim.floorData.stairsPoint.x;
    p.y = sim.floorData.stairsPoint.y;

    sim.step(1 / 60);
    expect(sim.phase).toBe('camp');
    expect(p.hp).toBeGreaterThan(10);
    expect(p.campLoot.length).toBe(1);

    const lootId = p.campLoot[0].lootId;
    expect(sim.applyCampAction('p1', lootId, 'equip')).toBe(true);
    expect(p.campLoot[0].status).toBe('equipped');

    const advanced = sim.setCampReady('p1', true);
    expect(advanced).toBe(true);
    expect(sim.phase).toBe('exploring');
    expect(sim.floor).toBe(2);
  });

  it('2人協力：片方ダウン→相方が近づいて蘇生→復帰、2人同時ダウンでゲームオーバー', () => {
    const sim = new GameSimulation(
      [
        { id: 'p1', name: 'P1', colorIndex: 1 },
        { id: 'p2', name: 'P2', colorIndex: 2 }
      ],
      999
    );
    sim.startExploringFromGacha();
    const [p1, p2] = sim.players;

    // p2を強制ダウン（スポーン無敵を解除してから被弾させる）
    p1.invulnTimer = 0;
    p2.invulnTimer = 0;
    sim.damagePlayer(p2, 9999);
    expect(p2.downed).toBe(true);
    expect(sim.phase).toBe('exploring');

    // p1をp2の隣に配置して3秒進めると蘇生する
    p1.x = p2.x + 20;
    p1.y = p2.y;
    for (let i = 0; i < 180; i++) {
      sim.step(1 / 60);
    }
    expect(p2.downed).toBe(false);
    expect(p2.hp).toBeGreaterThan(0);

    // 2人ともダウンするとゲームオーバー
    p1.invulnTimer = 0;
    p2.invulnTimer = 0;
    sim.damagePlayer(p1, 9999);
    sim.damagePlayer(p2, 9999);
    sim.step(1 / 60);
    expect(sim.phase).toBe('gameover');
  });

  it('きんのロザリオは1階層につき1度だけ致死ダメージをHP1で耐える', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 321);
    sim.startExploringFromGacha();
    const p1 = sim.players[0];
    p1.invulnTimer = 0;
    const rosary = ACCESSORY_TEMPLATES.find((a) => a.templateId === 'acc_7')!;
    sim.equipItem(p1, instantiateEquipment(rosary, 'gold', 0));

    sim.damagePlayer(p1, 9999);
    expect(p1.downed).toBe(false);
    expect(p1.hp).toBe(1);

    p1.invulnTimer = 0;
    sim.damagePlayer(p1, 9999);
    expect(p1.downed).toBe(true);
  });
});
