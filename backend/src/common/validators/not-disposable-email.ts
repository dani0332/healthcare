import { ValidatorConstraint, ValidatorConstraintInterface, registerDecorator, ValidationOptions } from 'class-validator';
import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmailDomain } from '../../modules/auth/disposable-email-domains';

/**
 * Rejects an address at a known temporary-inbox service.
 *
 * A separate decorator rather than a check inside the service, so that registration and any
 * later change of address are held to the same rule without either having to remember it,
 * and so the response names the field the way every other validation failure does.
 */
@ValidatorConstraint({ name: 'notDisposableEmail', async: false })
export class NotDisposableEmailConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    // A non-string or malformed address is `@IsEmail`'s to reject; reporting it twice would
    // show the person two errors for one mistake.
    if (typeof value !== 'string') return true;
    return !isDisposableEmailDomain(value);
  }

  defaultMessage() {
    return DISPOSABLE_EMAIL_MESSAGE;
  }
}

export function NotDisposableEmail(validationOptions?: ValidationOptions) {
  return function registerNotDisposableEmail(object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: NotDisposableEmailConstraint,
    });
  };
}
