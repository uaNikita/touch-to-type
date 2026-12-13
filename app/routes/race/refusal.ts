import type { TFunction } from 'i18next';

import { RACE_REFUSALS } from 'constants/race';

// a refusal the race server named, in the visitor's language. anything it did not name — a tab
// left open across a deploy, still reading the sentences the server used to send — gets the line
// that promises nothing
const raceRefusal = (t: TFunction, refusal: string) => {
  const known = RACE_REFUSALS.find(name => name === refusal);

  return known ? t(`race.refusals.${known}`) : t('race.refusals.generic');
};

export default raceRefusal;
