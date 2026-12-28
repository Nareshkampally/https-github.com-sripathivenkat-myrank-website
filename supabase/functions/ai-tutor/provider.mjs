// Provider-independent Gemini adapter with timeouts, bounded retries,
// strict response validation, and token/cost accounting.
// Safe to unit-test locally with a mock fetchImpl (zero live API calls).

export const DEFAULT_TIMEOUT_MS = 15000;
export const DEFAULT_MAX_RETRIES = 1;

export function estimateTokensFromText(text) {
  const len = String(text || '').length;
  return len === 0 ? 0 : Math.ceil(len / 4);
}

export function estimateCostUsd(inputTokens = 0, outputTokens = 0) {
  const inTok = Math.max(0, Number(inputTokens) || 0);
  const outTok = Math.max(0, Number(outputTokens) || 0);
  return Number(((inTok * 0.00000015) + (outTok * 0.00000060)).toFixed(6));
}

export function parseGeminiResponse(payload, fallbackInputText = '') {
  if (!payload || typeof payload !== 'object') {
    const err = new Error('Malformed provider payload');
    err.code = 'AI_MALFORMED_RESPONSE';
    throw err;
  }
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    const err = new Error('Provider returned no candidates');
    err.code = 'AI_MALFORMED_RESPONSE';
    throw err;
  }
  const parts = candidates[0]?.content?.parts;
  if (!Array.isArray(parts)) {
    const err = new Error('Provider returned malformed content parts');
    err.code = 'AI_MALFORMED_RESPONSE';
    throw err;
  }
  const text = parts
    .map(p => (p && typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  if (!text) {
    const err = new Error('Provider returned an empty response');
    err.code = 'AI_MALFORMED_RESPONSE';
    throw err;
  }

  const usage = payload.usageMetadata || {};
  const inputTokens = Number.isFinite(usage.promptTokenCount)
    ? Math.max(0, Math.round(usage.promptTokenCount))
    : estimateTokensFromText(fallbackInputText);
  const outputTokens = Number.isFinite(usage.candidatesTokenCount)
    ? Math.max(0, Math.round(usage.candidatesTokenCount))
    : estimateTokensFromText(text);

  return {
    text,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    estimated_cost_usd: estimateCostUsd(inputTokens, outputTokens)
  };
}

export async function callGeminiTutor({
  apiKey,
  model,
  systemInstruction,
  userPayload,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = DEFAULT_MAX_RETRIES,
  maxOutputTokens = 900,
  temperature = 0.4,
  fetchImpl = globalThis.fetch
}) {
  if (!apiKey || !model) {
    return {
      ok: false,
      status: 503,
      code: 'AI_NOT_CONFIGURED',
      error: 'The AI tutor provider is not configured on this server. You can still use worked examples and textbook lessons.',
      attempts: 0
    };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const serializedPayload = JSON.stringify(userPayload);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: String(systemInstruction || '') }] },
    contents: [{ role: 'user', parts: [{ text: serializedPayload }] }],
    generationConfig: { maxOutputTokens, temperature }
  });

  const maxAttempts = 1 + Math.max(0, Math.min(2, Number(maxRetries) || 0));
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body,
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.status >= 500 && attempt < maxAttempts) {
        lastError = { code: 'AI_UNAVAILABLE', status: 502, error: 'Provider server error' };
        continue;
      }

      if (!res.ok) {
        return {
          ok: false,
          status: 502,
          code: 'AI_UNAVAILABLE',
          error: 'The AI tutor is temporarily unavailable. Your work is saved; try the worked examples or try again shortly.',
          attempts: attempt
        };
      }

      let payload;
      try {
        payload = await res.json();
      } catch {
        return {
          ok: false,
          status: 502,
          code: 'AI_MALFORMED_RESPONSE',
          error: 'The AI tutor returned an unreadable response. Your work is saved; try the worked examples.',
          attempts: attempt
        };
      }

      try {
        const parsed = parseGeminiResponse(payload, `${systemInstruction}\n${serializedPayload}`);
        return { ok: true, status: 200, attempts: attempt, ...parsed };
      } catch (parseErr) {
        return {
          ok: false,
          status: 502,
          code: parseErr.code || 'AI_MALFORMED_RESPONSE',
          error: 'The AI tutor returned an incomplete response. Please try again or use a worked example.',
          attempts: attempt
        };
      }
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err?.name === 'AbortError' || /timeout|abort/i.test(String(err?.message || ''));
      lastError = isTimeout
        ? { code: 'AI_TIMEOUT', status: 504, error: 'The AI tutor took too long to respond. Your work is saved; please try again.' }
        : { code: 'AI_UNAVAILABLE', status: 502, error: 'The AI tutor is temporarily unavailable. Your work is saved; try the worked examples.' };
      if (attempt < maxAttempts) continue;
      return { ok: false, attempts: attempt, ...lastError };
    }
  }

  return {
    ok: false,
    status: lastError?.status || 502,
    code: lastError?.code || 'AI_UNAVAILABLE',
    error: lastError?.error || 'The AI tutor is temporarily unavailable.',
    attempts: maxAttempts
  };
}
