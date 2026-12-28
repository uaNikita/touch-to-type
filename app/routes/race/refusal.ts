import type { TFunction } from 'i18next';

import { RACE_REFUSALS } from 'constants/race';

// a refusal the race server named, in the visitor's language. a name this page does not know, as in
// a tab left open across a deploy, gets the line that promises nothing
const raceRefusal = (t: TFunction, refusal: string) => {
  const known = RACE_REFUSALS.find(name => name === refusal);

  return known ? t(`race.refusals.${known}`) : t('race.refusals.generic');
};

export default raceRefusal;
