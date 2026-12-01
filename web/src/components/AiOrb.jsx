import React, { useEffect, useRef } from 'react';
import { useSound } from './SoundProvider';

const STATE_PRESETS = {
  spawning: { speed: 1.55, energy: 1.45, turbulence: 0.72, bloom: 1.0 },
  idle: { speed: 0.58, energy: 1.0, turbulence: 0.28, bloom: 1.0 },
  typing: { speed: 1.08, energy: 1.28, turbulence: 0.54, bloom: 1.0 },
  thinking: { speed: 2.35, energy: 1.72, turbulence: 0.95, bloom: 1.0 },
  docked: { speed: 0.72, energy: 1.06, turbulence: 0.32, bloom: 1.0 },
  closing: { speed: 1.95, energy: 1.38, turbulence: 0.82, bloom: 0.0 }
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

float fbm3(vec3 p) {
  float acc = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 3; i++) {
    acc += amp * noise3(p);
    p = p * 2.03 + vec3(1.7, 2.3, 1.1);
    amp *= 0.5;
  }
  return acc;
}

vec3 geminiPalette(float h, float angle, float t) {
  vec3 gemBlue = vec3(0.259, 0.522, 0.957);
  vec3 cyan = vec3(0.220, 0.741, 0.973);
  vec3 violet = vec3(0.545, 0.361, 0.965);
  vec3 magenta = vec3(0.925, 0.282, 0.600);

  float flowA = clamp(0.5 + 0.5 * sin(h * 4.4 + angle + t * 0.42), 0.0, 1.0);
  float flowB = clamp(0.5 + 0.5 * cos(h * 3.1 - angle * 0.7 + t * 0.31), 0.0, 1.0);
  vec3 cool = mix(gemBlue, cyan, flowA);
  vec3 warm = mix(violet, magenta, flowB);
  return mix(cool, warm, smoothstep(0.2, 0.85, flowB));
}

void main() {
  float minDim = max(1.0, min(uResolution.x, uResolution.y));
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / minDim * 1.64;

  float edgeFade = smoothstep(1.58, 1.16, length(uv));
  if (edgeFade <= 0.001 || uBloom <= 0.005) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float r = length(uv);
  float bloomScale = mix(0.24, 1.0, clamp(uBloom, 0.0, 1.0));
  float rNorm = r / bloomScale;
  float aa = 2.6 / (minDim * bloomScale);
  float sphereMask = smoothstep(1.0 + aa, 1.0 - aa, rNorm);

  float angle = atan(uv.y, uv.x);
  vec3 rimPal = geminiPalette(0.5, angle + dot(uPointer, vec2(0.4, -0.3)), uPhase);

  // Soft volumetric outer Gemini aura
  float outerDist = max(rNorm - 0.985, 0.0);
  float auraWide = exp(-outerDist * 4.0) * (0.42 + 0.14 * uHover);
  float auraTight = exp(-abs(rNorm - 1.0) * 16.0) * (0.44 + 0.18 * uHover);
  vec3 auraCol = rimPal * (auraWide + auraTight) * uEnergy * uBloom;
  float auraAlpha = clamp((auraWide * 0.78 + auraTight * 0.88) * uBloom, 0.0, 0.92);

  vec3 glassCol = vec3(0.0);
  float insideAlpha = 0.0;

  if (sphereMask > 0.001) {
    vec2 p = (uv / bloomScale) / max(1.0, rNorm);
    float z = sqrt(max(0.0, 1.0 - dot(p, p)));
    vec3 baseN = vec3(p, z);

    // Magnetic 3D pointer bulge & gaze tilt
    vec2 tiltXY = uPointer * (0.12 + 0.14 * uHover);
    vec3 N = normalize(vec3(baseN.xy - tiltXY, baseN.z + 0.06 * uHover));

    // Click concentric 3D shockwave ripple
    float wave = 0.0;
    if (uRippleAge > 0.001 && uRippleAge < 2.2) {
      vec2 ripDelta = p - uRippleOrigin;
      float dRip = length(ripDelta);
      float waveFront = uRippleAge * 0.95;
      float ringEnv = exp(-abs(dRip - waveFront) * 7.5) * exp(-uRippleAge * 1.85);
      wave = sin((dRip - waveFront) * 22.0) * ringEnv;
      vec2 ripDir = dRip > 0.0001 ? ripDelta / dRip : vec2(0.0, 1.0);
      N = normalize(N + vec3(ripDir * wave * 0.34, 0.0));
    }

    float fresnel = pow(1.0 - max(N.z, 0.0), 3.0);

    // Spherical refraction + singularity swirl on open/close
    vec3 refracted = refract(vec3(0.0, 0.0, -1.0), N, 0.74);
    float swirl = (1.0 - uBloom) * 3.2 + (uEnergy - 0.9) * 0.34 * (1.0 - z);
    float cs = cos(swirl);
    float sn = sin(swirl);
    vec2 ps = vec2(
      p.x * cs - p.y * sn + refracted.x * 0.24,
      p.x * sn + p.y * cs + refracted.y * 0.24
    );

    // Gaze rotation inside liquid core
    vec2 gazeShift = uPointer * 0.42;
    vec3 liquidAcc = vec3(0.0);
    float causticAcc = 0.0;

    for (int layer = 0; layer < 3; layer++) {
      float fLayer = float(layer);
      float depth = 0.24 + fLayer * 0.32;
      vec3 q = vec3(
        ps * (1.55 + fLayer * 0.45) + gazeShift * (0.6 + depth),
        uPhase * (0.36 + fLayer * 0.12) + fLayer * 1.9
      );
      vec2 warp = vec2(
        fbm3(q + vec3(1.3, 2.1, 0.7)),
        fbm3(q + vec3(-2.4, 0.9, 1.8))
      );
      float flow = fbm3(q + vec3((warp - 0.5) * (1.45 + uTurbulence * 0.65), depth));
      float caustic = pow(1.0 - abs(flow * 2.0 - 1.0), 2.8);
      float body = smoothstep(0.32, 0.84, flow);
      vec3 layerCol = geminiPalette(flow + fLayer * 0.25, angle + depth, uPhase + fLayer * 0.4);
      float weight = 0.44 - fLayer * 0.09;
      liquidAcc += layerCol * (body * 0.22 + caustic * 0.56) * weight;
      causticAcc += caustic * weight;
    }

    // Hollow obsidian-sapphire depth vignette so liquid ribbons float inside dark glass
    float rimDepth = mix(0.38, 1.0, pow(1.0 - max(N.z, 0.0) * 0.72, 1.35));

    // Subtle pearlescent white-blue crests only on sharp caustic folds
    vec3 pearl = vec3(0.878, 0.949, 0.996);
    liquidAcc = liquidAcc * rimDepth + pearl * pow(clamp(causticAcc, 0.0, 1.2), 3.0) * (0.26 + 0.12 * uHover);

    // Deep translucent sapphire-obsidian interior
    vec3 interior = vec3(0.016, 0.024, 0.075);

    // Chromatic dispersion Fresnel rim
    float rDisp = pow(1.0 - max(vec3(p + vec2(0.011, 0.0), z).z, 0.0), 3.1);
    float gDisp = pow(1.0 - max(N.z, 0.0), 3.2);
    float bDisp = pow(1.0 - max(vec3(p - vec2(0.011, 0.0), z).z, 0.0), 3.1);
    vec3 dispRim = vec3(rDisp * rimPal.r, gDisp * rimPal.g, bDisp * rimPal.b) * (1.22 + 0.24 * uHover);

    // Interactive Blinn-Phong specular highlight on outer glass shell
    vec3 lightDir = normalize(vec3(uPointer * 0.85 + vec2(-0.35, 0.55), 0.9));
    vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(N, halfVec), 0.0), 54.0);
    vec3 specCol = mix(pearl, vec3(1.0), 0.5) * spec * (0.48 + 0.22 * uHover);

    // Ripple chromatic crest
    vec3 ripCol = mix(vec3(0.220, 0.741, 0.973), vec3(0.925, 0.282, 0.600), 0.5 + 0.5 * sin(uPhase)) *
      abs(wave) * 0.85;

    vec3 rawGlass = interior + liquidAcc * (0.85 + 0.18 * uEnergy) + dispRim + specCol + ripCol;
    // Soft filmic tone-mapping preserves jewel saturation & prevents white blowout
    glassCol = rawGlass / (1.0 + rawGlass * 0.35);
    insideAlpha = clamp(0.88 + fresnel * 0.12 + causticAcc * 0.06, 0.0, 1.0);
  }

  vec3 outCol = mix(auraCol, glassCol + auraCol * 0.28, sphereMask);
  float totalAlpha = clamp(max(auraAlpha, insideAlpha * sphereMask), 0.0, 1.0) * edgeFade;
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
  const r = Math.min(width, height) * 0.305 * Math.max(0.22, bloom);

  ctx.save();
  ctx.globalAlpha = Math.min(1, bloom);

  // Outer soft halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.6);
  halo.addColorStop(0, `rgba(66, 133, 244, ${0.32 * energy})`);
  halo.addColorStop(0.55, `rgba(139, 92, 246, ${0.22 * energy})`);
  halo.addColorStop(1, 'rgba(5, 9, 26, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Deep sapphire sphere body
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#05091A';
  ctx.fill();
  ctx.save();
  ctx.clip();

  const shiftX = pointer.x * r * 0.25;
  const shiftY = -pointer.y * r * 0.25;
  const blobs = [
    { color: 'rgba(66, 133, 244, 0.72)', ox: Math.cos(phase * 0.8) * r * 0.28 + shiftX, oy: Math.sin(phase * 0.7) * r * 0.26 + shiftY, rad: r * 0.9 },
    { color: 'rgba(56, 189, 248, 0.65)', ox: Math.sin(phase * 1.1 + 1.4) * r * 0.3 + shiftX * 0.8, oy: Math.cos(phase * 0.9 + 1.1) * r * 0.28 + shiftY * 0.8, rad: r * 0.78 },
    { color: 'rgba(139, 92, 246, 0.68)', ox: Math.cos(-phase * 0.9 + 2.2) * r * 0.25, oy: Math.sin(-phase * 0.8 + 2.5) * r * 0.26, rad: r * 0.85 },
    { color: 'rgba(236, 72, 153, 0.62)', ox: Math.sin(phase * 0.75 + 3.8) * r * 0.24 - shiftX * 0.5, oy: Math.cos(phase * 0.85 + 3.2) * r * 0.22 - shiftY * 0.5, rad: r * 0.72 }
  ];

  blobs.forEach((b) => {
    const grad = ctx.createRadialGradient(cx + b.ox, cy + b.oy, 0, cx + b.ox, cy + b.oy, b.rad);
    grad.addColorStop(0, b.color);
    grad.addColorStop(1, 'rgba(5, 9, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  });

  if (rippleAge > 0.001 && rippleAge < 2.2) {
    const ripR = Math.min(r * 1.15, rippleAge * r * 0.95);
    ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0, 0.75 * Math.exp(-rippleAge * 1.85))})`;
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, ripR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Chromatic rim
  const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rimGrad.addColorStop(0, '#38BDF8');
  rimGrad.addColorStop(0.35, '#4285F4');
  rimGrad.addColorStop(0.68, '#8B5CF6');
  rimGrad.addColorStop(1, '#EC4899');
  ctx.lineWidth = Math.max(2, r * (0.075 + 0.02 * hover));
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
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssDim = Math.round(lastSizeRef.current * 1.64);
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
    let curBloom = effectiveState === 'closing' ? 1.0 : 0.08;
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
      const lerpFast = reduced ? 1 : 1 - Math.exp(-dt * 8.5);
      const lerpSmooth = reduced ? 1 : 1 - Math.exp(-dt * 5.8);
      const lerpBloom = reduced ? 1 : 1 - Math.exp(-dt * 7.2);

      pulseBoostRef.current *= Math.exp(-dt * 5.5);
      rippleRef.current.kick *= Math.exp(-dt * 9.0);
      if (rippleRef.current.age > 0) {
        rippleRef.current.age += dt;
        if (rippleRef.current.age >= 2.2) {
          rippleRef.current.age = 0;
        }
      }

      curSpeed += (target.speed + pulseBoostRef.current * 0.9 - curSpeed) * lerpSmooth;
      curEnergy += (target.energy + pulseBoostRef.current * 0.55 - curEnergy) * lerpSmooth;
      curTurbulence += (target.turbulence + pulseBoostRef.current * 0.35 - curTurbulence) * lerpSmooth;
      curBloom += (target.bloom - curBloom) * lerpBloom;
      curPtrX += ((reduced ? 0 : ptrTarget.x) - curPtrX) * lerpFast;
      curPtrY += ((reduced ? 0 : ptrTarget.y) - curPtrY) * lerpFast;
      curHover += ((reduced ? 0 : ptrTarget.hover) - curHover) * lerpFast;

      phase += dt * (reduced ? 0.03 : curSpeed);

      const scaleFactor = reduced ? 1 : 1 + curHover * 0.06 - rippleRef.current.kick * 0.03;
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

  const canvasCssPx = Math.round(size * 1.64);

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
