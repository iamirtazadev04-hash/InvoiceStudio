/**
 * Workspace preferences the server has no fields for yet. They are kept in this
 * browser, per organization.
 */
export interface LocalPreferences {
  country: string;
  timeZone: string;
  dateFormat: string;
  paymentTerms: string;
  templateKey: string;
  photo: string;
}

export const DEFAULT_PREFERENCES: LocalPreferences = {
  country: "",
  timeZone: "America/Los_Angeles",
  dateFormat: "MMM DD, YYYY",
  paymentTerms: "Net 14 days",
  templateKey: "",
  photo: "",
};

const storageKey = (organizationId: string) => `invoicexd_preferences:${organizationId || "local"}`;

export function readPreferences(organizationId: string): LocalPreferences {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(storageKey(organizationId)) ?? "{}");
    if (typeof saved !== "object" || saved === null) return DEFAULT_PREFERENCES;
    const record = saved as Record<string, unknown>;
    const preferences = { ...DEFAULT_PREFERENCES };
    for (const key of Object.keys(preferences) as (keyof LocalPreferences)[]) {
      if (typeof record[key] === "string") preferences[key] = record[key] as string;
    }
    return preferences;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writePreferences(organizationId: string, preferences: LocalPreferences): void {
  window.localStorage.setItem(storageKey(organizationId), JSON.stringify(preferences));
}
