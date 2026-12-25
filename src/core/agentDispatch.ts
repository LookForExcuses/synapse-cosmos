import type { AgentDepartment, AgentNode } from './types';

export interface AgentMatch {
  department: AgentDepartment;
  agent: AgentNode;
}

const KEYWORD_RULES: { pattern: RegExp; agentNamePart: string }[] = [
  { pattern: /hermes|wiki|синтез/i, agentNamePart: 'hermes compiler' },
  { pattern: /codex|ts|three|билд/i, agentNamePart: 'codex builder' },
  { pattern: /claude|arch|архитект/i, agentNamePart: 'claude architect' },
  { pattern: /ailab|watchdog|сервер/i, agentNamePart: 'ailab watchdog' },
  { pattern: /reels|видео|ролик/i, agentNamePart: 'reels director' },
  { pattern: /synapse|пост|контент/i, agentNamePart: 'synapse editor' },
  { pattern: /yt|youtube|shorts/i, agentNamePart: 'yt publisher' },
  { pattern: /gate|tg|телеграм|бот/i, agentNamePart: 'gate bot' },
  { pattern: /lead|квалиф|заявк/i, agentNamePart: 'lead qualifier' },
  { pattern: /zakupki|тендер|фз/i, agentNamePart: 'zakupki radar' },
  { pattern: /doc|pdf|extract/i, agentNamePart: 'doc extractor' },
  { pattern: /feynman|graph|link|разбор/i, agentNamePart: 'graph linker' },
  { pattern: /risk|sentinel|defi|крипт/i, agentNamePart: 'risk sentinel' },
];

/**
 * Matches a command prompt (e.g. `@hermes синтез`) to the corresponding
 * agent node across departments, falling back to `fallbackAgentId` or first active agent.
 */
export function findTargetAgent(
  departments: AgentDepartment[],
  prompt: string,
  fallbackAgentId?: string | null,
): AgentMatch | null {
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(prompt)) {
      for (const dept of departments) {
        const match = dept.agents.find((a) =>
          a.name.toLowerCase().includes(rule.agentNamePart),
        );
        if (match) return { department: dept, agent: match };
      }
    }
  }

  if (fallbackAgentId) {
    for (const dept of departments) {
      const match = dept.agents.find((a) => a.id === fallbackAgentId);
      if (match) return { department: dept, agent: match };
    }
  }

  for (const dept of departments) {
    const active = dept.agents.find((a) => a.status === 'active');
    if (active) return { department: dept, agent: active };
  }

  const firstDept = departments[0];
  const firstAgent = firstDept?.agents[0];
  return firstDept && firstAgent ? { department: firstDept, agent: firstAgent } : null;
}

/**
 * Returns an updated department list with the targeted agent promoted to `active`
 * and its `lastTask` updated to reflect the latest command.
 */
export function dispatchAgentTask(
  departments: AgentDepartment[],
  agentId: string,
  taskText: string,
): AgentDepartment[] {
  return departments.map((dept) => {
    if (!dept.agents.some((a) => a.id === agentId)) return dept;
    return {
      ...dept,
      agents: dept.agents.map((a) =>
        a.id === agentId
          ? { ...a, status: 'active', lastTask: taskText.slice(0, 72) }
          : a,
      ),
    };
  });
}
