import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateCareProfileDto } from './dto/create-care-profile.dto';
import { UpdateCareProfileDto } from './dto/update-care-profile.dto';

async function errorsFor(dateOfBirth: string, dto: typeof CreateCareProfileDto | typeof UpdateCareProfileDto = CreateCareProfileDto) {
  const instance = plainToInstance(dto, { fullName: 'Test Person', dateOfBirth });
  const errors = await validate(instance, { skipMissingProperties: true });
  return errors.filter((error) => error.property === 'dateOfBirth');
}

function offsetFromToday(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

describe('date of birth validation', () => {
  it('rejects a date in the future', async () => {
    // The reported case: a mistyped year saves cleanly and then quietly corrupts every age
    // calculation downstream, including the preventive-care screenings seeded from it.
    expect(await errorsFor('2027-07-06')).toHaveLength(1);
  });

  it('rejects tomorrow, not just far-future dates', async () => {
    expect(await errorsFor(offsetFromToday(1))).toHaveLength(1);
  });

  it('accepts today, so a newborn can be added wherever you are', async () => {
    expect(await errorsFor(offsetFromToday(0))).toHaveLength(0);
  });

  it('accepts an ordinary date of birth', async () => {
    expect(await errorsFor('1946-03-14')).toHaveLength(0);
  });

  it('rejects a day that does not exist', async () => {
    // Date would otherwise roll 31 February forward into March and accept it.
    expect(await errorsFor('2020-02-31')).toHaveLength(1);
  });

  it('rejects a year before 1900', async () => {
    expect(await errorsFor('1899-12-31')).toHaveLength(1);
  });

  it('still rejects a malformed date', async () => {
    expect(await errorsFor('07/06/2027')).toHaveLength(1);
  });

  it('applies to editing a profile too, which is where it was reported', async () => {
    expect(await errorsFor('2027-07-06', UpdateCareProfileDto)).toHaveLength(1);
  });
});
