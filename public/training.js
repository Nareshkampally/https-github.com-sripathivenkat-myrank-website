import { avatarDrawing } from './avatar-art.js';
const examples = [['Mathematics', 'What is 24 + 18?', ['Split 18 into 10 and 8. What is 24 plus 10?', 'Now add 8 to 34. Count on 6 to reach 40, then 2 more.', '24 + 18 = 42. Check by taking 18 away from 42.']], ['English', 'Which word is the adverb in “The fox ran quietly”?', ['Find the action first. What did the fox do?', 'The action is “ran”. Which word tells you how the fox ran?', '“Quietly” is the adverb. It describes how the fox ran.']], ['Verbal Reasoning', 'Kitten is to cat as puppy is to what?', ['How are a kitten and a cat connected?', 'A kitten grows into a cat. What does a puppy grow into?', 'A dog. Both pairs link a young animal to its adult form.']], ['Non-Verbal Reasoning', 'What comes next? Circle, triangle, triangle, circle, triangle, …', ['Look for a group that starts again at the second circle.', 'The group is circle, triangle, triangle. How many triangles have you seen since the last circle?', 'A triangle completes the second group of three.']]];
export function hints(question) {
  const example = examples.find(([, q]) => q === question);
  if (example) return example[2];
  const match = question.match(/^(?:what is |calculate |solve )?(\d{1,5})\s*([+\-x*×÷/])\s*(\d{1,5})\s*[=?]?$/i);
  if (match) {
    const a = Number(match[1]),
      b = Number(match[3]),
      op = match[2].toLowerCase();
    if (!b && '/÷'.includes(op)) return ['You cannot divide by zero. Check the question again.'];
    const [tip, step, value] = op === '+' ? ['Try adding in parts.', 'Add ' + (b - b % 10) + ' to ' + a + ', then add ' + b % 10 + '.', a + b] : op === '-' ? ['Take away in parts.', 'Subtract ' + (b - b % 10) + ' from ' + a + ', then take away ' + b % 10 + '.', a - b] : '/÷'.includes(op) ? ['Think of equal groups.', 'What number times ' + b + ' gives ' + a + '?', a / b] : ['Think of equal groups.', 'Split ' + b + ' into ' + (b - b % 10) + ' and ' + b % 10 + '. Multiply each by ' + a + ' and add the results.', a * b];
    return [tip, step, a + ' ' + op + ' ' + b + (Number.isInteger(value) ? ' = ' + value : ' is about ' + Number(value.toFixed(4))) + '.'];
  }
  return ['I can guide you through this in demo mode. What is the question asking you to find?', 'Pick out the numbers, key words or shapes. What connects them?', 'Try one small step, then check it against the question. For a worked example, choose a subject above.'];
}
export function trainingView(ctx) {
  const photo = globalThis.location?.hash.includes('photo=1');
  const content = `<section class="coach">
    <a href="#child/home">← My Home</a>
    <header><span class="coach-face">${avatarDrawing('owl')}</span><div><h1>AI Training</h1>
    <p>Demo tutor · Try a worked example or simple arithmetic.</p></div>
    <strong data-credit>Checking credits…</strong></header>
    <div class="coach-card">
    <p>Choose a question to practise</p>
    <div class="coach-tools">${examples.map(([name], i) => `<button class="button secondary small" data-example="${i}">${name}</button>`).join('')}</div>
    <div role="log" aria-label="Our conversation"></div>
    <details ${photo ? 'open' : ''}><summary>Upload a Question</summary>
    <p>Choose one printed question for MyRank to read. Check the text before sending. Leave out faces, names and school details.</p>
    <div class="coach-tools">
    <button class="button secondary small" data-pick="camera">Take a Photo</button>
    <button class="button secondary small" data-pick="upload">Choose a Photo</button>
    <input type="file" accept="image/*" capture="environment" hidden id="camera">
    <input type="file" accept="image/*" hidden id="upload"></div>
    <img hidden alt="Your question" data-image>
    <button hidden class="text-button" data-remove>Remove Photo</button>
    </details>
    <form><label for="coach-input">Your question or next step</label>
    <textarea id="coach-input" maxlength="1200" rows="3" required placeholder="What would you like help with?"></textarea>
    <p role="status"></p>
    <div class="coach-tools"><button class="button" type="submit">Send</button>
    <button class="button secondary" type="button" data-hint hidden>Next Hint</button>
    <button class="text-button" type="button" data-reset>New Question</button></div></form>
    <small>1 credit per reply · 3 per successful scan · Resets on the first of each month. This demo gives pre-written hints. Leaving clears your chat.</small>
    </div></section>`;
  return {
    content,
    mount(root) {
      const el = root.querySelector('.coach'),
        find = s => el.querySelector(s);
      const input = find('textarea'),
        status = find('[role=status]'),
        log = find('[role=log]'),
        image = find('img[data-image]');
      let steps = [],
        index = 0,
        busy = false,
        balance,
        closed = false;
      const controller = new AbortController();
      function refresh() {
        const blocked = !balance || balance.locked || !balance.remaining;
        el.querySelectorAll('button').forEach(btn => btn.disabled = busy || blocked && !btn.matches('[data-remove],[data-reset]'));
        input.disabled = busy || blocked;
        find('[data-hint]').hidden = !steps.length || index >= steps.length;
        find('[data-remove]').hidden = image.hidden;
        if (!balance) return;
        find('[data-credit]').textContent = balance.locked ? 'Training paused' : balance.remaining + ' / ' + balance.cap + ' credits left';
        if (balance.locked) status.textContent = 'Finish your independent or timed activity first.';else if (!balance.remaining) status.textContent = 'All credits used. Come back next month.';
      }
      async function run(fn) {
        if (busy) return;
        busy = true;
        status.textContent = '';
        refresh();
        try {
          await fn();
        } catch {
          status.textContent = 'Could not connect to training. Try again in a moment.';
          if (!balance) find('[data-credit]').textContent = 'Unavailable';
        } finally {
          busy = false;
          refresh();
        }
      }
      const credit = p_action => ctx.rpc('training_credits', {
        p_action
      });
      run(async () => {
        balance = await credit('balance');
      });
      function clearImage() {
        image.hidden = true;
        image.removeAttribute('src');
      }
      function reset() {
        clearImage();
        steps = [];
        index = 0;
        log.replaceChildren();
        status.textContent = '';
        input.value = '';
        refresh();
      }
      function say(who, text) {
        const msg = document.createElement('p');
        msg.dataset.from = who;
        msg.textContent = who + ' · ' + text;
        log.append(msg);
      }
      function send(text) {
        if (!text || busy) return;
        run(async () => {
          balance = await credit('reply');
          if (!balance.ok || closed) return;
          if (!steps.length || index >= steps.length || /\?$/.test(text) && text !== 'Next hint?') {
            steps = hints(text);
            index = 0;
          }
          say('You', text);
          say('Tutor', steps[index++]);
          input.value = '';
          log.lastChild.scrollIntoView({
            block: 'nearest'
          });
        });
      }
      find('form').addEventListener('submit', e => {
        e.preventDefault();
        send(input.value.trim());
      });
      el.onclick = e => {
        const btn = e.target.closest('button');
        if (!btn || busy) return;
        if (btn.dataset.pick) find('#' + btn.dataset.pick).click();
        if (btn.hasAttribute('data-remove')) {
          clearImage();
          refresh();
        }
        if (btn.hasAttribute('data-reset')) reset();
        if (btn.hasAttribute('data-hint')) send('Next hint?');
        if (btn.hasAttribute('data-example')) {
          reset();
          input.value = examples[btn.dataset.example][1];
          input.focus();
        }
      };
      el.onchange = e => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        run(async () => {
          if (file.size > 12000000 || !file.type.startsWith('image/')) {
            status.textContent = 'Choose a photo under 12 MB.';
            return;
          }
          if (balance.remaining < 3) {
            status.textContent = 'A scan needs 3 credits. You can type your question instead.';
            return;
          }
          status.textContent = 'Reading your question…';
          try {
            const bitmap = await createImageBitmap(file);
            const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(bitmap.width * scale);
            canvas.height = Math.round(bitmap.height * scale);
            const pen = canvas.getContext('2d');
            pen.fillStyle = 'white';
            pen.fillRect(0, 0, canvas.width, canvas.height);
            pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close();
            if (closed) return;
            reset();
            image.src = canvas.toDataURL('image/jpeg', 0.87);
            image.hidden = false;
            const cfg = window.MYRANK_CONFIG;
            const local = cfg.previewMode && cfg.supabaseUrl?.endsWith('/__preview');
            if (!cfg.supabaseUrl || !local && cfg.previewMode) {
              status.textContent = 'This sample has no scanner. Type the question below. No scan credit used.';
              return;
            }
            status.textContent = 'Reading your question...';
            const {
              width,
              height
            } = canvas;
            let payload = {
              image: image.src.split(',')[1]
            };
            if (!local) {
              // Send only greyscale pixels. EXIF and original filenames stay on the device.
              const rgba = pen.getImageData(0, 0, width, height).data;
              const gray = new Uint8Array(width * height);
              for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i * 4] + 2 * rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 4;
              let bytes = '';
              for (let i = 0; i < gray.length; i += 8192) bytes += String.fromCharCode(...gray.subarray(i, i + 8192));
              payload = {
                width,
                height,
                image: btoa(bytes)
              };
            }
            const response = await fetch(local ? '/__preview/scan' : cfg.supabaseUrl + '/functions/v1/training-scan', {
              method: 'POST',
              signal: controller.signal,
              headers: {
                'Content-Type': 'application/json',
                apikey: cfg.publishableKey
              },
              body: JSON.stringify({
                ...payload,
                p_child_token: ctx.auth.child().token
              })
            });
            if (!response.ok) throw Error();
            const result = await response.json();
            balance = result.credits;
            input.value = result.text;
            status.textContent = 'Check the words and symbols, then press Send.';
          } catch {
            status.textContent = 'I could not read that photo. Try a clearer picture or type the question.';
          }
        });
      };
      return () => {
        closed = true;
        controller.abort();
        clearImage();
      };
    }
  };
}
