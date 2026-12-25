import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  X,
} from 'lucide-react';
import { dispatchAgentTask, findTargetAgent } from '../core/agentDispatch';
import { THEME_PRESETS } from '../core/presets';
import { getConnectedNotes, type CosmosSearchMatch } from '../core/vaultSearch';
import type {
  AgentNode,
  GoalItem,
  GraphNode,
  GraphViewMode,
  ThemePresetId,
  UiLanguage,
  VaultSnapshot,
  ZoomPreset,
} from '../core/types';
import { AiLotusDock } from './AiLotusDock';
import { BentoDashboard } from './BentoDashboard';
import { HudBar } from './HudBar';
import { UI_COPY } from './i18n';
import { PlanetaryCanvas } from './PlanetaryCanvas';
import { SearchPaletteModal } from './SearchPaletteModal';
import { TelemetrySidebar } from './TelemetrySidebar';

export interface SynapseCosmosAppProps {
  initialSnapshot: VaultSnapshot;
  defaultPreset?: ThemePresetId;
  defaultViewMode?: GraphViewMode;
  defaultLang?: UiLanguage;
  onOpenNoteInObsidian?: (note: GraphNode) => void;
  onCaptureToInbox?: (text: string) => void;
}

export const SynapseCosmosApp: React.FC<SynapseCosmosAppProps> = ({
  initialSnapshot,
  defaultPreset = 'clair-light',
  defaultViewMode = 'agents',
  defaultLang = 'ru',
  onOpenNoteInObsidian,
  onCaptureToInbox,
}) => {
  const [snapshot, setSnapshot] = useState<VaultSnapshot>(initialSnapshot);
  const [presetId, setPresetId] = useState<ThemePresetId>(defaultPreset);
  const [lang, setLang] = useState<UiLanguage>(defaultLang);
  const [viewMode, setViewMode] = useState<GraphViewMode>(defaultViewMode);
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>('far');
  const [showAllLinks, setShowAllLinks] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [bentoOpen, setBentoOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentNode | null>(null);
  const [focusPoint, setFocusPoint] = useState<[number, number, number] | null>(null);
  const [approvedAgents, setApprovedAgents] = useState<Record<string, boolean>>({});
  const [goals, setGoals] = useState<GoalItem[]>(initialSnapshot.goalsToday);
  const [dueQueue, setDueQueue] = useState<GoalItem['id'] extends never ? never : GraphNode[]>(initialSnapshot.dueNotes);
  const [pulseNonce, setPulseNonce] = useState(0);

  useEffect(() => {
    setSnapshot(initialSnapshot);
    setGoals(initialSnapshot.goalsToday);
    setDueQueue(initialSnapshot.dueNotes);
  }, [initialSnapshot]);

  // Global Cmd+K / Ctrl+K spotlight jump shortcut
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Sync initial Obsidian theme & react to Settings -> Appearance Dark/Light switches
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let lastMode: 'dark' | 'light' | null = null;
    const syncFromObsidianBody = () => {
      const cls = document.body.classList;
      const mode = cls.contains('theme-dark')
        ? 'dark'
        : cls.contains('theme-light')
          ? 'light'
          : null;
      if (!mode || mode === lastMode) return;
      lastMode = mode;
      if (mode === 'dark') {
        setPresetId((prev) => (THEME_PRESETS[prev].isDark ? prev : 'amber-graphite'));
      } else {
        setPresetId((prev) => (!THEME_PRESETS[prev].isDark ? prev : 'clair-light'));
      }
    };
    syncFromObsidianBody();

    const observer = new MutationObserver(syncFromObsidianBody);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const preset = THEME_PRESETS[presetId];
  const copy = UI_COPY[lang];

  // Keep standalone root background/color-scheme in sync when theme changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootEl = document.getElementById('root');
    if (rootEl) {
      rootEl.style.background = preset.bgCanvas;
      rootEl.style.color = preset.textPrimary;
      rootEl.style.colorScheme = preset.isDark ? 'dark' : 'light';
    }
  }, [preset]);

  const allAgents = useMemo(
    () => snapshot.departments.flatMap((d) => d.agents),
    [snapshot.departments],
  );

  const selectedNeighbors = useMemo(
    () => (selectedNode ? getConnectedNotes(snapshot, selectedNode.id, 5) : []),
    [snapshot, selectedNode],
  );

  const cssVars = useMemo(
    () =>
      ({
        '--sc-bg-canvas': preset.bgCanvas,
        '--sc-bg-panel': preset.bgPanel,
        '--sc-bg-panel-solid': preset.bgPanelSolid,
        '--sc-border': preset.borderSubtle,
        '--sc-text-primary': preset.textPrimary,
        '--sc-text-muted': preset.textMuted,
        '--sc-accent': preset.accent,
        '--sc-accent-2': preset.accentSecondary,
        colorScheme: preset.isDark ? 'dark' : 'light',
      }) as React.CSSProperties,
    [preset],
  );

  const handleSelectPreset = (next: ThemePresetId) => {
    setPresetId(next);
    setPulseNonce((n) => n + 1);
  };

  const handleToggleGoal = (id: string) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, done: !g.done } : g)),
    );
  };

  const handleReviewDue = (noteId: string, difficulty: 'good' | 'hard') => {
    setDueQueue((prev) => {
      const target = prev.find((n) => n.id === noteId);
      const rest = prev.filter((n) => n.id !== noteId);
      return difficulty === 'hard' && target ? [...rest, target] : rest;
    });
  };

  const handleStepAgentCard = (delta: number) => {
    if (!selectedAgent || allAgents.length === 0) return;
    const idx = allAgents.findIndex((a) => a.id === selectedAgent.id);
    const nextIdx = (idx + delta + allAgents.length) % allAgents.length;
    const next = allAgents[nextIdx]!;
    setSelectedAgent(next);
    setSelectedDepartmentId(next.departmentId);
    setFocusPoint(next.position);
  };

  const handlePingAgent = (agent: AgentNode, taskSummary?: string) => {
    const nextTask = taskSummary ?? `Live pulse → ${agent.role}`;
    setSnapshot((prev) => ({
      ...prev,
      departments: dispatchAgentTask(prev.departments, agent.id, nextTask),
    }));
    setSelectedAgent({ ...agent, status: 'active', lastTask: nextTask });
    setApprovedAgents((prev) => ({ ...prev, [agent.id]: true }));
    setPulseNonce((n) => n + 1);
  };

  const handleJumpToSearchMatch = (match: CosmosSearchMatch) => {
    setPulseNonce((n) => n + 1);
    setFocusPoint(match.position);

    if (match.kind === 'note' && match.note) {
      setViewMode('planetary');
      setSelectedNode(match.note);
      setSelectedClusterId(match.note.clusterId);
      setSelectedAgent(null);
      setZoomPreset('mid');
    } else if (match.kind === 'cluster' && match.cluster) {
      setViewMode('planetary');
      setSelectedClusterId(match.cluster.id);
      setSelectedNode(null);
      setSelectedAgent(null);
      setZoomPreset('mid');
    } else if (match.kind === 'agent' && match.agent) {
      setViewMode('agents');
      setSelectedAgent(match.agent);
      setSelectedDepartmentId(match.departmentId ?? match.agent.departmentId);
      setSelectedNode(null);
      setZoomPreset('mid');
    } else if (match.kind === 'department') {
      setViewMode('agents');
      setSelectedDepartmentId(match.id);
      const dept = snapshot.departments.find((d) => d.id === match.id);
      setSelectedAgent(dept?.agents[0] ?? null);
      setSelectedNode(null);
      setZoomPreset('mid');
    }
  };

  const handleCapturePrompt = (text: string) => {
    if (/^\/find\b/i.test(text.trim())) {
      setSearchOpen(true);
      return;
    }

    onCaptureToInbox?.(text);
    setPulseNonce((n) => n + 1);

    if (viewMode === 'agents') {
      const match = findTargetAgent(snapshot.departments, text, selectedAgent?.id);
      if (match) {
        const nextDepts = dispatchAgentTask(snapshot.departments, match.agent.id, text);
        setSnapshot((prev) => ({
          ...prev,
          inboxCount: prev.inboxCount + 1,
          departments: nextDepts,
        }));
        setSelectedDepartmentId(match.department.id);
        setSelectedAgent({
          ...match.agent,
          status: 'active',
          lastTask: text.slice(0, 72),
        });
        setFocusPoint(match.agent.position);
        return;
      }
    }

    setSnapshot((prev) => ({ ...prev, inboxCount: prev.inboxCount + 1 }));
  };

  const handleDropMockFile = (fileName: string) => {
    handleCapturePrompt(`Ingest ${fileName} → 30_Wiki`);
  };

  return (
    <div
      className={`sc-root ${preset.isDark ? 'sc-theme-dark' : 'sc-theme-light'}`}
      style={cssVars}
      data-preset={presetId}
    >
      <div className="sc-paper-grain" aria-hidden="true" />

      <PlanetaryCanvas
        snapshot={snapshot}
        preset={preset}
        viewMode={viewMode}
        zoomPreset={zoomPreset}
        showAllLinks={showAllLinks}
        autoOrbit={autoOrbit}
        pulseNonce={pulseNonce}
        focusPoint={focusPoint}
        lang={lang}
        selectedClusterId={selectedClusterId}
        selectedNodeId={selectedNode?.id ?? null}
        selectedDepartmentId={selectedDepartmentId}
        selectedAgentId={selectedAgent?.id ?? null}
        onSelectCluster={(cid) => {
          setSelectedClusterId(cid);
          if (!cid) setFocusPoint(null);
        }}
        onSelectNode={(n) => {
          setSelectedNode(n);
          if (n) {
            setSelectedAgent(null);
            setFocusPoint(n.position);
          }
        }}
        onSelectDepartment={(deptId) => {
          setSelectedDepartmentId(deptId);
          if (!deptId) {
            setSelectedAgent(null);
            setFocusPoint(null);
          } else {
            const dept = snapshot.departments.find((d) => d.id === deptId);
            if (dept?.agents[0]) setSelectedAgent(dept.agents[0]);
            if (dept) setFocusPoint(dept.position);
          }
        }}
        onSelectAgent={(a) => {
          setSelectedAgent(a);
          if (a) {
            setSelectedNode(null);
            setSelectedDepartmentId(a.departmentId);
            setFocusPoint(a.position);
          }
        }}
      />

      <HudBar
        zoomPreset={zoomPreset}
        onChangeZoom={(z) => {
          setZoomPreset(z);
          if (z === 'far') setFocusPoint(null);
        }}
        dueCount={dueQueue.length}
        goalsDone={goals.filter((g) => g.done).length}
        goalsTotal={goals.length}
        viewMode={viewMode}
        onChangeViewMode={(m) => {
          setViewMode(m);
          setSelectedNode(null);
          setSelectedAgent(null);
          setSelectedDepartmentId(null);
          setSelectedClusterId(null);
          setFocusPoint(null);
        }}
        showAllLinks={showAllLinks}
        onToggleAllLinks={() => setShowAllLinks((v) => !v)}
        autoOrbit={autoOrbit}
        onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
        bentoOpen={bentoOpen}
        onToggleBento={() => setBentoOpen((v) => !v)}
        onOpenSearch={() => setSearchOpen(true)}
        zenMode={zenMode}
        onToggleZen={() => setZenMode((v) => !v)}
        presetId={presetId}
        onSelectPreset={handleSelectPreset}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'ru' ? 'en' : 'ru'))}
      />

      {!zenMode && (
        <>
          <TelemetrySidebar
            snapshot={snapshot}
            viewMode={viewMode}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            selectedClusterId={selectedClusterId}
            onSelectCluster={(cid) => {
              setSelectedClusterId(cid);
              const cl = snapshot.clusters.find((c) => c.id === cid);
              setFocusPoint(cl ? cl.position : null);
            }}
            selectedDepartmentId={selectedDepartmentId}
            onSelectDepartment={(deptId) => {
              setSelectedDepartmentId(deptId);
              if (deptId) {
                const dept = snapshot.departments.find((d) => d.id === deptId);
                if (dept?.agents[0]) setSelectedAgent(dept.agents[0]);
                if (dept) setFocusPoint(dept.position);
              } else {
                setSelectedAgent(null);
                setFocusPoint(null);
              }
            }}
            selectedNode={selectedNode}
            selectedAgent={selectedAgent}
            onOpenNote={onOpenNoteInObsidian}
            lang={lang}
          />

          {/* Layered Editorial Index Card Stack: Clickable Neighbors + Execution Plan Surface */}
          {(selectedNode || (selectedAgent && viewMode === 'agents')) && (
            <aside className="sc-inspector-stack" data-testid="floating-inspector">
              <div className="sc-card-fan-back sc-card-fan-back--2" aria-hidden="true" />
              <div className="sc-card-fan-back sc-card-fan-back--1" aria-hidden="true" />
              <div className="sc-floating-inspector">
                <div className="sc-inspector-top">
                  <span className="sc-inspector-badge sc-mono">
                    {selectedNode
                      ? selectedNode.clusterId
                      : `${selectedAgent!.model} · ${selectedAgent!.status}`}
                  </span>
                  <div className="sc-inspector-nav">
                    {selectedAgent && viewMode === 'agents' && (
                      <>
                        <button
                          type="button"
                          className="sc-icon-btn"
                          onClick={() => handleStepAgentCard(-1)}
                          aria-label="Previous agent card"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          className="sc-icon-btn"
                          onClick={() => handleStepAgentCard(1)}
                          aria-label="Next agent card"
                        >
                          <ChevronRight size={13} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="sc-icon-btn"
                      onClick={() => {
                        setSelectedNode(null);
                        setSelectedAgent(null);
                        setFocusPoint(null);
                      }}
                      aria-label="Close inspector"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <div className="sc-inspector-title sc-serif">
                  {selectedNode ? selectedNode.title : selectedAgent!.name}
                </div>

                <p className="sc-inspector-excerpt sc-reading-trace">
                  {selectedNode ? selectedNode.excerpt : selectedAgent!.role}
                </p>

                {selectedNode && selectedNode.tags.length > 0 && (
                  <div className="sc-tag-row">
                    {selectedNode.tags.slice(0, 4).map((t) => (
                      <span key={t} className="sc-tag-chip sc-mono">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                {selectedNode && selectedNeighbors.length > 0 && (
                  <div className="sc-neighbor-box">
                    <div className="sc-section-title">{copy.connectedNotes}</div>
                    <div className="sc-neighbor-chips">
                      {selectedNeighbors.map((neighbor) => (
                        <button
                          key={neighbor.id}
                          type="button"
                          className="sc-neighbor-btn"
                          onClick={() => {
                            setSelectedNode(neighbor);
                            setSelectedClusterId(neighbor.clusterId);
                            setFocusPoint(neighbor.position);
                            setPulseNonce((n) => n + 1);
                          }}
                        >
                          <span>[[{neighbor.title}]]</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedAgent && viewMode === 'agents' && (
                  <div className="sc-plan-surface">
                    <div className="sc-section-title">{copy.planTitle}</div>
                    <div className="sc-plan-steps">
                      <div className="sc-plan-step is-done">
                        <Check size={11} />
                        <span>
                          {lang === 'ru' ? 'Контекст загружен из 30_Wiki' : 'Context loaded from 30_Wiki'}
                        </span>
                      </div>
                      <div
                        className={`sc-plan-step ${
                          selectedAgent.status === 'active' ? 'is-done' : ''
                        }`}
                      >
                        <Check size={11} />
                        <span>{selectedAgent.lastTask}</span>
                      </div>
                      <div
                        className={`sc-plan-step ${
                          approvedAgents[selectedAgent.id] ? 'is-done' : 'is-gate'
                        }`}
                      >
                        <span className="sc-dot-accent" />
                        <span>
                          {approvedAgents[selectedAgent.id]
                            ? lang === 'ru'
                              ? 'Gate одобрен · синхронизировано'
                              : 'Gate approved · synced'
                            : lang === 'ru'
                              ? 'Ожидает HITL-подтверждения'
                              : 'Awaiting HITL gate approval'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="sc-inspector-meta sc-mono">
                  <span>{selectedNode ? selectedNode.path : selectedAgent!.lastTask}</span>
                  {selectedNode && <span>{selectedNode.wordCount}w</span>}
                </div>

                {selectedNode && onOpenNoteInObsidian && (
                  <button
                    type="button"
                    className="sc-action-btn"
                    onClick={() => onOpenNoteInObsidian(selectedNode)}
                  >
                    <span>{copy.openNote}</span>
                    <ExternalLink size={12} />
                  </button>
                )}

                {selectedAgent && viewMode === 'agents' && (
                  <button
                    type="button"
                    className="sc-action-btn"
                    onClick={() => handlePingAgent(selectedAgent)}
                  >
                    <Play size={11} />
                    <span>{copy.approveBtn}</span>
                  </button>
                )}
              </div>
            </aside>
          )}

          <AiLotusDock
            activeAgentLabel={
              viewMode === 'agents'
                ? selectedAgent
                  ? `${selectedAgent.name}`
                  : `Conductor · ${snapshot.departments.length} Depts`
                : 'Hermes · LLM Wiki'
            }
            lang={lang}
            onOpenSearch={() => setSearchOpen(true)}
            onCapturePrompt={handleCapturePrompt}
          />
        </>
      )}

      {searchOpen && (
        <SearchPaletteModal
          snapshot={snapshot}
          lang={lang}
          onSelectMatch={handleJumpToSearchMatch}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {bentoOpen && (
        <BentoDashboard
          snapshot={snapshot}
          goals={goals}
          onToggleGoal={handleToggleGoal}
          dueQueue={dueQueue}
          onReviewDue={handleReviewDue}
          onDropMockFile={handleDropMockFile}
          onClose={() => setBentoOpen(false)}
          lang={lang}
        />
      )}
    </div>
  );
};
