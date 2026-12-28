import { useCallback, useEffect, useRef, useState } from "react";

import { BackendUnavailableError } from "./lovable-api";

export interface Loaded<T> {
  data: T | undefined;
  /** A plain-language reason, set only while there is nothing to show. */
  problem: string | undefined;
  loading: boolean;
  refreshing: boolean;
  reload: () => void;
  refresh: () => void;
}

/** Loads through the generated client, keeping the last result on screen while a newer one arrives. */
export function useLoad<T>(load: () => Promise<T>, key: string, what: string): Loaded<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(
    (pulled: boolean) => {
      const turn = ++latest.current;
      if (pulled) setRefreshing(true);
      else setLoading(true);
      loadRef
        .current()
        .then((result) => {
          if (turn !== latest.current) return;
          setData(result);
          setProblem(undefined);
        })
        .catch((error: unknown) => {
          if (turn !== latest.current) return;
          setProblem(
            error instanceof BackendUnavailableError
              ? `${what} can't be reached from here yet.`
              : `We couldn't load ${what.toLowerCase()}. Check your connection and try again.`,
          );
        })
        .finally(() => {
          if (turn !== latest.current) return;
          setLoading(false);
          setRefreshing(false);
        });
    },
    [what],
  );

  useEffect(() => {
    run(false);
  }, [run, key]);

  return { data, problem, loading, refreshing, reload: () => run(false), refresh: () => run(true) };
}
