import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getStatus } from "@/lib/api";
import type { ServiceStatus } from "@/types";

interface AppStatusValue {
  status: ServiceStatus | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const AppStatusContext = createContext<AppStatusValue>({
  status: null,
  loading: false,
  error: null,
  refresh: () => {},
});

export function AppStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    try {
      const data = await getStatus();
      if (requestId !== requestRef.current) return;
      setStatus(data);
      setError(null);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err instanceof Error ? err.message : "Could not reach the backend.");
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const value = useMemo<AppStatusValue>(
    () => ({ status, loading, error, refresh: () => void load() }),
    [status, loading, error, load]
  );

  return <AppStatusContext.Provider value={value}>{children}</AppStatusContext.Provider>;
}

export function useAppStatus(): AppStatusValue {
  return useContext(AppStatusContext);
}
