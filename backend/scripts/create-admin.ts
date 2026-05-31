import { NestFactory } from '@nestjs/core';
import { emitKeypressEvents, createInterface } from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import { AppModule } from '../src/app.module';
import { PasswordService } from '../src/modules/auth/services/password.service';
import { UsersService } from '../src/modules/users/users.service';

type CliArgs = {
  email: string;
  password: string;
  fullName?: string;
};

function readArgValue(name: string) {
  const index = process.argv.findIndex((value) => value === `--${name}` || value.startsWith(`--${name}=`));
  if (index === -1) {
    return '';
  }

  const current = process.argv[index];
  if (current.includes('=')) {
    return current.split('=').slice(1).join('=').trim();
  }

  return String(process.argv[index + 1] ?? '').trim();
}

function parseArgs(): CliArgs {
  const email = readArgValue('email');
  const password = readArgValue('password');
  const fullName = readArgValue('full-name') || readArgValue('fullName');

  return {
    email,
    password,
    fullName: fullName || undefined,
  };
}

function hasHelpFlag() {
  return process.argv.includes('--help') || process.argv.includes('-h');
}

async function promptText(question: string, defaultValue = '') {
  return new Promise<string>((resolve) => {
    const rl = createInterface({ input, output });
    const suffix = defaultValue ? ` [${defaultValue}]` : '';
    rl.question(`${question}${suffix}: `, (answer) => {
      rl.close();
      const trimmed = answer.trim();
      resolve(trimmed || defaultValue);
    });
  });
}

async function promptSecret(question: string) {
  if (!input.isTTY || !output.isTTY) {
    return promptText(question);
  }

  return new Promise<string>((resolve) => {
    emitKeypressEvents(input);

    const wasRaw = Boolean(input.isRaw);
    let value = '';
    let finished = false;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      input.removeListener('keypress', onKeypress);
      try {
        input.setRawMode(false);
      } catch {
        // Ignore terminals that do not support raw mode toggles.
      }
      if (!wasRaw) {
        input.pause();
      }
    };

    const finish = () => {
      cleanup();
      output.write('\n');
      resolve(value);
    };

    const onKeypress = (_str: string, key: { ctrl?: boolean; meta?: boolean; name?: string; sequence?: string }) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        output.write('\n');
        process.exit(130);
      }

      if (key.name === 'return' || key.name === 'enter') {
        finish();
        return;
      }

      if (key.name === 'backspace') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          output.write('\b \b');
        }
        return;
      }

      if (key.meta || key.ctrl || !key.sequence || key.sequence.length !== 1) {
        return;
      }

      value += key.sequence;
      output.write('*');
    };

    try {
      input.setRawMode(true);
    } catch {
      cleanup();
      void promptText(question).then(resolve);
      return;
    }

    output.write(`${question}: `);
    input.resume();
    input.on('keypress', onKeypress);
  });
}

async function resolveInputs(args: CliArgs) {
  const email = args.email || (await promptText('Admin email'));
  const fullNamePrompt =
    args.fullName !== undefined
      ? args.fullName
      : await promptText('Full name (optional, press Enter to derive from email)', '');
  const password = args.password || (await promptSecret('Password'));
  const confirmPassword = args.password ? args.password : await promptSecret('Confirm password');

  return {
    email,
    fullName: fullNamePrompt,
    password,
    confirmPassword,
  };
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function deriveFullName(email: string) {
  const localPart = normalizeEmail(email).split('@')[0] ?? '';
  if (!localPart) {
    return 'Admin';
  }

  const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
  const titleCased = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return titleCased || 'Admin';
}

function printUsage() {
  console.log([
    'Usage:',
    '  npm run admin:create -- --email admin@example.com --password "StrongPass123!" [--full-name "Admin Name"]',
    '',
    'Notes:',
    '  - Password must be at least 12 characters.',
    '  - Existing users will be promoted to admin and their password will be updated.',
    '  - New users are created as verified admin accounts.',
  ].join('\n'));
}

async function main() {
  if (hasHelpFlag()) {
    printUsage();
    process.exitCode = 0;
    return;
  }

  const args = parseArgs();
  const resolved = await resolveInputs(args);
  const email = normalizeEmail(resolved.email);
  const password = resolved.password;
  const fullName = (resolved.fullName ?? deriveFullName(email)).trim();

  if (!email || !password) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (!email.includes('@')) {
    console.error('Invalid email address.');
    process.exitCode = 1;
    return;
  }

  if (password.length < 12) {
    console.error('Password must be at least 12 characters long.');
    process.exitCode = 1;
    return;
  }

  if (resolved.confirmPassword !== password) {
    console.error('Password confirmation does not match.');
    process.exitCode = 1;
    return;
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const usersService = app.get(UsersService);
    const passwordService = app.get(PasswordService);
    const hashedPassword = await passwordService.hash(password);

    const existing = await usersService.findByEmail(email, { includeSensitive: true });

    if (existing) {
      if (fullName) {
        await usersService.updateMe(existing.id, { fullName });
      }

      await usersService.updatePassword(existing.id, hashedPassword);
      await usersService.setAdminStatus(existing.id, true);
      await usersService.updateEmailVerification(existing.id);

      const updated = await usersService.requireById(existing.id);

      console.log(`Admin account updated successfully.`);
      console.log(`User ID: ${updated.id}`);
      console.log(`Email: ${updated.email}`);
      console.log(`Full name: ${updated.fullName ?? ''}`);
      console.log(`Admin: ${updated.isAdmin ? 'yes' : 'no'}`);
      console.log(`Email verified: ${updated.emailVerified ? 'yes' : 'no'}`);
      return;
    }

    const created = await usersService.createUser({
      email,
      passwordHash: hashedPassword,
      fullName,
      isAdmin: true,
    });

    await usersService.updateEmailVerification(created.id);
    const updated = await usersService.requireById(created.id);

    console.log(`Admin account created successfully.`);
    console.log(`User ID: ${updated.id}`);
    console.log(`Email: ${updated.email}`);
    console.log(`Full name: ${updated.fullName ?? ''}`);
    console.log(`Admin: ${updated.isAdmin ? 'yes' : 'no'}`);
    console.log(`Email verified: ${updated.emailVerified ? 'yes' : 'no'}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Failed to create admin account: ${message}`);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Admin bootstrap failed: ${message}`);
  process.exitCode = 1;
});
