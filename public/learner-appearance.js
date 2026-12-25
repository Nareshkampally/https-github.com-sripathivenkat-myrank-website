import { avatarChoices, avatarDrawing } from './avatar-art.js';
import { learnerWorld, worldChoices, worldArtwork } from './learner-worlds.js';
import { icon } from './ui.js';
const worldProperties = ['accent', 'deep', 'tint', 'canvas', 'spark'];
const avatarChoice = id => avatarChoices.find(choice => choice.id === id) || avatarChoices[0];
export function worldCompanion(learner, className) {
  const avatar = avatarChoice(learner.avatar);
  return `<span class="${className}" data-look-avatar>${avatarDrawing(avatar.id)}</span>
    <span class="world-companion-label"><strong data-look-avatar-name>${avatar.name}</strong><small data-look-world>${learnerWorld(learner.theme).name}</small></span>`;
}
export function appearanceStage(learner, className = '') {
  return `<div class="look-stage ${className}" aria-hidden="true">
    <div class="look-scenery" data-look-art>${worldArtwork(learner.theme, 'eager')}</div>
    <span class="look-portrait" data-look-avatar>${avatarDrawing(learner.avatar)}</span>
  </div>`;
}
export const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
export function syncWorldVideo(root) {
  const document = root.ownerDocument;
  const current = root.querySelector(':scope > .world-background-video');
  const enabled = root.dataset.learnerWorld === 'ocean' && root.querySelector('.child-shell') && !document.documentElement.matches('.reduce-motion, .contrast-high') && !document.defaultView.matchMedia(reducedMotionQuery).matches;
  if (!enabled) {
    current?.pause();
    current?.remove();
    return;
  }
  if (current) return;
  const video = document.createElement('video');
  video.className = 'world-background-video';
  video.setAttribute('aria-hidden', 'true');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.addEventListener('playing', () => {
    video.dataset.playing = '';
  }, {
    once: true
  });
  video.addEventListener('error', () => video.remove(), {
    once: true
  });
  video.src = 'art/environments/ocean-loop.mp4';
  root.prepend(video);
  video.play().catch(() => video.remove());
}
export function paintLearnerAppearance(root, learner) {
  const modalHost = root.ownerDocument.getElementById('modal-root');
  const surfaces = modalHost ? [root, modalHost] : [root];
  if (!learner) {
    for (const surface of surfaces) {
      delete surface.dataset.learnerWorld;
      worldProperties.forEach(property => surface.style.removeProperty(`--world-${property}`));
      surface.style.removeProperty('--world-landscape');
      surface.style.removeProperty('--world-avatar');
    }
    syncWorldVideo(root);
    return;
  }
  const world = learnerWorld(learner.theme);
  const avatar = avatarChoice(learner.avatar);
  for (const surface of surfaces) {
    surface.dataset.learnerWorld = world.id;
    worldProperties.forEach(property => surface.style.setProperty(`--world-${property}`, world[property]));
    surface.style.setProperty('--world-landscape', `url("art/environments/${world.id}.webp")`);
    surface.style.setProperty('--world-avatar', `url("art/avatars/${avatar.id}.webp")`);
  }
  syncWorldVideo(root);
  const portrait = avatarDrawing(avatar.id);
  root.querySelectorAll('[data-look-avatar]').forEach(element => {
    if (element.querySelector('img')?.getAttribute('src') !== `art/avatars/${avatar.id}.webp`) element.innerHTML = portrait;
  });
  root.querySelectorAll('[data-look-avatar-name]').forEach(element => {
    element.textContent = avatar.name;
  });
  root.querySelectorAll('[data-look-art]').forEach(element => {
    const image = element.querySelector('img');
    if (image) image.setAttribute('src', `art/worlds/${world.id}.webp`);
  });
  root.querySelectorAll('[data-look-world]').forEach(element => {
    element.textContent = world.name;
  });
  root.querySelectorAll('[data-look-summary]').forEach(element => {
    element.textContent = `${avatar.name} · ${world.name}`;
  });
}
export function appearanceOptions(kind, selected) {
  if (kind === 'avatar') return avatarChoices.map(choice => `<label class="look-option avatar-choice">
    <input type="radio" name="avatar" value="${choice.id}" ${choice.id === avatarChoice(selected).id ? 'checked' : ''}>
    <span class="look-choice-art">${avatarDrawing(choice.id)}</span>
    <span class="look-choice-name">${choice.name}</span>
  </label>`).join('');
  return worldChoices.map(world => `<label class="look-option world-choice">
    <input type="radio" name="theme" value="${world.id}" ${world.id === learnerWorld(selected).id ? 'checked' : ''}>
    <span class="look-world-art">${worldArtwork(world.id)}</span>
    <span class="look-choice-name">${world.name}</span>
    <span class="look-choice-detail">${world.description}</span>
  </label>`).join('');
}
export function appearanceView(ctx, learner, picker = 'avatar') {
  const showWorlds = picker === 'theme';
  const savedAvatar = avatarChoice(learner.avatar);
  const savedWorld = learnerWorld(learner.theme);
  return {
    title: 'Make it mine',
    content: `<section class="look-intro">
      <div class="look-intro-copy">
        <h1>Make it mine!</h1><p>Choose your avatar and world.</p>
        <div class="look-current"><strong data-look-summary>${savedAvatar.name} · ${savedWorld.name}</strong></div>
      </div>${appearanceStage(learner, 'look-intro-art')}
    </section>
    <form id="learner-look-form" class="look-form">
      <div class="look-picker-nav" aria-label="Choose what to change">
        <button type="button" data-look-picker="avatar" aria-controls="look-avatars" aria-pressed="${!showWorlds}">Avatars</button>
        <button type="button" data-look-picker="theme" aria-controls="look-worlds" aria-pressed="${showWorlds}">Worlds</button>
      </div>
      <fieldset id="look-avatars" class="look-fieldset" data-look-panel="avatar" ${showWorlds ? 'hidden' : ''}><legend class="sr-only">Choose your avatar</legend><div class="look-avatar-grid">${appearanceOptions('avatar', learner.avatar)}</div></fieldset>
      <fieldset id="look-worlds" class="look-fieldset" data-look-panel="theme" ${showWorlds ? '' : 'hidden'}><legend class="sr-only">Choose your world</legend><div class="look-world-grid">${appearanceOptions('theme', learner.theme)}</div></fieldset>
      <div class="look-save-row">
        <p id="look-save-status" role="status">Your favourites will be here when you come back.</p>
        <button class="button" type="submit">Save my look ${icon('check')}</button>
      </div>
    </form>`,
    mount(root) {
      const form = root.querySelector('#learner-look-form');
      const status = form.querySelector('#look-save-status');
      const submit = form.querySelector('button[type="submit"]');
      const fields = [...form.querySelectorAll('fieldset')];
      const pickers = [...form.querySelectorAll('[data-look-picker]')];
      const selection = () => Object.fromEntries(new FormData(form));
      for (const picker of pickers) {
        picker.onclick = () => {
          const name = picker.dataset.lookPicker;
          for (const button of pickers) button.setAttribute('aria-pressed', String(button === picker));
          for (const field of fields) field.hidden = field.dataset.lookPanel !== name;
        };
      }
      form.onchange = () => {
        paintLearnerAppearance(root, selection());
        status.textContent = 'Like this look? Save it to keep it.';
      };
      form.onsubmit = async event => {
        event.preventDefault();
        const look = selection();
        submit.disabled = true;
        fields.forEach(field => {
          field.disabled = true;
        });
        status.textContent = 'Saving your look…';
        try {
          const saved = await ctx.rpc('save_child_appearance', {
            p_avatar: look.avatar,
            p_theme: look.theme
          });
          learner.avatar = saved.avatar;
          learner.theme = saved.theme;
          if (root.contains(form)) {
            paintLearnerAppearance(root, learner);
            status.textContent = 'Saved! This look is yours.';
          }
        } catch (error) {
          status.textContent = `Your look couldn't be saved. ${ctx.error(error)}`;
        } finally {
          submit.disabled = false;
          fields.forEach(field => {
            field.disabled = false;
          });
        }
      };
    }
  };
}
