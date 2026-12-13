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
 * Ver 3.0 出発ガチャ：B1Fの緊張感を壊さない適正バランス（木:N/R、銀:R/SR、金:SSR）
 */
export function rollStartGacha(rng: Rng, uidPrefix = 'gacha'): GachaResult {
  const roll = rng.next();

  if (roll < 0.65) {
    const tier1Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 1);
    const rarity: ItemRarity = rng.chance(0.25) ? 'R' : 'N';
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

  if (roll < 0.93) {
    const tier2Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 2);
    const rarity: ItemRarity = rng.chance(0.38) ? 'SR' : 'R';
    const weapon = instantiateEquipment(
      rng.pick(tier2Weapons),
      rarity,
      'silver',
      rollAffixes(rarity, rng),
      `${uidPrefix}_w`
    );
    const bonusPool = [ARMOR_TEMPLATES[0], ARMOR_TEMPLATES[1], SHIELD_TEMPLATES[0], SHIELD_TEMPLATES[1]];
    const bonus = instantiateEquipment(rng.pick(bonusPool), 'N', 'wood', [], `${uidPrefix}_arm`);

    return {
      rarity: 'silver',
      items: [weapon, bonus],
      headline: '銀のふくびき！序盤から頼もしい2点セット！'
    };
  }

  // 7% 金の大当たり（SSR武器＋初期防具）
  const tier2Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 2);
  const items: EquipmentItem[] = [
    instantiateEquipment(
      rng.pick(tier2Weapons),
      'SSR',
      'gold',
      rollAffixes('SSR', rng),
      `${uidPrefix}_w`
    ),
    instantiateEquipment(ACCESSORY_TEMPLATES[0], 'R', 'silver', rollAffixes('R', rng), `${uidPrefix}_acc`)
  ];

  return {
    rarity: 'gold',
    items,
    headline: '金の大当たり！！SSR武器でスタートダッシュ！'
  };
}
