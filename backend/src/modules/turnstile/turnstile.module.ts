import { Global, Module } from '@nestjs/common';
import { TurnstileService } from './turnstile.service';

/**
 * A leaf, and global: the service holds no state and depends on nothing but the
 * environment, while the forms that need it sit in unrelated modules — auth, waitlist, and
 * the public care feed. Making each import a module for one stateless verifier buys
 * nothing.
 */
@Global()
@Module({
  providers: [TurnstileService],
  exports: [TurnstileService],
})
export class TurnstileModule {}
