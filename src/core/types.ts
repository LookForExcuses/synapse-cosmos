export type ThemePresetId =
  | 'amber-graphite'
  | 'cosmic-violet'
  | 'arctic-ice'
  | 'clair-light';

export type GraphViewMode = 'planetary' | 'agents';
export type ZoomPreset = 'far' | 'mid' | 'close';
export type UiLanguage = 'ru' | 'en';

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  subtitle: string;
  isDark: boolean;
  bgCanvas: string;
  bgPanel: string;
  bgPanelSolid: string;
  borderSubtle: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSecondary: string;
  beamIdle: string;
  beamHover: string;
  ringColor: string;
  coreColor: string;
  coreEmissive: string;
}

export interface RawNoteInput {
  id: string;
  title: string;
  path: string;
  folder: string;
  tags: string[];
  links: string[];
  excerpt: string;
  frontmatter: Record<string, string | number | boolean | string[]>;
  updatedAt?: string;
  wordCount?: number;
}

export interface ClusterStats {
  id: string;
  label: string;
  color: string;
  orbitIndex: number;
  angle: number;
  radius: number;
  position: [number, number, number];
  noteCount: number;
  islandCount: number;
  unlinkedCount: number;
  noteIds: string[];
}

export interface GraphNode {
  id: string;
  title: string;
  path: string;
  folder: string;
  clusterId: string;
  position: [number, number, number];
  degree: number;
  size: number;
  dueForReview: boolean;
  excerpt: string;
  tags: string[];
  wordCount: number;
  updatedAt?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceCluster: string;
  targetCluster: string;
  crossCluster: boolean;
}

export interface AgentNode {
  id: string;
  name: string;
  role: string;
  status: 'active' | 'idle' | 'queued';
  model: string;
  departmentId: string;
  lastTask: string;
  position: [number, number, number];
}

export interface AgentDepartment {
  id: string;
  label: string;
  color: string;
  summary: string;
  angle: number;
  position: [number, number, number];
  agents: AgentNode[];
}

export interface GoalItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TelemetryState {
  devices: { name: string; status: 'online' | 'syncing'; detail: string }[];
  models: { name: string; usagePct: number; active: boolean }[];
}

export interface VaultSnapshot {
  vaultName: string;
  generatedAt: string;
  notes: GraphNode[];
  edges: GraphEdge[];
  clusters: ClusterStats[];
  departments: AgentDepartment[];
  dueNotes: GraphNode[];
  inboxCount: number;
  goalsToday: GoalItem[];
  telemetry: TelemetryState;
}
