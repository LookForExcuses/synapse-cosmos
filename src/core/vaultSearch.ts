import type {
  AgentNode,
  ClusterStats,
  GraphNode,
  GraphViewMode,
  VaultSnapshot,
  ZoomPreset,
} from './types';

export type SearchMatchKind = 'note' | 'agent' | 'cluster' | 'department';

export interface CosmosSearchMatch {
  kind: SearchMatchKind;
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  position: [number, number, number];
  note?: GraphNode;
  agent?: AgentNode;
  cluster?: ClusterStats;
  departmentId?: string;
}

/**
 * Searches across notes, agent nodes, clusters, and departments so `Cmd+K`
 * or `/` commands can jump directly to any target on the 3D cosmos.
 */
export function searchCosmosTargets(
  snapshot: VaultSnapshot,
  rawQuery: string,
  limit = 10,
): CosmosSearchMatch[] {
  const query = rawQuery.trim().toLowerCase().replace(/^\/find\s+/i, '').replace(/^\//, '');
  const clusterColor = new Map(snapshot.clusters.map((c) => [c.id, c.color]));

  const pool: { score: number; item: CosmosSearchMatch }[] = [];

  snapshot.departments.forEach((dept) => {
    const deptText = `${dept.label} ${dept.summary}`.toLowerCase();
    if (!query || deptText.includes(query)) {
      pool.push({
        score: query && dept.label.toLowerCase().startsWith(query) ? 95 : 70,
        item: {
          kind: 'department',
          id: dept.id,
          title: dept.label,
          subtitle: `${dept.agents.length} agents · ${dept.summary}`,
          accent: dept.color,
          position: dept.position,
          departmentId: dept.id,
        },
      });
    }

    dept.agents.forEach((agent) => {
      const text = `${agent.name} ${agent.role} ${agent.model} ${dept.label}`.toLowerCase();
      if (!query || text.includes(query)) {
        pool.push({
          score:
            query && agent.name.toLowerCase().startsWith(query)
              ? 100
              : agent.status === 'active'
                ? 84
                : 72,
          item: {
            kind: 'agent',
            id: agent.id,
            title: agent.name,
            subtitle: `${agent.model} · ${agent.status} · ${dept.label}`,
            accent: dept.color,
            position: agent.position,
            agent,
            departmentId: dept.id,
          },
        });
      }
    });
  });

  snapshot.clusters.forEach((c) => {
    if (!query || c.label.toLowerCase().includes(query)) {
      pool.push({
        score: query && c.label.toLowerCase().startsWith(query) ? 92 : 76,
        item: {
          kind: 'cluster',
          id: c.id,
          title: c.label,
          subtitle: `${c.noteCount} notes · ${c.islandCount} islands`,
          accent: c.color,
          position: c.position,
          cluster: c,
        },
      });
    }
  });

  snapshot.notes.forEach((note) => {
    const tagBlob = note.tags.join(' ');
    const text = `${note.title} ${note.clusterId} ${note.path} ${tagBlob}`.toLowerCase();
    if (!query || text.includes(query)) {
      const exactTitle = query && note.title.toLowerCase().startsWith(query);
      pool.push({
        score: exactTitle ? 98 : 60 + Math.min(20, note.degree * 2),
        item: {
          kind: 'note',
          id: note.id,
          title: note.title,
          subtitle: `${note.clusterId} · ${note.path}`,
          accent: clusterColor.get(note.clusterId) ?? '#d44d27',
          position: note.position,
          note,
        },
      });
    }
  });

  return pool
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

/**
 * Returns unique connected 1-hop neighbor notes for quick graph traversal inside
 * the floating Inspector card without leaving the 3D scene.
 */
export function getConnectedNotes(
  snapshot: VaultSnapshot,
  noteId: string,
  maxCount = 6,
): GraphNode[] {
  const noteById = new Map(snapshot.notes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const neighbors: GraphNode[] = [];

  for (const edge of snapshot.edges) {
    let neighborId: string | null = null;
    if (edge.source === noteId) neighborId = edge.target;
    else if (edge.target === noteId) neighborId = edge.source;

    if (neighborId && !seen.has(neighborId) && neighborId !== noteId) {
      seen.add(neighborId);
      const found = noteById.get(neighborId);
      if (found) neighbors.push(found);
      if (neighbors.length >= maxCount) break;
    }
  }

  return neighbors;
}

/**
 * Semantic Zoom LOD filter: controls which spatial captions remain visible at
 * macro (`far`), meso (`mid`), and micro (`close`) zoom levels to avoid clutter.
 */
export function isLabelVisibleAtZoom(params: {
  kind: 'cluster' | 'department' | 'agent' | 'note';
  zoomPreset: ZoomPreset;
  viewMode: GraphViewMode;
  isFocusedBranch: boolean;
  isActiveAgent?: boolean;
}): boolean {
  const { kind, zoomPreset, isFocusedBranch, isActiveAgent } = params;

  if (kind === 'cluster' || kind === 'department') return true;
  if (isFocusedBranch) return true;

  if (kind === 'agent') {
    if (zoomPreset === 'far') return false;
    if (zoomPreset === 'mid') return Boolean(isActiveAgent);
    return true;
  }

  // Micro note labels only appear in close zoom when focused
  return zoomPreset === 'close' && isFocusedBranch;
}
