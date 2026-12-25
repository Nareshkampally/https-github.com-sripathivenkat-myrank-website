import { parentPrivacySummary, childPrivacySummary } from './privacy-info.js';
import { esc, icon, logo, mascot, field, errorOutput, formError, busy, notice } from './ui.js';
import { onboardingPath, onboardingView, pendingInvitation, studentDraft } from './onboarding.js';
async function accountDestination(ctx, role, firstVisit) {
  if (pendingInvitation() && role !== 'tutor') return 'adult/accept';
  const boot = await ctx.bootstrap();
  if (role === 'tutor' || boot.profile.role === 'tutor' && (firstVisit || !boot.learners.length)) return onboardingPath('tutor', 'invite');
  if (boot.profile.role === 'parent' && (role === 'parent' || firstVisit || !boot.learners.length || studentDraft(ctx.state))) return onboardingPath('parent', 'learner');
  return 'adult/home';
}
export async function authView(ctx, route) {
  const [path, search] = route.split('?');
  const mode = path.split('/')[1] || 'login';
  const params = new URLSearchParams(search);
  const requestedRole = params.get('role');
  const role = requestedRole === 'tutor' || requestedRole === 'parent' ? requestedRole : null;
  const accountType = role || 'parent';
  if (role === 'tutor' && !ctx.settings.previewMode && !ctx.settings.tutorsEnabled) return {
    title: 'Tutor access',
    html: '<main id="main" class="setup-shell"><section class="setup-card"><h1>Tutor access is not available yet.</h1><p>Family learning is available for parents and guardians.</p><a class="button" href="#auth/login">Back to sign in</a></section></main>'
  };
  const loginPath = 'auth/login' + (role ? '?role=' + role : '');
  if (mode === 'onboarding') return onboardingView(ctx, route);
  if (mode === 'child-login') return {
    title: 'Child sign in',
    html: '<header class="setup-header">' + logo(onboardingPath()) + '<a class="button secondary small" href="#auth/login">Grown-up sign in</a></header>' + '<main id="main" class="setup-shell"><section class="setup-card setup-adult"><h1>Child sign in</h1>' + '<p>Use the username and password your grown-up set up for you.</p>' + childPrivacySummary() + '<form id="child-login-form" class="form">' + field('Username', 'username', 'text', 'required minlength="3" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"') + field('Password', 'password', 'password', 'required maxlength="72" autocomplete="current-password"') + errorOutput() + '<button class="button" type="submit">Open my learning space ' + icon('arrow') + '</button>' + '</form><p class="small mt">Need a password reset? Ask your grown-up.</p></section></main>',
    mount(root) {
      const form = root.querySelector('#child-login-form');
      form.onsubmit = async event => {
        event.preventDefault();
        const values = new FormData(form);
        busy(form, true);
        try {
          const session = await ctx.auth.signInChild(values.get('username'), values.get('password'));
          ctx.state.boot = null;
          ctx.state.attemptCache.clear();
          ctx.navigate(session.learner.appearance_ready_at ? 'child/home' : onboardingPath('student', 'appearance'), true);
        } catch (error) {
          formError(form, ctx.error(error));
          busy(form, false);
        }
      };
    }
  };
  if (mode === 'google-complete') {
    ctx.navigate(ctx.auth.current() ? await accountDestination(ctx, role, params.get('new') === '1') : loginPath, true);
    return {
      title: 'Opening your workspace',
      html: ''
    };
  }
  if (mode === 'ready') {
    ctx.navigate(ctx.auth.current() ? await accountDestination(ctx, null, true) : loginPath, true);
    return {
      title: 'Opening your workspace',
      html: ''
    };
  }
  let content, title;
  if (mode === 'help') {
    title = 'A little help';
    content = `<h2>Let’s get you settled</h2><p class="mb">A few useful things to know before you begin.</p><div class="help-grid"><details class="help-item" open><summary>Who creates an account?</summary><p>A parent or guardian creates the family account and adds each child. Tutors use an authorised account and an active learner invitation. Children do not need a personal email address.</p></details><details class="help-item"><summary>I haven’t received an email</summary><p>Check spam and the address you entered. Confirmation and recovery emails depend on the service’s configured email provider. A failed email request does not mean an account is ready to use.</p></details><details class="help-item"><summary>Where are my answers saved?</summary><p>Connected learning saves answers to your secure account. Look for “Answer saved” in the question screen. If you lose your connection, keep the tab open and retry saving.</p></details><details class="help-item"><summary>What happens in the child’s space?</summary><p>Your grown-up session is signed out. The child receives a separate, limited learning session. Returning to family settings requires an adult to sign in again.</p></details></div><a class="button secondary full mt" href="#auth/login">Back to sign in</a>`;
  } else if (mode === 'signup') {
    title = `Create your ${accountType} account`;
    content = `<h2>${title}</h2><p>${accountType === 'tutor' ? 'Use the same email address as your learner invitation.' : 'Create your account, then add or open a learner profile.'}</p>${parentPrivacySummary()}<form class="form" id="auth-form">${field('Your name', 'name', 'text', 'autocomplete="name" required maxlength="80" placeholder="What should we call you?"')}${field('Your email', 'email', 'email', 'autocomplete="email" required maxlength="254" placeholder="you@example.com"')}${field('Create a password', 'password', 'password', 'autocomplete="new-password" required minlength="8" maxlength="128" pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,128}" title="Use at least 8 characters, including a number and a special character." placeholder="At least 8 characters, a number and a special character"')}<p class="small">Use a unique password. We’ll ask you to confirm your email before you start.</p><label class="checkbox"><input type="checkbox" name="adult" required><span>I’m a grown-up setting up or supporting a learner’s account.</span></label>${errorOutput()}<button type="submit" class="button full">Create my account ${icon('arrow')}</button></form><p class="auth-switch">Already have an account? <a href="#${loginPath}">Sign in</a></p>`;
  } else if (mode === 'recovery') {
    title = 'Password recovery';
    content = `${params.get('link') === 'invalid' ? notice('This email link has expired or has already been used. Request a new recovery email below, then open only the newest link.', 'warning') : ''}<h2>A fresh start.</h2><p>Enter your account email. If it’s registered, we’ll send recovery instructions.</p><form class="form" id="auth-form">${field('Your email', 'email', 'email', 'autocomplete="email" required placeholder="you@example.com"')}${errorOutput()}<button type="submit" class="button full">Send recovery email ${icon('mail')}</button></form><p class="auth-switch"><a href="#auth/login">Back to sign in</a></p>`;
  } else if (mode === 'new-password') {
    title = 'Choose a new password';
    content = `<h2>Choose a new password.</h2><p>Use at least 8 characters, including a number and a special character.</p><form class="form" id="auth-form">${field('New password', 'password', 'password', 'autocomplete="new-password" required minlength="8" maxlength="128" pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,128}" title="Use at least 8 characters, including a number and a special character."')}${field('Repeat your new password', 'confirm', 'password', 'autocomplete="new-password" required minlength="8" maxlength="128" pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,128}" title="Use at least 8 characters, including a number and a special character."')}${errorOutput()}<button type="submit" class="button full">Save password ${icon('check')}</button></form>`;
  } else if (mode === 'callback') {
    title = 'Confirm your email';
    content = `<h2>Check your email.</h2><p>Follow the confirmation link from your inbox, then sign in to your family space.</p><a href="#auth/login" class="button full mt">Go to sign in ${icon('arrow')}</a>`;
  } else {
    title = 'Welcome back';
    content = `<span class="eyebrow">Your family’s learning space</span><h2 class="mt">Welcome back.</h2><p>Sign in to your family learning space.</p>${!ctx.auth.configured() ? notice('Secure setup is still in progress. Sign-in will become available once this space is connected.', 'warning') : ''}<form class="form" id="auth-form">${field('Your email', 'email', 'email', 'autocomplete="username" required placeholder="you@example.com"')}${field('Password', 'password', 'password', 'autocomplete="current-password" required placeholder="Your password"')}<div class="row between"><span class="small muted">For parents, guardians & authorised tutors</span></div>${errorOutput()}<button type="submit" class="button full" ${!ctx.auth.configured() ? 'disabled' : ''}>Sign in ${icon('arrow')}</button><a class="small text-center" href="#auth/recovery">Forgot your password?</a></form><p class="auth-switch"><a href="#auth/signup?role=parent">Create a parent account</a> · <a href="#auth/child-login">Child sign in</a></p>`;
  }
  const googleControls = !ctx.settings.previewMode && ['login', 'signup'].includes(mode) ? '<section class="stack mt" data-google-signin hidden>' + parentPrivacySummary() + '<button type="button" class="button secondary full" data-google-button>Continue with Google</button>' + '<p class="form-error" data-google-error role="alert" hidden></p></section>' : '';
  const googleRetry = mode === 'login' && params.get('google') === 'retry' ? notice('Google sign-in didn’t complete. You can try again or sign in with your email.', 'warning') : '';
  return {
    title,
    html: `<header class="auth-header">${logo(onboardingPath())}<div class="row"><span class="small muted">Small steps. Growing confidence.</span><button class="icon-button" data-action="settings" aria-label="Reading preferences">${icon('settings')}</button><a class="icon-button" href="#auth/help" aria-label="Help signing in">${icon('help')}</a></div></header><main id="main" class="auth-shell"><section class="auth-story"><span class="eyebrow">11+ learning, with a clear next step</span><h1>Build confidence.<br><span>One discovery at a time.</span></h1><p>A focused place to practise, understand mistakes and see progress. Made for curious children and the grown-ups supporting them.</p><div class="auth-subject-map" aria-hidden="true"><div class="peach"><span class="subject-symbol">123</span>Mathematics</div><div class="blue"><span class="subject-symbol">Aa</span>English</div><div class="yellow"><span class="subject-symbol">AB</span>Verbal Reasoning</div><div class="lilac"><span class="subject-symbol">${icon('star')}</span>Non-Verbal Reasoning</div></div><div class="trust-points"><span>${icon('shield')} Private learner profiles</span><span>${icon('book')} Four core subjects</span></div></section><section class="auth-card" aria-label="Account access">${googleRetry}${content}${googleControls}</section></main><footer class="auth-footer"><a href="/privacy.html">Privacy</a><span>MyRank · Thoughtful learning for curious minds</span><span>Children’s learning stays in a separate, limited session.</span></footer>`,
    mount(root) {
      const google = root.querySelector('[data-google-signin]');
      if (google) {
        const button = google.querySelector('[data-google-button]');
        const feedback = google.querySelector('[data-google-error]');
        void ctx.auth.googleAvailable().then(available => {
          if (google.isConnected) google.hidden = !available;
        });
        button.onclick = async () => {
          button.disabled = true;
          feedback.hidden = true;
          try {
            await ctx.auth.signInWithGoogle(role, mode === 'signup');
          } catch (error) {
            feedback.textContent = ctx.error(error);
            feedback.hidden = false;
            button.disabled = false;
          }
        };
      }
      const form = root.querySelector('#auth-form');
      if (!form) return;
      form.onsubmit = async event => {
        event.preventDefault();
        busy(form, true);
        const data = new FormData(form);
        try {
          if (mode === 'signup') {
            const result = await ctx.auth.signUp(data.get('email'), data.get('password'), data.get('name'), accountType);
            if (result.access_token) {
              ctx.state.boot = null;
              ctx.navigate(await accountDestination(ctx, accountType, true));
            } else form.innerHTML = `${notice(studentDraft(ctx.state) && accountType === 'parent' ? 'Check your email to confirm your account, then return to this tab to sign in and finish the learner setup.' : 'Your account request was received. Check your email for the confirmation link, then sign in.')}<a class="button full" href="#${loginPath}">Go to sign in ${icon('arrow')}</a>`;
          } else if (mode === 'recovery') {
            await ctx.auth.recover(data.get('email'));
            form.innerHTML = `${notice('If that email is registered, recovery instructions have been requested. Check your inbox and spam folder.')}<a class="button secondary full" href="#auth/login">Back to sign in</a>`;
          } else if (mode === 'new-password') {
            if (data.get('password') !== data.get('confirm')) throw new Error('The passwords do not match yet. Please check both.');
            await ctx.auth.updatePassword(data.get('password'));
            ctx.toast('Your password has been updated.');
            ctx.navigate('adult/home');
          } else {
            await ctx.auth.signIn(data.get('email'), data.get('password'));
            ctx.state.boot = null;
            ctx.navigate(await accountDestination(ctx, role, false));
          }
        } catch (error) {
          formError(form, ctx.error(error));
          busy(form, false);
        }
      };
    }
  };
}
