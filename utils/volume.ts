// squared, because the ear hears loudness by ratio: moved evenly, a slider does nearly all of its
// work in the first quarter
const gainOf = (volume: number) => (volume / 100) ** 2;

export default gainOf;
