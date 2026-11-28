"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

interface WorkspaceSidebarStateValue {
  isCollapsed: boolean;
  isReady: boolean;
  toggleCollapsed: () => void;
}

const WorkspaceSidebarStateContext =
  createContext<WorkspaceSidebarStateValue | null>(null);

export function WorkspaceSidebarStateProvider({
  children,
}: PropsWithChildren) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      setIsCollapsed(
        localStorage.getItem("invoicestudio_sidebar_collapsed") === "1",
      );
    } catch {
      setIsCollapsed(false);
    } finally {
      setIsReady(true);
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ isCollapsed, isReady, toggleCollapsed }),
    [isCollapsed, isReady, toggleCollapsed],
  );

  return (
    <WorkspaceSidebarStateContext.Provider value={value}>
      {children}
    </WorkspaceSidebarStateContext.Provider>
  );
}

export function useWorkspaceSidebarState() {
  const state = useContext(WorkspaceSidebarStateContext);
  if (!state) {
    throw new Error(
      "useWorkspaceSidebarState must be used within WorkspaceSidebarStateProvider",
    );
  }
  return state;
}
