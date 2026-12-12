import { useTranslation } from 'react-i18next';

import { useLocale } from 'components/useLocale';
import { ANIMAL_GENDER } from 'constants/i18n/gender';
import type { Animal } from 'constants/race';

import type { RaceUser } from './types';

// a racer's name in the reader's language. the server sends its two words as ids rather than as
// a name, since everybody on the track reads it in their own — and in russian the adjective takes
// the animal's gender, which a name put together once on the server could not do for everybody
const useRacerName = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  return ({ adjective, animal }: Pick<RaceUser, 'adjective' | 'animal'>) => t('race.racer', {
    adjective: t(`race.adjectives.${adjective}`, {
      context: ANIMAL_GENDER[locale]?.[animal as Animal],
    }),
    // an animal comes off a socket, so it is a string rather than proof — constants/race.test.ts
    // is what holds the list and the message file together
    animal: t(`race.animals.${animal as Animal}`),
  });
};

export default useRacerName;
