// one json object per line, which every host and log shipper already knows how to read. a terminal
// gets the same fields as a coloured line instead: a rendering of the json, never a second thing to
// keep in step.
//
// process.stdout.write rather than console, so that `no-console` can stay on without an
// eslint-disable at every call site

import { styleText } from 'node:util';

type Fields = Record<string, unknown>;

type Level = 'info' | 'warn' | 'error';

// a redirected stream is a file or a log shipper, and wants the json. NO_COLOR asks for it from a
// terminal, and FORCE_COLOR for the coloured line from a pipe: https://no-color.org,
// https://force-color.org
const isPretty = (stream: NodeJS.WriteStream) => {
  if (process.env.NO_COLOR) {
    return false;
  }

  const forced = process.env.FORCE_COLOR;

  return forced ? forced !== '0' : Boolean(stream.isTTY);
};

const LEVEL_STYLE: Record<Level, Parameters<typeof styleText>[0]> = {
  info: ['green'],
  warn: ['yellow'],
  error: ['red', 'bold'],
};

// so that a slow start-up shows at a glance. a cold start here is ~4 s to listening and ~5 s to the
// first page, and past 15 s something is wrong
const durationStyle = (ms: number): Parameters<typeof styleText>[0] => {
  if (ms >= 15_000) {
    return ['red'];
  }

  return ms >= 5_000 ? ['yellow'] : ['dim'];
};

// milliseconds stop being readable the moment something goes wrong: +262000ms is over four minutes
const formatDuration = (ms: number) => {
  if (ms < 10_000) {
    return `+${ms}ms`;
  }

  if (ms < 60_000) {
    return `+${(ms / 1000).toFixed(1)}s`;
  }

  // rounded to whole seconds before it is split, or 119.6s comes out as +1m60s
  const seconds = Math.round(ms / 1000);

  return `+${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, '0')}s`;
};

const formatValue = (value: unknown) => (
  typeof value === 'string' ? value : JSON.stringify(value)
);

// the local time, for someone watching the terminal. the json keeps the iso timestamp
const clock = (date: Date) => [
  String(date.getHours()).padStart(2, '0'),
  String(date.getMinutes()).padStart(2, '0'),
  String(date.getSeconds()).padStart(2, '0'),
].join(':') + `.${String(date.getMilliseconds()).padStart(3, '0')}`;

const prettyLine = (date: Date, level: Level, message: string, fields: Fields) => {
  // three fields are drawn rather than listed: `ms` as a duration, `from` as a tag, and `error` as
  // the stack under the line
  const { ms, from, error, ...rest } = fields;

  const parts = [
    styleText(['dim'], clock(date)),
    styleText(LEVEL_STYLE[level], level.padEnd(5)),
  ];

  if (typeof from === 'string') {
    parts.push(styleText(['magenta'], `[${from}]`));
  }

  parts.push(level === 'error' ? styleText(['red'], message) : message);

  if (typeof ms === 'number') {
    parts.push(styleText(durationStyle(ms), formatDuration(ms)));
  }

  for (const [key, value] of Object.entries(rest)) {
    parts.push(`${styleText(['dim'], `${key}=`)}${styleText(['cyan'], formatValue(value))}`);
  }

  let line = parts.join('  ');

  if (error && typeof error === 'object') {
    const { stack, message: errorMessage } = error as { stack?: string; message?: string };

    line += `\n${styleText(['dim'], stack ?? errorMessage ?? formatValue(error))}`;
  }

  return `${line}\n`;
};

const write = (stream: NodeJS.WriteStream, level: Level, message: string, fields?: Fields) => {
  const date = new Date();

  if (isPretty(stream)) {
    stream.write(prettyLine(date, level, message, fields ?? {}));

    return;
  }

  // the time it happened, which the collector may only see much later
  stream.write(`${JSON.stringify({
    level,
    time: date.toISOString(),
    message,
    ...fields,
  })}\n`);
};

// every caught error goes through this: an Error has no enumerable properties of its own, so
// JSON.stringify makes it {} and the stack is lost
export const errorFields = (error: unknown): Fields => (
  error instanceof Error
    ? { error: { name: error.name, message: error.message, stack: error.stack } }
    : { error: { message: String(error) } }
);

const log = {
  info: (message: string, fields?: Fields) => write(process.stdout, 'info', message, fields),
  // stdout, not stderr: a warning is something to read, not a failure to alert on
  warn: (message: string, fields?: Fields) => write(process.stdout, 'warn', message, fields),
  error: (message: string, fields?: Fields) => write(process.stderr, 'error', message, fields),
};

export default log;
