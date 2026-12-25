import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createDemoVaultSnapshot } from '../src/core/demoVault';
import {
  buildNoteSplineTracks,
  COMET_TRAIL_STEPS,
  evaluateCubicBezier,
  resolveScreenLabelCollisions,
  writeCometTrailVertices,
} from '../src/ui/cosmosShaders';

describe('evaluateCubicBezier', () => {
  it('interpolates exact endpoints at t=0 and t=1', () => {
    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(2, 5, 1);
    const p2 = new THREE.Vector3(8, 5, -1);
    const p3 = new THREE.Vector3(10, 0, 0);
    const out = new THREE.Vector3();

    evaluateCubicBezier(p0, p1, p2, p3, 0, out);
    expect(out.distanceTo(p0)).toBeLessThan(1e-6);

    evaluateCubicBezier(p0, p1, p2, p3, 1, out);
    expect(out.distanceTo(p3)).toBeLessThan(1e-6);

    evaluateCubicBezier(p0, p1, p2, p3, 0.5, out);
    expect(out.x).toBeCloseTo(5, 5);
    expect(out.y).toBeGreaterThan(3);
  });
});

describe('buildNoteSplineTracks', () => {
  it('builds bounded kinetic pulse tracks prioritizing cross-cluster bridges', () => {
    const snap = createDemoVaultSnapshot();
    const nodeMap = new Map(snap.notes.map((n) => [n.id, n]));
    const tracks = buildNoteSplineTracks(snap.edges, nodeMap, '#f59e0b', '#fb923c', 32);

    expect(tracks.length).toBe(32);
    expect(tracks.every((t) => t.speed > 0 && t.phase >= 0 && t.phase < 1)).toBe(true);
  });

  it('writes ordered multi-step comet trail vertices along spline tracks', () => {
    const tracks = [
      {
        p0: new THREE.Vector3(0, 0, 0),
        p1: new THREE.Vector3(0, 4, 0),
        p2: new THREE.Vector3(10, 4, 0),
        p3: new THREE.Vector3(10, 0, 0),
        phase: 0.5,
        speed: 0.2,
        color: new THREE.Color('#f59e0b'),
      },
    ];
    const buf = new Float32Array(COMET_TRAIL_STEPS * 3);
    const attr = new THREE.BufferAttribute(buf, 3);
    writeCometTrailVertices(tracks, 0, attr, new THREE.Vector3());

    expect(attr.getX(0)).toBeCloseTo(5, 3);
    expect(attr.getX(COMET_TRAIL_STEPS - 1)).toBeLessThan(attr.getX(0));
  });
});

describe('resolveScreenLabelCollisions', () => {
  it('separates overlapping projected labels cleanly within viewport bounds', () => {
    const boxes = [
      { id: 'a', x: 640, y: 400, width: 140, height: 28 },
      { id: 'b', x: 650, y: 405, width: 140, height: 28 },
      { id: 'c', x: 645, y: 410, width: 140, height: 28 },
    ];
    const resolved = resolveScreenLabelCollisions(boxes, 1440, 900, 6);

    for (let i = 0; i < resolved.length; i++) {
      for (let j = i + 1; j < resolved.length; j++) {
        const a = resolved[i]!;
        const b = resolved[j]!;
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) * 0.5;
        const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) * 0.5;
        expect(overlapX && overlapY).toBe(false);
      }
      expect(resolved[i]!.y).toBeGreaterThanOrEqual(68);
      expect(resolved[i]!.y).toBeLessThanOrEqual(900 - 86);
    }
  });
});
