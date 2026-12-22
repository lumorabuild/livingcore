// The island's own models, asked through Lumora Build's internal AI gateway (service binding AGENT_CORE).
//
// WHY (2026-12-23): NVIDIA's free tier refused this project's key from 2026-12-06 and the island was silent for 17 days.
// Since then Kevin speaks through Claude and Jenny through Qwen. These calls cost money, so there is a hard budget:
//   • ISLAND_DAILY_USD (wrangler.jsonc) is the most one UTC day may cost, and it is spread over the day (allowedNow):
//     the old token budget was gone after seven hours and the island stood still for the other seventeen.
//   • The gateway answers "resting" when the capacity it can spare is used up. Then the island rests too.
// A rest is not a failure: no scene closes and no job is dropped because of it (IslandRest, caught in world/tick.ts).
//
// The gateway answers with exactly the model asked for or with an error, never with another one: two agents quietly
// on one model is what ruined the talking era (src/world/eras.ts).

import type { NvidiaChatMessage, NvidiaChatResult, NvidiaModelInfo } from './nvidia';

export interface GatewayModel extends NvidiaModelInfo {
  /** List price in dollars per million tokens (2026-12-23), what the daily budget counts. */
  price: { input: number; output: number };
}

export const GATEWAY_MODELS = {
  'claude-haiku': {
    id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', family: 'anthropic', goodTemp: 0.85, maxTokens: 1024, status: 'ok',
    price: { input: 0.1, output: 0.5 },
    notes: 'Kevin, the narrator and the chapter since 2026-12-23.',
  },
  'qwen-flash': {
    id: 'qwen3.6-flash', label: 'Qwen 3.6 Flash', family: 'qwen', goodTemp: 0.85, maxTokens: 1024, status: 'ok',
    price: { input: 0.25, output: 1.5 },
    notes: 'Jenny since 2026-12-23.',
  },
  'deepseek-flash': {
    id: 'deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash', family: 'deepseek', goodTemp: 0.8, maxTokens: 1024, status: 'ok',
    price: { input: 0.25, output: 1.5 },
    notes: "Behind Claude for Kevin and the narrator, never for Jenny, so the two never share a model. Priced like Qwen here: its own list price was not checked.",
  },
} satisfies Record<string, GatewayModel>;

export const isGatewayModel = (m: NvidiaModelInfo): m is GatewayModel => 'price' in m;

/** Thrown out of a model call when the island must rest; runTick stops there and tries again later. */
export class IslandRest extends Error {}

/** The share of the day's dollars that may be spent by now: the day's own share, plus a little to start on. */
export function allowedNow(capUsd: number, nowMs: number): number {
  const dayShare = (nowMs % 86_400_000) / 86_400_000;
  return capUsd * Math.min(1, dayShare + 0.04);
}

export function costUsd(model: GatewayModel, promptTokens: number, completionTokens: number): number {
  return (promptTokens * model.price.input + completionTokens * model.price.output) / 1_000_000;
}

let binding: Fetcher | null = null;
let unsaved = 0;

/** Module state for the same reason as setCallDeadline in nvidia.ts: the locked tick is the only caller. */
export function setGateway(fetcher: Fetcher | null): void {
  binding = fetcher;
}

/** Dollars spent since the last call to this: the tick writes them down after every step. */
export function takeSpend(): number {
  const usd = unsaved;
  unsaved = 0;
  return usd;
}

export async function gatewayChat(
  model: GatewayModel,
  req: { messages: NvidiaChatMessage[]; maxTokens?: number; temperature?: number },
  timeoutMs: number,
): Promise<NvidiaChatResult> {
  const failed = (error: string, status: number): NvidiaChatResult => ({ ok: false, text: '', finishReason: 'error', totalTokens: 0, error, status });
  if (!binding) return failed('the AI gateway is not bound', 0);
  try {
    const res = await binding.fetch('https://agent-core.internal/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exact_model: model.id, messages: req.messages, max_tokens: req.maxTokens ?? 1024, temperature: req.temperature,
        category: 'livingcore', purpose: 'island',
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data: any = await res.json().catch(() => ({}));
    if (res.status === 503 && data?.resting === true) throw new IslandRest(String(data.error || 'resting').slice(0, 200));
    if (!res.ok) return failed(`HTTP ${res.status}: ${String(data?.error || '').slice(0, 200)}`, res.status);
    const prompt = Number(data?.usage?.prompt_tokens) || 0;
    const completion = Number(data?.usage?.completion_tokens) || 0;
    unsaved += costUsd(model, prompt, completion);
    const text = typeof data?.content === 'string' ? data.content.trim() : '';
    if (!text) return failed('empty content', 200);
    return { ok: true, text, finishReason: 'stop', totalTokens: prompt + completion, status: 200 };
  } catch (err) {
    if (err instanceof IslandRest) throw err;
    // A call that never answered may still be billed: count its prompt, about 3.5 characters a token.
    unsaved += costUsd(model, req.messages.reduce((n, m) => n + m.content.length, 0) / 3.5, 0);
    return failed(String(err).slice(0, 200), 0);
  }
}
