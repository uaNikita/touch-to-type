import { redirect } from 'react-router';

// the only options page there is, so /options goes straight to it
export const loader = () => redirect('/options/keyboard');
