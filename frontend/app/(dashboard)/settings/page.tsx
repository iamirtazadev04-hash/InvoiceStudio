import type { Metadata } from "next";
import SettingsDashboard from "../../../components/settings/SettingsDashboard";
import { publicSiteOrigin } from "../../../lib/seo";

export const metadata: Metadata = {
  title: "Settings | Invoice Studio",
  description: "The details that make Jackson Studio yours. Manage profile, preferences, and invoice defaults.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/settings", publicSiteOrigin) }
    : undefined,
};

export default function SettingsPage() {
  return <SettingsDashboard />;
}
