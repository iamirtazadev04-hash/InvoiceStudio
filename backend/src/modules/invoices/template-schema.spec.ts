import {
  getInvoiceTemplateSchemaId,
  isInvoiceTemplateId,
  validateInvoiceTemplateData,
} from './template-schema';

describe('invoice template schema aliases', () => {
  it('accepts builder cover variants and validates them against their base layout', () => {
    expect(isInvoiceTemplateId('minimal-blue-geometric')).toBe(true);
    expect(getInvoiceTemplateSchemaId('minimal-blue-geometric')).toBe('minimal');
    expect(getInvoiceTemplateSchemaId('gallery-banner-sky-blue')).toBe('studio');
    expect(isInvoiceTemplateId('classic-unknown')).toBe(false);
  });

  it('accepts the fixed-palette gallery templates', () => {
    for (const id of [
      'gallery-ochre-ledger',
      'gallery-indigo-architect',
      'gallery-blueprint-professional',
      'gallery-rose-modern',
      'gallery-lime-geometric',
      'gallery-teal-horizon',
      'gallery-violet-split',
      'gallery-midnight-tech',
      'gallery-sunset-editorial',
      'gallery-beige-editorial',
      'gallery-terracotta-creative',
      'gallery-forest-corporate',
      'gallery-charcoal-executive',
      'gallery-blue-modern',
    ]) {
      expect(isInvoiceTemplateId(id)).toBe(true);
      expect(getInvoiceTemplateSchemaId(id)).toBe('executive');
    }
    expect(isInvoiceTemplateId('gallery-ochre-sky-blue')).toBe(false);
  });

  it('allows the server to assign a missing invoice number during creation', () => {
    const invoice = {
      clientName: 'Taylor Client',
      issueDate: '2026-12-05',
      dueDate: '2026-12-19',
      currency: 'USD',
      items: [{}],
    };

    expect(
      validateInvoiceTemplateData('classic', invoice, { allowMissingInvoiceNumber: true }),
    ).not.toHaveProperty('invoiceNumber');
    expect(
      validateInvoiceTemplateData('classic', invoice),
    ).toHaveProperty('invoiceNumber');
  });
});
