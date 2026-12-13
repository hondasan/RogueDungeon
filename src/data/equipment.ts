import type {
  ChestRarity,
  ComputedStats,
  EquipSlot,
  EquipmentItem,
  PlayerEquipment,
  WeaponCategory
} from '../game/types';
import type { Rng } from '../game/rng';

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
  sword: {
    label: '剣',
    icon: 'icon_sword.png',
    attackCooldown: 0.36,
    attackRange: 88,
    skillCooldown: 4.5
  },
  axe: {
    label: '斧・こんぼう',
    icon: 'icon_axe.png',
    attackCooldown: 0.56,
    attackRange: 94,
    skillCooldown: 5.5
  },
  staff: {
    label: '攻撃の杖',
    icon: 'icon_staff.png',
    attackCooldown: 0.48,
    attackRange: 270,
    skillCooldown: 5.5
  },
  holy_staff: {
    label: '聖なる杖',
    icon: 'icon_holy_staff.png',
    attackCooldown: 0.48,
    attackRange: 250,
    skillCooldown: 7.5
  },
  bow: {
    label: '弓・ブーメラン',
    icon: 'icon_bow.png',
    attackCooldown: 0.35,
    attackRange: 300,
    skillCooldown: 5.0
  },
  claw: {
    label: 'ツメ・短剣',
    icon: 'icon_claw.png',
    attackCooldown: 0.23,
    attackRange: 72,
    skillCooldown: 4.2
  }
};

function makeWeapon(
  templateId: string,
  name: string,
  weaponCategory: WeaponCategory,
  tier: number,
  atkBonus: number,
  skillName: string,
  skillDesc: string,
  extra: Partial<EquipmentTemplate> = {}
): EquipmentTemplate {
  const meta = WEAPON_CATEGORY_META[weaponCategory];
  return {
    templateId,
    name,
    slot: 'weapon',
    tier,
    icon: meta.icon,
    weaponCategory,
    skillName,
    skillDesc,
    skillCooldown: extra.skillCooldown ?? meta.skillCooldown,
    attackCooldown: extra.attackCooldown ?? meta.attackCooldown,
    attackRange: extra.attackRange ?? meta.attackRange,
    atkBonus,
    defBonus: extra.defBonus ?? 0,
    hpBonus: extra.hpBonus ?? 0,
    spdBonus: extra.spdBonus ?? 0,
    critBonus: extra.critBonus ?? (weaponCategory === 'claw' ? 0.12 : 0.04),
    cdReduction: extra.cdReduction ?? 0,
    hpRegen: extra.hpRegen ?? 0,
    description: `${meta.label}｜${skillName}：${skillDesc}`
  };
}

export const WEAPON_TEMPLATES: EquipmentTemplate[] = [
  // 剣系 (1〜6)
  makeWeapon('w_sword_1', 'ひのきのぼう', 'sword', 1, 5, '回転斬り', '周囲の敵をまとめて斬り払う'),
  makeWeapon('w_sword_2', 'どうのつるぎ', 'sword', 2, 10, '回転斬り', '周囲の敵をまとめて斬り払う'),
  makeWeapon('w_sword_3', 'てつのつるぎ', 'sword', 3, 17, '回転斬り', '広い周囲斬撃＋大きく吹き飛ばす'),
  makeWeapon('w_sword_4', 'はがねのつるぎ', 'sword', 4, 26, 'はやぶさ回転斬り', '鋭い360度斬撃で高威力を与える', {
    critBonus: 0.08
  }),
  makeWeapon('w_sword_5', 'ほのおのつるぎ', 'sword', 5, 38, 'かえん斬り', '炎の渦で周囲を焼き払う大範囲斬撃', {
    critBonus: 0.1
  }),
  makeWeapon('w_sword_6', 'でんせつのつるぎ', 'sword', 6, 54, 'ギガスラッシュ', '伝説の輝きで周囲の敵を一掃する', {
    critBonus: 0.14,
    hpBonus: 20
  }),

  // 斧・こんぼう系 (1〜6)
  makeWeapon('w_axe_1', 'こんぼう', 'axe', 1, 7, '大地割り', '前方の敵に重撃＋しばらく行動不能'),
  makeWeapon('w_axe_2', 'おおかなづち', 'axe', 2, 13, '大地割り', '前方の敵に重撃＋しばらく行動不能'),
  makeWeapon('w_axe_3', 'てつのオノ', 'axe', 3, 22, 'かぶと割り', '広範囲の重撃＋敵を大きくスタン'),
  makeWeapon('w_axe_4', 'バトルアックス', 'axe', 4, 33, '烈風大地割り', '強烈な衝撃波で敵を粉砕＆スタン'),
  makeWeapon('w_axe_5', 'まじんのオノ', 'axe', 5, 48, 'まじん斬り', '圧倒的破壊力＋会心が出やすい重撃', {
    critBonus: 0.15
  }),
  makeWeapon('w_axe_6', 'はおうのオノ', 'axe', 6, 66, '覇王の衝撃', '大地を揺るがす超火力範囲攻撃＆スタン', {
    critBonus: 0.16,
    hpBonus: 25
  }),

  // 攻撃の杖系 (1〜6)
  makeWeapon('w_staff_1', 'みならいのつえ', 'staff', 1, 6, 'ファイアボール', '着弾点で爆発する火球を放つ'),
  makeWeapon('w_staff_2', 'まどうしのつえ', 'staff', 2, 11, 'メラミ爆発', '大きな火球で周囲をまとめて攻撃'),
  makeWeapon('w_staff_3', 'ほのおのつえ', 'staff', 3, 18, 'ベギラマ爆炎', '高火力の炎魔法で敵集団を焼き払う'),
  makeWeapon('w_staff_4', 'こおりのつえ', 'staff', 4, 27, 'ブリザード', '氷結の爆風でダメージ＋敵を鈍足化'),
  makeWeapon('w_staff_5', 'いかずちのつえ', 'staff', 5, 39, 'ギガデイン', '落雷の大爆発で敵を一網打尽', {
    cdReduction: 0.08
  }),
  makeWeapon('w_staff_6', 'けんじゃのつえ', 'staff', 6, 55, 'メドローア', '究極魔法の超爆発で全てを消滅させる', {
    cdReduction: 0.14
  }),

  // 聖なる杖系 (1〜6)
  makeWeapon('w_holy_1', 'いのりのつえ', 'holy_staff', 1, 5, 'ヒールエリア', '自分と近くの仲間のHPを40%回復'),
  makeWeapon('w_holy_2', 'せいなるつえ', 'holy_staff', 2, 10, 'ベホマラーの光', '周囲の味方HP45%回復＋5秒防御UP', {
    hpBonus: 10
  }),
  makeWeapon('w_holy_3', 'しゅくふくのつえ', 'holy_staff', 3, 16, '祝福の祈り', '味方全員を癒し守備力を大きく上げる', {
    hpBonus: 18
  }),
  makeWeapon('w_holy_4', 'ひかりのつえ', 'holy_staff', 4, 24, '光の聖域', '大回復＋強力な守りの結界を張る', {
    hpBonus: 26,
    hpRegen: 1.5
  }),
  makeWeapon('w_holy_5', 'たいようのつえ', 'holy_staff', 5, 35, '太陽の奇跡', 'HP55%回復＋しばらく堅牢な守り', {
    hpBonus: 35,
    hpRegen: 2.5
  }),
  makeWeapon('w_holy_6', 'てんしのつえ', 'holy_staff', 6, 48, '女神の祝福', 'ほぼ全快レベルの聖域を展開する', {
    hpBonus: 45,
    hpRegen: 3.5,
    cdReduction: 0.1
  }),

  // 弓・ブーメラン系 (1〜6)
  makeWeapon('w_bow_1', 'ショートボウ', 'bow', 1, 5, 'マルチショット', '5本の矢を扇状に連射する'),
  makeWeapon('w_bow_2', 'ブーメラン', 'bow', 2, 10, 'クロス投げ', '敵を貫通して戻ってくる光の刃を5方向へ'),
  makeWeapon('w_bow_3', 'ハンターボウ', 'bow', 3, 16, 'マルチショット', '鋭い矢を広範囲に一斉発射', {
    spdBonus: 0.05
  }),
  makeWeapon('w_bow_4', 'やいばのブーメラン', 'bow', 4, 25, 'メッタ投げ', '貫通ブーメランを5方向へ高速乱射', {
    spdBonus: 0.08
  }),
  makeWeapon('w_bow_5', 'ほのおのブーメラン', 'bow', 5, 36, '灼熱乱舞', '燃える貫通刃で敵の群れを一掃', {
    spdBonus: 0.1
  }),
  makeWeapon('w_bow_6', 'しんぴのゆみ', 'bow', 6, 51, 'シャイニングアロー', '無数の光矢を浴びせる連射の極み', {
    spdBonus: 0.14,
    critBonus: 0.1
  }),

  // ツメ・短剣系 (1〜6)
  makeWeapon('w_claw_1', 'くだものナイフ', 'claw', 1, 4, '疾風連撃', '敵に踏み込み高速の3連撃を叩き込む'),
  makeWeapon('w_claw_2', 'てつのツメ', 'claw', 2, 8, '疾風連撃', '素早く踏み込み会心狙いの3連撃'),
  makeWeapon('w_claw_3', 'はやてのツメ', 'claw', 3, 14, 'タイガークロー', '目にも止まらぬ連続爪撃', {
    spdBonus: 0.08,
    critBonus: 0.16
  }),
  makeWeapon('w_claw_4', 'ドラゴンクロー', 'claw', 4, 21, 'ドラゴンラッシュ', '竜の勢いで急接近し連続会心撃', {
    spdBonus: 0.12,
    critBonus: 0.2
  }),
  makeWeapon('w_claw_5', 'まじゅうのツメ', 'claw', 5, 31, 'ばくれつけん', '野獣の如き怒涛の連続ラッシュ', {
    spdBonus: 0.16,
    critBonus: 0.24
  }),
  makeWeapon('w_claw_6', 'しんりゅうのツメ', 'claw', 6, 44, '神龍連牙', '無敵突進からの超高確率会心連撃', {
    spdBonus: 0.2,
    critBonus: 0.28
  })
];

export const ARMOR_TEMPLATES: EquipmentTemplate[] = [
  {
    templateId: 'a_1',
    name: 'ぬののふく',
    slot: 'armor',
    tier: 1,
    icon: 'icon_armor.png',
    atkBonus: 0,
    defBonus: 2,
    hpBonus: 10,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '旅の基本の服（防御+2 / HP+10）'
  },
  {
    templateId: 'a_2',
    name: 'たびびとのふく',
    slot: 'armor',
    tier: 2,
    icon: 'icon_armor.png',
    atkBonus: 0,
    defBonus: 5,
    hpBonus: 20,
    spdBonus: 0.04,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '動きやすい丈夫な旅装束（速度+4%）'
  },
  {
    templateId: 'a_3',
    name: 'かわのよろい',
    slot: 'armor',
    tier: 3,
    icon: 'icon_armor.png',
    atkBonus: 0,
    defBonus: 9,
    hpBonus: 32,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: 'なめし革で体をしっかり守る鎧'
  },
  {
    templateId: 'a_4',
    name: 'くさりかたびら',
    slot: 'armor',
    tier: 4,
    icon: 'icon_armor.png',
    atkBonus: 0,
    defBonus: 14,
    hpBonus: 48,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '金属の鎖を編み込んだ硬い防具'
  },
  {
    templateId: 'a_5',
    name: 'てつのよろい',
    slot: 'armor',
    tier: 5,
    icon: 'icon_armor.png',
    atkBonus: 0,
    defBonus: 21,
    hpBonus: 70,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '重厚な鉄板が敵の攻撃を弾く'
  },
  {
    templateId: 'a_6',
    name: 'まほうのよろい',
    slot: 'armor',
    tier: 6,
    icon: 'icon_armor.png',
    atkBonus: 4,
    defBonus: 28,
    hpBonus: 90,
    spdBonus: 0.05,
    critBonus: 0,
    cdReduction: 0.18,
    hpRegen: 0,
    description: '魔力を宿し、スキルの回転が早くなる'
  },
  {
    templateId: 'a_7',
    name: 'ドラゴンメイル',
    slot: 'armor',
    tier: 7,
    icon: 'icon_armor.png',
    atkBonus: 8,
    defBonus: 38,
    hpBonus: 120,
    spdBonus: 0,
    critBonus: 0.05,
    cdReduction: 0.1,
    hpRegen: 0,
    description: '竜の鱗で作られた攻防一体の名鎧'
  },
  {
    templateId: 'a_8',
    name: 'しんぴのよろい',
    slot: 'armor',
    tier: 8,
    icon: 'icon_armor.png',
    atkBonus: 6,
    defBonus: 48,
    hpBonus: 155,
    spdBonus: 0.08,
    critBonus: 0,
    cdReduction: 0.15,
    hpRegen: 4,
    description: '着ているだけでHPが少しずつ回復する奇跡の鎧'
  }
];

export const SHIELD_TEMPLATES: EquipmentTemplate[] = [
  {
    templateId: 's_1',
    name: 'おなべのふた',
    slot: 'shield',
    tier: 1,
    icon: 'icon_shield.png',
    atkBonus: 0,
    defBonus: 2,
    hpBonus: 6,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: 'ないよりマシな台所生まれの盾'
  },
  {
    templateId: 's_2',
    name: 'かわのたて',
    slot: 'shield',
    tier: 2,
    icon: 'icon_shield.png',
    atkBonus: 0,
    defBonus: 5,
    hpBonus: 14,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '軽くて扱いやすい革張りの盾'
  },
  {
    templateId: 's_3',
    name: 'うろこのたて',
    slot: 'shield',
    tier: 3,
    icon: 'icon_shield.png',
    atkBonus: 0,
    defBonus: 9,
    hpBonus: 24,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '魔物のウロコで補強された丈夫な盾'
  },
  {
    templateId: 's_4',
    name: 'てつのたて',
    slot: 'shield',
    tier: 4,
    icon: 'icon_shield.png',
    atkBonus: 0,
    defBonus: 15,
    hpBonus: 36,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '王道で頼れる鉄製の丸盾'
  },
  {
    templateId: 's_5',
    name: 'まほうのたて',
    slot: 'shield',
    tier: 5,
    icon: 'icon_shield.png',
    atkBonus: 3,
    defBonus: 22,
    hpBonus: 52,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0.1,
    hpRegen: 0,
    description: '魔法の守りでスキルの再使用も少し早い'
  },
  {
    templateId: 's_6',
    name: 'ドラゴンシールド',
    slot: 'shield',
    tier: 6,
    icon: 'icon_shield.png',
    atkBonus: 5,
    defBonus: 31,
    hpBonus: 74,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0.1,
    hpRegen: 0,
    description: '炎さえ受け止める竜紋章の大盾'
  },
  {
    templateId: 's_7',
    name: 'みかがみのたて',
    slot: 'shield',
    tier: 7,
    icon: 'icon_shield.png',
    atkBonus: 8,
    defBonus: 42,
    hpBonus: 100,
    spdBonus: 0.05,
    critBonus: 0.05,
    cdReduction: 0.15,
    hpRegen: 1.5,
    description: '呪文すら跳ね返す伝説の鏡盾'
  }
];

export const ACCESSORY_TEMPLATES: EquipmentTemplate[] = [
  {
    templateId: 'acc_1',
    name: 'ちからのゆびわ',
    slot: 'accessory',
    tier: 1,
    icon: 'icon_accessory.png',
    atkBonus: 6,
    defBonus: 0,
    hpBonus: 0,
    spdBonus: 0,
    critBonus: 0.02,
    cdReduction: 0,
    hpRegen: 0,
    description: '装備すると攻撃力がグッと上がる指輪'
  },
  {
    templateId: 'acc_2',
    name: 'まもりのルビー',
    slot: 'accessory',
    tier: 1,
    icon: 'icon_accessory.png',
    atkBonus: 0,
    defBonus: 7,
    hpBonus: 15,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 0,
    description: '守備力とHPを高める赤い宝石'
  },
  {
    templateId: 'acc_3',
    name: 'いのちのゆびわ',
    slot: 'accessory',
    tier: 2,
    icon: 'icon_accessory.png',
    atkBonus: 0,
    defBonus: 3,
    hpBonus: 45,
    spdBonus: 0,
    critBonus: 0,
    cdReduction: 0,
    hpRegen: 1.2,
    description: '最大HPが大きく増え、少しずつ回復する'
  },
  {
    templateId: 'acc_4',
    name: 'かいしんのゆびわ',
    slot: 'accessory',
    tier: 3,
    icon: 'icon_accessory.png',
    atkBonus: 5,
    defBonus: 0,
    hpBonus: 10,
    spdBonus: 0.05,
    critBonus: 0.22,
    cdReduction: 0,
    hpRegen: 0,
    description: '会心の一撃が驚くほど出やすくなる'
  },
  {
    templateId: 'acc_5',
    name: 'ほしふるうでわ',
    slot: 'accessory',
    tier: 4,
    icon: 'icon_accessory.png',
    atkBonus: 4,
    defBonus: 2,
    hpBonus: 15,
    spdBonus: 0.25,
    critBonus: 0.08,
    cdReduction: 0.15,
    hpRegen: 0,
    description: '移動と攻撃速度が劇的にアップする名宝'
  },
  {
    templateId: 'acc_6',
    name: 'いやしのうでわ',
    slot: 'accessory',
    tier: 5,
    icon: 'icon_accessory.png',
    atkBonus: 2,
    defBonus: 5,
    hpBonus: 45,
    spdBonus: 0.05,
    critBonus: 0,
    cdReduction: 0.12,
    hpRegen: 3.5,
    description: '毎秒HPを癒し続ける生命の腕輪'
  },
  {
    templateId: 'acc_7',
    name: 'きんのロザリオ',
    slot: 'accessory',
    tier: 6,
    icon: 'icon_accessory.png',
    atkBonus: 6,
    defBonus: 8,
    hpBonus: 55,
    spdBonus: 0.08,
    critBonus: 0.08,
    cdReduction: 0.1,
    hpRegen: 1.5,
    reviveOnce: true,
    description: '各階で1度だけ致死ダメージをHP1で耐える！'
  }
];

export const ALL_TEMPLATES: EquipmentTemplate[] = [
  ...WEAPON_TEMPLATES,
  ...ARMOR_TEMPLATES,
  ...SHIELD_TEMPLATES,
  ...ACCESSORY_TEMPLATES
];

let uidCounter = 1;

export function instantiateEquipment(
  template: EquipmentTemplate,
  rarity: ChestRarity = 'wood',
  plusLevel = 0,
  customUid?: string
): EquipmentItem {
  const qualityMul = 1 + plusLevel * 0.18 + (rarity === 'gold' ? 0.15 : rarity === 'silver' ? 0.07 : 0);
  const scale = (v: number) => (v > 0 ? Math.max(1, Math.round(v * qualityMul)) : 0);
  const suffix = plusLevel > 0 ? ` +${plusLevel}` : '';
  return {
    uid: customUid ?? `eq_${uidCounter++}_${template.templateId}`,
    templateId: template.templateId,
    name: `${template.name}${suffix}`,
    slot: template.slot,
    tier: template.tier,
    rarity,
    plusLevel,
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
    spdBonus: Number((template.spdBonus * (1 + plusLevel * 0.1)).toFixed(2)),
    critBonus: Number((template.critBonus + plusLevel * 0.02).toFixed(2)),
    cdReduction: Math.min(0.4, Number((template.cdReduction + plusLevel * 0.02).toFixed(2))),
    hpRegen: Number((template.hpRegen * (1 + plusLevel * 0.15)).toFixed(1)),
    reviveOnce: template.reviveOnce,
    description: template.description
  };
}

export function getTemplateById(id: string): EquipmentTemplate {
  const found = ALL_TEMPLATES.find((t) => t.templateId === id);
  if (!found) return WEAPON_TEMPLATES[0];
  return found;
}

/**
 * 階層と宝箱レア度に応じて装備を抽選する
 */
export function rollLootForFloor(
  floor: number,
  rarity: ChestRarity,
  rng: Rng,
  uidHint?: string
): EquipmentItem {
  // スロット抽選（武器42%, 鎧24%, 盾20%, 装飾品14%）
  const slotRoll = rng.next();
  let pool: EquipmentTemplate[];
  if (slotRoll < 0.42) pool = WEAPON_TEMPLATES;
  else if (slotRoll < 0.66) pool = ARMOR_TEMPLATES;
  else if (slotRoll < 0.86) pool = SHIELD_TEMPLATES;
  else pool = ACCESSORY_TEMPLATES;

  const maxTier = Math.max(...pool.map((t) => t.tier));
  // 階層に応じた目標ティア
  let baseTier = Math.min(maxTier, 1 + Math.floor((floor - 1) / 2.4));
  if (rarity === 'silver') baseTier = Math.min(maxTier, baseTier + (rng.chance(0.55) ? 1 : 0));
  if (rarity === 'gold') baseTier = Math.min(maxTier, baseTier + (rng.chance(0.75) ? 2 : 1));

  // 目標ティア±1の範囲から重み付き選択
  const candidates = pool.filter((t) => Math.abs(t.tier - baseTier) <= 1);
  const chosen = rng.pick(candidates.length > 0 ? candidates : pool);

  let plusLevel = 0;
  if (rarity === 'silver' && rng.chance(0.45)) plusLevel = 1;
  if (rarity === 'gold') {
    plusLevel = rng.chance(0.45) ? 2 : 1;
  }
  // 深層（8F以降）はさらに+値が増えやすい
  if (floor >= 8 && rng.chance(Math.min(0.6, (floor - 6) * 0.06))) {
    plusLevel += 1;
  }

  return instantiateEquipment(chosen, rarity, plusLevel, uidHint);
}

/**
 * レベルと4枠装備からプレイヤーの実効ステータスを計算する（ドラクエ王道シンプル成長）
 */
export function calcPlayerStats(level: number, equip: PlayerEquipment): ComputedStats {
  const baseMaxHp = 75 + (level - 1) * 16;
  const baseAtk = 6 + (level - 1) * 3;
  const baseDef = 3 + (level - 1) * 2;
  const baseMoveSpeed = 205;

  const items: EquipmentItem[] = [equip.weapon];
  if (equip.armor) items.push(equip.armor);
  if (equip.shield) items.push(equip.shield);
  if (equip.accessory) items.push(equip.accessory);

  let maxHp = baseMaxHp;
  let atk = baseAtk;
  let def = baseDef;
  let spdBonus = 0;
  let critChance = 0.06;
  let cdReduction = 0;
  let hpRegen = 0;
  let hasRosary = false;

  for (const item of items) {
    maxHp += item.hpBonus;
    atk += item.atkBonus;
    def += item.defBonus;
    spdBonus += item.spdBonus;
    critChance += item.critBonus;
    cdReduction += item.cdReduction;
    hpRegen += item.hpRegen;
    if (item.reviveOnce) hasRosary = true;
  }

  return {
    maxHp,
    atk,
    def,
    moveSpeed: Math.round(baseMoveSpeed * (1 + Math.min(0.65, spdBonus))),
    attackSpeedMul: 1 + Math.min(0.65, spdBonus * 0.8),
    critChance: Math.min(0.65, critChance),
    cdReduction: Math.min(0.45, cdReduction),
    hpRegen,
    hasRosary
  };
}

export function requiredExpForLevel(level: number): number {
  return Math.round(24 * Math.pow(level, 1.38) + level * 12);
}
