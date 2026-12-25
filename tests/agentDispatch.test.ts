import { describe, expect, it } from 'vitest';
import { dispatchAgentTask, findTargetAgent } from '../src/core/agentDispatch';
import { createDemoVaultSnapshot } from '../src/core/demoVault';

describe('findTargetAgent & dispatchAgentTask', () => {
  it('routes @hermes commands to Hermes Compiler and activates it cleanly', () => {
    const snap = createDemoVaultSnapshot();
    const match = findTargetAgent(snap.departments, '@hermes синтез новых заметок');
    expect(match).not.toBeNull();
    expect(match!.agent.name).toBe('Hermes Compiler');

    const updated = dispatchAgentTask(
      snap.departments,
      match!.agent.id,
      'Синтез: Local LLM architecture',
    );
    const updatedDept = updated.find((d) => d.id === match!.department.id)!;
    const updatedAgent = updatedDept.agents.find((a) => a.id === match!.agent.id)!;
    expect(updatedAgent.status).toBe('active');
    expect(updatedAgent.lastTask).toBe('Синтез: Local LLM architecture');
  });

  it('falls back to explicitly selected agent when no keyword matches', () => {
    const snap = createDemoVaultSnapshot();
    const targetDept = snap.departments[2]!;
    const idleAgent = targetDept.agents.find((a) => a.status === 'idle') ?? targetDept.agents[0]!;
    const match = findTargetAgent(snap.departments, 'Проверь статус контура', idleAgent.id);

    expect(match).not.toBeNull();
    expect(match!.agent.id).toBe(idleAgent.id);
  });
});
