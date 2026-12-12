"use client";

import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AUTH_SIGNED_IN_EVENT,
  AUTH_SIGNED_OUT_EVENT,
  getCachedAuthUser,
  hasVerifiedAuthSession,
  restoreAuthSession,
} from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatOwnerName, formatWorkspaceDisplay } from "../../lib/utils/workspace";
import WorkspaceRouteTransition from "./WorkspaceRouteTransition";
import WorkspaceSidebar from "./WorkspaceSidebar";
import { useWorkspaceSidebarState } from "./WorkspaceSidebarState";

const WORKSPACE_ROUTES = [
  "/dashboard",
  "/create",
  "/clients",
  "/my-templates",
  "/settings",
  "/help",
  "/admin",
] as const;

export const WORKSPACE_PROFILE_UPDATED_EVENT = "invoicestudio:profile-updated";

function isWorkspaceRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return WORKSPACE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export default function WorkspaceShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const inWorkspace = isWorkspaceRoute(pathname);
  const {
    isCollapsed,
    isMobileOpen,
    toggleCollapsed,
    closeMobile,
    runNavigateHandler,
  } = useWorkspaceSidebarState();

  const [sessionReady, setSessionReady] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userRole, setUserRole] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string | undefined>();

  const loadProfile = useCallback(() => {
    const cached = getCachedAuthUser();
    if (cached) {
      setUserName((prev) => prev || cached.fullName?.trim() || cached.email.split("@")[0]);
      setUserPhotoURL((prev) => prev ?? cached.photoURL);
    }
    return fetchUserProfile()
      .then((profile) => {
        if (!profile) return;
        setUserName(profile.name || profile.email.split("@")[0]);
        setUserPhotoURL(profile.photoURL);
        setWorkspaceName(profile.organizationName ?? "");
        setUserRole(profile.organizationRole ?? "");
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!inWorkspace) {
      closeMobile();
      return;
    }

    let active = true;
    if (hasVerifiedAuthSession()) {
      setSessionReady(true);
    } else {
      restoreAuthSession()
        .then((session) => {
          if (active) setSessionReady(Boolean(session?.accessToken));
        })
        .catch(() => {
          if (active) setSessionReady(false);
        });
    }

    return () => {
      active = false;
    };
  }, [inWorkspace, pathname, closeMobile]);

  useEffect(() => {
    const onSignedIn = () => setSessionReady(true);
    const onSignedOut = () => {
      setSessionReady(false);
      setWorkspaceName("");
      setUserName("");
      setUserRole("");
      setUserPhotoURL(undefined);
    };
    window.addEventListener(AUTH_SIGNED_IN_EVENT, onSignedIn);
    window.addEventListener(AUTH_SIGNED_OUT_EVENT, onSignedOut);
    return () => {
      window.removeEventListener(AUTH_SIGNED_IN_EVENT, onSignedIn);
      window.removeEventListener(AUTH_SIGNED_OUT_EVENT, onSignedOut);
    };
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    void loadProfile();
    const onProfileUpdated = () => {
      void loadProfile();
    };
    window.addEventListener(WORKSPACE_PROFILE_UPDATED_EVENT, onProfileUpdated);
    return () => {
      window.removeEventListener(WORKSPACE_PROFILE_UPDATED_EVENT, onProfileUpdated);
    };
  }, [sessionReady, loadProfile]);

  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, userName),
    [workspaceName, userName],
  );

  if (!inWorkspace || !sessionReady) {
    return <WorkspaceRouteTransition>{children}</WorkspaceRouteTransition>;
  }

  return (
    <div
      className={`app-dashboard-shell dashboard-page${isCollapsed ? " is-sidebar-collapsed" : ""}`}
    >
      <WorkspaceSidebar
        isCollapsed={isCollapsed}
        isMobileOpen={isMobileOpen}
        workspaceInitials={workspaceInfo.initials}
        workspaceName={workspaceInfo.name}
        userName={formatOwnerName(userName || "—")}
        userRole={userRole}
        userPhotoURL={userPhotoURL}
        onToggleCollapsed={toggleCollapsed}
        onCloseMobile={closeMobile}
        onOpenGuide={() => {
          closeMobile();
          router.push("/help");
        }}
        onNavigate={runNavigateHandler}
      />
      <div className="app-workspace-outlet">
        <WorkspaceRouteTransition>{children}</WorkspaceRouteTransition>
      </div>
    </div>
  );
}
