// `npm run smoke` — the built app in a real browser, typed into: a lesson, a passage, two races.
// it wants a `react-router build` and a database with the texts in it, and takes about a minute.
//
// the tests render nothing, so what lives between the page, the socket and the focus is checked
// only here. each step is something that broke once without a test noticing. it types as a visitor
// with no account, so nothing is written to the database.
//
// BROWSER names any chromium, as it does for screenshot.mts; without it this takes the edge
// windows comes with, or an installed chrome

import { spawn } from 'node:child_process';

import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';

const PORT = 5552;
const ORIGIN = `http://localhost:${PORT}`;

// a cold start on windows spends most of a minute in the antivirus
const START_MS = 120_000;

// eslint-disable-next-line no-console
const say = (line: string) => console.log(line);

const check = (truth: boolean, otherwise: string) => {
  if (!truth) {
    throw new Error(otherwise);
  }
};

// the line as the characters it asks for: a space is drawn as a mark
const lineOf = async (page: Page) => (await page.getByRole('application').innerText())
  .replaceAll('\n', '')
  .replaceAll('·', ' ');

// the surface takes the focus by itself once the page is alive, which is also how to tell it is
const ready = (page: Page) => page.waitForFunction(
  () => document.activeElement?.getAttribute('role') === 'application',
);

const shows = (page: Page, pattern: RegExp) => page.waitForFunction(
  ([source, flags]) => new RegExp(source, flags).test(document.querySelector('main')!.innerText),
  [pattern.source, pattern.flags],
);

// a passage is a hundred characters at the least
const passage = (page: Page) => page.waitForFunction(() => (
  document.querySelector<HTMLElement>('[role=application]')!.innerText.length >= 100
));

const learn = async (page: Page) => {
  await page.goto(ORIGIN);

  // the hints a first visit opens on: Enter walks them, and the line has the focus after the last
  const hint = page.getByRole('dialog', { name: 'How this page works' });

  await hint.waitFor();
  // a click on the words took the focus off the card, and Enter then went to the line under it
  await hint.locator('p').click();
  await page.keyboard.press('Enter');
  await hint.getByText('2 of 2').waitFor();
  await page.keyboard.press('Enter');
  await ready(page);

  // listening before the first press, or the press can win
  await page.evaluate(() => window.addEventListener('keydown', e => {
    document.documentElement.dataset.kept = String(e.defaultPrevented);
  }));

  // firefox opens its quick find on these unless the line keeps them to itself
  for (const key of ['\'', '/']) {
    await page.keyboard.press(key);

    const kept = await page.evaluate(() => document.documentElement.dataset.kept);

    check(kept === 'true', `the browser was left to act on ${key}`);
  }

  const lesson = await lineOf(page);

  await page.keyboard.type(lesson.slice(0, 20));
  await page.locator('main a[href^="/help"]').first().click();
  await page.waitForURL('**/help*');
  await page.goBack();
  await ready(page);

  // from the first character: a half-typed lesson starts over once its page is left, so nothing
  // here is a typo. a line of its own, since each letter's card has a "recent accuracy"
  await page.keyboard.type(lesson, { delay: 10 });
  await shows(page, /^accuracy\s+100/im);

  // the rest of the hints wait for that lesson. typing on past its end leaves them where they are,
  // spaces included, and Escape ends them
  await hint.getByText('1 of 3').waitFor();
  await page.keyboard.type('ten eat ');
  check(await hint.getByText('1 of 3').isVisible(), 'typing on moved the hints after the lesson');
  await page.keyboard.press('Escape');
  await ready(page);
  check(!await hint.isVisible(), 'Escape left the hints up');
};

const practice = async (page: Page) => {
  await page.goto(`${ORIGIN}/practice`);
  await ready(page);
  await passage(page);

  // the keyboard's gear is the last on the page. a layout changed on the first passage of a
  // visit is the case that left the line empty
  const asked = page.waitForResponse(response => response.url().includes('/practice/next'));

  await page.locator('button[aria-expanded]').last().click();
  await page.getByRole('radio', { name: 'Dvorak' }).click();
  await asked;
  await passage(page);

  await page.keyboard.press('Escape');
  await page.getByRole('application').click();
  await page.keyboard.type(await lineOf(page), { delay: 10 });
  await shows(page, /passages\s+1/i);
};

const race = async (page: Page) => {
  // so that the connection can be cut from here
  await page.addInitScript(() => {
    const live: WebSocket[] = [];

    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);

        live.push(this);
      }
    };

    window.addEventListener('cut', () => live.forEach(socket => socket.close()));
  });

  // the lobby is fifteen seconds and the caret is there from the gun on
  const gun = () => page.locator('[role=application] [class*=caret]').first().waitFor();

  await page.goto(`${ORIGIN}/race`);
  await gun();

  const text = await lineOf(page);

  await page.keyboard.type(text.slice(0, 40), { delay: 20 });
  await page.evaluate(() => window.dispatchEvent(new Event('cut')));
  await page.keyboard.type(text.slice(40), { delay: 20 });

  // the rematch runs over the socket the first race ran over
  await page.getByRole('button', { name: 'Race again' }).click();
  await gun();
  await page.keyboard.type(await lineOf(page), { delay: 20 });
  await page.getByRole('button', { name: 'Race again' }).waitFor();
};

const answering = () => fetch(ORIGIN).then(response => response.ok, () => false);

// a server left over from another run would be the one checked
check(!await answering(), `something is already on ${ORIGIN}`);

const server = spawn(process.execPath, ['server/index.mts'], {
  env: {
    ...process.env,
    SERVE_BUILD: '1',
    NODE_CONFIG: JSON.stringify({ port: PORT, publicUrl: ORIGIN }),
  },
  stdio: ['ignore', 'ignore', 'inherit'],
});

const started = async () => {
  const deadline = Date.now() + START_MS;

  while (Date.now() < deadline) {
    check(server.exitCode === null, `the server exited with ${server.exitCode}`);

    if (await answering()) {
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  throw new Error(`nothing on ${ORIGIN} after ${START_MS / 1000} s`);
};

try {
  await started();

  const browser = await chromium.launch(process.env.BROWSER
    ? { executablePath: process.env.BROWSER }
    : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' });

  const run = async (name: string, steps: (page: Page) => Promise<void>) => {
    // a context each, so each is a visitor of its own
    const page = await (await browser.newContext({ locale: 'en-US' })).newPage();
    const thrown: string[] = [];

    page.on('pageerror', error => thrown.push(error.message));

    try {
      await steps(page);

      check(!thrown.length, `the page threw: ${thrown.join('; ')}`);

      say(`${name}: ok`);
    }
    catch (error) {
      const { message, stack = '' } = error as Error;

      process.exitCode = 1;

      say(`${name}: failed — ${message.split('\n')[0]}`);
      say(`  ${stack.match(/smoke\.mts:\d+/g)?.join(' < ')}`);
      say(await page.locator('main').innerText().then(
        text => text.replaceAll(/\s*\n\s*/g, ' | ').slice(0, 400),
        () => 'and there is no page to show',
      ));
    }
  };

  await Promise.all([run('learn', learn), run('practice', practice), run('race', race)]);
}
catch (error) {
  process.exitCode = 1;

  say((error as Error).message);
}

server.kill();

// the browser goes with the process. its own close() waits for ever on a tab that crashed
process.exit();
