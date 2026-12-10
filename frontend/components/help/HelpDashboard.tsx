"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./HelpDashboard.module.css";
import { fetchClientDirectory } from "../../lib/api/clients";
import { listInvoices } from "../../lib/api/invoices";
import { fetchUserProfile } from "../../lib/api/settings";
import { getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { formatWorkspaceDisplay, formatOwnerName } from "../../lib/utils/workspace";
import { getSettings } from "../../services/settings";
import NotificationBell from "../notifications/NotificationBell";
import WorkspaceSidebar from "../layout/WorkspaceSidebar";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";
import AppProfileMenu from "../layout/AppProfileMenu";
import { useToast } from "../ui/ToastProvider";

type FaqTopic = "invoices" | "clients" | "templates" | "account";

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  topic: FaqTopic;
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
    id: "first-invoice",
    question: "How do I send my first invoice?",
    answer:
      "Choose Create Invoice in the sidebar, select your client, and add your services. Check the live preview, then choose Review & send. Your client receives a secure link and a downloadable PDF.",
    topic: "invoices",
  },
  {
    id: "reminders",
    question: "Can I schedule automatic payment reminders?",
    answer:
      "Not yet. To remind a client, open the invoice menu on your dashboard, choose Send Invoice, and edit the message before sending it by email, WhatsApp or SMS.",
    topic: "invoices",
  },
  {
    id: "template",
    question: "How do I change my invoice template?",
    answer:
      "On Create Invoice, choose Change template above the live preview and pick a design. You can also start from the Templates page.",
    topic: "templates",
  },
  {
    id: "receipts",
    question: "Where can I download my billing receipts?",
    answer:
      "There are no billing receipts in your workspace yet. To download an invoice, open it and use the download action to save the PDF.",
    topic: "account",
  },
  {
    id: "bank-details",
    question: "How do I update the bank details on an invoice?",
    answer:
      "There is no separate bank details form yet. Add your payment instructions to Notes on Create Invoice and they are printed on the invoice.",
    topic: "account",
  },
  {
    id: "defaults",
    question: "Where can I set my default currency and tax rate?",
    answer:
      "Go to Settings. Currency and invoice prefix are under Invoice defaults; default tax rate and notes are under More invoice details.",
    topic: "account",
  },
  {
    id: "read-only-settings",
    question: "Why can I see settings but not save them?",
    answer:
      "Workspace settings are editable by owners and admins. For members and guests the settings page is read-only.",
    topic: "account",
  },
  {
    id: "add-client",
    question: "How do I add a client?",
    answer:
      "Go to Clients and use Add client. Once saved, the client is available in the client picker when you create an invoice.",
    topic: "clients",
  },
  {
    id: "find-client",
    question: "How do I find a client quickly?",
    answer:
      "The Clients page searches your directory as you type. You can also filter by status and move through pages.",
    topic: "clients",
  },
  {
    id: "fonts",
    question: "Can I change the font on an invoice?",
    answer:
      "Yes. Use the Typography box under the live preview on Create Invoice. Template default keeps the fonts of the chosen design.",
    topic: "templates",
  },
];

/** Shown before the user searches or picks a topic. */
const FEATURED_FAQ_IDS = ["first-invoice", "reminders", "template", "receipts"];

const POPULAR = [
  { label: "Sending your first invoice", faqId: "first-invoice" },
  { label: "Payment reminders", faqId: "reminders" },
  { label: "Updating bank details", faqId: "bank-details" },
];

const TOPICS: Array<{ id: FaqTopic; title: string; description: string; icon: React.ReactNode }> = [
  {
    id: "invoices",
    title: "Invoices & payments",
    description: "Create, send, and track invoices.",
    icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></>,
  },
  {
    id: "clients",
    title: "Clients & contacts",
    description: "Keep your relationships organized.",
    icon: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  },
  {
    id: "templates",
    title: "Templates & branding",
    description: "Give every invoice your signature.",
    icon: <><path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 22 10.8C22 5.9 17.5 2 12 2z" /><path d="M7.5 11h.01M10.5 7h.01M15 7.5h.01" /></>,
  },
  {
    id: "account",
    title: "Account & billing",
    description: "Manage your workspace and plan.",
    icon: <><path d="M4 7h9M4 17h3M17 7h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  },
];

const CHECKLIST_STEPS: ChecklistStep[] = [
  { id: "profile", label: "Set up your business profile", href: "/settings", done: false },
  { id: "client", label: "Add your first client", href: "/clients", done: false },
  { id: "invoice", label: "Create and send an invoice", href: "/create", done: false },
];

function isSessionError(error: unknown): boolean {
  return error instanceof Error && error.name === "SessionExpiredError";
}

export default function HelpDashboard() {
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

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<FaqTopic | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<string | null>("first-invoice");

  const faqSectionRef = useRef<HTMLElement>(null);

  const [showContactModal, setShowContactModal] = useState(false);
  const [contactSubject, setContactSubject] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<ChecklistStep[]>(CHECKLIST_STEPS);
  const [checklistLoading, setChecklistLoading] = useState(true);
  const [checklistError, setChecklistError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setChecklistLoading(true);
      const session = await restoreAuthSession().catch(() => null);
      if (!active || controller.signal.aborted) return;
      if (!session) {
        setChecklistError(true);
        setChecklistLoading(false);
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
        setChecklistError(true);
        setChecklistLoading(false);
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

    load().catch(() => {
      if (!active || controller.signal.aborted) return;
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
    if (!query && !activeTopic) return FAQ_ITEMS.filter((faq) => FEATURED_FAQ_IDS.includes(faq.id));
    return FAQ_ITEMS.filter((faq) => {
      const matchesTopic = !activeTopic || faq.topic === activeTopic;
      const topicTitle = TOPICS.find((topic) => topic.id === faq.topic)?.title ?? "";
      const haystack = `${faq.question} ${faq.answer} ${topicTitle}`.toLowerCase();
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

  function scrollToFaqs() {
    // Wait for the filtered list to render before scrolling to it.
    requestAnimationFrame(() => faqSectionRef.current?.scrollIntoView({ block: "start" }));
  }

  function openFaq(id: string) {
    const faq = FAQ_ITEMS.find((item) => item.id === id);
    if (!faq) return;
    setSearchQuery("");
    setActiveTopic(FEATURED_FAQ_IDS.includes(id) ? null : faq.topic);
    setExpandedFaq(id);
    scrollToFaqs();
  }

  function openContact() {
    setContactError(null);
    setShowContactModal(true);
  }

  function handleSendContact(event: React.FormEvent) {
    event.preventDefault();
    if (!SHOW_SUPPORT) {
      setContactError("Support email is not set up yet.");
      return;
    }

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
      `From: ${userName || "Invoice XD user"}`,
      `Workspace: ${workspaceName || "—"}`,
    ].join("\n");
    const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      `[Invoice XD] ${subject}`,
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailto;
    setContactError(null);
    setContactSubject("");
    setContactMessage("");
    setShowContactModal(false);
    showToast("Email draft is ready. Review and send it in your email app.", {
      type: "info",
    });
  }

  return (
    <div className={`app-dashboard-shell dashboard-page ${styles.dashboard}${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}>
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
        onOpenGuide={() => router.push(guideHref)}
      />
      <main className={styles.main}>
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input
              type="search"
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
            <button type="button" className={styles.btnContactSupport} onClick={openContact}>
              <img src="/figma/dashboard/chat-bubble.svg" alt="" width="16" height="16" />
              <span>Contact Support</span>
            </button>
          </div>

          <div className={styles.heroCard}>
            <div className={styles.heroHeadingWrap}>
              <img src="/figma/dashboard/quick-start.svg" alt="" width="22" height="22" />
              <h2>How can we help you, {firstName}?</h2>
            </div>

            <form
              role="search"
              className={styles.searchBarRow}
              onSubmit={(event) => {
                event.preventDefault();
                scrollToFaqs();
              }}
            >
              <div className={styles.searchBoxWrap}>
                <img src="/figma/dashboard/table-search.svg" alt="" className={styles.searchBoxIcon} />
                <input
                  type="search"
                  maxLength={100}
                  aria-label="Search help articles"
                  placeholder="Search for invoices, payments, account settings..."
                  className={styles.searchBoxInput}
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <button type="submit" className={styles.btnSearchArticles}>Search</button>
            </form>

            <div className={styles.popularRow}>
              <span>Popular:</span>
              {POPULAR.map((item, index) => (
                <Fragment key={item.faqId}>
                  {index > 0 ? <span aria-hidden="true">·</span> : null}
                  <button type="button" className={styles.popularTag} onClick={() => openFaq(item.faqId)}>
                    {item.label}
                  </button>
                </Fragment>
              ))}
            </div>
          </div>

          <h2 className={styles.sectionHeading}>Browse by topic</h2>
          <div className={styles.topicsGrid}>
            {TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                aria-pressed={activeTopic === topic.id}
                className={`${styles.topicCard}${activeTopic === topic.id ? ` ${styles.topicCardActive}` : ""}`}
                onClick={() => {
                  setSearchQuery("");
                  setActiveTopic(activeTopic === topic.id ? null : topic.id);
                  if (activeTopic !== topic.id) scrollToFaqs();
                }}
              >
                <span className={styles.topicIconBadge}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {topic.icon}
                  </svg>
                </span>
                <span className={styles.topicCopy}>
                  <span className={styles.topicTitle}>{topic.title}</span>
                  <span className={styles.topicDesc}>{topic.description}</span>
                  <span className={styles.topicArticles}>
                    {FAQ_ITEMS.filter((faq) => faq.topic === topic.id).length} articles →
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div className={styles.actionCardsGrid}>
            <div className={styles.actionCard}>
              <div className={styles.actionCardHead}>
                <h3>A real person, ready to help</h3>
                <span className={styles.replyTime}>Reply within 24 hours</span>
              </div>
              <p>Our team is here for your business.</p>
              <button type="button" className={styles.btnStartConversation} onClick={openContact}>
                <img src="/figma/dashboard/chat-bubble.svg" alt="" width="16" height="16" />
                <span>Start a Conversation</span>
              </button>
              <div className={styles.contactDetails}>
                <div className={styles.contactEmailRow}>
                  <img src="/figma/dashboard/mail.svg" alt="" width="16" height="16" />
                  {SHOW_SUPPORT ? (
                    <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                  ) : (
                    <span>Support email not set</span>
                  )}
                </div>
                <div className={styles.supportHours}>Monday–Friday · 9:00 AM–6:00 PM PT</div>
              </div>
            </div>

            <div className={styles.actionCard}>
              <div className={styles.actionCardHead}>
                <h3>Get started with confidence</h3>
                {checklistLoading ? null : (
                  <span className={styles.progressCount}>
                    {checklist.filter((step) => step.done).length}/{checklist.length}
                  </span>
                )}
              </div>
              <p>A five-minute walkthrough of your invoicing workspace.</p>
              {checklistLoading ? (
                <div className={styles.skeletonWrap} role="status" aria-label="Loading progress">
                  <span className={styles.skeletonLine} style={{ width: "78%" }} />
                  <span className={styles.skeletonLine} style={{ width: "64%" }} />
                  <span className={styles.skeletonLine} style={{ width: "70%" }} />
                </div>
              ) : (
                <ul className={styles.walkthroughList}>
                  {checklist.map((step) => (
                    <li key={step.id} className={`${styles.walkthroughItem}${step.done ? "" : ` ${styles.walkthroughPending}`}`}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" role="img" aria-label={step.done ? "Done" : "Not done"}>
                        <circle cx="12" cy="12" r="10" />
                        {step.done ? <path d="m8 12 3 3 5-6" /> : null}
                      </svg>
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ul>
              )}
              {checklistError ? <p className={styles.faqEmpty}>Some progress could not be loaded.</p> : null}
              <Link href={guideHref} className={styles.walkthroughLink}>
                <span>Continue quick start guide</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <section ref={faqSectionRef} className={styles.faqSection}>
            <div className={styles.faqHeaderRow}>
              <h2 className={styles.faqHeading}>Frequently Asked Questions</h2>
              {hasFilters ? (
                <button type="button" className={styles.popularTag} onClick={clearFilters}>Show all</button>
              ) : null}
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
                        <svg className={`${styles.faqChevron}${isExpanded ? ` ${styles.faqChevronExpanded}` : ""}`} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                          <path d="m4 8 8 8 8-8" />
                        </svg>
                      </button>
                      {isExpanded ? <div className={styles.faqAnswer}>{faq.answer}</div> : null}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </main>

      {showContactModal ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.75)",
            backdropFilter: "blur(14px) saturate(75%)",
            WebkitBackdropFilter: "blur(14px) saturate(75%)",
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
              {SHOW_SUPPORT
                ? `This will open your email app with a draft addressed to ${SUPPORT_EMAIL}.`
                : "Support email is not set up yet, so messages can't be sent from here."}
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
