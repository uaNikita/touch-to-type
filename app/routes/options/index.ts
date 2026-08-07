import { redirect } from 'react-router';

// the section opens on the keyboard, which is the first tab and the one setting a visitor is
// most likely to have come here for
export const loader = () => redirect('/options/keypad');
