import { createContext, useContext } from 'react';
import useSyncExternalStoreExports from 'use-sync-external-store/shim/with-selector.js';
import { shallow } from 'zustand/shallow';

const { useSyncExternalStoreWithSelector } = useSyncExternalStoreExports;

// the store is reached through context rather than imported, because the server builds
// a fresh one per request and two of them must never see each other
const StoreContext = createContext(null);

export const StoreProvider = ({ store, children }) => (
  <StoreContext value={store}>{children}</StoreContext>
);

export const useStore = () => useContext(StoreContext);

const nothing = Object.freeze({});

// react-redux's connect, minus everything this tree never used. it stays because the
// components are classes: a class cannot call a hook, and rewriting them was not worth
// doing in the same step as changing the store underneath them.
// `mapActions` is handed the store's actions, which sit flat on the state object beside
// the data and keep their identity for the store's whole life, so it is not `dispatch`
const connect = (mapState, mapActions) => Component => {
  const Connected = ownProps => {
    const store = useStore();

    // getState for the server snapshot as well, not zustand's own useStore or
    // useStoreWithEqualityFn: both pass getInitialState, which is frozen at the moment
    // the store was built, and server/index.js seeds it and then runs init() and
    // getData() before rendering — every selector would read an empty store.
    // shallow, so a slice changing elsewhere does not re-render a component whose own
    // props came out the same
    const stateProps = useSyncExternalStoreWithSelector(
      store.subscribe,
      store.getState,
      store.getState,
      state => (mapState ? mapState(state, ownProps) : nothing),
      shallow,
    );

    const actionProps = mapActions ? mapActions(store.getState(), ownProps) : nothing;

    return <Component {...ownProps} {...stateProps} {...actionProps} />;
  };

  Connected.displayName = `connect(${Component.displayName || Component.name || 'Component'})`;

  return Connected;
};

export default connect;
