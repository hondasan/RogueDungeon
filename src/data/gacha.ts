import type { EquipmentItem, GachaResult } from '../game/types';
import type { Rng } from '../game/rng';
import {
  ACCESSORY_TEMPLATES,
  ARMOR_TEMPLATES,
  SHIELD_TEMPLATES,
  WEAPON_TEMPLATES,
  instantiateEquipment
} from './equipment';

/**
 * 冒険開始時の無料1回「出発ガチャ（ふくびき）」
 * - 65%（木）: ティア1初期武器
 * - 28%（銀）: ティア2上位武器 ＋ おまけ防具（ぬののふく or おなべのふた等）
 * -  7%（金）: ティア3武器 または ティア2武器＋ほしふるうでわ
 */
export function rollStartGacha(rng: Rng, uidPrefix = 'gacha'): GachaResult {
  const roll = rng.next();

  if (roll < 0.65) {
    const tier1Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 1);
    const weapon = instantiateEquipment(rng.pick(tier1Weapons), 'wood', 0, `${uidPrefix}_w`);
    return {
      rarity: 'wood',
      items: [weapon],
      headline: '旅立ちの装備をひきあてた！'
    };
  }

  if (roll < 0.93) {
    const tier2Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 2);
    const weapon = instantiateEquipment(rng.pick(tier2Weapons), 'silver', 0, `${uidPrefix}_w`);
    const bonusPool = [ARMOR_TEMPLATES[0], ARMOR_TEMPLATES[1], SHIELD_TEMPLATES[0], SHIELD_TEMPLATES[1]];
    const bonus = instantiateEquipment(rng.pick(bonusPool), 'silver', 0, `${uidPrefix}_b`);
    return {
      rarity: 'silver',
      items: [weapon, bonus],
      headline: '銀のふくびき！序盤から頼もしいセット！'
    };
  }

  // 7% 金の超大当たり
  const items: EquipmentItem[] = [];
  if (rng.chance(0.55)) {
    const tier3Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 3);
    items.push(instantiateEquipment(rng.pick(tier3Weapons), 'gold', 1, `${uidPrefix}_w`));
    items.push(instantiateEquipment(SHIELD_TEMPLATES[1], 'silver', 0, `${uidPrefix}_s`));
  } else {
    const tier2Weapons = WEAPON_TEMPLATES.filter((w) => w.tier === 2);
    const starBracelet = ACCESSORY_TEMPLATES.find((a) => a.templateId === 'acc_5') ?? ACCESSORY_TEMPLATES[0];
    items.push(instantiateEquipment(rng.pick(tier2Weapons), 'gold', 1, `${uidPrefix}_w`));
    items.push(instantiateEquipment(starBracelet, 'gold', 0, `${uidPrefix}_acc`));
  }

  return {
    rarity: 'gold',
    items,
    headline: '金の大当たり！！最高のスタートダッシュ！'
  };
}
