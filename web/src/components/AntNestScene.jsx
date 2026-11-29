import React, { useMemo } from 'react';

const FOOD_TYPES = [
  { id: 'seed', label: 'Hạt' },
  { id: 'sugar', label: 'Đường' },
  { id: 'salt', label: 'Muối' }
];

function buildFoodPieces(totalPieces, foodMode) {
  const safeMode = ['mix', 'seed', 'sugar', 'salt'].includes(foodMode) ? foodMode : 'mix';
  return Array.from({ length: totalPieces }, (_, i) => {
    const type = safeMode === 'mix' ? FOOD_TYPES[i % 3].id : safeMode;
    return { id: i, type };
  });
}

function renderFoodGlyph(type, key, x, y, prefix = 'f') {
  if (type === 'seed') {
    return (
      <ellipse
        key={`${prefix}-${key}`}
        cx={x}
        cy={y}
        rx="4.6"
        ry="3"
        fill="#d97706"
        stroke="#92400e"
        strokeWidth="0.9"
        transform={`rotate(${(key * 37) % 50 - 25} ${x} ${y})`}
      />
    );
  }
  if (type === 'sugar') {
    return (
      <rect
        key={`${prefix}-${key}`}
        x={x - 3.6}
        y={y - 3.6}
        width="7.2"
        height="7.2"
        rx="1.6"
        fill="#e0f2fe"
        stroke="#38bdf8"
        strokeWidth="1"
        transform={`rotate(${(key * 29) % 40} ${x} ${y})`}
      />
    );
  }
  return (
    <polygon
      key={`${prefix}-${key}`}
      points={`${x},${y - 4.2} ${x + 4},${y} ${x},${y + 4.2} ${x - 4},${y}`}
      fill="#ffffff"
      stroke="#94a3b8"
      strokeWidth="0.95"
    />
  );
}

/**
 * Ant Nest cutaway mini-game scene synchronized with exact timer progress.
 * Worker ant transports seeds, sugar crystals, and salt crystals from the
 * outdoor stockpile into the underground nest pantry until timer hits 00:00.
 */
export default function AntNestScene({
  totalPieces = 24,
  progress = 0,
  isRunning = false,
  isCompleted = false,
  foodMode = 'mix',
  compact = false
}) {
  const clampedProgress = isCompleted ? 1 : Math.max(0, Math.min(1, progress));
  const deliveredCount = isCompleted ? totalPieces : Math.floor(clampedProgress * totalPieces);
  const remainingCount = Math.max(0, totalPieces - deliveredCount);

  const pieces = useMemo(() => buildFoodPieces(totalPieces, foodMode), [totalPieces, foodMode]);
  const storedPieces = pieces.slice(0, deliveredCount);
  const outdoorPieces = pieces.slice(deliveredCount);
  const activeCarryType = (outdoorPieces[0] || pieces[pieces.length - 1] || { type: 'seed' }).type;

  const antX = isCompleted ? 78 : isRunning ? undefined : 210;
  const antY = isCompleted ? 142 : isRunning ? undefined : 66;

  return (
    <div className={`ant-nest-stage ${compact ? 'compact' : ''}`}>
      <svg
        viewBox="0 0 360 190"
        className="ant-nest-svg"
        role="img"
        aria-label={`Tổ kiến mini-game: đã chuyển ${deliveredCount} trên ${totalPieces} phần thức ăn về tổ`}
      >
        <defs>
          <linearGradient id="skyMeadowGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(224, 242, 254, 0.85)" />
            <stop offset="100%" stopColor="rgba(245, 243, 255, 0.72)" />
          </linearGradient>
          <linearGradient id="soilLayerGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9b99b" />
            <stop offset="22%" stopColor="#b07d56" />
            <stop offset="100%" stopColor="#7c4d32" />
          </linearGradient>
        </defs>

        {/* Above-ground sky & meadow */}
        <rect x="0" y="0" width="360" height="74" fill="url(#skyMeadowGrad)" />
        <g opacity="0.72" fill="#ffffff">
          <ellipse cx="64" cy="24" rx="18" ry="8" />
          <ellipse cx="78" cy="22" rx="13" ry="9" />
          <ellipse cx="290" cy="22" rx="16" ry="7" />
        </g>

        {/* Soft meadow grass hills */}
        <path d="M0 72 Q90 58 178 72 L360 72 L360 78 L0 78 Z" fill="#86efac" />
        <path d="M56 72 Q92 48 128 72 Z" fill="#c49a6c" />

        {/* Underground soil cutaway */}
        <rect x="0" y="74" width="360" height="116" fill="url(#soilLayerGrad)" />

        {/* Burrow tunnel & underground pantry chamber */}
        <path
          d="M92 64 C92 92, 146 94, 150 116 C154 136, 98 134, 90 148"
          fill="none"
          stroke="#5c3520"
          strokeWidth="22"
          strokeLinecap="round"
        />
        <path
          d="M92 64 C92 92, 146 94, 150 116 C154 136, 98 134, 90 148"
          fill="none"
          stroke="#462616"
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Underground Ant Nest Chamber */}
        <ellipse cx="88" cy="148" rx="56" ry="26" fill="#462616" stroke="#c08457" strokeWidth="2.5" />
        <ellipse cx="204" cy="146" rx="28" ry="16" fill="#462616" stroke="#9f6b47" strokeWidth="1.5" />
        <path d="M138 148 Q165 148 180 146" fill="none" stroke="#462616" strokeWidth="12" strokeLinecap="round" />

        {/* Soil pebble texture */}
        <circle cx="268" cy="112" r="2.2" fill="#5c3520" opacity="0.55" />
        <circle cx="318" cy="138" r="3" fill="#5c3520" opacity="0.45" />
        <circle cx="24" cy="118" r="2.4" fill="#5c3520" opacity="0.5" />
        <circle cx="290" cy="166" r="2.5" fill="#5c3520" opacity="0.45" />

        {/* Stored food pile inside underground nest */}
        {storedPieces.map((piece, idx) => {
          const col = idx % 8;
          const row = Math.floor(idx / 8);
          const x = 52 + col * 10 + (row % 2) * 3;
          const y = 160 - row * 6.5;
          return renderFoodGlyph(piece.type, piece.id, x, Math.max(132, y), 'in');
        })}

        {/* Outdoor food stockpile (Seeds, Sugar, Salt) */}
        <ellipse cx="300" cy="70" rx="44" ry="8" fill="rgba(92, 53, 32, 0.22)" />
        {outdoorPieces.map((piece, idx) => {
          const col = idx % 7;
          const row = Math.floor(idx / 7);
          const x = 272 + col * 9.5 + (row % 2) * 3;
          const y = 68 - row * 5.6;
          return renderFoodGlyph(piece.type, piece.id, x, Math.max(32, y), 'out');
        })}

        {/* Worker Ant */}
        <g
          className={isRunning && !isCompleted ? 'ant-walker' : ''}
          style={antX !== undefined ? { transform: `translate(${antX}px, ${antY}px)` } : undefined}
        >
          {/* Legs */}
          <path d="M-8 3 L-11 8 M-2 3 L-3 9 M4 3 L6 9" stroke="#31102f" strokeWidth="1.5" strokeLinecap="round" />
          {/* Abdomen, Thorax, Head */}
          <ellipse cx="9" cy="-1" rx="6.2" ry="4.4" fill="#4c1d95" />
          <ellipse cx="1" cy="0.5" rx="4" ry="3.2" fill="#6d28d9" />
          <circle cx="-6" cy="-0.5" r="3.8" fill="#5b21b6" />
          {/* Antennae */}
          <path d="M-8 -3 Q-12 -8 -14 -7 M-7 -3 Q-9 -9 -11 -9" fill="none" stroke="#31102f" strokeWidth="1.2" strokeLinecap="round" />
          {/* Eye highlight */}
          <circle cx="-7.2" cy="-1.2" r="1" fill="#ffffff" />
          {/* Carried food particle when hauling */}
          {!isCompleted && remainingCount > 0 && renderFoodGlyph(activeCarryType, 999, -12.5, 0.5, 'carry')}
        </g>

        {/* Labels */}
        <text x="14" y="182" fontSize="9.5" fontWeight="700" fill="#fef3c7">
          Tổ kiến ({deliveredCount}/{totalPieces})
        </text>
        <text x="242" y="18" fontSize="9.5" fontWeight="700" fill="#1e1b4b">
          Kho Hạt • Đường • Muối ({remainingCount})
        </text>
      </svg>

      <div className="ant-nest-stats">
        <div className="ant-stat-pill">
          <span className="food-dot food-dot-seed" /> Hạt
        </div>
        <div className="ant-stat-pill">
          <span className="food-dot food-dot-sugar" /> Đường
        </div>
        <div className="ant-stat-pill">
          <span className="food-dot food-dot-salt" /> Muối
        </div>
        <span className="muted" style={{ marginLeft: 'auto', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {isCompleted ? 'Đã chuyển hết 100% về tổ!' : `Tiến độ tổ: ${Math.round(clampedProgress * 100)}%`}
        </span>
      </div>
    </div>
  );
}
