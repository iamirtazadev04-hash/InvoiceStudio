"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCachedAuthUser } from "../../lib/auth/auth-api";
import { fetchUserProfile, updateWorkspaceBranding } from "../../lib/api/settings";
import { getSettings } from "../../services/settings";
import { listInvoices } from "../../lib/api/invoices";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import NotificationBell from "../notifications/NotificationBell";
import WorkspaceSidebar from "../layout/WorkspaceSidebar";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import GalleryInvoicePreview from "./GalleryInvoicePreview";
import styles from "./TemplatesDashboard.module.css";
import {
  DEFAULT_GALLERY_TEMPLATE_ID,
  GALLERY_LAYOUTS,
  GALLERY_THEMES,
  type GalleryLayout,
} from "../../lib/invoice/galleryTemplates";
import { readPreferences } from "../../lib/settings/preferences";
import { Skeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";

interface TemplateItem {
  id: string;
  name: string;
  layout: GalleryLayout;
  style: string;
  primary: string;
  secondary: string;
  font: string;
}

const TEMPLATES: TemplateItem[] = GALLERY_LAYOUTS.flatMap((layout) =>
  GALLERY_THEMES.map((theme) => ({
    id: `gallery-${layout.id}-${theme.slug}`,
    name: theme.name,
    layout: layout.id,
    style: layout.style,
    primary: theme.primary,
    secondary: theme.secondary,
    font: theme.font,
  })),
);

type Tab = "all" | GalleryLayout | "recent";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All Templates" },
  ...GALLERY_LAYOUTS.map((layout) => ({ id: layout.id, label: layout.style })),
  { id: "recent", label: "Recently Used" },
];

export default function TemplatesDashboard() {
  const router = useRouter();
  const showToast = useToast();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string | undefined>();
  useEffect(() => {
    const cached = getCachedAuthUser();
    if (!cached) return;
    if (cached.fullName) setUserName(cached.fullName);
    if (cached.photoURL) setUserPhotoURL(cached.photoURL);
  }, []);
  const [userRole, setUserRole] = useState("");
  const { isCollapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } = useWorkspaceSidebarState();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>("all");
  const [templateSearch, setTemplateSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [showBrandingModal, setShowBrandingModal] = useState(false);
  const [brandTagline, setBrandTagline] = useState("");
  const [organizationId, setOrganizationId] = useState<string>();
  const [brandNameDraft, setBrandNameDraft] = useState(workspaceName);
  const [canEditBrandName, setCanEditBrandName] = useState(false);
  const [isBrandingLoading, setIsBrandingLoading] = useState(true);
  const [isBrandingSaving, setIsBrandingSaving] = useState(false);
  const [brandingError, setBrandingError] = useState<string>();
  const [savedBrandTagline, setSavedBrandTagline] = useState("");
  const [recentTemplates, setRecentTemplates] = useState<TemplateItem[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState<string>();
  const [defaultTemplateId, setDefaultTemplateId] = useState(DEFAULT_GALLERY_TEMPLATE_ID);

  useEffect(() => {
    const chosen = readPreferences(organizationId ?? "").templateKey;
    setDefaultTemplateId(chosen || DEFAULT_GALLERY_TEMPLATE_ID);
  }, [organizationId]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchUserProfile(), getSettings()])
      .then(([profileResult, settingsResult]) => {
        if (!active) return;
        const settings = settingsResult.status === "fulfilled" ? settingsResult.value : null;
        setBrandTagline(settings?.brandTagline ?? "");
        setSavedBrandTagline(settings?.brandTagline ?? "");
        const profile = profileResult.status === "fulfilled" ? profileResult.value : null;
        if (!profile) {
          setBrandingError("Sign in to edit workspace branding.");
          return;
        }

        const name = profile.organizationName ?? "";
        setUserName(profile.name ?? "");
        setUserPhotoURL(profile.photoURL);
        setUserRole(profile.organizationRole ?? "");
        setWorkspaceName(name);
        setBrandNameDraft(name);
        setOrganizationId(profile.organizationId);
        const role = profile.organizationRole?.toLowerCase() ?? "";
        const canEdit = role.includes("owner") || role.includes("admin");
        setCanEditBrandName(canEdit);
        if (!canEdit) {
          setBrandingError("Your account does not have permission to edit workspace branding.");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setBrandingError(
            error instanceof Error ? error.message : "Could not load workspace branding.",
          );
        }
      })
      .finally(() => {
        if (active) setIsBrandingLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listInvoices(controller.signal)
      .then((invoices) => {
        const byId = new Map(TEMPLATES.map((template) => [template.id, template]));
        const used: TemplateItem[] = [];
        const seen = new Set<string>();
        const mostRecentInvoices = [...invoices].sort((left, right) => {
          const leftCreated = left.createdAt ? Date.parse(left.createdAt) : 0;
          const rightCreated = right.createdAt ? Date.parse(right.createdAt) : 0;
          return rightCreated - leftCreated;
        });
        for (const invoice of mostRecentInvoices) {
          const key = invoice.templateKey || DEFAULT_GALLERY_TEMPLATE_ID;
          const template = byId.get(key);
          if (template && !seen.has(key)) {
            seen.add(key);
            used.push(template);
            if (used.length === 4) break;
          }
        }
        setRecentTemplates(used);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRecentError(error instanceof Error ? error.message : "Could not load recently used templates.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecentLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function handleSaveBrandName() {
    if (isBrandingSaving) return;
    if (!organizationId || !canEditBrandName) {
      const message = "You do not have permission to edit this workspace name.";
      setBrandingError(message);
      showToast(message, { type: "error" });
      return;
    }

    setIsBrandingSaving(true);
    setBrandingError(undefined);
    try {
      const saved = await updateWorkspaceBranding(organizationId, brandNameDraft, brandTagline);
      setWorkspaceName(saved.businessName);
      setBrandNameDraft(saved.businessName);
      setBrandTagline(saved.brandTagline);
      setSavedBrandTagline(saved.brandTagline);
      setShowBrandingModal(false);
      showToast("Workspace branding saved successfully.", { type: "success" });
    } catch (error: unknown) {
      const message = error instanceof Error
        ? error.message
        : "Could not save workspace branding.";
      setBrandingError(message);
      showToast(message, { type: "error" });
    } finally {
      setIsBrandingSaving(false);
    }
  }

  function handleCancelBranding() {
    setBrandNameDraft(workspaceName);
    setBrandTagline(savedBrandTagline);
    setBrandingError(undefined);
    setShowBrandingModal(false);
  }

  const query = templateSearch.trim().toLowerCase();
  const filteredTemplates = (activeTab === "recent" ? recentTemplates : TEMPLATES).filter(
    (template) =>
      (activeTab === "all" || activeTab === "recent" || template.layout === activeTab)
      && `${template.style} ${template.name}`.toLowerCase().includes(query),
  );
  // "All" is split by type; the other tabs are a single grid.
  const groups = activeTab === "all"
    ? GALLERY_LAYOUTS.map((layout) => ({
        title: layout.style,
        templates: filteredTemplates.filter((template) => template.layout === layout.id),
      })).filter((group) => group.templates.length > 0)
    : [{ title: "", templates: filteredTemplates }];

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`app-dashboard-shell dashboard-page ${styles.dashboard}${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}>
      {/* Sidebar */}
      <WorkspaceSidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={mobileNavigationOpen}
        workspaceInitials={workspaceInfo.initials}
        workspaceName={workspaceInfo.name}
        userName={formatOwnerName(userName || "—")}
        userRole={userRole}
        userPhotoURL={userPhotoURL}
        onToggleCollapsed={toggleSidebarCollapsed}
        onCloseMobile={() => setMobileNavigationOpen(false)}
        onOpenGuide={() => router.push("/dashboard#help")}
      />
      {/* Main Container */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              ref={searchInputRef}
              type="search"
              value={templateSearch}
              onChange={(event) => setTemplateSearch(event.target.value)}
              placeholder="Search all invoices and clients..."
              aria-label="Search all invoices and clients"
            />
          </label>
          <div className="dash-topbar-actions">
            <button
              type="button"
              className="dash-mobile-menu"
              aria-label={mobileNavigationOpen ? "Close workspace navigation" : "Open workspace navigation"}
              aria-expanded={mobileNavigationOpen}
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <AppProfileMenu
              triggerClassName="dash-account"
              avatarClassName="dash-account-avatar"
              name={userName}
              photoURL={userPhotoURL}
            />
          </div>
        </header>

        {/* Content Area */}
        <div className={styles.content}>
          {/* Page Header */}
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>Templates</h1>
              <p>Make every invoice feel like your business.</p>
            </div>
            <button
              type="button"
              className={styles.btnBranding}
              onClick={() => {
                setBrandNameDraft(workspaceName);
                setBrandingError(undefined);
                setShowBrandingModal(true);
              }}
            >
              <img
                src="/figma/dashboard/branding.svg"
                alt=""
                width="15"
                height="15"
              />
              <span>Customize Branding</span>
            </button>
          </div>

          {/* Type tabs */}
          <div className={styles.tabsBar} role="group" aria-label="Template type">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ""}`}
                aria-pressed={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "recent" && recentLoading ? (
            <div role="status" aria-label="Loading recently used templates">
              <Skeleton width="100%" height={220} radius={12} />
            </div>
          ) : activeTab === "recent" && recentTemplates.length === 0 ? (
            <p role="status">{recentError ? `Could not load recent templates: ${recentError}` : "No recently used templates yet."}</p>
          ) : filteredTemplates.length === 0 ? (
            <p className={styles.emptyTemplates} role="status">No templates match your search.</p>
          ) : (
            <div className={styles.typeGroups}>
              {groups.map((group) => (
                <section key={group.title || activeTab}>
                  {group.title ? <h2 className={styles.typeHeading}>{group.title}</h2> : null}
                  <div className={styles.thumbGrid}>
                    {group.templates.map((template) => (
                      <Link
                        key={template.id}
                        href={`/create?template=${template.id}`}
                        aria-label={`Use the ${template.style} ${template.name} template`}
                        className={`${styles.thumbCard} ${template.id === defaultTemplateId ? styles.thumbCardCurrent : ""}`}
                      >
                        <span className={styles.thumb}>
                          <GalleryInvoicePreview
                            layout={template.layout}
                            primaryColor={template.primary}
                            secondaryColor={template.secondary}
                            fontFamily={template.font}
                            decorative
                          />
                        </span>
                        <span>{activeTab === "recent" ? `${template.style} · ${template.name}` : template.name}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Customize Branding Modal */}
      {showBrandingModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10, 10, 12, 0.48)",
            backdropFilter: "blur(14px) saturate(75%)",
            WebkitBackdropFilter: "blur(14px) saturate(75%)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setShowBrandingModal(false)}
        >
          <div
            style={{
              background: "#211f1c",
              border: "1px solid var(--dash-line)",
              borderRadius: "14px",
              padding: "28px",
              width: "min(460px, 100%)",
              color: "var(--dash-ink)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 16px", fontSize: "18px" }}>
              Customize Branding
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: "13px", color: "var(--dash-dim)" }}>
              Workspace name and tagline changes are saved and shown on your invoices.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label htmlFor="workspace-brand-name" style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Workspace Brand Name
                </label>
                <input
                  id="workspace-brand-name"
                  type="text"
                  value={brandNameDraft}
                  onChange={(event) => setBrandNameDraft(event.currentTarget.value)}
                  maxLength={160}
                  required
                  disabled={!canEditBrandName || isBrandingLoading || isBrandingSaving}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: canEditBrandName ? "#fff" : "var(--dash-muted)",
                    opacity: canEditBrandName ? 1 : 0.8,
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Brand Tagline
                </label>
                <input
                  aria-label="Brand tagline"
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  maxLength={255}
                  disabled={!canEditBrandName || isBrandingLoading || isBrandingSaving}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: canEditBrandName ? "#fff" : "var(--dash-muted)",
                    opacity: canEditBrandName ? 1 : 0.8,
                  }}
                />
              </div>
              {brandingError ? (
                <p role="alert" style={{ margin: 0, color: "#ff9b8f", fontSize: "12px" }}>
                  {brandingError}
                </p>
              ) : null}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleCancelBranding}
                  disabled={isBrandingSaving}
                  style={{
                    height: "38px",
                    padding: "0 16px",
                    borderRadius: "8px",
                    border: "1px solid var(--dash-line)",
                    background: "transparent",
                    color: "#b8aea1",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBrandName}
                  disabled={!canEditBrandName || isBrandingLoading || isBrandingSaving}
                  style={{
                    height: "38px",
                    padding: "0 20px",
                    borderRadius: "9999px",
                    background: !canEditBrandName || isBrandingLoading || isBrandingSaving ? "#b8aea1" : "#e5d7c3",
                    color: "#171615",
                    border: "none",
                    fontWeight: 600,
                    cursor: !canEditBrandName || isBrandingLoading || isBrandingSaving ? "not-allowed" : "pointer",
                  }}
                >
                  {isBrandingSaving ? "Saving…" : "Save Branding"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
