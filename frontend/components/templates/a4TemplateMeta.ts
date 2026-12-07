import type { InvoiceTemplateId } from "../../lib/invoice/theme";

export type ShowcaseTemplateId = Extract<
  InvoiceTemplateId,
  "classic" | "minimal" | "bold" | "studio" | "essential" | "executive"
>;

export interface ShowcaseTemplateMeta {
  id: ShowcaseTemplateId;
  name: string;
  description: string;
  highlighted?: boolean;
}

export const SHOWCASE_TEMPLATES: readonly ShowcaseTemplateMeta[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Timeless and professional and more focus on your work.",
    highlighted: true,
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Less noise. More focus on your work.",
  },
  {
    id: "bold",
    name: "Bold",
    description: "A confident first impression, every time.",
  },
  {
    id: "studio",
    name: "Studio",
    description: "For creative work with a personal touch.",
  },
  {
    id: "essential",
    name: "Essential",
    description: "Refined typography and generous space.",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Detailed line items, beautifully organized.",
  },
];
