import {
  ItemView,
  Plugin,
  TFile,
  WorkspaceLeaf,
  normalizePath,
} from 'obsidian';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createDemoVaultSnapshot } from '../src/core/demoVault';
import { buildVaultSnapshot, parseMarkdownNote } from '../src/core/vaultIndexer';
import type { GraphNode, RawNoteInput, VaultSnapshot } from '../src/core/types';
import { SynapseCosmosApp } from '../src/ui/SynapseCosmosApp';

export const SYNAPSE_COSMOS_VIEW_TYPE = 'synapse-cosmos-view';

async function collectVaultSnapshot(plugin: SynapseCosmosPlugin): Promise<VaultSnapshot> {
  const files = plugin.app.vault.getMarkdownFiles();
  const demo = createDemoVaultSnapshot();

  if (files.length === 0) {
    return demo;
  }

  const rawNotes: RawNoteInput[] = [];
  for (const file of files) {
    const content = await plugin.app.vault.cachedRead(file);
    const parsed = parseMarkdownNote(
      file.path,
      content,
      new Date(file.stat.mtime).toISOString().slice(0, 10),
    );
    rawNotes.push(parsed);
  }

  return buildVaultSnapshot(rawNotes, {
    vaultName: plugin.app.vault.getName(),
    departments: demo.departments,
  });
}

class SynapseCosmosView extends ItemView {
  private plugin: SynapseCosmosPlugin;
  private root: Root | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: SynapseCosmosPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return SYNAPSE_COSMOS_VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'SYNAPSE Cosmos';
  }

  getIcon(): string {
    return 'orbit';
  }

  async onOpen(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass('synapse-cosmos-host');

    const snapshot = await collectVaultSnapshot(this.plugin);
    this.root = createRoot(container);
    this.root.render(
      React.createElement(SynapseCosmosApp, {
        initialSnapshot: snapshot,
        defaultPreset: 'clair-light',
        defaultViewMode: 'agents',
        onOpenNoteInObsidian: (note: GraphNode) => {
          const file = this.app.vault.getAbstractFileByPath(note.path);
          if (file instanceof TFile) {
            void this.app.workspace.getLeaf(false).openFile(file);
          }
        },
        onCaptureToInbox: (text: string) => {
          void this.captureNoteToInbox(text);
        },
      }),
    );
  }

  private async captureNoteToInbox(text: string): Promise<void> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const folder = normalizePath('00_Inbox');
    if (!this.app.vault.getAbstractFileByPath(folder)) {
      await this.app.vault.createFolder(folder);
    }
    const targetPath = normalizePath(`${folder}/capture-${stamp}.md`);
    const body = `---\ncluster: 00_Inbox\nstatus: seed\ntags: [inbox, cosmos]\n---\n\n# ${text.slice(0, 60)}\n\n${text}\n`;
    await this.app.vault.create(targetPath, body);
  }

  async onClose(): Promise<void> {
    this.root?.unmount();
    this.root = null;
  }
}

export default class SynapseCosmosPlugin extends Plugin {
  async onload(): Promise<void> {
    this.registerView(
      SYNAPSE_COSMOS_VIEW_TYPE,
      (leaf) => new SynapseCosmosView(leaf, this),
    );

    this.addRibbonIcon('orbit', 'Open SYNAPSE Cosmos', () => {
      void this.activateView();
    });

    this.addCommand({
      id: 'open-synapse-cosmos',
      name: 'Open Planetary & Agents Orbit View',
      callback: () => {
        void this.activateView();
      },
    });

    this.app.workspace.onLayoutReady(() => {
      if (this.app.workspace.getLeavesOfType(SYNAPSE_COSMOS_VIEW_TYPE).length === 0) {
        void this.activateView();
      }
    });
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(SYNAPSE_COSMOS_VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({
        type: SYNAPSE_COSMOS_VIEW_TYPE,
        active: true,
      });
    }
    await workspace.revealLeaf(leaf);
  }

  onunload(): void {
    this.app.workspace.detachLeavesOfType(SYNAPSE_COSMOS_VIEW_TYPE);
  }
}
