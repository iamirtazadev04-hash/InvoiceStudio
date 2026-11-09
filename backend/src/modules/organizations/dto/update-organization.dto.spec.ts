import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateOrganizationDto } from './update-organization.dto';

describe('UpdateOrganizationDto', () => {
  it('trims and accepts a valid organization name', async () => {
    const dto = plainToInstance(UpdateOrganizationDto, { name: '  Studio North  ' });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.name).toBe('Studio North');
  });

  it.each(['', '   ', 'x'.repeat(161), 123])(
    'rejects invalid organization name %p',
    async (name) => {
      const dto = plainToInstance(UpdateOrganizationDto, { name });
      const errors = await validate(dto);

      expect(errors.some((error) => error.property === 'name')).toBe(true);
    },
  );
});
