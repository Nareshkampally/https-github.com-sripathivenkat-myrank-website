import OCRAD from 'npm:ocrad.js';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey,content-type',
  'Access-Control-Allow-Methods': 'POST,OPTIONS',
  'Cache-Control': 'no-store'
};
const respond = (value: unknown, status = 200) => Response.json(value, {
  status,
  headers
});
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, {
    headers
  });
  if (req.method !== 'POST' || !req.body) return respond({}, 405);
  try {
    const reader = req.body.getReader();
    let data = '';
    const decoder = new TextDecoder();
    while (true) {
      const {
        done,
        value
      } = await reader.read();
      if (done) break;
      data += decoder.decode(value);
      if (data.length > 2000000) return respond({}, 413);
    }
    const {
      p_child_token,
      image,
      width,
      height
    } = JSON.parse(data);
    if (typeof p_child_token !== 'string' || p_child_token.length !== 64 || typeof image !== 'string' || ![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 1200)) return respond({}, 400);
    const credits = async (p_action: string) => {
      const res = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/training_credits', {
        method: 'POST',
        headers: {
          apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_child_token,
          p_action
        })
      });
      if (!res.ok) throw Error('Session unavailable');
      return await res.json();
    };
    const balance = await credits('balance');
    if (!balance.ok || balance.remaining < 3) return respond({}, 403);
    const bytes = atob(image);
    if (bytes.length !== width * height) return respond({}, 400);
    const pixels = new Uint8ClampedArray(bytes.length * 4);
    for (let i = 0; i < bytes.length; i++) {
      const v = bytes.charCodeAt(i);
      pixels[4 * i] = pixels[4 * i + 1] = pixels[4 * i + 2] = v;
      pixels[4 * i + 3] = 255;
    }
    const text = OCRAD({
      data: pixels,
      width,
      height
    }).trim();
    if (text.length < 3 || text.length > 1200 || !/[a-z0-9]/i.test(text)) return respond({}, 422);
    const debit = await credits('scan');
    return debit.ok ? respond({
      text,
      credits: debit
    }) : respond({}, 403);
  } catch {
    return respond({}, 400);
  }
});
