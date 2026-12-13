import { describe, expect, it } from 'vitest';
import {
  ACCESSORY_TEMPLATES,
  ALL_TEMPLATES,
  RARITY_META,
  WEAPON_TEMPLATES,
  calcPlayerStats,
  instantiateEquipment,
  rollAffixes,
  rollItemRarity,
  rollLootForFloor
} from '../src/data/equipment';
import { ENEMY_ARCHETYPES, spawnEnemyByKind, spawnEnemyForFloor } from '../src/data/enemies';
import { rollStartGacha } from '../src/data/gacha';
import { generateDungeon, unpackExploredInto } from '../src/game/dungeonGenerator';
import { createRng } from '../src/game/rng';
import { GameSimulation } from '../src/game/simulation';

describe('Ver 2.0 装備・レアリティ・敵データ', () => {
  it('装備総数が100種以上、敵が26種定義されている', () => {
    expect(ALL_TEMPLATES.length).toBeGreaterThanOrEqual(110);
    expect(ENEMY_ARCHETYPES.length).toBe(26);
  });

  it('6段階レアリティ（N〜伝説）とアフィックス・売値が正しく生成される', () => {
    const tpl = WEAPON_TEMPLATES[0];
    const nItem = instantiateEquipment(tpl, 'N', 'wood', []);
    const legAffixes = rollAffixes('LEGEND', createRng(101));
    const legItem = instantiateEquipment(tpl, 'LEGEND', 'gold', legAffixes);

    expect(RARITY_META.LEGEND.label).toBe('伝説');
    expect(legItem.atkBonus).toBeGreaterThan(nItem.atkBonus);
    expect(legItem.sellPrice).toBeGreaterThan(nItem.sellPrice);
    expect(legItem.affixes.length).toBe(3);
  });

  it('出発ガチャが全12武器カテゴリから有効な初期装備とレアリティを返す', () => {
    const rarities = new Set<string>();
    for (let i = 1; i <= 250; i++) {
      const res = rollStartGacha(createRng(i * 1337), `t_${i}`);
      rarities.add(res.items[0].rarity);
      expect(res.items[0].slot).toBe('weapon');
    }
    expect(rarities.has('N')).toBe(true);
    expect(rarities.has('R')).toBe(true);
    expect(rarities.has('SR')).toBe(true);
    expect(rarities.has('SSR')).toBe(true);
  });

  it('階層進行で敵26種すべてが抽選可能になり、エリート個体は高HP＆高Gになる', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const e = spawnEnemyForFloor(12, 100, 100, createRng(i + 1), 1, false);
      kinds.add(e.kind);
    }
    expect(kinds.size).toBe(26);

    const normal = spawnEnemyForFloor(5, 100, 100, createRng(77), 1, false);
    const elite = spawnEnemyForFloor(5, 100, 100, createRng(77), 1, true);
    expect(elite.isElite).toBe(true);
    expect(elite.maxHp).toBeGreaterThan(normal.maxHp * 1.8);
    expect(elite.goldValue).toBeGreaterThan(normal.goldValue * 2);
  });
});

describe('Ver 2.0 フルオート2武器・ウェーブ・キャンプ・難易度', () => {
  it('全12武器カテゴリのフルオート攻撃＆スキル（メイン＋サブ同時）が動作し、聖杖が味方を回復する', () => {
    const categories = [
      'sword',
      'axe',
      'spear',
      'whip',
      'staff',
      'ice_staff',
      'thunder_staff',
      'holy_staff',
      'bow',
      'claw',
      'orb',
      'bomb'
    ] as const;

    for (const cat of categories) {
      const sim = new GameSimulation(
        [
          { id: 'p1', name: 'P1', colorIndex: 1 },
          { id: 'p2', name: 'P2', colorIndex: 2 }
        ],
        777
      );
      sim.startExploringFromGacha();
      const [p1, p2] = sim.players;
      const tpl = WEAPON_TEMPLATES.find((w) => w.weaponCategory === cat)!;
      const subTpl = WEAPON_TEMPLATES.find((w) => w.weaponCategory === 'orb')!;
      sim.equipItem(p1, instantiateEquipment(tpl, 'SR', 'silver', []), 'mainWeapon');
      sim.equipItem(p1, instantiateEquipment(subTpl, 'R', 'wood', []), 'subWeapon');

      // 近くに敵を配置してオート攻撃・オートスキルを誘発
      const enemy = spawnEnemyForFloor(1, p1.x + 48, p1.y, createRng(10), 2);
      sim.enemies.push(enemy);
      p1.mainAttackTimer = 0;
      p1.mainSkillTimer = 0;
      p1.subAttackTimer = 0;
      p1.subSkillTimer = 0;
      p2.hp = 20;

      for (let i = 0; i < 6; i++) {
        sim.step(1 / 60);
      }

      if (cat === 'holy_staff') {
        expect(p2.hp).toBeGreaterThan(20);
      }
    }
  });

  it('LvUp回復は25%回復（全快しない）で絶妙な緊張感を保つ', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 555);
    sim.startExploringFromGacha();
    const p = sim.players[0];
    p.hp = 10;

    sim.grantExpToAll(p.nextExp + 5);
    expect(p.level).toBe(2);
    expect(p.hp).toBeGreaterThan(10);
    expect(p.hp).toBeLessThan(p.maxHp);
  });

  it('12秒経過で増援ウェーブが発生し、ウェーブ数と敵数が増える', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 444);
    sim.startExploringFromGacha();
    const initialCount = sim.enemies.length;
    expect(sim.waveCount).toBe(1);

    // 12.1秒分進める
    for (let i = 0; i < 12 * 60 + 10; i++) {
      sim.step(1 / 60);
    }
    expect(sim.waveCount).toBe(2);
    expect(sim.enemies.length).toBeGreaterThan(initialCount);
  });

  it('プレイヤーは敵の体をすり抜けられず、敵同士も同座標に重なり続けない', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 611);
    sim.startExploringFromGacha();
    sim.enemies = [];
    const p = sim.players[0];

    // プレイヤーの右隣に大型ゴーレムを配置（攻撃・被弾を外して純粋に衝突を確認）
    const golem = spawnEnemyForFloor(4, p.x + 44, p.y, createRng(1), 1, false);
    golem.kind = 'golem';
    golem.aiType = 'tank';
    golem.radius = 24;
    golem.hp = 99999;
    golem.maxHp = 99999;
    golem.speed = 0;
    const golemStartX = golem.x;
    sim.enemies.push(golem);

    // 右方向へ2秒間押し続けても、ゴーレムの向こう側へすり抜けない
    p.invulnTimer = 999;
    p.mainAttackTimer = 999;
    p.mainSkillTimer = 999;
    sim.setInput('p1', { moveX: 1, moveY: 0, heal: false });
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 60);
    }
    expect(p.x).toBeLessThan(golem.x + golem.radius);
    expect(Math.hypot(p.x - golem.x, p.y - golem.y)).toBeGreaterThanOrEqual(
      p.radius + golem.radius - 2
    );
    expect(golem.x).toBeGreaterThanOrEqual(golemStartX);

    // 敵同士が同座標に重なっていても1ステップで分離し始める
    const e1 = spawnEnemyForFloor(1, p.x + 120, p.y, createRng(2), 1, false);
    const e2 = spawnEnemyForFloor(1, p.x + 120, p.y, createRng(3), 1, false);
    e1.speed = 0;
    e2.speed = 0;
    sim.enemies.push(e1, e2);
    sim.step(1 / 60);
    expect(Math.hypot(e1.x - e2.x, e1.y - e2.y)).toBeGreaterThan(1);
  });

  it('おすすめ最強装備ボタンで5枠へ自動装備され、旧装備はバッグに戻る', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 711);
    sim.startExploringFromGacha();
    const p = sim.players[0];
    p.x = sim.floorData.stairsPoint.x;
    p.y = sim.floorData.stairsPoint.y;
    sim.step(1 / 60);
    expect(sim.phase).toBe('camp');

    const legendSword = instantiateEquipment(WEAPON_TEMPLATES[5], 'LEGEND', 'gold', []);
    const ssrAxe = instantiateEquipment(WEAPON_TEMPLATES[10], 'SSR', 'gold', []);
    p.campBag.push(legendSword, ssrAxe);

    expect(sim.autoEquipBestInCamp('p1')).toBe(true);
    expect(p.equipment.mainWeapon.uid).toBe(legendSword.uid);
    expect(p.equipment.subWeapon?.uid).toBe(ssrAxe.uid);
    expect(p.campBag.some((it) => it.templateId === 'w_sword_1')).toBe(true);
  });

  it('2人プレイ時、どちらか1人が階段を踏んだ瞬間に2人まとめてキャンプへ進む', () => {
    const sim = new GameSimulation(
      [
        { id: 'p1', name: 'P1', colorIndex: 1 },
        { id: 'p2', name: 'P2', colorIndex: 2 }
      ],
      888
    );
    sim.startExploringFromGacha();
    const [p1, p2] = sim.players;

    // p1だけ階段へ（p2はスタート地点に残る）
    p1.x = sim.floorData.stairsPoint.x;
    p1.y = sim.floorData.stairsPoint.y;
    expect(p2.x).not.toBe(p1.x);

    sim.step(1 / 60);
    expect(sim.phase).toBe('camp');
  });

  it('キャンプ：何度でも付け替え直し・メイン/サブ入替・一括売却・自動売却・パッシブ購入が正しく動く', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 123);
    sim.rollGachaForPlayer('p1');
    sim.startExploringFromGacha();

    const p = sim.players[0];
    const initialWeaponUid = p.equipment.mainWeapon.uid;
    p.gold = 500;
    p.pendingChests.push('gold', 'silver');

    p.x = sim.floorData.stairsPoint.x;
    p.y = sim.floorData.stairsPoint.y;
    sim.step(1 / 60);
    expect(sim.phase).toBe('camp');
    expect(p.campBag.length).toBe(2);

    // 新しい武器をバッグに確実に入れて付け替えやり直しテスト
    const extraSword = instantiateEquipment(WEAPON_TEMPLATES[2], 'SSR', 'gold', []);
    p.campBag.push(extraSword);
    const bagLenBefore = p.campBag.length;

    // 1. extraSword をメインに装備 → 旧初期武器がバッグに戻る（個数は変わらない）
    expect(sim.equipFromCampBag('p1', extraSword.uid, 'mainWeapon')).toBe(true);
    expect(p.equipment.mainWeapon.uid).toBe(extraSword.uid);
    expect(p.campBag.some((it) => it.uid === initialWeaponUid)).toBe(true);
    expect(p.campBag.length).toBe(bagLenBefore);

    // 2. 元に戻す（再び初期武器をメインに装備）→ extraSword がバッグに戻る
    expect(sim.equipFromCampBag('p1', initialWeaponUid, 'mainWeapon')).toBe(true);
    expect(p.equipment.mainWeapon.uid).toBe(initialWeaponUid);
    expect(p.campBag.some((it) => it.uid === extraSword.uid)).toBe(true);

    // 3. サブ武器に装備して入替テスト
    expect(sim.equipFromCampBag('p1', extraSword.uid, 'subWeapon')).toBe(true);
    expect(p.equipment.subWeapon?.uid).toBe(extraSword.uid);
    expect(sim.swapWeaponsInCamp('p1')).toBe(true);
    expect(p.equipment.mainWeapon.uid).toBe(extraSword.uid);
    expect(p.equipment.subWeapon?.uid).toBe(initialWeaponUid);

    // 4. パッシブショップ購入でステータス上昇
    const passiveOffer = p.campShop.find((o) => o.kind === 'passive')!;
    const prevStats = calcPlayerStats(p.level, p.equipment, p.passives);
    expect(sim.buyCampShopOffer('p1', passiveOffer.offerId)).toBe(true);
    expect(passiveOffer.purchased).toBe(true);
    expect(Object.values(p.passives).reduce((a, b) => a + b, 0)).toBe(1);
    const nextStats = calcPlayerStats(p.level, p.equipment, p.passives);
    expect(nextStats).not.toEqual(prevStats);

    // 5. 出発時にバッグの未装備品が自動売却されてゴールドになる
    const goldBeforeLeave = p.gold;
    const expectedSold = p.campBag.reduce((s, it) => s + it.sellPrice, 0);
    expect(expectedSold).toBeGreaterThan(0);

    const advanced = sim.setCampReady('p1', true);
    expect(advanced).toBe(true);
    expect(sim.phase).toBe('exploring');
    expect(sim.floor).toBe(2);
    expect(p.gold).toBe(goldBeforeLeave + expectedSold);
    expect(p.campBag.length).toBe(0);
  });

  it('きんのロザリオは1階層1度だけ耐え、2人全滅でgameoverになる', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 321);
    sim.startExploringFromGacha();
    const p1 = sim.players[0];
    p1.invulnTimer = 0;
    const rosary = ACCESSORY_TEMPLATES.find((a) => a.templateId === 'acc_14')!;
    sim.equipItem(p1, instantiateEquipment(rosary, 'LEGEND', 'gold', []));

    sim.damagePlayer(p1, 9999);
    expect(p1.downed).toBe(false);
    expect(p1.hp).toBe(1);

    p1.invulnTimer = 0;
    sim.damagePlayer(p1, 9999);
    expect(p1.downed).toBe(true);
    sim.step(1 / 60);
    expect(sim.phase).toBe('gameover');
  });

  it('レアリティ階層ゲート：B1FではUR・伝説が出ず、B8F以降で解放される', () => {
    for (let i = 1; i <= 100; i++) {
      const r1 = rollItemRarity(1, 'gold', 0, createRng(i * 19));
      expect(['N', 'R', 'SR', 'SSR']).toContain(r1);
    }
    const deepRarities = new Set<string>();
    for (let i = 1; i <= 150; i++) {
      deepRarities.add(rollItemRarity(10, 'gold', 2, createRng(i * 31)));
    }
    expect(deepRarities.has('UR')).toBe(true);
    expect(deepRarities.has('LEGEND')).toBe(true);
  });

  it('2人協力プレイ時は敵HPと攻撃力がソロ時より大幅に強化される', () => {
    const solo = spawnEnemyForFloor(3, 100, 100, createRng(55), 1, false);
    const coop = spawnEnemyForFloor(3, 100, 100, createRng(55), 2, false);
    expect(coop.maxHp).toBeGreaterThan(solo.maxHp * 2.0);
    expect(coop.atk).toBeGreaterThan(solo.atk * 1.25);
  });

  it('rollLootForFloor で階層と運に応じて装備が生成される', () => {
    const loot = rollLootForFloor(6, 'gold', createRng(55), 2);
    expect(loot.sellPrice).toBeGreaterThan(0);
  });
});

describe('Ver 3.0 P2P同期欠損ゼロ・ギミック・リロール', () => {
  it('ホスト60Hz描画・25Hz送信でもゲストの探索マップが1タイルも欠損しない', () => {
    const sim = new GameSimulation(
      [
        { id: 'p1', name: 'P1', colorIndex: 1 },
        { id: 'p2', name: 'P2', colorIndex: 2 }
      ],
      2026
    );
    sim.startExploringFromGacha();
    const guestFloor = generateDungeon(sim.floor, sim.floorData.seed);
    unpackExploredInto(sim.getExploredBits(), guestFloor.explored);

    // p1を歩き回らせつつ、毎フレーム buildLocalSnapshot() を呼び、4フレームごとに consumeNetworkSnapshot() を呼ぶ
    sim.setInput('p1', { moveX: 1, moveY: 0, heal: false });
    for (let frame = 0; frame < 60; frame++) {
      sim.step(1 / 60);
      sim.buildLocalSnapshot(); // 60Hz描画
      if (frame % 4 === 0) {
        const netSnap = sim.consumeNetworkSnapshot(false);
        if (netSnap.exploredDiff) {
          for (const idx of netSnap.exploredDiff) {
            guestFloor.explored[idx] = 1;
          }
        }
      }
    }
    // 最終フレームで残りも受信
    const lastSnap = sim.consumeNetworkSnapshot(false);
    if (lastSnap.exploredDiff) {
      for (const idx of lastSnap.exploredDiff) guestFloor.explored[idx] = 1;
    }

    expect(guestFloor.explored).toEqual(sim.floorData.explored);
    expect(sim.enemies.some((e) => e.isElite)).toBe(true); // 階段部屋ガーディアンが存在
  });

  it('ステージギミック（トゲ床＆癒しの泉）とキャンプショップリロールが動作する', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 3030);
    sim.startExploringFromGacha();
    const p = sim.players[0];

    // 癒しの泉テスト
    sim.floorData.fountains = [{ id: 'f_test', x: p.x, y: p.y, radius: 24, usedBy: [] }];
    p.hp = 20;
    sim.step(1 / 60);
    expect(p.hp).toBeGreaterThan(20);
    expect(sim.floorData.fountains[0].usedBy).toContain('p1');

    // トゲ床アクティブ時のダメージテスト
    p.invulnTimer = 0;
    const hpBeforeTrap = p.hp;
    sim.floorData.traps = [{ id: 't_test', x: p.x, y: p.y, radius: 24, phaseOffset: 3.6, state: 'idle' }];
    sim.tick = 0;
    sim.step(1 / 60);
    expect(p.hp).toBeLessThan(hpBeforeTrap);

    // ショップリロールテスト
    p.x = sim.floorData.stairsPoint.x;
    p.y = sim.floorData.stairsPoint.y;
    sim.step(1 / 60);
    expect(sim.phase).toBe('camp');
    p.gold = 500;
    const firstOfferIds = p.campShop.map((o) => o.offerId);
    expect(sim.rerollCampShop('p1')).toBe(true);
    expect(p.gold).toBeLessThan(500);
    expect(p.campRerollCount).toBe(1);
    expect(p.campShop.map((o) => o.offerId)).not.toEqual(firstOfferIds);
  });
});

describe('Ver 3.1 敵ハード強化・新モンスター12種ギミック', () => {
  it('被弾後の無敵時間が0.32秒に短縮されている', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 4040);
    sim.startExploringFromGacha();
    const p = sim.players[0];
    p.invulnTimer = 0;
    sim.damagePlayer(p, 10);
    expect(p.invulnTimer).toBeCloseTo(0.32, 2);
  });

  it('キングスライム撃破時にスライム3体へ分裂する', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 4141);
    sim.startExploringFromGacha();
    sim.enemies = [];
    const p = sim.players[0];
    const king = spawnEnemyByKind('king_slime', 3, p.x + 40, p.y, createRng(1), 1, false);
    king.hp = 1;
    sim.enemies.push(king);
    p.mainAttackTimer = 0;

    sim.step(1 / 60);
    expect(sim.enemies.filter((e) => e.kind === 'slime').length).toBe(3);
  });

  it('きめんどうしが周囲の傷ついた敵を回復し、ブリザードマン氷エリアがプレイヤーを鈍足化する', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 4242);
    sim.startExploringFromGacha();
    sim.enemies = [];
    const p = sim.players[0];

    const injured = spawnEnemyByKind('goblin', 3, p.x + 250, p.y, createRng(2), 1, false);
    injured.hp = 10;
    const shaman = spawnEnemyByKind('shaman', 3, p.x + 280, p.y, createRng(3), 1, false);
    shaman.actionTimer = 0;
    sim.enemies.push(injured, shaman);

    sim.step(1 / 60);
    expect(injured.hp).toBeGreaterThan(10);

    // ブリザードマンの氷結エリア
    sim.enemies = [];
    const bliz = spawnEnemyByKind('blizzard_man', 5, p.x + 120, p.y, createRng(4), 1, false);
    bliz.actionTimer = 0;
    sim.enemies.push(bliz);
    sim.step(1 / 60);
    expect(sim.hazards.some((h) => h.kind === 'ice')).toBe(true);

    // 氷エリアの真上にプレイヤーを置くと鈍足になる
    p.x = bliz.x;
    p.y = bliz.y;
    p.invulnTimer = 0;
    for (let i = 0; i < 25; i++) sim.step(1 / 60);
    expect(p.slowTimer).toBeGreaterThan(0);
  });

  it('アークデーモンが足元爆発予兆(GroundTelegraph)を生成し起爆する', () => {
    const sim = new GameSimulation([{ id: 'p1', name: 'P1', colorIndex: 1 }], 4343);
    sim.startExploringFromGacha();
    sim.enemies = [];
    const p = sim.players[0];
    p.invulnTimer = 0;

    const arch = spawnEnemyByKind('archdemon', 9, p.x + 180, p.y, createRng(5), 1, false);
    arch.actionTimer = 0;
    sim.enemies.push(arch);

    sim.step(1 / 60);
    expect(sim.groundTelegraphs.length).toBe(1);

    const hpBefore = p.hp;
    // 1.2秒進めて爆発させる
    for (let i = 0; i < 75; i++) sim.step(1 / 60);
    expect(sim.groundTelegraphs.length).toBe(0);
    expect(p.hp).toBeLessThan(hpBefore);
  });
});
