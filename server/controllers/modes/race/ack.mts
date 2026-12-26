// the callback a client sent with its event, or one that does nothing. calling an ack that is
// not there throws on the socket's own stack, where nothing catches it: one message without a
// callback used to take down the whole process, and every race in it

const ackOf = <Ack extends (...args: never[]) => void>(ack?: Ack): Ack => (
  typeof ack === 'function' ? ack : (() => {}) as unknown as Ack
);

export default ackOf;
