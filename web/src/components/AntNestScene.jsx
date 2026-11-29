import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

// Exact vector path for the winding dirt road through the landscape (1000 x 560)
const TRAIL_D =
  'M 205,140 C 305,145 315,255 250,320 C 190,380 235,445 315,430 C 395,415 450,340 500,285 C 550,230 600,165 680,160 C 760,155 790,240 760,310 C 725,380 625,405 645,465 C 665,505 735,495 795,465 C 830,445 855,435 875,430';

const MILESTONES = [
  { pct: 0, x: 205, y: 140, label: '0%' },
  { pct: 0.2, x: 240, y: 340, label: '20%' },
  { pct: 0.5, x: 500, y: 285, label: '50%' },
  { pct: 0.75, x: 760, y: 225, label: '75%' },
  { pct: 1.0, x: 865, y: 432, label: '100%' }
];

function formatTime(secs) {
  if (!Number.isFinite(secs) || secs < 0) return '00:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function AntNestScene({
  progress = 0,
  remainingSeconds = 0,
  totalSeconds = 1500,
  foodMode = 'mix',
  isRunning = false,
  isCompleted = false,
  compact = false
}) {
  const pathRef = useRef(null);
  const [pathLength, setPathLength] = useState(0);
  const [antPos, setAntPos] = useState({ x: 205, y: 140, angle: 30 });

  const clampedProgress = isCompleted ? 1 : Math.max(0, Math.min(1, progress));

  useEffect(() => {
    if (pathRef.current) {
      setPathLength(pathRef.current.getTotalLength());
    }
  }, []);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const len = pathLength || path.getTotalLength();
    if (!len) return;

    const currentDist = len * clampedProgress;
    const pt = path.getPointAtLength(currentDist);

    const delta = 2;
    const nextPt = path.getPointAtLength(Math.min(len, currentDist + delta));
    const prevPt = path.getPointAtLength(Math.max(0, currentDist - delta));
    const angleRad = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x);
    const angleDeg = (angleRad * 180) / Math.PI;

    setAntPos({ x: pt.x, y: pt.y, angle: angleDeg });
  }, [clampedProgress, pathLength]);

  const displayTime = formatTime(remainingSeconds || (1 - clampedProgress) * totalSeconds);

  return (
    <div className={`ant-map-container ${compact ? 'compact' : ''}`}>
      <div className="ant-map-stage">
        {/* Standalone 100% Vector Illustrated Watercolor Meadow Map */}
        <svg
          viewBox="0 0 1000 560"
          className="ant-map-canvas"
          role="img"
          aria-label={`Bản đồ tự vẽ hành trình kiến tha mồi về tổ: ${Math.round(clampedProgress * 100)}%`}
        >
          <defs>
            {/* Meadow gradient with gentle natural gradients */}
            <linearGradient id="meadowBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fdf8ed" />
              <stop offset="35%" stopColor="#f7eed8" />
              <stop offset="70%" stopColor="#f0e4c6" />
              <stop offset="100%" stopColor="#e9d8b4" />
            </linearGradient>

            {/* Dirt road gradients */}
            <linearGradient id="dirtRoadEdge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c89666" />
              <stop offset="50%" stopColor="#ddb892" />
              <stop offset="100%" stopColor="#b07d56" />
            </linearGradient>

            <linearGradient id="walkedGlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>

            {/* Puddle water gradient */}
            <linearGradient id="puddleGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="60%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>

            {/* Autumn leaf gradient */}
            <linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ea580c" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>

            {/* Tree bark gradient */}
            <linearGradient id="treeBarkGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5c3826" />
              <stop offset="45%" stopColor="#7c4a32" />
              <stop offset="85%" stopColor="#43281c" />
              <stop offset="100%" stopColor="#2e1a12" />
            </linearGradient>

            <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#78350f" floodOpacity="0.25" />
            </filter>
          </defs>

          {/* 1. Base Meadow Background */}
          <rect width="1000" height="560" fill="url(#meadowBg)" rx="18" />

          {/* Soft Grass Patches & Meadow Hills */}
          <g fill="#a7f3d0" opacity="0.55">
            <ellipse cx="140" cy="90" rx="110" ry="60" />
            <ellipse cx="440" cy="110" rx="140" ry="70" />
            <ellipse cx="640" cy="80" rx="120" ry="50" />
            <ellipse cx="360" cy="480" rx="160" ry="65" />
            <ellipse cx="560" cy="490" rx="120" ry="55" />
            <ellipse cx="80" cy="460" rx="90" ry="50" />
          </g>
          <g fill="#86efac" opacity="0.45">
            <ellipse cx="120" cy="180" rx="90" ry="70" />
            <ellipse cx="480" cy="270" rx="100" ry="55" />
            <ellipse cx="780" cy="230" rx="110" ry="65" />
            <ellipse cx="740" cy="440" rx="100" ry="60" />
          </g>

          {/* 2. Top-Left: Food Source Mound & Treats (0%) */}
          <g id="food-stockpile">
            {/* Sandy mound base */}
            <ellipse cx="140" cy="155" rx="95" ry="68" fill="#ebd2a9" stroke="#d5b584" strokeWidth="2" />
            <ellipse cx="130" cy="148" rx="80" ry="55" fill="#f4e0be" />

            {/* Grass tufts around food */}
            <path d="M 50 160 Q 42 125 58 120 Q 52 145 68 155" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 64 175 Q 48 140 72 135 Q 68 160 80 170" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 85 95 Q 80 65 98 70 Q 92 88 102 100" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 195 90 Q 215 65 210 90 Q 225 75 220 102" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />

            {/* Chocolate Chip Cookies */}
            {/* Cookie 1 */}
            <ellipse cx="135" cy="130" rx="28" ry="24" fill="#d97706" stroke="#92400e" strokeWidth="2.2" />
            <circle cx="125" cy="120" r="3.2" fill="#451a03" />
            <circle cx="145" cy="122" r="3.6" fill="#451a03" />
            <circle cx="132" cy="136" r="3" fill="#451a03" />
            <circle cx="148" cy="138" r="2.8" fill="#451a03" />
            <circle cx="120" cy="135" r="2.6" fill="#451a03" />

            {/* Cookie 2 (overlap) */}
            <ellipse cx="100" cy="155" rx="26" ry="22" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
            <circle cx="92" cy="148" r="3" fill="#5c2406" />
            <circle cx="110" cy="150" r="3.4" fill="#5c2406" />
            <circle cx="102" cy="162" r="3.2" fill="#5c2406" />
            <circle cx="86" cy="160" r="2.6" fill="#5c2406" />

            {/* Strawberry Cream Cake Slice */}
            <polygon points="160,110 195,135 155,150 145,122" fill="#fce7f3" stroke="#f472b6" strokeWidth="1.6" />
            <polygon points="160,110 178,96 195,135" fill="#fbcfe8" stroke="#f472b6" strokeWidth="1.6" />
            <circle cx="178" cy="98" r="6" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.4" />
            {/* Cake sprinkles */}
            <circle cx="168" cy="128" r="2" fill="#06b6d4" />
            <circle cx="180" cy="135" r="2.2" fill="#eab308" />
            <circle cx="158" cy="140" r="1.8" fill="#10b981" />

            {/* Scattered crumbs & colorful candies */}
            <circle cx="185" cy="165" r="4.2" fill="#f43f5e" />
            <circle cx="172" cy="175" r="3.6" fill="#3b82f6" />
            <circle cx="198" cy="155" r="4" fill="#eab308" />
            <circle cx="145" cy="180" r="3" fill="#10b981" />
            <circle cx="125" cy="188" r="2.8" fill="#d97706" />
            <circle cx="105" cy="182" r="3.2" fill="#ec4899" />
            <circle cx="85" cy="178" r="2.5" fill="#f59e0b" />

            <text x="140" y="75" textAnchor="middle" fontSize="13" fontWeight="800" fill="#78350f" letterSpacing="0.02em">
              KHO THỨC ĂN
            </text>
          </g>

          {/* 3. The Winding Dirt Path */}
          {/* Path Border / Under-shading */}
          <path
            d={TRAIL_D}
            fill="none"
            stroke="url(#dirtRoadEdge)"
            strokeWidth="56"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Path Inner Sandy Road */}
          <path
            d={TRAIL_D}
            fill="none"
            stroke="#f0d5ba"
            strokeWidth="46"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dirt Path Texture Pebbles */}
          <g fill="#a67c52" opacity="0.65">
            <circle cx="280" cy="210" r="2.2" />
            <circle cx="295" cy="270" r="1.8" />
            <circle cx="230" cy="380" r="2.5" />
            <circle cx="270" cy="435" r="2" />
            <circle cx="370" cy="380" r="2.2" />
            <circle cx="460" cy="320" r="2" />
            <circle cx="560" cy="220" r="2.4" />
            <circle cx="630" cy="170" r="2" />
            <circle cx="760" cy="270" r="2.3" />
            <circle cx="700" cy="360" r="1.9" />
            <circle cx="630" cy="440" r="2.2" />
            <circle cx="700" cy="495" r="2" />
          </g>

          {/* 4. Natural Obstacles & Sceneries Along The Road */}
          {/* Obstacle A: Blue Water Puddle + Floating Autumn Leaf */}
          <g id="water-puddle" transform="translate(355, 305)">
            <ellipse cx="65" cy="45" rx="55" ry="32" fill="url(#puddleGrad)" opacity="0.88" />
            <ellipse cx="65" cy="45" rx="42" ry="22" fill="#e0f2fe" opacity="0.65" />
            {/* Ripple waves */}
            <path d="M 38 42 Q 65 36 92 42" fill="none" stroke="#ffffff" strokeWidth="1.6" opacity="0.8" />
            <path d="M 48 52 Q 65 48 82 52" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.7" />

            {/* Autumn Maple Leaf Bridge */}
            <path
              d="M 60 15 C 65 28 85 24 95 35 C 84 38 88 52 75 58 C 72 68 55 65 45 56 C 42 45 32 44 38 32 C 48 30 52 20 60 15 Z"
              fill="url(#leafGrad)"
              stroke="#7c2d12"
              strokeWidth="1.5"
              filter="url(#softGlow)"
            />
            {/* Leaf veins */}
            <path d="M 60 18 L 62 55 M 61 30 L 78 33 M 61 40 L 46 42 M 61 46 L 72 50" fill="none" stroke="#fef3c7" strokeWidth="1.2" opacity="0.85" />
          </g>

          {/* Obstacle B: River Stone & White Daisies (near 50%) */}
          <g id="river-stone-daisies" transform="translate(565, 255)">
            {/* River stones */}
            <ellipse cx="40" cy="40" rx="36" ry="24" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
            <ellipse cx="36" cy="34" rx="24" ry="14" fill="#cbd5e1" opacity="0.85" />
            <ellipse cx="68" cy="48" rx="20" ry="14" fill="#64748b" stroke="#334155" strokeWidth="1.8" />

            {/* White Daisy 1 */}
            <g transform="translate(62, 16)">
              <circle cx="0" cy="0" r="6" fill="#f59e0b" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse key={deg} cx="0" cy="-11" rx="3.5" ry="7" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" transform={`rotate(${deg} 0 0)`} />
              ))}
            </g>
            {/* White Daisy 2 */}
            <g transform="translate(85, 30)">
              <circle cx="0" cy="0" r="5" fill="#f59e0b" />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse key={deg} cx="0" cy="-9" rx="3" ry="6" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" transform={`rotate(${deg} 0 0)`} />
              ))}
            </g>
          </g>

          {/* Obstacle C: Ladybug & Yellow Flowers (near 75%) */}
          <g id="ladybug-meadow" transform="translate(735, 195)">
            {/* Ladybug */}
            <ellipse cx="26" cy="14" rx="7.5" ry="6.2" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
            <circle cx="32" cy="14" r="3.2" fill="#000000" />
            <line x1="19" y1="14" x2="31" y2="14" stroke="#000000" strokeWidth="1" />
            <circle cx="24" cy="11" r="1.2" fill="#000000" />
            <circle cx="24" cy="17" r="1.2" fill="#000000" />
            <circle cx="28" cy="12" r="1" fill="#000000" />
            <circle cx="28" cy="16" r="1" fill="#000000" />

            {/* Yellow wildflowers */}
            <g transform="translate(0, 35)">
              <circle cx="0" cy="0" r="4.5" fill="#eab308" />
              {[0, 72, 144, 216, 288].map((deg) => (
                <circle key={deg} cx="0" cy="-7" r="3.8" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.8" transform={`rotate(${deg} 0 0)`} />
              ))}
            </g>
          </g>

          {/* 5. Bottom-Right: Ancient Tree Trunk & Ant Nest Cave (100%) */}
          <g id="ancient-tree-nest">
            {/* Giant tree trunk */}
            <path
              d="M 880 220 Q 860 350 890 560 L 1000 560 L 1000 220 Z"
              fill="url(#treeBarkGrad)"
            />
            {/* Bark texture grooves */}
            <path d="M 910 260 Q 890 380 930 520" fill="none" stroke="#2e1a12" strokeWidth="3" opacity="0.6" />
            <path d="M 945 230 Q 920 370 960 540" fill="none" stroke="#2e1a12" strokeWidth="3.5" opacity="0.65" />
            <path d="M 975 250 Q 955 360 985 530" fill="none" stroke="#2e1a12" strokeWidth="2.8" opacity="0.5" />

            {/* Tree roots reaching left */}
            <path d="M 885 460 Q 845 480 810 540 L 830 560 Q 865 510 900 480 Z" fill="#5c3826" />
            <path d="M 905 485 Q 875 515 850 560 L 870 560 Q 890 530 920 500 Z" fill="#43281c" />

            {/* Climbing ivy leaves on trunk */}
            <g fill="#16a34a" stroke="#14532d" strokeWidth="1">
              <path d="M 890 310 C 875 300 870 325 890 325 Z" />
              <path d="M 905 340 C 890 330 885 355 905 355 Z" />
              <path d="M 885 375 C 870 365 865 390 885 390 Z" />
              <path d="M 900 410 C 885 400 880 425 900 425 Z" />
            </g>

            {/* Ant Nest Mound at base of tree */}
            <ellipse cx="865" cy="460" rx="65" ry="48" fill="#8c5836" stroke="#63391f" strokeWidth="2.5" />
            <ellipse cx="862" cy="455" rx="52" ry="38" fill="#a46d47" />

            {/* Arch Cave Entrance */}
            <ellipse cx="865" cy="462" rx="28" ry="24" fill="#1f0e07" />
            <ellipse cx="865" cy="466" rx="22" ry="18" fill="#000000" />

            {/* Welcoming Friend Ants at Nest Entrance */}
            {/* Friend Ant 1 */}
            <g transform="translate(830, 475) rotate(-20) scale(0.68)">
              <ellipse cx="-12" cy="0" rx="9" ry="6.5" fill="#381c10" />
              <circle cx="0" cy="0" r="5.5" fill="#4a2516" />
              <circle cx="10" cy="0" r="6" fill="#381c10" />
              <circle cx="12" cy="-2" r="1.4" fill="#ffffff" />
              <path d="M 14 -2 Q 18 -8 21 -6" fill="none" stroke="#261009" strokeWidth="1.5" />
              <line x1="-8" y1="5" x2="-12" y2="12" stroke="#261009" strokeWidth="1.6" />
              <line x1="2" y1="5" x2="4" y2="13" stroke="#261009" strokeWidth="1.6" />
            </g>

            {/* Friend Ant 2 (peeking from cave) */}
            <g transform="translate(866, 460) scale(0.55)">
              <circle cx="0" cy="0" r="6" fill="#4a2516" />
              <circle cx="-2" cy="-2" r="1.4" fill="#ffffff" />
              <circle cx="2" cy="-2" r="1.4" fill="#ffffff" />
              <path d="M -2 -4 Q -5 -11 -7 -9" fill="none" stroke="#261009" strokeWidth="1.6" />
              <path d="M 2 -4 Q 5 -11 7 -9" fill="none" stroke="#261009" strokeWidth="1.6" />
            </g>

            <text x="865" y="528" textAnchor="middle" fontSize="13" fontWeight="800" fill="#451a03" letterSpacing="0.02em">
              TỔ KIẾN
            </text>
          </g>

          {/* 6. Measurable Virtual Path */}
          <path
            ref={pathRef}
            d={TRAIL_D}
            fill="none"
            stroke="transparent"
            strokeWidth="1"
          />

          {/* 7. The Dashed Centerline (ĐƯỜNG NÉT ĐỨT THEO YÊU CẦU) */}
          <path
            d={TRAIL_D}
            fill="none"
            stroke="#78350f"
            strokeWidth="3.2"
            strokeDasharray="7 10"
            strokeLinecap="round"
          />

          {/* 8. Traveled Glow Line (Đoạn đường kiến đã đi qua phát sáng rực rỡ) */}
          {pathLength > 0 && clampedProgress > 0 && (
            <path
              d={TRAIL_D}
              fill="none"
              stroke="url(#walkedGlow)"
              strokeWidth="4.2"
              strokeDasharray="7 10"
              style={{
                strokeDasharray: `${pathLength * clampedProgress} ${pathLength}`,
                transition: 'stroke-dasharray 0.4s ease'
              }}
            />
          )}

          {/* 9. Percentage Checkpoint Markers (0%, 20%, 50%, 75%, 100%) */}
          {MILESTONES.map((m) => {
            const isReached = clampedProgress >= m.pct;
            return (
              <g key={m.label} transform={`translate(${m.x}, ${m.y})`}>
                <circle
                  r={isReached ? 9 : 7}
                  fill={isReached ? '#10b981' : '#b45309'}
                  stroke="#ffffff"
                  strokeWidth="2.2"
                  filter={isReached ? 'url(#softGlow)' : undefined}
                />
                {isReached && (
                  <circle
                    r="15"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    className="pulse-ring"
                  />
                )}
                {/* Milestone label badge */}
                <rect
                  x="-15"
                  y="-22"
                  width="30"
                  height="14"
                  rx="4"
                  fill="rgba(255, 255, 255, 0.9)"
                  stroke={isReached ? '#10b981' : '#b45309'}
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="-12"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="800"
                  fill={isReached ? '#047857' : '#78350f'}
                >
                  {m.label}
                </text>
              </g>
            );
          })}

          {/* 10. The Cute Worker Ant (Vác mồi & Di chuyển theo đường nét đứt) */}
          <g
            transform={`translate(${antPos.x}, ${antPos.y}) rotate(${antPos.angle})`}
            filter="url(#softGlow)"
            className={isRunning && !isCompleted ? 'ant-marching' : ''}
          >
            {/* 6 Walking legs with natural animation */}
            <g stroke="#1a0a04" strokeWidth="2.5" strokeLinecap="round">
              <line x1="-12" y1="-8" x2="-18" y2="-18" className={isRunning ? 'ant-leg-front' : ''} />
              <line x1="-2" y1="-9" x2="-4" y2="-20" className={isRunning ? 'ant-leg-mid' : ''} />
              <line x1="8" y1="-8" x2="14" y2="-19" className={isRunning ? 'ant-leg-back' : ''} />

              <line x1="-12" y1="8" x2="-18" y2="18" className={isRunning ? 'ant-leg-front-alt' : ''} />
              <line x1="-2" y1="9" x2="-4" y2="20" className={isRunning ? 'ant-leg-mid-alt' : ''} />
              <line x1="8" y1="8" x2="14" y2="19" className={isRunning ? 'ant-leg-back-alt' : ''} />
            </g>

            {/* Ant Body: Abdomen (Bụng), Thorax (Ngực), Head (Đầu) */}
            {/* Abdomen */}
            <ellipse cx="-16" cy="0" rx="14" ry="10.5" fill="#381c10" stroke="#1f0e07" strokeWidth="1.6" />
            <ellipse cx="-18" cy="-2.5" rx="10" ry="6" fill="#522a18" opacity="0.65" />

            {/* Thorax */}
            <ellipse cx="0" cy="0" rx="9" ry="7.5" fill="#4d2616" stroke="#261009" strokeWidth="1.4" />

            {/* Head */}
            <circle cx="15" cy="0" r="9" fill="#381c10" stroke="#1f0e07" strokeWidth="1.6" />

            {/* Eye with shiny highlight */}
            <circle cx="18" cy="-3.5" r="2.4" fill="#ffffff" />
            <circle cx="19" cy="-3.5" r="1.4" fill="#000000" />
            <circle cx="18.5" cy="-4" r="0.7" fill="#ffffff" />

            {/* Antennae */}
            <path d="M 21 -4 Q 28 -12 32 -10" fill="none" stroke="#261009" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32" cy="-10" r="1.5" fill="#f59e0b" />

            <path d="M 21 2 Q 28 8 32 6" fill="none" stroke="#261009" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32" cy="6" r="1.5" fill="#f59e0b" />

            {/* 11. Carried Food on Ant's Back */}
            {clampedProgress < 1 && (
              <g transform="translate(-4, -15)">
                {foodMode === 'cookie' || foodMode === 'mix' ? (
                  // Bánh quy sô-cô-la chip
                  <g>
                    <circle cx="0" cy="0" r="13" fill="#d97706" stroke="#92400e" strokeWidth="1.8" />
                    <circle cx="-5" cy="-4" r="2.4" fill="#451a03" />
                    <circle cx="4" cy="-3" r="2.8" fill="#451a03" />
                    <circle cx="-2" cy="4" r="2.4" fill="#451a03" />
                    <circle cx="5" cy="4" r="2" fill="#451a03" />
                    <ellipse cx="-2" cy="-3" rx="10" ry="7" fill="rgba(255,255,255,0.25)" />
                  </g>
                ) : foodMode === 'seed' ? (
                  // Hạt giống vàng
                  <g>
                    <ellipse cx="0" cy="0" rx="14" ry="8" fill="#f59e0b" stroke="#b45309" strokeWidth="1.6" transform="rotate(-15)" />
                    <path d="M-8 -2 Q 0 -6 8 -2" fill="none" stroke="#fef3c7" strokeWidth="1.4" />
                  </g>
                ) : foodMode === 'sugar' ? (
                  // Viên đường tinh thể
                  <g>
                    <rect x="-9" y="-9" width="18" height="18" rx="3.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.8" transform="rotate(15)" />
                    <path d="M -5 -5 L 4 -2" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                  </g>
                ) : (
                  // Tinh thể muối
                  <g>
                    <polygon points="0,-13 12,0 0,13 -12,0" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.6" />
                    <circle cx="0" cy="0" r="2.8" fill="#e2e8f0" />
                  </g>
                )}
              </g>
            )}

            {/* Celebration fireworks / star when completed */}
            {isCompleted && (
              <g transform="translate(0, -22)">
                <text x="0" y="0" textAnchor="middle" fontSize="18">🎉</text>
              </g>
            )}
          </g>

          {/* Map Title Top Center Banner */}
          <g transform="translate(500, 38)">
            <text x="0" y="0" textAnchor="middle" fontSize="22" fontWeight="800" fill="#451a03" letterSpacing="-0.02em">
              Hành trình tập trung
            </text>
            <text x="0" y="20" textAnchor="middle" fontSize="13.5" fontWeight="600" fill="#78350f" fontStyle="italic">
              {isCompleted ? 'Kiến đã về tổ an toàn!' : isRunning ? 'Đang tha mồi về tổ...' : 'Sẵn sàng khởi hành...'}
            </text>
          </g>
        </svg>

        {/* Bottom Storybook HUD */}
        <div className="ant-map-hud">
          <div className="ant-hud-card">
            <div className="ant-hud-time">
              ⏱ {displayTime}
            </div>

            <div className="ant-grass-bar-wrap">
              <div
                className="ant-grass-bar-fill"
                style={{ width: `${Math.round(clampedProgress * 100)}%` }}
              />
            </div>

            <div className="ant-hud-status">
              {isCompleted ? (
                <span style={{ color: '#059669', fontWeight: 700 }}>
                  <CheckCircle2 size={13} style={{ display: 'inline', marginRight: 4 }} />
                  Đã tha thức ăn về tổ thành công (100%)!
                </span>
              ) : isRunning ? (
                <span style={{ color: '#854d0e', fontWeight: 600 }}>
                  🐾 Đang tha mồi về tổ... ({Math.round(clampedProgress * 100)}%)
                </span>
              ) : (
                <span style={{ color: '#78350f', fontWeight: 600 }}>
                  Kiến đang ở kho thức ăn (0%)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
