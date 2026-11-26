import type { Metadata } from "next";
import DashboardHome from "../../../components/dashboard/DashboardHome";
import "../../../styles/dashboard.css";

export const metadata: Metadata = {
  title: "Dashboard | Invoice XD",
  description: "Manage your invoices and workspace from Invoice XD.",
};

export default function DashboardPage() {
  return <DashboardHome />;
}
