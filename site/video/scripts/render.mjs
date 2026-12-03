// Renders every landing video to out/<id>.mp4, out/<id>.webm and out/<id>.jpg, and writes out/manifest.json
// Usage: npm run render [-- --only=hero,start]
import { spawnSync } from 'node:child_process';
import { mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, getCompositions, openBrowser, renderMedia, renderStill } from '@remotion/renderer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'out');
const remotionBin = path.join(root, 'node_modules', '.bin', 'remotion');

// quality knobs; lower CRF is sharper and heavier
const MP4_CRF = Number(process.env.VIDEO_MP4_CRF ?? 20);
const WEBM_CRF = Number(process.env.VIDEO_WEBM_CRF ?? 30);

const only = process.argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',').filter(Boolean);

const mb = (file) => `${(statSync(file).size / 1024 / 1024).toFixed(2)} MB`;

// Remotion's bundled ffmpeg, so CI needs no system ffmpeg
const ffmpeg = (args) => {
  const r = spawnSync(remotionBin, ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};

const started = Date.now();
mkdirSync(out, { recursive: true });
await ensureBrowser();

console.log('Bundling…');
const serveUrl = await bundle({ entryPoint: path.join(root, 'src', 'index.ts') });
const browser = await openBrowser('chrome');

try {
  const compositions = await getCompositions(serveUrl, { puppeteerInstance: browser });
  if (only) {
    const missing = only.filter((id) => !compositions.some((c) => c.id === id));
    if (missing.length) throw new Error(`Unknown composition: ${missing.join(', ')}`);
  }

  // the manifest always lists every composition, in page order; --only limits what renders
  const manifest = {
    videos: Object.fromEntries(
      compositions.map(({ id, fps, width, height, durationInFrames, defaultProps }) => [
        id,
        {
          duration: Number((durationInFrames / fps).toFixed(3)),
          width,
          height,
          steps: (defaultProps.steps ?? []).map((s) => ({ label: s.label, start: Number((s.startFrame / fps).toFixed(3)) })),
        },
      ]),
    ),
  };

  for (const comp of compositions.filter((c) => !only || only.includes(c.id))) {
    const t0 = Date.now();
    const { id, width, height, durationInFrames } = comp;
    const { posterFrame = Math.floor(durationInFrames / 2) } = comp.defaultProps;
    const mp4 = path.join(out, `${id}.mp4`);
    const webm = path.join(out, `${id}.webm`);
    const jpg = path.join(out, `${id}.jpg`);

    console.log(`\n${id}: ${durationInFrames} frames at ${width}x${height}`);
    let last = -1;
    await renderMedia({
      composition: comp,
      serveUrl,
      puppeteerInstance: browser,
      codec: 'h264',
      crf: MP4_CRF,
      x264Preset: 'slow',
      pixelFormat: 'yuv420p',
      muted: true,
      outputLocation: mp4,
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 10) * 10;
        if (pct !== last) {
          last = pct;
          process.stdout.write(`  ${pct}%`);
        }
      },
    });
    process.stdout.write('\n');

    ffmpeg(['-i', mp4, '-c:v', 'libvpx-vp9', '-crf', String(WEBM_CRF), '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-pix_fmt', 'yuv420p', '-an', webm]);
    await renderStill({ composition: comp, serveUrl, puppeteerInstance: browser, frame: posterFrame, output: jpg, imageFormat: 'jpeg', jpegQuality: 82 });

    console.log(`  ${id}.mp4 ${mb(mp4)} · ${id}.webm ${mb(webm)} · ${id}.jpg ${mb(jpg)} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }

  // written whole, then renamed, so a failed run never leaves half a manifest
  const manifestPath = path.join(out, 'manifest.json');
  const tmpPath = `${manifestPath}.tmp`;
  writeFileSync(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmpPath, manifestPath);
  console.log(`\nWrote ${path.relative(process.cwd(), manifestPath)} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
} finally {
  await browser.close({ silent: true });
}
