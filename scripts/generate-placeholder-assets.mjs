import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_DIR = path.resolve('public/assets');

function wrapSpriteSvg(inner, viewSize = 128) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${viewSize}" height="${viewSize}" viewBox="0 0 128 128">${inner}</svg>`;
}

function wrapTileSvg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">${inner}</svg>`;
}

function wrapBgSvg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${inner}</svg>`;
}

function playerSvg(capeColor, capeDark, hairColor) {
  return wrapSpriteSvg(`
    <!-- マント -->
    <path d="M34 62 Q22 98 38 112 L90 112 Q106 98 94 62 Z" fill="${capeColor}" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <path d="M40 66 Q34 94 44 108 L64 108 L64 66 Z" fill="${capeDark}" opacity="0.35"/>
    <!-- 足 -->
    <ellipse cx="50" cy="108" rx="9" ry="7" fill="#6d4c3d" stroke="#3b2417" stroke-width="4"/>
    <ellipse cx="78" cy="108" rx="9" ry="7" fill="#6d4c3d" stroke="#3b2417" stroke-width="4"/>
    <!-- 体（チュニック） -->
    <rect x="42" y="64" width="44" height="38" rx="14" fill="#d9a066" stroke="#3b2417" stroke-width="5"/>
    <rect x="42" y="84" width="44" height="8" fill="#6d4c3d" stroke="#3b2417" stroke-width="3"/>
    <rect x="59" y="83" width="10" height="10" rx="2" fill="#fbbf24" stroke="#3b2417" stroke-width="2.5"/>
    <!-- 腕 -->
    <circle cx="36" cy="79" r="9" fill="#fde2c4" stroke="#3b2417" stroke-width="4"/>
    <circle cx="92" cy="79" r="9" fill="#fde2c4" stroke="#3b2417" stroke-width="4"/>
    <!-- 頭 -->
    <circle cx="64" cy="46" r="28" fill="#fde2c4" stroke="#3b2417" stroke-width="5"/>
    <!-- 髪 -->
    <path d="M35 44 Q36 16 64 15 Q92 16 93 44 Q84 31 74 34 Q64 25 52 34 Q42 30 35 44 Z" fill="${hairColor}" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- 目・ほっぺ -->
    <circle cx="53" cy="50" r="4.2" fill="#2b1b12"/>
    <circle cx="75" cy="50" r="4.2" fill="#2b1b12"/>
    <circle cx="51.8" cy="48.5" r="1.4" fill="#ffffff"/>
    <circle cx="73.8" cy="48.5" r="1.4" fill="#ffffff"/>
    <ellipse cx="46" cy="57" rx="4.5" ry="2.5" fill="#f87171" opacity="0.5"/>
    <ellipse cx="82" cy="57" rx="4.5" ry="2.5" fill="#f87171" opacity="0.5"/>
    <path d="M59 58 Q64 62 69 58" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>
  `);
}

const SPRITES = {
  'player1.png': playerSvg('#3b82f6', '#1d4ed8', '#6b4226'),
  'player2.png': playerSvg('#ef4444', '#b91c1c', '#f59e0b'),

  'enemy_slime.png': wrapSpriteSvg(`
    <defs>
      <radialGradient id="slg" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#93c5fd"/>
        <stop offset="60%" stop-color="#3b82f6"/>
        <stop offset="100%" stop-color="#1d4ed8"/>
      </radialGradient>
    </defs>
    <path d="M64 20 Q72 34 86 44 Q108 58 106 84 Q104 106 64 106 Q24 106 22 84 Q20 58 42 44 Q56 34 64 20 Z" fill="url(#slg)" stroke="#3b2417" stroke-width="5.5" stroke-linejoin="round"/>
    <ellipse cx="46" cy="56" rx="9" ry="5" transform="rotate(-25 46 56)" fill="#ffffff" opacity="0.65"/>
    <circle cx="49" cy="70" r="7.5" fill="#ffffff" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="79" cy="70" r="7.5" fill="#ffffff" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="50" cy="71" r="3.6" fill="#1e1b4b"/>
    <circle cx="78" cy="71" r="3.6" fill="#1e1b12"/>
    <path d="M51 86 Q64 95 77 86" fill="none" stroke="#3b2417" stroke-width="4" stroke-linecap="round"/>
  `),

  'enemy_goblin.png': wrapSpriteSvg(`
    <!-- 耳 -->
    <polygon points="34,42 14,32 28,56" fill="#65a30d" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="94,42 114,32 100,56" fill="#65a30d" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- こんぼう -->
    <path d="M94 82 L112 42 L119 46 L102 86 Z" fill="#92400e" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
    <!-- 体 -->
    <rect x="42" y="68" width="44" height="36" rx="12" fill="#a16207" stroke="#3b2417" stroke-width="5"/>
    <circle cx="36" cy="80" r="8" fill="#84cc16" stroke="#3b2417" stroke-width="4"/>
    <circle cx="94" cy="80" r="8" fill="#84cc16" stroke="#3b2417" stroke-width="4"/>
    <!-- 頭 -->
    <circle cx="64" cy="48" r="26" fill="#84cc16" stroke="#3b2417" stroke-width="5"/>
    <circle cx="53" cy="48" r="5" fill="#fef08a" stroke="#3b2417" stroke-width="3"/>
    <circle cx="75" cy="48" r="5" fill="#fef08a" stroke="#3b2417" stroke-width="3"/>
    <circle cx="54" cy="48" r="2.2" fill="#7f1d1d"/>
    <circle cx="74" cy="48" r="2.2" fill="#7f1d1d"/>
    <path d="M46 39 L58 43 M82 39 L70 43" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M52 61 Q64 67 76 61" fill="none" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <polygon points="56,62 59,56 62,63" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <polygon points="68,63 71,56 74,62" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
  `),

  'enemy_bat.png': wrapSpriteSvg(`
    <!-- 翼 -->
    <path d="M48 64 Q16 30 12 68 Q22 72 28 84 Q36 74 48 80 Z" fill="#7e22ce" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M80 64 Q112 30 116 68 Q106 72 100 84 Q92 74 80 80 Z" fill="#7e22ce" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- 耳 -->
    <polygon points="46,42 40,18 58,34" fill="#9333ea" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="82,42 88,18 70,34" fill="#9333ea" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- 胴体 -->
    <ellipse cx="64" cy="64" rx="23" ry="25" fill="#9333ea" stroke="#3b2417" stroke-width="5"/>
    <circle cx="55" cy="58" r="5.5" fill="#fde047" stroke="#3b2417" stroke-width="3"/>
    <circle cx="73" cy="58" r="5.5" fill="#fde047" stroke="#3b2417" stroke-width="3"/>
    <circle cx="55" cy="58" r="2.2" fill="#3b2417"/>
    <circle cx="73" cy="58" r="2.2" fill="#3b2417"/>
    <path d="M54 72 Q64 78 74 72" fill="none" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <polygon points="56,73 59,80 62,74" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <polygon points="66,74 69,80 72,73" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
  `),

  'enemy_skeleton.png': wrapSpriteSvg(`
    <!-- 剣 -->
    <path d="M95 82 L112 42 L117 44 L101 84 Z" fill="#e2e8f0" stroke="#3b2417" stroke-width="4"/>
    <line x1="90" y1="77" x2="105" y2="83" stroke="#ca8a04" stroke-width="5" stroke-linecap="round"/>
    <!-- 体 -->
    <rect x="47" y="68" width="34" height="34" rx="10" fill="#cbd5e1" stroke="#3b2417" stroke-width="5"/>
    <line x1="52" y1="78" x2="76" y2="78" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="52" y1="87" x2="76" y2="87" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <!-- 盾 -->
    <circle cx="34" cy="82" r="14" fill="#b45309" stroke="#3b2417" stroke-width="4.5"/>
    <circle cx="34" cy="82" r="6" fill="#fbbf24" stroke="#3b2417" stroke-width="2.5"/>
    <!-- 頭蓋骨 -->
    <circle cx="64" cy="45" r="26" fill="#f8fafc" stroke="#3b2417" stroke-width="5"/>
    <rect x="52" y="60" width="24" height="12" rx="4" fill="#f8fafc" stroke="#3b2417" stroke-width="4.5"/>
    <circle cx="53" cy="46" r="6.5" fill="#1e293b"/>
    <circle cx="75" cy="46" r="6.5" fill="#1e293b"/>
    <circle cx="53" cy="46" r="2.2" fill="#f87171"/>
    <circle cx="75" cy="46" r="2.2" fill="#f87171"/>
    <polygon points="64,51 60,57 68,57" fill="#1e293b"/>
    <line x1="58" y1="62" x2="58" y2="70" stroke="#3b2417" stroke-width="2.5"/>
    <line x1="64" y1="62" x2="64" y2="70" stroke="#3b2417" stroke-width="2.5"/>
    <line x1="70" y1="62" x2="70" y2="70" stroke="#3b2417" stroke-width="2.5"/>
  `),

  'enemy_golem.png': wrapSpriteSvg(`
    <!-- ごつい腕 -->
    <rect x="16" y="54" width="22" height="44" rx="8" fill="#78716c" stroke="#3b2417" stroke-width="5"/>
    <rect x="90" y="54" width="22" height="44" rx="8" fill="#78716c" stroke="#3b2417" stroke-width="5"/>
    <!-- 胴体 -->
    <rect x="32" y="40" width="64" height="64" rx="16" fill="#a8a29e" stroke="#3b2417" stroke-width="5.5"/>
    <!-- 頭 -->
    <rect x="40" y="20" width="48" height="36" rx="12" fill="#d6d3d1" stroke="#3b2417" stroke-width="5"/>
    <!-- 苔 -->
    <path d="M42 22 Q56 15 66 24 Q74 18 84 26 L84 32 Q62 28 42 33 Z" fill="#65a30d" stroke="#3b2417" stroke-width="3"/>
    <ellipse cx="44" cy="84" rx="9" ry="5" fill="#65a30d" opacity="0.8"/>
    <!-- 琥珀の目 -->
    <rect x="46" y="34" width="36" height="12" rx="5" fill="#292524"/>
    <circle cx="55" cy="40" r="4.2" fill="#f59e0b"/>
    <circle cx="73" cy="40" r="4.2" fill="#f59e0b"/>
    <!-- ヒビ -->
    <path d="M54 58 L62 72 L56 86" fill="none" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
  `),

  'enemy_dragon.png': wrapSpriteSvg(`
    <!-- 翼 -->
    <path d="M40 58 Q14 34 16 74 Q28 74 36 82 Z" fill="#fb923c" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M88 58 Q114 34 112 74 Q100 74 92 82 Z" fill="#fb923c" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <!-- 角 -->
    <polygon points="44,34 32,12 52,24" fill="#fde047" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="84,34 96,12 76,24" fill="#fde047" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
    <!-- 胴体 -->
    <ellipse cx="64" cy="80" rx="25" ry="26" fill="#dc2626" stroke="#3b2417" stroke-width="5"/>
    <ellipse cx="64" cy="84" rx="15" ry="18" fill="#fef08a" stroke="#3b2417" stroke-width="3"/>
    <!-- 頭 -->
    <circle cx="64" cy="46" r="24" fill="#ef4444" stroke="#3b2417" stroke-width="5"/>
    <circle cx="54" cy="44" r="5" fill="#fef08a" stroke="#3b2417" stroke-width="3"/>
    <circle cx="74" cy="44" r="5" fill="#fef08a" stroke="#3b2417" stroke-width="3"/>
    <circle cx="55" cy="44" r="2" fill="#3b2417"/>
    <circle cx="73" cy="44" r="2" fill="#3b2417"/>
    <path d="M52 57 Q64 63 76 57" fill="none" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="58" cy="52" r="1.8" fill="#3b2417"/>
    <circle cx="70" cy="52" r="1.8" fill="#3b2417"/>
  `),

  'chest_wood.png': wrapSpriteSvg(`
    <rect x="20" y="34" width="88" height="66" rx="12" fill="#b45309" stroke="#3b2417" stroke-width="5.5"/>
    <path d="M20 56 L108 56" stroke="#3b2417" stroke-width="5"/>
    <rect x="24" y="36" width="80" height="18" rx="6" fill="#d97706"/>
    <rect x="34" y="34" width="12" height="66" fill="#64748b" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="82" y="34" width="12" height="66" fill="#64748b" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="55" y="48" width="18" height="20" rx="4" fill="#fbbf24" stroke="#3b2417" stroke-width="4"/>
    <circle cx="64" cy="57" r="3" fill="#3b2417"/>
  `),

  'chest_silver.png': wrapSpriteSvg(`
    <rect x="20" y="34" width="88" height="66" rx="12" fill="#94a3b8" stroke="#3b2417" stroke-width="5.5"/>
    <rect x="24" y="36" width="80" height="18" rx="6" fill="#e2e8f0"/>
    <path d="M20 56 L108 56" stroke="#3b2417" stroke-width="5"/>
    <rect x="34" y="34" width="12" height="66" fill="#475569" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="82" y="34" width="12" height="66" fill="#475569" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="54" y="46" width="20" height="24" rx="5" fill="#f8fafc" stroke="#3b2417" stroke-width="4"/>
    <polygon points="64,50 70,58 64,66 58,58" fill="#38bdf8" stroke="#3b2417" stroke-width="2.5"/>
  `),

  'chest_gold.png': wrapSpriteSvg(`
    <rect x="18" y="34" width="92" height="66" rx="13" fill="#eab308" stroke="#3b2417" stroke-width="5.5"/>
    <rect x="22" y="36" width="84" height="18" rx="6" fill="#fef08a"/>
    <path d="M18 56 L110 56" stroke="#3b2417" stroke-width="5"/>
    <rect x="33" y="34" width="12" height="66" fill="#b45309" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="83" y="34" width="12" height="66" fill="#b45309" stroke="#3b2417" stroke-width="3.5"/>
    <rect x="53" y="45" width="22" height="26" rx="6" fill="#fde047" stroke="#3b2417" stroke-width="4"/>
    <polygon points="64,49 71,58 64,67 57,58" fill="#ef4444" stroke="#3b2417" stroke-width="2.5"/>
    <path d="M26 22 L28 14 L30 22 L38 24 L30 26 L28 34 L26 26 L18 24 Z" fill="#fef08a"/>
    <path d="M98 24 L100 18 L102 24 L108 26 L102 28 L100 34 L98 28 L92 26 Z" fill="#fef08a"/>
  `),

  'stairs.png': wrapSpriteSvg(`
    <rect x="16" y="16" width="96" height="96" rx="10" fill="#475569" stroke="#1e293b" stroke-width="6"/>
    <rect x="24" y="24" width="80" height="80" rx="4" fill="#0f172a"/>
    <rect x="24" y="24" width="80" height="16" fill="#cbd5e1" stroke="#334155" stroke-width="3"/>
    <rect x="24" y="40" width="80" height="16" fill="#94a3b8" stroke="#334155" stroke-width="3"/>
    <rect x="24" y="56" width="80" height="16" fill="#64748b" stroke="#334155" stroke-width="3"/>
    <rect x="24" y="72" width="80" height="16" fill="#475569" stroke="#334155" stroke-width="3"/>
    <polygon points="64,96 52,82 76,82" fill="#fbbf24"/>
  `),

  'potion.png': wrapSpriteSvg(`
    <rect x="52" y="20" width="24" height="14" rx="3" fill="#b45309" stroke="#3b2417" stroke-width="4"/>
    <rect x="48" y="30" width="32" height="14" rx="4" fill="#bae6fd" stroke="#3b2417" stroke-width="4"/>
    <circle cx="64" cy="76" r="32" fill="#e0f2fe" stroke="#3b2417" stroke-width="5"/>
    <path d="M35 76 A29 29 0 0 0 93 76 Z" fill="#22c55e" stroke="#3b2417" stroke-width="3"/>
    <ellipse cx="52" cy="64" rx="7" ry="12" transform="rotate(-25 52 64)" fill="#ffffff" opacity="0.65"/>
    <path d="M58 78 L70 78 M64 72 L64 84" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
  `),

  'coin.png': wrapSpriteSvg(`
    <circle cx="64" cy="64" r="38" fill="#eab308" stroke="#3b2417" stroke-width="5.5"/>
    <circle cx="64" cy="64" r="28" fill="#fde047" stroke="#b45309" stroke-width="3"/>
    <rect x="57" y="46" width="14" height="36" rx="4" fill="#b45309"/>
    <ellipse cx="48" cy="44" rx="8" ry="4" transform="rotate(-30 48 44)" fill="#ffffff" opacity="0.7"/>
  `),

  'enemy_mushroom.png': wrapSpriteSvg(`
    <rect x="48" y="66" width="32" height="36" rx="12" fill="#fef3c7" stroke="#3b2417" stroke-width="5"/>
    <path d="M18 68 Q22 22 64 22 Q106 22 110 68 Z" fill="#9333ea" stroke="#3b2417" stroke-width="5.5" stroke-linejoin="round"/>
    <circle cx="44" cy="46" r="8" fill="#e9d5ff"/>
    <circle cx="80" cy="40" r="9" fill="#e9d5ff"/>
    <circle cx="64" cy="56" r="6" fill="#e9d5ff"/>
    <circle cx="55" cy="80" r="4" fill="#3b2417"/>
    <circle cx="73" cy="80" r="4" fill="#3b2417"/>
    <path d="M58 90 Q64 94 70 90" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>
  `),

  'enemy_bomb.png': wrapSpriteSvg(`
    <path d="M64 26 Q72 12 86 16" fill="none" stroke="#b45309" stroke-width="5" stroke-linecap="round"/>
    <polygon points="88,8 92,16 100,16 94,22 96,30 88,25 80,30 82,22 76,16 84,16" fill="#fb923c" stroke="#dc2626" stroke-width="2"/>
    <circle cx="64" cy="68" r="40" fill="#475569" stroke="#1e293b" stroke-width="5.5"/>
    <circle cx="48" cy="64" r="9" fill="#fef08a" stroke="#1e293b" stroke-width="3.5"/>
    <circle cx="80" cy="64" r="9" fill="#fef08a" stroke="#1e293b" stroke-width="3.5"/>
    <circle cx="50" cy="64" r="3.5" fill="#dc2626"/>
    <circle cx="78" cy="64" r="3.5" fill="#dc2626"/>
    <path d="M48 84 Q64 96 80 84" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
  `),

  'enemy_orc.png': wrapSpriteSvg(`
    <rect x="38" y="64" width="52" height="40" rx="14" fill="#7c2d12" stroke="#3b2417" stroke-width="5"/>
    <circle cx="64" cy="46" r="27" fill="#ea580c" stroke="#3b2417" stroke-width="5"/>
    <path d="M37 40 L64 22 L91 40 Z" fill="#64748b" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="37,38 22,18 44,28" fill="#fef3c7" stroke="#3b2417" stroke-width="3.5"/>
    <polygon points="91,38 106,18 84,28" fill="#fef3c7" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="53" cy="50" r="4.5" fill="#fef08a" stroke="#3b2417" stroke-width="2.5"/>
    <circle cx="75" cy="50" r="4.5" fill="#fef08a" stroke="#3b2417" stroke-width="2.5"/>
    <polygon points="50,65 55,56 60,65" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <polygon points="68,65 73,56 78,65" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
  `),

  'enemy_wizard.png': wrapSpriteSvg(`
    <path d="M36 62 L92 62 L100 108 L28 108 Z" fill="#4338ca" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="64" cy="54" r="22" fill="#1e1b4b" stroke="#3b2417" stroke-width="4.5"/>
    <circle cx="55" cy="56" r="4.5" fill="#fde047"/>
    <circle cx="73" cy="56" r="4.5" fill="#fde047"/>
    <polygon points="64,10 32,48 96,48" fill="#6366f1" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <ellipse cx="64" cy="48" rx="38" ry="8" fill="#4f46e5" stroke="#3b2417" stroke-width="4"/>
    <line x1="102" y1="42" x2="102" y2="106" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    <circle cx="102" cy="36" r="9" fill="#c084fc" stroke="#3b2417" stroke-width="3.5"/>
  `),

  'enemy_slime_knight.png': wrapSpriteSvg(`
    <path d="M64 46 Q88 56 102 74 Q106 106 64 106 Q22 106 26 74 Q40 56 64 46 Z" fill="#22c55e" stroke="#3b2417" stroke-width="5"/>
    <circle cx="50" cy="84" r="5" fill="#fff" stroke="#3b2417" stroke-width="2.5"/>
    <circle cx="78" cy="84" r="5" fill="#fff" stroke="#3b2417" stroke-width="2.5"/>
    <circle cx="50" cy="84" r="2" fill="#1c1917"/>
    <circle cx="78" cy="84" r="2" fill="#1c1917"/>
    <rect x="44" y="20" width="40" height="36" rx="14" fill="#cbd5e1" stroke="#3b2417" stroke-width="4.5"/>
    <rect x="50" y="34" width="28" height="8" rx="3" fill="#1e293b"/>
    <line x1="94" y1="22" x2="94" y2="62" stroke="#e2e8f0" stroke-width="6" stroke-linecap="round"/>
    <circle cx="34" cy="52" r="12" fill="#3b82f6" stroke="#3b2417" stroke-width="4"/>
  `),

  'enemy_mimic.png': wrapSpriteSvg(`
    <rect x="20" y="24" width="88" height="32" rx="10" fill="#b45309" stroke="#3b2417" stroke-width="5"/>
    <rect x="20" y="64" width="88" height="40" rx="10" fill="#92400e" stroke="#3b2417" stroke-width="5"/>
    <rect x="24" y="48" width="80" height="22" fill="#450a0a"/>
    <polygon points="32,50 38,62 44,50" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <polygon points="58,50 64,62 70,50" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <polygon points="84,50 90,62 96,50" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
    <path d="M52 64 Q64 92 76 64 Z" fill="#ef4444" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="44" cy="40" r="6" fill="#fde047" stroke="#3b2417" stroke-width="3"/>
    <circle cx="84" cy="40" r="6" fill="#fde047" stroke="#3b2417" stroke-width="3"/>
  `),

  'enemy_gargoyle.png': wrapSpriteSvg(`
    <path d="M44 58 L12 24 L18 70 L40 76 Z" fill="#64748b" stroke="#1e293b" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M84 58 L116 24 L110 70 L88 76 Z" fill="#64748b" stroke="#1e293b" stroke-width="4.5" stroke-linejoin="round"/>
    <rect x="42" y="54" width="44" height="48" rx="14" fill="#94a3b8" stroke="#1e293b" stroke-width="5"/>
    <circle cx="64" cy="42" r="22" fill="#94a3b8" stroke="#1e293b" stroke-width="5"/>
    <polygon points="48,28 38,12 56,22" fill="#475569" stroke="#1e293b" stroke-width="3.5"/>
    <polygon points="80,28 90,12 72,22" fill="#475569" stroke="#1e293b" stroke-width="3.5"/>
    <circle cx="55" cy="42" r="4.5" fill="#ef4444"/>
    <circle cx="73" cy="42" r="4.5" fill="#ef4444"/>
  `),

  'enemy_reaper.png': wrapSpriteSvg(`
    <path d="M36 50 Q64 20 92 50 L102 108 Q64 98 26 108 Z" fill="#1e1b4b" stroke="#09070d" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="64" cy="44" r="21" fill="#0f172a" stroke="#312e81" stroke-width="4"/>
    <circle cx="56" cy="46" r="4" fill="#38bdf8"/>
    <circle cx="72" cy="46" r="4" fill="#38bdf8"/>
    <line x1="104" y1="22" x2="90" y2="108" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    <path d="M104 22 Q54 10 38 42 Q76 34 102 36 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
  `),

  'enemy_king_slime.png': wrapSpriteSvg(`
    <path d="M64 34 Q78 48 96 58 Q114 70 112 92 Q110 114 64 114 Q18 114 16 92 Q14 70 32 58 Q50 48 64 34 Z" fill="#2563eb" stroke="#1e1b4b" stroke-width="5"/>
    <polygon points="44,36 48,14 58,26 64,10 70,26 80,14 84,36" fill="#facc15" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="48" cy="78" r="8" fill="#ffffff" stroke="#1e1b4b" stroke-width="3"/>
    <circle cx="80" cy="78" r="8" fill="#ffffff" stroke="#1e1b4b" stroke-width="3"/>
    <circle cx="49" cy="79" r="3.5" fill="#0f172a"/>
    <circle cx="79" cy="79" r="3.5" fill="#0f172a"/>
    <path d="M48 94 Q64 104 80 94" fill="none" stroke="#1e1b4b" stroke-width="4" stroke-linecap="round"/>
  `),

  'enemy_shaman.png': wrapSpriteSvg(`
    <path d="M36 62 L92 62 L102 110 L26 110 Z" fill="#15803d" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <ellipse cx="64" cy="46" rx="24" ry="26" fill="#fef3c7" stroke="#3b2417" stroke-width="5"/>
    <path d="M42 40 L86 40 L64 62 Z" fill="#ef4444" stroke="#3b2417" stroke-width="3"/>
    <circle cx="54" cy="46" r="4.5" fill="#1c1917"/>
    <circle cx="74" cy="46" r="4.5" fill="#1c1917"/>
    <line x1="104" y1="30" x2="104" y2="108" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
    <circle cx="104" cy="26" r="10" fill="#4ade80" stroke="#3b2417" stroke-width="3.5"/>
  `),

  'enemy_hellhound.png': wrapSpriteSvg(`
    <ellipse cx="64" cy="76" rx="30" ry="26" fill="#991b1b" stroke="#3b2417" stroke-width="5"/>
    <path d="M36 46 Q64 18 92 46 Q98 68 64 72 Q30 68 36 46 Z" fill="#f97316" stroke="#3b2417" stroke-width="4.5"/>
    <polygon points="40,42 32,16 54,30" fill="#dc2626" stroke="#3b2417" stroke-width="4"/>
    <polygon points="88,42 96,16 74,30" fill="#dc2626" stroke="#3b2417" stroke-width="4"/>
    <circle cx="64" cy="52" r="21" fill="#dc2626" stroke="#3b2417" stroke-width="4.5"/>
    <circle cx="55" cy="50" r="4" fill="#fde047"/>
    <circle cx="73" cy="50" r="4" fill="#fde047"/>
    <polygon points="56,64 60,72 64,64 68,72 72,64" fill="#ffffff" stroke="#3b2417" stroke-width="2"/>
  `),

  'enemy_chimera.png': wrapSpriteSvg(`
    <path d="M40 58 L10 30 L18 72 L40 76 Z" fill="#f59e0b" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M88 58 L118 30 L110 72 L88 76 Z" fill="#f59e0b" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <ellipse cx="64" cy="72" rx="24" ry="28" fill="#ea580c" stroke="#3b2417" stroke-width="5"/>
    <circle cx="64" cy="44" r="22" fill="#fb923c" stroke="#3b2417" stroke-width="5"/>
    <polygon points="64,18 54,30 74,30" fill="#fde047" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="55" cy="44" r="4.5" fill="#fef08a" stroke="#3b2417" stroke-width="2.5"/>
    <circle cx="73" cy="44" r="4.5" fill="#fef08a" stroke="#3b2417" stroke-width="2.5"/>
    <path d="M54 56 Q64 62 74 56" fill="none" stroke="#3b2417" stroke-width="3.5" stroke-linecap="round"/>
  `),

  'enemy_living_armor.png': wrapSpriteSvg(`
    <rect x="34" y="48" width="60" height="58" rx="14" fill="#3b82f6" stroke="#1e293b" stroke-width="5"/>
    <rect x="44" y="18" width="40" height="36" rx="12" fill="#60a5fa" stroke="#1e293b" stroke-width="5"/>
    <rect x="50" y="34" width="28" height="8" rx="3" fill="#0f172a"/>
    <circle cx="56" cy="38" r="2.5" fill="#fde047"/>
    <circle cx="72" cy="38" r="2.5" fill="#fde047"/>
    <line x1="104" y1="22" x2="98" y2="96" stroke="#e2e8f0" stroke-width="8" stroke-linecap="round"/>
    <circle cx="28" cy="78" r="14" fill="#1d4ed8" stroke="#1e293b" stroke-width="4"/>
  `),

  'enemy_medusa.png': wrapSpriteSvg(`
    <path d="M36 62 L92 62 L98 110 L30 110 Z" fill="#166534" stroke="#3b2417" stroke-width="5"/>
    <path d="M32 34 Q24 14 44 22 M96 34 Q104 14 84 22 M48 24 Q44 8 60 16 M80 24 Q84 8 68 16" fill="none" stroke="#22c55e" stroke-width="8" stroke-linecap="round"/>
    <circle cx="64" cy="46" r="24" fill="#bbf7d0" stroke="#3b2417" stroke-width="5"/>
    <circle cx="54" cy="46" r="5" fill="#eab308" stroke="#3b2417" stroke-width="2.5"/>
    <circle cx="74" cy="46" r="5" fill="#eab308" stroke="#3b2417" stroke-width="2.5"/>
    <path d="M56 58 Q64 62 72 58" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>
  `),

  'enemy_blizzard_man.png': wrapSpriteSvg(`
    <path d="M36 60 Q64 46 92 60 L102 108 L26 108 Z" fill="#0284c7" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="64,12 86,44 64,66 42,44" fill="#7dd3fc" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="56" cy="44" r="4" fill="#0f172a"/>
    <circle cx="72" cy="44" r="4" fill="#0f172a"/>
    <circle cx="26" cy="44" r="6" fill="#bae6fd"/>
    <circle cx="102" cy="44" r="6" fill="#bae6fd"/>
  `),

  'enemy_devil_armor.png': wrapSpriteSvg(`
    <rect x="32" y="48" width="64" height="60" rx="14" fill="#581c87" stroke="#09070d" stroke-width="5.5"/>
    <rect x="42" y="18" width="44" height="36" rx="12" fill="#7e22ce" stroke="#09070d" stroke-width="5"/>
    <polygon points="44,24 30,8 54,18" fill="#fde047" stroke="#09070d" stroke-width="3.5"/>
    <polygon points="84,24 98,8 74,18" fill="#fde047" stroke="#09070d" stroke-width="3.5"/>
    <rect x="48" y="34" width="32" height="8" rx="3" fill="#09070d"/>
    <circle cx="56" cy="38" r="3" fill="#ef4444"/>
    <circle cx="72" cy="38" r="3" fill="#ef4444"/>
  `),

  'enemy_killer_machine.png': wrapSpriteSvg(`
    <rect x="34" y="46" width="60" height="58" rx="12" fill="#0284c7" stroke="#0f172a" stroke-width="5"/>
    <circle cx="64" cy="36" r="20" fill="#38bdf8" stroke="#0f172a" stroke-width="5"/>
    <rect x="48" y="30" width="32" height="10" rx="4" fill="#0f172a"/>
    <circle cx="64" cy="35" r="4.5" fill="#ef4444"/>
    <line x1="20" y1="38" x2="34" y2="82" stroke="#e2e8f0" stroke-width="8" stroke-linecap="round"/>
    <line x1="108" y1="38" x2="94" y2="82" stroke="#e2e8f0" stroke-width="8" stroke-linecap="round"/>
    <circle cx="64" cy="74" r="10" fill="#fde047" stroke="#0f172a" stroke-width="3.5"/>
  `),

  'enemy_dark_knight.png': wrapSpriteSvg(`
    <path d="M26 60 L102 60 L110 112 L18 112 Z" fill="#991b1b" stroke="#09070d" stroke-width="5"/>
    <rect x="38" y="52" width="52" height="54" rx="12" fill="#1e293b" stroke="#09070d" stroke-width="5"/>
    <circle cx="64" cy="38" r="22" fill="#334155" stroke="#09070d" stroke-width="5"/>
    <rect x="48" y="34" width="32" height="8" rx="3" fill="#09070d"/>
    <circle cx="56" cy="38" r="2.8" fill="#f87171"/>
    <circle cx="72" cy="38" r="2.8" fill="#f87171"/>
    <line x1="104" y1="18" x2="94" y2="92" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round"/>
  `),

  'enemy_archdemon.png': wrapSpriteSvg(`
    <path d="M36 52 L10 24 L18 76 L40 80 Z" fill="#7f1d1d" stroke="#09070d" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M92 52 L118 24 L110 76 L88 80 Z" fill="#7f1d1d" stroke="#09070d" stroke-width="4.5" stroke-linejoin="round"/>
    <ellipse cx="64" cy="76" rx="28" ry="30" fill="#b91c1c" stroke="#09070d" stroke-width="5"/>
    <circle cx="64" cy="44" r="22" fill="#dc2626" stroke="#09070d" stroke-width="5"/>
    <path d="M46 28 Q30 6 52 20" fill="none" stroke="#fde047" stroke-width="7" stroke-linecap="round"/>
    <path d="M82 28 Q98 6 76 20" fill="none" stroke="#fde047" stroke-width="7" stroke-linecap="round"/>
    <circle cx="55" cy="44" r="4.5" fill="#fde047"/>
    <circle cx="73" cy="44" r="4.5" fill="#fde047"/>
  `),

  'enemy_red_dragon.png': wrapSpriteSvg(`
    <path d="M38 56 L6 18 L14 78 L40 82 Z" fill="#b91c1c" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <path d="M90 56 L122 18 L114 78 L88 82 Z" fill="#b91c1c" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    <ellipse cx="64" cy="80" rx="28" ry="30" fill="#991b1b" stroke="#3b2417" stroke-width="5"/>
    <ellipse cx="64" cy="84" rx="16" ry="20" fill="#fde047"/>
    <circle cx="64" cy="42" r="25" fill="#dc2626" stroke="#3b2417" stroke-width="5"/>
    <polygon points="44,24 28,6 54,18" fill="#fbbf24" stroke="#3b2417" stroke-width="4"/>
    <polygon points="84,24 100,6 74,18" fill="#fbbf24" stroke="#3b2417" stroke-width="4"/>
    <circle cx="54" cy="40" r="5" fill="#fef08a"/>
    <circle cx="74" cy="40" r="5" fill="#fef08a"/>
    <circle cx="54" cy="40" r="2" fill="#1c1917"/>
    <circle cx="74" cy="40" r="2" fill="#1c1917"/>
  `)
};

const ICONS = {
  'icon_sword.png': wrapSpriteSvg(`
    <g transform="rotate(45 64 64)">
      <rect x="56" y="14" width="16" height="68" rx="4" fill="#e2e8f0" stroke="#3b2417" stroke-width="5"/>
      <polygon points="56,18 64,4 72,18" fill="#f8fafc" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
      <line x1="64" y1="20" x2="64" y2="76" stroke="#94a3b8" stroke-width="3"/>
      <rect x="40" y="78" width="48" height="11" rx="5" fill="#fbbf24" stroke="#3b2417" stroke-width="4.5"/>
      <rect x="58" y="89" width="12" height="20" rx="3" fill="#92400e" stroke="#3b2417" stroke-width="4"/>
      <circle cx="64" cy="112" r="7" fill="#fbbf24" stroke="#3b2417" stroke-width="4"/>
    </g>
  `, 96),

  'icon_axe.png': wrapSpriteSvg(`
    <g transform="rotate(35 64 64)">
      <rect x="58" y="16" width="12" height="96" rx="5" fill="#92400e" stroke="#3b2417" stroke-width="4.5"/>
      <path d="M68 24 Q108 16 106 54 Q88 64 68 52 Z" fill="#cbd5e1" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
      <path d="M60 24 Q24 18 26 52 Q42 62 60 52 Z" fill="#94a3b8" stroke="#3b2417" stroke-width="5" stroke-linejoin="round"/>
    </g>
  `, 96),

  'icon_spear.png': wrapSpriteSvg(`
    <g transform="rotate(42 64 64)">
      <rect x="59" y="34" width="10" height="82" rx="4" fill="#92400e" stroke="#3b2417" stroke-width="4"/>
      <polygon points="64,6 48,40 64,34 80,40" fill="#e2e8f0" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    </g>
  `, 96),

  'icon_whip.png': wrapSpriteSvg(`
    <rect x="22" y="84" width="26" height="14" rx="5" transform="rotate(-35 35 91)" fill="#92400e" stroke="#3b2417" stroke-width="4"/>
    <path d="M44 82 Q78 60 64 42 Q50 26 84 22 Q108 22 104 46" fill="none" stroke="#d97706" stroke-width="9" stroke-linecap="round"/>
    <path d="M44 82 Q78 60 64 42 Q50 26 84 22 Q108 22 104 46" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>
  `, 96),

  'icon_ice_staff.png': wrapSpriteSvg(`
    <g transform="rotate(35 64 64)">
      <rect x="58" y="42" width="12" height="72" rx="5" fill="#1e3a8a" stroke="#3b2417" stroke-width="4.5"/>
      <polygon points="64,12 84,34 64,56 44,34" fill="#38bdf8" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="64,20 74,34 64,48 54,34" fill="#e0f2fe"/>
    </g>
  `, 96),

  'icon_thunder_staff.png': wrapSpriteSvg(`
    <g transform="rotate(35 64 64)">
      <rect x="58" y="44" width="12" height="70" rx="5" fill="#475569" stroke="#3b2417" stroke-width="4.5"/>
      <polygon points="70,12 46,38 62,38 52,58 84,30 66,30" fill="#fde047" stroke="#3b2417" stroke-width="4" stroke-linejoin="round"/>
    </g>
  `, 96),

  'icon_orb.png': wrapSpriteSvg(`
    <circle cx="64" cy="64" r="34" fill="#818cf8" stroke="#3b2417" stroke-width="5"/>
    <circle cx="64" cy="64" r="22" fill="#c084fc"/>
    <ellipse cx="52" cy="50" rx="10" ry="6" transform="rotate(-30 52 50)" fill="#ffffff" opacity="0.75"/>
    <ellipse cx="64" cy="64" rx="48" ry="14" transform="rotate(-20 64 64)" fill="none" stroke="#fde047" stroke-width="5"/>
  `, 96),

  'icon_bomb.png': wrapSpriteSvg(`
    <path d="M64 32 Q74 16 92 20" fill="none" stroke="#92400e" stroke-width="6" stroke-linecap="round"/>
    <circle cx="96" cy="20" r="8" fill="#fb923c" stroke="#ef4444" stroke-width="2.5"/>
    <circle cx="60" cy="70" r="34" fill="#334155" stroke="#1e293b" stroke-width="5.5"/>
    <ellipse cx="48" cy="56" rx="8" ry="5" transform="rotate(-30 48 56)" fill="#94a3b8" opacity="0.6"/>
  `, 96),

  'icon_staff.png': wrapSpriteSvg(`
    <g transform="rotate(35 64 64)">
      <rect x="58" y="42" width="12" height="72" rx="5" fill="#78350f" stroke="#3b2417" stroke-width="4.5"/>
      <circle cx="64" cy="34" r="18" fill="#ef4444" stroke="#3b2417" stroke-width="5"/>
      <circle cx="58" cy="28" r="5.5" fill="#fecaca" opacity="0.8"/>
      <path d="M46 42 Q64 54 82 42" fill="none" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/>
    </g>
  `, 96),

  'icon_holy_staff.png': wrapSpriteSvg(`
    <g transform="rotate(35 64 64)">
      <rect x="58" y="46" width="12" height="68" rx="5" fill="#f8fafc" stroke="#3b2417" stroke-width="4.5"/>
      <path d="M48 36 Q24 22 30 46 Q42 52 52 46 Z" fill="#fde047" stroke="#3b2417" stroke-width="4"/>
      <path d="M80 36 Q104 22 98 46 Q86 52 76 46 Z" fill="#fde047" stroke="#3b2417" stroke-width="4"/>
      <circle cx="64" cy="34" r="15" fill="#bae6fd" stroke="#3b2417" stroke-width="5"/>
      <circle cx="60" cy="30" r="4" fill="#ffffff"/>
    </g>
  `, 96),

  'icon_bow.png': wrapSpriteSvg(`
    <g transform="rotate(-15 64 64)">
      <path d="M36 22 Q98 64 36 106" fill="none" stroke="#92400e" stroke-width="10" stroke-linecap="round"/>
      <path d="M36 22 Q98 64 36 106" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>
      <line x1="36" y1="22" x2="36" y2="106" stroke="#e2e8f0" stroke-width="3"/>
      <line x1="22" y1="64" x2="104" y2="64" stroke="#d97706" stroke-width="5" stroke-linecap="round"/>
      <polygon points="110,64 94,54 94,74" fill="#cbd5e1" stroke="#3b2417" stroke-width="3.5"/>
    </g>
  `, 96),

  'icon_claw.png': wrapSpriteSvg(`
    <rect x="24" y="64" width="44" height="36" rx="10" fill="#78350f" stroke="#3b2417" stroke-width="5"/>
    <path d="M40 66 L54 18 L66 64 Z" fill="#e2e8f0" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M58 68 L80 22 L84 68 Z" fill="#cbd5e1" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <path d="M72 74 L106 38 L94 82 Z" fill="#94a3b8" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
  `, 96),

  'icon_armor.png': wrapSpriteSvg(`
    <path d="M24 32 L46 22 L64 34 L82 22 L104 32 L98 60 L88 58 L88 106 L40 106 L40 58 L30 60 Z" fill="#94a3b8" stroke="#3b2417" stroke-width="5.5" stroke-linejoin="round"/>
    <path d="M46 38 L64 50 L82 38" fill="none" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/>
    <rect x="40" y="84" width="48" height="10" fill="#78350f" stroke="#3b2417" stroke-width="3.5"/>
    <circle cx="64" cy="89" r="5" fill="#fbbf24" stroke="#3b2417" stroke-width="2.5"/>
  `, 96),

  'icon_shield.png': wrapSpriteSvg(`
    <path d="M26 24 L102 24 L100 66 Q96 98 64 112 Q32 98 28 66 Z" fill="#3b82f6" stroke="#3b2417" stroke-width="5.5" stroke-linejoin="round"/>
    <path d="M36 34 L92 34 L90 64 Q86 88 64 100 Q42 88 38 64 Z" fill="#60a5fa" stroke="#fbbf24" stroke-width="5" stroke-linejoin="round"/>
    <polygon points="64,46 69,58 82,58 72,66 76,78 64,70 52,78 56,66 46,58 59,58" fill="#fef08a" stroke="#3b2417" stroke-width="2.5"/>
  `, 96),

  'icon_accessory.png': wrapSpriteSvg(`
    <circle cx="64" cy="70" r="30" fill="none" stroke="#eab308" stroke-width="14"/>
    <circle cx="64" cy="70" r="37" fill="none" stroke="#3b2417" stroke-width="4.5"/>
    <circle cx="64" cy="70" r="23" fill="none" stroke="#3b2417" stroke-width="4.5"/>
    <polygon points="64,20 82,36 64,52 46,36" fill="#38bdf8" stroke="#3b2417" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="64,24 72,36 64,44 56,36" fill="#bae6fd"/>
  `, 96)
};

const TILES = {
  'tile_ruins_floor.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#57534e"/>
    <rect x="2" y="2" width="60" height="60" rx="4" fill="#6b655e" stroke="#44403c" stroke-width="2"/>
    <rect x="66" y="2" width="60" height="60" rx="4" fill="#625d57" stroke="#44403c" stroke-width="2"/>
    <rect x="2" y="66" width="60" height="60" rx="4" fill="#615c56" stroke="#44403c" stroke-width="2"/>
    <rect x="66" y="66" width="60" height="60" rx="4" fill="#6e6860" stroke="#44403c" stroke-width="2"/>
    <path d="M18 18 L34 28 L28 38" fill="none" stroke="#44403c" stroke-width="2" opacity="0.6"/>
  `),
  'tile_ruins_wall.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#292524"/>
    <rect x="4" y="4" width="120" height="84" rx="6" fill="#44403c" stroke="#1c1917" stroke-width="4"/>
    <rect x="10" y="10" width="52" height="32" rx="3" fill="#57534e"/>
    <rect x="66" y="10" width="52" height="32" rx="3" fill="#4f4a45"/>
    <rect x="10" y="46" width="108" height="34" rx="3" fill="#524d47"/>
    <rect x="4" y="88" width="120" height="36" rx="4" fill="#292524" stroke="#1c1917" stroke-width="3"/>
  `),
  'tile_cave_floor.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#5c4738"/>
    <circle cx="30" cy="34" r="10" fill="#6b5342"/>
    <circle cx="96" cy="48" r="14" fill="#513d30"/>
    <circle cx="52" cy="96" r="12" fill="#6a5241"/>
    <ellipse cx="88" cy="100" rx="8" ry="5" fill="#4d7c0f" opacity="0.55"/>
    <ellipse cx="22" cy="84" rx="6" ry="4" fill="#65a30d" opacity="0.5"/>
  `),
  'tile_cave_wall.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#2e221b"/>
    <path d="M8 10 Q64 2 120 12 L122 96 Q64 114 6 96 Z" fill="#4a372b" stroke="#1f1611" stroke-width="5"/>
    <path d="M18 20 Q48 12 68 28 Q38 42 18 20 Z" fill="#65a30d" opacity="0.75"/>
    <circle cx="92" cy="48" r="16" fill="#5c4536"/>
  `),
  'tile_lava_floor.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#2b2124"/>
    <rect x="4" y="4" width="58" height="58" rx="6" fill="#3a2d31"/>
    <rect x="66" y="4" width="58" height="58" rx="6" fill="#33272b"/>
    <rect x="4" y="66" width="58" height="58" rx="6" fill="#34282c"/>
    <rect x="66" y="66" width="58" height="58" rx="6" fill="#3d2f33"/>
    <path d="M12 64 L54 64 L78 96" fill="none" stroke="#f97316" stroke-width="2.5" opacity="0.55"/>
  `),
  'tile_lava_wall.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#181014"/>
    <rect x="6" y="6" width="116" height="92" rx="10" fill="#332026" stroke="#140c0f" stroke-width="4"/>
    <path d="M24 28 L46 54 L36 82" fill="none" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
    <path d="M82 22 L96 58 L78 88" fill="none" stroke="#f97316" stroke-width="3.5" stroke-linecap="round"/>
  `),
  'tile_abyss_floor.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#231c3d"/>
    <rect x="4" y="4" width="120" height="120" rx="4" fill="#2c244d" stroke="#1a1430" stroke-width="3"/>
    <polygon points="64,20 108,64 64,108 20,64" fill="none" stroke="#6d28d9" stroke-width="2" opacity="0.5"/>
  `),
  'tile_abyss_wall.png': wrapTileSvg(`
    <rect width="128" height="128" fill="#130e24"/>
    <rect x="6" y="6" width="116" height="92" rx="6" fill="#241a45" stroke="#0d091a" stroke-width="4"/>
    <polygon points="64,26 84,52 64,78 44,52" fill="none" stroke="#a855f7" stroke-width="3.5"/>
    <circle cx="64" cy="52" r="6" fill="#c084fc"/>
  `)
};

const BACKGROUNDS = {
  'title_bg.png': wrapBgSvg(`
    <defs>
      <linearGradient id="tbg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1e1b2e"/>
        <stop offset="60%" stop-color="#2c2233"/>
        <stop offset="100%" stop-color="#16121b"/>
      </linearGradient>
      <radialGradient id="torch1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#tbg)"/>
    <path d="M360 720 L360 280 Q640 120 920 280 L920 720 Z" fill="#120f18" stroke="#44403c" stroke-width="24"/>
    <path d="M440 720 L440 320 Q640 190 840 320 L840 720 Z" fill="#09070d"/>
    <circle cx="310" cy="360" r="180" fill="url(#torch1)"/>
    <circle cx="970" cy="360" r="180" fill="url(#torch1)"/>
    <rect x="298" y="370" width="24" height="75" rx="6" fill="#78350f"/>
    <ellipse cx="310" cy="355" rx="18" ry="28" fill="#fbbf24"/>
    <rect x="958" y="370" width="24" height="75" rx="6" fill="#78350f"/>
    <ellipse cx="970" cy="355" rx="18" ry="28" fill="#fbbf24"/>
    <rect x="460" y="640" width="360" height="24" fill="#44403c"/>
    <rect x="490" y="664" width="300" height="28" fill="#57534e"/>
    <rect x="520" y="692" width="240" height="28" fill="#6b655e"/>
  `),
  'camp_bg.png': wrapBgSvg(`
    <defs>
      <radialGradient id="fireGlow" cx="50%" cy="62%" r="52%">
        <stop offset="0%" stop-color="#fb923c" stop-opacity="0.7"/>
        <stop offset="45%" stop-color="#b45309" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#1c1917" stop-opacity="0.95"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="720" fill="#1c1917"/>
    <rect width="1280" height="720" fill="url(#fireGlow)"/>
    <ellipse cx="640" cy="560" rx="460" ry="120" fill="#292524" opacity="0.65"/>
    <rect x="580" y="510" width="120" height="22" rx="8" transform="rotate(-12 640 520)" fill="#78350f"/>
    <rect x="580" y="510" width="120" height="22" rx="8" transform="rotate(14 640 520)" fill="#92400e"/>
    <path d="M640 360 Q690 430 670 500 Q640 525 610 500 Q590 430 640 360 Z" fill="#f97316"/>
    <path d="M640 405 Q672 450 660 498 Q640 512 620 498 Q608 450 640 405 Z" fill="#fde047"/>
  `)
};

async function main() {
  const missingOnly = process.argv.includes('--missing-only');
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let count = 0;

  const shouldWrite = (outPath) => !missingOnly || !fs.existsSync(outPath);

  for (const [name, svg] of Object.entries(SPRITES)) {
    const out = path.join(OUT_DIR, name);
    if (!shouldWrite(out)) continue;
    await sharp(Buffer.from(svg)).resize(128, 128).png().toFile(out);
    count++;
  }
  for (const [name, svg] of Object.entries(ICONS)) {
    const out = path.join(OUT_DIR, name);
    if (!shouldWrite(out)) continue;
    await sharp(Buffer.from(svg)).resize(96, 96).png().toFile(out);
    count++;
  }
  for (const [name, svg] of Object.entries(TILES)) {
    const out = path.join(OUT_DIR, name);
    if (!shouldWrite(out)) continue;
    await sharp(Buffer.from(svg)).resize(128, 128).png().toFile(out);
    count++;
  }
  for (const [name, svg] of Object.entries(BACKGROUNDS)) {
    const out = path.join(OUT_DIR, name);
    if (!shouldWrite(out)) continue;
    await sharp(Buffer.from(svg)).resize(1280, 720).png().toFile(out);
    count++;
  }

  const favOut = path.resolve('public/favicon.png');
  if (shouldWrite(favOut)) {
    const faviconSvg = wrapSpriteSvg(`
      <rect x="8" y="8" width="112" height="112" rx="26" fill="#2b213a" stroke="#eab308" stroke-width="6"/>
      <rect x="24" y="42" width="80" height="58" rx="11" fill="#eab308" stroke="#3b2417" stroke-width="5"/>
      <rect x="28" y="44" width="72" height="16" rx="5" fill="#fef08a"/>
      <path d="M24 62 L104 62" stroke="#3b2417" stroke-width="4.5"/>
      <rect x="54" y="54" width="20" height="22" rx="5" fill="#fde047" stroke="#3b2417" stroke-width="3.5"/>
      <polygon points="64,58 70,65 64,72 58,65" fill="#ef4444"/>
      <path d="M88 18 L92 10 L96 18 L104 22 L96 26 L92 34 L88 26 L80 22 Z" fill="#fef08a"/>
    `);
    await sharp(Buffer.from(faviconSvg)).resize(180, 180).png().toFile(favOut);
    count++;
  }

  console.log(`Generated ${count} placeholder fantasy assets in ${OUT_DIR} (missingOnly=${missingOnly})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
