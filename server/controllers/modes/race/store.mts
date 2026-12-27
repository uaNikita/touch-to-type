// where the races live, and the whole reason it is a module rather than an array in socket.mts:
// nothing outside here knows how a race is kept. today that is memory, so races do not survive
// a restart and would not be found from a second process — the day either of those matters,
// redis goes in this file and `Race` does not change.
//
// the lookups carry the rules the array cannot: a finished race is not one you are in, and only
// a race still in its lobby is one a newcomer may be put into.

import type { LanguageName } from '../../../../constants/languages/types.ts';
import type Race from './Race.mts';

const races: Race[] = [];

export const add = (race: Race) => {
  races.push(race);
};

export const remove = (race: Race) => {
  const at = races.indexOf(race);

  if (at > -1) {
    races.splice(at, 1);
  }
};

// by id, finished races included: the results are worth answering for a while after the flag,
// so someone who reloads that page still finds their race rather than an error
export const findById = (id: string) => races.find(({ id: raceId }) => raceId === id);

const carries = (race: Race, participant: string) => (
  race.racers.some(racer => racer.participant === participant)
);

// went away short of the last character and never came back
const walkedOut = (race: Race, participant: string) => (
  race.racers.some(racer => racer.participant === participant && racer.droppedAt && !racer.end)
);

// the race a visitor is *in*, which a finished one is not. it used to answer with any race
// carrying them, and since nothing ever removed a finished race, the first race a visitor
// ever ran locked them out of every other one for as long as the process lived.
//
// every way into a race is guarded by this, so what it carries is the rule that nobody may be
// put in a race while they are already in one. that is a different question from the one below,
// and keeping the two apart is what lets a visitor read a result and ask for a rematch in the
// same breath
export const findByParticipant = (participant: string) => races.find(race => (
  race.status !== 'endend'
  && carries(race, participant)
));

// and the race they have just finished, which is the one thing the lookup above will not answer
// with. this one is not about what a race needs but about what a browser coming back to the mode
// does: the result screen is drawn from the race itself, so with no way to name it again a
// reload had nothing to draw and the page asked for a new race over the top of what was being
// read.
//
// it answers for `RESULTS_GRACE` after the flag and then the race is gone from here, which is
// the whole of how long a result outlives the race that produced it.
//
// and not for a race they walked out of: one per cent of a text is no result, and whoever left
// it there and came back came for a race
export const findFinishedByParticipant = (participant: string) => races.find(race => (
  race.status === 'endend'
  && carries(race, participant)
  && !walkedOut(race, participant)
));

// that one, so that a visitor who is handed a new race can be told what became of the last
export const findAbandonedByParticipant = (participant: string) => races.find(race => (
  race.status === 'endend'
  && walkedOut(race, participant)
));

// somewhere to put a newcomer: the same kind of race, in their language, with the door still
// open and a seat free — see `isJoinable`, which is deliberately narrower than `isOpen`
export const findOpen = (type: string, language: LanguageName) => races.find(race => (
  race.type === type
  && race.language === language
  && race.isJoinable
));
