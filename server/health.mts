// GET /health: whether the site can do its job, for something outside the server to ask every
// few minutes — .github/workflows/uptime.yml does. a page answering is not enough on its own:
// an anonymous visitor never touches postgres until /practice, so the home page renders fine
// over a dead database. 200 when every check passes, 503 with the names of those that failed.

import { readdir, stat, statfs } from 'node:fs/promises';
import { join } from 'node:path';

import { sql } from 'drizzle-orm';

import getConfig from './config.mts';
import db from './database.mts';
import log, { errorFields } from './utils/log.mts';

import type { RequestHandler } from 'express';

const HOUR = 60 * 60 * 1000;

// a query that has not answered by then is as good as down, and the checker's own timeout is
// longer than this, so it hears a 503 rather than nothing
const DATABASE_MS = 3000;

// postgres stops writing when the disk is full, so this goes off with a tenth of it still free
const MIN_FREE_SHARE = 0.1;

// a dump a day, and two hours of slack for the one that is running
const BACKUP_MAX_AGE = 26 * HOUR;

const database = async () => {
  let timer: NodeJS.Timeout | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${DATABASE_MS} ms`)), DATABASE_MS);
  });

  try {
    await Promise.race([db.execute(sql`select 1`), timeout]);

    return true;
  }
  finally {
    clearTimeout(timer);
  }
};

// the root of the app's own filesystem, which in a container is the disk docker keeps
// everything on — the database's volume and the dumps included
const disk = async () => {
  const { bavail, blocks } = await statfs('/');

  return bavail / blocks >= MIN_FREE_SHARE;
};

// the newest finished dump. a failed one is left as .partial, which this does not count
const backup = async () => {
  const { backupsDir } = getConfig('monitoring');

  if (!backupsDir) {
    return true;
  }

  const dumps = (await readdir(backupsDir)).filter(name => /^ttt-.*\.dump$/.test(name));
  const times = await Promise.all(dumps.map(async name => (
    (await stat(join(backupsDir, name))).mtimeMs
  )));

  return times.length > 0 && Date.now() - Math.max(...times) < BACKUP_MAX_AGE;
};

const CHECKS = { database, disk, backup };

const health: RequestHandler = async (_req, res) => {
  const results = await Promise.all(Object.entries(CHECKS).map(async ([name, check]) => {
    try {
      return { name, ok: await check() };
    }
    catch (error) {
      log.warn('health check threw', { check: name, ...errorFields(error) });

      return { name, ok: false };
    }
  }));

  const failing = results.filter(result => !result.ok).map(result => result.name);

  if (failing.length) {
    log.warn('unhealthy', { failing });
  }

  res
    .set('Cache-Control', 'no-store')
    .status(failing.length ? 503 : 200)
    .json({ ok: !failing.length, failing });
};

export default health;
