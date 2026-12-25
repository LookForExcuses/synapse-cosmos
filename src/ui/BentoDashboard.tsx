import React, { useState } from 'react';
import { CheckCircle2, FileUp, Inbox, Sparkles, X } from 'lucide-react';
import type { GoalItem, GraphNode, UiLanguage, VaultSnapshot } from '../core/types';
import { UI_COPY } from './i18n';

interface BentoDashboardProps {
  snapshot: VaultSnapshot;
  goals: GoalItem[];
  onToggleGoal: (id: string) => void;
  dueQueue: GraphNode[];
  onReviewDue: (noteId: string, difficulty: 'good' | 'hard') => void;
  onDropMockFile: (fileName: string) => void;
  onClose: () => void;
  lang: UiLanguage;
}

export const BentoDashboard: React.FC<BentoDashboardProps> = ({
  snapshot,
  goals,
  onToggleGoal,
  dueQueue,
  onReviewDue,
  onDropMockFile,
  onClose,
  lang,
}) => {
  const copy = UI_COPY[lang];
  const [dragOver, setDragOver] = useState(false);
  const currentDue = dueQueue[0];

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onDropMockFile(file.name);
    }
  };

  return (
    <div className="sc-bento-backdrop" data-testid="bento-dashboard">
      <div className="sc-bento-modal">
        <div className="sc-bento-header">
          <div>
            <div className="sc-brand-eyebrow">FLOW STATE · DASHBOARD</div>
            <h2 className="sc-bento-title">{snapshot.vaultName}</h2>
          </div>
          <button type="button" className="sc-icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="sc-bento-grid">
          {/* Card 1: Telemetry Summary */}
          <div className="sc-bento-card sc-bento-card--metrics">
            <div className="sc-metric-block">
              <div className="sc-metric-num sc-mono">{snapshot.notes.length}</div>
              <div className="sc-metric-label">{copy.notesUnit}</div>
            </div>
            <div className="sc-metric-block">
              <div className="sc-metric-num sc-mono">{snapshot.edges.length}</div>
              <div className="sc-metric-label">{copy.linksUnit}</div>
            </div>
            <div className="sc-metric-block">
              <div className="sc-metric-num sc-mono">{snapshot.clusters.length}</div>
              <div className="sc-metric-label">{copy.clustersUnit}</div>
            </div>
            <div className="sc-metric-block">
              <div className="sc-metric-num sc-mono">{snapshot.inboxCount}</div>
              <div className="sc-metric-label">{copy.inboxTitle}</div>
            </div>
          </div>

          {/* Card 2: Goals Today */}
          <div className="sc-bento-card">
            <div className="sc-card-head">
              <CheckCircle2 size={14} />
              <span>{copy.goals}</span>
            </div>
            <div className="sc-goals-list">
              {goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`sc-goal-item ${g.done ? 'is-done' : ''}`}
                  onClick={() => onToggleGoal(g.id)}
                >
                  <span className="sc-goal-check">{g.done ? '✓' : ''}</span>
                  <span>{g.text}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Card 3: Active Recall Queue */}
          <div className="sc-bento-card">
            <div className="sc-card-head">
              <Sparkles size={14} />
              <span>
                {copy.dueCardsTitle} ({dueQueue.length})
              </span>
            </div>
            {currentDue ? (
              <div className="sc-due-box">
                <div className="sc-due-cluster">{currentDue.clusterId}</div>
                <div className="sc-due-title">{currentDue.title}</div>
                <p className="sc-due-excerpt">{currentDue.excerpt}</p>
                <div className="sc-due-actions">
                  <button
                    type="button"
                    className="sc-action-btn"
                    onClick={() => onReviewDue(currentDue.id, 'good')}
                  >
                    {copy.goodBtn}
                  </button>
                  <button
                    type="button"
                    className="sc-pill"
                    onClick={() => onReviewDue(currentDue.id, 'hard')}
                  >
                    {copy.hardBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="sc-empty-state">{copy.emptyDue}</div>
            )}
          </div>

          {/* Card 4: Drop It In (Ingestion) */}
          <div
            className={`sc-bento-card sc-drop-zone ${dragOver ? 'is-dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <FileUp size={22} />
            <div className="sc-drop-title">{copy.dropZoneTitle}</div>
            <div className="sc-drop-hint">{copy.dropZoneHint}</div>
            <button
              type="button"
              className="sc-pill"
              onClick={() => onDropMockFile('Architecture_Brief_2026.pdf')}
            >
              <Inbox size={13} />
              <span>Demo PDF Capture</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
