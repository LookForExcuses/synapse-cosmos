import React from 'react';
import {
  Cpu,
  FolderTree,
  HardDrive,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type {
  AgentNode,
  ClusterStats,
  GraphNode,
  GraphViewMode,
  UiLanguage,
  VaultSnapshot,
} from '../core/types';
import { UI_COPY } from './i18n';

interface TelemetrySidebarProps {
  snapshot: VaultSnapshot;
  viewMode: GraphViewMode;
  collapsed: boolean;
  onToggleCollapse: () => void;
  selectedClusterId: string | null;
  onSelectCluster: (clusterId: string | null) => void;
  selectedDepartmentId?: string | null;
  onSelectDepartment?: (departmentId: string | null) => void;
  selectedNode?: GraphNode | null;
  selectedAgent?: AgentNode | null;
  onOpenNote?: (note: GraphNode) => void;
  lang: UiLanguage;
}

export const TelemetrySidebar: React.FC<TelemetrySidebarProps> = ({
  snapshot,
  viewMode,
  collapsed,
  onToggleCollapse,
  selectedClusterId,
  onSelectCluster,
  selectedDepartmentId = null,
  onSelectDepartment,
  lang,
}) => {
  const copy = UI_COPY[lang];
  const activeCluster: ClusterStats | undefined = snapshot.clusters.find(
    (c) => c.id === selectedClusterId,
  );

  return (
    <>
      {collapsed && (
        <button
          type="button"
          className="sc-sidebar-toggle"
          onClick={onToggleCollapse}
          title={lang === 'ru' ? 'Развернуть лист' : 'Unfold sheet'}
        >
          <PanelLeftOpen size={14} />
          <span className="sc-mono">{lang === 'ru' ? 'Лист' : 'Unfold'}</span>
        </button>
      )}

      <aside
        className={`sc-sidebar ${collapsed ? 'is-folded' : ''}`}
        data-testid="telemetry-sidebar"
        aria-hidden={collapsed}
      >
        <div className="sc-sidebar-crease" aria-hidden="true" />

        <div className="sc-sidebar-head">
          <div>
            <div className="sc-brand-eyebrow sc-mono">SYNAPSE // ATELIER</div>
            <div className="sc-vault-name sc-serif">{snapshot.vaultName}</div>
          </div>
          <button
            type="button"
            className="sc-fold-btn sc-mono"
            onClick={onToggleCollapse}
            title={lang === 'ru' ? 'Сложить лист' : 'Fold sheet'}
          >
            <PanelLeftClose size={13} />
            <span>{lang === 'ru' ? 'Fold' : 'Fold'}</span>
          </button>
        </div>

        {viewMode === 'agents' ? (
          <div className="sc-sidebar-section">
            <div className="sc-section-title">
              <Orbit size={11} />
              <span>{copy.departmentsTitle}</span>
            </div>
            <div className="sc-cluster-list">
              {snapshot.departments.map((dept) => {
                const activeCount = dept.agents.filter((a) => a.status === 'active').length;
                const isActive = selectedDepartmentId === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    className={`sc-cluster-row ${isActive ? 'is-active' : ''}`}
                    onClick={() => onSelectDepartment?.(isActive ? null : dept.id)}
                  >
                    <span
                      className="sc-orbit-dot"
                      style={{ backgroundColor: dept.color }}
                    />
                    <span className="sc-cluster-name">{dept.label}</span>
                    <span className="sc-cluster-count sc-mono">
                      {activeCount}/{dept.agents.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="sc-sidebar-section">
            <div className="sc-section-title">
              <FolderTree size={11} />
              <span>{copy.clustersTitle}</span>
            </div>
            <div className="sc-cluster-list">
              {snapshot.clusters.map((cluster) => (
                <button
                  key={cluster.id}
                  type="button"
                  className={`sc-cluster-row ${
                    activeCluster?.id === cluster.id ? 'is-active' : ''
                  }`}
                  onClick={() =>
                    onSelectCluster(
                      selectedClusterId === cluster.id ? null : cluster.id,
                    )
                  }
                >
                  <span
                    className="sc-orbit-dot"
                    style={{ backgroundColor: cluster.color }}
                  />
                  <span className="sc-cluster-name">{cluster.label}</span>
                  <span className="sc-cluster-count sc-mono">{cluster.noteCount}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sc-sidebar-section">
          <div className="sc-section-title">
            <HardDrive size={11} />
            <span>{copy.devicesTitle}</span>
          </div>
          <div className="sc-device-list">
            {snapshot.telemetry.devices.map((dev) => (
              <div key={dev.name} className="sc-device-row">
                <span className="sc-status-dot" />
                <div className="sc-device-text">
                  <div className="sc-device-name">{dev.name}</div>
                  <div className="sc-device-detail">{dev.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="sc-sidebar-section">
          <div className="sc-section-title">
            <Cpu size={11} />
            <span>{copy.modelsTitle}</span>
          </div>
          <div className="sc-model-list">
            {snapshot.telemetry.models.map((m) => (
              <div key={m.name} className="sc-model-row">
                <div className="sc-model-top">
                  <span>{m.name}</span>
                  <span className="sc-mono sc-model-pct">{m.usagePct}%</span>
                </div>
                <div className="sc-model-bar">
                  <div
                    className="sc-model-fill"
                    style={{ width: `${m.usagePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
};
