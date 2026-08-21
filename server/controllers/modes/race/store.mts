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

// the race a visitor is *in*, which a finished one is not. it used to answer with any race
// carrying them, and since nothing ever removed a finished race, the first race a visitor
// ever ran locked them out of every other one for as long as the process lived
export const findByParticipant = (participant: string) => races.find(race => (
  race.status !== 'endend'
  && race.racers.some(racer => racer.participant === participant)
));

// somewhere to put a newcomer: the same kind of race, in their language, with the door still
// open and a seat free — see `isJoinable`, which is deliberately narrower than `isOpen`
export const findOpen = (type: string, language: LanguageName) => races.find(race => (
  race.type === type
  && race.language === language
  && race.isJoinable
));
