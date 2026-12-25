import React, { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import type { UiLanguage } from '../core/types';
import { UI_COPY } from './i18n';

interface AiLotusDockProps {
  activeAgentLabel: string;
  lang: UiLanguage;
  onOpenSearch?: () => void;
  onCapturePrompt: (text: string) => void;
}

const QUICK_CHIPS_RU = ['@hermes синтез', '/orbit фокус', '/feynman разбор'];
const QUICK_CHIPS_EN = ['@hermes synthesize', '/orbit focus', '/feynman review'];

export const AiLotusDock: React.FC<AiLotusDockProps> = ({
  activeAgentLabel,
  lang,
  onOpenSearch,
  onCapturePrompt,
}) => {
  const [prompt, setPrompt] = useState('');
  const [focused, setFocused] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const copy = UI_COPY[lang];
  const chips = lang === 'ru' ? QUICK_CHIPS_RU : QUICK_CHIPS_EN;

  const submitCommand = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    onCapturePrompt(trimmed);
    setPrompt('');
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 650);
    setLastFeedback(
      lang === 'ru'
        ? `Передано в 00_Inbox · ${trimmed.slice(0, 38)}`
        : `Dispatched to 00_Inbox · ${trimmed.slice(0, 38)}`,
    );
    window.setTimeout(() => setLastFeedback(null), 3400);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCommand(prompt);
  };

  return (
    <div
      className={`sc-ai-dock-wrap ${focused ? 'is-focused' : ''} ${
        pulsing ? 'is-pulsing' : ''
      }`}
      data-testid="ai-lotus-dock"
    >
      {lastFeedback && (
        <div className="sc-dock-toast" role="status">
          <svg
            className="sc-toast-microviz"
            width="20"
            height="16"
            viewBox="0 0 20 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3 13V4.5C3 3.67 3.67 3 4.5 3H10.5C11.6 3 12.5 3.9 12.5 5V9.5C12.5 10.6 13.4 11.5 14.5 11.5H17"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              className="sc-microviz-path"
            />
            <circle cx="3" cy="13" r="2" fill="currentColor" />
            <circle cx="17" cy="11.5" r="2.2" className="sc-microviz-dot" />
          </svg>
          <span>{lastFeedback}</span>
        </div>
      )}

      {focused && (
        <div className="sc-dock-chips" role="group" aria-label="Quick agent commands">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              className="sc-chip-btn sc-mono"
              onMouseDown={(e) => {
                e.preventDefault();
                setPrompt((prev) => (prev ? `${prev} ${chip}` : `${chip} `));
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <form className="sc-ai-dock" onSubmit={handleSubmit}>
        <div className="sc-border-beam" aria-hidden="true" />
        <div className="sc-orb-mini" aria-hidden="true">
          <div className="sc-orb-mini-core" />
        </div>
        <span className="sc-dock-agent sc-mono">{activeAgentLabel}</span>
        <input
          type="text"
          className="sc-dock-input"
          value={prompt}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '/') {
              setPrompt('');
              onOpenSearch?.();
              return;
            }
            setPrompt(val);
          }}
          placeholder={copy.askPlaceholder}
        />
        <button
          type="submit"
          className="sc-dock-submit"
          aria-label={copy.captureBtn}
          disabled={!prompt.trim()}
        >
          <span>{copy.captureBtn}</span>
          <ArrowUp size={13} />
        </button>
      </form>
    </div>
  );
};
