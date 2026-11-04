import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';
import { ResetPasswordDto } from './reset-password.dto';

const validRegistration = {
  email: 'alex@example.com',
  fullName: 'Alex Morgan',
  organizationName: 'Morgan Studio',
  password: 'InvoicePass1!',
};

describe('account password validation', () => {
  it('accepts a password meeting every registration rule', async () => {
    const dto = plainToInstance(RegisterDto, validRegistration);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each([
    ['too short', 'Aa1!abc'],
    ['without an uppercase letter', 'invoicepass1!'],
    ['without a lowercase letter', 'INVOICEPASS1!'],
    ['without a number', 'InvoicePass!'],
    ['without a special character', 'InvoicePass1'],
    ['with a space', 'Invoice Pass1!'],
    ['too long', `A1!${'a'.repeat(126)}`],
  ])('rejects a password %s', async (_case, password) => {
    const dto = plainToInstance(RegisterDto, { ...validRegistration, password });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });

  it('applies the same rules to password resets', async () => {
    const dto = plainToInstance(ResetPasswordDto, {
      token: 'a'.repeat(43),
      password: 'InvoicePass1!',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);

    dto.password = 'weak';
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });
});
