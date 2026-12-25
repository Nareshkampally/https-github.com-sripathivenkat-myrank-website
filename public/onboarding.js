import { childPrivacySummary } from './privacy-info.js';
import { appearanceOptions, appearanceStage, paintLearnerAppearance } from './learner-appearance.js';
import { avatarChoices } from './avatar-art.js';
import { familyLearnerForm } from './school-plans.js';
import { learnerWorld } from './learner-worlds.js';
import { busy, errorOutput, esc, field, formError, icon, logo } from './ui.js';
const draftKey = 'myrank.onboarding.student';
const usernamePattern = String.raw`[A-Za-z0-9][A-Za-z0-9_\-]{2,19}`;
const validUsername = new RegExp(`^${usernamePattern}$`);
export function onboardingPath(role, step) {
  return 'auth/onboarding' + (role ? `?role=${role}${step ? `&step=${step}` : ''}` : '');
}
export function startOnboardingPreview() {
  const url = new URL(location.href);
  url.hash = onboardingPath();
  history.replaceState(history.state, '', url);
}
export function pendingInvitation() {
  try {
    return sessionStorage.getItem('myrank.pendingInvite') || '';
  } catch {
    return '';
  }
}
export function studentDraft(state) {
  if (state.studentDraft !== undefined) return state.studentDraft;
  try {
    const stored = JSON.parse(sessionStorage.getItem(draftKey));
    if (stored && typeof stored.username === 'string' && validUsername.test(stored.username)) {
      state.studentDraft = {
        username: stored.username,
        avatar: stored.avatar,
        theme: stored.theme
      };
      return state.studentDraft;
    }
  } catch {/* Setup can continue in memory when storage is restricted. */}
  return null;
}
export function rememberStudentDraft(state, draft) {
  state.studentDraft = draft;
  try {
    if (draft) sessionStorage.setItem(draftKey, JSON.stringify(draft));else sessionStorage.removeItem(draftKey);
  } catch {/* Keep the current tab's draft in memory. */}
}
const roleCards = [['student', 'Student preview', 'Try choosing an avatar and world.', 'art/avatars/fox.webp'], ['parent', 'Parent or guardian', 'Set up a learning space for your child.', 'art/subjects/english.webp'], ['tutor', 'Tutor', 'Connect to a learner with a private invitation.', 'art/subjects/maths.webp']];
function setupPage(content, title, {
  showSignIn = true,
  showDemo = false,
  ...options
} = {}) {
  return {
    title,
    html: `${showDemo ? '<a class="button secondary small setup-demo-entry" href="./demo/#child/home">Bypass to demo ' + icon('arrow') + '</a>' : ''}<header class="setup-header">${logo(onboardingPath())}
      ${showSignIn ? `<a class="button secondary small" href="#auth/login">Sign in ${icon('arrow')}</a>` : ''}
    </header><main id="main" class="setup-shell">${content}<p class="small mt"><a href="/privacy.html">Privacy</a></p></main>`,
    ...options
  };
}
function rolePicker(previewMode, showDemo) {
  if (!previewMode) return setupPage('<section class="setup-card setup-adult"><h1>Welcome to MyRank</h1>' + '<p>Set up your child’s learning space and choose their target schools.</p><div class="setup-actions">' + '<a class="button" href="#auth/signup?role=parent">Create a parent account ' + icon('arrow') + '</a>' + '<a class="button secondary" href="#auth/child-login">Child sign in</a></div>' + (window.MYRANK_CONFIG?.tutorsEnabled ? '<p class="small mt"><a href="#auth/onboarding?role=tutor">Joining with a tutor invitation?</a></p>' : '') + '</section>', 'Welcome to MyRank', {
    showDemo
  });
  return setupPage(`<section class="setup-welcome">
    <div><h1>Welcome to MyRank</h1><p>Choose how you’ll use MyRank to get started.</p></div>
    <img src="art/worlds/sunny.webp" alt="" width="640" height="440" fetchpriority="high">
  </section>
  <nav class="setup-roles" aria-label="Choose your role">${roleCards.map(([role, name, description, image]) => `
    <a class="setup-role setup-role-${role}" href="#${onboardingPath(role)}">
      <span class="setup-role-art"><img src="${image}" alt="" width="220" height="220"></span>
      <span class="setup-role-copy"><strong>${name}</strong><small>${description}</small></span>
      <span class="setup-role-arrow">${icon('arrow')}</span>
    </a>`).join('')}</nav><p class="small mt"><a href="#auth/child-login">Child sign in with a preview username</a></p>`, 'Welcome to MyRank', {
    showSignIn: !previewMode
  });
}
const setupSteps = [{
  label: 'Username',
  heading: 'What should we call you?'
}, {
  label: 'Avatar',
  heading: 'Choose your avatar'
}, {
  label: 'World',
  heading: 'Pick your world'
}];
async function learnerSetup(ctx, step) {
  const child = ctx.auth.child();
  const linked = child ? (await ctx.bootstrap()).learners[0] : null;
  const pending = !ctx.settings.previewMode && (!child || step === 'confirm') && studentDraft(ctx.state);
  const saved = pending || linked || {};
  const look = {
    username: saved.username || '',
    avatar: avatarChoices.some(avatar => avatar.id === saved.avatar) ? saved.avatar : avatarChoices[0].id,
    theme: learnerWorld(saved.theme).id
  };
  const appearanceOnly = step === 'appearance';
  const first = appearanceOnly ? 1 : 0;
  let active = child && pending ? 2 : first;
  const parentHandoff = !child && !ctx.settings.previewMode;
  return setupPage(`<div class="setup-layout">
    <section class="setup-card setup-student">
      <ol class="setup-steps" aria-label="Student setup steps"></ol>
      ${childPrivacySummary()}<form id="student-setup-form" class="setup-form"></form>
    </section>
    <aside class="setup-look" aria-label="Your preview">
      ${appearanceStage(look)}
      <strong data-setup-name></strong><small data-look-summary></small>
    </aside>
  </div>`, 'Set up your learning space', {
    showSignIn: !ctx.settings.previewMode && !child,
    mount(root) {
      const form = root.querySelector('#student-setup-form');
      const steps = root.querySelector('.setup-steps');
      const name = root.querySelector('[data-setup-name]');
      const preview = () => {
        paintLearnerAppearance(root, look);
        name.textContent = look.username || 'Your preview';
      };
      function draw(focus = false) {
        steps.innerHTML = setupSteps.map(({
          label
        }, index) => index < first ? '' : `<li ${index === active ? 'aria-current="step"' : ''} ${index < active ? 'data-complete' : ''}><span>${index < active ? icon('check') : index - first + 1}</span>${label}</li>`).join('');
        const chooser = active === 0 ? `<label class="field"><span>Your username</span><input name="username" autocomplete="off" autocapitalize="off" spellcheck="false" required minlength="3" maxlength="20" pattern="${usernamePattern}" value="${esc(look.username)}" aria-describedby="username-hint"></label>
            <p id="username-hint" class="small">Choose a nickname with 3 to 20 letters, numbers, dashes or underscores. Start with a letter or number.</p>` : `<fieldset class="look-fieldset"><legend class="sr-only">${setupSteps[active].heading}</legend><div class="look-${active === 1 ? 'avatar' : 'world'}-grid">${appearanceOptions(active === 1 ? 'avatar' : 'theme', active === 1 ? look.avatar : look.theme)}</div></fieldset>`;
        form.innerHTML = `<h1 tabindex="-1">${setupSteps[active].heading}</h1>${chooser}${errorOutput()}
          <div class="setup-actions">${active > first ? `<button type="button" class="button secondary" data-setup-back>${icon('back')} Back</button>` : appearanceOnly ? '' : `<a class="button secondary" href="#${onboardingPath()}">${icon('back')} Roles</a>`}
            <button type="submit" class="button">${active < 2 ? 'Continue' : parentHandoff ? 'Continue with a parent' : 'Start learning'} ${icon('arrow')}</button>
          </div>${child && !pending && !appearanceOnly ? '<a class="setup-later small" href="#child/home">Set up later</a>' : ''}`;
        const back = form.querySelector('[data-setup-back]');
        if (back) back.onclick = () => {
          active--;
          draw(true);
        };
        if (focus) {
          form.querySelector('h1').focus({
            preventScroll: true
          });
          root.ownerDocument.defaultView.scrollTo({
            top: 0,
            behavior: 'instant'
          });
        }
        preview();
      }
      form.oninput = ({
        target
      }) => {
        if (target.name === 'username') {
          look.username = target.value;
          name.textContent = look.username || 'Your preview';
        }
        if (target.name === 'avatar' || target.name === 'theme') {
          look[target.name] = target.value;
          preview();
        }
      };
      form.onsubmit = async event => {
        event.preventDefault();
        if (active === 0) look.username = form.elements.username.value.trim();
        if (!appearanceOnly && !validUsername.test(look.username)) {
          formError(form, 'Choose a username with 3 to 20 characters. Start with a letter or number.');
          return;
        }
        if (active < 2) {
          active++;
          draw(true);
          return;
        }
        if (parentHandoff) {
          rememberStudentDraft(ctx.state, {
            ...look
          });
          ctx.navigate(onboardingPath('parent'));
          return;
        }
        const controls = [...form.elements];
        controls.forEach(control => {
          control.disabled = true;
        });
        form.setAttribute('aria-busy', 'true');
        try {
          if (!ctx.auth.child()) await ctx.auth.openPreview('child');
          const appearance = {
            p_avatar: look.avatar,
            p_theme: look.theme
          };
          if (appearanceOnly) await ctx.rpc('save_child_appearance', appearance);else await ctx.rpc('complete_learner_onboarding', {
            ...appearance,
            p_username: look.username
          });
          if (!ctx.settings.previewMode) rememberStudentDraft(ctx.state, null);
          ctx.state.boot = null;
          if (root.contains(form)) ctx.navigate('child/home', true);
        } catch (error) {
          formError(form, ctx.error(error));
          controls.forEach(control => {
            control.disabled = false;
          });
          form.setAttribute('aria-busy', 'false');
        }
      };
      draw();
    }
  });
}
function adultEntry(ctx, role, draft) {
  const parent = role === 'parent';
  const previewMode = ctx.settings.previewMode;
  const title = parent ? 'Set up your family' : previewMode ? 'Set up your tutor workspace' : 'Set up your tutor account';
  const step = parent ? 'learner' : 'invite';
  const copy = parent ? previewMode ? 'Add a sample learner or open an existing learning profile.' : 'Sign in or create a parent account to add or open a private learning profile.' : previewMode ? 'Try a sample invitation to see how a tutor connects to a learner.' : 'Use the email address the parent sent your invitation to. After signing in, accept the invitation to connect to the learner.';
  const actions = previewMode ? `<button class="button" type="button" data-action="onboard-preview">Continue to ${parent ? 'learner setup' : 'the invitation'} ${icon('arrow')}</button>` : `<a class="button" href="#auth/signup?role=${role}">Create ${role} account ${icon('arrow')}</a>
       <a class="button secondary" href="#auth/login?role=${role}">Sign in</a>`;
  return setupPage(`<section class="setup-card setup-adult">
    <a class="setup-back small" href="#${onboardingPath()}">${icon('back')} Choose a role</a>
    <h1>${title}</h1><p>${copy}</p>
    ${draft && parent ? `<p class="setup-draft"><strong>${esc(draft.username)}</strong> has chosen a look. Open their learning profile after signing in.</p>` : ''}
    <div class="setup-actions">${actions}</div>
  </section>`, title, {
    showSignIn: !previewMode,
    actions: {
      async 'onboard-preview'(button) {
        if (!ctx.settings.previewMode) return;
        button.disabled = true;
        try {
          await ctx.auth.openPreview(role);
          ctx.state.boot = null;
          ctx.navigate(onboardingPath(role, step));
        } finally {
          button.disabled = false;
        }
      }
    }
  });
}
function tutorSetup(ctx, boot) {
  const pending = pendingInvitation();
  return setupPage(`<section class="setup-card setup-adult">
    <h1>Connect to a learner</h1>
    <p>Use the private invitation from the learner’s parent or guardian.</p>
    ${ctx.settings.previewMode ? `<p class="small">Use the sample invitation to open the fictional tutor workspace.</p><div class="setup-actions"><a class="button" href="#adult/home">Use sample invitation ${icon('arrow')}</a></div>` : `<form id="tutor-setup-form" class="setup-form">
        <label class="field"><span>Invitation link or code</span><input name="invite" autocomplete="off" required value="${esc(pending)}"></label>
        ${errorOutput()}<div class="setup-actions"><button class="button" type="submit">Accept invitation ${icon('arrow')}</button>
        ${boot.learners?.length ? '<a class="button secondary" href="#adult/home">Open dashboard</a>' : ''}</div>
      </form><p class="small setup-later">Waiting for an invitation? Ask the parent to send a link to the email you used to sign in.</p>`}
  </section>`, 'Tutor invitation', {
    showSignIn: false,
    mount(root) {
      const form = root.querySelector('#tutor-setup-form');
      if (!form) return;
      form.onsubmit = async event => {
        event.preventDefault();
        busy(form, true);
        try {
          const token = invitationToken(form.elements.invite.value);
          await ctx.rpc('accept_tutor_onboarding_invite', {
            p_token: token
          });
          try {
            sessionStorage.removeItem('myrank.pendingInvite');
          } catch {/* Access has already been saved. */}
          ctx.state.boot = null;
          ctx.toast('Your learner connection is ready.');
          if (root.contains(form)) ctx.navigate('adult/home', true);
        } catch (error) {
          formError(form, ctx.error(error));
          busy(form, false);
        }
      };
    }
  });
}
export async function onboardingView(ctx, route) {
  const query = new URLSearchParams(route.split('?')[1]);
  const role = query.get('role');
  const step = query.get('step');
  if (role === 'tutor' && !ctx.settings.previewMode && !ctx.settings.tutorsEnabled) return setupPage('<section class="setup-card"><h1>Tutor access is not available yet.</h1><a href="#auth/login">Back to sign in</a></section>', 'Tutor access');
  if (role === 'student') {
    if (!ctx.auth.child() && !ctx.settings.previewMode) {
      ctx.navigate('auth/child-login', true);
      return {
        title: 'Child sign in',
        html: ''
      };
    }
    return learnerSetup(ctx, !ctx.settings.previewMode ? 'appearance' : step);
  }
  if (role !== 'parent' && role !== 'tutor') {
    return rolePicker(ctx.settings.previewMode, window.MYRANK_CONFIG?.demoAvailable === true);
  }
  const draft = ctx.settings.previewMode ? null : studentDraft(ctx.state);
  if (ctx.auth.current() && (!ctx.settings.previewMode || step)) {
    const boot = await ctx.bootstrap();
    if (role === 'parent' && boot.profile.role === 'parent') {
      const form = await familyLearnerForm(ctx, boot.learners || []);
      return setupPage('<div class="setup-layout setup-family">' + form.content + '</div>', 'Set up a child', {
        showSignIn: false,
        mount: form.mount
      });
    }
    if (role === 'tutor' && ['parent', 'tutor'].includes(boot.profile.role)) return tutorSetup(ctx, boot);
    return setupPage(`<section class="setup-card setup-adult"><h1>Your account is ready</h1><a class="button mt" href="#adult/home">Open your workspace ${icon('arrow')}</a></section>`, 'Your workspace');
  }
  return adultEntry(ctx, role, draft);
}
