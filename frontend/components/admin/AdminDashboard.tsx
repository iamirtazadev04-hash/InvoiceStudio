"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  fetchAdminAccess,
  fetchSystemInvoices,
  fetchSystemReminders,
  fetchSystemStats,
  fetchSystemUsers,
  fetchSystemWorkspaces,
  fetchWorkspaceAdmin,
  type AdminAccess,
  type LoginEntry,
  type SystemInvoice,
  type SystemReminders,
  type SystemStats,
  type SystemUser,
  type SystemWorkspace,
  type WorkspaceAdminData,
} from "../../lib/api/admin";
import { BarChart, ChartCard, CountUp, Donut, LineChart, motion } from "./AdminCharts";
import { fetchUserProfile } from "../../lib/api/settings";
import NotificationBell from "../notifications/NotificationBell";
import AppProfileMenu from "../layout/AppProfileMenu";
import { useWorkspaceSidebarState } from "../layout/WorkspaceSidebarState";

type Tab = "overview" | "users" | "workspaces" | "invoices" | "workspace";

const TAB_LABELS: Record<Tab, string> = {
  overview: "Overview",
  users: "Users",
  workspaces: "Workspaces",
  invoices: "Invoices",
  workspace: "My workspace",
};

function formatDate(value: string | null | undefined, withTime = true): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** "Chrome on Windows" from a user agent string. */
function describeDevice(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Chrome\//.test(userAgent)
          ? "Chrome"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : "Browser";
  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /iPhone|iPad/.test(userAgent)
      ? "iOS"
      : /Android/.test(userAgent)
        ? "Android"
        : /Mac OS/.test(userAgent)
          ? "macOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

function roleName(role: string): string {
  if (role === "OWNER") return "Workspace admin";
  return role.charAt(0) + role.slice(1).toLowerCase();
}

function money(value: string | number, currency: string): string {
  const amount = Number(value);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function Badge({ tone, children }: { tone: "green" | "gold" | "grey" | "red"; children: ReactNode }) {
  const tones = {
    green: "border-[#4ade80]/30 bg-[#4ade80]/10 text-[#86efac]",
    gold: "border-[#a8906b]/30 bg-[#1c1916]/10 text-[#957551]",
    grey: "border-white/10 bg-white/5 text-[#5c554c]",
    red: "border-[#f87171]/30 bg-[#f87171]/10 text-[#fca5a5]",
  };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border border-solid px-2.5 py-0.5 text-[11.5px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

function StatCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-solid border-[#dfd7cb] bg-[#ffffff] p-5">
      <p className="m-0 text-[13px] text-[#5c554c]">{label}</p>
      <p className="m-0 mt-2 text-[28px] font-semibold leading-none text-[#1c1916]">{typeof value === "number" ? <CountUp value={value} /> : value}</p>
      {hint ? <p className="m-0 mt-2 text-[12px] text-[#6b645c]">{hint}</p> : null}
    </div>
  );
}

function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty: boolean }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-solid border-[#dfd7cb] bg-[#ffffff]">
      <table className="w-full min-w-[760px] border-collapse text-left text-[13px] text-[#1c1916]">
        <thead>
          <tr>
            {head.map((label) => (
              <th
                key={label}
                className="border-0 border-b border-solid border-[#dfd7cb] px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#6b645c]"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>td]:border-b-0 [&>tr>td]:border-0 [&>tr>td]:border-b [&>tr>td]:border-solid [&>tr>td]:border-[#2c2824] [&>tr>td]:px-4 [&>tr>td]:py-3 [&>tr>td]:align-middle">
          {children}
        </tbody>
      </table>
      {empty ? <p className="m-0 px-4 py-8 text-center text-[13px] text-[#6b645c]">Nothing here yet.</p> : null}
    </div>
  );
}

function Person({ name, email }: { name: string; email: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-medium text-[#1c1916]">{name || "—"}</span>
      <span className="truncate text-[12px] text-[#6b645c]">{email}</span>
    </span>
  );
}

function LoginTable({ rows, showIp, showWorkspace }: { rows: LoginEntry[]; showIp: boolean; showWorkspace: boolean }) {
  const head = ["User", ...(showWorkspace ? ["Workspace"] : []), "Signed in", "Signed out", "Status", "Device", ...(showIp ? ["IP address"] : [])];
  return (
    <Table head={head} empty={rows.length === 0}>
      {rows.map((row) => (
        <tr key={row.id}>
          <td><Person name={row.fullName} email={row.email} /></td>
          {showWorkspace ? <td>{row.workspace ?? "—"}</td> : null}
          <td className="whitespace-nowrap">{formatDate(row.loginAt)}</td>
          <td className="whitespace-nowrap">{row.active ? "—" : formatDate(row.logoutAt)}</td>
          <td>
            {row.active ? (
              <Badge tone="green">Signed in</Badge>
            ) : row.endedBy === "signed_out" ? (
              <Badge tone="grey">Signed out</Badge>
            ) : (
              <Badge tone="grey">Session expired</Badge>
            )}
          </td>
          <td className="whitespace-nowrap">{describeDevice(row.userAgent)}</td>
          {showIp ? <td className="whitespace-nowrap font-mono text-[12px]">{row.ipAddress ?? "—"}</td> : null}
        </tr>
      ))}
    </Table>
  );
}

function SectionTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h2 className="m-0 text-[18px] font-semibold text-[#1c1916]">{title}</h2>
      <p className="m-0 mt-1 text-[13px] text-[#5c554c]">{text}</p>
    </div>
  );
}

function useLoader<T>(enabled: boolean, load: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({
    data: null,
    error: "",
    loading: false,
  });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setState((current) => ({ ...current, loading: true, error: "" }));
    load(controller.signal)
      .then((data) => setState({ data, error: "", loading: false }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ data: null, error: error instanceof Error ? error.message : "Could not load data.", loading: false });
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
  return state;
}

function Status({ loading, error }: { loading: boolean; error: string }) {
  if (error) {
    return <p className="m-0 rounded-xl border border-solid border-[#f87171]/30 bg-[#f87171]/10 px-4 py-3 text-[13px] text-[#fca5a5]">{error}</p>;
  }
  if (loading) return <p className="m-0 py-6 text-[13px] text-[#6b645c]">Loading…</p>;
  return null;
}

const STATUS_COLORS: Record<string, string> = {
  PAID: "#7fcf9b",
  SENT: "#a8906b",
  VIEWED: "#8fb4e8",
  OVERDUE: "#e08a8a",
  DRAFT: "#6d675e",
  CANCELLED: "#4b463f",
};

function formatMoneyShort(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);
  } catch {
    return `${currency} ${Math.round(value)}`;
  }
}

function shortDay(value: string): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function OverviewTab() {
  const { data, error, loading } = useLoader<SystemStats>(true, fetchSystemStats);
  return (
    <>
      <SectionTitle title="System overview" text="Everything on Invoice XD, across all workspaces." />
      <Status loading={loading && !data} error={error} />
      {data ? <OverviewBody data={data} /> : null}
    </>
  );
}

function RemindersCard() {
  const { data, error, loading } = useLoader<SystemReminders>(true, fetchSystemReminders);
  return (
    <ChartCard
      title="Payment reminders"
      right={<span className="text-[12px] text-[#6b645c]">{data ? `${data.workspaces} workspace${data.workspaces === 1 ? "" : "s"} turned on` : ""}</span>}
    >
      <Status loading={loading && !data} error={error} />
      {data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h4 className="m-0 mb-3 text-[13px] font-semibold text-[#5c554c]">Going to be reminded</h4>
            {data.scheduled.length ? (
              <ul className={`${motion.rows} m-0 flex list-none flex-col gap-3 p-0`}>
                {data.scheduled.slice(0, 8).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 text-[13px] text-[#1c1916]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.clientName} · {item.invoiceNumber}</span>
                      <span className="block truncate text-[12px] text-[#6b645c]">
                        {item.workspace ?? "Workspace"} · due {formatDate(item.dueAt, false)}
                      </span>
                    </span>
                    <span className="flex flex-none flex-col items-end gap-1 text-right">
                      <Badge tone={item.kind === "overdue" ? "red" : "gold"}>{item.kind === "overdue" ? "Overdue" : "Before due"}</Badge>
                      <span className="text-[12px] text-[#5c554c]">{new Date(item.nextAt).getTime() <= Date.now() + 3600_000 ? "Next run" : formatDate(item.nextAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-[#6b645c]">No unpaid invoices are waiting for a reminder.</p>
            )}
          </div>
          <div>
            <h4 className="m-0 mb-3 text-[13px] font-semibold text-[#5c554c]">Already reminded</h4>
            {data.sent.length ? (
              <ul className={`${motion.rows} m-0 flex list-none flex-col gap-3 p-0`}>
                {data.sent.slice(0, 8).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 text-[13px] text-[#1c1916]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.clientName} · {item.invoiceNumber}</span>
                      <span className="block truncate text-[12px] text-[#6b645c]">{item.workspace ?? "Workspace"} · {item.reminderCount} sent</span>
                    </span>
                    <span className="flex flex-none flex-col items-end gap-1 text-right">
                      <Badge tone="green">Sent</Badge>
                      <span className="text-[12px] text-[#5c554c]">{formatDate(item.lastReminderAt)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-[#6b645c]">No reminder has been sent yet.</p>
            )}
          </div>
        </div>
      ) : null}
    </ChartCard>
  );
}

function OverviewBody({ data }: { data: SystemStats }) {
  const main = data.amounts[0];
  const collected = main && main.invoiced > 0 ? Math.round((main.paid / main.invoiced) * 100) : 0;
  const verifiedPercent = data.users ? Math.round((data.verified / data.users) * 100) : 0;
  const slices = data.statuses
    .filter((item) => item.count > 0)
    .map((item) => ({
      label: item.status.charAt(0) + item.status.slice(1).toLowerCase(),
      value: item.count,
      color: STATUS_COLORS[item.status] ?? "#6d675e",
    }));

  return (
    <div className={`${motion.stagger} flex flex-col gap-4`}>
      <div className={`${motion.stagger} grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6`}>
        <StatCard label="Total users" value={data.users} hint={`+${data.signups30} this month`} />
        <StatCard label="Verified" value={`${verifiedPercent}%`} hint={`${data.unverified} not verified`} />
        <StatCard label="Workspaces" value={data.workspaces} />
        <StatCard label="Invoices" value={data.invoices} />
        <StatCard label="Invoiced" value={main ? formatMoneyShort(main.invoiced, main.currency) : "—"} hint={main ? `${main.currency}, sent invoices` : undefined} />
        <StatCard label="Paid" value={main ? formatMoneyShort(main.paid, main.currency) : "—"} hint={main ? `${collected}% collected` : undefined} />
      </div>

      <div className={`${motion.stagger} grid gap-4 lg:grid-cols-[2fr_1fr]`}>
        <ChartCard title="Invoices created" right={<span className="text-[12px] text-[#6b645c]">Last 30 days</span>}>
          <LineChart
            aLabel="Created"
            bLabel="Paid"
            points={data.daily.map((day) => ({ label: shortDay(day.date), a: day.created, b: day.paid }))}
          />
        </ChartCard>
        <ChartCard title="Invoice status">
          {slices.length ? <Donut slices={slices} /> : <p className="m-0 text-[13px] text-[#6b645c]">No invoices yet.</p>}
        </ChartCard>
      </div>

      <div className={`${motion.stagger} grid gap-4 lg:grid-cols-3`}>
        <ChartCard title="New users per week" right={<span className="text-[12px] text-[#6b645c]">Last 8 weeks</span>}>
          <BarChart bars={data.weeklyUsers.map((week) => ({ label: shortDay(week.weekStart), value: week.users }))} />
        </ChartCard>
        <ChartCard title="Top workspaces by invoices">
          {data.topWorkspaces.length ? (
            <ol className={`${motion.rows} m-0 flex list-none flex-col gap-3 p-0`}>
              {data.topWorkspaces.map((workspace) => (
                <li key={workspace.name} className="flex items-center justify-between gap-3 text-[13px] text-[#1c1916]">
                  <span className="min-w-0 truncate">{workspace.name}</span>
                  <strong>{workspace.invoices}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-[13px] text-[#6b645c]">No invoices yet.</p>
          )}
        </ChartCard>
        <ChartCard title="Needs attention">
          <ul className={`${motion.rows} m-0 flex list-none flex-col gap-3 p-0 text-[13px] text-[#1c1916]`}>
            <li className="flex items-center justify-between gap-3">
              <span>Not verified for 7+ days</span>
              <Badge tone={data.unverifiedOld ? "gold" : "green"}>{data.unverifiedOld}</Badge>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Overdue invoices</span>
              <Badge tone={data.statuses.find((item) => item.status === "OVERDUE")?.count ? "red" : "green"}>
                {data.statuses.find((item) => item.status === "OVERDUE")?.count ?? 0}
              </Badge>
            </li>
          </ul>
        </ChartCard>
      </div>

      <RemindersCard />
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(search), 300);
    return () => window.clearTimeout(id);
  }, [search]);
  const { data, error, loading } = useLoader<SystemUser[]>(true, (signal) => fetchSystemUsers(query, signal), [query]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <SectionTitle title="Users" text="Newest sign-ups first. Showing up to 100." />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
          className="mb-4 h-10 w-[280px] rounded-xl border border-solid border-[#dfd7cb] bg-[#f1ece6] px-3.5 text-[13px] text-[#1c1916] outline-none placeholder:text-[#6b645c] focus:border-[#a8906b]"
        />
      </div>
      <Status loading={loading && !data} error={error} />
      {data ? (
        <Table head={["User", "Workspaces", "Joined", "Email", "Status"]} empty={data.length === 0}>
          {data.map((user) => (
            <tr key={user.id}>
              <td><Person name={user.fullName} email={user.email} /></td>
              <td>
                {user.workspaces.length
                  ? user.workspaces.map((workspace) => `${workspace.name} (${roleName(workspace.role)})`).join(", ")
                  : "—"}
              </td>
              <td className="whitespace-nowrap">{formatDate(user.createdAt)}</td>
              <td>{user.emailVerifiedAt ? <Badge tone="green">Verified</Badge> : <Badge tone="gold">Not verified</Badge>}</td>
              <td>{user.status === "ACTIVE" ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
            </tr>
          ))}
        </Table>
      ) : null}
    </>
  );
}

function WorkspacesTab() {
  const { data, error, loading } = useLoader<SystemWorkspace[]>(true, fetchSystemWorkspaces);
  return (
    <>
      <SectionTitle title="Workspaces" text="Newest first. Showing up to 100." />
      <Status loading={loading && !data} error={error} />
      {data ? (
        <Table head={["Workspace", "Members", "Clients", "Invoices", "Created"]} empty={data.length === 0}>
          {data.map((workspace) => (
            <tr key={workspace.id}>
              <td className="font-medium text-[#1c1916]">{workspace.name}</td>
              <td>{workspace._count.memberships}</td>
              <td>{workspace._count.clients}</td>
              <td>{workspace._count.invoices}</td>
              <td className="whitespace-nowrap">{formatDate(workspace.createdAt, false)}</td>
            </tr>
          ))}
        </Table>
      ) : null}
    </>
  );
}

function InvoicesTab() {
  const { data, error, loading } = useLoader<SystemInvoice[]>(true, fetchSystemInvoices);
  return (
    <>
      <SectionTitle title="Invoices" text="Latest invoices from every workspace. Showing up to 100." />
      <Status loading={loading && !data} error={error} />
      {data ? (
        <Table head={["Invoice", "Workspace", "Client", "Amount", "Status", "Created"]} empty={data.length === 0}>
          {data.map((invoice) => (
            <tr key={invoice.id}>
              <td className="font-medium text-[#1c1916]">{invoice.invoiceNumber}</td>
              <td>{invoice.organization?.name ?? "—"}</td>
              <td>{invoice.clientName}</td>
              <td className="whitespace-nowrap">{money(invoice.totalAmount, invoice.currency)}</td>
              <td>
                <Badge tone={invoice.status === "PAID" ? "green" : invoice.status === "OVERDUE" ? "red" : invoice.status === "SENT" || invoice.status === "VIEWED" ? "gold" : "grey"}>
                  {invoice.status.charAt(0) + invoice.status.slice(1).toLowerCase()}
                </Badge>
              </td>
              <td className="whitespace-nowrap">{formatDate(invoice.createdAt, false)}</td>
            </tr>
          ))}
        </Table>
      ) : null}
    </>
  );
}

function WorkspaceTab() {
  const { data, error, loading } = useLoader<WorkspaceAdminData>(true, fetchWorkspaceAdmin);
  return (
    <>
      <SectionTitle
        title={data?.workspace.name ? `${data.workspace.name} workspace` : "My workspace"}
        text="Your team and their sign-in history."
      />
      <Status loading={loading && !data} error={error} />
      {data ? (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Members" value={data.counts.members} />
            <StatCard label="Clients" value={data.counts.clients} />
            <StatCard label="Invoices" value={data.counts.invoices} />
          </div>
          <div>
            <h3 className="m-0 mb-3 text-[15px] font-semibold text-[#1c1916]">Members</h3>
            <Table head={["Member", "Role", "Joined", "Last sign-in", "Status"]} empty={data.members.length === 0}>
              {data.members.map((member) => (
                <tr key={member.id}>
                  <td><Person name={member.fullName} email={member.email} /></td>
                  <td><Badge tone={member.role === "OWNER" || member.role === "ADMIN" ? "gold" : "grey"}>{roleName(member.role)}</Badge></td>
                  <td className="whitespace-nowrap">{formatDate(member.joinedAt, false)}</td>
                  <td className="whitespace-nowrap">{formatDate(member.lastLoginAt)}</td>
                  <td>{member.status === "ACTIVE" ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
                </tr>
              ))}
            </Table>
          </div>
          <div>
            <h3 className="m-0 mb-3 text-[15px] font-semibold text-[#1c1916]">Sign-in history</h3>
            <LoginTable rows={data.logins} showIp={false} showWorkspace={false} />
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function AdminDashboard() {
  const { isMobileOpen: mobileOpen, toggleMobileOpen } = useWorkspaceSidebarState();
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState<string | undefined>();
  const [access, setAccess] = useState<AdminAccess | null>(null);
  const [accessError, setAccessError] = useState("");
  const [tab, setTab] = useState<Tab | null>(null);

  useEffect(() => {
    let active = true;
    fetchUserProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setUserName(profile.name || profile.email.split("@")[0]);
        setUserPhotoURL(profile.photoURL);
      })
      .catch(() => undefined);
    fetchAdminAccess()
      .then((result) => {
        if (!active) return;
        setAccess(result);
        setTab(result.superAdmin ? "overview" : result.workspaceAdmin ? "workspace" : null);
      })
      .catch((error: unknown) => {
        if (active) setAccessError(error instanceof Error ? error.message : "Could not check your access.");
      });
    return () => {
      active = false;
    };
  }, []);

  const tabs = useMemo<Tab[]>(() => {
    if (!access) return [];
    return [
      ...(access.superAdmin ? (["overview", "users", "workspaces", "invoices"] as Tab[]) : []),
      ...(access.workspaceAdmin ? (["workspace"] as Tab[]) : []),
    ];
  }, [access]);

  const noAccess = access && tabs.length === 0;

  return (
    <div className="app-workspace-pane">
      <main className="dash-main">
        <header className="dash-topbar">
          <label className="dash-global-search">
            <img src="/figma/dashboard/table-search.svg" alt="" />
            <input type="search" placeholder="Search by invoice number, client name, email or company" aria-label="Search all invoices and clients" />
          </label>
          <div className="dash-topbar-actions">
            <button
              type="button"
              className="dash-mobile-menu"
              aria-label={mobileOpen ? "Close workspace navigation" : "Open workspace navigation"}
              aria-expanded={mobileOpen}
              onClick={toggleMobileOpen}
            >
              <span />
              <span />
              <span />
            </button>
            <NotificationBell className="dash-notification" />
            <AppProfileMenu triggerClassName="dash-account" avatarClassName="dash-account-avatar" name={userName || "—"} photoURL={userPhotoURL} />
          </div>
        </header>

        <div className="box-border flex flex-col gap-7 px-10 pb-12 pt-10 max-[1180px]:px-5">
          <div>
            <h1 className="m-0 text-[32px] font-semibold leading-tight text-[#1c1916] [font-family:var(--display)]">Admin</h1>
            <p className="m-0 mt-1.5 text-[14px] text-[#5c554c]">
              {access?.superAdmin
                ? "Super admin view of the whole system. Everything here is read-only."
                : "Manage and review your workspace."}
            </p>
          </div>

          {accessError ? <Status loading={false} error={accessError} /> : null}
          {!access && !accessError ? <Status loading error="" /> : null}
          {noAccess ? (
            <div className="rounded-2xl border border-solid border-[#dfd7cb] bg-[#ffffff] p-8 text-center">
              <p className="m-0 text-[15px] font-semibold text-[#1c1916]">You don&apos;t have access to this page</p>
              <p className="m-0 mt-1.5 text-[13px] text-[#5c554c]">Only workspace admins and super admins can open Admin.</p>
            </div>
          ) : null}

          {tabs.length > 1 ? (
            <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-1 self-start rounded-2xl border border-solid border-[#dfd7cb] bg-[#f1ece6] p-1">
              {tabs.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={tab === item}
                  onClick={() => setTab(item)}
                  className={`cursor-pointer rounded-xl border-0 px-4 py-2 text-[13px]! font-medium! transition-colors ${
                    tab === item ? "bg-[#1c1916] text-white!" : "bg-transparent text-[#5c554c]! hover:bg-white/5 hover:text-[#1c1916]!"
                  }`}
                >
                  {TAB_LABELS[item]}
                </button>
              ))}
            </div>
          ) : null}

          <section>
            {tab === "overview" ? <OverviewTab /> : null}
            {tab === "users" ? <UsersTab /> : null}
            {tab === "workspaces" ? <WorkspacesTab /> : null}
            {tab === "invoices" ? <InvoicesTab /> : null}
            {tab === "workspace" ? <WorkspaceTab /> : null}
          </section>
        </div>
      </main>
    </div>
  );
}
