import React, { useEffect, useRef } from 'react';
import { useSound } from './SoundProvider';

const ORB_CANVAS_SCALE = 1.64;

const STATE_PRESETS = {
  spawning: { speed: 1.72, energy: 1.48, turbulence: 0.78, bloom: 1.0 },
  idle: { speed: 0.62, energy: 1.04, turbulence: 0.34, bloom: 1.0 },
  typing: { speed: 1.18, energy: 1.32, turbulence: 0.58, bloom: 1.0 },
  thinking: { speed: 2.55, energy: 1.78, turbulence: 1.02, bloom: 1.0 },
  docked: { speed: 0.78, energy: 1.1, turbulence: 0.38, bloom: 1.0 },
  closing: { speed: 2.3, energy: 1.42, turbulence: 0.92, bloom: 0.0 }
};

const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolution;
uniform float uPhase;
uniform float uEnergy;
uniform float uTurbulence;
uniform float uBloom;
uniform vec2 uPointer;
uniform float uHover;
uniform vec2 uRippleOrigin;
uniform float uRippleAge;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

vec3 rotY(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
}

vec3 rotX(vec3 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
}

// Seam-free continuous rim prism palette sampled on unit 2D normal direction
vec3 rimPrismColor(vec2 dir2d, float t) {
  vec3 cCyan = vec3(0.220, 0.741, 0.973);   // #38BDF8
  vec3 cBlue = vec3(0.259, 0.522, 0.957);   // #4285F4
  vec3 cViolet = vec3(0.545, 0.361, 0.965); // #8B5CF6
  vec3 cOrchid = vec3(1.000, 0.180, 0.576); // #FF2E93

  float w1 = 0.5 + 0.5 * (dir2d.x * cos(t * 0.52) - dir2d.y * sin(t * 0.52));
  float w2 = 0.5 + 0.5 * (dir2d.y * cos(t * 0.41) + dir2d.x * sin(t * 0.41));
  vec3 cool = mix(cBlue, cCyan, smoothstep(0.15, 0.85, w1));
  vec3 warm = mix(cViolet, cOrchid, smoothstep(0.18, 0.86, w2));
  return mix(cool, warm, smoothstep(0.22, 0.82, 0.5 + 0.5 * (dir2d.x * 0.45 - dir2d.y * 0.89)));
}

void main() {
  float minDim = max(1.0, min(uResolution.x, uResolution.y));
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / minDim * 1.64;

  float edgeFade = smoothstep(1.61, 1.24, length(uv));
  float bloomNorm = clamp(uBloom, 0.0, 1.0);
  if (edgeFade <= 0.001 || bloomNorm <= 0.006) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float r = length(uv);
  float bloomScale = mix(0.08, 1.0, smoothstep(0.0, 1.0, bloomNorm));
  float rNorm = r / bloomScale;
  float pixelStep = 1.64 / (minDim * bloomScale);
  float aa = max(0.0022, 1.35 * pixelStep);
  float sphereMask = smoothstep(1.0 + aa, 1.0 - aa, rNorm);

  vec2 unitDir = r > 0.0001 ? uv / r : vec2(0.0, 1.0);
  vec3 rimPal = rimPrismColor(unitDir, uPhase + dot(uPointer, vec2(0.45, -0.35)));

  // Crisp optical corona right at glass boundary + tight clean halo
  float outerDist = max(rNorm - 0.992, 0.0);
  float rimCorona = exp(-outerDist * 16.5) * (0.46 + 0.16 * uHover);
  float outerHalo = exp(-outerDist * 4.9) * (0.24 + 0.10 * uHover);
  vec3 auraCol = rimPal * (rimCorona + outerHalo) * uEnergy * bloomNorm;
  float auraAlpha = clamp((rimCorona * 0.82 + outerHalo * 0.55) * bloomNorm, 0.0, 0.9);

  // 4 Orbiting 3D Luminous Micro-Motes strictly outside glass silhouette (rNorm > 1.02)
  vec3 moteCol = vec3(0.0);
  float moteAlpha = 0.0;
  vec2 pScaled = uv / bloomScale;
  if (rNorm > 1.01) {
    for (int m = 0; m < 4; m++) {
      float fm = float(m);
      float speedMul = 0.68 + fm * 0.21;
      float orbitAng = uPhase * speedMul + fm * 1.5708;
      float radiusOrbit = 1.13 + 0.05 * sin(uPhase * 0.8 + fm * 2.1);
      float tilt = 0.34 + fm * 0.22;

      vec3 mp = vec3(cos(orbitAng) * radiusOrbit, sin(orbitAng) * 0.44 * radiusOrbit, sin(orbitAng) * radiusOrbit);
      mp = rotY(rotX(mp, tilt * (1.0 + fm * 0.14) + uPointer.y * 0.18), fm * 0.9 + uPointer.x * 0.22);

      // Push any projected interior mote radially outward to >= 1.08 so motes orbit around sphere
      float xyLen = length(mp.xy);
      vec2 mpProj = xyLen > 0.001 ? mp.xy * (max(1.08, xyLen) / xyLen) : vec2(1.08, 0.0);

      float dMote = length(pScaled - mpProj);
      float depthFade = smoothstep(-0.65, 0.75, mp.z);
      float sparkle = 0.72 + 0.28 * sin(uPhase * 2.9 + fm * 2.4);
      float core = exp(-dMote * dMote * 1750.0) * 1.5;
      float bloomMote = exp(-dMote * dMote * 165.0) * 0.34;

      vec3 mc = (m == 0 || m == 2)
        ? mix(vec3(0.220, 0.741, 0.973), vec3(1.0), 0.48)
        : mix(vec3(0.545, 0.361, 0.965), vec3(1.000, 0.180, 0.576), 0.55);

      float wMote = (core + bloomMote) * depthFade * sparkle * bloomNorm * (0.62 + 0.38 * uHover + 0.25 * (uEnergy - 1.0));
      moteCol += mc * wMote;
      moteAlpha = max(moteAlpha, clamp(wMote * 0.9, 0.0, 0.95));
    }
  }

  vec3 glassCol = vec3(0.0);
  float insideAlpha = 0.0;

  if (sphereMask > 0.001) {
    vec2 p = pScaled / max(1.0, rNorm);
    float z = sqrt(max(0.0, 1.0 - dot(p, p)));
    vec3 baseN = vec3(p, z);

    // Interactive gaze bulge on sphere normal
    vec2 tiltXY = uPointer * (0.14 + 0.12 * uHover);
    vec3 N = normalize(vec3(baseN.xy - tiltXY, baseN.z + 0.07 * uHover));

    // Click concentric 3D shockwave ripple
    float wave = 0.0;
    if (uRippleAge > 0.001 && uRippleAge < 2.0) {
      vec2 ripDelta = p - uRippleOrigin;
      float dRip = length(ripDelta);
      float waveFront = uRippleAge * 0.98;
      float ringEnv = exp(-abs(dRip - waveFront) * 11.5) * exp(-uRippleAge * 2.1);
      wave = sin((dRip - waveFront) * 26.0) * ringEnv;
      vec2 ripDir = dRip > 0.0001 ? ripDelta / dRip : vec2(0.0, 1.0);
      N = normalize(N + vec3(ripDir * wave * 0.38, 0.0));
    }

    float viewDot = max(N.z, 0.0);
    float fresnelSharp = pow(1.0 - viewDot, 4.6);
    float edgeMask = pow(1.0 - viewDot, 2.1);

    // Refracted 3D interior ray + singularity unfurl swirl on spawn/close
    vec3 refracted = refract(vec3(0.0, 0.0, -1.0), N, 0.72);
    float swirl = (1.0 - bloomNorm) * 3.8 + (uEnergy - 1.0) * 0.26 * (1.0 - z);
    float cs = cos(swirl);
    float sn = sin(swirl);
    vec2 pr = vec2(
      p.x * cs - p.y * sn + refracted.x * 0.18,
      p.x * sn + p.y * cs + refracted.y * 0.18
    );
    float zr = sqrt(max(0.0, 1.0 - min(0.999, dot(pr, pr))));
    vec3 S = normalize(vec3(pr, zr));

    // Smooth continuous 3D rotation driven by phase + pointer gaze
    S = rotY(S, uPhase * 0.25 + uPointer.x * 0.48);
    S = rotX(S, -uPhase * 0.17 - uPointer.y * 0.42);

    // Silky, low-frequency 3D harmonic curl field (zero bumpy wiggles or cloudy noise)
    vec3 curl = vec3(
      sin(S.y * 2.2 + uPhase * 0.78) * cos(S.z * 2.0 - uPhase * 0.56),
      sin(S.z * 2.4 - uPhase * 0.69) * cos(S.x * 2.1 + uPhase * 0.52),
      sin(S.x * 2.3 + uPhase * 0.64) * cos(S.y * 2.1 - uPhase * 0.66)
    );
    float nSilk = noise3(S * 2.1 + vec3(uPhase * 0.28, -uPhase * 0.18, uPhase * 0.15)) - 0.5;
    vec3 Q = normalize(S + curl * (0.28 + 0.12 * uTurbulence) + nSilk * 0.14);

    // --- LAYER C: Deep Back Refraction (inverted back-wall cobalt caustic + lower-right exit focus) ---
    vec3 Sback = normalize(vec3(-p.x * 0.76 + refracted.x * 0.28, -p.y * 0.76 + refracted.y * 0.28, max(0.08, z)));
    Sback = rotY(Sback, -uPhase * 0.19 + uPointer.x * 0.28);
    Sback = rotX(Sback, uPhase * 0.13 - uPointer.y * 0.24);
    vec3 axisBack = normalize(vec3(0.42 * sin(uPhase * 0.24), 0.78, 0.46 * cos(uPhase * 0.24)));
    float dBack = abs(dot(Sback, axisBack) + 0.15 * sin(Sback.x * 2.4 - uPhase * 0.52));
    float backBand = exp(-dBack * dBack * 20.0) * (0.24 + 0.56 * (1.0 - viewDot));
    vec3 deepSapphire = mix(vec3(0.082, 0.220, 0.690), vec3(0.280, 0.200, 0.780), 0.5 + 0.5 * Sback.x);
    vec3 backLayer = deepSapphire * backBand * 0.48;

    vec3 exitLight = normalize(vec3(0.46, -0.54, 0.70));
    float exitCaustic = pow(max(dot(N, exitLight), 0.0), 11.0) * smoothstep(0.38, 0.94, 1.0 - viewDot);
    backLayer += mix(vec3(0.259, 0.522, 0.957), vec3(1.000, 0.180, 0.576), 0.45) * exitCaustic * 0.62;

    // --- LAYER B: Secondary Silk Fold (Electric Violet #8B5CF6 -> Vivid Neon Orchid #FF2E93) ---
    vec3 axisSec = normalize(vec3(0.74, 0.54 * cos(uPhase * 0.29), 0.39 * sin(uPhase * 0.29)));
    float waveSec = dot(Q, axisSec) + 0.18 * sin(Q.y * 2.4 + uPhase * 0.72);
    float dSec = abs(waveSec);
    float secSilk = exp(-dSec * dSec * 155.0);
    float secCrest = exp(-dSec * dSec * 620.0);
    float secSkirt = exp(-dSec * dSec * 28.0) * 0.22;
    float occSec = mix(0.22, 1.0, smoothstep(-0.36, 0.62, S.z));

    vec3 cViolet = vec3(0.545, 0.361, 0.965); // #8B5CF6
    vec3 cOrchid = vec3(1.000, 0.180, 0.576); // #FF2E93
    vec3 cOrchidHot = vec3(1.000, 0.840, 0.950);
    float tSec = smoothstep(-0.62, 0.62, Q.y + 0.32 * sin(Q.x * 1.9 + uPhase * 0.35));
    vec3 secCol = mix(cViolet, cOrchid, tSec) * (secSilk * 0.95 + secSkirt) + cOrchidHot * secCrest * 0.68;
    secCol *= occSec;

    // --- LAYER A: Primary Crest (White-hot #FFFFFF -> Electric Cyan #38BDF8 -> Gemini Cobalt #4285F4) ---
    vec3 axisPrim = normalize(vec3(-0.36, 0.80, 0.48));
    float wavePrim = dot(Q, axisPrim) - 0.19 * cos(Q.x * 2.3 - uPhase * 0.82);
    float dPrim = abs(wavePrim);
    float dPrimTwin = abs(wavePrim - 0.095 * cos(Q.z * 2.5 + uPhase * 0.62));

    float primWhiteCrest = exp(-dPrim * dPrim * 940.0);
    float primCore = exp(-dPrim * dPrim * 165.0) + exp(-dPrimTwin * dPrimTwin * 340.0) * 0.56;
    float primSkirt = exp(-dPrim * dPrim * 26.0) * 0.26;
    float occPrim = mix(0.20, 1.0, smoothstep(-0.32, 0.68, S.z));

    vec3 cCobalt = vec3(0.259, 0.522, 0.957); // #4285F4
    vec3 cCyan = vec3(0.220, 0.741, 0.973);   // #38BDF8
    float tPrim = smoothstep(-0.62, 0.62, Q.x - 0.22 * Q.y);
    vec3 primHue = mix(cCobalt, cCyan, tPrim);
    vec3 primCol = primHue * (primCore * 1.12 + primSkirt) + vec3(1.0) * (primWhiteCrest * 1.28);
    primCol *= occPrim;

    // Deep Obsidian-Sapphire Core (#02040D)
    vec3 obsidianBase = vec3(0.0078, 0.0157, 0.0510);
    float glassDepth = mix(0.88, 1.0, edgeMask);
    vec3 fluidLight = (backLayer + secCol * 0.96 + primCol * 1.08) * (0.92 + 0.22 * uEnergy) * glassDepth;

    // Chromatic Dispersion Fresnel Bevel (R/G/B split at crystal edge)
    float rDisp = pow(1.0 - max(sqrt(max(0.0, 1.0 - dot(p + vec2(0.014, 0.0), p + vec2(0.014, 0.0)))), 0.0), 4.8);
    float gDisp = fresnelSharp;
    float bDisp = pow(1.0 - max(sqrt(max(0.0, 1.0 - dot(p - vec2(0.014, 0.0), p - vec2(0.014, 0.0)))), 0.0), 4.8);
    vec3 dispRim = vec3(rDisp * rimPal.r, gDisp * rimPal.g, bDisp * rimPal.b) * (1.38 + 0.35 * uHover);

    // Sleek Curved Crystal Studio Crescent Reflection + Pinpoint Diamond Glint (NO fuzzy blob!)
    vec2 gPos = p - uPointer * 0.10;
    float gLen = length(gPos);
    vec2 gDir = gLen > 0.0001 ? gPos / gLen : vec2(0.0, 1.0);
    float upperLeftArc = smoothstep(0.32, 0.88, dot(gDir, normalize(vec2(-0.66, 0.75))));
    float rimCrescent = exp(-pow((gLen - 0.86) / 0.048, 2.0)) * upperLeftArc * 0.56;
    float rimEdgeGlint = pow(1.0 - viewDot, 8.2) * upperLeftArc * 0.78;
    float bottomRimCatch = exp(-pow((gLen - 0.89) / 0.036, 2.0)) * smoothstep(0.55, 0.94, dot(gDir, normalize(vec2(0.68, -0.73)))) * 0.28;

    vec3 lightKey = normalize(vec3(uPointer.x * 0.34 - 0.76, uPointer.y * 0.34 + 0.88, 0.42));
    vec3 halfVec = normalize(lightKey + vec3(0.0, 0.0, 1.0));
    float diamondGlint = pow(max(dot(N, halfVec), 0.0), 1400.0) * (0.95 + 0.35 * uHover);

    vec3 specCol = mix(vec3(0.86, 0.95, 1.0), vec3(1.0), 0.76) * (rimCrescent * 1.05 + rimEdgeGlint + bottomRimCatch + diamondGlint);

    // Click Shockwave Chromatic Wavefront
    vec3 ripCol = mix(vec3(0.220, 0.741, 0.973), vec3(1.000, 0.180, 0.576), 0.5 + 0.5 * sin(uPhase)) *
      abs(wave) * 1.05 + vec3(1.0) * pow(abs(wave), 2.2) * 0.72;

    vec3 rawGlass = obsidianBase + fluidLight + dispRim + specCol + ripCol;

    // Gentle ACES filmic curve keeps #02040D deep, jewels vivid, and #FFFFFF crests razor sharp
    glassCol = (rawGlass * (2.51 * rawGlass + 0.03)) / (rawGlass * (2.43 * rawGlass + 0.59) + 0.14);
    glassCol = clamp(glassCol, 0.0, 1.0);

    insideAlpha = clamp(0.94 + fresnelSharp * 0.06, 0.0, 1.0) * smoothstep(0.0, 0.18, bloomNorm);
  }

  vec3 outCol = mix(auraCol + moteCol, glassCol + auraCol * 0.18 + moteCol, sphereMask);
  float totalAlpha = clamp(max(max(auraAlpha, moteAlpha), insideAlpha * sphereMask), 0.0, 1.0) * edgeFade;
  gl_FragColor = vec4(outCol * totalAlpha, totalAlpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function drawCanvas2DFallback(ctx, width, height, phase, energy, pointer, hover, bloom, rippleAge) {
  ctx.clearRect(0, 0, width, height);
  if (bloom <= 0.01) return;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const r = Math.min(width, height) * 0.305 * Math.max(0.08, bloom);

  ctx.save();
  ctx.globalAlpha = Math.min(1, bloom);

  // Clean outer optical halo
  // unslop-anything-ignore slop-gradient
  const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.56);
  halo.addColorStop(0, `rgba(56, 189, 248, ${0.26 * energy})`);
  halo.addColorStop(0.5, `rgba(139, 92, 246, ${0.14 * energy})`);
  halo.addColorStop(1, 'rgba(2, 4, 13, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.56, 0, Math.PI * 2);
  ctx.fill();

  // Deep Obsidian-Sapphire Crystal Core (#02040D)
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#02040D';
  ctx.fill();
  ctx.save();
  ctx.clip();

  const px = pointer.x * r * 0.18;
  const py = -pointer.y * r * 0.18;

  // Sharp Silk Ribbon A: Violet -> Neon Orchid
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 46, 147, 0.88)';
  // unslop-anything-ignore glow-shadow
  ctx.shadowColor = '#8B5CF6';
  ctx.shadowBlur = r * 0.22;
  ctx.lineWidth = Math.max(2, r * 0.075);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.95, cy + r * 0.36 + py);
  ctx.bezierCurveTo(
    cx - r * 0.25 + px,
    cy - r * 0.45 + Math.sin(phase) * r * 0.18,
    cx + r * 0.25 - px,
    cy + r * 0.42 + Math.cos(phase * 0.9) * r * 0.16,
    cx + r * 0.98,
    cy - r * 0.28 + py
  );
  ctx.stroke();

  // Sharp Silk Ribbon B: Cyan -> Cobalt with White-hot crest
  ctx.strokeStyle = '#38BDF8';
  // unslop-anything-ignore glow-shadow
  ctx.shadowColor = '#4285F4';
  ctx.shadowBlur = r * 0.24;
  ctx.lineWidth = Math.max(2.2, r * 0.085);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.92, cy - r * 0.32 + py);
  ctx.bezierCurveTo(
    cx - r * 0.18 + px,
    cy + r * 0.35 + Math.cos(phase * 1.1) * r * 0.18,
    cx + r * 0.22 - px,
    cy - r * 0.36 + Math.sin(phase * 0.85) * r * 0.15,
    cx + r * 0.96,
    cy + r * 0.18 + py
  );
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.shadowBlur = r * 0.08;
  ctx.lineWidth = Math.max(1.2, r * 0.025);
  ctx.stroke();
  ctx.restore();

  // Top-left crystal specular arc
  const spec = ctx.createRadialGradient(cx - r * 0.36 + px * 0.5, cy - r * 0.40 + py * 0.5, 0, cx - r * 0.36, cy - r * 0.40, r * 0.45);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  spec.addColorStop(0.35, 'rgba(224, 242, 254, 0.18)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spec;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (rippleAge > 0.001 && rippleAge < 2.0) {
    const ripR = Math.min(r * 1.15, rippleAge * r * 0.98);
    ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0, 0.85 * Math.exp(-rippleAge * 2.1))})`;
    ctx.lineWidth = Math.max(1.5, r * 0.04);
    ctx.beginPath();
    ctx.arc(cx, cy, ripR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Prismatic glass rim
  // unslop-anything-ignore slop-gradient
  const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rimGrad.addColorStop(0, '#38BDF8');
  rimGrad.addColorStop(0.36, '#4285F4');
  rimGrad.addColorStop(0.7, '#8B5CF6');
  rimGrad.addColorStop(1, '#FF2E93');
  ctx.lineWidth = Math.max(2, r * (0.055 + 0.015 * hover));
  ctx.strokeStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export default function AiOrb({
  state = 'idle',
  size = 120,
  pulseKey = 0,
  interactive = true,
  className = ''
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const { play: playSound } = useSound();
  const effectiveState = STATE_PRESETS[state] ? state : 'idle';

  const targetRef = useRef(STATE_PRESETS[effectiveState]);
  const pointerTargetRef = useRef({ x: 0, y: 0, hover: 0 });
  const rippleRef = useRef({ originX: 0, originY: 0, age: 0, kick: 0 });
  const pulseBoostRef = useRef(0);
  const lastSizeRef = useRef(size);

  targetRef.current = STATE_PRESETS[effectiveState];
  lastSizeRef.current = size;

  useEffect(() => {
    if (pulseKey > 0) {
      pulseBoostRef.current = Math.min(0.65, pulseBoostRef.current + 0.38);
    }
  }, [pulseKey]);

  useEffect(() => {
    if (!interactive) return undefined;

    function handleWindowPointerMove(e) {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxReach = Math.max(rect.width, lastSizeRef.current) * 2.6;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxReach) {
        if (pointerTargetRef.current.hover === 0) {
          pointerTargetRef.current.x = 0;
          pointerTargetRef.current.y = 0;
        }
        return;
      }

      const normScale = Math.max(1, rect.width * 0.65);
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, dx / normScale));
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, -dy / normScale));
    }

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleWindowPointerMove);
  }, [interactive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let gl = null;
    let program = null;
    let buffer = null;
    let vShader = null;
    let fShader = null;
    let fallback2d = null;
    let rafId = 0;
    let isUnmounted = false;
    let contextLost = false;

    const locs = {
      uResolution: null,
      uPhase: null,
      uEnergy: null,
      uTurbulence: null,
      uBloom: null,
      uPointer: null,
      uHover: null,
      uRippleOrigin: null,
      uRippleAge: null
    };

    const cleanupGLResources = () => {
      if (!gl) return;
      if (buffer) {
        gl.deleteBuffer(buffer);
        buffer = null;
      }
      if (vShader) {
        gl.deleteShader(vShader);
        vShader = null;
      }
      if (fShader) {
        gl.deleteShader(fShader);
        fShader = null;
      }
      if (program) {
        gl.deleteProgram(program);
        program = null;
      }
    };

    const initWebGL = () => {
      try {
        cleanupGLResources();
        gl =
          canvas.getContext('webgl', {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
            powerPreference: 'high-performance'
          }) ||
          canvas.getContext('experimental-webgl', {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true
          });

        if (!gl) return false;

        vShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
        fShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        if (!vShader || !fShader) {
          cleanupGLResources();
          return false;
        }

        program = gl.createProgram();
        if (!program) {
          cleanupGLResources();
          return false;
        }

        gl.attachShader(program, vShader);
        gl.attachShader(program, fShader);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          cleanupGLResources();
          return false;
        }

        buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );

        const posLoc = gl.getAttribLocation(program, 'aPosition');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        locs.uResolution = gl.getUniformLocation(program, 'uResolution');
        locs.uPhase = gl.getUniformLocation(program, 'uPhase');
        locs.uEnergy = gl.getUniformLocation(program, 'uEnergy');
        locs.uTurbulence = gl.getUniformLocation(program, 'uTurbulence');
        locs.uBloom = gl.getUniformLocation(program, 'uBloom');
        locs.uPointer = gl.getUniformLocation(program, 'uPointer');
        locs.uHover = gl.getUniformLocation(program, 'uHover');
        locs.uRippleOrigin = gl.getUniformLocation(program, 'uRippleOrigin');
        locs.uRippleAge = gl.getUniformLocation(program, 'uRippleAge');

        canvas.setAttribute('data-renderer', 'webgl');
        return true;
      } catch {
        cleanupGLResources();
        return false;
      }
    };

    const applySize = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const cssDim = Math.round(lastSizeRef.current * ORB_CANVAS_SCALE);
      const targetPx = Math.max(64, Math.round(cssDim * dpr));
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }
      if (gl && !contextLost) {
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
    };

    const hasWebGL = initWebGL();
    if (!hasWebGL) {
      gl = null;
      fallback2d = canvas.getContext('2d');
      canvas.setAttribute('data-renderer', 'canvas2d');
    }

    applySize();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(applySize);
      resizeObserver.observe(canvas);
    }

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      if (initWebGL()) {
        fallback2d = null;
      }
      applySize();
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let curSpeed = targetRef.current.speed;
    let curEnergy = targetRef.current.energy;
    let curTurbulence = targetRef.current.turbulence;
    let curBloom = motionQuery?.matches
      ? targetRef.current.bloom
      : effectiveState === 'closing'
      ? 1.0
      : 0.06;
    let curPtrX = 0;
    let curPtrY = 0;
    let curHover = 0;
    let phase = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      if (isUnmounted) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const reduced = Boolean(motionQuery?.matches);
      const target = targetRef.current;
      const ptrTarget = pointerTargetRef.current;
      const lerpFast = reduced ? 1 : 1 - Math.exp(-dt * 9.5);
      const lerpSmooth = reduced ? 1 : 1 - Math.exp(-dt * 6.4);
      const bloomRate = target.bloom < curBloom ? 12.5 : 8.4;
      const lerpBloom = reduced ? 1 : 1 - Math.exp(-dt * bloomRate);

      pulseBoostRef.current *= Math.exp(-dt * 5.8);
      rippleRef.current.kick *= Math.exp(-dt * 9.5);
      if (rippleRef.current.age > 0) {
        rippleRef.current.age += dt;
        if (rippleRef.current.age >= 2.0) {
          rippleRef.current.age = 0;
        }
      }

      curSpeed += (target.speed + pulseBoostRef.current * 0.95 - curSpeed) * lerpSmooth;
      curEnergy += (target.energy + pulseBoostRef.current * 0.6 - curEnergy) * lerpSmooth;
      curTurbulence += (target.turbulence + pulseBoostRef.current * 0.38 - curTurbulence) * lerpSmooth;
      curBloom += (target.bloom - curBloom) * lerpBloom;
      curPtrX += ((reduced ? 0 : ptrTarget.x) - curPtrX) * lerpFast;
      curPtrY += ((reduced ? 0 : ptrTarget.y) - curPtrY) * lerpFast;
      curHover += ((reduced ? 0 : ptrTarget.hover) - curHover) * lerpFast;

      phase += dt * (reduced ? 0.02 : curSpeed);

      const scaleFactor = reduced ? 1 : 1 + curHover * 0.055 - rippleRef.current.kick * 0.032;
      canvas.style.transform = `translate3d(-50%, -50%, 0) scale(${scaleFactor.toFixed(4)})`;

      if (gl && program && !contextLost) {
        gl.useProgram(program);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (locs.uResolution) gl.uniform2f(locs.uResolution, canvas.width, canvas.height);
        if (locs.uPhase) gl.uniform1f(locs.uPhase, phase);
        if (locs.uEnergy) gl.uniform1f(locs.uEnergy, curEnergy);
        if (locs.uTurbulence) gl.uniform1f(locs.uTurbulence, curTurbulence);
        if (locs.uBloom) gl.uniform1f(locs.uBloom, curBloom);
        if (locs.uPointer) gl.uniform2f(locs.uPointer, curPtrX, curPtrY);
        if (locs.uHover) gl.uniform1f(locs.uHover, curHover);
        if (locs.uRippleOrigin) {
          gl.uniform2f(locs.uRippleOrigin, rippleRef.current.originX, rippleRef.current.originY);
        }
        if (locs.uRippleAge) gl.uniform1f(locs.uRippleAge, rippleRef.current.age);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (fallback2d) {
        drawCanvas2DFallback(
          fallback2d,
          canvas.width,
          canvas.height,
          phase,
          curEnergy,
          { x: curPtrX, y: curPtrY },
          curHover,
          curBloom,
          rippleRef.current.age
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      isUnmounted = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      cleanupGLResources();
    };
  }, [size]);

  function handlePointerMove(e) {
    if (!interactive || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    pointerTargetRef.current.x = Math.max(-1, Math.min(1, nx));
    pointerTargetRef.current.y = Math.max(-1, Math.min(1, ny));
    pointerTargetRef.current.hover = 1;
  }

  function handlePointerEnter() {
    if (!interactive) return;
    pointerTargetRef.current.hover = 1;
  }

  function handlePointerLeave() {
    if (!interactive) return;
    pointerTargetRef.current.hover = 0;
  }

  function handlePointerDown(e) {
    if (!interactive || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    if (rect.width && rect.height) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      rippleRef.current.originX = Math.max(-0.85, Math.min(0.85, nx * 0.78));
      rippleRef.current.originY = Math.max(-0.85, Math.min(0.85, ny * 0.78));
    } else {
      rippleRef.current.originX = 0;
      rippleRef.current.originY = 0;
    }
    rippleRef.current.age = 0.002;
    rippleRef.current.kick = 1.0;
    pulseBoostRef.current = Math.min(0.75, pulseBoostRef.current + 0.5);
    playSound('orbRipple');
  }

  const canvasCssPx = Math.round(size * ORB_CANVAS_SCALE);

  return (
    <div
      ref={wrapRef}
      className={`ai-orb-wrap ${className}`.trim()}
      data-testid="ai-orb"
      data-orb-state={effectiveState}
      data-sound="none"
      aria-hidden="true"
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      style={{
        width: size,
        height: size,
        position: 'relative',
        overflow: 'visible',
        flexShrink: 0,
        pointerEvents: interactive ? 'auto' : 'none',
        cursor: interactive ? 'pointer' : 'default',
        touchAction: 'manipulation'
      }}
    >
      <canvas
        ref={canvasRef}
        className="orb-webgl-canvas"
        style={{
          width: canvasCssPx,
          height: canvasCssPx,
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate3d(-50%, -50%, 0)',
          pointerEvents: 'none',
          display: 'block'
        }}
      />
    </div>
  );
}
