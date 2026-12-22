import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { initialState, transition, type Action, type State } from "./model";
import {
  parseState,
  readExternalChange,
  readState,
  saveState,
  STORAGE_KEY,
  type StoragePort,
} from "./storage";
function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
/** Raw save for recovery when the application itself cannot render. */
export function readRawSave() {
  try {
    return browserStorage()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}
function useStore() {
  const [loaded] = useState(() => readState(browserStorage()));
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [original, setOriginal] = useState(loaded.original);
  const latest = useRef(state);
  /** Stored text this tab last read or wrote; a different value means another tab saved. */
  const lastRaw = useRef(loaded.raw);
  /** Adopts changes saved by another tab. Returns false when that save is unreadable. */
  const pullExternal = useCallback(() => {
    if (blocked) return true;
    const storage = browserStorage();
    try {
      const change = readExternalChange(storage, lastRaw.current, latest.current);
      if (change) {
        lastRaw.current = change.raw;
        latest.current = change.state;
        setState(change.state);
      }
      return true;
    } catch {
      setOriginal(storage?.getItem(STORAGE_KEY) ?? null);
      setBlocked(true);
      setIssue(
        "Inna karta zapisała dane, których nie można odczytać. Nie zostaną nadpisane. Pobierz je w ustawieniach, a następnie zaimportuj poprawny plik lub zresetuj scenariusz.",
      );
      return false;
    }
  }, [blocked]);
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY) pullExternal();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [pullExternal]);
  function commit(next: State, replace = false) {
    latest.current = next;
    setState(next);
    setError("");
    if (blocked && !replace) return;
    try {
      lastRaw.current = saveState(browserStorage(), next);
      setIssue("");
      if (replace) setBlocked(false);
    } catch (e) {
      setIssue((e as Error).message);
    }
  }
  function run(action: Action) {
    // Start from the newest save, so work done in another tab is not overwritten.
    if (!pullExternal()) return false;
    try {
      commit(transition(latest.current, action));
      return true;
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Sprawdź poprawność i długość wprowadzonych danych.",
      );
      return false;
    }
  }
  function importState(raw: string) {
    try {
      const next = parseState(raw);
      commit(next, true);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  return {
    state,
    issue,
    error,
    blocked,
    original,
    run,
    importState,
    clearError: () => setError(""),
    reset: () => commit(initialState(), true),
  };
}
type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
