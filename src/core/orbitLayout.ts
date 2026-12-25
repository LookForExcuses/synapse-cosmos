import type { AgentDepartment, AgentNode } from './types';

export interface ClusterPlacement {
  orbitIndex: number;
  angle: number;
  radius: number;
  position: [number, number, number];
}

const ORBIT_RADII = [11.5, 19.5, 27.5];

/**
 * Computes deterministic 3D orbital coordinates for knowledge clusters.
 */
export function computeClusterPlacements(clusterIds: string[]): Map<string, ClusterPlacement> {
  const placements = new Map<string, ClusterPlacement>();
  const total = Math.max(clusterIds.length, 1);

  // Split clusters across 3 concentric rings for visual balance.
  const ringBuckets: string[][] = [[], [], []];
  clusterIds.forEach((id, idx) => {
    const ring = idx < 4 ? 0 : idx < 10 ? 1 : 2;
    ringBuckets[ring].push(id);
  });

  ringBuckets.forEach((bucket, ringIdx) => {
    const count = bucket.length;
    if (count === 0) return;
    const baseRadius = ORBIT_RADII[ringIdx] ?? 28 + ringIdx * 6;
    const phaseOffset = ringIdx * 0.55;

    bucket.forEach((id, idx) => {
      const angle = phaseOffset + (idx / count) * Math.PI * 2;
      const x = Math.cos(angle) * baseRadius;
      const z = Math.sin(angle) * baseRadius;
      // Subtle vertical wave gives planetary depth without hurting readability.
      const y = Math.sin(angle * 2 + ringIdx) * (1.2 + ringIdx * 0.7);
      placements.set(id, {
        orbitIndex: ringIdx,
        angle,
        radius: baseRadius,
        position: [x, y, z],
      });
    });
  });

  if (total === 1 && clusterIds[0]) {
    placements.set(clusterIds[0], {
      orbitIndex: 0,
      angle: 0,
      radius: ORBIT_RADII[0],
      position: [ORBIT_RADII[0], 0, 0],
    });
  }

  return placements;
}

/**
 * Arranges notes inside a cluster using a Fibonacci spiral galaxy disc
 * (inspired by FounderOS / BennettOS Company Brain + Neomas satellites).
 */
export function computeFibonacciSpiralPositions(
  center: [number, number, number],
  count: number,
  spread = 3.6,
): [number, number, number][] {
  const positions: [number, number, number][] = [];
  if (count <= 0) return positions;

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const maxSpread = Math.min(5.2, Math.max(2.1, spread * Math.sqrt(count / 14)));

  for (let i = 0; i < count; i++) {
    const ratio = (i + 0.5) / count;
    const r = Math.sqrt(ratio) * maxSpread;
    const theta = i * goldenAngle;

    const localX = Math.cos(theta) * r;
    const localZ = Math.sin(theta) * r;
    const localY = Math.sin(theta * 3 + i * 0.4) * (0.45 + ratio * 0.85);

    positions.push([
      center[0] + localX,
      center[1] + localY,
      center[2] + localZ,
    ]);
  }

  return positions;
}

/**
 * Places agent departments around a circular hub and fans their agents
 * outward along radial arcs (inspired by Alex Rivera's 6-department hub).
 */
export function layoutAgentDepartments(
  rawDepartments: (Omit<AgentDepartment, 'angle' | 'position' | 'agents'> & {
    agents?: Omit<AgentNode, 'position'>[];
  })[],
): AgentDepartment[] {
  const deptRadius = 14.5;
  const count = Math.max(rawDepartments.length, 1);

  return rawDepartments.map((dept, idx) => {
    const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
    const dx = Math.cos(angle) * deptRadius;
    const dz = Math.sin(angle) * deptRadius;
    const dy = Math.sin(angle * 2) * 0.9;

    const rawAgents = dept.agents ?? [];
    const agentSpreadArc = Math.min(1.05, 0.36 * Math.max(rawAgents.length - 1, 1));

    const agents: AgentNode[] = rawAgents.map((agent, aIdx) => {
      const t = rawAgents.length <= 1 ? 0 : aIdx / (rawAgents.length - 1) - 0.5;
      const agentAngle = angle + t * agentSpreadArc;
      const agentRadius = deptRadius + 6.4 + (aIdx % 2) * 2.2;
      return {
        ...agent,
        position: [
          Math.cos(agentAngle) * agentRadius,
          dy + Math.cos(aIdx * 1.3) * 0.7,
          Math.sin(agentAngle) * agentRadius,
        ],
      };
    });

    return {
      id: dept.id,
      label: dept.label,
      color: dept.color,
      summary: dept.summary,
      angle,
      position: [dx, dy, dz],
      agents,
    };
  });
}
