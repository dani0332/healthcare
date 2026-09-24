import { NestFactory } from '@nestjs/core';
import { emitKeypressEvents, createInterface } from 'node:readline';
import { stdin as input, stdout as output } from 'node:process';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PasswordService } from '../src/modules/auth/services/password.service';
import { SUPER_ADMIN_ROLE_SLUG } from '../src/modules/admin-access/admin-permissions';
import { AdminRoleEntity } from '../src/modules/admin-access/entities/admin-role.entity';
import { AdminUserRoleEntity } from '../src/modules/admin-access/entities/admin-user-role.entity';
import { AdminUserEntity } from '../src/modules/admin-access/entities/admin-user.entity';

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
    'Creates a Super Admin in the admin_users table. This is the manual alternative to the',
    'BOOTSTRAP_ADMIN_* environment variables, which create the first admin automatically.',
    '',
    'Notes:',
    '  - Password must be at least 12 characters.',
    '  - An existing admin with this email has their password reset and Super Admin re-granted.',
    '  - The account must change its password on first sign-in.',
    '  - Admin accounts are separate from end users; this never touches the users table.',
    '  - Run the database migrations first, or the Super Admin role will be missing.',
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
    const passwordService = app.get(PasswordService);
    const dataSource = app.get(DataSource);
    const adminRepository = dataSource.getRepository(AdminUserEntity);
    const roleRepository = dataSource.getRepository(AdminRoleEntity);
    const assignmentRepository = dataSource.getRepository(AdminUserRoleEntity);

    const superAdminRole = await roleRepository.findOne({ where: { slug: SUPER_ADMIN_ROLE_SLUG } });
    if (!superAdminRole) {
      console.error(
        'The Super Admin role is missing. Run the database migrations first: npm run db:migrate',
      );
      process.exitCode = 1;
      return;
    }

    const hashedPassword = await passwordService.hash(password);
    const existing = await adminRepository.findOne({ where: { email }, withDeleted: true });

    const admin = existing ?? adminRepository.create({ email });
    admin.fullName = fullName || admin.fullName || deriveFullName(email);
    admin.passwordHash = hashedPassword;
    admin.isActive = true;
    admin.deletedAt = null;
    admin.failedLoginAttempts = 0;
    admin.lockedUntil = null;
    // The password was typed on a command line and is likely in shell history. Force a
    // rotation at first sign-in rather than letting it become the standing credential.
    admin.mustChangePassword = true;
    admin.credentialsUpdatedAt = new Date();

    const saved = await adminRepository.save(admin);

    const alreadySuperAdmin = await assignmentRepository.findOne({
      where: { adminUserId: saved.id, roleId: superAdminRole.id },
    });

    if (!alreadySuperAdmin) {
      await assignmentRepository.save(
        assignmentRepository.create({ adminUserId: saved.id, roleId: superAdminRole.id }),
      );
    }

    console.log(existing ? 'Super Admin updated.' : 'Super Admin created.');
    console.log(`Admin ID: ${saved.id}`);
    console.log(`Email: ${saved.email}`);
    console.log(`Full name: ${saved.fullName}`);
    console.log('Role: Super Admin');
    console.log('');
    console.log('Sign in at /admin. You will be asked to set a new password, and to enrol');
    console.log('in two-factor authentication unless ADMIN_MFA_REQUIRED=false.');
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
