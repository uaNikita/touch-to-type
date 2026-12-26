// the pictures an account can wear instead of the first letter of its name, by theme, in the
// order the picker draws them. each is one of Microsoft's Fluent Emoji (MIT), its flat style,
// and the value beside an id is that emoji's own name — which is what `npm run avatars`
// (scripts/avatars.mts) fetches it by, and the only thing the name is read for.
//
// they keep their own colours whatever the theme, so none may be drawn in black: the chess
// pawn and the ninja were, and on the dark ground they were a pair of eyes and nothing
//
// the files are public/avatars/<id>.svg, fetched by a root-relative path and never imported, so
// the header carries one small picture rather than a chunk holding every one of them. an id is
// what `user.avatar` stores: renaming one strands every account wearing it on its letter
// again, and `constants/avatars.test.ts` checks the table and the folder say the same thing
export const AVATARS = {
  faces: {
    joy: 'Face with tears of joy',
    rofl: 'Rolling on the floor laughing',
    sunglasses: 'Smiling face with sunglasses',
    nerd: 'Nerd face',
    zany: 'Zany face',
    monocle: 'Face with monocle',
    partying: 'Partying face',
    upsideDown: 'Upside-down face',
    explodingHead: 'Exploding head',
    cowboy: 'Cowboy hat face',
    disguised: 'Disguised face',
    hot: 'Hot face',
    cold: 'Cold face',
    woozy: 'Woozy face',
    thinking: 'Thinking face',
    sleeping: 'Sleeping face',
    melting: 'Melting face',
    starStruck: 'Star-struck',
  },
  animals: {
    fox: 'Fox',
    cat: 'Cat face',
    dog: 'Dog face',
    panda: 'Panda',
    koala: 'Koala',
    tiger: 'Tiger face',
    lion: 'Lion',
    bear: 'Bear',
    pig: 'Pig face',
    hamster: 'Hamster',
    hedgehog: 'Hedgehog',
    raccoon: 'Raccoon',
    sloth: 'Sloth',
    frog: 'Frog',
    monkey: 'See-no-evil monkey',
    owl: 'Owl',
    penguin: 'Penguin',
  },
  sea: {
    octopus: 'Octopus',
    whale: 'Spouting whale',
    dolphin: 'Dolphin',
    shark: 'Shark',
    blowfish: 'Blowfish',
    tropicalFish: 'Tropical fish',
    crab: 'Crab',
    squid: 'Squid',
    lobster: 'Lobster',
    turtle: 'Turtle',
    jellyfish: 'Jellyfish',
    seal: 'Seal',
  },
  monsters: {
    ghost: 'Ghost',
    alien: 'Alien',
    invader: 'Alien monster',
    robot: 'Robot',
    ogre: 'Ogre',
    goblin: 'Goblin',
    clown: 'Clown face',
    skull: 'Skull',
    pumpkin: 'Jack-o-lantern',
    imp: 'Smiling face with horns',
    zombie: 'Person zombie',
    troll: 'Troll',
    poo: 'Pile of poo',
  },
  legends: {
    dragon: 'Dragon face',
    unicorn: 'Unicorn',
    tRex: 'T-rex',
    sauropod: 'Sauropod',
    mage: 'Person mage',
    vampire: 'Person vampire',
    elf: 'Person elf',
    fairy: 'Person fairy',
    genie: 'Person genie',
    superhero: 'Person superhero',
    supervillain: 'Person supervillain',
    santa: 'Santa claus',
  },
  people: {
    detective: 'Detective',
    astronaut: 'Astronaut',
    cook: 'Cook',
    technologist: 'Technologist',
    artist: 'Artist',
    firefighter: 'Firefighter',
    builder: 'Construction worker',
    pilot: 'Pilot',
    lotus: 'Person in lotus position',
    juggler: 'Person juggling',
  },
  food: {
    avocado: 'Avocado',
    pizza: 'Pizza',
    hamburger: 'Hamburger',
    taco: 'Taco',
    doughnut: 'Doughnut',
    cookie: 'Cookie',
    watermelon: 'Watermelon',
    pineapple: 'Pineapple',
    broccoli: 'Broccoli',
    hotPepper: 'Hot pepper',
    croissant: 'Croissant',
    cheese: 'Cheese wedge',
    sushi: 'Sushi',
    cupcake: 'Cupcake',
    popcorn: 'Popcorn',
    strawberry: 'Strawberry',
    coffee: 'Hot beverage',
    bubbleTea: 'Bubble tea',
  },
  space: {
    rocket: 'Rocket',
    flyingSaucer: 'Flying saucer',
    ringedPlanet: 'Ringed planet',
    fullMoon: 'Full moon face',
    newMoon: 'New moon face',
    sun: 'Sun with face',
    star: 'Glowing star',
    earth: 'Globe showing europe-africa',
    satellite: 'Satellite',
    telescope: 'Telescope',
  },
  hobbies: {
    videoGame: 'Video game',
    joystick: 'Joystick',
    guitar: 'Guitar',
    soccer: 'Soccer ball',
    basketball: 'Basketball',
    puzzle: 'Puzzle piece',
    die: 'Game die',
    skateboard: 'Skateboard',
    teddyBear: 'Teddy bear',
    crystalBall: 'Crystal ball',
    keyboard: 'Keyboard',
    palette: 'Artist palette',
    bullseye: 'Bullseye',
    kite: 'Kite',
  },
  nature: {
    cactus: 'Cactus',
    mushroom: 'Mushroom',
    clover: 'Four leaf clover',
    sunflower: 'Sunflower',
    cherryBlossom: 'Cherry blossom',
    rainbow: 'Rainbow',
    fire: 'Fire',
    lightning: 'High voltage',
    snowman: 'Snowman',
    mapleLeaf: 'Maple leaf',
    evergreen: 'Evergreen tree',
    volcano: 'Volcano',
    wave: 'Water wave',
    seedling: 'Seedling',
  },
} as const satisfies Record<string, Record<string, string>>;

export type AvatarTheme = keyof typeof AVATARS;

export type AvatarName = { [T in AvatarTheme]: keyof typeof AVATARS[T] }[AvatarTheme];

export const AVATAR_THEMES = Object.keys(AVATARS) as AvatarTheme[];

export const AVATAR_NAMES = AVATAR_THEMES
  .flatMap(theme => Object.keys(AVATARS[theme])) as AvatarName[];

export const isAvatar = (value: unknown): value is AvatarName => (
  typeof value === 'string' && (AVATAR_NAMES as string[]).includes(value)
);

export const avatarUrl = (name: AvatarName) => `/avatars/${name}.svg`;
