// one json object per line, on stdout for info and stderr for error. that is the format every
// host, container runtime and log shipper already knows how to read, so nothing here has to
// know where it is deployed — and it is one module to swap for pino if structured levels,
// sampling or child loggers are ever wanted.
//
// a terminal is the one reader that wants something else, so a tty gets a coloured line
// instead. same fields either way: the pretty half is a rendering of the json, never a second
// thing to keep in step.
//
// process.stdout.write rather than console: this is the only place the app is allowed to talk
// to the terminal, and writing to the stream directly says so without needing an
// eslint-disable for no-console at every call site.

import { styleText } from 'node:util';

type Fields = Record<string, unknown>;

type Level = 'info' | 'warn' | 'error';

// a redirected stream is a file, a pipe or a log shipper, and all three want the json. NO_COLOR
// is the same request from someone who does have a terminal, and FORCE_COLOR the opposite one
// from a pipe that ends at a person anyway — `| less -R`, a ci log viewer. both are the
// conventional spellings: https://no-color.org, https://force-color.org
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

// the whole point of the start-up timings is spotting the slow one, so the number says so
// itself rather than leaving it to be read off. the thresholds are what a cold start costs
// here: ~4 s to listening, ~5 s to the first page — past 15 s something is wrong
const durationStyle = (ms: number): Parameters<typeof styleText>[0] => {
  if (ms >= 15_000) {
    return ['red'];
  }

  return ms >= 5_000 ? ['yellow'] : ['dim'];
};

// milliseconds are the right unit for the numbers these lines usually carry and the wrong one
// the moment something goes wrong: the start-up this was written for took +262000ms, which is
// four and a half minutes and reads as neither
const formatDuration = (ms: number) => {
  if (ms < 10_000) {
    return `+${ms}ms`;
  }

  if (ms < 60_000) {
    return `+${(ms / 1000).toFixed(1)}s`;
  }

  // rounded to whole seconds before it is split, or 119.6s came out as +1m60s
  const seconds = Math.round(ms / 1000);

  return `+${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, '0')}s`;
};

const formatValue = (value: unknown) => (
  typeof value === 'string' ? value : JSON.stringify(value)
);

// hh:mm:ss.mmm in the local zone. the json keeps the iso timestamp — this is for someone
// watching the terminal, where the date is today and the offset is theirs by definition
const clock = (date: Date) => [
  String(date.getHours()).padStart(2, '0'),
  String(date.getMinutes()).padStart(2, '0'),
  String(date.getSeconds()).padStart(2, '0'),
].join(':') + `.${String(date.getMilliseconds()).padStart(3, '0')}`;

const prettyLine = (date: Date, level: Level, message: string, fields: Fields) => {
  // three fields are drawn rather than listed: `ms` as a duration, `from` as the tag that says
  // whose line this is, and `error` as the stack under it, which is unreadable on one line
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

  // the timestamp is here rather than left to the collector, because a queued line is written
  // when it happened and shipped whenever
  stream.write(`${JSON.stringify({
    level,
    time: date.toISOString(),
    message,
    ...fields,
  })}\n`);
};

// an Error does not survive JSON.stringify — it has no enumerable own properties, so it comes
// out as {} and takes the stack with it. this is what every log of a caught error goes through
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
