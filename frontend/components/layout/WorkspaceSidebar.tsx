"use client";

import { useState, type FocusEvent, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import UserAvatar from "../auth/UserAvatar";
import SignOutButton from "./SignOutButton";
import SidebarBrandControl from "../ui/SidebarBrandControl";
import { useRemembered } from "../../lib/utils/useRemembered";

const mainLinks = [
  { label: "Dashboard", href: "/dashboard", icon: "/figma/dashboard/nav-dashboard.svg" },
  { label: "Create Invoice", href: "/create", icon: "/figma/dashboard/nav-create.svg" },
  { label: "Clients", href: "/clients", icon: "/figma/dashboard/nav-clients.svg" },
  { label: "Templates", href: "/my-templates", icon: "/figma/dashboard/nav-templates.svg" },
];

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
    setTooltip({ label, top: rect.top + rect.height / 2 });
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
                {preferenceLinks.map((item) => (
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
              <small>{shownRole || "Owner"}</small>
            </span>
            <SignOutButton className="dash-profile-logout" />
          </div>
        </div>
      </aside>
    </>
  );
}
