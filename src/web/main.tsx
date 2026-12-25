import React from 'react';
import { createRoot } from 'react-dom/client';
import { createDemoVaultSnapshot } from '../core/demoVault';
import type { VaultSnapshot } from '../core/types';
import { SynapseCosmosApp } from '../ui/SynapseCosmosApp';
import '../ui/cosmos.css';

async function bootstrap() {
  let snapshot: VaultSnapshot = createDemoVaultSnapshot();

  // If a real vault export JSON is staged at /vault-snapshot.json, load it seamlessly.
  try {
    const res = await fetch('/vault-snapshot.json');
    if (res.ok) {
      const data = (await res.json()) as VaultSnapshot;
      if (data && Array.isArray(data.notes) && data.notes.length > 0) {
        snapshot = data;
      }
    }
  } catch {
    // Fallback to built-in demo vault snapshot.
  }

  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  createRoot(rootEl).render(
    <React.StrictMode>
      <SynapseCosmosApp initialSnapshot={snapshot} />
    </React.StrictMode>,
  );
}

void bootstrap();
