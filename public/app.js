import { auth, api, rpc, friendlyError, settings } from './api.js';
import { titleCase, watchInterfaceTitles } from './typography.js';
import { mountPeerCardLayout } from './overview-layout.js';
import { esc, icon, logo, toast, modal, field, errorOutput, formError, busy, notice } from './ui.js';
import { authView } from './views-auth.js';
import { onboardingPath, startOnboardingPreview, studentDraft } from './onboarding.js';
import { childView, attemptView, resultView } from './views-child.js';
import { adultView } from './views-adult.js';
import { editorialView } from './views-editorial.js';
import { paintLearnerAppearance, reducedMotionQuery, syncWorldVideo } from './learner-appearance.js';
const root = document.getElementById('app');
watchInterfaceTitles([root, document.getElementById('modal-root'), document.getElementById('preview-tools')]);
const state = {
  boot: null,
  route: '',
  attemptCache: new Map(),
  preferences: {},
  requestIds: new Map()
};
try {
  state.preferences = JSON.parse(localStorage.getItem('myrank.preferences') || '{}');
} catch {}
function applyPreferences() {
  document.documentElement.classList.toggle('text-large', !!state.preferences.largeText);
  document.documentElement.classList.toggle('contrast-high', !!state.preferences.highContrast);
  document.documentElement.classList.toggle('reduce-motion', !!state.preferences.reducedMotion);
  syncWorldVideo(root);
}
applyPreferences();
window.matchMedia(reducedMotionQuery).addEventListener('change', () => syncWorldVideo(root));
let revision = 0,
  viewActions = {},
  cleanup;
function navigate(route, replace = false) {
  if (replace) {
    history.replaceState(null, '', `${location.pathname}${location.search}#${route}`);
    render();
  } else if (location.hash === `#${route}`) render();else location.hash = route;
}
function principalKey() {
  return auth.child()?.token || auth.current()?.user?.id || auth.current()?.access_token || 'signed-out';
}
async function bootstrap(force = false) {
  const actor = principalKey();
  if (!state.boot || force || state.bootIdentity !== actor) {
    const data = await api.bootstrap();
    if (actor !== principalKey()) throw new Error('Your session changed. Please open the selected profile again.');
    state.boot = data;
    state.bootIdentity = actor;
  }
  return state.boot;
}
async function refresh() {
  await bootstrap(true);
  return render();
}
const context = {
  state,
  api,
  auth,
  rpc,
  navigate,
  bootstrap,
  refresh,
  render,
  toast,
  modal,
  settings,
  error: friendlyError
};
function settingsDialog() {
  modal('Make yourself comfortable', `<p class="muted mb">Choose what makes reading easier for you on this device.</p><form id="preferences-form" class="settings-options"><label class="option-row"><div><strong>Larger text</strong><p>A little more room for every word.</p></div><input type="checkbox" name="largeText" ${state.preferences.largeText ? 'checked' : ''}></label><label class="option-row"><div><strong>Stronger contrast</strong><p>Clearer text and borders.</p></div><input type="checkbox" name="highContrast" ${state.preferences.highContrast ? 'checked' : ''}></label><label class="option-row"><div><strong>Less movement</strong><p>Keep transitions still and calm.</p></div><input type="checkbox" name="reducedMotion" ${state.preferences.reducedMotion ? 'checked' : ''}></label><button type="submit" class="button full">Save my preferences ${icon('check')}</button></form>`, (dialog, close) => {
    dialog.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const data = new FormData(e.target);
      state.preferences = {
        largeText: data.has('largeText'),
        highContrast: data.has('highContrast'),
        reducedMotion: data.has('reducedMotion')
      };
      localStorage.setItem('myrank.preferences', JSON.stringify(state.preferences));
      applyPreferences();
      close();
      toast('Your reading preferences are saved on this device.');
    };
  });
}
async function openLearner(id, applyDraft = false) {
  const b = await bootstrap();
  const learner = b.learners.find(x => x.id === id);
  if (!learner) throw new Error('This learner is no longer linked to your account.');
  modal(`Ready for ${learner.display_name}?`, `<p>We’ll open a private learning space for ${esc(learner.display_name)}. Your grown-up account will be signed out on this tab.</p><p class="mt small">To return to family settings, you’ll sign in again. Learning answers are saved in your account.</p><div class="form-actions mt"><button class="button" id="enter-child">Open learning space ${icon('arrow')}</button></div>`, (dialog, close) => {
    dialog.querySelector('#enter-child').onclick = async e => {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        const setup = applyDraft && studentDraft(state);
        const child = await auth.enterChild(id);
        state.boot = null;
        state.attemptCache.clear();
        close();
        navigate(setup ? onboardingPath('student', 'confirm') : child.learner.appearance_ready_at || child.learner.username ? 'child/home' : onboardingPath('student', 'appearance'));
      } catch (error) {
        button.disabled = false;
        toast(friendlyError(error));
      }
    };
  });
}
async function grownup() {
  modal('Back to grown-up space', `<p>Your saved answers will stay safe. A grown-up needs to sign in to open family settings.</p><div class="form-actions mt"><button class="button" id="return-adult">Grown-up sign in ${icon('arrow')}</button></div>`, (dialog, close) => {
    dialog.querySelector('#return-adult').onclick = async e => {
      e.target.disabled = true;
      try {
        await auth.leaveChild();
      } catch {}
      state.boot = null;
      state.attemptCache.clear();
      close();
      navigate('auth/login');
    };
  });
}
async function render() {
  const current = ++revision;
  cleanup?.();
  cleanup = null;
  viewActions = {};
  const route = location.hash.replace(/^#/, '') || (auth.child() ? 'child/home' : auth.current() ? 'adult/home' : onboardingPath());
  state.route = route;
  if (!auth.current() && !auth.child() && !route.startsWith('auth/')) {
    if (route.startsWith('adult/accept?')) {
      const inviteToken = new URLSearchParams(route.split('?')[1]).get('token');
      if (inviteToken) sessionStorage.setItem('myrank.pendingInvite', inviteToken);
    }
    navigate('auth/login', true);
    return;
  }
  if (auth.child() && route.startsWith('adult/')) {
    navigate('child/home', true);
    return;
  }
  if (auth.current() && route.startsWith('child/')) {
    navigate('adult/home', true);
    return;
  }
  root.innerHTML = '<main id="main" class="initial-loading" aria-busy="true"><div class="loading-orbit" aria-hidden="true"></div><p>Getting everything ready…</p></main>';
  try {
    let view;
    if (route.startsWith('auth/')) view = await authView(context, route);else if (route.startsWith('attempt/')) view = await attemptView(context, route.split('/')[1]);else if (route.startsWith('result/')) view = await resultView(context, route.split('/')[1]);else if (route.startsWith('adult/editorial')) view = await editorialView(context, route);else if (route.startsWith('child/')) view = await childView(context, route);else view = await adultView(context, route);
    if (current !== revision) return;
    root.innerHTML = view.html;
    paintLearnerAppearance(root, auth.child() ? state.boot?.learners?.[0] || auth.child().learner : null);
    viewActions = view.actions || {};
    const clearView = view.mount?.(root),
      clearPeers = mountPeerCardLayout(root);
    cleanup = () => {
      clearView?.();
      clearPeers();
    };
    document.getElementById('main')?.setAttribute('tabindex', '-1');
    if (!view.keepFocus) document.getElementById('main')?.focus({
      preventScroll: true
    });
    window.scrollTo({
      top: 0,
      behavior: 'instant'
    });
    if (settings.previewMode) {
      const active = auth.child() ? 'child' : state.boot?.profile?.role;
      document.querySelectorAll('[data-preview-role]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.previewRole === active)));
    }
    document.title = `${settings.previewMode ? 'Preview · ' : ''}${titleCase(view.title || 'Your learning space')} · MyRank`;
  } catch (error) {
    if (current !== revision) return;
    root.innerHTML = `<main id="main" class="initial-loading">${logo()}<h1>Let’s reconnect</h1><p class="error-description">${esc(friendlyError(error))}</p><div class="row wrap"><button class="button" data-action="retry">Try again ${icon('arrow')}</button><button class="button secondary" data-action="signout">Return to sign in</button></div><p class="small">Your saved learning stays in your account. We won’t invent a result.</p></main>`;
  }
}
root.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (target.disabled) return;
  try {
    if (action === 'settings') settingsDialog();else if (action === 'open-learner') await openLearner(target.dataset.id, target.hasAttribute('data-apply-student-draft'));else if (action === 'grownup') await grownup();else if (action === 'signout') {
      await auth.signOut();
      state.boot = null;
      state.attemptCache.clear();
      navigate('auth/login');
    } else if (action === 'retry') {
      state.boot = null;
      await render();
    } else if (action === 'print') window.print();else if (viewActions[action]) await viewActions[action](target, event);
  } catch (error) {
    toast(friendlyError(error));
  }
});
document.querySelector('.skip-link').addEventListener('click', event => {
  const main = document.getElementById('main');
  if (!main) return;
  event.preventDefault();
  main.setAttribute('tabindex', '-1');
  main.focus();
});
window.addEventListener('hashchange', render);
window.addEventListener('online', () => toast('You’re back online. Check the saved-answer message before continuing.'));
window.addEventListener('offline', () => toast('You’re offline. Keep this tab open; reconnect to save your answer.'));
function previewToolbar() {
  if (!settings.previewMode) return;
  const toolbar = document.getElementById('preview-tools');
  toolbar.hidden = false;
  toolbar.className = 'preview-bar no-print';
  document.body.classList.add('preview-mode');
  toolbar.innerHTML = '<div class="preview-label"><strong>Website preview</strong><span>Fictional profiles · resets on restart</span></div><nav class="preview-profiles" aria-label="Preview a profile">' + [['child', 'Child'], ['parent', 'Parent'], ['tutor', 'Tutor'], ['admin', 'Admin']].map(([role, label]) => '<button type="button" data-preview-role="' + role + '">' + label + '</button>').join('') + '</nav><div class="preview-links"><a href="#auth/onboarding">Onboarding</a><a class="preview-live" href="?live=1#auth/login">Live sign-in ' + icon('arrow') + '</a></div><span id="preview-feedback" role="status" aria-live="polite"></span>';
  toolbar.addEventListener('click', async event => {
    const button = event.target.closest('[data-preview-role]');
    if (!button || button.disabled) return;
    const buttons = toolbar.querySelectorAll('button');
    buttons.forEach(b => b.disabled = true);
    document.getElementById('preview-feedback').textContent = 'Opening ' + button.textContent + ' preview…';
    try {
      await auth.openPreview(button.dataset.previewRole);
      state.boot = null;
      state.attemptCache.clear();
      state.requestIds.clear();
      navigate(button.dataset.previewRole === 'child' ? 'child/home' : 'adult/home', true);
    } catch (error) {
      toast(friendlyError(error));
    } finally {
      buttons.forEach(b => b.disabled = false);
      document.getElementById('preview-feedback').textContent = '';
    }
  });
}
previewToolbar();
if (settings.previewMode) {
  startOnboardingPreview();
  // Clear the previous demo profile before showing the role picker.
  void auth.signOut();
} else {
  await auth.callback();
}
await render();

if (!settings.previewMode && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
