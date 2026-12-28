import {
  validateTutorRequest,
  detectSafetyOrInjection,
  buildTeachingGuidance,
  validateTutorOutput,
  redactPiiMetadata
} from './safety.mjs';
import { callGeminiTutor } from './provider.mjs';

const env = (key: string) => Deno.env.get(key) || '';
const json = (status: number, data: unknown, origin: string) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': origin,
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

Deno.serve(async (req: Request) => {
  const allowed = env('ALLOWED_APP_ORIGINS').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') || '';
  const corsOrigin = allowed.includes(origin) ? origin : '';
  if (origin && !corsOrigin) return json(403, { error: 'Origin is not allowed' }, 'null');
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
        'Vary': 'Origin'
      }
    });
  }
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, corsOrigin);

  const correlationId = crypto.randomUUID();
  const startedAt = Date.now();
  const base = env('SUPABASE_URL');
  const anonKey = env('SUPABASE_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY');
  const auth = req.headers.get('authorization') || '';

  const rpc = async (name: string, payload: unknown) => {
    const res = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        ...(auth ? { Authorization: auth } : {}),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Authorisation or workflow error');
    return data;
  };

  try {
    const rawBody = await req.text();
    if (rawBody.length > 8000) return json(413, { error: 'Request too large' }, corsOrigin);
    const input = validateTutorRequest(JSON.parse(rawBody));

    const safety = detectSafetyOrInjection(input.message);
    if (!safety.safe) {
      await rpc('consume_ai_tutor_budget', {
        p_learner_id: input.learner_id,
        p_service: 'ai-tutor',
        p_mode: input.mode,
        p_safety_event: safety.event,
        p_child_token: input.p_child_token
      }).catch(() => {});
      return json(200, {
        correlation_id: correlationId,
        mode: input.mode,
        reply: safety.refusal,
        safety_flagged: true,
        safety_event: safety.event,
        grounding_refs: []
      }, corsOrigin);
    }

    const context = await rpc('get_ai_tutor_context', {
      p_learner_id: input.learner_id,
      p_objective_id: input.objective_id,
      p_lesson_id: input.lesson_id,
      p_question_version_id: input.question_version_id,
      p_child_token: input.p_child_token
    });

    const apiKey = env('GEMINI_API_KEY');
    const model = env('GEMINI_MODEL');
    if (!apiKey || !model) {
      return json(503, {
        correlation_id: correlationId,
        code: 'AI_NOT_CONFIGURED',
        error: 'The AI tutor provider is not configured on this server. You can still use worked examples and textbook lessons.'
      }, corsOrigin);
    }

    const budget = await rpc('consume_ai_tutor_budget', {
      p_learner_id: input.learner_id,
      p_service: 'ai-tutor',
      p_mode: input.mode,
      p_provider: 'Gemini',
      p_model: model,
      p_child_token: input.p_child_token
    });
    if (!budget.ok) {
      return json(budget.locked ? 403 : 429, {
        correlation_id: correlationId,
        error: budget.reason || 'AI tutor limit reached',
        locked: !!budget.locked,
        remaining: budget.remaining ?? 0
      }, corsOrigin);
    }

    const subject = context.objective?.subject || context.lesson?.subject || context.question?.subject || 'Mathematics';
    const systemInstruction = buildTeachingGuidance(input.mode, subject, input.hint_level);

    const providerResult = await callGeminiTutor({
      apiKey,
      model,
      systemInstruction,
      userPayload: { context, student_message: input.message },
      timeoutMs: 15000,
      maxRetries: 1
    });

    if (!providerResult.ok) {
      return json(providerResult.status || 502, {
        correlation_id: correlationId,
        code: providerResult.code,
        error: providerResult.error,
        audit: redactPiiMetadata({
          correlation_id: correlationId,
          mode: input.mode,
          subject,
          provider: 'Gemini',
          model,
          latency_ms: Date.now() - startedAt,
          error_code: providerResult.code
        })
      }, corsOrigin);
    }

    const groundingRefs = [
      context.objective?.id ? `objective:${context.objective.id}` : null,
      context.lesson?.id ? `lesson:${context.lesson.id}` : null
    ].filter(Boolean);
    const validated = validateTutorOutput(providerResult.text, groundingRefs);

    const saved = await rpc('record_ai_tutor_turn', {
      p_session_id: input.session_id,
      p_learner_id: input.learner_id,
      p_subject: subject,
      p_mode: input.mode,
      p_user_message: input.message,
      p_tutor_reply: validated.reply,
      p_hint_level: input.hint_level,
      p_grounding_refs: validated.grounding_refs,
      p_safety_flagged: false,
      p_objective_id: input.objective_id,
      p_lesson_id: input.lesson_id,
      p_question_version_id: input.question_version_id,
      p_child_token: input.p_child_token
    });

    return json(200, {
      correlation_id: correlationId,
      latency_ms: Date.now() - startedAt,
      session_id: saved.session_id,
      message: saved.message,
      reply: validated.reply,
      grounding_refs: validated.grounding_refs,
      usage: {
        input_tokens: providerResult.input_tokens,
        output_tokens: providerResult.output_tokens,
        estimated_cost_usd: providerResult.estimated_cost_usd
      },
      budget
    }, corsOrigin);
  } catch (err) {
    return json(400, {
      correlation_id: correlationId,
      error: err instanceof Error ? err.message : 'Unable to process AI tutor request'
    }, corsOrigin);
  }
});
