// `node scripts/screenshot.mts <page.html[?query]> <width>x<height> <out.png>` — a page in this
// repository drawn to a png of exactly that size: the link cards and the icons.
//
// a headless browser's own --screenshot cannot do the icons, since its window is never narrower
// than about 500px and the shot comes out cropped from a wider page. so this drives the browser
// over its debugging protocol and sets the viewport itself. BROWSER names any chromium; the
// default is where windows keeps edge
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

interface Target {
  type: string;
  webSocketDebuggerUrl: string;
}

const [page = '', size = '', out = ''] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);

if (!page || !out || !width || !height) {
  throw new Error('usage: node scripts/screenshot.mts <page.html[?query]> <width>x<height> <out.png>');
}

const [file, query] = page.split('?');
const url = pathToFileURL(path.resolve(file)).href + (query ? `?${query}` : '');

const browser = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(path.join(tmpdir(), 'screenshot-'));
const port = 9300 + Math.floor(Math.random() * 600);

const child = spawn(browser, [
  '--headless=new', '--hide-scrollbars', `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`, 'about:blank',
]);

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

try {
  // the debugging endpoint takes a moment to come up
  let targets: Target[] | null = null;

  for (let tries = 0; !targets && tries < 50; tries += 1) {
    targets = await fetch(`http://127.0.0.1:${port}/json/list`)
      .then(response => response.json() as Promise<Target[]>)
      .catch(() => wait(200).then(() => null));
  }

  const tab = targets?.find(target => target.type === 'page');

  if (!tab) {
    throw new Error(`no page to draw in: is ${browser} a chromium?`);
  }

  const socket = new WebSocket(tab.webSocketDebuggerUrl);

  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));

  let lastId = 0;

  type Result = Record<string, string>;

  const send = (method: string, params: object = {}) => new Promise<Result>(resolve => {
    const id = ++lastId;

    const answer = (event: MessageEvent<string>) => {
      const reply = JSON.parse(event.data) as { id?: number; result: Result };

      if (reply.id === id) {
        socket.removeEventListener('message', answer);
        resolve(reply.result);
      }
    };

    socket.addEventListener('message', answer);
    socket.send(JSON.stringify({ id, method, params }));
  });

  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });

  // the faces load from disk, so a moment is plenty
  await wait(1500);

  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });

  writeFileSync(out, Buffer.from(data, 'base64'));
  socket.close();
}
finally {
  child.kill();

  // windows holds the profile until the browser has finished exiting
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
