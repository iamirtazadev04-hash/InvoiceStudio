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
    description: "Timeless and professional and more focus on your work.",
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

  const [activeTab, setActiveTab] = useState<"all" | "recent">("all");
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
          const key = invoice.templateKey || "classic";
          const template = byId.get(key);
          if (template && !seen.has(key)) {
            seen.add(key);
            used.push(template);
            if (used.length === 3) break;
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
      setBrandingError("You do not have permission to edit this workspace name.");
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
    setBrandTagline(savedBrandTagline);
    setBrandingError(undefined);
    setShowBrandingModal(false);
  }

  const displayedTemplates = activeTab === "all" ? TEMPLATES : recentTemplates;
  const filteredTemplates = displayedTemplates.filter((template) =>
    `${template.name} ${template.description}`
      .toLowerCase()
      .includes(templateSearch.trim().toLowerCase()),
  );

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
              className={styles.mobileMenu}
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
          {activeTab === "recent" && recentLoading ? (
            <p role="status">Loading recently used templates…</p>
          ) : activeTab === "recent" && recentTemplates.length === 0 ? (
            <p role="status">{recentError ? `Could not load recent templates: ${recentError}` : "No recently used templates yet."}</p>
          ) : filteredTemplates.length === 0 ? (
            <p className={styles.emptyTemplates} role="status">
              {templateSearch ? "No templates match your search." : "No templates to show."}
            </p>
          ) : <div className={styles.templatesGrid}>
            {filteredTemplates.map((template) => (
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
                            <h5>{workspaceName || "Jackson Studio"}</h5>
                            <p>{brandTagline || "Design with purpose."}</p>
                          </div>
                          <div className={styles.classicTitle}>INVOICE</div>
                        </div>

                        <div className={styles.classicMetaRow}>
                          <div>
                            <strong>BILL TO</strong>
                            <div>Olivia Rhye</div>
                            <div className={styles.previewEmail}>olivia@rhye.design</div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <strong>INV#13</strong>
                            <div>Issued Nov 01, 2026</div>
                            <div>Due Nov 14, 2026</div>
                          </div>
                        </div>

                        <div className={styles.classicBanner}>
                          <span>DESCRIPTION</span>
                          <span>AMOUNT</span>
                        </div>

                        <div className={styles.classicItemRow}>
                          <span>Brand strategy workshop</span>
                          <span>$500.00</span>
                        </div>
                      </div>

                      <div>
                        <div className={styles.classicTotalRow}>
                          <span>Total due</span>
                          <strong>$500.00</strong>
                        </div>
                        <div className={styles.classicFooterNote}>
                          Thank you for trusting {workspaceName || "Jackson Studio"} with your brand.
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Card 2: Minimal */}
                  {template.styleClass === "minimal" && (
                    <div className={`${styles.miniPaper} ${styles.paperMinimal}`}>
                      <div>
                        <div className={styles.minimalSeal}>JS</div>
                        <div className={styles.minimalBrand}>{workspaceName || "Jackson Studio"}</div>
                        <p className={styles.previewTagline}>DESIGN WITH PURPOSE</p>
                        <div className={styles.minimalTitle}>Invoice.</div>
                        <div className={styles.minimalNumber}>INV#13</div>
                        <div className={styles.minimalDates}>
                          <span>Olivia Rhye<br />18 Market Street</span>
                          <span>Issued Nov 01, 2026<br />Due Nov 14, 2026</span>
                        </div>
                        <div className={styles.minimalItems}>
                          <div className={styles.minimalRow}>
                            <span>Brand strategy workshop</span>
                            <span>$500.00</span>
                          </div>
                          <div className={styles.minimalRow}>
                            <span>Visual identity refinements</span>
                            <span>$360.00</span>
                          </div>
                        </div>
                      </div>
                      <div className={styles.minimalTotal}>
                        <span>TOTAL DUE</span>
                        <strong>$860.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 3: Bold */}
                  {template.styleClass === "bold" && (
                    <div className={`${styles.miniPaper} ${styles.paperBold}`}>
                      <div>
                        <div className={styles.boldBrand}>{workspaceName || "Jackson Studio"}</div>
                        <p className={styles.previewTagline}>DESIGN WITH PURPOSE</p>
                        <div className={styles.boldTitle}>INVOICE</div>
                        <div className={styles.boldMeta}>
                          <span>Olivia Rhye<br />olivia@rhye.design</span>
                          <span>INV#13<br />Due Nov 14, 2026</span>
                        </div>
                        <div style={{ fontSize: "7px", color: "#8c8276", margin: "4px 0" }}>
                          BILL TO: OLIVIA RHYE · USD ($)
                        </div>
                        <div className={styles.boldItems}>
                          <div className={styles.boldRow}>
                            <span>Brand strategy workshop</span>
                            <span>$500.00</span>
                          </div>
                          <div className={styles.boldRow}>
                            <span>Visual identity refinements</span>
                            <span>$360.00</span>
                          </div>
                        </div>
                      </div>
                      <div className={styles.boldTotal}>
                        <span>TOTAL DUE</span>
                        <strong>$860.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 4: Studio */}
                  {template.styleClass === "studio" && (
                    <div className={`${styles.miniPaper} ${styles.paperStudio}`}>
                      <div>
                        <div className={styles.studioHeader}>
                          <div className={styles.studioBrand}>
                            {workspaceName || "Jackson Studio"}
                          </div>
                          <div className={styles.studioTitle}>INVOICE</div>
                        </div>
                        <p className={styles.previewTagline}>DESIGN WITH PURPOSE</p>
                        <div className={styles.studioInvoiceTitle}>Invoice.</div>
                        <div className={styles.studioInvoiceMeta}>INV#13 <span>Due Nov 14, 2026</span></div>
                        <div className={styles.studioLine} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#57534e" }}>
                          <span>BILL TO: Olivia Rhye</span>
                          <span>USD ($)</span>
                        </div>
                        <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "3px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Brand strategy workshop</span>
                            <span>$500.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Visual identity refinements</span>
                            <span>$360.00</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "6px" }}>
                        <span>TOTAL DUE</span>
                        <strong style={{ fontSize: "12px", fontWeight: 800 }}>$860.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 5: Essential */}
                  {template.styleClass === "essential" && (
                    <div className={`${styles.miniPaper} ${styles.paperEssential}`}>
                      <div>
                        <div className={styles.essentialSeal}>JS</div>
                        <div className={styles.essentialBrand}>{workspaceName || "Jackson Studio"}</div>
                        <p className={styles.previewTagline}>DESIGN WITH PURPOSE</p>
                        <div className={styles.essentialTitle}>INVOICE</div>
                        <div className={styles.essentialNumber}>INV#13</div>
                        <div className={styles.essentialDivider} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#78716c", marginBottom: "6px" }}>
                          <span>Olivia Rhye<br />18 Market Street, San Francisco</span>
                          <span>Issued Nov 01, 2026<br />Due Nov 14, 2026</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Brand strategy workshop</span>
                            <span>$500.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Visual identity refinements</span>
                            <span>$360.00</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,0.1)", paddingTop: "6px" }}>
                        <span>TOTAL DUE</span>
                        <strong style={{ fontSize: "12px", fontWeight: 800 }}>$860.00</strong>
                      </div>
                    </div>
                  )}

                  {/* Card 6: Executive */}
                  {template.styleClass === "executive" && (
                    <div className={`${styles.miniPaper} ${styles.paperExecutive}`}>
                      <div>
                        <div className={styles.executiveHeader}>
                          <div className={styles.executiveBrand}>{workspaceName || "Jackson Studio"}</div>
                        </div>
                        <div className={styles.executiveInvoiceTitle}>Invoice</div>
                        <p className={styles.previewTagline}>DESIGN WITH PURPOSE</p>
                        <div className={styles.executiveMeta}>BILLED TO <strong>Olivia Rhye</strong><span>ISSUED Nov 01, 2026</span><span>DUE Nov 14, 2026</span></div>
                        <div className={styles.executiveRule} />
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", color: "#57534e", marginBottom: "6px" }}>
                          <span>DESCRIPTION</span>
                          <span>AMOUNT</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Brand strategy workshop</span>
                            <span>$500.00</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Visual identity refinements</span>
                            <span>$360.00</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className={styles.executiveTotalRule} />
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingTop: "4px" }}>
                          <span>TOTAL DUE</span>
                          <strong style={{ fontSize: "20px", fontWeight: 500, color: "#000" }}>$860.00</strong>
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
          </div>}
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
