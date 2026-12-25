import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Globe,
  LayoutGrid,
  Orbit,
  Palette,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Waypoints,
} from 'lucide-react';
import { THEME_PRESETS, THEME_PRESET_ORDER } from '../core/presets';
import type {
  GraphViewMode,
  ThemePresetId,
  UiLanguage,
  ZoomPreset,
} from '../core/types';
import { UI_COPY } from './i18n';

interface HudBarProps {
  zoomPreset: ZoomPreset;
  onChangeZoom: (z: ZoomPreset) => void;
  dueCount: number;
  goalsDone: number;
  goalsTotal: number;
  viewMode: GraphViewMode;
  onChangeViewMode: (m: GraphViewMode) => void;
  showAllLinks: boolean;
  onToggleAllLinks: () => void;
  autoOrbit: boolean;
  onToggleAutoOrbit: () => void;
  bentoOpen: boolean;
  onToggleBento: () => void;
  onOpenSearch: () => void;
  zenMode: boolean;
  onToggleZen: () => void;
  presetId: ThemePresetId;
  onSelectPreset: (id: ThemePresetId) => void;
  lang: UiLanguage;
  onToggleLang: () => void;
}

const FocusTimer: React.FC = React.memo(() => {
  const [secondsElapsed, setSecondsElapsed] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setSecondsElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hrs = Math.floor(secondsElapsed / 3600);
  const mins = Math.floor((secondsElapsed % 3600) / 60);
  const secs = secondsElapsed % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return <span className="sc-timer-chip sc-mono">{`${hrs}:${pad(mins)}:${pad(secs)}`}</span>;
});

export const HudBar: React.FC<HudBarProps> = ({
  zoomPreset,
  onChangeZoom,
  dueCount,
  goalsDone,
  goalsTotal,
  viewMode,
  onChangeViewMode,
  showAllLinks,
  onToggleAllLinks,
  autoOrbit,
  onToggleAutoOrbit,
  bentoOpen,
  onToggleBento,
  onOpenSearch,
  zenMode,
  onToggleZen,
  presetId,
  onSelectPreset,
  lang,
  onToggleLang,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const rightGroupRef = useRef<HTMLDivElement | null>(null);
  const copy = UI_COPY[lang];

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rightGroupRef.current && !rightGroupRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  if (zenMode) {
    return (
      <div className="sc-zen-floating">
        <button
          type="button"
          className="sc-pill sc-pill--ghost"
          onClick={onToggleZen}
          title={copy.showUi}
        >
          <Eye size={14} />
          <span>{copy.showUi}</span>
        </button>
      </div>
    );
  }

  return (
    <header className="sc-hud-bar" data-testid="hud-bar">
      {/* Left: Semantic Zoom LOD + Compact Flow Status */}
      <div className="sc-hud-group">
        <div className="sc-zoom-switch" role="group" aria-label="Semantic zoom">
          {(['far', 'mid', 'close'] as ZoomPreset[]).map((z) => (
            <button
              key={z}
              type="button"
              className={`sc-seg-btn ${zoomPreset === z ? 'is-active' : ''}`}
              onClick={() => onChangeZoom(z)}
            >
              {z === 'far' ? copy.zoomFar : z === 'mid' ? copy.zoomMid : copy.zoomClose}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`sc-pill ${bentoOpen ? 'is-active' : ''}`}
          onClick={onToggleBento}
          title={copy.bentoFlow}
        >
          <LayoutGrid size={13} />
          <span className="sc-mono">{dueCount}</span>
          <span className="sc-dot-accent" />
          <span className="sc-mono">
            {goalsDone}/{goalsTotal}
          </span>
        </button>

        <FocusTimer />
      </div>

      {/* Center: View Topology + Cmd+K Jump */}
      <div className="sc-hud-group sc-hud-group--center">
        <button
          type="button"
          className={`sc-mode-btn ${viewMode === 'planetary' ? 'is-active' : ''}`}
          onClick={() => onChangeViewMode('planetary')}
        >
          <Orbit size={14} />
          <span>{copy.planetary}</span>
        </button>
        <button
          type="button"
          className={`sc-mode-btn ${viewMode === 'agents' ? 'is-active' : ''}`}
          onClick={() => onChangeViewMode('agents')}
        >
          <Sparkles size={14} />
          <span>{copy.agentsOrbit}</span>
        </button>

        <span className="sc-hud-sep" aria-hidden="true" />

        <button
          type="button"
          className="sc-pill sc-search-trigger"
          onClick={onOpenSearch}
          title={`${copy.searchShortcut} (⌘K)`}
        >
          <Search size={13} />
          <span className="sc-search-label">{copy.searchShortcut}</span>
          <kbd className="sc-kbd sc-mono">⌘K</kbd>
        </button>
      </div>

      {/* Right: Overflow View Settings Popover + Zen */}
      <div className="sc-hud-group sc-hud-group--right" ref={rightGroupRef}>
        <button
          type="button"
          className={`sc-pill ${menuOpen ? 'is-active' : ''}`}
          onClick={() => setMenuOpen((v) => !v)}
          data-testid="view-menu-btn"
        >
          <SlidersHorizontal size={13} />
          <span>{copy.settingsBtn}</span>
        </button>

        <button
          type="button"
          className="sc-icon-btn"
          onClick={onToggleZen}
          title={copy.hideUi}
        >
          <EyeOff size={14} />
        </button>

        {menuOpen && (
          <div className="sc-view-popover" data-testid="view-popover">
            <button
              type="button"
              className={`sc-popover-item ${showAllLinks ? 'is-active' : ''}`}
              onClick={onToggleAllLinks}
            >
              <Waypoints size={13} />
              <span>{copy.allLinks}</span>
              <span className="sc-mono sc-pop-state">{showAllLinks ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              className={`sc-popover-item ${autoOrbit ? 'is-active' : ''}`}
              onClick={onToggleAutoOrbit}
            >
              {autoOrbit ? <Pause size={13} /> : <Play size={13} />}
              <span>{copy.cinemaLock}</span>
              <span className="sc-mono sc-pop-state">{autoOrbit ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              className="sc-popover-item"
              onClick={onToggleLang}
            >
              <Globe size={13} />
              <span>{lang === 'ru' ? 'Язык интерфейса' : 'Interface language'}</span>
              <span className="sc-mono sc-pop-state">{lang.toUpperCase()}</span>
            </button>

            <div className="sc-popover-divider" />
            <div className="sc-popover-label">
              <Palette size={11} />
              <span>{lang === 'ru' ? 'Цветовая гамма' : 'Color scheme'}</span>
            </div>
            <div className="sc-theme-grid" role="radiogroup" aria-label="Color schemes">
              {THEME_PRESET_ORDER.map((id) => {
                const item = THEME_PRESETS[id];
                const active = presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`sc-theme-option ${active ? 'is-active' : ''}`}
                    data-theme-choice={id}
                    onClick={() => onSelectPreset(id)}
                  >
                    <span
                      className="sc-theme-swatch"
                      style={{
                        background: item.bgCanvas,
                        borderColor: item.accent,
                        boxShadow: `0 0 8px ${item.accent}`,
                      }}
                    >
                      <span
                        className="sc-theme-swatch-core"
                        style={{ backgroundColor: item.accent }}
                      />
                    </span>
                    <span className="sc-theme-name">{item.label}</span>
                    {active && <Check size={12} className="sc-theme-check" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
