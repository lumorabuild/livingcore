// ─────────────────────────────────────────────────────────────────────────────
// MODEL CHAINS FOR THE ISLAND ERA.
//
// Kevin and Jenny run on DIFFERENT MODEL FAMILIES and share no model at all, not
// even a last resort: that is what stops one outage turning them into the same
// voice. That monoculture is exactly what happened in the talking era from
// 2026-07-27 (src/world/eras.ts and the baseline table there). If Jenny's model is
// down she is silent; Kevin's never answers for her.
//
// Until 2026-12-06 these were NVIDIA's free models (src/core/nvidia.ts); since
// 2026-12-22 they are the ones in src/core/gateway.ts. Every turn records the
// model that really spoke.
// ─────────────────────────────────────────────────────────────────────────────

import type { AgentId } from './types';
import type { NvidiaModelInfo } from '../core/nvidia';
import { GATEWAY_MODELS } from '../core/gateway';
import { BIOGRAPHIES } from './bio';

function chain(...keys: (keyof typeof GATEWAY_MODELS)[]): NvidiaModelInfo[] {
  return keys.map((k) => GATEWAY_MODELS[k]);
}

/** Kevin speaks. */
export const KEVIN_CHAIN: NvidiaModelInfo[] = chain('claude-haiku', 'deepseek-flash');

/** Jenny speaks. */
export const JENNY_CHAIN: NvidiaModelInfo[] = chain('qwen-flash');

/** The narrator's transition/morning-setup calls: clean JSON at the lowest price. */
export const NARRATOR_CHAIN: NvidiaModelInfo[] = chain('claude-haiku', 'deepseek-flash');

/** The end-of-day chapter, one call a day. */
export const CHAPTER_CHAIN: NvidiaModelInfo[] = chain('claude-haiku', 'deepseek-flash');

/** Which chain an agent speaks/plans/reflects on. */
export function chainFor(agent: AgentId): NvidiaModelInfo[] {
  return agent === 'kevin' ? KEVIN_CHAIN : JENNY_CHAIN;
}

/**
 * One place meta/UI can read "who is who" without importing bio.ts + this file
 * separately. Deliberately NOT called AGENTS (that name belonged to the old
 * talking-era engine in src/core/ai_dialogue.ts, now deleted — a stray old
 * import resolving to this instead would be a confusing near-miss, not a
 * compile error, so the name is different on purpose).
 */
export interface AgentMeta {
  name: string;
  color: string;
  emoji: string;
  chain: NvidiaModelInfo[];
}

export const ISLAND_AGENTS: Record<AgentId, AgentMeta> = {
  kevin: { name: BIOGRAPHIES.kevin.name, color: BIOGRAPHIES.kevin.color, emoji: BIOGRAPHIES.kevin.emoji, chain: KEVIN_CHAIN },
  jenny: { name: BIOGRAPHIES.jenny.name, color: BIOGRAPHIES.jenny.color, emoji: BIOGRAPHIES.jenny.emoji, chain: JENNY_CHAIN },
};
