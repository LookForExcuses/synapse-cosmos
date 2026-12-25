import { describe, expect, it } from 'vitest';
import { createDemoVaultSnapshot } from '../src/core/demoVault';
import {
  getConnectedNotes,
  isLabelVisibleAtZoom,
  searchCosmosTargets,
} from '../src/core/vaultSearch';

describe('searchCosmosTargets', () => {
  it('finds matching notes, agents, and clusters across the vault', () => {
    const snap = createDemoVaultSnapshot();
    const agentMatches = searchCosmosTargets(snap, 'Hermes');
    expect(agentMatches.some((m) => m.kind === 'agent' && m.title === 'Hermes Compiler')).toBe(true);

    const wikiMatches = searchCosmosTargets(snap, '/find BarBell');
    expect(wikiMatches.some((m) => m.kind === 'note' && /Barbell/i.test(m.title))).toBe(true);
  });
});

describe('getConnectedNotes', () => {
  it('resolves 1-hop neighbor notes cleanly without self-loops', () => {
    const snap = createDemoVaultSnapshot();
    const hub = snap.notes.find((n) => n.degree > 0)!;
    const neighbors = getConnectedNotes(snap, hub.id);

    expect(neighbors.length).toBeGreaterThan(0);
    expect(neighbors.every((n) => n.id !== hub.id)).toBe(true);
  });
});

describe('isLabelVisibleAtZoom (Semantic LOD)', () => {
  it('hides peripheral agent labels in far macro view unless focused', () => {
    expect(
      isLabelVisibleAtZoom({
        kind: 'agent',
        zoomPreset: 'far',
        viewMode: 'agents',
        isFocusedBranch: false,
        isActiveAgent: true,
      }),
    ).toBe(false);

    expect(
      isLabelVisibleAtZoom({
        kind: 'agent',
        zoomPreset: 'far',
        viewMode: 'agents',
        isFocusedBranch: true,
        isActiveAgent: false,
      }),
    ).toBe(true);

    expect(
      isLabelVisibleAtZoom({
        kind: 'agent',
        zoomPreset: 'mid',
        viewMode: 'agents',
        isFocusedBranch: false,
        isActiveAgent: true,
      }),
    ).toBe(true);
  });
});
