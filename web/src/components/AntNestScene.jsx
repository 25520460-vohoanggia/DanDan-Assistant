import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';

// Exact SVG curve matching the dashed trail on ant-focus-map.jpg (1024 x 571)
const MAP_PATH_D =
  'M 256,175 C 320,185 310,280 255,345 C 210,395 270,440 350,415 C 410,390 460,330 505,290 C 540,240 585,170 655,165 C 715,160 770,190 755,235 C 740,305 680,380 630,430 C 600,470 690,505 765,475 C 790,465 815,455 835,445';

const MILESTONES = [
  { pct: 0, x: 256, y: 175, label: '0%' },
  { pct: 0.2, x: 255, y: 345, label: '20%' },
  { pct: 0.5, x: 505, y: 290, label: '50%' },
  { pct: 0.75, x: 755, y: 235, label: '75%' },
  { pct: 1.0, x: 765, y: 475, label: '100%' }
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
  const [antPos, setAntPos] = useState({ x: 256, y: 175, angle: 35 });

  const clampedProgress = isCompleted ? 1 : Math.max(0, Math.min(1, progress));

  // Initialize and measure the exact path length
  useEffect(() => {
    const path = pathRef.current;
    if (path) {
      setPathLength(path.getTotalLength());
    }
  }, []);

  // Compute ant position and tangent rotation along the dashed trail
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
        {/* Watercolor Map Background Image */}
        <img
          src="/ant-focus-map.jpg"
          alt="Bản đồ hành trình kiến tha mồi về tổ"
          className="ant-map-bg"
          loading="eager"
        />

        {/* Interactive SVG Overlay with animated dashed path & walking ant */}
        <svg
          viewBox="0 0 1024 571"
          className="ant-map-overlay"
          role="img"
          aria-label={`Kiến đang di chuyển: ${Math.round(clampedProgress * 100)}%`}
        >
          <defs>
            <linearGradient id="walkedTrailGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>

            <filter id="antGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#78350f" floodOpacity="0.4" />
            </filter>

            <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#fbbf24" floodOpacity="0.8" />
            </filter>
          </defs>

          {/* 1. Base Hidden/Measured Path */}
          <path
            ref={pathRef}
            id="ant-trail-path"
            d={MAP_PATH_D}
            fill="none"
            stroke="transparent"
            strokeWidth="1"
          />

          {/* 2. Full Dashed Path (Đường nét đứt trên bản đồ) */}
          <path
            d={MAP_PATH_D}
            fill="none"
            stroke="rgba(120, 53, 15, 0.42)"
            strokeWidth="3.2"
            strokeDasharray="6 9"
            strokeLinecap="round"
          />

          {/* 3. Traveled Glow Trail (Đoạn đường đã hoàn thành) */}
          {pathLength > 0 && clampedProgress > 0 && (
            <path
              d={MAP_PATH_D}
              fill="none"
              stroke="url(#walkedTrailGrad)"
              strokeWidth="4"
              strokeDasharray="6 9"
              strokeDashoffset={pathLength * (1 - clampedProgress)}
              style={{
                strokeDasharray: `${pathLength * clampedProgress} ${pathLength}`,
                transition: 'stroke-dasharray 0.5s ease'
              }}
            />
          )}

          {/* 4. Milestones Checkpoints (0%, 20%, 50%, 75%, 100%) */}
          {MILESTONES.map((m) => {
            const isReached = clampedProgress >= m.pct;
            return (
              <g key={m.label} transform={`translate(${m.x}, ${m.y})`}>
                <circle
                  r={isReached ? 9 : 7}
                  fill={isReached ? '#10b981' : 'rgba(146, 64, 14, 0.65)'}
                  stroke="#ffffff"
                  strokeWidth="2"
                  filter={isReached ? 'url(#goldGlow)' : undefined}
                />
                {isReached && (
                  <circle
                    r="14"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1.5"
                    opacity="0.6"
                    className="pulse-ring"
                  />
                )}
              </g>
            );
          })}

          {/* 5. Cute Worker Ant Character */}
          <g
            transform={`translate(${antPos.x}, ${antPos.y}) rotate(${antPos.angle})`}
            filter="url(#antGlow)"
            className={isRunning && !isCompleted ? 'ant-marching' : ''}
          >
            {/* Walking legs */}
            <g stroke="#261009" strokeWidth="2.4" strokeLinecap="round">
              <line x1="-12" y1="-8" x2="-18" y2="-18" className={isRunning ? 'ant-leg-front' : ''} />
              <line x1="-2" y1="-9" x2="-4" y2="-20" className={isRunning ? 'ant-leg-mid' : ''} />
              <line x1="8" y1="-8" x2="14" y2="-19" className={isRunning ? 'ant-leg-back' : ''} />

              <line x1="-12" y1="8" x2="-18" y2="18" className={isRunning ? 'ant-leg-front-alt' : ''} />
              <line x1="-2" y1="9" x2="-4" y2="20" className={isRunning ? 'ant-leg-mid-alt' : ''} />
              <line x1="8" y1="8" x2="14" y2="19" className={isRunning ? 'ant-leg-back-alt' : ''} />
            </g>

            {/* Ant Body: Abdomen (sau), Thorax (giữa), Head (trước) */}
            {/* Abdomen */}
            <ellipse cx="-16" cy="0" rx="14" ry="10" fill="#381c10" stroke="#1f0e07" strokeWidth="1.5" />
            <ellipse cx="-18" cy="-2" rx="10" ry="6" fill="#4d2716" opacity="0.6" />

            {/* Thorax */}
            <ellipse cx="0" cy="0" rx="9" ry="7.5" fill="#4a2516" stroke="#261009" strokeWidth="1.2" />

            {/* Head */}
            <circle cx="15" cy="0" r="9" fill="#381c10" stroke="#1f0e07" strokeWidth="1.5" />

            {/* Eye */}
            <circle cx="18" cy="-3.5" r="2.2" fill="#ffffff" />
            <circle cx="19" cy="-3.5" r="1.2" fill="#000000" />
            <circle cx="18.5" cy="-4" r="0.6" fill="#ffffff" />

            {/* Antennae */}
            <path
              d="M 21 -4 Q 28 -12 32 -10"
              fill="none"
              stroke="#261009"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="32" cy="-10" r="1.5" fill="#f59e0b" />

            <path
              d="M 21 2 Q 28 8 32 6"
              fill="none"
              stroke="#261009"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="32" cy="6" r="1.5" fill="#f59e0b" />

            {/* 6. Carried Food on Ant's Back */}
            {clampedProgress < 1 && (
              <g transform="translate(-4, -14)">
                {foodMode === 'cookie' || foodMode === 'mix' ? (
                  // Bánh quy sô-cô-la chip
                  <g>
                    <circle cx="0" cy="0" r="12" fill="#d97706" stroke="#92400e" strokeWidth="1.5" />
                    <circle cx="-5" cy="-4" r="2.2" fill="#451a03" />
                    <circle cx="4" cy="-3" r="2.5" fill="#451a03" />
                    <circle cx="-2" cy="4" r="2.2" fill="#451a03" />
                    <circle cx="5" cy="4" r="1.8" fill="#451a03" />
                    <ellipse cx="-2" cy="-2" rx="10" ry="8" fill="rgba(255,255,255,0.2)" />
                  </g>
                ) : foodMode === 'seed' ? (
                  // Hạt mầm hướng dương
                  <g>
                    <ellipse cx="0" cy="0" rx="13" ry="7.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" transform="rotate(-18)" />
                    <path d="M-8 -2 Q 0 -5 8 -2" fill="none" stroke="#fef3c7" strokeWidth="1.2" />
                  </g>
                ) : foodMode === 'sugar' ? (
                  // Viên đường tinh thể
                  <g>
                    <rect x="-9" y="-9" width="18" height="18" rx="3.5" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1.6" transform="rotate(15)" />
                    <path d="M -5 -5 L 4 -2" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                ) : (
                  // Tinh thể muối
                  <g>
                    <polygon points="0,-12 11,0 0,12 -11,0" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
                    <circle cx="0" cy="0" r="2.5" fill="#e2e8f0" />
                  </g>
                )}
              </g>
            )}

            {/* Celebration spark when completed */}
            {isCompleted && (
              <g transform="translate(0, -22)">
                <text x="0" y="0" textAnchor="middle" fontSize="16">🎉</text>
              </g>
            )}
          </g>
        </svg>

        {/* Bottom Center Storybook HUD (Timer + Grassy Progress Bar) */}
        <div className="ant-map-hud">
          <div className="ant-hud-card">
            <div className="ant-hud-time">
              ⏱ {displayTime}
            </div>

            {/* Grassy Style Progress Bar */}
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
                  Kiến đang sẵn sàng tại kho thức ăn (0%)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
