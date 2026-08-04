import { redirect } from 'react-router';

// the first tab of the mode. it sits under the race layout, so a visitor already in a race is
// sent to it before this ever runs
export const loader = () => redirect('/race/quick-start');
