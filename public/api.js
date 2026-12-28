const GOOGLE_KEY = 'myrank.google.pkce.v1';
const SESSION_KEY = window.MYRANK_CONFIG?.previewMode ? 'myrank.preview.auth.v1.' + (window.MYRANK_CONFIG.previewSessionId || 'default') : 'myrank.auth.v2';
const CHILD_KEY = window.MYRANK_CONFIG?.previewMode ? 'myrank.preview.child.v1.' + (window.MYRANK_CONFIG.previewSessionId || 'default') : 'myrank.child.v2';
const config = window.MYRANK_CONFIG || window.APP_CONFIG || {};
export const settings = {
  environment: config.environment || 'setup',
  sampleContent: config.sampleContent === true,
  learningPilotEnabled: config.learningPilotEnabled === true || config.previewMode === true,
  learningTelemetryEnabled: config.learningTelemetryEnabled === true || config.previewMode === true,
  tutorsEnabled: config.tutorsEnabled === true || config.previewMode === true,
  url: String(config.supabaseUrl || config.SUPABASE_URL || '').replace(/\/$/, ''),
  key: config.publishableKey || config.supabasePublishableKey || config.SUPABASE_PUBLISHABLE_KEY || '',
  appName: config.appName || 'MyRank',
  previewMode: config.previewMode === true,
  aiUrl: config.aiUrl || '',
  supportEmail: config.supportEmail || ''
};
export function validateProductionConfig(cfg = settings) {
  if (cfg.environment !== 'production') return { ok: true };
  if (cfg.previewMode) return { ok: false, error: 'Production configuration cannot enable previewMode.' };
  if (cfg.sampleContent) return { ok: false, error: 'Production configuration cannot enable sampleContent.' };
  if (!cfg.url || !cfg.key) return { ok: false, error: 'Production Supabase URL and publishable key are required.' };
  return { ok: true };
}
const prodCheck = validateProductionConfig(settings);
if (!prodCheck.ok) {
  settings.url = '';
  settings.key = '';
  settings.configError = prodCheck.error;
}
function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function writeStorage(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {/* Restricted device storage: the current session stays in memory only. */}
}
function clearStorage(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {/* In-memory credentials are still removed before any new session. */}
}
let session = read(SESSION_KEY);
let child = read(CHILD_KEY);
let refreshing;
let sessionEpoch = 0;
export class ServiceError extends Error {
  constructor(message, status = 0, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
async function send(path, {
  method = 'POST',
  body,
  token,
  signal
} = {}) {
  if (!settings.url || !settings.key) throw new ServiceError('This learning space is waiting for its secure connection. Please try again after setup is complete.', 503, 'SETUP_REQUIRED');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);
  try {
    const response = await fetch(`${settings.url}${path}`, {
      method,
      headers: {
        apikey: settings.key,
        ...(token ? {
          Authorization: `Bearer ${token}`
        } : {}),
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal || controller.signal
    });
    let data;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      const message = data?.message || data?.msg || data?.error_description || data?.error || `The service could not complete this request (${response.status}).`;
      throw new ServiceError(typeof message === 'string' ? message : 'This request could not be completed.', response.status, data?.code || data?.error_code || '');
    }
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new ServiceError('The connection took too long. Your last request may still have reached us. Please check its status before trying again.', 0, 'TIMEOUT');
    if (error instanceof ServiceError) throw error;
    throw new ServiceError('We could not reach your learning space. Check your connection and try again.', 0, 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}
function storeSession(data) {
  if (!data?.access_token) return;
  session = {
    ...data,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600)
  };
  writeStorage(SESSION_KEY, JSON.stringify(session));
}
async function accessToken() {
  if (child || !session) return null;
  if (session.expires_at > Date.now() / 1000 + 45) return session.access_token;
  if (!refreshing) {
    const epoch = sessionEpoch;
    const refreshToken = session.refresh_token;
    refreshing = send('/auth/v1/token?grant_type=refresh_token', {
      body: {
        refresh_token: refreshToken
      }
    }).then(data => {
      if (epoch !== sessionEpoch || !session || child) throw new ServiceError('Your session changed. Please sign in again.', 401, 'SESSION_CHANGED');
      storeSession(data);
      return session.access_token;
    }).catch(error => {
      if (epoch === sessionEpoch) {
        session = null;
        clearStorage(SESSION_KEY);
      }
      throw error;
    }).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}
// Keep the existing allow-listed home URL for account emails and Google.
function authReturnUrl() {
  const redirect = new URL('./', new URL(location.pathname, location.origin));
  if (new URLSearchParams(location.search).get('live') === '1') redirect.searchParams.set('live', '1');
  return redirect;
}

// The Google provider exchanges a short-lived code with a browser-bound verifier.
async function googleRedirect(role, signup) {
  if (settings.previewMode || !settings.url || !settings.key) {
    throw new ServiceError('Google sign-in is unavailable in this workspace.', 503, 'GOOGLE_UNAVAILABLE');
  }
  const entropy = crypto.getRandomValues(new Uint8Array(32));
  const verifier = Array.from(entropy, value => value.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  const redirect = authReturnUrl();
  redirect.searchParams.set('auth_callback', 'google');
  const request = new URL(settings.url + '/auth/v1/authorize');
  request.search = new URLSearchParams({
    provider: 'google',
    redirect_to: redirect.href,
    code_challenge: challenge,
    code_challenge_method: 's256'
  });
  try {
    sessionStorage.setItem(GOOGLE_KEY, JSON.stringify({
      verifier,
      role: ['parent', 'tutor'].includes(role) ? role : null,
      signup: signup === true,
      issuedAt: Date.now()
    }));
  } catch {
    throw new ServiceError('Allow session storage to continue with Google.', 400, 'GOOGLE_STORAGE_UNAVAILABLE');
  }
  location.assign(request.href);
}
async function completeGoogleCallback(params) {
  const pending = read(GOOGLE_KEY);
  clearStorage(GOOGLE_KEY);
  params.delete('auth_callback');
  const code = params.get('code');
  const failed = params.has('error') || params.has('error_code');
  for (const key of ['code', 'error', 'error_code', 'error_description', 'state']) params.delete(key);
  const query = params.size ? '?' + params : '';
  const replace = route => history.replaceState(null, '', location.pathname + query + '#' + route);
  replace('auth/login');
  if (failed || !code || !pending || !/^[a-f0-9]{64}$/.test(pending.verifier) || !Number.isFinite(pending.issuedAt) || Date.now() - pending.issuedAt > 15 * 60 * 1000 || pending.issuedAt > Date.now()) {
    replace('auth/login?google=retry');
    return true;
  }
  const epoch = ++sessionEpoch;
  try {
    const data = await send('/auth/v1/token?grant_type=pkce', {
      body: {
        auth_code: code,
        code_verifier: pending.verifier
      }
    });
    if (epoch !== sessionEpoch) return true;
    if (!data?.access_token || !data.refresh_token) throw new ServiceError('Google session unavailable.', 401);
    const oldChild = child?.token;
    child = null;
    clearStorage(CHILD_KEY);
    storeSession(data);
    if (oldChild) await Promise.allSettled([send('/rest/v1/rpc/close_child_session', {
      body: {
        p_child_token: oldChild
      }
    })]);
    if (epoch !== sessionEpoch) return true;
    const onward = new URLSearchParams();
    if (['parent', 'tutor'].includes(pending.role)) onward.set('role', pending.role);
    if (pending.signup) onward.set('new', '1');
    replace('auth/google-complete' + (onward.size ? '?' + onward : ''));
  } catch {
    if (epoch === sessionEpoch) replace('auth/login?google=retry');
  }
  return true;
}
export const auth = {
  configured: () => Boolean(settings.url && settings.key),
  current: () => session,
  token: () => accessToken(),
  child: () => child,
  async googleAvailable() {
    if (settings.previewMode || !this.configured()) return false;
    try {
      const data = await send('/auth/v1/settings', {
        method: 'GET',
        signal: AbortSignal.timeout(5000)
      });
      return data?.external?.google === true;
    } catch {
      return false;
    }
  },
  signInWithGoogle: googleRedirect,
  async openPreview(role) {
    if (!settings.previewMode) throw new ServiceError('Preview is only available in the local review environment.', 403, 'PREVIEW_DISABLED');
    await this.signOut();
    const epoch = ++sessionEpoch;
    const data = await send('/session', {
      body: {
        role
      }
    });
    if (epoch !== sessionEpoch) throw new ServiceError('This preview selection is no longer active.', 401, 'SESSION_CHANGED');
    if (data.child) {
      child = data.child;
      writeStorage(CHILD_KEY, JSON.stringify(child));
    } else if (data.session?.access_token) storeSession(data.session);else throw new ServiceError('This preview profile could not be opened.', 503);
    return data;
  },
  async signIn(email, password) {
    const epoch = ++sessionEpoch;
    const data = await send('/auth/v1/token?grant_type=password', {
      body: {
        email: email.trim(),
        password
      }
    });
    if (epoch !== sessionEpoch) throw new ServiceError('This sign-in request is no longer active.', 401, 'SESSION_CHANGED');
    child = null;
    clearStorage(CHILD_KEY);
    storeSession(data);
    return data;
  },
  async signInChild(username, password) {
    const epoch = ++sessionEpoch;
    const data = await send('/rest/v1/rpc/child_sign_in', {
      body: {
        p_username: username,
        p_password: password
      }
    });
    if (epoch !== sessionEpoch) throw new ServiceError('This sign-in request is no longer active.', 401, 'SESSION_CHANGED');
    if (!data?.authenticated || !data.token) throw new ServiceError('Check your username and password, or ask your grown-up for help.', 400, 'CHILD_CREDENTIALS');
    const adultToken = session?.access_token;
    const previousChildToken = child?.token;
    session = null;
    clearStorage(SESSION_KEY);
    child = data;
    writeStorage(CHILD_KEY, JSON.stringify(child));
    const tasks = [];
    if (adultToken) tasks.push(send('/auth/v1/logout?scope=local', {
      token: adultToken
    }));
    if (previousChildToken) tasks.push(send('/rest/v1/rpc/close_child_session', {
      body: {
        p_child_token: previousChildToken
      }
    }));
    await Promise.allSettled(tasks);
    if (epoch !== sessionEpoch) throw new ServiceError('This sign-in request is no longer active.', 401, 'SESSION_CHANGED');
    return data;
  },
  async signUp(email, password, name, accountType = 'parent') {
    const epoch = ++sessionEpoch;
    const redirect = authReturnUrl();
    const query = new URLSearchParams({
      redirect_to: redirect.href
    });
    const data = await send('/auth/v1/signup?' + query, {
      body: {
        email: email.trim(),
        password,
        data: {
          display_name: name.trim(),
          account_type: accountType === 'tutor' ? 'tutor' : 'parent'
        }
      }
    });
    if (epoch !== sessionEpoch) throw new ServiceError('This account request is no longer active.', 401, 'SESSION_CHANGED');
    if (data.access_token) {
      child = null;
      clearStorage(CHILD_KEY);
      storeSession(data);
    }
    return data;
  },
  async recover(email) {
    return send(`/auth/v1/recover?redirect_to=${encodeURIComponent(authReturnUrl().href)}`, {
      body: {
        email: email.trim()
      },
      token: null
    });
  },
  async updatePassword(password) {
    return send('/auth/v1/user', {
      method: 'PUT',
      token: await accessToken(),
      body: {
        password
      }
    });
  },
  async signOut() {
    const token = session?.access_token;
    const childToken = child?.token;
    sessionEpoch++;
    session = null;
    child = null;
    clearStorage(SESSION_KEY);
    clearStorage(CHILD_KEY);
    clearStorage(GOOGLE_KEY);
    if (childToken) {
      try {
        await send('/rest/v1/rpc/close_child_session', {
          body: {
            p_child_token: childToken
          }
        });
      } catch {/* Local credentials are cleared even if remote revocation is unavailable. */}
    }
    if (token) {
      try {
        await send('/auth/v1/logout?scope=local', {
          token
        });
      } catch {/* Local credentials are cleared even if remote logout is unavailable. */}
    }
  },
  async enterChild(learnerId) {
    const result = await rpc('open_child_session', {
      p_learner_id: learnerId
    });
    await this.signOut();
    child = result;
    writeStorage(CHILD_KEY, JSON.stringify(result));
    return result;
  },
  async leaveChild() {
    const token = child?.token;
    try {
      if (token) await rpc('close_child_session', {
        p_child_token: token
      });
    } finally {
      child = null;
      clearStorage(CHILD_KEY);
    }
  },
  async callback() {
    const query = new URLSearchParams(location.search);
    if (query.get('auth_callback') === 'google') return completeGoogleCallback(query);
    const params = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (params.has('error') || query.has('error')) {
      history.replaceState(null, '', `${location.pathname}#auth/recovery?link=invalid`);
      return false;
    }
    if (params.get('access_token')) {
      sessionEpoch++;
      child = null;
      clearStorage(CHILD_KEY);
      storeSession({
        access_token: params.get('access_token'),
        refresh_token: params.get('refresh_token'),
        expires_in: Number(params.get('expires_in') || 3600),
        token_type: params.get('token_type')
      });
      const type = params.get('type');
      const route = type === 'recovery' ? 'auth/new-password' : type === 'signup' ? 'auth/ready' : 'adult/home';
      history.replaceState(null, '', `${location.pathname}${location.search}#${route}`);
      return true;
    }
    return false;
  }
};
export async function rpc(name, args = {}) {
  const body = {
    ...args
  };
  if (child && body.p_child_token === undefined) body.p_child_token = child.token;
  return send(`/rest/v1/rpc/${encodeURIComponent(name)}`, {
    body,
    token: await accessToken()
  });
}
async function uploadQuestionPaperFile(file, {
  title,
  kind,
  rightsReference
}) {
  if (settings.previewMode) throw new ServiceError('Use the connected workspace to store a PDF.', 403, 'PREVIEW_DISABLED');
  const token = await accessToken();
  if (!token) throw new ServiceError('Sign in as an editor to store a PDF.', 401);
  const epoch = sessionEpoch;
  if (!file || file.size < 6 || file.size > 25 * 1024 * 1024 || !new TextDecoder().decode(await file.slice(0, 5).arrayBuffer()).startsWith('%PDF-')) {
    throw new ServiceError('Choose a PDF file up to 25 MB.', 400, 'INVALID_PDF');
  }
  const hash = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
  const digest = await hash(await file.arrayBuffer());
  if (epoch !== sessionEpoch) throw new ServiceError('Your session changed. Please sign in again.', 401, 'SESSION_CHANGED');
  const registration = await rpc('register_question_paper_file', {
    p_title: title,
    p_kind: kind,
    p_rights_reference: rightsReference,
    p_sha256: digest,
    p_size_bytes: file.size
  });
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(registration?.id || '')) {
    throw new ServiceError('The storage service returned an invalid file reference.', 502, 'PAPER_STORAGE');
  }
  if (epoch !== sessionEpoch) throw new ServiceError('Your session changed. Please sign in again.', 401, 'SESSION_CHANGED');
  if (registration.stored) return registration;
  const path = '/storage/v1/object/';
  const object = 'myrank-paper-files/' + registration.id + '.pdf';
  const headers = {
    apikey: settings.key,
    Authorization: 'Bearer ' + token
  };
  let uploadError;
  try {
    const upload = await fetch(settings.url + path + object, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/pdf',
        'x-upsert': 'false'
      },
      body: file,
      signal: AbortSignal.timeout(60000)
    });
    if (!upload.ok) uploadError = true;
  } catch {
    uploadError = true;
  }

  // A retry or an interrupted response can leave a complete private object.
  // Verify the stored bytes before marking the record complete.
  try {
    const stored = await fetch(settings.url + path + 'authenticated/' + object, {
      headers,
      signal: AbortSignal.timeout(60000),
      cache: 'no-store'
    });
    if (!stored.ok) throw new Error('Object unavailable');
    const bytes = await stored.arrayBuffer();
    if (bytes.byteLength !== file.size || (await hash(bytes)) !== digest) throw new Error('Object checksum mismatch');
  } catch {
    throw new ServiceError(uploadError ? 'The PDF upload could not be verified. Retry with the same file.' : 'Stored PDF verification failed. Retry with the same file.', 502, 'PAPER_STORAGE');
  }
  if (epoch !== sessionEpoch) throw new ServiceError('Your session changed. Please sign in again.', 401, 'SESSION_CHANGED');
  return rpc('complete_question_paper_file', {
    p_file_id: registration.id
  });
}
export const api = {
  uploadQuestionPaperFile,
  bootstrap: async () => {
    if (!auth.child()) await rpc('ensure_profile');
    return rpc('app_bootstrap', auth.child() ? {
      p_child_token: auth.child().token
    } : {});
  },
  createLearner: (name, year, avatar) => rpc('create_learner', {
    p_name: name,
    p_year_group: Number(year),
    p_avatar: avatar
  }),
  childHome: () => rpc('get_child_home'),
  startAttempt: (learnerId, paperId, mode) => rpc('start_attempt', {
    p_learner_id: learnerId,
    p_paper_id: paperId,
    p_mode: mode
  }),
  attempt: id => rpc('get_attempt', {
    p_attempt_id: id
  }),
  saveAnswer: (attemptId, versionId, answer, revision) => rpc('save_answer', {
    p_attempt_id: attemptId,
    p_question_version_id: versionId,
    p_answer: answer,
    p_revision: revision
  }),
  submitAttempt: (id, requestId) => rpc('submit_attempt', {
    p_attempt_id: id,
    p_request_id: requestId
  })
};
export function friendlyError(error) {
  if (/jwt|expired|not authenticated|unauthorized|sign in|invalid token/i.test(error.message) || error.status === 401) return 'Your secure session needs renewing. Please sign in again. Saved learning stays in your account.';
  if (/invalid login credentials/i.test(error.message)) return 'That email and password did not match. Please check both, or use password recovery.';
  if (/email.*confirm/i.test(error.message)) return 'Please confirm your email using the message sent to your inbox, then sign in.';
  if (/permission|not authorised|not authorized|access denied|forbidden/i.test(error.message) || error.status === 403) return 'This account does not have access to that item. Ask your grown-up or support contact to check the permissions.';
  if (/function.*not.*exist|schema cache|PGRST202/i.test(`${error.message} ${error.code}`)) return 'This part of the learning space has not been connected yet. No changes have been saved.';
  return error.message || 'Something interrupted this request. Please try again.';
}
