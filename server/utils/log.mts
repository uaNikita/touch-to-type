// one json object per line, on stdout for info and stderr for error. that is the format every
// host, container runtime and log shipper already knows how to read, so nothing here has to
// know where it is deployed — and it is one module to swap for pino if structured levels,
// sampling or child loggers are ever wanted.
//
// process.stdout.write rather than console: this is the only place the app is allowed to talk
// to the terminal, and writing to the stream directly says so without needing an
// eslint-disable for no-console at every call site.

type Fields = Record<string, unknown>;

const write = (stream: NodeJS.WriteStream, level: string, message: string, fields?: Fields) => {
  // the timestamp is here rather than left to the collector, because a queued line is written
  // when it happened and shipped whenever
  stream.write(`${JSON.stringify({
    level,
    time: new Date().toISOString(),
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
  error: (message: string, fields?: Fields) => write(process.stderr, 'error', message, fields),
};

export default log;
