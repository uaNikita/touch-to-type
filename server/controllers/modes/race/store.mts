// where the races live, and nothing outside here knows how a race is kept. today that is memory, so
// races do not survive a restart and would not be found from a second process: the day either
// matters, redis goes in this file and `Race` does not change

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

// finished races included, so that someone who reloads the results still finds their race
export const findById = (id: string) => races.find(({ id: raceId }) => raceId === id);

const carries = (race: Race, participant: string) => (
  race.racers.some(racer => racer.participant === participant)
);

// the race a visitor is *in*, which a finished one is not, or the first race they ever ran would
// lock them out of every other one. every way into a race is guarded by this: nobody may be put in
// one while they are already in another
export const findByParticipant = (participant: string) => races.find(race => (
  race.status !== 'endend'
  && carries(race, participant)
));

// the race they have just finished, for `RESULTS_GRACE` after the flag. the result screen is drawn
// from the race itself, so this is how a reload finds it again. the last one they ran, since a race
// stopped seconds after its gun can leave two of them in here at once
export const findFinishedByParticipant = (participant: string) => races.findLast(race => (
  race.status === 'endend'
  && carries(race, participant)
));

// somewhere to put a newcomer: the same kind of race, in the same language, with the door still
// open and a seat free
export const findOpen = (type: string, language: LanguageName) => races.find(race => (
  race.type === type
  && race.language === language
  && race.isJoinable
));
