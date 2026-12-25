import {
  computeClusterPlacements,
  computeFibonacciSpiralPositions,
} from './orbitLayout';
import type {
  AgentDepartment,
  ClusterStats,
  GoalItem,
  GraphEdge,
  GraphNode,
  RawNoteInput,
  TelemetryState,
  VaultSnapshot,
} from './types';

const CLUSTER_PALETTE = [
  '#f59e0b',
  '#38bdf8',
  '#e879f9',
  '#fb7185',
  '#34d399',
  '#a78bfa',
  '#f97316',
  '#22d3ee',
  '#facc15',
  '#818cf8',
];

const WIKILINK_RE = /\[\[([^\]]+)\]\]/g;
const TAG_RE = /(?:^|\s)#([a-zA-Z0-9_\-/а-яА-ЯёЁ]+)/g;

function stripFrontmatter(content: string): {
  frontmatter: Record<string, string | number | boolean | string[]>;
  body: string;
} {
  const normalized = content.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: {}, body: normalized };
  }

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) {
    return { frontmatter: {}, body: normalized };
  }

  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 4).replace(/^\n+/, '');
  const frontmatter: Record<string, string | number | boolean | string[]> = {};

  let activeArrayKey: string | null = null;
  for (const rawLine of yamlBlock.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (activeArrayKey && trimmed.startsWith('- ')) {
      const existing = frontmatter[activeArrayKey];
      const item = trimmed.slice(2).trim().replace(/^["']|["']$/g, '');
      if (Array.isArray(existing)) {
        existing.push(item);
      } else {
        frontmatter[activeArrayKey] = [item];
      }
      continue;
    }

    activeArrayKey = null;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;

    const key = trimmed.slice(0, colonIdx).trim();
    const rawVal = trimmed.slice(colonIdx + 1).trim();

    if (!rawVal) {
      frontmatter[key] = [];
      activeArrayKey = key;
      continue;
    }

    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      frontmatter[key] = rawVal
        .slice(1, -1)
        .split(',')
        .map((item) => item.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
      continue;
    }

    if (rawVal === 'true' || rawVal === 'false') {
      frontmatter[key] = rawVal === 'true';
      continue;
    }

    const asNum = Number(rawVal);
    if (!Number.isNaN(asNum) && rawVal !== '') {
      frontmatter[key] = asNum;
      continue;
    }

    frontmatter[key] = rawVal.replace(/^["']|["']$/g, '');
  }

  return { frontmatter, body };
}

function normalizeLinkTarget(rawTarget: string): string {
  const withoutAlias = rawTarget.split('|')[0] ?? rawTarget;
  const withoutHeading = withoutAlias.split('#')[0] ?? withoutAlias;
  return withoutHeading.trim();
}

function extractExcerpt(body: string): string {
  const lines = body
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith('#') &&
        !line.startsWith('```') &&
        !line.startsWith('---'),
    );
  const first = lines[0] ?? '';
  return first.length > 180 ? `${first.slice(0, 177)}...` : first;
}

/**
 * Parses a single Markdown file into a structured note input ready for graph indexing.
 */
export function parseMarkdownNote(
  filePath: string,
  content: string,
  updatedAt?: string,
): RawNoteInput {
  const normalizedPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = normalizedPath.split('/');
  const fileName = parts[parts.length - 1] ?? normalizedPath;
  const stem = fileName.replace(/\.md$/i, '');
  const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Root';

  const { frontmatter, body } = stripFrontmatter(content);

  const links = new Set<string>();
  for (const match of body.matchAll(WIKILINK_RE)) {
    const target = normalizeLinkTarget(match[1] ?? '');
    if (target) links.add(target);
  }

  const tags = new Set<string>();
  const fmTags = frontmatter.tags;
  if (Array.isArray(fmTags)) {
    fmTags.forEach((tag) => tags.add(String(tag).replace(/^#/, '')));
  } else if (typeof fmTags === 'string' && fmTags) {
    fmTags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .forEach((t) => tags.add(t));
  }

  for (const match of body.matchAll(TAG_RE)) {
    if (match[1]) tags.add(match[1]);
  }

  const headingMatch = body.match(/^#\s+(.+)$/m);
  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title.trim()) ||
    headingMatch?.[1]?.trim() ||
    stem;

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  return {
    id: normalizedPath.replace(/\.md$/i, ''),
    title,
    path: normalizedPath,
    folder,
    tags: [...tags],
    links: [...links],
    excerpt: extractExcerpt(body),
    frontmatter,
    updatedAt,
    wordCount: words,
  };
}

function resolveClusterLabel(note: RawNoteInput): string {
  const fmCluster = note.frontmatter.cluster;
  if (typeof fmCluster === 'string' && fmCluster.trim()) {
    return fmCluster.trim();
  }

  const segments = note.folder.split('/').filter(Boolean);
  if (segments.length >= 2 && segments[0] === '30_Wiki') {
    const sub = segments[1] ?? 'Wiki';
    return `Wiki · ${sub.charAt(0).toUpperCase()}${sub.slice(1)}`;
  }

  const top = segments[0] ?? 'Root';
  const cleaned = top.replace(/^\d+_/, '');
  return cleaned || 'Root';
}

function countConnectedComponents(nodeIds: string[], adjacency: Map<string, Set<string>>): number {
  const allowed = new Set(nodeIds);
  const visited = new Set<string>();
  let islands = 0;

  for (const startId of nodeIds) {
    if (visited.has(startId)) continue;
    islands += 1;
    const queue = [startId];
    visited.add(startId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = adjacency.get(current);
      if (!neighbors) continue;
      for (const next of neighbors) {
        if (allowed.has(next) && !visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
  }

  return islands;
}

export interface SnapshotBuildOptions {
  vaultName?: string;
  referenceDate?: string;
  departments?: AgentDepartment[];
  goalsToday?: GoalItem[];
  telemetry?: TelemetryState;
}

/**
 * Indexes raw notes, resolves wikilinks, computes cluster island/link stats,
 * and positions nodes onto 3D planetary orbits.
 */
export function buildVaultSnapshot(
  rawNotes: RawNoteInput[],
  options: SnapshotBuildOptions = {},
): VaultSnapshot {
  const referenceDate = options.referenceDate ?? new Date().toISOString().slice(0, 10);

  // Build fast lookup tables for wikilink resolution.
  const byId = new Map<string, RawNoteInput>();
  const byTitleLower = new Map<string, RawNoteInput>();
  const byStemLower = new Map<string, RawNoteInput>();

  for (const note of rawNotes) {
    byId.set(note.id.toLowerCase(), note);
    byTitleLower.set(note.title.toLowerCase(), note);
    const stem = note.path.split('/').pop()?.replace(/\.md$/i, '') ?? note.id;
    byStemLower.set(stem.toLowerCase(), note);
  }

  const noteClusterMap = new Map<string, string>();
  const clusterGroups = new Map<string, RawNoteInput[]>();

  for (const note of rawNotes) {
    const clusterId = resolveClusterLabel(note);
    noteClusterMap.set(note.id, clusterId);
    const group = clusterGroups.get(clusterId) ?? [];
    group.push(note);
    clusterGroups.set(clusterId, group);
  }

  // Deduplicate and resolve edges.
  const edgeKeys = new Set<string>();
  const edges: GraphEdge[] = [];
  const adjacency = new Map<string, Set<string>>();

  const addAdj = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  };

  for (const note of rawNotes) {
    for (const rawLink of note.links) {
      const key = rawLink.replace(/\.md$/i, '').toLowerCase();
      const targetNote =
        byId.get(key) ?? byStemLower.get(key) ?? byTitleLower.get(key);
      if (!targetNote || targetNote.id === note.id) continue;

      const pairKey =
        note.id < targetNote.id
          ? `${note.id}::${targetNote.id}`
          : `${targetNote.id}::${note.id}`;
      if (edgeKeys.has(pairKey)) continue;
      edgeKeys.add(pairKey);

      const sourceCluster = noteClusterMap.get(note.id) ?? 'Root';
      const targetCluster = noteClusterMap.get(targetNote.id) ?? 'Root';

      edges.push({
        id: pairKey,
        source: note.id,
        target: targetNote.id,
        sourceCluster,
        targetCluster,
        crossCluster: sourceCluster !== targetCluster,
      });
      addAdj(note.id, targetNote.id);
    }
  }

  const sortedClusterIds = [...clusterGroups.keys()].sort((a, b) => {
    const diff = (clusterGroups.get(b)?.length ?? 0) - (clusterGroups.get(a)?.length ?? 0);
    return diff !== 0 ? diff : a.localeCompare(b);
  });

  const placements = computeClusterPlacements(sortedClusterIds);
  const clusters: ClusterStats[] = [];
  const nodes: GraphNode[] = [];

  sortedClusterIds.forEach((clusterId, idx) => {
    const groupNotes = clusterGroups.get(clusterId) ?? [];
    const placement = placements.get(clusterId)!;
    const spiralPositions = computeFibonacciSpiralPositions(
      placement.position,
      groupNotes.length,
    );

    const groupIds = groupNotes.map((n) => n.id);
    const islandCount = countConnectedComponents(groupIds, adjacency);
    let unlinkedCount = 0;

    groupNotes.forEach((note, nIdx) => {
      const degree = adjacency.get(note.id)?.size ?? 0;
      if (degree === 0) unlinkedCount += 1;

      const dueRaw = note.frontmatter.review_due;
      const dueForReview =
        (typeof dueRaw === 'string' && dueRaw <= referenceDate) ||
        note.tags.includes('review');

      nodes.push({
        id: note.id,
        title: note.title,
        path: note.path,
        folder: note.folder,
        clusterId,
        position: spiralPositions[nIdx] ?? placement.position,
        degree,
        size: Math.min(1.85, 0.72 + Math.sqrt(degree) * 0.24),
        dueForReview,
        excerpt: note.excerpt,
        tags: note.tags,
        wordCount: note.wordCount ?? 0,
        updatedAt: note.updatedAt,
      });
    });

    clusters.push({
      id: clusterId,
      label: clusterId,
      color: CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]!,
      orbitIndex: placement.orbitIndex,
      angle: placement.angle,
      radius: placement.radius,
      position: placement.position,
      noteCount: groupNotes.length,
      islandCount,
      unlinkedCount,
      noteIds: groupIds,
    });
  });

  const dueNotes = nodes.filter((n) => n.dueForReview);
  const inboxCount = rawNotes.filter((n) =>
    n.folder.toLowerCase().includes('inbox'),
  ).length;

  return {
    vaultName: options.vaultName ?? 'Main_Obsidian',
    generatedAt: new Date().toISOString(),
    notes: nodes,
    edges,
    clusters,
    departments: options.departments ?? [],
    dueNotes,
    inboxCount,
    goalsToday: options.goalsToday ?? [
      { id: 'g1', text: 'Разгрести 00_Inbox через Hermes', done: true },
      { id: 'g2', text: 'Собрать Reels-демку Planetary Graph', done: false },
      { id: 'g3', text: 'Синхронизировать релиз с @aidevsecopsbot', done: false },
    ],
    telemetry: options.telemetry ?? {
      devices: [
        { name: 'MacBook Pro (M-Series)', status: 'online', detail: 'Obsidian + Syncthing' },
        { name: 'ailab-server', status: 'online', detail: 'Hermes + Local LLM' },
      ],
      models: [
        { name: 'Claude Opus / Code', usagePct: 38, active: true },
        { name: 'Codex CLI', usagePct: 24, active: true },
        { name: 'Gemini / Antigravity', usagePct: 19, active: true },
        { name: 'Hermes (Local)', usagePct: 12, active: true },
      ],
    },
  };
}
