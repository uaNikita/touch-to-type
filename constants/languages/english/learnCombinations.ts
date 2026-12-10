// the joins english leans on hardest: the fifty commonest two-letter and the fifty commonest
// three-letter runs inside words, most frequent first. counted by Peter Norvig over the Google
// Books corpus — "English Letter Frequency Counts: Mayzner Revisited", norvig.com/mayzner.html.
// th alone is about one join in twenty-eight.
//
// the learn mode's combination lessons are drawn from these, filtered to the letters a level has
// unlocked. the word list cannot stand in for them: it carries no counts, so `the` would weigh
// no more there than `xt`
export default [
  'th', 'he', 'in', 'er', 'an', 're', 'on', 'at', 'en', 'nd',
  'ti', 'es', 'or', 'te', 'of', 'ed', 'is', 'it', 'al', 'ar',
  'st', 'to', 'nt', 'ng', 'se', 'ha', 'as', 'ou', 'io', 'le',
  've', 'co', 'me', 'de', 'hi', 'ri', 'ro', 'ic', 'ne', 'ea',
  'ra', 'ce', 'li', 'ch', 'll', 'be', 'ma', 'si', 'om', 'ur',

  'the', 'and', 'ing', 'ion', 'tio', 'ent', 'ati', 'for', 'her', 'ter',
  'hat', 'tha', 'ere', 'ate', 'his', 'con', 'res', 'ver', 'all', 'ons',
  'nce', 'men', 'ith', 'ted', 'ers', 'pro', 'thi', 'wit', 'are', 'ess',
  'not', 'ive', 'was', 'ect', 'rea', 'com', 'eve', 'per', 'int', 'est',
  'sta', 'cti', 'ica', 'ist', 'ear', 'ain', 'one', 'our', 'iti', 'rat',
];
