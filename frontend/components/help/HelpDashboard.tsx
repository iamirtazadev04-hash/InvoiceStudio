"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./HelpDashboard.module.css";
import { logoutAuthUser } from "../../lib/auth/auth-api";
import { fetchUserProfile } from "../../lib/api/settings";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import UserAvatar from "../auth/UserAvatar";
import NotificationBell from "../notifications/NotificationBell";
import BrandLogo from "../ui/BrandLogo";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-1",
    question: "How do I send my first invoice?",
    answer:
      "Choose Create Invoice in the sidebar, select your client, and add your services. Check the live preview, then choose Review & Send Invoice. Your client receives a secure link and a downloadable PDF.",
  },
  {
    id: "faq-2",
    question: "Can I schedule automatic payment reminders?",
    answer:
      "Yes! In Settings > Invoice defaults, enable Automatic payment reminders. You can send automatic polite reminders 3 days before and 3 days after an invoice due date.",
  },
  {
    id: "faq-3",
    question: "How do I change my invoice template?",
    answer:
      "Visit the Templates page in your sidebar to browse all 6 handcrafted styles. Click 'Use template' on any card to create an invoice with that template, or customize your defaults in Settings.",
  },
  {
    id: "faq-4",
    question: "Where can I download my billing receipts?",
    answer:
      "All invoices and receipts are downloadable directly as high-resolution PDFs from the Invoices table or within each invoice's preview screen.",
  },
];

export default function HelpDashboard() {
  const router = useRouter();

  const [workspaceName, setWorkspaceName] = useState("");
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string>();
  const [userRole, setUserRole] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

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

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFaq, setExpandedFaq] = useState<string | null>("faq-1");
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const profile = await fetchUserProfile();
        if (active && profile) {
          if (profile.name) setUserName(profile.name);
          setUserPhotoURL(profile.photoURL);
          setWorkspaceName(profile.organizationName ?? "");
          setUserRole(profile.organizationRole ?? "");
        }
      } catch {
        // fallback
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function toggleFaq(id: string) {
    setExpandedFaq((current) => (current === id ? null : id));
  }

  function handleSendContact(e: React.FormEvent) {
    e.preventDefault();
    setContactSent(true);
    setTimeout(() => {
      setContactSent(false);
      setShowContactModal(false);
      setContactSubject("");
      setContactMessage("");
    }, 2000);
  }

  const workspaceInfo = useMemo(() => {
    return formatWorkspaceDisplay(workspaceName, userName);
  }, [workspaceName, userName]);

  return (
    <div className={`${styles.dashboard}${sidebarCollapsed ? ` ${styles.dashboardCollapsed}` : ""}`}>
      {/* Sidebar */}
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

          {/* Workspace Switcher */}
          <button type="button" className={styles.workspaceCard}>
            <span className={styles.workspaceAvatar}>
              {workspaceInfo.initials}
            </span>
            <div className={styles.workspaceCopy}>
              <small>WORKSPACE</small>
              <strong title={workspaceInfo.name}>{workspaceInfo.name}</strong>
            </div>
          </button>

          {/* Nav Groups */}
          <div className={styles.navGroups}>
            <div className={styles.navGroup}>
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/dashboard" className={styles.navLink} title="Dashboard">
                  <img src="/figma/dashboard/nav-dashboard.svg" alt="" className={styles.navIcon} />
                  <span>Dashboard</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/create" className={styles.navLink} title="Create Invoice">
                  <img
                    src="/figma/dashboard/nav-create.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Create Invoice</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/clients" className={styles.navLink} title="Clients">
                  <img
                    src="/figma/dashboard/nav-clients.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Clients</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/templates" className={styles.navLink} title="Templates">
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
              <div className={styles.navList}>
                <Link onClick={() => setMobileNavigationOpen(false)} href="/settings" className={styles.navLink} title="Settings">
                  <img
                    src="/figma/dashboard/nav-settings.svg"
                    alt=""
                    className={styles.navIcon}
                  />
                  <span>Settings</span>
                </Link>
                <Link onClick={() => setMobileNavigationOpen(false)}
                  href="/help"
                  className={`${styles.navLink} ${styles.navLinkActive}`}
                  title="Help &amp; Support"
                >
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

          {/* Quick Start Guide Card */}
          <div className={styles.quickGuideCard}>
            <img
              src="/figma/dashboard/quick-start.svg"
              alt=""
              className={styles.quickGuideIcon}
            />
            <h4>Quick start guide</h4>
            <p>Learn how to send your first invoice in a few minutes</p>
            <button
              type="button"
              className={styles.quickGuideBtn}
              onClick={() => router.push("/dashboard")}
            >
              <span>Open guide</span>
              <img className={styles.quickGuideBtnArrow} src="/figma/dashboard/arrow-right.svg" alt="" />
            </button>
          </div>
        </div>

        <div className={styles.sidebarBottom}>
          {/* Profile Row */}
          <div className={styles.profileRow}>
            <UserAvatar name={userName || "—"} photoURL={userPhotoURL} className={styles.profileAvatar} />
            <div className={styles.profileCopy}>
              <strong title={userName || "—"}>{formatOwnerName(userName)}</strong>
              <small>{userRole || "Owner"}</small>
            </div>
            <button
              type="button"
              className={styles.profileLogoutBtn}
              aria-label="Logout"
              title="Logout"
              onClick={async () => {
                await logoutAuthUser();
                router.replace("/login");
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className={styles.main}>
        {/* Topbar */}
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
              <h1>Help &amp; Support</h1>
              <p>A little guidance, whenever you need it.</p>
            </div>

            <button
              type="button"
              className={styles.btnContactSupport}
              onClick={() => setShowContactModal(true)}
            >
              <img
                src="/figma/dashboard/chat-bubble.svg"
                alt=""
                width="15"
                height="15"
              />
              <span>Contact Support</span>
            </button>
          </div>

          {/* Hero Search Card */}
          <div className={styles.heroCard}>
            <div className={styles.heroHeadingWrap}>
              <img
                src="/figma/dashboard/sparkle.svg"
                alt=""
                width="18"
                height="18"
              />
                <h2>How can we help you, {userName.split(/\s+/)[0]}?</h2>
            </div>

            <div className={styles.searchBarRow}>
              <div className={styles.searchBoxWrap}>
                <img
                  src="/figma/dashboard/table-search.svg"
                  alt=""
                  className={styles.searchBoxIcon}
                />
                <input
                  type="search"
                  placeholder="Search for invoices, payments, account settings..."
                  className={styles.searchBoxInput}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <button
                type="button"
                className={styles.btnSearchArticles}
                onClick={() => {
                  if (searchQuery.trim()) {
                    setExpandedFaq("faq-1");
                  }
                }}
              >
                Search articles
              </button>
            </div>

            <div className={styles.popularRow}>
              <span>Popular: </span>
              <span
                className={styles.popularTag}
                onClick={() => setSearchQuery("Sending your first invoice")}
              >
                Sending your first invoice
              </span>
              <span> · </span>
              <span
                className={styles.popularTag}
                onClick={() => setSearchQuery("Payment reminders")}
              >
                Payment reminders
              </span>
              <span> · </span>
              <span
                className={styles.popularTag}
                onClick={() => setSearchQuery("Updating bank details")}
              >
                Updating bank details
              </span>
            </div>
          </div>

          {/* Browse by topic Section */}
          <h3 className={styles.sectionHeading}>Browse by topic</h3>
          <div className={styles.topicsGrid}>
            {/* Topic 1 */}
            <div
              className={styles.topicCard}
              onClick={() => router.push("/dashboard")}
            >
              <div className={styles.topicIconBadge}>
                <img
                  src="/figma/dashboard/nav-dashboard.svg"
                  alt=""
                  width="18"
                  height="18"
                />
              </div>
              <div className={styles.topicCopy}>
                <span className={styles.topicTitle}>Invoices &amp; payments</span>
                <span className={styles.topicDesc}>
                  Create, send, and track invoices.
                </span>
                <span className={styles.topicArticles}>Browse articles →</span>
              </div>
            </div>

            {/* Topic 2 */}
            <div
              className={styles.topicCard}
              onClick={() => router.push("/clients")}
            >
              <div className={styles.topicIconBadge}>
                <img
                  src="/figma/dashboard/nav-clients.svg"
                  alt=""
                  width="18"
                  height="18"
                />
              </div>
              <div className={styles.topicCopy}>
                <span className={styles.topicTitle}>Clients &amp; contacts</span>
                <span className={styles.topicDesc}>
                  Keep your relationships organized.
                </span>
                <span className={styles.topicArticles}>Browse articles →</span>
              </div>
            </div>

            {/* Topic 3 */}
            <div
              className={styles.topicCard}
              onClick={() => router.push("/templates")}
            >
              <div className={styles.topicIconBadge}>
                <img
                  src="/figma/dashboard/nav-templates.svg"
                  alt=""
                  width="18"
                  height="18"
                />
              </div>
              <div className={styles.topicCopy}>
                <span className={styles.topicTitle}>Templates &amp; branding</span>
                <span className={styles.topicDesc}>
                  Give every invoice your signature.
                </span>
                <span className={styles.topicArticles}>Browse articles →</span>
              </div>
            </div>

            {/* Topic 4 */}
            <div
              className={styles.topicCard}
              onClick={() => router.push("/settings")}
            >
              <div className={styles.topicIconBadge}>
                <img
                  src="/figma/dashboard/nav-settings.svg"
                  alt=""
                  width="18"
                  height="18"
                />
              </div>
              <div className={styles.topicCopy}>
                <span className={styles.topicTitle}>Account &amp; billing</span>
                <span className={styles.topicDesc}>
                  Manage your workspace and plan.
                </span>
                <span className={styles.topicArticles}>Browse articles →</span>
              </div>
            </div>
          </div>

          {/* 2 Action Cards */}
          <div className={styles.actionCardsGrid}>
            {/* Card 1: A real person */}
            <div className={styles.actionCard}>
              <div className={styles.actionCardTop}>
                <h3>A real person, ready to help</h3>
                <p>Our team is here for your business.</p>
                <button
                  type="button"
                  className={styles.btnStartConversation}
                  onClick={() => setShowContactModal(true)}
                >
                  <img
                    src="/figma/dashboard/chat-bubble.svg"
                    alt=""
                    width="15"
                    height="15"
                  />
                  <span>Start a Conversation</span>
                </button>
              </div>

              <div>
                <div className={styles.contactEmailRow}>
                  <img
                    src="/figma/dashboard/mail.svg"
                    alt=""
                    width="14"
                    height="14"
                  />
                  <span>Support</span>
                </div>
                <div className={styles.supportHours}>
                  Monday–Friday · 9:00 AM–6:00 PM PT
                </div>
              </div>
            </div>

            {/* Card 2: Get started */}
            <div className={styles.actionCard}>
              <div className={styles.actionCardTop}>
                <h3>Get started with confidence</h3>
                <p>A five-minute walkthrough of your invoicing workspace.</p>

                <div className={styles.walkthroughList}>
                  <div className={styles.walkthroughItem}>
                    <span className={styles.walkthroughBulletChecked} />
                    <span>Set up your business profile</span>
                  </div>
                  <div className={styles.walkthroughItem}>
                    <span className={styles.walkthroughBulletChecked} />
                    <span>Add your first client</span>
                  </div>
                  <div className={styles.walkthroughItem}>
                    <span className={styles.walkthroughBulletEmpty} />
                    <span>Create and send an invoice</span>
                  </div>
                </div>
              </div>

              <div>
                <Link href="/create" className={styles.walkthroughLink}>
                  <span>Continue quick start guide</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* FAQ Section */}
          <section className={styles.faqSection}>
            <h2 className={styles.faqHeading}>Frequently Asked Questions</h2>

            <div>
              {FAQ_ITEMS.map((faq) => {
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
                      <span
                        className={`${styles.faqChevron} ${
                          isExpanded ? styles.faqChevronExpanded : ""
                        }`}
                      >
                        ⌵
                      </span>
                    </button>

                    {isExpanded && (
                      <div className={styles.faqAnswer}>{faq.answer}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Contact Support Modal */}
      {showContactModal && (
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
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: "18px" }}>
              Start a Conversation
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "var(--dash-dim)" }}>
              Send a direct message to our support team.
            </p>

            {contactSent ? (
              <div
                style={{
                  padding: "16px",
                  borderRadius: "8px",
                  background: "rgba(34, 197, 94, 0.15)",
                  border: "1px solid rgba(34, 197, 94, 0.35)",
                  color: "#4ade80",
                  textAlign: "center",
                }}
              >
                ✓ Message sent! Our team will respond shortly.
              </div>
            ) : (
              <form onSubmit={handleSendContact} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Question about payment reminders"
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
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
                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "#aba196", marginBottom: "6px" }}>
                    Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Describe how we can help you..."
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    style={{
                      width: "100%",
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
                    Send Message
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
