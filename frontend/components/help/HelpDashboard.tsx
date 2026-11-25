"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./HelpDashboard.module.css";
import { fetchClientDirectory } from "../../lib/api/clients";
import { listInvoices } from "../../lib/api/invoices";
import { fetchUserProfile } from "../../lib/api/settings";
import { clearAuthSession, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import { getSettings } from "../../services/settings";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";
import AppProfileMenu from "../layout/AppProfileMenu";
import SignOutButton from "../layout/SignOutButton";

type FaqTopic = "invoices" | "clients" | "templates" | "account";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  topic: FaqTopic;
  topicLabel: string;
}

interface ChecklistStep {
  id: string;
  label: string;
  href: string;
  done: boolean;
}

const SUPPORT_EMAIL = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "").trim();
const SHOW_SUPPORT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(SUPPORT_EMAIL);

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    question: "How do I send my first invoice?",
    answer:
      "Open Create Invoice, choose a client, add your line items, then review the preview before creating the invoice. After creation, use the invoice actions to send it to your client.",
    topic: "invoices",
    topicLabel: "Invoices & payments",
  },
  {
    id: "faq-2",
    question: "Where can I set my default currency and tax rate?",
    answer:
      "Go to Settings > Invoice defaults. Currency, default tax rate, invoice prefix, and default notes are saved for your workspace and used when you create a new invoice.",
    topic: "account",
    topicLabel: "Account & billing",
  },
  {
    id: "faq-3",
    question: "How do I change my invoice template?",
    answer:
      "Open Templates from the sidebar and choose Use template on the style you want. Your business name is shared from Settings, so branding stays consistent.",
    topic: "templates",
    topicLabel: "Templates & branding",
  },
  {
    id: "faq-4",
    question: "How do I download an invoice PDF?",
    answer:
      "Open the invoice preview after creating an invoice and use the download action there. The PDF uses the invoice details and template selected for that invoice.",
    topic: "invoices",
    topicLabel: "Invoices & payments",
  },
  {
    id: "faq-5",
    question: "How do I add a client?",
    answer:
      "Go to Clients and use Add client. Once saved, the client is available in the client picker when you create an invoice.",
    topic: "clients",
    topicLabel: "Clients & contacts",
  },
  {
    id: "faq-6",
    question: "How do I find a client quickly?",
    answer:
      "The Clients page searches your client directory as you type. You can also filter by status and move through pages when you have many clients.",
    topic: "clients",
    topicLabel: "Clients & contacts",
  },
  {
    id: "faq-7",
    question: "Why can I see settings but not save them?",
    answer:
      "Workspace settings are editable by owners and admins. If your role is a member or guest, the settings page is read-only and the Save button is disabled.",
    topic: "account",
    topicLabel: "Account & billing",
  },
  {
    id: "faq-8",
    question: "Can I change the business name shown on templates?",
    answer:
      "Yes. Update Business name under Settings > Business details. Templates read the workspace name from the same place, so you only need to change it once.",
    topic: "templates",
    topicLabel: "Templates & branding",
  },
];

const TOPICS: Array<{ id: FaqTopic; title: string; description: string; icon: string }> = [
  {
    id: "invoices",
    title: "Invoices & payments",
    description: "Create, send, and track invoices.",
    icon: "/figma/dashboard/nav-dashboard.svg",
  },
  {
    id: "clients",
    title: "Clients & contacts",
    description: "Keep your relationships organized.",
    icon: "/figma/dashboard/nav-clients.svg",
  },
  {
    id: "templates",
    title: "Templates & branding",
    description: "Give every invoice your signature.",
    icon: "/figma/dashboard/nav-templates.svg",
  },
  {
    id: "account",
    title: "Account & billing",
    description: "Manage your workspace and plan.",
    icon: "/figma/dashboard/nav-settings.svg",
  },
];

const CHECKLIST_STEPS: ChecklistStep[] = [
  { id: "profile", label: "Set up your business profile", href: "/settings", done: false },
  { id: "client", label: "Add your first client", href: "/clients", done: false },
  { id: "invoice", label: "Create and send an invoice", href: "/create", done: false },
];

function isSessionError(error: unknown): boolean {
  return error instanceof Error && /session|unauthori[sz]ed|sign in/i.test(error.message);
}

export default function HelpDashboard() {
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<FaqTopic | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<string | null>("faq-1");

  const [showContactModal, setShowContactModal] = useState(false);
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<ChecklistStep[]>(CHECKLIST_STEPS);
  const [checklistLoading, setChecklistLoading] = useState(true);
  const [checklistError, setChecklistError] = useState(false);

  useEffect(() => {
    try {
      setSidebarCollapsed(localStorage.getItem("invoicestudio_sidebar_collapsed") === "1");
    } catch {
      setSidebarCollapsed(false);
    }
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("invoicestudio_sidebar_collapsed", next ? "1" : "0");
      } catch {
        setSidebarCollapsed(next);
      }
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setChecklistLoading(true);
      const session = await restoreAuthSession();
      if (!session) {
        clearAuthSession();
        router.replace("/login");
        return;
      }

      const [profileRes, settingsRes, clientsRes, invoicesRes] = await Promise.allSettled([
        fetchUserProfile(),
        getSettings(controller.signal),
        fetchClientDirectory({ page: 1, pageSize: 1 }, controller.signal),
        listInvoices(controller.signal),
      ]);

      if (!active || controller.signal.aborted) return;

      const results = [profileRes, settingsRes, clientsRes, invoicesRes];
      if (results.some((result) => result.status === "rejected" && isSessionError(result.reason))) {
        clearAuthSession();
        router.replace("/login");
        return;
      }

      if (profileRes.status === "fulfilled" && profileRes.value) {
        if (profileRes.value.name) setUserName(profileRes.value.name);
        if (profileRes.value.photoURL) setUserPhotoURL(profileRes.value.photoURL);
        setWorkspaceName(profileRes.value.organizationName ?? "");
        setUserRole(profileRes.value.organizationRole ?? "");
      }

      const settings = settingsRes.status === "fulfilled" ? settingsRes.value : null;
      const profileDone = Boolean(
        profileRes.status === "fulfilled" &&
          profileRes.value?.organizationName?.trim() &&
          (settings?.email?.trim() || settings?.phone?.trim()),
      );
      const clientDone =
        clientsRes.status === "fulfilled" && clientsRes.value.summary.totalClients > 0;
      const invoiceDone =
        invoicesRes.status === "fulfilled" &&
        invoicesRes.value.some((invoice) => invoice.status !== "DRAFT");

      setChecklist([
        { ...CHECKLIST_STEPS[0], done: profileDone },
        { ...CHECKLIST_STEPS[1], done: clientDone },
        { ...CHECKLIST_STEPS[2], done: invoiceDone },
      ]);
      setChecklistError(results.some((result) => result.status === "rejected"));
      setChecklistLoading(false);
    }

    load().catch((error: unknown) => {
      if (!active || controller.signal.aborted) return;
      if (isSessionError(error)) {
        clearAuthSession();
        router.replace("/login");
        return;
      }
      setChecklistError(true);
      setChecklistLoading(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [router]);

  const workspaceInfo = useMemo(
    () => formatWorkspaceDisplay(workspaceName, userName),
    [workspaceName, userName],
  );

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((faq) => {
      const matchesTopic = !activeTopic || faq.topic === activeTopic;
      const haystack = `${faq.question} ${faq.answer} ${faq.topicLabel}`.toLowerCase();
      return matchesTopic && (!query || haystack.includes(query));
    });
  }, [searchQuery, activeTopic]);

  const nextStep = checklist.find((step) => !step.done);
  const guideHref = nextStep?.href ?? "/dashboard";
  const firstName = userName.trim().split(/\s+/)[0] || "there";
  const hasFilters = Boolean(searchQuery.trim() || activeTopic);

  function toggleFaq(id: string) {
    setExpandedFaq((current) => (current === id ? null : id));
  }

  function clearFilters() {
    setSearchQuery("");
    setActiveTopic(null);
  }

  function handleSendContact(event: React.FormEvent) {
    event.preventDefault();
    if (!SHOW_SUPPORT) return;

    const subject = contactSubject.trim();
    const message = contactMessage.trim();
    if (!subject || !message) {
      setContactError("Subject and message are required.");
      return;
    }
    if (subject.length > 160) {
      setContactError("Subject must be 160 characters or fewer.");
      return;
    }
    if (message.length > 4000) {
      setContactError("Message must be 4000 characters or fewer.");
      return;
    }

    const body = [
      message,
      "",
      "---",
      `From: ${userName || "InvoiceStudio user"}`,
      `Workspace: ${workspaceName || "—"}`,
    ].join("\n");
    const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      `[InvoiceStudio] ${subject}`,
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailto;
    setContactError(null);
    setContactSubject("");
    setContactMessage("");
    setShowContactModal(false);
  }

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      <button
        className={`${styles.mobileScrim}${mobileNavigationOpen ? ` ${styles.mobileScrimOpen}` : ""}`}
        type="button"
        aria-label="Close workspace navigation"
        tabIndex={mobileNavigationOpen ? 0 : -1}
        onClick={() => setMobileNavigationOpen(false)}
      />
      <aside className={`${styles.sidebar}${mobileNavigationOpen ? ` ${styles.sidebarOpen}` : ""}`}>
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

          <div className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>{workspaceInfo.initials}</span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </div>

          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/create" className={styles.navLink} title="Create Invoice">
                  <img src="/figma/dashboard/nav-create.svg" alt="" className={styles.navIcon} />
                  <span>Create Invoice</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/clients" className={styles.navLink} title="Clients">
                  <img src="/figma/dashboard/nav-clients.svg" alt="" className={styles.navIcon} />
                  <span>Clients</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/templates" className={styles.navLink} title="Templates">
                  <img src="/figma/dashboard/nav-templates.svg" alt="" className={styles.navIcon} />
                  <span>Templates</span>
                </Link>
              </div>
            </div>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/settings" className={styles.navLink} title="Settings">
                  <img src="/figma/dashboard/nav-settings.svg" alt="" className={styles.navIcon} />
                  <span>Settings</span>
                </Link>
                <Link
                  onClick={() => setMobileNavigationOpen(false)}
                  href="/help"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                  title="Help & Support"
                >
                  <img src="/figma/dashboard/nav-help.svg" alt="" className={styles.navIcon} />
                  <span>Help &amp; Support</span>
                </Link>
              </div>
            </div>
          </div>

          <div className={styles.quickGuideCard}>
            <img src="/figma/dashboard/quick-start.svg" alt="" className={styles.quickGuideIcon} />
            <h4>Quick Start Guide</h4>
            <p>Learn how to send your first invoice in a few minutes</p>
            <button
              type="button"
              className={styles.quickGuideBtn}
              onClick={() => router.push(guideHref)}
            >
              <span>Open guide</span>
              <svg className={styles.quickGuideBtnArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          <div className={styles.profileRow}>
            <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName || "—"}>{formatOwnerName(userName)}</strong>
              <small>{userRole || "Owner"}</small>
            </div>
            <SignOutButton className={styles.profileLogoutBtn} />
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarActions}>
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
            <NotificationBell className={styles.bellBtn} iconClassName={styles.bellIcon} />
            <AppProfileMenu
              triggerClassName={styles.profileMenu}
              avatarClassName={styles.profileMenuAvatar}
              name={userName || "—"}
              photoURL={userPhotoURL}
            />
          </div>
        </header>

        <div className={styles.content}>
          <div className={styles.pageHeader}>
            <div className={styles.titleArea}>
              <h1>Help &amp; Support</h1>
              <p>A little guidance, whenever you need it.</p>
            </div>
            {SHOW_SUPPORT ? (
              <button
                type="button"
                className={styles.btnContactSupport}
                onClick={() => {
                  setContactError(null);
                  setShowContactModal(true);
                }}
              >
                <img src="/figma/dashboard/chat-bubble.svg" alt="" width="15" height="15" />
                <span>Contact Support</span>
              </button>
            ) : null}
          </div>

          <div className={styles.heroCard}>
            <div className={styles.heroHeadingWrap}>
              <img src="/figma/dashboard/sparkle.svg" alt="" width="18" height="18" />
              <h2>How can we help you, {firstName}?</h2>
            </div>

            <div className={styles.searchBarRow}>
              <div className={styles.searchBoxWrap}>
                <img src="/figma/dashboard/table-search.svg" alt="" className={styles.searchBoxIcon} />
                <input
                  type="search"
                  placeholder="Search help articles..."
                  className={styles.searchBoxInput}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <button
                type="button"
                className={styles.btnSearchArticles}
                onClick={clearFilters}
                disabled={!hasFilters}
              >
                Clear filters
              </button>
            </div>

            <div className={styles.popularRow}>
              <span>Popular: </span>
              <span className={styles.popularTag} onClick={() => { setActiveTopic(null); setSearchQuery("first invoice"); }}>
                First invoice
              </span>
              <span> · </span>
              <span className={styles.popularTag} onClick={() => { setActiveTopic(null); setSearchQuery("defaults"); }}>
                Invoice defaults
              </span>
              <span> · </span>
              <span className={styles.popularTag} onClick={() => { setActiveTopic(null); setSearchQuery("find a client"); }}>
                Client search
              </span>
            </div>
          </div>

          <h3 className={styles.sectionHeading}>Browse by topic</h3>
          <div className={styles.topicsGrid}>
            {TOPICS.map((topic) => (
              <div
                key={topic.id}
                className={`${styles.topicCard}${activeTopic === topic.id ? ` ${styles.topicCardActive}` : ""}`}
                onClick={() => setActiveTopic(activeTopic === topic.id ? null : topic.id)}
              >
                <div className={styles.topicIconBadge}>
                  <img src={topic.icon} alt="" width="18" height="18" />
                </div>
                <div className={styles.topicCopy}>
                  <span className={styles.topicTitle}>{topic.title}</span>
                  <span className={styles.topicDesc}>{topic.description}</span>
                  <span className={styles.topicArticles}>
                    {activeTopic === topic.id ? "Showing articles" : "Show articles →"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.actionCardsGrid}>
            {SHOW_SUPPORT ? (
              <div className={styles.actionCard}>
                <div className={styles.actionCardTop}>
                  <h3>A real person, ready to help</h3>
                  <p>Our team is here for your business.</p>
                  <button
                    type="button"
                    className={styles.btnStartConversation}
                    onClick={() => {
                      setContactError(null);
                      setShowContactModal(true);
                    }}
                  >
                    <img src="/figma/dashboard/chat-bubble.svg" alt="" width="15" height="15" />
                    <span>Start a Conversation</span>
                  </button>
                </div>
                <div>
                  <div className={styles.contactEmailRow}>
                    <img src="/figma/dashboard/mail.svg" alt="" width="14" height="14" />
                    <span>{SUPPORT_EMAIL}</span>
                  </div>
                </div>
              </div>
            ) : null}

            <div className={styles.actionCard}>
              <div className={styles.actionCardTop}>
                <h3>Get started with confidence</h3>
                <p>A short walkthrough of your invoicing workspace.</p>
                {checklistLoading ? (
                  <div className={styles.skeletonWrap} role="status" aria-label="Loading progress">
                    <span className={styles.skeletonLine} style={{ width: "78%" }} />
                    <span className={styles.skeletonLine} style={{ width: "64%" }} />
                    <span className={styles.skeletonLine} style={{ width: "70%" }} />
                  </div>
                ) : (
                  <div className={styles.walkthroughList}>
                    {checklist.map((step) => (
                      <div key={step.id} className={styles.walkthroughItem}>
                        <span
                          className={
                            step.done ? styles.walkthroughBulletChecked : styles.walkthroughBulletEmpty
                          }
                        />
                        <span>{step.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                {checklistError ? (
                  <p className={styles.faqEmpty}>Some progress could not be loaded.</p>
                ) : null}
              </div>
              <div>
                <Link href={guideHref} className={styles.walkthroughLink}>
                  <span>Continue quick start guide</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>

          <section className={styles.faqSection}>
            <div className={styles.faqHeaderRow}>
              <h2 className={styles.faqHeading}>Frequently Asked Questions</h2>
              <span className={styles.faqCount}>{filteredFaqs.length} articles</span>
            </div>

            <div>
              {filteredFaqs.length === 0 ? (
                <p className={styles.faqEmpty}>No articles match your search.</p>
              ) : (
                filteredFaqs.map((faq) => {
                  const isExpanded = expandedFaq === faq.id;
                  return (
                    <div key={faq.id} className={styles.faqItem}>
                      <button
                        type="button"
                        className={styles.faqQuestionRow}
                        onClick={() => toggleFaq(faq.id)}
                        aria-expanded={isExpanded}
                      >
                        <span>{faq.question}</span>
                        <span className={`${styles.faqChevron}${isExpanded ? ` ${styles.faqChevronExpanded}` : ""}`}>
                          ⌵
                        </span>
                      </button>
                      {isExpanded ? <div className={styles.faqAnswer}>{faq.answer}</div> : null}
                      <span className={styles.faqTopicLabel}>{faq.topicLabel}</span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </main>

      {SHOW_SUPPORT && showContactModal ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setShowContactModal(false)}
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
            onClick={(event) => event.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: "18px" }}>Start a Conversation</h3>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "var(--dash-dim)" }}>
              This will open your email app with a draft addressed to {SUPPORT_EMAIL}.
            </p>
            <form onSubmit={handleSendContact} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Subject
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  placeholder="e.g. Question about invoice defaults"
                  value={contactSubject}
                  onChange={(event) => {
                    setContactSubject(event.target.value);
                    setContactError(null);
                  }}
                  style={{
                    width: "100%",
                    height: "40px",
                    boxSizing: "border-box",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "0 12px",
                    color: "#fff",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={4000}
                  placeholder="Describe how we can help you..."
                  value={contactMessage}
                  onChange={(event) => {
                    setContactMessage(event.target.value);
                    setContactError(null);
                  }}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "#171615",
                    border: "1px solid var(--dash-line)",
                    borderRadius: "8px",
                    padding: "10px 12px",
                    color: "#fff",
                    fontFamily: "inherit",
                    fontSize: "13px",
                    resize: "vertical",
                  }}
                />
              </div>
              {contactError ? <p className={styles.contactError}>{contactError}</p> : null}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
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
                  type="submit"
                  style={{
                    height: "38px",
                    padding: "0 20px",
                    borderRadius: "9999px",
                    background: "#e5d7c3",
                    color: "#171615",
                    border: "none",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Open email app
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
