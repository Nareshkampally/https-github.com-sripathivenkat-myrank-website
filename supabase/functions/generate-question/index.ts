import { validateRequest, validateDraft, validBearer } from './validation.mjs';
const env = (key: string) => Deno.env.get(key) || '';
const response = (status: number, data: unknown, origin: string) => new Response(JSON.stringify(data), {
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
  if (origin && !corsOrigin) return response(403, {
    error: 'Origin is not allowed'
  }, 'null');
  if (req.method === 'OPTIONS') return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
      'Vary': 'Origin'
    }
  });
  if (req.method !== 'POST') return response(405, {
    error: 'Method not allowed'
  }, corsOrigin);
  const auth = req.headers.get('authorization') || '';
  if (!validBearer(auth)) return response(401, {
    error: 'Sign in to the editorial account'
  }, corsOrigin);
  const base = env('SUPABASE_URL'),
    key = env('SUPABASE_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY');
  const headers = {
    apikey: key,
    Authorization: auth,
    'Content-Type': 'application/json'
  };
  let jobId: string | undefined;
  const rpc = async (name: string, data: unknown = {}) => {
    const r = await fetch(base + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) throw new Error('Workflow request failed');
    return await r.json();
  };
  try {
    const user = await fetch(base + '/auth/v1/user', {
      headers,
      signal: AbortSignal.timeout(10000)
    });
    if (!user.ok) return response(401, {
      error: 'Your session has expired'
    }, corsOrigin);
    const bootstrap = await rpc('app_bootstrap');
    if (!['admin', 'editor'].includes(bootstrap.profile?.role)) return response(403, {
      error: 'Editorial access is required'
    }, corsOrigin);
    const apiKey = env('GEMINI_API_KEY'),
      model = env('GEMINI_MODEL');
    if (!apiKey || !model) return response(503, {
      error: 'AI generation is not configured. An administrator can still create a draft manually.',
      code: 'AI_NOT_CONFIGURED'
    }, corsOrigin);
    const body = await req.text();
    if (body.length > 4000) return response(413, {
      error: 'Request is too large'
    }, corsOrigin);
    const input = validateRequest(JSON.parse(body));
    const job = await rpc('begin_generation_job', {
      p_subject: input.subject,
      p_skill: input.skill
    });
    jobId = job.id || job.job?.id;
    const prompt = 'Create exactly ONE original, age-appropriate English-language 11+ practice multiple-choice question. Subject: ' + input.subject + '. Skill: ' + input.skill + '. Difficulty: ' + input.difficulty + '. This is an internal editorial draft, never direct child advice. Avoid personal information, copyrighted papers, brand claims, school predictions, medical or safeguarding topics. Produce only JSON with keys stem, options (exactly four objects with id A,B,C,D and distinct text), correct_answer (one of A,B,C,D), explanation (worked reasoning). No HTML, markdown, diagrams or other keys. Check arithmetic and ambiguity.';
    const ai = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 1600,
          temperature: 0.4
        }
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!ai.ok) throw new Error('The AI provider did not complete this draft');
    const payload = await ai.json();
    const raw = payload.candidates?.[0]?.content?.parts?.map((p: {
      text?: string;
    }) => p.text || '').join('') || '';
    const draft = validateDraft(JSON.parse(raw));
    const saved = await rpc('save_question_draft', {
      p_subject: input.subject,
      p_skill: input.skill,
      p_stem: draft.stem,
      p_options: draft.options,
      p_correct_answer: draft.correct_answer,
      p_explanation: draft.explanation,
      p_provenance: 'AI draft; provider Gemini; model ' + model + '; educational human review pending',
      p_difficulty: input.difficulty
    });
    if (jobId) await rpc('complete_generation_job', {
      p_job_id: jobId,
      p_version_id: saved.version.id,
      p_provider: 'Gemini',
      p_model: model,
      p_input_tokens: payload.usageMetadata?.promptTokenCount ?? null,
      p_output_tokens: payload.usageMetadata?.candidatesTokenCount ?? null
    });
    return response(201, {
      question: saved.question,
      version: saved.version,
      reviewRequired: true
    }, corsOrigin);
  } catch (e) {
    if (jobId) {
      try {
        await rpc('fail_generation_job', {
          p_job_id: jobId,
          p_error: 'Generation failed or validation did not pass'
        });
      } catch {}
    }
    return response(400, {
      error: e instanceof SyntaxError ? 'The provider response was not valid question JSON' : e instanceof Error && e.message.startsWith('Invalid ') ? e.message : 'The draft could not be completed. No question was published.'
    }, corsOrigin);
  }
});
