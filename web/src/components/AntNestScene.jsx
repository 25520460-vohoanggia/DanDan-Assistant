import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles, Shirt } from 'lucide-react';
import { 
  getFoodByMinutes, 
  getAntInventory, 
  WARDROBE_CATALOG 
} from '../data/antCustomData';

// Đồ họa đường cong tự nhiên 1000 x 560
// Điểm xuất phát của Path d: Kho thức ăn (205, 140) -> Tổ kiến (875, 430)
const TRAIL_D =
  'M 205,140 C 305,145 315,255 250,320 C 190,380 235,445 315,430 C 395,415 450,340 500,285 C 550,230 600,165 680,160 C 760,155 790,240 760,310 C 725,380 625,405 645,465 C 665,505 735,495 795,465 C 830,445 855,435 875,430';

// Các chấm mốc trên đường đi - ĐÃ XÓA BỎ SỐ % THEO YÊU CẦU NGƯỜI DÙNG
const CHECKPOINTS = [
  { id: 'cp-food', x: 205, y: 140, pathPct: 0.0 },
  { id: 'cp-turn1', x: 250, y: 320, pathPct: 0.22 },
  { id: 'cp-puddle', x: 500, y: 285, pathPct: 0.48 },
  { id: 'cp-meadow', x: 760, y: 225, pathPct: 0.72 },
  { id: 'cp-nest', x: 865, y: 432, pathPct: 1.0 }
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
  selectedMinutes = 25,
  isRunning = false,
  isCompleted = false,
  compact = false,
  onOpenWardrobe = null,
  inventoryState = null
}) {
  const pathRef = useRef(null);
  const [pathLength, setPathLength] = useState(0);
  const [antPos, setAntPos] = useState({ x: 875, y: 430, angle: 180, isCarrying: false });

  // Đọc trang bị custom hiện tại
  const inv = inventoryState || getAntInventory();
  const currentSkin = WARDROBE_CATALOG.skins.find(s => s.id === inv.equipped?.skin) || WARDROBE_CATALOG.skins[0];
  const currentHat = WARDROBE_CATALOG.hats.find(h => h.id === inv.equipped?.hat) || WARDROBE_CATALOG.hats[0];
  const currentOutfit = WARDROBE_CATALOG.outfits.find(o => o.id === inv.equipped?.outfit) || WARDROBE_CATALOG.outfits[0];
  const currentShoes = WARDROBE_CATALOG.shoes.find(s => s.id === inv.equipped?.shoes) || WARDROBE_CATALOG.shoes[0];

  // Tính loại thức ăn dựa vào số phút người dùng chọn
  const activeFood = getFoodByMinutes(selectedMinutes);

  const clampedProgress = isCompleted ? 1 : Math.max(0, Math.min(1, progress));

  useEffect(() => {
    if (pathRef.current) {
      setPathLength(pathRef.current.getTotalLength());
    }
  }, []);

  /**
   * Logic hành trình 2 chiều:
   * - Điểm đầu path (d=0) là Kho thức ăn (205, 140).
   * - Điểm cuối path (d=len) là Tổ kiến (875, 430).
   * - Quy tắc 2 chiều:
   *   1. 0% -> 50% (Giai đoạn 1): Kiến xuất phát từ Tổ (len) đi tới Kho thức ăn (0) tay không!
   *      pathT = 1 - clampedProgress * 2 (từ 1.0 giảm dần về 0.0)
   *      Hướng di chuyển: quay ngược 180° so với hướng tiếp tuyến đường
   *      isCarrying: false
   *   2. 50% -> 100% (Giai đoạn 2): Kiến nhặt thức ăn tại Kho thức ăn và vòng lại Tổ kiến!
   *      pathT = (clampedProgress - 0.5) * 2 (từ 0.0 tăng dần lên 1.0)
   *      Hướng di chuyển: xuôi chiều tiếp tuyến đường về tổ
   *      isCarrying: true
   */
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const len = pathLength || path.getTotalLength();
    if (!len) return;

    let pathT = 1; // Mặc định ở tổ
    let isCarrying = false;
    let reverseAngle = false;

    if (clampedProgress <= 0.5) {
      // Phase 1: Tổ -> Kho thức ăn (0% -> 50%)
      pathT = 1 - clampedProgress * 2;
      isCarrying = false;
      reverseAngle = true;
    } else {
      // Phase 2: Kho thức ăn -> Tổ kiến (50% -> 100%)
      pathT = (clampedProgress - 0.5) * 2;
      isCarrying = true;
      reverseAngle = false;
    }

    pathT = Math.max(0, Math.min(1, pathT));
    const currentDist = len * pathT;
    const pt = path.getPointAtLength(currentDist);

    const delta = 2;
    const nextPt = path.getPointAtLength(Math.min(len, currentDist + delta));
    const prevPt = path.getPointAtLength(Math.max(0, currentDist - delta));
    let angleRad = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x);
    let angleDeg = (angleRad * 180) / Math.PI;

    if (reverseAngle) {
      angleDeg += 180;
    }

    setAntPos({ x: pt.x, y: pt.y, angle: angleDeg, isCarrying });
  }, [clampedProgress, pathLength]);

  const displayTime = formatTime(remainingSeconds || (1 - clampedProgress) * totalSeconds);

  // Trạng thái hành trình
  let statusText = 'Sẵn sàng khởi hành tại Tổ kiến...';
  if (isCompleted) {
    statusText = `🎉 Đã tha thành công ${activeFood.name} (${activeFood.weightRange}) về tổ an toàn!`;
  } else if (isRunning) {
    if (clampedProgress < 0.5) {
      statusText = `🏃 Đang từ tổ tiến về kho thức ăn (${Math.round(clampedProgress * 100)}%)...`;
    } else {
      statusText = `🐜 Đã lấy ${activeFood.name}, đang hối hả tha mồi về tổ (${Math.round(clampedProgress * 100)}%)...`;
    }
  }

  return (
    <div className={`ant-map-container ${compact ? 'compact' : ''}`}>
      <div className="ant-map-stage relative">
        {/* Standalone 100% Vector Illustrated Landscape Map */}
        <svg
          viewBox="0 0 1000 560"
          className="ant-map-canvas"
          role="img"
          aria-label="Bản đồ hành trình kiến tha mồi về tổ"
        >
          <defs>
            {/* Meadow gradient */}
            <linearGradient id="meadowBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fdfbf7" />
              <stop offset="40%" stopColor="#f8f4e8" />
              <stop offset="75%" stopColor="#f0e9d6" />
              <stop offset="100%" stopColor="#e8dec5" />
            </linearGradient>

            {/* Dirt road gradients */}
            <linearGradient id="dirtRoadEdge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#caa27b" />
              <stop offset="50%" stopColor="#dfc3a2" />
              <stop offset="100%" stopColor="#ba8f67" />
            </linearGradient>

            <linearGradient id="walkedGlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6366f1" />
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
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#451a03" floodOpacity="0.25" />
            </filter>
            
            <filter id="dotGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* 1. Base Meadow Background */}
          <rect width="1000" height="560" fill="url(#meadowBg)" rx="24" />

          {/* Gentle Grass Hills */}
          <g fill="#bbf7d0" opacity="0.45">
            <ellipse cx="140" cy="90" rx="120" ry="65" />
            <ellipse cx="440" cy="100" rx="150" ry="75" />
            <ellipse cx="640" cy="75" rx="130" ry="55" />
            <ellipse cx="360" cy="485" rx="170" ry="70" />
            <ellipse cx="560" cy="495" rx="130" ry="60" />
            <ellipse cx="80" cy="460" rx="100" ry="55" />
          </g>
          <g fill="#86efac" opacity="0.35">
            <ellipse cx="120" cy="180" rx="95" ry="75" />
            <ellipse cx="480" cy="270" rx="110" ry="60" />
            <ellipse cx="780" cy="230" rx="115" ry="70" />
            <ellipse cx="740" cy="440" rx="105" ry="65" />
          </g>

          {/* 2. Top-Left: Food Source Mound & Dynamic Food Visual (0% of path) */}
          <g id="food-stockpile">
            {/* Mound base */}
            <ellipse cx="140" cy="155" rx="95" ry="68" fill="#ebd2a9" stroke="#d5b584" strokeWidth="2" />
            <ellipse cx="130" cy="148" rx="80" ry="55" fill="#f4e0be" />

            {/* Grass tufts around food */}
            <path d="M 50 160 Q 42 125 58 120 Q 52 145 68 155" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 64 175 Q 48 140 72 135 Q 68 160 80 170" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 85 95 Q 80 65 98 70 Q 92 88 102 100" fill="#4ade80" stroke="#15803d" strokeWidth="1.2" />
            <path d="M 195 90 Q 215 65 210 90 Q 225 75 220 102" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />

            {/* Chocolate Chip Cookies & Treats */}
            <ellipse cx="135" cy="130" rx="28" ry="24" fill="#d97706" stroke="#92400e" strokeWidth="2.2" />
            <circle cx="125" cy="120" r="3.2" fill="#451a03" />
            <circle cx="145" cy="122" r="3.6" fill="#451a03" />
            <circle cx="132" cy="136" r="3" fill="#451a03" />
            <circle cx="148" cy="138" r="2.8" fill="#451a03" />

            <ellipse cx="100" cy="155" rx="26" ry="22" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
            <circle cx="92" cy="148" r="3" fill="#5c2406" />
            <circle cx="110" cy="150" r="3.4" fill="#5c2406" />
            <circle cx="102" cy="162" r="3.2" fill="#5c2406" />

            {/* Cake slice / Fruit fragment */}
            <polygon points="160,110 195,135 155,150 145,122" fill="#fce7f3" stroke="#f472b6" strokeWidth="1.6" />
            <circle cx="178" cy="98" r="6" fill="#ef4444" stroke="#b91c1c" strokeWidth="1.4" />

            {/* Scattered crumbs & colorful candy treats */}
            <circle cx="185" cy="165" r="4.2" fill="#f43f5e" />
            <circle cx="172" cy="175" r="3.6" fill="#3b82f6" />
            <circle cx="198" cy="155" r="4" fill="#eab308" />
            <circle cx="145" cy="180" r="3" fill="#10b981" />
            <circle cx="85" cy="178" r="2.5" fill="#f59e0b" />

            {/* Tiêu đề Kho thức ăn */}
            <g transform="translate(140, 75)">
              <rect x="-65" y="-12" width="130" height="22" rx="11" fill="rgba(255,255,255,0.85)" stroke="#d97706" strokeWidth="1" />
              <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="800" fill="#92400e" letterSpacing="0.03em">
                🧺 KHO THỨC ĂN
              </text>
            </g>
          </g>

          {/* 3. The Winding Dirt Path */}
          <path
            d={TRAIL_D}
            fill="none"
            stroke="url(#dirtRoadEdge)"
            strokeWidth="56"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={TRAIL_D}
            fill="none"
            stroke="#f0d8bf"
            strokeWidth="46"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dirt Path Texture Pebbles */}
          <g fill="#a67c52" opacity="0.6">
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
          </g>

          {/* 4. Natural Obstacles Along The Road */}
          {/* Obstacle A: Blue Water Puddle + Autumn Maple Leaf */}
          <g id="water-puddle" transform="translate(355, 305)">
            <ellipse cx="65" cy="45" rx="55" ry="32" fill="url(#puddleGrad)" opacity="0.88" />
            <ellipse cx="65" cy="45" rx="42" ry="22" fill="#e0f2fe" opacity="0.65" />
            <path d="M 38 42 Q 65 36 92 42" fill="none" stroke="#ffffff" strokeWidth="1.6" opacity="0.8" />
            <path d="M 48 52 Q 65 48 82 52" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.7" />

            <path
              d="M 60 15 C 65 28 85 24 95 35 C 84 38 88 52 75 58 C 72 68 55 65 45 56 C 42 45 32 44 38 32 C 48 30 52 20 60 15 Z"
              fill="url(#leafGrad)"
              stroke="#7c2d12"
              strokeWidth="1.5"
              filter="url(#softGlow)"
            />
            <path d="M 60 18 L 62 55 M 61 30 L 78 33 M 61 40 L 46 42 M 61 46 L 72 50" fill="none" stroke="#fef3c7" strokeWidth="1.2" opacity="0.85" />
          </g>

          {/* Obstacle B: River Stones & Daisies */}
          <g id="river-stone-daisies" transform="translate(565, 255)">
            <ellipse cx="40" cy="40" rx="36" ry="24" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
            <ellipse cx="36" cy="34" rx="24" ry="14" fill="#cbd5e1" opacity="0.85" />
            <ellipse cx="68" cy="48" rx="20" ry="14" fill="#64748b" stroke="#334155" strokeWidth="1.8" />

            <g transform="translate(62, 16)">
              <circle cx="0" cy="0" r="6" fill="#f59e0b" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse key={deg} cx="0" cy="-11" rx="3.5" ry="7" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.8" transform={`rotate(${deg} 0 0)`} />
              ))}
            </g>
          </g>

          {/* Obstacle C: Red Ladybug */}
          <g id="ladybug-meadow" transform="translate(735, 195)">
            <ellipse cx="26" cy="14" rx="7.5" ry="6.2" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
            <circle cx="32" cy="14" r="3.2" fill="#000000" />
            <line x1="19" y1="14" x2="31" y2="14" stroke="#000000" strokeWidth="1" />
            <circle cx="24" cy="11" r="1.2" fill="#000000" />
            <circle cx="24" cy="17" r="1.2" fill="#000000" />
          </g>

          {/* 5. Bottom-Right: Ancient Tree Trunk & Ant Nest Cave */}
          <g id="ancient-tree-nest">
            <path
              d="M 880 220 Q 860 350 890 560 L 1000 560 L 1000 220 Z"
              fill="url(#treeBarkGrad)"
            />
            <path d="M 910 260 Q 890 380 930 520" fill="none" stroke="#2e1a12" strokeWidth="3" opacity="0.6" />
            <path d="M 945 230 Q 920 370 960 540" fill="none" stroke="#2e1a12" strokeWidth="3.5" opacity="0.65" />

            {/* Tree roots */}
            <path d="M 885 460 Q 845 480 810 540 L 830 560 Q 865 510 900 480 Z" fill="#5c3826" />
            <path d="M 905 485 Q 875 515 850 560 L 870 560 Q 890 530 920 500 Z" fill="#43281c" />

            {/* Ant Nest Mound */}
            <ellipse cx="865" cy="460" rx="65" ry="48" fill="#8c5836" stroke="#63391f" strokeWidth="2.5" />
            <ellipse cx="862" cy="455" rx="52" ry="38" fill="#a46d47" />

            {/* Cave Entrance */}
            <ellipse cx="865" cy="462" rx="28" ry="24" fill="#1f0e07" />
            <ellipse cx="865" cy="466" rx="22" ry="18" fill="#000000" />

            {/* Welcoming Friend Ants */}
            <g transform="translate(830, 475) rotate(-20) scale(0.68)">
              <ellipse cx="-12" cy="0" rx="9" ry="6.5" fill="#381c10" />
              <circle cx="0" cy="0" r="5.5" fill="#4a2516" />
              <circle cx="10" cy="0" r="6" fill="#381c10" />
              <circle cx="12" cy="-2" r="1.4" fill="#ffffff" />
            </g>

            {/* Tiêu đề Tổ kiến */}
            <g transform="translate(865, 528)">
              <rect x="-55" y="-12" width="110" height="22" rx="11" fill="rgba(255,255,255,0.85)" stroke="#78350f" strokeWidth="1" />
              <text x="0" y="3" textAnchor="middle" fontSize="11" fontWeight="800" fill="#451a03" letterSpacing="0.03em">
                🏡 TỔ KIẾN
              </text>
            </g>
          </g>

          {/* 6. Measurable Virtual Path */}
          <path
            ref={pathRef}
            d={TRAIL_D}
            fill="none"
            stroke="transparent"
            strokeWidth="1"
          />

          {/* 7. The Dashed Centerline (ĐƯỜNG NÉT ĐỨT) */}
          <path
            d={TRAIL_D}
            fill="none"
            stroke="#8c5427"
            strokeWidth="3.2"
            strokeDasharray="7 10"
            strokeLinecap="round"
          />

          {/* 8. Traveled Path Highlight (Hiệu ứng phát sáng theo hành trình) */}
          {pathLength > 0 && clampedProgress > 0 && (
            <path
              d={TRAIL_D}
              fill="none"
              stroke="url(#walkedGlow)"
              strokeWidth="4.2"
              strokeDasharray="7 10"
              strokeLinecap="round"
              opacity="0.8"
            />
          )}

          {/* 9. CHECKPOINTS (ĐÃ XÓA SỐ % - GIỮ LẠI CHẤM PHÁT SÁNG HIỆN ĐẠI TINH TẾ) */}
          {CHECKPOINTS.map((cp) => {
            return (
              <g key={cp.id} transform={`translate(${cp.x}, ${cp.y})`}>
                {/* Vòng hào quang mờ */}
                <circle
                  r="10"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="1.2"
                  opacity="0.5"
                  className="animate-pulse"
                />
                {/* Chấm tròn ngọc phong cách hiện đại */}
                <circle
                  r="5"
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth="2"
                  filter="url(#dotGlow)"
                />
              </g>
            );
          })}

          {/* 10. The Ant Hero (Có Custom Mũ, Áo, Giày, Loại Kiến & Vác món ăn tương ứng) */}
          <g
            transform={`translate(${antPos.x}, ${antPos.y}) rotate(${antPos.angle})`}
            filter="url(#softGlow)"
            className={isRunning && !isCompleted ? 'ant-marching' : ''}
          >
            {/* 6 Walking legs with shoes color */}
            <g 
              stroke={currentShoes.id !== 'shoes_none' ? currentShoes.color : currentSkin.color} 
              strokeWidth="2.6" 
              strokeLinecap="round"
            >
              <line x1="-12" y1="-8" x2="-18" y2="-18" className={isRunning ? 'ant-leg-front' : ''} />
              <line x1="-2" y1="-9" x2="-4" y2="-20" className={isRunning ? 'ant-leg-mid' : ''} />
              <line x1="8" y1="-8" x2="14" y2="-19" className={isRunning ? 'ant-leg-back' : ''} />

              <line x1="-12" y1="8" x2="-18" y2="18" className={isRunning ? 'ant-leg-front-alt' : ''} />
              <line x1="-2" y1="9" x2="-4" y2="20" className={isRunning ? 'ant-leg-mid-alt' : ''} />
              <line x1="8" y1="8" x2="14" y2="19" className={isRunning ? 'ant-leg-back-alt' : ''} />
            </g>

            {/* Giày phản lực lửa mini nếu trang bị rocket */}
            {currentShoes.id === 'shoes_rocket' && isRunning && (
              <g>
                <circle cx="-19" cy="-19" r="3" fill="#f97316" className="animate-ping" />
                <circle cx="-19" cy="19" r="3" fill="#f97316" className="animate-ping" />
              </g>
            )}

            {/* Ant Body Parts: Abdomen, Thorax, Head */}
            {/* Abdomen (Bụng) */}
            <ellipse 
              cx="-16" 
              cy="0" 
              rx="14" 
              ry="10.5" 
              fill={currentSkin.color} 
              stroke={currentSkin.accentColor} 
              strokeWidth="1.6" 
            />
            <ellipse 
              cx="-18" 
              cy="-2.5" 
              rx="10" 
              ry="6" 
              fill={currentSkin.accentColor} 
              opacity="0.5" 
            />

            {/* Thorax (Ngực) */}
            <ellipse 
              cx="0" 
              cy="0" 
              rx="9" 
              ry="7.5" 
              fill={currentSkin.color} 
              stroke={currentSkin.accentColor} 
              strokeWidth="1.4" 
            />

            {/* Áo / Trang phục trên ngực */}
            {currentOutfit.id === 'outfit_backpack' && (
              <rect x="-6" y="-7" width="10" height="14" rx="2.5" fill="#f97316" stroke="#c2410c" strokeWidth="1" />
            )}
            {currentOutfit.id === 'outfit_overalls' && (
              <ellipse cx="0" cy="0" rx="7.5" ry="6" fill="#3b82f6" opacity="0.9" />
            )}
            {currentOutfit.id === 'outfit_cape' && (
              <path d="M -4 -6 Q -18 -10 -24 -4 Q -16 6 -4 6 Z" fill="#ef4444" opacity="0.95" />
            )}
            {currentOutfit.id === 'outfit_armor' && (
              <polygon points="-5,-6 5,-6 4,6 -4,6" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
            )}

            {/* Head (Đầu) */}
            <circle 
              cx="15" 
              cy="0" 
              r="9" 
              fill={currentSkin.color} 
              stroke={currentSkin.accentColor} 
              strokeWidth="1.6" 
            />

            {/* Eye */}
            <circle cx="18" cy="-3.5" r="2.4" fill="#ffffff" />
            <circle cx="19" cy="-3.5" r="1.4" fill="#000000" />
            <circle cx="18.5" cy="-4" r="0.7" fill="#ffffff" />

            {/* Antennae */}
            <path d="M 21 -4 Q 28 -12 32 -10" fill="none" stroke={currentSkin.accentColor} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32" cy="-10" r="1.5" fill="#f59e0b" />
            <path d="M 21 2 Q 28 8 32 6" fill="none" stroke={currentSkin.accentColor} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="32" cy="6" r="1.5" fill="#f59e0b" />

            {/* Mũ trên đầu */}
            {currentHat.id === 'hat_leaf' && (
              <path d="M 12 -6 Q 18 -14 26 -8 Q 20 -2 12 -6 Z" fill="#22c55e" stroke="#15803d" strokeWidth="1" />
            )}
            {currentHat.id === 'hat_straw' && (
              <g transform="translate(15, -4)">
                <ellipse cx="0" cy="0" rx="9" ry="3.5" fill="#eab308" />
                <path d="M -4 0 Q 0 -6 4 0 Z" fill="#ca8a04" />
              </g>
            )}
            {currentHat.id === 'hat_cowboy' && (
              <g transform="translate(15, -4)">
                <path d="M -9 0 Q 0 -3 9 0" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M -4 0 Q 0 -7 4 0 Z" fill="#78350f" />
              </g>
            )}
            {currentHat.id === 'hat_grad' && (
              <g transform="translate(15, -6)">
                <polygon points="0,-6 7,-3 0,0 -7,-3" fill="#1e3a8a" />
                <line x1="0" y1="-3" x2="5" y2="1" stroke="#fbbf24" strokeWidth="1.2" />
              </g>
            )}
            {currentHat.id === 'hat_crown' && (
              <polygon points="10,-6 10,-12 13,-9 16,-14 19,-9 22,-12 22,-6" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
            )}

            {/* 11. Carried Food on Ant's Back (CHỈ HIỆN KHI Ở GIAI ĐOẠN 2: THA MỒI TỪ KHO VỀ TỔ) */}
            {antPos.isCarrying && !isCompleted && (
              <g transform="translate(-4, -16)">
                {/* Nền đệm đồ ăn */}
                <ellipse cx="0" cy="0" rx="14" ry="11" fill={activeFood.color} opacity="0.95" stroke="#ffffff" strokeWidth="1.4" filter="url(#softGlow)" />
                <text x="0" y="4" textAnchor="middle" fontSize="13">
                  {activeFood.icon}
                </text>
              </g>
            )}

            {/* Hoàn thành: Bắn pháo hoa rực rỡ */}
            {isCompleted && (
              <g transform="translate(0, -22)">
                <text x="0" y="0" textAnchor="middle" fontSize="20" className="animate-bounce">🎉</text>
              </g>
            )}
          </g>

          {/* Tiêu đề & Thông tin đầu trang */}
          <g transform="translate(500, 36)">
            <text x="0" y="0" textAnchor="middle" fontSize="20" fontWeight="800" fill="#451a03" letterSpacing="-0.02em">
              Hành trình tập trung
            </text>
            <text x="0" y="20" textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#78350f" fontStyle="italic">
              {statusText}
            </text>
          </g>
        </svg>

        {/* HUD Điều khiển & Thông tin món ăn hiện đại */}
        <div className="ant-map-hud">
          <div className="ant-hud-card">
            <div className="flex items-center justify-between gap-3 w-full">
              {/* Thời gian còn lại */}
              <div className="ant-hud-time font-black">
                ⏱ {displayTime}
              </div>

              {/* Thông tin món ăn theo số phút người dùng chọn */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 shadow-sm">
                <span className="text-lg">{activeFood.icon}</span>
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                    {activeFood.name}
                    <span className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/50">
                      {activeFood.weightRange}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Cấp {activeFood.tier}/12 ({activeFood.minutesThreshold} phút)
                  </div>
                </div>
              </div>

              {/* Nút mở nhanh tủ đồ custom */}
              {onOpenWardrobe && (
                <button
                  onClick={onOpenWardrobe}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold border border-indigo-200 dark:border-indigo-800 transition-all shadow-sm"
                  title="Tùy biến ngoại hình kiến"
                >
                  <Shirt size={14} />
                  <span>Tủ đồ</span>
                </button>
              )}
            </div>

            {/* Thanh tiến độ rực rỡ */}
            <div className="ant-grass-bar-wrap">
              <div
                className="ant-grass-bar-fill"
                style={{ width: `${Math.round(clampedProgress * 100)}%` }}
              />
            </div>

            {/* Trạng thái chi tiết */}
            <div className="ant-hud-status text-xs">
              {isCompleted ? (
                <span style={{ color: '#059669', fontWeight: 700 }} className="flex items-center justify-center gap-1">
                  <CheckCircle2 size={14} />
                  Hoàn thành! Bạn đã tha về tổ {activeFood.name} (+{activeFood.avgMg} mg thức ăn tích lũy)!
                </span>
              ) : isRunning ? (
                <span style={{ color: '#854d0e', fontWeight: 600 }}>
                  {clampedProgress < 0.5 ? '🚀 ' : '🎒 '}
                  {statusText}
                </span>
              ) : (
                <span style={{ color: '#78350f', fontWeight: 600 }}>
                  Kiến sẵn sàng tại Tổ. Bấm "Bắt đầu tập trung" để tiến về kho thức ăn!
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
