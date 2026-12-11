#!/usr/bin/env node
/* video-quality.cjs (MyWellness 2026-12-11, Eli: "looks substantially more grainy and less HD than the original site"):
 * a self-hosted background/hero video must carry enough bitrate for the size it is shown at. MyWellness's hero is the
 * client's own 1280x720 file at 380 kbps (byte-identical to live's since their 12/8 swap from a YouTube HD background);
 * stretched across a desktop screen it looks soft and grainy. Re-encoding cannot add detail: the fix is a better source.
 * Fails any .mp4/.webm in dist/ that is wider than 960px with under 0.06 bits per pixel per frame (about 1.6 Mbps at
 * 720p30, 3.7 Mbps at 1080p30), or narrower than 1280px while shown as a page background. Needs ffprobe on PATH.
 *   node video-quality.cjs <dist>      exit 1 on a low-quality video
 */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const dist = path.resolve(process.argv[2] || 'dist'); const vids = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(mp4|webm|mov)$/i.test(e.name)) vids.push(f); } })(dist);
if (!vids.length) { console.log('video-quality: no self-hosted video in dist'); process.exit(0); }
const probe = cp.spawnSync('ffprobe', ['-version'], { encoding: 'utf8' }); if (probe.error) { console.log('video-quality: ffprobe not found on PATH'); process.exit(2); }
// which videos are page backgrounds (Elementor hosted background video)
const bgNames = new Set(); (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(_astro|wp-content|media)$/.test(e.name)) walk(f); } else if (e.name === 'index.html') for (const m of fs.readFileSync(f, 'utf8').matchAll(/background-video[^>]*?src="([^"]+)"|data-src="([^"]+\.(?:mp4|webm))"|background_video_link[^,]*?([\w-]+\.(?:mp4|webm))/g)) bgNames.add(path.basename(m[1] || m[2] || m[3])); } })(dist);
const bad = [];
for (const v of vids) {
  const r = cp.spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,bit_rate,r_frame_rate:format=bit_rate', '-of', 'json', v], { encoding: 'utf8' });
  let j = {}; try { j = JSON.parse(r.stdout); } catch {} const s = (j.streams || [])[0] || {}; const w = +s.width || 0, h = +s.height || 0;
  const [a, b] = String(s.r_frame_rate || '30/1').split('/').map(Number); const fps = b ? a / b : 30; const kbps = Math.round((+s.bit_rate || +(j.format || {}).bit_rate || 0) / 1000);
  const bpp = w && h ? (kbps * 1000) / (w * h * fps) : 0; const rel = path.relative(dist, v).replace(/\\/g, '/'); const bg = bgNames.has(path.basename(v));
  const why = []; if (w > 960 && bpp < 0.06) why.push(`${kbps} kbps at ${w}x${h} (${bpp.toFixed(3)} bits/pixel/frame, needs >= 0.06)`); if (bg && w < 1280) why.push(`page background only ${w}px wide`);
  if (why.length) bad.push(`${rel}${bg ? ' (page background)' : ''}: ${why.join('; ')}. Ask the client for the original export (1080p, 4-8 Mbps) and encode a web copy; re-encoding this file cannot sharpen it`);
  else console.log(`ok   ${rel}: ${w}x${h} ${kbps} kbps`);
}
for (const x of bad) console.log('FAIL ' + x);
console.log(`video-quality: ${vids.length} video(s), ${bad.length} low quality`); process.exit(bad.length ? 1 : 0);
