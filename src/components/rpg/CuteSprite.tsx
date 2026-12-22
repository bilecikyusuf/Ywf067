import {
  SHOP_ITEMS,
  type EnemyKind,
  type HairStyle,
  type HeroGender,
  type PetKind,
} from '../../types/rpg';

interface HeroSpriteProps {
  gender?: HeroGender;
  hairStyle: HairStyle;
  hairColor: string;
  outfitColor: string;
  equippedOutfit?: string | null;
  equippedHat?: string | null;
  equippedWeapon?: string | null;
  size?: number;
  facing?: 'left' | 'right';
  walking?: boolean;
  hurt?: boolean;
}

export function CuteHeroSprite({
  gender = 'boy',
  hairStyle,
  hairColor,
  outfitColor,
  equippedOutfit,
  equippedHat,
  equippedWeapon,
  size = 88,
  facing = 'right',
  walking = false,
  hurt = false,
}: HeroSpriteProps) {
  const activeOutfit = equippedOutfit
    ? SHOP_ITEMS.find((i) => i.id === equippedOutfit)?.color ?? outfitColor
    : outfitColor;
  const activeHat = equippedHat ? SHOP_ITEMS.find((i) => i.id === equippedHat) : null;
  const activeWeapon = equippedWeapon ? SHOP_ITEMS.find((i) => i.id === equippedWeapon) : null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`select-none transition-transform duration-150 ${walking ? 'animate-bounce' : ''} ${
        hurt ? 'animate-shake' : ''
      }`}
      style={{ transform: facing === 'left' ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      {/* Ground Shadow */}
      <ellipse cx="50" cy="91" rx="24" ry="6" fill="rgba(15,23,42,0.18)" />

      {/* Royal / Star Cape */}
      {(equippedOutfit === 'outfit_royal' || equippedOutfit === 'outfit_star') && (
        <path
          d="M28 56 Q18 78 29 89 L49 82 L44 54 Z"
          fill={equippedOutfit === 'outfit_star' ? '#5b21b6' : '#991b1b'}
        />
      )}

      {/* Back ponytail */}
      {hairStyle === 'ponytail' && (
        <path
          d="M28 30 Q14 38 18 62 Q26 60 32 45 Z"
          fill={hairColor}
          stroke="#0f172a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {/* Boots */}
      <rect x="36" y="80" width="11" height="10" rx="5" fill="#451a03" />
      <rect x="53" y="80" width="11" height="10" rx="5" fill="#451a03" />

      {/* Tunic or Cute Dress */}
      {gender === 'girl' ? (
        <path
          d="M35 53 Q50 48 65 53 L74 83 Q50 87 26 83 Z"
          fill={activeOutfit}
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M31 54 Q50 48 69 54 L66 82 L34 82 Z"
          fill={activeOutfit}
          stroke="#0f172a"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}

      {/* Belt & Buckle */}
      <rect x={gender === 'girl' ? 35 : 33} y="67" width={gender === 'girl' ? 30 : 34} height="5.5" rx="2" fill="#78350f" />
      <rect x="46" y="66" width="8" height="7.5" rx="1.5" fill="#fbbf24" />

      {/* Weapon */}
      {activeWeapon?.id === 'weapon_sun' || activeWeapon?.id === 'weapon_rainbow' ? (
        <g transform="translate(72, 20) rotate(16)">
          <rect x="2" y="28" width="6" height="18" rx="2" fill="#78350f" />
          <rect x="-4" y="26" width="18" height="5" rx="2" fill="#fbbf24" />
          <path
            d="M5 -2 L11 26 L-1 26 Z"
            fill={activeWeapon.id === 'weapon_rainbow' ? '#ec4899' : '#fb923c'}
            stroke={activeWeapon.id === 'weapon_rainbow' ? '#701a75' : '#9a3412'}
            strokeWidth="1.5"
          />
        </g>
      ) : (
        <g transform="translate(72, 24) rotate(12)">
          <rect x="2" y="10" width="6" height="46" rx="3" fill={activeWeapon ? '#0284c7' : '#854d0e'} />
          <circle cx="5" cy="9" r="7" fill={activeWeapon ? '#38bdf8' : '#fbbf24'} stroke="#0f172a" strokeWidth="2" />
        </g>
      )}

      {/* Arms */}
      <circle cx="30" cy="63" r="6" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />
      <circle cx="71" cy="62" r="6" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />

      {/* Head */}
      <circle cx="50" cy="36" r="22" fill="#fed7aa" stroke="#0f172a" strokeWidth="2.5" />

      {/* Hair styles */}
      {hairStyle === 'short' && (
        <path
          d="M27 36 Q28 12 50 12 Q72 12 73 36 Q66 24 50 25 Q35 24 27 36 Z"
          fill={hairColor}
          stroke="#0f172a"
          strokeWidth="2.2"
        />
      )}
      {hairStyle === 'curly' && (
        <g fill={hairColor} stroke="#0f172a" strokeWidth="2">
          <circle cx="33" cy="22" r="10" />
          <circle cx="45" cy="16" r="10" />
          <circle cx="58" cy="17" r="10" />
          <circle cx="68" cy="25" r="9" />
          <circle cx="29" cy="32" r="7" />
        </g>
      )}
      {hairStyle === 'long' && (
        <g>
          <path d="M26 32 Q22 58 32 66 L36 42 Z" fill={hairColor} stroke="#0f172a" strokeWidth="2" />
          <path d="M74 32 Q78 58 68 66 L64 42 Z" fill={hairColor} stroke="#0f172a" strokeWidth="2" />
          <path
            d="M27 34 Q28 10 50 11 Q72 10 73 34 Q63 22 50 24 Q37 22 27 34 Z"
            fill={hairColor}
            stroke="#0f172a"
            strokeWidth="2.2"
          />
        </g>
      )}
      {hairStyle === 'spiky' && (
        <path
          d="M26 35 L23 20 L34 22 L38 8 L48 18 L55 7 L62 19 L74 14 L73 35 Q62 24 50 25 Q37 24 26 35 Z"
          fill={hairColor}
          stroke="#0f172a"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}
      {hairStyle === 'bun' && (
        <g>
          <circle cx="50" cy="10" r="9" fill={hairColor} stroke="#0f172a" strokeWidth="2" />
          <path
            d="M27 35 Q28 14 50 14 Q72 14 73 35 Q62 24 50 25 Q37 24 27 35 Z"
            fill={hairColor}
            stroke="#0f172a"
            strokeWidth="2.2"
          />
        </g>
      )}
      {hairStyle === 'ponytail' && (
        <path
          d="M27 35 Q28 13 50 13 Q72 13 73 35 Q63 23 50 25 Q37 23 27 35 Z"
          fill={hairColor}
          stroke="#0f172a"
          strokeWidth="2.2"
        />
      )}
      {hairStyle === 'buns' && (
        <g>
          <circle cx="28" cy="17" r="9" fill={hairColor} stroke="#0f172a" strokeWidth="2" />
          <circle cx="72" cy="17" r="9" fill={hairColor} stroke="#0f172a" strokeWidth="2" />
          <path
            d="M27 35 Q28 14 50 14 Q72 14 73 35 Q62 24 50 25 Q37 24 27 35 Z"
            fill={hairColor}
            stroke="#0f172a"
            strokeWidth="2.2"
          />
        </g>
      )}

      {/* Girl hair ribbon bow when no hat is equipped */}
      {gender === 'girl' && !activeHat && (
        <g transform="translate(62, 16) rotate(14)">
          <ellipse cx="-6" cy="0" rx="6" ry="4" fill="#fb7185" stroke="#881337" strokeWidth="1.4" />
          <ellipse cx="6" cy="0" rx="6" ry="4" fill="#fb7185" stroke="#881337" strokeWidth="1.4" />
          <circle cx="0" cy="0" r="2.8" fill="#ffe4e6" stroke="#881337" strokeWidth="1.2" />
        </g>
      )}

      {/* Equipped Hats */}
      {activeHat?.id === 'hat_wizard' && (
        <g>
          <ellipse cx="50" cy="20" rx="28" ry="6" fill="#1e3a8a" stroke="#0f172a" strokeWidth="2" />
          <path d="M32 20 L52 -2 L68 20 Z" fill="#1d4ed8" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="51" cy="11" r="3" fill="#fbbf24" />
        </g>
      )}
      {activeHat?.id === 'hat_crown' && (
        <path
          d="M34 19 L36 6 L45 14 L50 3 L55 14 L64 6 L66 19 Z"
          fill="#fbbf24"
          stroke="#92400e"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {activeHat?.id === 'hat_celestial' && (
        <g>
          <path
            d="M31 20 L35 5 L44 13 L50 0 L56 13 L65 5 L69 20 Z"
            fill="#38bdf8"
            stroke="#0c4a6e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="11" r="3.4" fill="#fef08a" />
        </g>
      )}

      {/* Eyes & cute rosy cheeks (+ eyelashes for girl) */}
      <circle cx="42" cy="39" r="3.4" fill="#0f172a" />
      <circle cx="59" cy="39" r="3.4" fill="#0f172a" />
      <circle cx="43.2" cy="37.8" r="1.2" fill="#ffffff" />
      <circle cx="60.2" cy="37.8" r="1.2" fill="#ffffff" />
      {gender === 'girl' && (
        <g stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round">
          <line x1="38.5" y1="36.5" x2="36.5" y2="34.8" />
          <line x1="62.5" y1="36.5" x2="64.5" y2="34.8" />
        </g>
      )}
      <ellipse cx="36" cy="45" rx="4" ry="2.2" fill="#fda4af" opacity={gender === 'girl' ? 0.85 : 0.65} />
      <ellipse cx="64" cy="45" rx="4" ry="2.2" fill="#fda4af" opacity={gender === 'girl' ? 0.85 : 0.65} />
      <path d="M45 46 Q50 51 55 46" stroke="#7c2d12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function WiseOldManSprite({
  size = 84,
  talking = false,
  waving = false,
}: {
  size?: number;
  talking?: boolean;
  waving?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={waving ? 'animate-elder-bob' : ''}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="91" rx="25" ry="6" fill="rgba(15,23,42,0.18)" />
      {/* Staff */}
      <g className={waving ? 'animate-elder-wave' : ''}>
        <rect x="74" y="20" width="6" height="68" rx="3" fill="#78350f" />
        <circle cx="77" cy="18" r="7" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
        <circle cx="75" cy="15" r="2.2" fill="#e0f2fe" />
      </g>
      {/* Waving left hand */}
      <g className={waving ? 'animate-elder-wave' : ''}>
        <circle cx="22" cy="58" r="6" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />
      </g>
      {/* Robe */}
      <path d="M26 52 Q50 44 74 52 L76 88 L24 88 Z" fill="#2563eb" stroke="#0f172a" strokeWidth="2.5" />
      <path d="M44 50 L56 50 L58 88 L42 88 Z" fill="#1e3a8a" />
      {/* Golden star sash */}
      <circle cx="50" cy="68" r="4" fill="#fbbf24" />
      {/* Head */}
      <circle cx="50" cy="35" r="20" fill="#fed7aa" stroke="#0f172a" strokeWidth="2.5" />
      {/* Fluffy White Beard */}
      <path d="M32 42 Q32 72 50 74 Q68 72 68 42 Q58 50 50 48 Q42 50 32 42 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      {/* Animated Speaking Mouth */}
      {talking ? (
        <ellipse
          cx="50"
          cy="47"
          rx="5"
          ry="4"
          fill="#7f1d1d"
          className="animate-elder-mouth"
        />
      ) : (
        <path d="M45 46 Q50 50 55 46" stroke="#7c2d12" strokeWidth="2" fill="none" strokeLinecap="round" />
      )}
      {/* Wizard Hat */}
      <ellipse cx="50" cy="20" rx="29" ry="6.5" fill="#1e40af" stroke="#0f172a" strokeWidth="2" />
      <path d="M30 20 L54 -2 L70 20 Z" fill="#1d4ed8" stroke="#0f172a" strokeWidth="2" />
      <circle cx="52" cy="11" r="2.6" fill="#fbbf24" />
      {/* Glasses */}
      <circle cx="42" cy="35" r="5" fill="none" stroke="#475569" strokeWidth="2" />
      <circle cx="58" cy="35" r="5" fill="none" stroke="#475569" strokeWidth="2" />
      <line x1="47" y1="35" x2="53" y2="35" stroke="#475569" strokeWidth="2" />
      <circle cx="42" cy="35" r="2" fill="#0f172a" />
      <circle cx="58" cy="35" r="2" fill="#0f172a" />
    </svg>
  );
}

export function ShopkeeperSprite({ size = 80 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="91" rx="24" ry="6" fill="rgba(15,23,42,0.18)" />
      <path d="M29 52 Q50 46 71 52 L69 86 L31 86 Z" fill="#d97706" stroke="#0f172a" strokeWidth="2.5" />
      <rect x="38" y="58" width="24" height="28" rx="4" fill="#fef3c7" stroke="#92400e" strokeWidth="1.5" />
      <circle cx="50" cy="36" r="20" fill="#fed7aa" stroke="#0f172a" strokeWidth="2.5" />
      <ellipse cx="50" cy="18" rx="22" ry="8" fill="#b91c1c" stroke="#0f172a" strokeWidth="2" />
      <circle cx="42" cy="37" r="3" fill="#0f172a" />
      <circle cx="58" cy="37" r="3" fill="#0f172a" />
      <path d="M44 45 Q50 50 56 45" stroke="#7c2d12" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function CuteEnemySprite({
  kind,
  size = 86,
  hurt = false,
  tint,
}: {
  kind: EnemyKind;
  size?: number;
  hurt?: boolean;
  tint?: string;
}) {
  if (kind === 'slime') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
        <ellipse cx="50" cy="87" rx="30" ry="7" fill="rgba(15,23,42,0.18)" />
        <path
          d="M20 74 Q20 26 50 26 Q80 26 80 74 Q80 86 50 86 Q20 86 20 74 Z"
          fill={tint ?? '#3b82f6'}
          stroke="#0f172a"
          strokeWidth="3"
        />
        <ellipse cx="38" cy="40" rx="8" ry="4" fill="#ffffff" opacity="0.55" />
        <circle cx="38" cy="58" r="5" fill="#0f172a" />
        <circle cx="62" cy="58" r="5" fill="#0f172a" />
        <circle cx="39.5" cy="56" r="1.8" fill="#fff" />
        <circle cx="63.5" cy="56" r="1.8" fill="#fff" />
        <path d="M43 68 Q50 74 57 68" stroke="#0f172a" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'imp') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
        <ellipse cx="50" cy="88" rx="26" ry="6" fill="rgba(15,23,42,0.18)" />
        <path d="M28 28 L20 12 L38 22 Z" fill="#f59e0b" stroke="#7c2d12" strokeWidth="2" />
        <path d="M72 28 L80 12 L62 22 Z" fill="#f59e0b" stroke="#7c2d12" strokeWidth="2" />
        <circle cx="50" cy="52" r="28" fill={tint ?? '#8b5cf6'} stroke="#2e1065" strokeWidth="3" />
        <circle cx="39" cy="49" r="5" fill="#fef08a" />
        <circle cx="61" cy="49" r="5" fill="#fef08a" />
        <circle cx="39" cy="49" r="2.2" fill="#0f172a" />
        <circle cx="61" cy="49" r="2.2" fill="#0f172a" />
        <path d="M40 64 Q50 72 60 64" stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'bot') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
        <ellipse cx="50" cy="88" rx="26" ry="6" fill="rgba(15,23,42,0.18)" />
        <line x1="50" y1="12" x2="50" y2="26" stroke="#475569" strokeWidth="4" />
        <circle cx="50" cy="12" r="5" fill="#ef4444" />
        <rect x="24" y="26" width="52" height="46" rx="12" fill={tint ?? '#64748b'} stroke="#0f172a" strokeWidth="3" />
        <rect x="33" y="39" width="34" height="16" rx="5" fill="#0f172a" />
        <circle cx="42" cy="47" r="4" fill="#38bdf8" />
        <circle cx="58" cy="47" r="4" fill="#38bdf8" />
        <rect x="38" y="61" width="24" height="4" rx="2" fill="#e2e8f0" />
        <rect x="34" y="72" width="12" height="12" rx="4" fill="#334155" />
        <rect x="54" y="72" width="12" height="12" rx="4" fill="#334155" />
      </svg>
    );
  }
  if (kind === 'golem') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
        <ellipse cx="50" cy="90" rx="32" ry="7" fill="rgba(15,23,42,0.22)" />
        <rect x="14" y="34" width="20" height="32" rx="8" fill="#a8a29e" stroke="#292524" strokeWidth="3" />
        <rect x="66" y="34" width="20" height="32" rx="8" fill="#a8a29e" stroke="#292524" strokeWidth="3" />
        <rect x="24" y="20" width="52" height="58" rx="14" fill={tint ?? '#78716c'} stroke="#1c1917" strokeWidth="3" />
        <circle cx="40" cy="42" r="5" fill="#38bdf8" />
        <circle cx="60" cy="42" r="5" fill="#38bdf8" />
        <polygon points="50,52 44,64 56,64" fill="#fbbf24" />
        <rect x="31" y="76" width="15" height="13" rx="4" fill="#44403c" />
        <rect x="54" y="76" width="15" height="13" rx="4" fill="#44403c" />
      </svg>
    );
  }
  if (kind === 'knight') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
        <ellipse cx="50" cy="90" rx="26" ry="6" fill="rgba(15,23,42,0.2)" />
        <path d="M50 8 Q62 12 62 24 L38 24 Q38 12 50 8 Z" fill="#dc2626" />
        <rect x="26" y="22" width="48" height="40" rx="14" fill={tint ?? '#334155'} stroke="#0f172a" strokeWidth="3" />
        <rect x="33" y="38" width="34" height="10" rx="3" fill="#0f172a" />
        <circle cx="42" cy="43" r="3" fill="#fef08a" />
        <circle cx="58" cy="43" r="3" fill="#fef08a" />
        <rect x="32" y="60" width="36" height="24" rx="6" fill="#475569" stroke="#0f172a" strokeWidth="2.5" />
        <path d="M16 50 L28 46 L28 74 L16 68 Z" fill="#1d4ed8" stroke="#fbbf24" strokeWidth="2" />
      </svg>
    );
  }
  // boss dragon
  return (
    <svg width={size} height={size} viewBox="0 0 110 110" className={hurt ? 'animate-shake' : ''} aria-hidden="true">
      <ellipse cx="55" cy="96" rx="34" ry="8" fill="rgba(15,23,42,0.22)" />
      <path d="M25 56 L4 34 L18 68 Z" fill="#7f1d1d" stroke="#0f172a" strokeWidth="2.5" />
      <path d="M85 56 L106 34 L92 68 Z" fill="#7f1d1d" stroke="#0f172a" strokeWidth="2.5" />
      <path d="M36 28 L26 8 L48 22 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
      <path d="M74 28 L84 8 L62 22 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
      <ellipse cx="55" cy="58" rx="33" ry="32" fill={tint ?? '#dc2626'} stroke="#0f172a" strokeWidth="3.5" />
      <ellipse cx="55" cy="68" rx="18" ry="16" fill="#fecaca" />
      <circle cx="42" cy="48" r="6" fill="#fef08a" stroke="#0f172a" strokeWidth="2" />
      <circle cx="68" cy="48" r="6" fill="#fef08a" stroke="#0f172a" strokeWidth="2" />
      <circle cx="42" cy="48" r="2.5" fill="#0f172a" />
      <circle cx="68" cy="48" r="2.5" fill="#0f172a" />
      <path d="M38 64 Q55 76 72 64" stroke="#450a0a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <polygon points="46,66 49,73 52,67" fill="#ffffff" />
      <polygon points="58,67 61,73 64,66" fill="#ffffff" />
    </svg>
  );
}

export function CutePetSprite({
  kind,
  size = 56,
}: {
  kind: PetKind;
  size?: number;
}) {
  if (kind === 'owl') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
        <ellipse cx="40" cy="46" rx="22" ry="24" fill="#6366f1" stroke="#1e1b4b" strokeWidth="2.5" />
        <ellipse cx="40" cy="52" rx="13" ry="14" fill="#e0e7ff" />
        <polygon points="24,26 18,12 34,22" fill="#4f46e5" stroke="#1e1b4b" strokeWidth="2" />
        <polygon points="56,26 62,12 46,22" fill="#4f46e5" stroke="#1e1b4b" strokeWidth="2" />
        <circle cx="32" cy="38" r="6" fill="#fef08a" stroke="#1e1b4b" strokeWidth="2" />
        <circle cx="48" cy="38" r="6" fill="#fef08a" stroke="#1e1b4b" strokeWidth="2" />
        <circle cx="32" cy="38" r="2.5" fill="#0f172a" />
        <circle cx="48" cy="38" r="2.5" fill="#0f172a" />
        <polygon points="40,42 36,48 44,48" fill="#f59e0b" />
      </svg>
    );
  }
  if (kind === 'cat') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
        <polygon points="22,34 18,14 34,24" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
        <polygon points="58,34 62,14 46,24" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
        <circle cx="40" cy="44" r="23" fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" />
        <circle cx="32" cy="42" r="3.5" fill="#0f172a" />
        <circle cx="48" cy="42" r="3.5" fill="#0f172a" />
        <ellipse cx="40" cy="48" rx="3.5" ry="2.5" fill="#fb7185" />
        <path d="M35 53 Q40 57 45 53" stroke="#78350f" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'dragon_pet') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
        <path d="M22 42 L8 28 L18 52 Z" fill="#b91c1c" stroke="#450a0a" strokeWidth="2" />
        <path d="M58 42 L72 28 L62 52 Z" fill="#b91c1c" stroke="#450a0a" strokeWidth="2" />
        <circle cx="40" cy="44" r="22" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" />
        <ellipse cx="40" cy="52" rx="12" ry="10" fill="#fecaca" />
        <polygon points="30,24 26,12 36,20" fill="#fbbf24" />
        <polygon points="50,24 54,12 44,20" fill="#fbbf24" />
        <circle cx="32" cy="40" r="4" fill="#fef08a" stroke="#0f172a" strokeWidth="1.6" />
        <circle cx="48" cy="40" r="4" fill="#fef08a" stroke="#0f172a" strokeWidth="1.6" />
      </svg>
    );
  }
  // fairy
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true">
      <ellipse cx="22" cy="38" rx="14" ry="8" transform="rotate(-24 22 38)" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.8" />
      <ellipse cx="58" cy="38" rx="14" ry="8" transform="rotate(24 58 38)" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.8" />
      <circle cx="40" cy="42" r="18" fill="#ec4899" stroke="#831843" strokeWidth="2.2" />
      <circle cx="34" cy="40" r="3" fill="#ffffff" />
      <circle cx="46" cy="40" r="3" fill="#ffffff" />
      <circle cx="40" cy="20" r="5" fill="#fde047" />
    </svg>
  );
}

