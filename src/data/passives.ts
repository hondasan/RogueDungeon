import type { CampShopOffer, PassiveId } from '../game/types';
import type { Rng } from '../game/rng';

export interface PassiveDef {
  id: PassiveId;
  name: string;
  desc: string;
  baseCost: number;
}

export const PASSIVE_DEFS: PassiveDef[] = [
  { id: 'atk_up', name: 'ちからの書', desc: 'こうげき力 +12%', baseCost: 55 },
  { id: 'def_up', name: 'まもりの書', desc: 'しゅび力 +15%', baseCost: 50 },
  { id: 'hp_up', name: 'いのちのきのみ', desc: '最大HP +28（HPも+28回復）', baseCost: 50 },
  { id: 'spd_up', name: 'はやての羽根', desc: '移動速度 +8%', baseCost: 48 },
  { id: 'range_up', name: '広域の心得', desc: '攻撃範囲 +14%', baseCost: 55 },
  { id: 'aspd_up', name: '連撃の極意', desc: '攻撃速度 +10%', baseCost: 60 },
  { id: 'cd_up', name: '魔導の紋章', desc: 'スキル回転 +12%', baseCost: 58 },
  { id: 'crit_up', name: '会心の秘伝', desc: '会心率 +6%', baseCost: 55 },
  { id: 'vamp_up', name: '吸血の牙', desc: '敵撃破ごとにHP +3回復', baseCost: 68 },
  { id: 'luck_up', name: '幸運のコイン', desc: '高レア率UP & 獲得G +20%', baseCost: 62 },
  { id: 'magnet_up', name: '磁力の指輪', desc: 'ドロップ吸引範囲 +45px', baseCost: 42 }
];

export function getPassiveDef(id: PassiveId): PassiveDef {
  return PASSIVE_DEFS.find((p) => p.id === id) ?? PASSIVE_DEFS[0];
}

export function getShopRerollCost(floor: number, rerollCount: number): number {
  return Math.round((28 + floor * 6) * Math.pow(1.45, rerollCount));
}

export function rollCampShopOffers(floor: number, rng: Rng): CampShopOffer[] {
  const pool = [...PASSIVE_DEFS];
  const offers: CampShopOffer[] = [];
  const priceScale = 1 + Math.max(0, floor - 1) * 0.14;

  for (let i = 0; i < 4 && pool.length > 0; i++) {
    const idx = rng.int(0, pool.length - 1);
    const def = pool.splice(idx, 1)[0];
    offers.push({
      offerId: `shop_p_${floor}_${i}_${def.id}`,
      kind: 'passive',
      passiveId: def.id,
      name: def.name,
      desc: def.desc,
      cost: Math.round(def.baseCost * priceScale),
      purchased: false
    });
  }

  offers.push({
    offerId: `shop_pot_${floor}`,
    kind: 'potion',
    name: 'やくそう購入',
    desc: 'やくそう所持数 +1（上限3）',
    cost: Math.round(35 * priceScale),
    purchased: false
  });

  offers.push({
    offerId: `shop_heal_${floor}`,
    kind: 'heal',
    name: '焚き火で大休養',
    desc: 'HPを最大HPの50%即時回復',
    cost: Math.round(40 * priceScale),
    purchased: false
  });

  return offers;
}
