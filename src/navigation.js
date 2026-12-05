import { useEffect, useRef, useState } from "react";

export const libraryRoute = { chatId: null, details: null, dialog: null, sidebar: null, page: null };
const initialEntry = { route: libraryRoute, parents: [] };

function sameRoute(a, b) {
  return Object.keys(libraryRoute).every(key => (a[key] ?? null) === (b[key] ?? null));
}

export function useViewerNavigation() {
  const [entry, setEntry] = useState(() => window.history.state?.viewer || initialEntry);
  const current = useRef(entry);

  useEffect(() => {
    const history = window.history;
    if (!history.state?.viewer) {
      history.replaceState({ viewer: { ...initialEntry, boundary: true } }, "");
      history.pushState({ viewer: initialEntry }, "");
    }

    function restore(e) {
      const next = e.state?.viewer || initialEntry;
      if (next.boundary) {
        history.forward();
        return;
      }
      current.current = next;
      setEntry(next);
    }

    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function go(route, replace = false) {
    const previous = current.current;
    if (sameRoute(route, previous.route)) return;
    const next = { route, parents: replace ? previous.parents : [...previous.parents, previous.route] };
    window.history[replace ? "replaceState" : "pushState"]({ viewer: next }, "");
    current.current = next;
    setEntry(next);
  }

  function returnTo(route, replaceIfMissing = true) {
    const { parents } = current.current;
    const index = parents.findLastIndex(parent => sameRoute(route, parent));
    if (index >= 0) window.history.go(index - parents.length);
    else go(route, replaceIfMissing);
  }

  return { route: entry.route, go, returnTo, getCurrentRoute: () => current.current.route };
}
