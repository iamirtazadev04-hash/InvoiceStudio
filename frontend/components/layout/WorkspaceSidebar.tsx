"use client";

import { useEffect, useState, type FocusEvent, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import UserAvatar from "../auth/UserAvatar";
import SignOutButton from "./SignOutButton";
import SidebarBrandControl from "../ui/SidebarBrandControl";
import { useRemembered } from "../../lib/utils/useRemembered";
import { fetchAdminAccess, readCachedAdminAccess, type AdminAccess } from "../../lib/api/admin";

const mainLinks = [
  { label: "Dashboard", href: "/dashboard", icon: "/figma/dashboard/nav-dashboard.svg" },
  { label: "Create Invoice", href: "/create", icon: "/figma/dashboard/nav-create.svg" },
  { label: "Clients", href: "/clients", icon: "/figma/dashboard/nav-clients.svg" },
  { label: "Templates", href: "/my-templates", icon: "/figma/dashboard/nav-templates.svg" },
];

const adminLink = { label: "Admin", href: "/admin", icon: "/figma/dashboard/nav-admin.svg" };

const preferenceLinks = [
  { label: "Settings", href: "/settings", icon: "/figma/dashboard/nav-settings.svg" },
  { label: "Help & Support", href: "/help", icon: "/figma/dashboard/nav-help.svg" },
];

interface WorkspaceSidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  workspaceInitials: string;
  workspaceName: string;
  userName: string;
  userRole?: string;
  userPhotoURL?: string | null;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onOpenGuide: () => void;
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>, href: string) => void;
}

/** Readable name for a workspace role code. The workspace owner manages it, so is shown as its admin. */
function roleLabel(role: string | undefined): string {
  switch ((role ?? "").trim().toUpperCase()) {
    case "":
    case "OWNER":
      return "Workspace admin";
    case "ADMIN":
      return "Admin";
    case "MEMBER":
      return "Member";
    case "GUEST":
      return "Guest";
    default:
      return role ?? "";
  }
}

export default function WorkspaceSidebar({
  isCollapsed,
  isMobileOpen,
  workspaceInitials,
  workspaceName,
  userName,
  userRole,
  userPhotoURL,
  onToggleCollapsed,
  onCloseMobile,
  onOpenGuide,
  onNavigate,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  // "Workspace" and "—" are the pages' placeholders while the profile loads.
  const loadingWorkspace = workspaceName === "Workspace";
  const shownWorkspace = useRemembered("workspace", loadingWorkspace ? "" : workspaceName) || workspaceName;
  const shownInitials = useRemembered("initials", loadingWorkspace ? "" : workspaceInitials) || workspaceInitials;
  const shownUser = useRemembered("owner", userName === "—" ? "" : userName) || userName;
  const shownRole = useRemembered("role", userRole ?? "") || userRole;
  const shownPhoto = useRemembered("photo", userPhotoURL ?? "") || userPhotoURL;
  const [tooltip, setTooltip] = useState<{ label: string; top: number } | null>(null);
  const [adminAccess, setAdminAccess] = useState<AdminAccess | null>(null);
  const canOpenAdmin = Boolean(adminAccess?.superAdmin || adminAccess?.workspaceAdmin);
  const settingsLinks = canOpenAdmin ? [adminLink, ...preferenceLinks] : preferenceLinks;

  useEffect(() => {
    let active = true;
    const cached = readCachedAdminAccess();
    if (cached) {
      setAdminAccess(cached);
      return;
    }
    // An older API without admin pages simply leaves the link hidden.
    fetchAdminAccess()
      .then((access) => {
        if (active) setAdminAccess(access);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function toggleCollapsed() {
    setTooltip(null);
    onToggleCollapsed();
  }

  function showTooltip(
    label: string,
    event: MouseEvent<HTMLAnchorElement> | FocusEvent<HTMLAnchorElement>,
  ) {
    if (!isCollapsed || window.innerWidth <= 1180) return;
    const rect = event.currentTarget.getBoundingClientRect();
    // Rects are in screen pixels; the fixed tooltip is placed in the page's zoomed pixels.
    const zoom = (event.currentTarget as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
    setTooltip({ label, top: (rect.top + rect.height / 2) / zoom });
  }

  function handleNavigate(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (onNavigate) {
      onNavigate(event, href);
      if (event.defaultPrevented) return;
    }
    onCloseMobile();
  }

  function isActive(href: string) {
    return pathname === href || (href !== "/dashboard" && pathname?.startsWith(`${href}/`));
  }

  return (
    <>
      <button
        className={`dash-scrim${isMobileOpen ? " is-visible" : ""}`}
        type="button"
        aria-label="Close workspace navigation"
        tabIndex={isMobileOpen ? 0 : -1}
        onClick={onCloseMobile}
      />
      <aside
        className={`dash-sidebar${isCollapsed ? " is-collapsed" : ""}${isMobileOpen ? " is-open" : ""}`}
        aria-label="Workspace navigation"
      >
        {isCollapsed && (
          <div
            className={`dash-nav-tooltip${tooltip ? " is-visible" : ""}`}
            style={{ top: tooltip?.top ?? 0 }}
            role="tooltip"
          >
            {tooltip?.label ?? ""}
          </div>
        )}
        <div className="dash-sidebar-header">
          <SidebarBrandControl
            isCollapsed={isCollapsed}
            onToggle={toggleCollapsed}
            toggleClassName="dash-sidebar-toggle"
          />
        </div>

        <div className="dash-sidebar-main">
          <div className="dash-workspace">
            <span className="dash-workspace-avatar">{shownInitials}</span>
            <div className="dash-workspace-copy">
              <small>WORKSPACE</small>
              <strong title={shownWorkspace}>{shownWorkspace}</strong>
            </div>
          </div>

          <nav className="dash-nav-groups" aria-label="Main">
            <div className="dash-nav-group">
              <div className="dash-nav">
                {mainLinks.map((item) => (
                  <Link
                    className={`dash-nav-link${isActive(item.href) ? " is-active" : ""}`}
                    href={item.href}
                    key={item.href}
                    title={isCollapsed ? undefined : item.label}
                    onMouseEnter={(event) => showTooltip(item.label, event)}
                    onMouseLeave={() => setTooltip(null)}
                    onFocus={(event) => showTooltip(item.label, event)}
                    onBlur={() => setTooltip(null)}
                    onClick={(event) => handleNavigate(event, item.href)}
                  >
                    {item.href === "/dashboard" ? (
                      <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                        <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.6" />
                        <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.6" />
                        <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.6" />
                        <rect x="9" y="9" width="5.5" height="5.5" rx="1.6" />
                      </svg>
                    ) : (
                      <img src={item.icon} alt="" />
                    )}
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
            <div className="dash-nav-group">
              <div className="dash-nav">
                {settingsLinks.map((item) => (
                  <Link
                    className={`dash-nav-link${isActive(item.href) ? " is-active" : ""}`}
                    href={item.href}
                    key={item.href}
                    title={isCollapsed ? undefined : item.label}
                    onMouseEnter={(event) => showTooltip(item.label, event)}
                    onMouseLeave={() => setTooltip(null)}
                    onFocus={(event) => showTooltip(item.label, event)}
                    onBlur={() => setTooltip(null)}
                    onClick={(event) => handleNavigate(event, item.href)}
                  >
                    <img src={item.icon} alt="" />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </nav>

          <div className="dash-quick-card">
            <span className="dash-quick-inner">
              <img className="dash-quick-icon" src="/figma/dashboard/quick-start.svg" alt="" />
              <strong>Quick Start Guide</strong>
              <span className="dash-quick-copy">
                Learn how to send your first invoice in a few minutes
              </span>
              <button type="button" className="dash-quick-button" onClick={onOpenGuide}>
                Open guide
                <svg className="dash-quick-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              </button>
            </span>
          </div>
        </div>

        <div className="dash-sidebar-bottom">
          <div className="dash-sidebar-profile">
            <UserAvatar
              className="dash-profile-avatar"
              name={shownUser}
              photoURL={shownPhoto ?? undefined}
            />
            <span className="dash-profile-copy">
              <strong title={shownUser}>{shownUser}</strong>
              <small>{adminAccess?.superAdmin ? "Super admin" : roleLabel(shownRole)}</small>
            </span>
            <SignOutButton className="dash-profile-logout" />
          </div>
        </div>
      </aside>
    </>
  );
}
