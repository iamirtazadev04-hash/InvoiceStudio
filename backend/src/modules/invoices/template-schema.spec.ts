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
