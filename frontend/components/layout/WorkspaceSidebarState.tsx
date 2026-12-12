"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PropsWithChildren,
} from "react";

export type SidebarNavigateHandler = (
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
) => void | Promise<void>;

interface WorkspaceSidebarStateValue {
  isCollapsed: boolean;
  isReady: boolean;
  isMobileOpen: boolean;
  toggleCollapsed: () => void;
  toggleMobileOpen: () => void;
  closeMobile: () => void;
  setNavigateHandler: (handler: SidebarNavigateHandler | null) => void;
  runNavigateHandler: SidebarNavigateHandler;
}

const WorkspaceSidebarStateContext =
  createContext<WorkspaceSidebarStateValue | null>(null);

export function WorkspaceSidebarStateProvider({
  children,
}: PropsWithChildren) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const navigateHandlerRef = useRef<SidebarNavigateHandler | null>(null);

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

  const toggleMobileOpen = useCallback(() => {
    setIsMobileOpen((open) => !open);
  }, []);

  const closeMobile = useCallback(() => {
    setIsMobileOpen(false);
  }, []);

  const setNavigateHandler = useCallback(
    (handler: SidebarNavigateHandler | null) => {
      navigateHandlerRef.current = handler;
    },
    [],
  );

  const runNavigateHandler = useCallback<SidebarNavigateHandler>(
    (event, href) => {
      return navigateHandlerRef.current?.(event, href);
    },
    [],
  );

  const value = useMemo(
    () => ({
      isCollapsed,
      isReady,
      isMobileOpen,
      toggleCollapsed,
      toggleMobileOpen,
      closeMobile,
      setNavigateHandler,
      runNavigateHandler,
    }),
    [
      isCollapsed,
      isReady,
      isMobileOpen,
      toggleCollapsed,
      toggleMobileOpen,
      closeMobile,
      setNavigateHandler,
      runNavigateHandler,
    ],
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
