import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateSettingsDto } from './update-settings.dto';

describe('UpdateSettingsDto', () => {
  it('accepts a three-letter uppercase currency code and a fractional tax rate', async () => {
    const dto = plainToInstance(UpdateSettingsDto, {
      defaultCurrency: 'USD',
      defaultTaxRate: 0.2,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each(['usd', 'US', 'USD1', 'US Dollar'])(
    'rejects invalid currency code %p',
    async (defaultCurrency) => {
      const dto = plainToInstance(UpdateSettingsDto, { defaultCurrency });
      const errors = await validate(dto);

      expect(errors.some((error) => error.property === 'defaultCurrency')).toBe(true);
    },
  );

  it.each([-0.01, 1.01, 20])('rejects tax rate %p outside 0..1', async (defaultTaxRate) => {
    const dto = plainToInstance(UpdateSettingsDto, { defaultTaxRate });
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'defaultTaxRate')).toBe(true);
  });

  it.each([
    ['businessName', 'x'.repeat(256)],
    ['email', 'not-an-email'],
    ['phone', 'x'.repeat(51)],
    ['address', 'x'.repeat(4001)],
    ['taxId', 'x'.repeat(101)],
    ['invoicePrefix', 'x'.repeat(33)],
    ['defaultNotes', 'x'.repeat(4001)],
  ])('rejects %p beyond its DTO limit', async (property, value) => {
    const dto = plainToInstance(UpdateSettingsDto, { [property]: value });
    const errors = await validate(dto);

    expect(errors.some((error) => error.property === property)).toBe(true);
  });
});
