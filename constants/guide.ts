// the cards on /guide, by the id each one carries. a type here rather than in the route module
// because the advice in constants/tips.ts links into them too, and a component may not import a
// route. the page draws its cards out of a Record over this type, so an id without a card does
// not compile — and neither does advice linking to a card that does not exist
export type GuideSection =
  | 'looking' | 'hands' | 'fingers' | 'words'
  | 'pace' | 'goals'
  | 'sessions' | 'rest' | 'body'
  | 'plateaus' | 'keeping';

export const guideHref = (section: GuideSection) => `/guide#${section}`;
