import assert from "node:assert/strict";
import test from "node:test";
import { serializeInvoiceInput } from "../api/invoices";
import { getTemplateSchema, INVOICE_TEMPLATE_SCHEMAS } from "./templateSchemas";

test("all six templates have distinct schemas and safe fallback", () => {
  const ids = ["classic", "minimal", "bold", "studio", "essential", "executive"] as const;
  for (const id of ids) {
    const schema = getTemplateSchema(id);
    assert.equal(schema.id, id);
    assert.ok(schema.label.length > 0);
    assert.ok(schema.defaultAccentColor.startsWith("#"));
    assert.equal(INVOICE_TEMPLATE_SCHEMAS[id].id, id);
  }

  // Template-specific section rules
  assert.equal(getTemplateSchema("minimal").sections.bankDetails, false);
  assert.equal(getTemplateSchema("classic").sections.bankDetails, true);
  assert.equal(getTemplateSchema("studio").sections.shipping, true);
  assert.equal(getTemplateSchema("bold").sections.deposit, true);
  assert.equal(getTemplateSchema("executive").sections.brandTagline, true);

  // Unknown template falls back to classic
  assert.equal(getTemplateSchema("unknown-template").id, "classic");
});

test("serializeInvoiceInput preserves templateKey, fontKey, accentColor, and brandTagline for persistence", () => {
  const json = serializeInvoiceInput({
    clientId: "client-1",
    currency: "USD",
    templateKey: "executive",
    fontKey: "editorial",
    accentColor: "#1E293B",
    brandTagline: "  Strategy & Advisory  ",
    items: [{ description: "Consulting", quantity: 1, unitPrice: 500 }],
  });

  const parsed = JSON.parse(json) as Record<string, unknown>;
  assert.equal(parsed.templateKey, "executive");
  assert.equal(parsed.fontKey, "editorial");
  assert.equal(parsed.accentColor, "#1E293B");
  assert.equal(parsed.brandTagline, "Strategy & Advisory");
});
