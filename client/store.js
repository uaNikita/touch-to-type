import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';

import reducer from 'ReduxUtils/reducer';

// the server serialised the whole store into the page, and now that the state is plain
// objects it survives the round trip as written. the Sets it used to hold came back
// from JSON as arrays and had to be converted, which is what convertListsToSets was for
const initialState = window.PRELOADED_STATE;

delete window.PRELOADED_STATE;

export default createStore(reducer, initialState, applyMiddleware(thunk));
