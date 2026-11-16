import type { Metadata } from "next";
import DashboardHome from "../../../components/dashboard/DashboardHome";
import "../../../styles/dashboard.css";

export const metadata: Metadata = {
  title: "Dashboard | InvoiceStudio",
  description: "Manage your invoices and workspace from InvoiceStudio.",
};

export default function DashboardPage() {
  return <DashboardHome />;
}
