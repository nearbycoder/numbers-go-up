#!/usr/bin/env node
// Redraws the share picture and touch icon from the real drums. Only needed when the hero changes.
import { execFileSync as x } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'ngu-share-'));
const shot = (url, w, h, o) => x('google-chrome-stable', ['--headless=new', `--user-data-dir=${T}/p`, '--hide-scrollbars', '--allow-file-access-from-files', '--virtual-time-budget=3000', `--window-size=${w},${h}`, `--screenshot=${o}`, url], { stdio: 'ignore', timeout: 400000 });
shot(`file://${R}/tools/share.html`, 1200, 630, `${T}/s.png`); x('magick', [`${T}/s.png`, '-quality', '88', `${R}/src/static/share.jpg`]);
fs.writeFileSync(`${T}/i.html`, `<body style="margin:0"><img src="file://${R}/src/static/favicon.svg" width="500" height="500">`); shot(`file://${T}/i.html`, 500, 500, `${T}/i.png`); x('magick', [`${T}/i.png`, '-resize', '180x180', `${R}/src/static/apple-touch-icon.png`]);
fs.rmSync(T, { recursive: true, force: true });
