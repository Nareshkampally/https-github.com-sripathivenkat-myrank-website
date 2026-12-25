import { createServer } from './dev.mjs';
import { createLocalPreview } from './local-preview.mjs';
if (process.env.NODE_ENV === 'production') throw new Error('Preview cannot run in production. Use npm start.');
console.log('Preparing local MyRank preview with fictional profiles...');
const preview = await createLocalPreview();
const server = createServer({
  preview
});
server.listen(Number(process.env.PORT || 8080), '127.0.0.1', () => {
  console.log('MyRank PREVIEW: http://127.0.0.1:' + server.address().port);
  console.log('Opens onboarding. Jump to Child / Parent / Tutor / Admin in the preview toolbar.');
  console.log('Fictional data only; changes reset when this server stops. Live Supabase sign-in is separate.');
});
server.on('error', async e => {
  console.error('Could not start preview: ' + e.message);
  await preview.close();
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => {
  await preview.close();
  process.exit(0);
}));
