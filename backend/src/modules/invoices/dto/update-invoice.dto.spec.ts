import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { CreateInvoiceDto } from './create-invoice.dto';
import { UpdateInvoiceDto } from './update-invoice.dto';

describe('invoice DTO currency defaults', () => {
  it('does not initialize currency on create DTOs', () => {
    expect(new CreateInvoiceDto().currency).toBeUndefined();
  });

  it('does not inherit a currency initializer into the update DTO', () => {
    expect(new UpdateInvoiceDto().currency).toBeUndefined();
    expect(
      plainToInstance(UpdateInvoiceDto, {}).currency,
    ).toBeUndefined();
  });
});
