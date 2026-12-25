import { layoutAgentDepartments } from './orbitLayout';
import { buildVaultSnapshot } from './vaultIndexer';
import type { RawNoteInput, VaultSnapshot } from './types';

interface ClusterBlueprint {
  cluster: string;
  folder: string;
  topics: string[];
  tags: string[];
  bridgeTo: string[];
}

const BLUEPRINTS: ClusterBlueprint[] = [
  {
    cluster: 'LLM Wiki',
    folder: '30_Wiki/concepts',
    topics: [
      'Karpathy LLM Wiki Pattern',
      'Index & Log Discipline',
      'Evergreen Atomic Notes',
      'Hermes Inbox Compiler',
      'Bi-Directional Context Graph',
      'Zero-Orphan Linking Rule',
      'Frontmatter Schema v2',
      'Semantic Resurfacing Loop',
      'Markdown First Ownership',
      'Syncthing Real-Time Mirror',
      'RAG vs Compiled Wiki',
      'Agent Memory Consolidation',
      'Cross-Domain Synthesis',
      'Citation Integrity Check',
      'Daily Digest Pipeline',
      'Knowledge Decay Prevention',
      'Concept Merge Protocol',
      'MOC Navigation Hubs',
    ],
    tags: ['wiki', 'architecture', 'agents'],
    bridgeTo: ['Agents & Hermes', 'SYNAPSE // AI & Web3'],
  },
  {
    cluster: 'SYNAPSE // AI & Web3',
    folder: '10_Projects/SYNAPSE',
    topics: [
      'Telegram Funnel @aidevsecopsbot',
      'Reels 3D Graph Hook Strategy',
      'Amber Graphite Visual Identity',
      'Cloudflare D1 Single Truth',
      'Synapse Dashboard Workers',
      'Instagram @synapsai_dev Growth',
      'Rich HTML Post Pipeline',
      'Lead Magnet Open-Source Kit',
      'Case Study 90% Lead Accuracy',
      'YouTube Dual Channel Routing',
      'Chalkboard Explainer Pipeline',
      'Reels Factory FFmpeg Engine',
      'Comment Trigger Automation',
      'Open-Source Trust Funnel',
    ],
    tags: ['synapse', 'growth', 'content'],
    bridgeTo: ['LLM Wiki', 'Agents & Hermes', 'Prompts & Skills'],
  },
  {
    cluster: 'Agents & Hermes',
    folder: '30_Wiki/entities',
    topics: [
      'ailab Server Topology',
      'Hermes Telegram Agent',
      'Claude Code Orchestration',
      'Codex CLI Sandbox Tasks',
      'Gemini CLI Multimodal Loop',
      'MCP Tool Hygiene & Tokens',
      'Multi-Agent Handoff Spec',
      'Local LLM Inference Node',
      'Watchdog & Auto-Recovery',
      'Automated Test Gate',
      'Subagent Context Isolation',
      'Git Worktree Swarm Pattern',
      'Playwright Visual Verifier',
      'Obsidian Agent Contract',
      'CLI Vault Installer',
      'Zero-Bloat Telemetry Bar',
    ],
    tags: ['agents', 'infra', 'automation'],
    bridgeTo: ['LLM Wiki', 'Prompts & Skills', 'Tenders & Gov'],
  },
  {
    cluster: 'Crypto & DeFi',
    folder: '20_Areas/Finance',
    topics: [
      'On-Chain Liquidity Flows',
      'Perp Funding Arbitrage',
      'Stablecoin Yield Matrix',
      '5-Year Market Cycle Notes',
      'Risk Sizing & Drawdown Cap',
      'MEV & Mempool Anatomy',
      'Wallet OpSec Checklist',
      'Cross-Chain Bridge Risks',
      'Tokenomics Unlock Tracker',
      'Macro Liquidity Regime',
      'Execution Latency Notes',
      'Portfolio Rebalance Rules',
    ],
    tags: ['web3', 'defi', 'risk'],
    bridgeTo: ['Antifragile (Taleb)', 'Morgan Housel'],
  },
  {
    cluster: 'Antifragile (Taleb)',
    folder: '30_Wiki/concepts',
    topics: [
      'Barbell Strategy in Engineering',
      'Convexity vs Fragility',
      'Via Negativa System Design',
      'Skin in the Game Incentives',
      'Optionality Over Forecasting',
      'Black Swan Tail Buffers',
      'Lindy Effect in Software',
      'Local-First Sovereignty',
      'Small Stressors Strengthen Systems',
      'Antifragile Career Capital',
    ],
    tags: ['mental-models', 'taleb', 'review'],
    bridgeTo: ['Crypto & DeFi', 'Morgan Housel', 'LLM Wiki'],
  },
  {
    cluster: 'Morgan Housel',
    folder: '30_Wiki/concepts',
    topics: [
      'Compounding Quiet Consistency',
      'Reasonable vs Rational Systems',
      'Room for Error Margin',
      'Psychology of Tail Outcomes',
      'Time Horizon Advantage',
      'Freedom as Highest Dividend',
      'Simple Rules Beat Complex Models',
      'Incentives Drive Behaviour',
      'Never Interrupt Compounding',
    ],
    tags: ['mental-models', 'compounding', 'review'],
    bridgeTo: ['Crypto & DeFi', 'SYNAPSE // AI & Web3'],
  },
  {
    cluster: 'Prompts & Skills',
    folder: '99_Templates',
    topics: [
      'SKILL.md Authoring Guide',
      'System Prompt Guardrails',
      'De-Slop Copywriting Rules',
      'Code Review Senior Diff Gate',
      'Reels Script 3-Second Hook',
      'Obsidian Note Synthesizer',
      'Research Subagent Brief',
      'FSRS Flashcard Extractor',
      'Tender Qualification Prompt',
      'Release Notes Generator',
      'Architecture ADR Template',
      'Visual Design Token Spec',
    ],
    tags: ['prompts', 'skills', 'templates'],
    bridgeTo: ['Agents & Hermes', 'SYNAPSE // AI & Web3'],
  },
  {
    cluster: 'Tenders & Gov',
    folder: '10_Projects/zakupki-monitor',
    topics: [
      'Zakupki Monitor Pipeline',
      'Tender Scoring Heuristics',
      'Gov Sector Compliance Map',
      'Document OCR Extraction',
      'Deadline Alert Bot',
      'Margin & Risk Calculator',
      'Supplier Qualification DB',
      'Contract SLA Tracker',
    ],
    tags: ['tenders', 'gov', 'automation'],
    bridgeTo: ['Agents & Hermes', 'Antifragile (Taleb)'],
  },
  {
    cluster: '00_Inbox',
    folder: '00_Inbox',
    topics: [
      'Idea: WebGL Planetary View in Browser',
      'Reference: Metakaihos 164K Reel',
      'Reference: Alex Rivera 36 Agents HUD',
      'Draft: Reels Script Amber Graph',
      'Voice Note: Obsidian Starter Kit',
      'Todo: Add synapse-public topic',
    ],
    tags: ['inbox', 'raw'],
    bridgeTo: ['SYNAPSE // AI & Web3'],
  },
];

/**
 * Generates an authentic, richly linked demo vault dataset (~110+ notes across 9 clusters)
 * plus 6 AI agent departments for immediate 60fps exploration without external network calls.
 */
export function createDemoVaultSnapshot(): VaultSnapshot {
  const rawNotes: RawNoteInput[] = [];
  const clusterAnchorTitle = new Map<string, string>();

  BLUEPRINTS.forEach((bp) => {
    if (bp.topics[0]) {
      clusterAnchorTitle.set(bp.cluster, bp.topics[0]);
    }
  });

  BLUEPRINTS.forEach((bp, bpIdx) => {
    bp.topics.forEach((topic, tIdx) => {
      const slug = topic
        .toLowerCase()
        .replace(/[^a-z0-9а-яё]+/gi, '-')
        .replace(/^-|-$/g, '');

      const links: string[] = [];
      // Connect sequentially within cluster, keeping ~15% unlinked to demonstrate "to link" telemetry.
      if (tIdx > 0 && tIdx % 6 !== 0) {
        links.push(bp.topics[tIdx - 1]!);
      }
      if (tIdx > 2 && tIdx % 3 === 0) {
        links.push(bp.topics[0]!);
      }
      // Cross-cluster semantic bridges on select nodes.
      if (tIdx % 4 === 1 && bp.bridgeTo.length > 0) {
        const targetCluster = bp.bridgeTo[tIdx % bp.bridgeTo.length]!;
        const anchor = clusterAnchorTitle.get(targetCluster);
        if (anchor) links.push(anchor);
      }

      const isDue = (bpIdx + tIdx) % 9 === 0;

      rawNotes.push({
        id: `${bp.folder}/${slug}`,
        title: topic,
        path: `${bp.folder}/${slug}.md`,
        folder: bp.folder,
        tags: [...bp.tags],
        links,
        excerpt: `Узел кластера «${bp.cluster}»: структурированная заметка с перекрёстными связями LLM Wiki и контекстом для AI-агентов.`,
        frontmatter: {
          cluster: bp.cluster,
          status: tIdx % 5 === 0 ? 'seed' : 'evergreen',
          ...(isDue ? { review_due: '2026-12-20' } : {}),
        },
        updatedAt: '2026-12-24',
        wordCount: 180 + ((bpIdx * 37 + tIdx * 53) % 640),
      });
    });
  });

  const departments = layoutAgentDepartments([
    {
      id: 'dept-tech',
      label: 'TECH & Infra',
      color: '#38bdf8',
      summary: 'Obsidian Plugin, WebGL Shaders, ailab-server & D1 Workers',
      agents: [
        {
          id: 'ag-codex',
          name: 'Codex Builder',
          role: 'TypeScript / Three.js Implementation',
          status: 'active',
          model: 'Codex CLI',
          departmentId: 'dept-tech',
          lastTask: 'Built InstancedMesh orbital shader pipeline',
        },
        {
          id: 'ag-claude',
          name: 'Claude Architect',
          role: 'System Design & Diff Review',
          status: 'active',
          model: 'Claude Opus',
          departmentId: 'dept-tech',
          lastTask: 'Audited Obsidian MetadataCache adapter',
        },
        {
          id: 'ag-infra',
          name: 'ailab Watchdog',
          role: 'Docker, Syncthing & Health Checks',
          status: 'idle',
          model: 'Hermes Local',
          departmentId: 'dept-tech',
          lastTask: 'Synced 114 markdown files in 140ms',
        },
      ],
    },
    {
      id: 'dept-wiki',
      label: 'LLM Wiki',
      color: '#f59e0b',
      summary: 'Inbox triage, atomic compilation & index/log integrity',
      agents: [
        {
          id: 'ag-hermes',
          name: 'Hermes Compiler',
          role: '00_Inbox → 30_Wiki Synthesizer',
          status: 'active',
          model: 'DeepSeek / Hermes',
          departmentId: 'dept-wiki',
          lastTask: 'Compiled 4 inbox notes into 30_Wiki/concepts',
        },
        {
          id: 'ag-linker',
          name: 'Graph Linker',
          role: 'Orphan Detection & Cross-Links',
          status: 'queued',
          model: 'Local Embeddings',
          departmentId: 'dept-wiki',
          lastTask: 'Found 7 unlinked notes across 2 clusters',
        },
      ],
    },
    {
      id: 'dept-content',
      label: 'SYNAPSE Content',
      color: '#e879f9',
      summary: 'Reels Factory, YouTube & Telegram @synapsai_dev pipeline',
      agents: [
        {
          id: 'ag-reels',
          name: 'Reels Director',
          role: '3s Hook + Cinema Auto-Orbit Capture',
          status: 'active',
          model: 'Gemini Vision',
          departmentId: 'dept-content',
          lastTask: 'Prepared Amber Graphite 60fps Reels preset',
        },
        {
          id: 'ag-copy',
          name: 'Synapse Editor',
          role: 'Telegram Rich-HTML & 4:3 Cover Art',
          status: 'idle',
          model: 'Claude Sonnet',
          departmentId: 'dept-content',
          lastTask: 'Formatted post under 915 chars limit',
        },
        {
          id: 'ag-yt',
          name: 'YT Publisher',
          role: 'Longs + Shorts Cross-Linking',
          status: 'queued',
          model: 'Automation Cron',
          departmentId: 'dept-content',
          lastTask: 'Checked pinned CTA comments on 2 channels',
        },
      ],
    },
    {
      id: 'dept-funnel',
      label: 'Client Funnel',
      color: '#34d399',
      summary: 'Instagram comment triggers → @aidevsecopsbot onboarding',
      agents: [
        {
          id: 'ag-gate',
          name: 'Gate Bot',
          role: 'Deep-Link Material Delivery',
          status: 'active',
          model: 'Cloudflare Worker',
          departmentId: 'dept-funnel',
          lastTask: 'Served ?start=synapse-cosmos setup guide',
        },
        {
          id: 'ag-qualify',
          name: 'Lead Qualifier',
          role: 'B2B AI System Intake',
          status: 'idle',
          model: 'Gemini Flash',
          departmentId: 'dept-funnel',
          lastTask: 'Tagged inbound architecture inquiry',
        },
      ],
    },
    {
      id: 'dept-tenders',
      label: 'Tenders & Ops',
      color: '#fb7185',
      summary: 'Gov procurement monitoring & compliance extraction',
      agents: [
        {
          id: 'ag-zakupki',
          name: 'Zakupki Radar',
          role: 'RFP Scanner & Margin Filter',
          status: 'active',
          model: 'Python + LLM',
          departmentId: 'dept-tenders',
          lastTask: 'Scored 18 tenders in morning batch',
        },
        {
          id: 'ag-ocr',
          name: 'Doc Extractor',
          role: 'PDF Spec → Structured Brief',
          status: 'idle',
          model: 'Gemini Pro',
          departmentId: 'dept-tenders',
          lastTask: 'Extracted SLA matrix from 42p PDF',
        },
      ],
    },
    {
      id: 'dept-finance',
      label: 'Web3 & Treasury',
      color: '#a78bfa',
      summary: 'On-chain telemetry, risk thresholds & cycle notes',
      agents: [
        {
          id: 'ag-risk',
          name: 'Risk Sentinel',
          role: 'Drawdown & Funding Rate Monitor',
          status: 'idle',
          model: 'Node Worker',
          departmentId: 'dept-finance',
          lastTask: 'Verified barbell allocation invariants',
        },
      ],
    },
  ]);

  return buildVaultSnapshot(rawNotes, {
    vaultName: 'SYNAPSE · Main_Obsidian',
    referenceDate: '2026-12-24',
    departments,
  });
}
