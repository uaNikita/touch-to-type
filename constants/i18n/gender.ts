import type { Animal } from 'constants/race';
import type { Locale } from 'utils/locale';

export type Gender = 'male' | 'female' | 'neuter';

// a racer's animal by its grammatical gender, in the languages whose adjectives agree with it —
// Быстрая выдра, Быстрый барсук, Быстрое окапи. the adjective's forms are context keys in that
// language's message file (`swift_female`, `swift_neuter`) beside the masculine base, and this is
// which of them a name reads. english has no entry, and neither will any language like it
export const ANIMAL_GENDER: Partial<Record<Locale, Record<Animal, Gender>>> = {
  ru: {
    otter: 'female', // выдра
    pelican: 'male',
    badger: 'male',
    heron: 'female', // цапля
    fox: 'female', // лиса
    hare: 'male',
    lynx: 'female', // рысь
    marten: 'female', // куница
    ibex: 'male',
    tapir: 'male',
    okapi: 'neuter',
    gazelle: 'female',
    jerboa: 'male',
    gecko: 'male',
    axolotl: 'male',
    toucan: 'male',
    hoopoe: 'male',
    kestrel: 'female', // пустельга
    magpie: 'female', // сорока
    puffin: 'male',
    narwhal: 'male',
    seahorse: 'male',
    pangolin: 'male',
    armadillo: 'male',
    capybara: 'female',
    wombat: 'male',
    quokka: 'female',
    lemur: 'male',
    sloth: 'male',
    anteater: 'male',
    hedgehog: 'male',
    bison: 'male',
    moose: 'male',
    camel: 'male',
    llama: 'female',
    wolf: 'male',
    raven: 'male',
    flamingo: 'male',
    peacock: 'male',
    walrus: 'male',
  },
  // the strong endings, since a racer's name has no article in front of it: Schneller Fuchs,
  // Schnelle Gazelle, Schnelles Okapi
  de: {
    otter: 'male',
    pelican: 'male',
    badger: 'male', // Dachs
    heron: 'male', // Reiher
    fox: 'male',
    hare: 'male',
    lynx: 'male', // Luchs
    marten: 'male', // Marder
    ibex: 'male', // Steinbock
    tapir: 'male',
    okapi: 'neuter',
    gazelle: 'female',
    jerboa: 'female', // Springmaus
    gecko: 'male',
    axolotl: 'male',
    toucan: 'male',
    hoopoe: 'male', // Wiedehopf
    kestrel: 'male', // Turmfalke
    magpie: 'female', // Elster
    puffin: 'male', // Papageitaucher
    narwhal: 'male',
    seahorse: 'neuter', // Seepferdchen
    pangolin: 'neuter', // Schuppentier
    armadillo: 'neuter', // Gürteltier
    capybara: 'neuter',
    wombat: 'male',
    quokka: 'neuter',
    lemur: 'male',
    sloth: 'neuter', // Faultier
    anteater: 'male', // Ameisenbär
    hedgehog: 'male', // Igel
    bison: 'male',
    moose: 'male', // Elch
    camel: 'neuter',
    llama: 'neuter',
    wolf: 'male',
    raven: 'male',
    flamingo: 'male',
    peacock: 'male', // Pfau
    walrus: 'neuter', // Walross
  },
};
