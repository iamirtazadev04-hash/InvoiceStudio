"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchUserProfile, updateOrganizationName } from "../../lib/api/settings";
import { formatWorkspaceDisplay } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";
import styles from "./TemplatesDashboard.module.css";

interface TemplateItem {
  id: string;
  name: string;
  description: string;
  styleClass: string;
  highlighted?: boolean;
}

const TEMPLATES: TemplateItem[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Less noise. More focus on your work.",
    styleClass: "classic",
    highlighted: true,
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Less noise. More focus on your work.",
    styleClass: "minimal",
  },
  {
    id: "bold",
    name: "Bold",
    description: "A confident first impression, every time.",
    styleClass: "bold",
  },
  {
    id: "studio",
    name: "Studio",
    description: "For creative work with a personal touch.",
    styleClass: "studio",
  },
  {
    id: "essential",
    name: "Essential",
    description: "Refined typography and generous space.",
    styleClass: "essential",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Detailed line items, beautifully organized.",
    styleClass: "executive",
  },
];

export default function TemplatesDashboard() {
  const router = useRouter();
  const searchInputId = useId();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem("invoicestudio_sidebar_collapsed") === "1");
    } catch {
      // ignore
    }
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  const [activeTab, setActiveTab] = useState<"all" | "recent">("all");
  const [showBrandingModal, setShowBrandingModal] = useState(false);
  const [brandTagline, setBrandTagline] = useState("");
  const [organizationId, setOrganizationId] = useState<string>();
  const [brandNameDraft, setBrandNameDraft] = useState(workspaceName);
  const [canEditBrandName, setCanEditBrandName] = useState(false);
  const [isBrandingLoading, setIsBrandingLoading] = useState(true);
  const [isBrandingSaving, setIsBrandingSaving] = useState(false);
  const [brandingError, setBrandingError] = useState<string>();

  useEffect(() => {
    let active = true;
    fetchUserProfile()
      .then((profile) => {
        if (!active) return;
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
          setBrandingError("Your account does not have permission to edit this workspace name.");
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

  async function handleSaveBrandName() {
    if (isBrandingSaving) return;
    if (!organizationId || !canEditBrandName) {
      setBrandingError("You do not have permission to edit this workspace name.");
      return;
    }

    setIsBrandingSaving(true);
    setBrandingError(undefined);
    try {
      const savedName = await updateOrganizationName(organizationId, brandNameDraft);
      setWorkspaceName(savedName);
      setBrandNameDraft(savedName);
      setShowBrandingModal(false);
    } catch (error: unknown) {
      setBrandingError(
        error instanceof Error ? error.message : "Could not save workspace branding.",
      );
    } finally {
      setIsBrandingSaving(false);
    }
  }

  function handleCancelBranding() {
    setBrandNameDraft(workspaceName);
    setBrandingError(undefined);
    setShowBrandingModal(false);
  }

  const displayedTemplates =
    activeTab === "all" ? TEMPLATES : TEMPLATES.slice(0, 3);

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarMain}>
          <div className={styles.sidebarHeader}>
            <BrandLogo href="/dashboard" />
            <button
              type="button"
              className={styles.sidebarToggle}
              onClick={toggleSidebarCollapsed}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect width="18" height="18" x="3" y="3" rx="4" />
                <path d="M9 3v18" />
              </svg>
            </button>
          </div>

          {/* Workspace Switcher */}
          <button type="button" className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>
              {workspaceInfo.initials}
            </span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
            <span className={styles.chevronUpDown} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m7 15 5 5 5-5" />
                <path d="m7 9 5-5 5 5" />
              </svg>
            </span>
          </button>

          {/* Nav Groups */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              {/* Navigation heading removed */}
              <div className={styles.navList}>
                <Link href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link href="/create" className={styles.navLink} title="Create Invoice">
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link href="/clients" className={styles.navLink} title="Clients">
                  <img
                    src="/figma/dashboard/nav-clients.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Clients</span>
                </Link>
                <Link
                  href="/templates"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                  title="Templates"
                >
                  <img
                    src="/figma/dashboard/nav-templates.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Templates</span>
                </Link>
              </div>
            </div>

            <div className={styles.navGroup}>
              <p className={styles.navHeading}>PREFERENCES</p>
              <div className={styles.navList}>
                <Link href="/settings" className={styles.navLink} title="Settings">
                  <img
                    src="/figma/dashboard/nav-settings.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Settings</span>
                </Link>
                <Link href="/help" className={styles.navLink} title="Help &amp; Support">
                  <img
                    src="/figma/dashboard/nav-help.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Help &amp; Support</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* Quick Start Guide Card */}
          <div className={styles.quickGuideCard}>
            <img
              src="/figma/dashboard/quick-start.svg"
              alt=""
              className={styles.quickGuideIcon}
            />
            <h4>Quick Start Guide</h4>
            <p>Learn how to send your first invoice in a few minutes.</p>
            <button
              type="button"
              className={styles.quickGuideBtn}
              onClick={() => router.push("/dashboard")}
            >
              <span>Open Guide</span>
              <span className={styles.quickGuideBtnArrow}>➔</span>
            </button>
          </div>

          {/* Profile Row */}
          <div className={styles.profileRow}>
            <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong>{userName || "—"}</strong>
              <small>{userRole || "—"}</small>
            </div>
            <button
              type="button"
              className={styles.profileDotsBtn}
              aria-label="User menu"
              onClick={() => router.push("/login")}
            >
              <img src="/figma/dashboard/dots.svg" alt="" width="16" height="16" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className={styles.main}>
        {/* Topbar */}
        <header className={styles.topbar}>
          <div className={styles.searchWrap}>
            <img
              src="/figma/dashboard/search.svg"
              alt=""
              className={styles.searchIcon}
            />
            <input
              id={searchInputId}
              type="search"
              placeholder="Search anything..."
              className={styles.searchInput}
            />
            <kbd className={styles.searchKbd}>⌘K</kbd>
          </div>

          <div className={styles.topbarActions}>
            <NotificationBell className={styles.bellBtn} iconClassName={styles.bellIcon} />
            <button
              type="button"
              className={styles.profileMenu}
              onClick={() => router.push("/login")}
            >
              <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileMenuAvatar} />
              <span>{userName || "—"}</span>
              <img
                src="/figma/dashboard/chevron-down.svg"
                alt=""
                className={styles.chevronDownIcon}
              />
            </button>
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

          {/* Filter Tabs */}
          <div className={styles.tabsBar}>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                activeTab === "all" ? styles.tabBtnActive : ""
              }`}
              onClick={() => setActiveTab("all")}
            >
              All Templates
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${
                activeTab === "recent" ? styles.tabBtnActive : ""
              }`}
              onClick={() => setActiveTab("recent")}
            >
              Recently Used
            </button>
          </div>

          {/* Templates Grid (2 rows x 3 columns) */}
          <div className={styles.templatesGrid}>
            {displayedTemplates.map((template) => (
              <div
                key={template.id}
                className={`${styles.templateCard} ${
                  template.highlighted ? styles.templateCardHighlighted : ""
                }`}
              >
                {/* Paper Preview Canvas */}
                <div className={styles.previewCanvas}>
                  {/* Card 1: Classic */}
                  {template.styleClass === "classic" && (
                    <div className={`${styles.miniPaper} ${styles.paperClassic}`}>
                      <div>
                        <div className={styles.classicHeader}>
                          <div className={styles.classicBrand}>
                            <h5>{workspaceName || "—"}</h5>
                            <p>{brandTagline}</p>
                          </div>
                          <div className={styles.classicTitle}>INVOICE</div>
                        </div>

                        <div className={styles.classicMetaRow}>
                          <div>
                            <strong>BILL TO</strong>
                            <div>Client</div>
                            <div style={{ color: "#78716c", fontSize: "6.5px" }}>
                              client email
                            </div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <strong>INV #</strong>
                            <div>Issued —</div>
                            <div>Due —</div>
                          </div>
                        </div>

                        <div className={styles.classicBanner}>
                          <span>DESCRIPTION</span>
                          <span>AMOUNT</span>
                        </div>

                        <div className={styles.classicItemRow}>
                          <span>Item</span>
                          <span>$0.00</span>
                        </div>
                      </div>

                      <div>
                        <div className={styles.classicTotalRow}>
                          <span>Total due</span>
                          <strong>$0.00</strong>
                        </div>
                        <div className={styles.classicFooterNote}>
                          Thank you for your business.
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 2: Minimal */}
                  {template.styleClass === "minimal" && (
                    <div className={`${styles.miniPaper} ${styles.paperMinimal}`}>
                      <div>
                        <div className={styles.minimalBrand}>{workspaceName || "—"}</div>
                        <div className={styles.minimalTitle}>Invoice.</div>
                        <div className={styles.minimalDates}>
                          <span>INV # · —</span>
                          <span>Due —</span>
                        </div>
                        <div className={styles.minimalItems}>
                          <div className={styles.minimalRow}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                          <div className={styles.minimalRow}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                        </div>
                      </div>
                      <div className={styles.minimalTotal}>
                        <span>TOTAL DUE</span>
                        <strong>$0.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 3: Bold */}
                  {template.styleClass === "bold" && (
                    <div className={`${styles.miniPaper} ${styles.paperBold}`}>
                      <div>
                        <div className={styles.boldBrand}>{workspaceName || "—"}</div>
                        <div className={styles.boldTitle}>Invoice.</div>
                        <div className={styles.boldMeta}>
                          <span>INV # · —</span>
                          <span>Due —</span>
                        </div>
                        <div style={{ fontSize: "7px", color: "#8c8276", margin: "4px 0" }}>
                          BILL TO: Client · USD ($)
                        </div>
                        <div className={styles.boldItems}>
                          <div className={styles.boldRow}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                          <div className={styles.boldRow}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                        </div>
                      </div>
                      <div className={styles.boldTotal}>
                        <span>TOTAL DUE</span>
                        <strong>$0.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 4: Studio */}
                  {template.styleClass === "studio" && (
                    <div className={`${styles.miniPaper} ${styles.paperStudio}`}>
                      <div>
                        <div className={styles.studioHeader}>
                          <div className={styles.studioBrand}>
                            {workspaceName || "—"}
                          </div>
                          <div className={styles.studioTitle}>INVOICE</div>
                        </div>
                        <div className={styles.studioLine} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#57534e" }}>
                          <span>BILL TO: Client</span>
                          <span>Due —</span>
                        </div>
                        <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "3px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "6px" }}>
                        <span>TOTAL DUE</span>
                        <strong style={{ fontSize: "12px", fontWeight: 800 }}>$0.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 5: Essential */}
                  {template.styleClass === "essential" && (
                    <div className={`${styles.miniPaper} ${styles.paperEssential}`}>
                      <div>
                        <div className={styles.essentialBrand}>{workspaceName || "—"}</div>
                        <div className={styles.essentialTitle}>INVOICE</div>
                        <div className={styles.essentialDivider} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#78716c", marginBottom: "6px" }}>
                          <span>BILL TO: Client</span>
                          <span>USD ($)</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "6px" }}>
                        <span>TOTAL DUE</span>
                        <strong style={{ fontSize: "12px", fontWeight: 800 }}>$0.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 6: Executive */}
                  {template.styleClass === "executive" && (
                    <div className={`${styles.miniPaper} ${styles.paperExecutive}`}>
                      <div>
                        <div className={styles.executiveHeader}>
                          <div className={styles.executiveTitle}>INVOICE</div>
                          <div className={styles.executiveBrand}>{workspaceName || "—"}</div>
                        </div>
                        <div className={styles.executiveRule} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#57534e", marginBottom: "6px" }}>
                          <span>BILL TO: Client</span>
                          <span>USD ($)</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Item</span>
                            <span>$0.00</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className={styles.executiveTotalRule} />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingTop: "4px" }}>
                          <span>TOTAL DUE</span>
                          <strong style={{ fontSize: "12px", fontWeight: 800, color: "#000" }}>$0.00</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Info Below Preview */}
                <div className={styles.cardInfo}>
                  <h3 className={styles.cardTitle}>{template.name}</h3>
                  <p className={styles.cardDesc}>{template.description}</p>
                  <Link
                    href={`/create?template=${template.id}`}
                    className={styles.useLink}
                  >
                    <span>Use template</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Customize Branding Modal */}
      {showBrandingModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(4px)",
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
              Workspace name changes are saved and shown in these template previews.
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
                  type="text"
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                  style={{
                    width: "100%",
                    height: "40px",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: "#fff",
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
