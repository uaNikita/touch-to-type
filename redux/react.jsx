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

// getState for the server snapshot as well, not zustand's own useStore or
// useStoreWithEqualityFn: both pass getInitialState, which is frozen at the moment the
// store was built, and server/index.js seeds it and then runs init() and getData()
// before rendering — every selector would read an empty store.
// shallow, so a slice changing elsewhere does not re-render a component whose own
// selection came out the same
export const useSelector = selector => {
  const store = useStore();

  return useSyncExternalStoreWithSelector(
    store.subscribe,
    store.getState,
    store.getState,
    selector,
    shallow,
  );
};

// the actions keep their identity for the store's whole life, so reading them needs no
// subscription — and the bag is stable, which makes it safe in a dependency array
export const useActions = () => useStore().actions;

const nothing = Object.freeze({});

// react-redux's connect, minus everything this tree never used. it is only still here
// for the nine components that are classes, since a class cannot call a hook — a
// function component uses useSelector and useActions and needs no container at all.
// `mapActions` is handed the store's actions, so it is not `dispatch`
const connect = (mapState, mapActions) => Component => {
  const Connected = ownProps => {
    const store = useStore();

    const stateProps = useSelector(state => (mapState ? mapState(state, ownProps) : nothing));

    const actionProps = mapActions ? mapActions(store.actions, ownProps) : nothing;

    return <Component {...ownProps} {...stateProps} {...actionProps} />;
  };

  Connected.displayName = `connect(${Component.displayName || Component.name || 'Component'})`;

  return Connected;
};

export default connect;
