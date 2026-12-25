import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { searchCosmosTargets, type CosmosSearchMatch } from '../core/vaultSearch';
import type { UiLanguage, VaultSnapshot } from '../core/types';
import { UI_COPY } from './i18n';

interface SearchPaletteModalProps {
  snapshot: VaultSnapshot;
  lang: UiLanguage;
  onSelectMatch: (match: CosmosSearchMatch) => void;
  onClose: () => void;
}

export const SearchPaletteModal: React.FC<SearchPaletteModalProps> = ({
  snapshot,
  lang,
  onSelectMatch,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const copy = UI_COPY[lang];

  const matches = useMemo(
    () => searchCosmosTargets(snapshot, query, 9),
    [snapshot, query],
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (matches.length ? (i + 1) % matches.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) =>
        matches.length ? (i - 1 + matches.length) % matches.length : 0,
      );
    } else if (e.key === 'Enter' && matches[activeIdx]) {
      e.preventDefault();
      onSelectMatch(matches[activeIdx]!);
      onClose();
    }
  };

  return (
    <div
      className="sc-search-backdrop"
      data-testid="search-palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sc-search-modal" onKeyDown={handleKeyDown}>
        <div className="sc-search-input-row">
          <Search size={15} className="sc-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="sc-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
          />
          <button
            type="button"
            className="sc-icon-btn"
            onClick={onClose}
            aria-label={copy.close}
          >
            <X size={14} />
          </button>
        </div>

        <div className="sc-search-results">
          {matches.map((match, idx) => (
            <button
              key={`${match.kind}-${match.id}`}
              type="button"
              className={`sc-search-row ${idx === activeIdx ? 'is-selected' : ''}`}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => {
                onSelectMatch(match);
                onClose();
              }}
            >
              <span
                className="sc-orbit-dot"
                style={{ backgroundColor: match.accent }}
              />
              <span className="sc-search-kind sc-mono">{match.kind}</span>
              <span className="sc-search-main">
                <span className="sc-search-title">{match.title}</span>
                <span className="sc-search-sub sc-mono">{match.subtitle}</span>
              </span>
              {idx === activeIdx && (
                <CornerDownLeft size={12} className="sc-search-enter" />
              )}
            </button>
          ))}

          {matches.length === 0 && (
            <div className="sc-search-empty">
              {lang === 'ru' ? 'Ничего не найдено' : 'No matching nodes or agents'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
