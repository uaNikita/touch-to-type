// the race protocol as the client sees it, and the server's own types.mts is the other half of
// it. they are here rather than in the route module because the result screen beside it reads
// the same payload, and a component may not import a route module — see CLAUDE.md.

import type { Adjective } from 'constants/race';

// the statuses Race.mts moves a race through. `endend` is
// the string it sets — a typo, but the one the protocol carries
export type RaceStatus =
  | 'created'
  | 'waiting for racers'
  | 'final countdown'
  | 'start'
  | 'ongoing'
  | 'endend';

// one racer as Race.mts puts them on the wire. the id is opaque and scoped to this race — it
// used to be the account id or the anonymous cookie token, which had no business being in a
// broadcast
export interface RaceUser {
  id: string;
  // the first word of their name, as an id — see useRacerName
  adjective: Adjective;
  // which of the forty drawings in constants/animals.json is theirs, and the second word of their
  // name, so the picture and the label cannot disagree
  animal: string;
  progress: number;
  // how many keystrokes they got wrong. every client counts its own and sends the total up, so
  // this is what the lane says rather than something the race worked out — the server only ever
  // saw the characters that were right
  errors: number;
  // milliseconds from the starting gun, and there only once they crossed the line — so it is
  // also how a finisher is told from a racer still going
  time?: number;
  // the socket went away mid-race. before the gun there is no such thing — a racer who leaves
  // a lobby is removed from it, lane and all
  dropped?: boolean;
}

// a `move` always carries the status, plus whichever of the countdown and the racers the
// step it announces changed
export interface MovePayload {
  status: RaceStatus;
  counter?: number;
  users?: RaceUser[];
}

// the `get race` acknowledgement, which answers a message instead when there is no such
// race. the counter comes with the two counting statuses and with no other
export interface RacerData {
  status: RaceStatus;
  typed: string;
  rest: string;
  // the catalogue row the text came from, which is what a saved session is filed against
  textId: number;
  users: RaceUser[];
  // which of `users` is this racer. the server says so rather than leaving it to be worked
  // out, now that a racer's id on the wire is not anything the client knew beforehand
  you: string;
  counter?: number;
  // how long ago the gun went off. it is an age rather than a timestamp so that the client can
  // anchor its own clock to it — which is what lets a racer who reloaded mid-race read the
  // field's speeds, and what keeps a browser whose clock is wrong from showing nonsense
  elapsed?: number;
}
