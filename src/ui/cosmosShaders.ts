import * as THREE from 'three';
import type { GraphEdge, GraphNode } from '../core/types';

export const COMET_TRAIL_STEPS = 5;

export interface SplinePulseTrack {
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  p2: THREE.Vector3;
  p3: THREE.Vector3;
  phase: number;
  speed: number;
  color: THREE.Color;
}

export interface ScreenLabelBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pinned?: boolean;
}

/**
 * Generates a soft optical star/bloom sprite texture with an intense pinpoint
 * core and smooth Gaussian falloff so WebGL points and bloom halos never clip.
 */
export function createGlowTexture(size = 64): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.86)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates a procedural iridescent Fresnel + caustic refraction ShaderMaterial
 * for the central cognitive core orb (inspired by recent.design refractive orbs).
 */
export function createIridescentOrbMaterial(
  coreHex: string,
  rimHex: string,
  isDark: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uIsDark: { value: isDark ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        // Subtle organic liquid-glass breathing displacement on hover/capture pulse
        float wave = sin(position.x * 2.4 + uTime * 1.8)
                   * cos(position.y * 2.4 - uTime * 1.4)
                   * (0.03 + uPulse * 0.14);
        vec3 displaced = position + normal * wave;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uIsDark;

      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.35);

        // Flowing internal caustic dispersion bands
        float band1 = 0.5 + 0.5 * sin(vLocalPos.x * 3.1 + vLocalPos.y * 2.3 + uTime * 1.25);
        float band2 = 0.5 + 0.5 * cos(vLocalPos.z * 2.9 - vLocalPos.y * 2.7 - uTime * 0.95);
        float caustic = pow(band1 * band2, 1.45);

        // Subtle chromatic dispersion fringe across Fresnel edge
        vec3 spectrum = vec3(
          0.5 + 0.5 * sin(fresnel * 5.0 + uTime * 0.7),
          0.5 + 0.5 * sin(fresnel * 5.0 + uTime * 0.7 + 2.094),
          0.5 + 0.5 * sin(fresnel * 5.0 + uTime * 0.7 + 4.188)
        );

        vec3 base = mix(uCoreColor * 0.55, uRimColor, fresnel * 0.85 + caustic * 0.45);
        base += spectrum * fresnel * 0.34;
        base += uCoreColor * (0.62 + uPulse * 1.15) * (caustic * 0.72 + fresnel * 0.85);

        float alpha = mix(0.28, 0.92, fresnel * 0.75 + caustic * 0.25);
        if (uIsDark < 0.5) {
          // Daylight luminous porcelain + warm amber-terracotta corona
          vec3 porcelain = mix(vec3(0.98, 0.96, 0.92), vec3(1.0, 0.99, 0.96), caustic);
          vec3 warmGlow = mix(uCoreColor, uRimColor, caustic);
          base = mix(porcelain, warmGlow, fresnel * 0.78 + uPulse * 0.42) + spectrum * fresnel * 0.18;
          alpha = mix(0.76, 0.98, fresnel * 0.68 + caustic * 0.32);
        }

        gl_FragColor = vec4(base * (1.0 + uPulse * (uIsDark > 0.5 ? 0.85 : 0.28)), alpha);
      }
    `,
  });
}

/**
 * Computes control points for an elevated 3D cubic Bezier orbital arc.
 */
export function computeArcControlPoints(
  from: [number, number, number],
  to: [number, number, number],
  liftFactor = 0.22,
): [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const dist = start.distanceTo(end);

  const c1 = new THREE.Vector3().lerpVectors(start, mid, 0.55);
  const c2 = new THREE.Vector3().lerpVectors(end, mid, 0.55);
  c1.y += dist * liftFactor * 0.48;
  c2.y += dist * liftFactor * 0.48;
  c1.multiplyScalar(0.86);
  c2.multiplyScalar(0.86);

  return [start, c1, c2, end];
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0, 1] without allocating.
 */
export function evaluateCubicBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number,
  target: THREE.Vector3,
): THREE.Vector3 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  const b1 = 3 * uu * t;
  const b2 = 3 * u * tt;

  target.set(
    uuu * p0.x + b1 * p1.x + b2 * p2.x + ttt * p3.x,
    uuu * p0.y + b1 * p1.y + b2 * p2.y + ttt * p3.y,
    uuu * p0.z + b1 * p1.z + b2 * p2.z + ttt * p3.z,
  );
  return target;
}

/**
 * Updates multi-point luminous comet trails along Bezier tracks without heap allocations.
 */
export function writeCometTrailVertices(
  tracks: SplinePulseTrack[],
  elapsed: number,
  posAttr: THREE.BufferAttribute,
  tmpVec: THREE.Vector3,
  steps = COMET_TRAIL_STEPS,
  trailStepDelta = 0.014,
): void {
  for (let i = 0; i < tracks.length; i++) {
    const tr = tracks[i]!;
    const head = (tr.phase + elapsed * tr.speed) % 1;
    for (let sub = 0; sub < steps; sub++) {
      const t = (head + 1 - sub * trailStepDelta) % 1;
      evaluateCubicBezier(tr.p0, tr.p1, tr.p2, tr.p3, t, tmpVec);
      posAttr.setXYZ(i * steps + sub, tmpVec.x, tmpVec.y, tmpVec.z);
    }
  }
  posAttr.needsUpdate = true;
}

/**
 * Selects a balanced set of edges for luminous kinetic pulse packets.
 */
export function buildNoteSplineTracks(
  edges: GraphEdge[],
  nodeMap: Map<string, GraphNode>,
  accentHex: string,
  secondaryHex: string,
  maxTracks = 56,
): SplinePulseTrack[] {
  const tracks: SplinePulseTrack[] = [];
  const crossEdges = edges.filter((e) => e.crossCluster);
  const intraEdges = edges.filter((e) => !e.crossCluster);
  const prioritized = [...crossEdges, ...intraEdges];

  for (let i = 0; i < prioritized.length && tracks.length < maxTracks; i++) {
    const edge = prioritized[i]!;
    const src = nodeMap.get(edge.source);
    const dst = nodeMap.get(edge.target);
    if (!src || !dst) continue;

    const [p0, p1, p2, p3] = computeArcControlPoints(src.position, dst.position, 0.25);
    tracks.push({
      p0,
      p1,
      p2,
      p3,
      phase: (i * 0.6180339) % 1,
      speed: edge.crossCluster ? 0.16 + (i % 5) * 0.022 : 0.22 + (i % 4) * 0.025,
      color: new THREE.Color(edge.crossCluster ? accentHex : secondaryHex),
    });
  }

  return tracks;
}

/**
 * Relaxes overlapping projected 2D labels vertically and horizontally with
 * bounded deterministic passes so captions never pile up like raw debug UI.
 */
export function resolveScreenLabelCollisions(
  boxes: ScreenLabelBox[],
  viewportWidth: number,
  viewportHeight: number,
  iterations = 4,
): ScreenLabelBox[] {
  const out = boxes.map((b) => ({ ...b }));
  const padX = 10;
  const padY = 6;

  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]!;
        const b = out[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minW = (a.width + b.width) * 0.5 + padX;
        const minH = (a.height + b.height) * 0.5 + padY;

        const overlapX = minW - Math.abs(dx);
        const overlapY = minH - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          // Push mostly along the axis with least separation cost (prefer vertical)
          if (overlapY <= overlapX * 0.65) {
            const signY = dy >= 0 ? 1 : -1;
            const shiftY = overlapY * 0.52;
            if (!a.pinned) a.y -= signY * shiftY;
            if (!b.pinned) b.y += signY * shiftY;
          } else {
            const signX = dx >= 0 ? 1 : -1;
            const shiftX = overlapX * 0.38;
            if (!a.pinned) a.x -= signX * shiftX;
            if (!b.pinned) b.x += signX * shiftX;
          }
        }
      }
    }

    // Clamp softly within safe viewport margins (accounting for HUD/AI dock)
    for (const box of out) {
      const halfW = box.width * 0.5 + 12;
      const halfH = box.height * 0.5 + 10;
      box.x = Math.min(Math.max(box.x, halfW), Math.max(halfW, viewportWidth - halfW));
      box.y = Math.min(
        Math.max(box.y, 68 + halfH),
        Math.max(68 + halfH, viewportHeight - 86 - halfH),
      );
    }
  }

  return out;
}
