import { redirect } from 'react-router';

// the first tab of the two, which is what /settings used to redirect to from inside the tree
export const loader = () => redirect('/settings/profile');
