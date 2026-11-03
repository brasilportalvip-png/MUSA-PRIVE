/**
 * Cliente mínimo da API Gemini (Google AI Studio) via REST — sem dependências novas.
 * - Usa a mesma chave dos outros sites: variável GEMINI_API_KEY.
 * - Tenta os modelos em cascata (GEMINI_MODELS) quando um falha, está indisponível ou sem cota.
 * - Sempre pede resposta em JSON e tem tempo limite (a função da Vercel não pode travar).
 */

export class AiError extends Error {
  constructor(message: string, public code: 'DISABLED' | 'BLOCKED' | 'BAD_JSON' | 'HTTP' | 'TIMEOUT') {
    super(message);
  }
}

const DEFAULT_MODELS = 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-2.5-flash';

export function aiEnabled(): boolean {
  return !!process.env.GEMINI_API_KEY && process.env.AI_DISABLED !== 'true';
}

export function aiModels(): string[] {
  return (process.env.GEMINI_MODELS || DEFAULT_MODELS).split(',').map((s) => s.trim()).filter(Boolean);
}

type Stub = (prompt: string) => Promise<any> | any;
let stub: Stub | null = null;
/** Somente para testes: substitui a chamada real ao Gemini. */
export function setAiStub(fn: Stub | null) {
  stub = fn;
}

/** Extrai o primeiro objeto JSON de um texto (o modelo às vezes envolve em ```json). */
export function parseJsonLoose(text: string): any {
  const t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try { return JSON.parse(t.slice(a, b + 1)); } catch { /* cai no erro abaixo */ }
    }
    throw new AiError('A IA não devolveu um JSON válido.', 'BAD_JSON');
  }
}

export async function generateJson(prompt: string, opts: { timeoutMs?: number; temperature?: number; maxOutputTokens?: number } = {}): Promise<{ data: any; model: string }> {
  if (stub) return { data: await stub(prompt), model: 'stub' };
  if (!aiEnabled()) throw new AiError('IA desligada (sem GEMINI_API_KEY).', 'DISABLED');
  const key = process.env.GEMINI_API_KEY!;
  const deadline = Date.now() + (opts.timeoutMs ?? 22_000);
  let lastError: AiError = new AiError('Nenhum modelo respondeu.', 'HTTP');

  for (const model of aiModels()) {
    const left = deadline - Date.now();
    if (left < 2_000) { lastError = new AiError('Tempo esgotado.', 'TIMEOUT'); break; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), left);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: opts.temperature ?? 0.85,
            maxOutputTokens: opts.maxOutputTokens ?? 4096,
            responseMimeType: 'application/json',
          },
          safetySettings: [
            'HARM_CATEGORY_HARASSMENT',
            'HARM_CATEGORY_HATE_SPEECH',
            'HARM_CATEGORY_SEXUALLY_EXPLICIT',
            'HARM_CATEGORY_DANGEROUS_CONTENT',
          ].map((category) => ({ category, threshold: 'BLOCK_ONLY_HIGH' })),
        }),
      });
      const body: any = await r.json().catch(() => ({}));
      if (!r.ok) {
        lastError = new AiError(`Modelo ${model}: HTTP ${r.status} ${body?.error?.message || ''}`.trim(), 'HTTP');
        continue; // 404 (modelo inexistente), 429 (cota) ou 5xx: tenta o próximo
      }
      const cand = body?.candidates?.[0];
      if (!cand || cand.finishReason === 'SAFETY' || body?.promptFeedback?.blockReason) {
        lastError = new AiError(`Modelo ${model} recusou o conteúdo.`, 'BLOCKED');
        continue;
      }
      const text = (cand.content?.parts || []).map((p: any) => p.text || '').join('');
      return { data: parseJsonLoose(text), model };
    } catch (e: any) {
      lastError = e instanceof AiError ? e : new AiError(e?.name === 'AbortError' ? 'Tempo esgotado.' : String(e?.message || e), e?.name === 'AbortError' ? 'TIMEOUT' : 'HTTP');
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}
