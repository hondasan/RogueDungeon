import type {
  AffixKind,
  ChestRarity,
  ComputedStats,
  EquipSlot,
  EquipmentAffix,
  EquipmentItem,
  ItemRarity,
  PlayerEquipment,
  WeaponCategory
} from '../game/types';
import type { Rng } from '../game/rng';

export interface RarityMeta {
  id: ItemRarity;
  label: string;
  cssClass: string;
  color: string;
  statMul: number;
  sellMul: number;
  minAffix: number;
  maxAffix: number;
}

export const RARITY_META: Record<ItemRarity, RarityMeta> = {
  N: {
    id: 'N',
    label: 'N',
    cssClass: 'rarity-N',
    color: '#cbd5e1',
    statMul: 1.0,
    sellMul: 1.0,
    minAffix: 0,
    maxAffix: 0
  },
  R: {
    id: 'R',
    label: 'R',
    cssClass: 'rarity-R',
    color: '#60a5fa',
    statMul: 1.18,
    sellMul: 1.6,
    minAffix: 0,
    maxAffix: 1
  },
  SR: {
    id: 'SR',
    label: 'SR',
    cssClass: 'rarity-SR',
    color: '#c084fc',
    statMul: 1.4,
    sellMul: 2.5,
    minAffix: 1,
    maxAffix: 1
  },
  SSR: {
    id: 'SSR',
    label: 'SSR',
    cssClass: 'rarity-SSR',
    color: '#facc15',
    statMul: 1.7,
    sellMul: 3.8,
    minAffix: 2,
    maxAffix: 2
  },
  UR: {
    id: 'UR',
    label: 'UR',
    cssClass: 'rarity-UR',
    color: '#38bdf8',
    statMul: 2.05,
    sellMul: 5.5,
    minAffix: 2,
    maxAffix: 3
  },
  LEGEND: {
    id: 'LEGEND',
    label: '伝説',
    cssClass: 'rarity-LEGEND',
    color: '#fb7185',
    statMul: 2.5,
    sellMul: 8.5,
    minAffix: 3,
    maxAffix: 3
  }
};

export interface EquipmentTemplate {
  templateId: string;
  name: string;
  slot: EquipSlot;
  tier: number;
  icon: string;
  weaponCategory?: WeaponCategory;
  skillName?: string;
  skillDesc?: string;
  skillCooldown?: number;
  attackCooldown?: number;
  attackRange?: number;
  atkBonus: number;
  defBonus: number;
  hpBonus: number;
  spdBonus: number;
  critBonus: number;
  cdReduction: number;
  hpRegen: number;
  reviveOnce?: boolean;
  description: string;
}

export const WEAPON_CATEGORY_META: Record<
  WeaponCategory,
  { label: string; icon: string; attackCooldown: number; attackRange: number; skillCooldown: number }
> = {
  sword: { label: '剣', icon: 'icon_sword.png', attackCooldown: 0.42, attackRange: 96, skillCooldown: 4.4 },
  axe: { label: '斧・大槌', icon: 'icon_axe.png', attackCooldown: 0.62, attackRange: 102, skillCooldown: 5.2 },
  spear: { label: '槍', icon: 'icon_spear.png', attackCooldown: 0.46, attackRange: 162, skillCooldown: 4.6 },
  whip: { label: 'ムチ', icon: 'icon_whip.png', attackCooldown: 0.48, attackRange: 132, skillCooldown: 4.8 },
  staff: { label: '炎の杖', icon: 'icon_staff.png', attackCooldown: 0.56, attackRange: 270, skillCooldown: 5.4 },
  ice_staff: { label: '氷の杖', icon: 'icon_ice_staff.png', attackCooldown: 0.58, attackRange: 280, skillCooldown: 5.8 },
  thunder_staff: { label: '雷の杖', icon: 'icon_thunder_staff.png', attackCooldown: 0.74, attackRange: 270, skillCooldown: 6.4 },
  holy_staff: { label: '聖なる杖', icon: 'icon_holy_staff.png', attackCooldown: 0.58, attackRange: 250, skillCooldown: 9.0 },
  bow: { label: '弓・ブーメラン', icon: 'icon_bow.png', attackCooldown: 0.42, attackRange: 300, skillCooldown: 5.2 },
  claw: { label: 'ツメ・短剣', icon: 'icon_claw.png', attackCooldown: 0.27, attackRange: 80, skillCooldown: 4.0 },
  orb: { label: '魔導オーブ', icon: 'icon_orb.png', attackCooldown: 0.46, attackRange: 120, skillCooldown: 7.4 },
  bomb: { label: '爆弾・投擲', icon: 'icon_bomb.png', attackCooldown: 0.82, attackRange: 250, skillCooldown: 6.4 }
};

function w(
  templateId: string,
  name: string,
  cat: WeaponCategory,
  tier: number,
  atkBonus: number,
  skillName: string,
  skillDesc: string,
  extra: Partial<EquipmentTemplate> = {}
): EquipmentTemplate {
  const meta = WEAPON_CATEGORY_META[cat];
  const isMelee =
    cat === 'sword' || cat === 'axe' || cat === 'spear' || cat === 'whip' || cat === 'claw';
  return {
    templateId,
    name,
    slot: 'weapon',
    tier,
    icon: meta.icon,
    weaponCategory: cat,
    skillName,
    skillDesc,
    skillCooldown: extra.skillCooldown ?? meta.skillCooldown,
    attackCooldown: extra.attackCooldown ?? meta.attackCooldown,
    attackRange: extra.attackRange ?? meta.attackRange,
    atkBonus: isMelee ? Math.round(atkBonus * 1.15) : atkBonus,
    defBonus: extra.defBonus ?? 0,
    hpBonus: extra.hpBonus ?? 0,
    spdBonus: extra.spdBonus ?? 0,
    critBonus: extra.critBonus ?? (cat === 'claw' ? 0.12 : 0.04),
    cdReduction: extra.cdReduction ?? 0,
    hpRegen: extra.hpRegen ?? 0,
    description: `${meta.label}｜自動スキル「${skillName}」：${skillDesc}`
  };
}

export const WEAPON_TEMPLATES: EquipmentTemplate[] = [
  // 1. 剣 (6)
  w('w_sword_1', 'ひのきのぼう', 'sword', 1, 5, '回転斬り', '周囲360度をまとめて斬り払う'),
  w('w_sword_2', 'どうのつるぎ', 'sword', 2, 10, '回転斬り', '周囲360度をまとめて斬り払う'),
  w('w_sword_3', 'てつのつるぎ', 'sword', 3, 17, '回転斬り', '広い周囲斬撃＋吹き飛ばし'),
  w('w_sword_4', 'はがねのつるぎ', 'sword', 4, 26, 'はやぶさ回転斬り', '鋭い360度斬撃で高威力', { critBonus: 0.08 }),
  w('w_sword_5', 'ほのおのつるぎ', 'sword', 5, 38, 'かえん斬り', '炎の渦で周囲を焼き払う', { critBonus: 0.1 }),
  w('w_sword_6', 'ロトのつるぎ', 'sword', 6, 54, 'ギガスラッシュ', '伝説の輝きで周囲を一掃する', { critBonus: 0.14, hpBonus: 20 }),

  // 2. 斧・大槌 (6)
  w('w_axe_1', 'こんぼう', 'axe', 1, 7, '大地割り', '範囲衝撃波＋しばらくスタン'),
  w('w_axe_2', 'おおかなづち', 'axe', 2, 13, '大地割り', '範囲衝撃波＋しばらくスタン'),
  w('w_axe_3', 'てつのオノ', 'axe', 3, 22, 'かぶと割り', '広範囲重撃＋敵を大きくスタン'),
  w('w_axe_4', 'バトルアックス', 'axe', 4, 33, '烈風大地割り', '強烈な衝撃波で敵を粉砕＆スタン'),
  w('w_axe_5', 'まじんのオノ', 'axe', 5, 48, 'まじん斬り', '圧倒的破壊力＋高会心重撃', { critBonus: 0.14 }),
  w('w_axe_6', 'はおうのオノ', 'axe', 6, 66, '覇王の衝撃', '大地を揺るがす超火力範囲攻撃', { critBonus: 0.16, hpBonus: 25 }),

  // 3. 槍 (6)
  w('w_spear_1', 'たけやり', 'spear', 1, 6, 'さみだれ突き', '前方直線を3連貫通突き'),
  w('w_spear_2', 'てつのやり', 'spear', 2, 11, 'さみだれ突き', '前方直線を3連貫通突き'),
  w('w_spear_3', 'ロングスピア', 'spear', 3, 18, '一閃突き', '長射程の高威力貫通突き'),
  w('w_spear_4', 'パルチザン', 'spear', 4, 28, '疾風さみだれ', '広い直線範囲を高速連撃'),
  w('w_spear_5', 'ほのおのやり', 'spear', 5, 40, '烈火突き', '炎を纏った超貫通ラッシュ', { critBonus: 0.1 }),
  w('w_spear_6', 'えいゆうのやり', 'spear', 6, 56, 'ジゴスパーク', '英雄の連続貫通撃で敵列を貫く', { critBonus: 0.12, hpBonus: 18 }),

  // 4. ムチ (6)
  w('w_whip_1', 'かわのムチ', 'whip', 1, 5, '双竜打ち', '超広角2連続なぎ払い'),
  w('w_whip_2', 'いばらのムチ', 'whip', 2, 10, '双竜打ち', '超広角2連続なぎ払い'),
  w('w_whip_3', 'チェインクロス', 'whip', 3, 17, '愛のムチ嵐', '前方半円をまとめて薙ぎ払う'),
  w('w_whip_4', 'モーニングスター', 'whip', 4, 26, '極・双竜打ち', '広範囲2連打で群れを制圧'),
  w('w_whip_5', 'あくまのムチ', 'whip', 5, 38, '地獄の鞭撃', '広範囲大ダメージ＋ノックバック', { critBonus: 0.08 }),
  w('w_whip_6', 'グリンガムのムチ', 'whip', 6, 53, '真・双竜打ち', '画面を覆う神速の連続鞭撃', { spdBonus: 0.08 }),

  // 5. 炎の杖 (6)
  w('w_staff_1', 'みならいのつえ', 'staff', 1, 6, 'ファイアボール', '着弾で爆発する火球を放つ'),
  w('w_staff_2', 'まどうしのつえ', 'staff', 2, 11, 'メラミ爆発', '大きな火球で周囲を巻き込む'),
  w('w_staff_3', 'ほのおのつえ', 'staff', 3, 18, 'ベギラマ爆炎', '高火力の炎魔法で敵集団を焼く'),
  w('w_staff_4', 'まぐまのつえ', 'staff', 4, 27, 'メラゾーマ', '特大爆炎で密集地帯を一掃'),
  w('w_staff_5', 'イオナのつえ', 'staff', 5, 39, 'イオナズン', '広範囲大爆発魔法を発動', { cdReduction: 0.08 }),
  w('w_staff_6', 'だいけんじゃのつえ', 'staff', 6, 55, 'メドローア', '究極消滅魔法の超爆発', { cdReduction: 0.14 }),

  // 6. 氷の杖 (6)
  w('w_ice_1', 'つららのつえ', 'ice_staff', 1, 5, 'ヒャダルコ', '範囲氷結＋敵を鈍足化'),
  w('w_ice_2', 'こおりのつえ', 'ice_staff', 2, 10, 'ヒャダルコ', '貫通氷弾＋周囲を凍らせる'),
  w('w_ice_3', 'ふぶきのつえ', 'ice_staff', 3, 16, 'ブリザード', '広範囲の吹雪で敵を鈍足化'),
  w('w_ice_4', 'ひょうがのつえ', 'ice_staff', 4, 25, 'マヒャド', '大範囲氷爆発で足を止める'),
  w('w_ice_5', 'オーロラのつえ', 'ice_staff', 5, 36, '極寒マヒャド', '広大な氷結地獄を展開', { cdReduction: 0.08 }),
  w('w_ice_6', 'ぜったいれいどのつえ', 'ice_staff', 6, 51, '絶対零度', '周囲全てを凍てつかせる大魔法', { cdReduction: 0.12 }),

  // 7. 雷の杖 (6)
  w('w_thun_1', 'スパークワンド', 'thunder_staff', 1, 6, 'ライデイン', '複数体へ連鎖する落雷'),
  w('w_thun_2', 'いなずまのつえ', 'thunder_staff', 2, 11, 'ライデイン', '最大4体へ連鎖落雷'),
  w('w_thun_3', 'いかずちのつえ', 'thunder_staff', 3, 18, 'ジゴデイン', '高速連鎖落雷で群れを貫く'),
  w('w_thun_4', 'らいじんのつえ', 'thunder_staff', 4, 27, 'ギガデイン', 'ランダム5体へ大落雷'),
  w('w_thun_5', 'てんらいのつえ', 'thunder_staff', 5, 39, '天雷召還', '高火力チェイン落雷の嵐', { critBonus: 0.08 }),
  w('w_thun_6', 'おうじゃのらいじょう', 'thunder_staff', 6, 55, '神鳴りギガデイン', '怒涛の連続落雷で一網打尽', { cdReduction: 0.12 }),

  // 8. 聖なる杖 (6)
  w('w_holy_1', 'いのりのつえ', 'holy_staff', 1, 5, 'ヒールエリア', '味方のHP35%回復＋守りUP'),
  w('w_holy_2', 'せいなるつえ', 'holy_staff', 2, 10, 'ベホマラーの光', '味方HP40%回復＋5秒防御UP', { hpBonus: 10 }),
  w('w_holy_3', 'しゅくふくのつえ', 'holy_staff', 3, 16, '祝福の祈り', '味方を癒し守備力を高める', { hpBonus: 18 }),
  w('w_holy_4', 'ひかりのつえ', 'holy_staff', 4, 24, '光の聖域', '大回復＋守りの結界展開', { hpBonus: 26, hpRegen: 1.5 }),
  w('w_holy_5', 'たいようのつえ', 'holy_staff', 5, 35, '太陽の奇跡', 'HP50%回復＋強固な防御バフ', { hpBonus: 35, hpRegen: 2.5 }),
  w('w_holy_6', 'てんしのつえ', 'holy_staff', 6, 48, '女神の祝福', '大聖域で仲間を不死身級に癒す', { hpBonus: 45, hpRegen: 3.5, cdReduction: 0.1 }),

  // 9. 弓・ブーメラン (6)
  w('w_bow_1', 'ショートボウ', 'bow', 1, 5, 'マルチショット', '5本の矢を扇状に連射'),
  w('w_bow_2', 'ブーメラン', 'bow', 2, 10, 'クロス投げ', '往復貫通ブーメランを5方向発射'),
  w('w_bow_3', 'ハンターボウ', 'bow', 3, 16, 'マルチショット', '鋭い矢を広範囲に一斉発射', { spdBonus: 0.05 }),
  w('w_bow_4', 'やいばのブーメラン', 'bow', 4, 25, 'メッタ投げ', '貫通刃を5方向へ高速乱射', { spdBonus: 0.08 }),
  w('w_bow_5', 'ほのおのブーメラン', 'bow', 5, 36, '灼熱乱舞', '燃える往復貫通刃で群れを一掃', { spdBonus: 0.1 }),
  w('w_bow_6', 'しんぴのゆみ', 'bow', 6, 51, 'シャイニングアロー', '無数の光矢を浴びせる連射の極み', { spdBonus: 0.14, critBonus: 0.1 }),

  // 10. ツメ・短剣 (6)
  w('w_claw_1', 'くだものナイフ', 'claw', 1, 4, '疾風連撃', '高速連撃＋高会心ダメージ'),
  w('w_claw_2', 'てつのツメ', 'claw', 2, 8, '疾風連撃', '素早い連続爪撃'),
  w('w_claw_3', 'はやてのツメ', 'claw', 3, 14, 'タイガークロー', '目にも止まらぬ連続爪撃', { spdBonus: 0.08, critBonus: 0.16 }),
  w('w_claw_4', 'ドラゴンクロー', 'claw', 4, 21, 'ドラゴンラッシュ', '超高回転の連続会心撃', { spdBonus: 0.12, critBonus: 0.2 }),
  w('w_claw_5', 'まじゅうのツメ', 'claw', 5, 31, 'ばくれつけん', '怒涛の連続ラッシュ', { spdBonus: 0.16, critBonus: 0.24 }),
  w('w_claw_6', 'しんりゅうのツメ', 'claw', 6, 44, '神龍連牙', '超高確率会心連撃の嵐', { spdBonus: 0.2, critBonus: 0.28 }),

  // 11. 魔導オーブ (6)
  w('w_orb_1', 'まほうのたま', 'orb', 1, 5, 'オーブバースト', '周囲を回るオーブ増加＆高速化'),
  w('w_orb_2', 'ほのおのオーブ', 'orb', 2, 9, 'オーブバースト', '公転オーブが敵を連続粉砕'),
  w('w_orb_3', 'せいれいのオーブ', 'orb', 3, 15, 'サテライト嵐', 'オーブ倍増で鉄壁の回転バリア'),
  w('w_orb_4', 'せいなるオーブ', 'orb', 4, 23, 'ホーリーリング', '広範囲を護る高威力オーブ群'),
  w('w_orb_5', 'プラネットオーブ', 'orb', 5, 33, 'メテオ軌道', '猛スピードの衛星群で寄せ付けない', { spdBonus: 0.08 }),
  w('w_orb_6', 'てんくうのオーブ', 'orb', 6, 47, 'ギャラクシー', '無数の神聖オーブが周囲を蹂躙', { cdReduction: 0.12 }),

  // 12. 爆弾・投擲 (6)
  w('w_bomb_1', 'ばくだんいし', 'bomb', 1, 8, 'クラスターボム', '周囲に4発の爆弾＋炎上床'),
  w('w_bomb_2', 'おおいわボム', 'bomb', 2, 14, 'クラスターボム', '爆発＋継続炎上ダメージ床生成'),
  w('w_bomb_3', 'かえんビン', 'bomb', 3, 23, '火炎地獄', '広範囲爆撃で敵の進路を焼く'),
  w('w_bomb_4', 'バクレツだま', 'bomb', 4, 34, '大爆発乱舞', '連続爆撃で押し寄せる群れを粉砕'),
  w('w_bomb_5', 'ギガボム', 'bomb', 5, 49, 'メガンテ級投擲', '特大範囲爆発＋強烈な炎上床'),
  w('w_bomb_6', 'メガトンボム', 'bomb', 6, 68, 'アルマゲドン', '画面を揺るがす超火力絨毯爆撃', { hpBonus: 20 })
];

function ar(
  templateId: string,
  name: string,
  tier: number,
  defBonus: number,
  hpBonus: number,
  desc: string,
  extra: Partial<EquipmentTemplate> = {}
): EquipmentTemplate {
  return {
    templateId,
    name,
    slot: 'armor',
    tier,
    icon: 'icon_armor.png',
    atkBonus: extra.atkBonus ?? 0,
    defBonus,
    hpBonus,
    spdBonus: extra.spdBonus ?? 0,
    critBonus: extra.critBonus ?? 0,
    cdReduction: extra.cdReduction ?? 0,
    hpRegen: extra.hpRegen ?? 0,
    description: desc
  };
}

export const ARMOR_TEMPLATES: EquipmentTemplate[] = [
  ar('a_1', 'ぬののふく', 1, 2, 10, '旅の基本の服'),
  ar('a_2', 'たびびとのふく', 1, 4, 16, '動きやすい旅装束（速度+4%）', { spdBonus: 0.04 }),
  ar('a_3', 'かわのよろい', 2, 7, 26, 'なめし革の丈夫な鎧'),
  ar('a_4', 'みかわしのふく', 2, 6, 22, '軽やかで動きやすい服（速度+9%）', { spdBonus: 0.09 }),
  ar('a_5', 'くさりかたびら', 3, 12, 42, '鎖を編み込んだ硬い防具'),
  ar('a_6', 'せいどうのよろい', 3, 15, 52, 'しっかりした青銅製の鎧'),
  ar('a_7', 'てつのよろい', 4, 20, 68, '重厚な鉄板が敵の攻撃を弾く'),
  ar('a_8', 'まどうしのローブ', 4, 14, 58, 'スキル回転が上がる魔導衣', { atkBonus: 5, cdReduction: 0.14 }),
  ar('a_9', 'はがねのよろい', 5, 27, 92, '鍛え上げられた鋼の鎧'),
  ar('a_10', 'まほうのよろい', 5, 25, 88, '魔力を宿しスキル回転UP', { atkBonus: 6, cdReduction: 0.18, spdBonus: 0.05 }),
  ar('a_11', 'ほのおのよろい', 6, 35, 118, '炎の力で攻撃力も上がる鎧', { atkBonus: 10 }),
  ar('a_12', 'ドラゴンメイル', 6, 40, 130, '竜鱗の攻防一体の名鎧', { atkBonus: 9, critBonus: 0.06, cdReduction: 0.1 }),
  ar('a_13', 'しんぴのよろい', 7, 48, 160, '着ているだけでHP自動回復', { atkBonus: 6, spdBonus: 0.08, cdReduction: 0.14, hpRegen: 4 }),
  ar('a_14', 'ロトのよろい', 7, 56, 185, '伝説の勇者を護りし至高の鎧', { atkBonus: 12, spdBonus: 0.08, cdReduction: 0.16, hpRegen: 3 })
];

function sh(
  templateId: string,
  name: string,
  tier: number,
  defBonus: number,
  hpBonus: number,
  desc: string,
  extra: Partial<EquipmentTemplate> = {}
): EquipmentTemplate {
  return {
    templateId,
    name,
    slot: 'shield',
    tier,
    icon: 'icon_shield.png',
    atkBonus: extra.atkBonus ?? 0,
    defBonus,
    hpBonus,
    spdBonus: extra.spdBonus ?? 0,
    critBonus: extra.critBonus ?? 0,
    cdReduction: extra.cdReduction ?? 0,
    hpRegen: extra.hpRegen ?? 0,
    description: desc
  };
}

export const SHIELD_TEMPLATES: EquipmentTemplate[] = [
  sh('s_1', 'おなべのふた', 1, 2, 6, '台所生まれの盾'),
  sh('s_2', 'かわのたて', 1, 4, 12, '軽くて扱いやすい革盾'),
  sh('s_3', 'きのたて', 2, 6, 18, '厚板でしっかり防ぐ木盾'),
  sh('s_4', 'うろこのたて', 2, 9, 25, '魔物のウロコで補強された盾'),
  sh('s_5', 'てつのたて', 3, 14, 38, '王道で頼れる鉄の丸盾'),
  sh('s_6', 'はがねのたて', 4, 20, 52, '強固な鋼鉄製シールド'),
  sh('s_7', 'まほうのたて', 4, 22, 58, '魔力でスキル回転もUP', { atkBonus: 4, cdReduction: 0.1 }),
  sh('s_8', 'ほのおのたて', 5, 28, 72, '闘志を燃やす紅蓮の大盾', { atkBonus: 6 }),
  sh('s_9', 'ドラゴンシールド', 5, 32, 82, '竜紋章の堅牢な盾', { atkBonus: 5, cdReduction: 0.1 }),
  sh('s_10', 'ちからのたて', 6, 36, 98, '少しずつHPが回復する聖盾', { hpRegen: 2.2 }),
  sh('s_11', 'みかがみのたて', 6, 42, 110, '呪文を弾く伝説の鏡盾', { atkBonus: 8, spdBonus: 0.05, critBonus: 0.05, cdReduction: 0.14 }),
  sh('s_12', 'ゆうしゃのたて', 7, 52, 140, 'すべてを受け止める究極の盾', { atkBonus: 10, hpRegen: 2.5, cdReduction: 0.15 })
];

function ac(
  templateId: string,
  name: string,
  tier: number,
  desc: string,
  extra: Partial<EquipmentTemplate>
): EquipmentTemplate {
  return {
    templateId,
    name,
    slot: 'accessory',
    tier,
    icon: 'icon_accessory.png',
    atkBonus: extra.atkBonus ?? 0,
    defBonus: extra.defBonus ?? 0,
    hpBonus: extra.hpBonus ?? 0,
    spdBonus: extra.spdBonus ?? 0,
    critBonus: extra.critBonus ?? 0,
    cdReduction: extra.cdReduction ?? 0,
    hpRegen: extra.hpRegen ?? 0,
    reviveOnce: extra.reviveOnce,
    description: desc
  };
}

export const ACCESSORY_TEMPLATES: EquipmentTemplate[] = [
  ac('acc_1', 'ちからのゆびわ', 1, 'こうげき力を高める指輪', { atkBonus: 6, critBonus: 0.02 }),
  ac('acc_2', 'まもりのルビー', 1, '守備とHPを高める赤い宝石', { defBonus: 7, hpBonus: 16 }),
  ac('acc_3', 'はやてのリング', 1, '移動＆攻撃速度が上がる指輪', { spdBonus: 0.12 }),
  ac('acc_4', 'いのちのゆびわ', 2, '最大HPが大きく増え自動微回復', { defBonus: 3, hpBonus: 48, hpRegen: 1.2 }),
  ac('acc_5', 'ごうけつのうでわ', 3, '攻撃力が大きく跳ね上がる腕輪', { atkBonus: 14, critBonus: 0.04 }),
  ac('acc_6', 'かいしんのゆびわ', 3, '会心の一撃が出やすくなる', { atkBonus: 5, spdBonus: 0.05, critBonus: 0.22 }),
  ac('acc_7', 'まどうのくびかざり', 3, 'スキル回転を大きく早める首飾り', { atkBonus: 6, cdReduction: 0.2 }),
  ac('acc_8', 'ほしふるうでわ', 4, '移動と攻撃速度が劇的にアップ', { atkBonus: 5, defBonus: 3, hpBonus: 20, spdBonus: 0.26, critBonus: 0.08, cdReduction: 0.14 }),
  ac('acc_9', 'いやしのうでわ', 4, '毎秒HPを癒し続ける生命の腕輪', { defBonus: 6, hpBonus: 52, cdReduction: 0.1, hpRegen: 3.8 }),
  ac('acc_10', 'りゅうのおまもり', 5, '攻守バランス最高峰の護符', { atkBonus: 12, defBonus: 14, hpBonus: 60 }),
  ac('acc_11', 'ヴァンパイアリング', 5, '高い攻撃力とHP回復を併せ持つ', { atkBonus: 14, critBonus: 0.1, hpRegen: 2.5 }),
  ac('acc_12', 'おおがねのゆびわ', 5, '全能力が高水準でまとまる財宝', { atkBonus: 10, defBonus: 10, hpBonus: 40, spdBonus: 0.12 }),
  ac('acc_13', 'めがみのゆびわ', 6, 'スキル回転と生命力が極限まで高まる', { atkBonus: 12, defBonus: 12, hpBonus: 80, cdReduction: 0.22, hpRegen: 4.0 }),
  ac('acc_14', 'きんのロザリオ', 6, '各階で1度だけ致死ダメージをHP1で耐える！', { atkBonus: 8, defBonus: 10, hpBonus: 65, spdBonus: 0.08, critBonus: 0.08, cdReduction: 0.12, hpRegen: 1.5, reviveOnce: true })
];

export const ALL_TEMPLATES: EquipmentTemplate[] = [
  ...WEAPON_TEMPLATES,
  ...ARMOR_TEMPLATES,
  ...SHIELD_TEMPLATES,
  ...ACCESSORY_TEMPLATES
];

const AFFIX_POOL: Array<{ kind: AffixKind; label: string; min: number; max: number; format: (v: number) => string }> = [
  { kind: 'lifesteal', label: 'HP吸収', min: 2, max: 6, format: (v) => `攻撃時HP吸収 +${v}%` },
  { kind: 'range', label: '攻撃範囲', min: 10, max: 26, format: (v) => `攻撃範囲 +${v}%` },
  { kind: 'cd', label: 'スキル回転', min: 8, max: 20, format: (v) => `スキル回転 +${v}%` },
  { kind: 'extra_proj', label: '追加弾/追撃', min: 1, max: 1, format: (v) => `追加弾/衝撃波 +${v}` },
  { kind: 'crit', label: '会心率', min: 6, max: 16, format: (v) => `会心率 +${v}%` },
  { kind: 'crit_dmg', label: '会心威力', min: 20, max: 50, format: (v) => `会心ダメージ +${v}%` },
  { kind: 'dmg_reduce', label: '被ダメ軽減', min: 6, max: 16, format: (v) => `被ダメージ -${v}%` },
  { kind: 'move_spd', label: '移動速度', min: 6, max: 16, format: (v) => `移動速度 +${v}%` },
  { kind: 'gold_bonus', label: '獲得ゴールド', min: 15, max: 40, format: (v) => `獲得G +${v}%` },
  { kind: 'exp_bonus', label: '獲得EXP', min: 12, max: 35, format: (v) => `獲得EXP +${v}%` }
];

let uidCounter = 1;

/**
 * Ver 3.0 階層ゲート付きレアリティ排出カーブ
 * - B1〜2F: N/R中心（UR・伝説なし、SSRごく稀）
 * - B3〜4F: UR解放（低確率）
 * - B5〜7F: 伝説解放（ごく稀）
 * - B8F〜: 本格ハクスラ帯
 */
export function rollItemRarity(
  floor: number,
  chestSource: ChestRarity,
  luckLevel: number,
  rng: Rng
): ItemRarity {
  const luckShift = luckLevel * 0.03;
  const chestShift = chestSource === 'gold' ? 0.24 : chestSource === 'silver' ? 0.11 : 0;
  const r = Math.min(0.999, rng.next() + luckShift + chestShift);

  if (floor <= 2) {
    if (r >= 0.94) return 'SSR';
    if (r >= 0.78) return 'SR';
    if (r >= 0.44) return 'R';
    return 'N';
  }
  if (floor <= 4) {
    if (r >= 0.96) return 'UR';
    if (r >= 0.85) return 'SSR';
    if (r >= 0.63) return 'SR';
    if (r >= 0.31) return 'R';
    return 'N';
  }
  if (floor <= 7) {
    if (r >= 0.97) return 'LEGEND';
    if (r >= 0.89) return 'UR';
    if (r >= 0.72) return 'SSR';
    if (r >= 0.46) return 'SR';
    if (r >= 0.2) return 'R';
    return 'N';
  }
  const deepBonus = Math.min(0.08, (floor - 7) * 0.012);
  if (r >= 0.94 - deepBonus) return 'LEGEND';
  if (r >= 0.78 - deepBonus) return 'UR';
  if (r >= 0.56) return 'SSR';
  if (r >= 0.3) return 'SR';
  if (r >= 0.12) return 'R';
  return 'N';
}

export function rollAffixes(rarity: ItemRarity, rng: Rng): EquipmentAffix[] {
  const meta = RARITY_META[rarity];
  if (meta.maxAffix === 0) return [];
  const count = rng.int(meta.minAffix, meta.maxAffix);
  if (count <= 0) return [];

  const pool = [...AFFIX_POOL];
  const result: EquipmentAffix[] = [];
  const isHigh = rarity === 'UR' || rarity === 'LEGEND';

  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = rng.int(0, pool.length - 1);
    const spec = pool.splice(idx, 1)[0];
    const lo = isHigh ? Math.ceil((spec.min + spec.max) / 2) : spec.min;
    const val = spec.min === spec.max ? spec.min : rng.int(lo, spec.max);
    result.push({
      kind: spec.kind,
      label: spec.format(val),
      value: val
    });
  }
  return result;
}

export function instantiateEquipment(
  template: EquipmentTemplate,
  rarity: ItemRarity = 'N',
  chestSource: ChestRarity = 'wood',
  affixes: EquipmentAffix[] = [],
  customUid?: string
): EquipmentItem {
  const meta = RARITY_META[rarity];
  const scale = (v: number) => (v > 0 ? Math.max(1, Math.round(v * meta.statMul)) : 0);
  const sellPrice = Math.round((14 + template.tier * 9) * meta.sellMul);

  return {
    uid: customUid ?? `eq_${uidCounter++}_${template.templateId}`,
    templateId: template.templateId,
    name: template.name,
    slot: template.slot,
    tier: template.tier,
    rarity,
    chestSource,
    icon: template.icon,
    weaponCategory: template.weaponCategory,
    skillName: template.skillName,
    skillDesc: template.skillDesc,
    skillCooldown: template.skillCooldown,
    attackCooldown: template.attackCooldown,
    attackRange: template.attackRange,
    atkBonus: scale(template.atkBonus),
    defBonus: scale(template.defBonus),
    hpBonus: scale(template.hpBonus),
    spdBonus: Number((template.spdBonus * (1 + (meta.statMul - 1) * 0.45)).toFixed(2)),
    critBonus: Number((template.critBonus + (meta.statMul - 1) * 0.04).toFixed(2)),
    cdReduction: Math.min(0.38, Number((template.cdReduction * (1 + (meta.statMul - 1) * 0.35)).toFixed(2))),
    hpRegen: Number((template.hpRegen * meta.statMul).toFixed(1)),
    reviveOnce: template.reviveOnce,
    affixes,
    sellPrice,
    description: template.description
  };
}

export function rollLootForFloor(
  floor: number,
  chestSource: ChestRarity,
  rng: Rng,
  luckLevel = 0,
  uidHint?: string
): EquipmentItem {
  const slotRoll = rng.next();
  let pool: EquipmentTemplate[];
  if (slotRoll < 0.46) pool = WEAPON_TEMPLATES;
  else if (slotRoll < 0.68) pool = ARMOR_TEMPLATES;
  else if (slotRoll < 0.86) pool = SHIELD_TEMPLATES;
  else pool = ACCESSORY_TEMPLATES;

  const maxTier = Math.max(...pool.map((t) => t.tier));
  let baseTier = Math.min(maxTier, 1 + Math.floor((floor - 1) / 2.2));
  if (chestSource === 'silver') baseTier = Math.min(maxTier, baseTier + (rng.chance(0.5) ? 1 : 0));
  if (chestSource === 'gold') baseTier = Math.min(maxTier, baseTier + (rng.chance(0.7) ? 2 : 1));

  const candidates = pool.filter((t) => Math.abs(t.tier - baseTier) <= 1);
  const chosen = rng.pick(candidates.length > 0 ? candidates : pool);
  const rarity = rollItemRarity(floor, chestSource, luckLevel, rng);
  const affixes = rollAffixes(rarity, rng);

  return instantiateEquipment(chosen, rarity, chestSource, affixes, uidHint);
}

export function calcPlayerStats(
  level: number,
  equip: PlayerEquipment,
  passives: Record<string, number> = {}
): ComputedStats {
  const baseMaxHp = 72 + (level - 1) * 14;
  const baseAtk = 6 + (level - 1) * 3;
  const baseDef = 3 + (level - 1) * 2;
  const baseMoveSpeed = 205;

  const items: EquipmentItem[] = [equip.mainWeapon];
  if (equip.subWeapon) items.push(equip.subWeapon);
  if (equip.armor) items.push(equip.armor);
  if (equip.shield) items.push(equip.shield);
  if (equip.accessory) items.push(equip.accessory);

  let maxHp = baseMaxHp + (passives['hp_up'] ?? 0) * 28;
  let atkFlat = baseAtk;
  let subAtkFlat = baseAtk;
  let def = baseDef;
  let spdBonus = (passives['spd_up'] ?? 0) * 0.08;
  let critChance = 0.06 + (passives['crit_up'] ?? 0) * 0.06;
  let critDmgMul = 1.85;
  let cdReduction = (passives['cd_up'] ?? 0) * 0.12;
  let hpRegen = 0;
  let rangeMul = 1 + (passives['range_up'] ?? 0) * 0.14;
  let attackSpeedMul = 1 + (passives['aspd_up'] ?? 0) * 0.1;
  let dmgReduce = 0;
  let lifesteal = 0;
  let goldBonus = (passives['luck_up'] ?? 0) * 0.2;
  let expBonus = 0;
  let extraProj = 0;
  let hasRosary = false;

  for (const item of items) {
    maxHp += item.hpBonus;
    def += item.defBonus;
    spdBonus += item.spdBonus;
    critChance += item.critBonus;
    cdReduction += item.cdReduction;
    hpRegen += item.hpRegen;
    if (item.reviveOnce) hasRosary = true;

    if (item === equip.mainWeapon) {
      atkFlat += item.atkBonus;
    } else if (item === equip.subWeapon) {
      subAtkFlat += Math.round(item.atkBonus * 0.78);
      // サブ武器はメインの威力にも少し貢献（15%）
      atkFlat += Math.round(item.atkBonus * 0.15);
    } else {
      atkFlat += item.atkBonus;
      subAtkFlat += item.atkBonus;
    }

    for (const af of item.affixes) {
      switch (af.kind) {
        case 'lifesteal':
          lifesteal += af.value / 100;
          break;
        case 'range':
          rangeMul += af.value / 100;
          break;
        case 'cd':
          cdReduction += af.value / 100;
          break;
        case 'extra_proj':
          extraProj += af.value;
          break;
        case 'crit':
          critChance += af.value / 100;
          break;
        case 'crit_dmg':
          critDmgMul += af.value / 100;
          break;
        case 'dmg_reduce':
          dmgReduce += af.value / 100;
          break;
        case 'move_spd':
          spdBonus += af.value / 100;
          break;
        case 'gold_bonus':
          goldBonus += af.value / 100;
          break;
        case 'exp_bonus':
          expBonus += af.value / 100;
          break;
      }
    }
  }

  const atkMul = 1 + (passives['atk_up'] ?? 0) * 0.12;
  const defMul = 1 + (passives['def_up'] ?? 0) * 0.15;

  return {
    maxHp: Math.round(maxHp),
    atk: Math.round(atkFlat * atkMul),
    subAtk: Math.round(subAtkFlat * atkMul),
    def: Math.round(def * defMul),
    moveSpeed: Math.round(baseMoveSpeed * (1 + Math.min(0.8, spdBonus))),
    attackSpeedMul: Number((attackSpeedMul + Math.min(0.6, spdBonus * 0.45)).toFixed(2)),
    rangeMul: Number(Math.min(2.2, rangeMul).toFixed(2)),
    critChance: Math.min(0.75, Number(critChance.toFixed(2))),
    critDmgMul: Number(critDmgMul.toFixed(2)),
    cdReduction: Math.min(0.55, Number(cdReduction.toFixed(2))),
    dmgReduce: Math.min(0.55, Number(dmgReduce.toFixed(2))),
    lifesteal: Number(lifesteal.toFixed(2)),
    hpRegen: Number(hpRegen.toFixed(1)),
    killHeal: (passives['vamp_up'] ?? 0) * 3,
    goldBonus: Number(goldBonus.toFixed(2)),
    expBonus: Number(expBonus.toFixed(2)),
    extraProj: Math.min(3, extraProj),
    pickupRange: 64 + (passives['magnet_up'] ?? 0) * 45,
    luckLevel: passives['luck_up'] ?? 0,
    hasRosary
  };
}

export function requiredExpForLevel(level: number): number {
  return Math.round(24 * Math.pow(level, 1.38) + level * 12);
}

/**
 * おすすめ最強装備ボタン・UP!バッジ用の総合スコア算出
 */
export function evaluateEquipmentPower(item: EquipmentItem): number {
  let score =
    item.atkBonus * 3.2 +
    item.defBonus * 2.6 +
    item.hpBonus * 0.45 +
    item.spdBonus * 65 +
    item.critBonus * 85 +
    item.cdReduction * 95 +
    item.hpRegen * 9 +
    (item.reviveOnce ? 55 : 0);

  for (const af of item.affixes) {
    switch (af.kind) {
      case 'extra_proj':
        score += 36 * af.value;
        break;
      case 'lifesteal':
        score += af.value * 4.5;
        break;
      case 'dmg_reduce':
        score += af.value * 3.2;
        break;
      case 'range':
      case 'cd':
      case 'crit':
      case 'move_spd':
        score += af.value * 2.0;
        break;
      case 'crit_dmg':
        score += af.value * 0.9;
        break;
      case 'gold_bonus':
      case 'exp_bonus':
        score += af.value * 0.6;
        break;
    }
  }
  return Math.round(score);
}
