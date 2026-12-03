import React, { useEffect, useMemo, useRef } from 'react';
import { MapPin, Maximize2, Minimize2 } from 'lucide-react';
import {
  CHAIR_COLORS,
  ROD_COLORS
} from '../../assets/focus-fishing/sprites/characters';
import { FISH_SPRITES } from '../../assets/focus-fishing/sprites/fish';
import { ITEM_SPRITES } from '../../assets/focus-fishing/sprites/items';
import { drawPixelGrid } from '../../assets/focus-fishing/spriteRenderer';
import {
  getCachedChibiImage,
  preloadAllChibiSprites
} from '../../assets/focus-fishing/chibiCharacters';
import PixelSprite from './PixelSprite';

const CANVAS_W = 640;
const CANVAS_H = 360;
const CANVAS_SCALE = 3; // 1920x1080 backing buffer so 384x384 chibi sprites stay crisp even in fullscreen

const ZONE_CONFIG = {
  zone_riverbank: {
    label: 'Bờ sông Thác Bạc',
    habitatLabel: 'Nước ngọt',
    bgUrl: '/assets/focus-fishing/scenes/zone_riverbank.jpg',
    isSea: false,
    walkStart: { x: 0.62, y: 0.69 },
    chairPos: { x: 0.48, y: 0.63 },
    bobberPos: { x: 0.35, y: 0.56 },
    decorPos: { x: 0.57, y: 0.75 },
    flipChar: true,
    waterfall: { x: 0.37, y: 0.33, w: 0.08, h: 0.14 },
    sparkles: [
      [0.39, 0.57], [0.33, 0.61], [0.42, 0.51], [0.68, 0.88], [0.76, 0.84], [0.85, 0.91]
    ]
  },
  zone_lotus_pond: {
    label: 'Hồ Sen Hoàng Hôn',
    habitatLabel: 'Hồ tĩnh lặng',
    bgUrl: '/assets/focus-fishing/scenes/zone_lotus_pond.jpg',
    isSea: false,
    walkStart: { x: 0.34, y: 0.72 },
    chairPos: { x: 0.45, y: 0.66 },
    bobberPos: { x: 0.58, y: 0.64 },
    decorPos: { x: 0.37, y: 0.62 },
    flipChar: false,
    waterfall: null,
    sparkles: [
      [0.54, 0.58], [0.61, 0.67], [0.49, 0.51], [0.39, 0.35], [0.72, 0.79]
    ]
  },
  zone_coral_sea: {
    label: 'Vịnh San Hô Biển Xanh',
    habitatLabel: 'Nước biển · Cấp 7+',
    bgUrl: '/assets/focus-fishing/scenes/zone_coral_sea.jpg',
    isSea: true,
    walkStart: { x: 0.52, y: 0.66 },
    chairPos: { x: 0.39, y: 0.62 },
    bobberPos: { x: 0.24, y: 0.59 },
    decorPos: { x: 0.48, y: 0.55 },
    flipChar: true,
    waterfall: null,
    sparkles: [
      [0.21, 0.52], [0.27, 0.66], [0.16, 0.62], [0.14, 0.38], [0.31, 0.77]
    ]
  },
  zone_abyss_bay: {
    label: 'Biển Đêm Ánh Lân Tinh',
    habitatLabel: 'Biển sâu · Cấp 10+',
    bgUrl: '/assets/focus-fishing/scenes/zone_abyss_bay.jpg',
    isSea: true,
    walkStart: { x: 0.75, y: 0.65 },
    chairPos: { x: 0.62, y: 0.68 },
    bobberPos: { x: 0.45, y: 0.74 },
    decorPos: { x: 0.71, y: 0.71 },
    flipChar: true,
    waterfall: null,
    sparkles: [
      [0.41, 0.68], [0.32, 0.76], [0.49, 0.81], [0.24, 0.63], [0.18, 0.79]
    ]
  }
};

function drawIsometricChair(ctx, chairId, cx, cy, flipChar) {
  const colors = CHAIR_COLORS[chairId] || CHAIR_COLORS.chair_wood;
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const backX = flipChar ? cx + 9 : cx - 13;
  ctx.fillStyle = colors.dark;
  ctx.fillRect(backX, cy - 16, 4, 24);
  ctx.fillRect(cx - 10, cy + 2, 3, 10);
  ctx.fillRect(cx + 8, cy + 2, 3, 10);

  ctx.fillStyle = colors.main;
  ctx.fillRect(backX + 1, cy - 14, 4, 15);
  ctx.fillRect(cx - 11, cy - 1, 22, 6);
  ctx.fillStyle = colors.highlight;
  ctx.fillRect(cx - 9, cy - 1, 18, 3);
  ctx.restore();
}

function drawSceneDecor(ctx, equippedItems, dx, dy, tick) {
  const decor = equippedItems?.decor || 'decor_none';
  if (decor !== 'decor_none') {
    const sprite = ITEM_SPRITES[decor];
    if (sprite) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(dx + 16, dy + 22, 13, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPixelGrid(ctx, sprite.grid, sprite.palette, Math.round(dx), Math.round(dy), 2, false);
      if (decor === 'decor_lantern') {
        const alpha = 0.16 + 0.08 * Math.sin(tick * 0.25);
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx + 16, dy + 8, 22, 0, Math.PI * 2);
        ctx.fill();
      } else if (decor === 'decor_camp_kettle') {
        const glowAlpha = 0.14 + 0.07 * Math.sin(tick * 0.35);
        ctx.fillStyle = `rgba(251, 146, 60, ${glowAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dx + 16, dy + 16, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const acc = equippedItems?.accessory;
  if (acc && acc !== 'acc_none') {
    const lx = dx - 28;
    const ly = dy + 4;
    const sprite = ITEM_SPRITES[acc];
    if (sprite) {
      drawPixelGrid(ctx, sprite.grid, sprite.palette, Math.round(lx), Math.round(ly), 2, false);
      if (acc === 'acc_firefly_lamp') {
        const glowAlpha = 0.18 + 0.1 * Math.sin(tick * 0.3);
        ctx.fillStyle = `rgba(250, 204, 21, ${glowAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(lx + 16, ly + 10, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawChibiSprite(ctx, { img, centerX, footY, drawSize, bobY = 0, walkTilt = 0, flipX = false }) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(centerX, footY - 2, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!img || !img.complete || img.naturalWidth === 0) {
    ctx.restore();
    return;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(centerX, footY - drawSize / 2 + bobY);
  if (walkTilt !== 0) {
    ctx.rotate(walkTilt);
  }
  if (flipX) {
    ctx.scale(-1, 1);
  }
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

export default function FishingScene({
  profile,
  activeSession,
  recentCatch,
  isFullscreen = false,
  hideChrome = false,
  onToggleFullscreen,
  fullscreenControls = null
}) {
  const canvasRef = useRef(null);
  const walkProgressRef = useRef(0);
  const prevStatusRef = useRef('idle');

  const equippedItems = profile?.equippedItems || {};
  const zoneId = equippedItems.zone || 'zone_riverbank';
  const zone = useMemo(() => ZONE_CONFIG[zoneId] || ZONE_CONFIG.zone_riverbank, [zoneId]);

  useEffect(() => {
    preloadAllChibiSprites();
  }, []);

  const gameState = useMemo(() => {
    if (!activeSession) return 'idle';
    if (recentCatch) return 'catching';
    if (activeSession.status === 'running') return 'fishing';
    if (activeSession.status === 'paused') return 'paused';
    return 'idle';
  }, [activeSession, recentCatch]);

  useEffect(() => {
    if (gameState === 'fishing' && prevStatusRef.current !== 'fishing' && prevStatusRef.current !== 'catching') {
      walkProgressRef.current = 0;
    } else if (gameState === 'idle') {
      walkProgressRef.current = 0;
    }
    prevStatusRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = null;
    let tick = 0;
    let lastDraw = 0;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    function renderOverlay(ts) {
      rafId = requestAnimationFrame(renderOverlay);
      if (ts - lastDraw < 75 && lastDraw !== 0) return;
      lastDraw = ts;
      tick += 1;

      if (!reducedMotion && (gameState === 'fishing' || gameState === 'catching')) {
        if (walkProgressRef.current < 1) {
          walkProgressRef.current = Math.min(1, walkProgressRef.current + 0.08);
        }
      } else if (gameState === 'paused') {
        walkProgressRef.current = 1;
      }

      ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.imageSmoothingEnabled = false;

      // 1. Animated Waterfall Foam & Spray
      if (zone.waterfall && !reducedMotion) {
        const wx = Math.round(zone.waterfall.x * CANVAS_W);
        const wy = Math.round(zone.waterfall.y * CANVAS_H);
        const ww = Math.round(zone.waterfall.w * CANVAS_W);
        const wh = Math.round(zone.waterfall.h * CANVAS_H);

        for (let i = 0; i < 6; i += 1) {
          const dropY = wy + ((tick * 4 + i * 11) % wh);
          const dropX = wx + ((i * 9) % ww);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.fillRect(dropX, dropY, 4, 8);
        }

        const foamY = wy + wh - 2;
        ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
        for (let f = 0; f < 5; f += 1) {
          const fx = wx - 6 + f * 12 + (tick % 4 < 2 ? 0 : 2);
          const fy = foamY + Math.round(Math.sin(tick * 0.4 + f) * 2);
          ctx.fillRect(fx, fy, 7, 4);
        }
      }

      // 2. Water Sparkles
      zone.sparkles.forEach(([sxNorm, syNorm], idx) => {
        const sx = Math.round(sxNorm * CANVAS_W);
        const sy = Math.round(syNorm * CANVAS_H);
        const phase = (tick + idx * 5) % 14;
        if (phase < 7) {
          ctx.fillStyle = zone.id === 'zone_abyss_bay' ? 'rgba(34, 211, 238, 0.85)' : 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(sx - 3, sy, 6, 2);
          ctx.fillRect(sx - 1, sy - 2, 2, 6);
        }
      });

      // 3. Equipped Riverbank Decor & Chair
      const chairCx = Math.round(zone.chairPos.x * CANVAS_W);
      const chairCy = Math.round(zone.chairPos.y * CANVAS_H);
      drawSceneDecor(
        ctx,
        equippedItems,
        Math.round(zone.decorPos.x * CANVAS_W),
        Math.round(zone.decorPos.y * CANVAS_H),
        tick
      );
      drawIsometricChair(ctx, equippedItems.chair, chairCx, chairCy, zone.flipChar);

      // 4. 2D Chibi Anime Character preserving exact original flow (idle -> walk -> wait fishing -> catch)
      const isWalking = gameState === 'fishing' && walkProgressRef.current < 1;
      const animState = isWalking
        ? 'walk'
        : gameState === 'catching'
          ? 'catch'
          : gameState === 'fishing' || gameState === 'paused'
            ? 'wait'
            : 'idle';

      const startCenterX = Math.round(zone.walkStart.x * CANVAS_W);
      const startFootY = Math.round(zone.walkStart.y * CANVAS_H) + 8;
      const sitCenterX = chairCx;
      const sitFootY = chairCy + 14;

      const centerX = isWalking
        ? startCenterX + (sitCenterX - startCenterX) * walkProgressRef.current
        : animState === 'wait' || animState === 'catch'
          ? sitCenterX
          : startCenterX;
      const footY = isWalking
        ? startFootY + (sitFootY - startFootY) * walkProgressRef.current
        : animState === 'wait' || animState === 'catch'
          ? sitFootY
          : startFootY;

      const bobY = reducedMotion
        ? 0
        : animState === 'walk'
          ? -Math.abs(Math.sin(tick * 0.65) * 4)
          : animState === 'idle' && tick % 12 < 6
            ? 1
            : 0;
      const walkTilt = animState === 'walk' && !reducedMotion ? Math.sin(tick * 0.65) * 0.05 : 0;

      const gender = profile?.characterGender === 'male' ? 'male' : 'female';
      const chibiImg = getCachedChibiImage(gender, animState);

      drawChibiSprite(ctx, {
        img: chibiImg,
        centerX,
        footY,
        drawSize: 96,
        bobY,
        walkTilt,
        flipX: zone.flipChar
      });

      // 5. Equipped Fishing Rod, Line, Bobber, Bait/Lure Effects & Catch Pop-up
      if ((animState === 'wait' || animState === 'catch') && walkProgressRef.current >= 1) {
        const rod = ROD_COLORS[equippedItems.rod] || ROD_COLORS.rod_bamboo;
        const dir = zone.flipChar ? -1 : 1;
        const handX = Math.round(centerX + dir * 10);
        const handY = Math.round(footY - 36 + bobY);
        const rodTipX = Math.round(centerX + dir * 36);
        const rodTipY = Math.round(footY - (animState === 'catch' ? 78 : 62) + bobY);

        // Draw equipped rod shaft + glowing tip
        ctx.save();
        ctx.strokeStyle = rod.shaft;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(handX, handY);
        ctx.lineTo(rodTipX, rodTipY);
        ctx.stroke();
        ctx.fillStyle = rod.tip;
        ctx.beginPath();
        ctx.arc(rodTipX, rodTipY, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const bobberX = Math.round(zone.bobberPos.x * CANVAS_W);
        const bobberY =
          Math.round(zone.bobberPos.y * CANVAS_H) +
          (animState === 'catch' ? -8 : reducedMotion ? 0 : Math.round(Math.sin(tick * 0.45) * 2.5));

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rodTipX, rodTipY);
        ctx.lineTo(bobberX, bobberY);
        ctx.stroke();

        // Glow aura around bobber when glowing lure is equipped
        if (equippedItems?.accessory === 'acc_glow_lure') {
          const lureAlpha = 0.22 + 0.12 * Math.sin(tick * 0.35);
          ctx.fillStyle = `rgba(34, 211, 238, ${lureAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(bobberX, bobberY + 2, 16, 0, Math.PI * 2);
          ctx.fill();
        } else if (equippedItems?.accessory === 'acc_corn_bait') {
          const baitAlpha = 0.16 + 0.08 * Math.sin(tick * 0.3);
          ctx.fillStyle = `rgba(250, 204, 21, ${baitAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(bobberX, bobberY + 2, 13, 0, Math.PI * 2);
          ctx.fill();
        }

        const ringR = 6 + (tick % 6);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(bobberX, bobberY + 4, ringR, ringR * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#1e1b18';
        ctx.fillRect(bobberX - 4, bobberY - 4, 8, 8);
        ctx.fillStyle = rod.bobber;
        ctx.fillRect(bobberX - 3, bobberY - 3, 6, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bobberX - 3, bobberY, 6, 3);

        if (animState === 'catch' && recentCatch) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bobberX - 14, bobberY - 6, 4, 4);
          ctx.fillRect(bobberX + 10, bobberY - 8, 4, 4);
          ctx.fillRect(bobberX - 2, bobberY - 14, 4, 4);

          const spriteDef = FISH_SPRITES[recentCatch.itemKey] || ITEM_SPRITES[recentCatch.itemKey];
          if (spriteDef) {
            ctx.imageSmoothingEnabled = false;
            const popY = bobberY - 46 + (tick % 4 < 2 ? -3 : 0);
            drawPixelGrid(ctx, spriteDef.grid, spriteDef.palette, bobberX - 20, popY, 2.5, false);
          }
        }
      }

      if ((zoneId === 'zone_abyss_bay' || zoneId === 'zone_lotus_pond') && !reducedMotion) {
        for (let i = 0; i < 4; i += 1) {
          const fx = Math.round((0.25 + i * 0.16) * CANVAS_W + Math.sin(tick * 0.1 + i) * 18);
          const fy = Math.round((0.42 + (i % 2) * 0.14) * CANVAS_H + Math.cos(tick * 0.13 + i) * 10);
          ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.fillRect(fx, fy, 3, 3);
        }
      }
    }

    rafId = requestAnimationFrame(renderOverlay);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [zone, zoneId, gameState, equippedItems, profile?.characterGender, recentCatch]);

  return (
    <div className="ff-scene-stage">
      <div className="ff-scene-frame">
        <img
          src={zone.bgUrl}
          alt={zone.label}
          className="ff-scene-bg-img"
          draggable={false}
        />
        <canvas
          ref={canvasRef}
          width={CANVAS_W * CANVAS_SCALE}
          height={CANVAS_H * CANVAS_SCALE}
          className="ff-scene-canvas ff-scene-overlay"
          aria-label={`Khung cảnh Focus Fishing tại ${zone.label}`}
        />
      </div>

      {!hideChrome && (
        <div className="ff-scene-zone-badge">
          <MapPin size={13} aria-hidden="true" style={{ color: zone.isSea ? '#0284c7' : '#16a34a', flexShrink: 0 }} />
          <span>{zone.label}</span>
          <span className="ff-scene-zone-sub">{zone.habitatLabel}</span>
        </div>
      )}

      <div className="ff-scene-top-right">
        {!hideChrome && (
          <div className="ff-scene-state-pill" data-state={gameState}>
            {gameState === 'fishing' && 'Đang thả câu tập trung'}
            {gameState === 'catching' && 'Cá đang cắn câu!'}
            {gameState === 'paused' && 'Đang tạm dừng'}
            {gameState === 'idle' && 'Sẵn sàng thả câu'}
          </div>
        )}

        {onToggleFullscreen && (
          <button
            type="button"
            className="ff-scene-fs-btn"
            data-testid="ff-scene-fullscreen-btn"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Toàn màn hình để treo web (F)'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Mở toàn màn hình'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        )}
      </div>

      {isFullscreen && fullscreenControls}

      {recentCatch && (
        <div className="ff-catch-toast" role="status" aria-live="polite">
          <PixelSprite spriteKey={recentCatch.itemKey} size={28} alt={recentCatch.itemName} />
          <div style={{ minWidth: 0 }}>
            <div className="ff-catch-toast-title">Vừa câu được</div>
            <div className="ff-catch-toast-name">{recentCatch.itemName}</div>
          </div>
        </div>
      )}
    </div>
  );
}
