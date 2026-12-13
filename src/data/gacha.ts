import type { EquipmentItem, GachaResult, ItemRarity } from '../game/types';
import type { Rng } from '../game/rng';
import {
  ACCESSORY_TEMPLATES,
  ARMOR_TEMPLATES,
  SHIELD_TEMPLATES,
  WEAPON_TEMPLATES,
  instantiateEquipment,
  rollAffixes
} from './equipment';

/**
 * Ver 2.0 出発ガチャ：全12武器カテゴリ＆レアリティ（N〜UR）対応！
 */
export function rollStartGacha(rng: Rng, uidPrefix = 'gacha'): GachaResult {
  const roll = rng.next();

  if (roll < 0.62) {
    const tier1Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 1);
    const rarity: ItemRarity = rng.chance(0.28) ? 'R' : 'N';
    const weapon = instantiateEquipment(
      rng.pick(tier1Weapons),
      rarity,
      'wood',
      rollAffixes(rarity, rng),
      `${uidPrefix}_w`
    );
    return {
      rarity: 'wood',
      items: [weapon],
      headline: rarity === 'R' ? 'ちょっと良い初期武器をひきあてた！' : '旅立ちの武器をひきあてた！'
    };
  }

  if (roll < 0.91) {
    const tier2Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 2);
    const rarity: ItemRarity = rng.chance(0.45) ? 'SR' : 'R';
    const weapon = instantiateEquipment(
      rng.pick(tier2Weapons),
      rarity,
      'silver',
      rollAffixes(rarity, rng),
      `${uidPrefix}_w`
    );
    // 銀あたり：サブ初期武器または初期防具
    const subPool = WEAPON_TEMPLATES.filter((w) => w.tier === 1);
    const bonusPool = [ARMOR_TEMPLATES[0], ARMOR_TEMPLATES[1], SHIELD_TEMPLATES[0], SHIELD_TEMPLATES[1]];
    const bonus = rng.chance(0.5)
      ? instantiateEquipment(rng.pick(subPool), 'N', 'wood', [], `${uidPrefix}_sub`)
      : instantiateEquipment(rng.pick(bonusPool), 'R', 'silver', [], `${uidPrefix}_arm`);

    return {
      rarity: 'silver',
      items: [weapon, bonus],
      headline: '銀のふくびき！序盤から頼もしい2点セット！'
    };
  }

  // 9% 金の大当たり（SSR / 稀にUR！）
  const rarity: ItemRarity = rng.chance(0.22) ? 'UR' : 'SSR';
  const tier3Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 3);
  const tier1Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 1);
  const items: EquipmentItem[] = [
    instantiateEquipment(
      rng.pick(tier3Weapons),
      rarity,
      'gold',
      rollAffixes(rarity, rng),
      `${uidPrefix}_w`
    )
  ];

  if (rng.chance(0.5)) {
    items.push(
      instantiateEquipment(rng.pick(tier1Weapons), 'R', 'silver', rollAffixes('R', rng), `${uidPrefix}_sub`)
    );
  } else {
    items.push(
      instantiateEquipment(ACCESSORY_TEMPLATES[2], 'SR', 'gold', rollAffixes('SR', rng), `${uidPrefix}_acc`)
    );
  }

  return {
    rarity: 'gold',
    items,
    headline: rarity === 'UR' ? '奇跡のUR大当たり！！伝説の幕開けだ！' : '金の大当たり！！SSR武器でスタートダッシュ！'
  };
}
