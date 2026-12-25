import { describe, expect, it } from 'vitest';
import { createDemoVaultSnapshot } from '../src/core/demoVault';
import { buildVaultSnapshot, parseMarkdownNote } from '../src/core/vaultIndexer';

describe('parseMarkdownNote', () => {
  it('extracts YAML frontmatter, wikilinks with aliases, and tags', () => {
    const md = `---
title: Barbell Strategy
cluster: Antifragile
tags: [mental-models, risk]
review_due: 2026-12-20
---

# Barbell Strategy

Keep core safe via [[Local-First Ownership|Local First]] and explore [[30_Wiki/concepts/Convexity#Notes]].
#engineering
`;
    const parsed = parseMarkdownNote('30_Wiki/concepts/barbell.md', md, '2026-12-24');
    expect(parsed.title).toBe('Barbell Strategy');
    expect(parsed.folder).toBe('30_Wiki/concepts');
    expect(parsed.frontmatter.cluster).toBe('Antifragile');
    expect(parsed.links).toContain('Local-First Ownership');
    expect(parsed.links).toContain('30_Wiki/concepts/Convexity');
    expect(parsed.tags).toEqual(expect.arrayContaining(['mental-models', 'risk', 'engineering']));
  });
});

describe('buildVaultSnapshot', () => {
  it('resolves cross-cluster edges, counts islands, unlinked notes, and dues', () => {
    const n1 = parseMarkdownNote(
      '30_Wiki/concepts/alpha.md',
      '---\ncluster: Core\nreview_due: 2026-12-20\n---\nLinks to [[beta]] and [[gamma]].',
    );
    const n2 = parseMarkdownNote(
      '30_Wiki/concepts/beta.md',
      '---\ncluster: Core\n---\nStandalone target.',
    );
    const n3 = parseMarkdownNote(
      '10_Projects/gamma.md',
      '---\ncluster: Projects\n---\nProject note.',
    );
    const n4 = parseMarkdownNote(
      '30_Wiki/concepts/orphan.md',
      '---\ncluster: Core\n---\nNo links here.',
    );

    const snap = buildVaultSnapshot([n1, n2, n3, n4], {
      vaultName: 'TestVault',
      referenceDate: '2026-12-24',
    });

    expect(snap.vaultName).toBe('TestVault');
    expect(snap.notes).toHaveLength(4);
    expect(snap.edges).toHaveLength(2);
    expect(snap.dueNotes.map((d) => d.title)).toEqual(['alpha']);

    const coreCluster = snap.clusters.find((c) => c.id === 'Core');
    expect(coreCluster).toBeDefined();
    expect(coreCluster!.noteCount).toBe(3);
    // alpha-beta form 1 island, orphan forms a 2nd island.
    expect(coreCluster!.islandCount).toBe(2);
    expect(coreCluster!.unlinkedCount).toBe(1);
  });
});

describe('createDemoVaultSnapshot', () => {
  it('generates rich planetary clusters and 6 agent departments', () => {
    const demo = createDemoVaultSnapshot();
    expect(demo.notes.length).toBeGreaterThan(80);
    expect(demo.edges.length).toBeGreaterThan(50);
    expect(demo.clusters.length).toBe(9);
    expect(demo.departments.length).toBe(6);
    expect(demo.dueNotes.length).toBeGreaterThan(0);
  });
});
