import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { PasswordService } from '../auth/services/password.service';
import { AdminBootstrapService } from './admin-bootstrap.service';
import { SUPER_ADMIN_ROLE_SLUG } from './admin-permissions';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

const STRONG_PASSWORD = 'Bootstrap!Pass9x';

describe('AdminBootstrapService', () => {
  const originalEnv = process.env;

  let service: AdminBootstrapService;
  let adminRepository: { count: jest.Mock };
  let roleRepository: { findOne: jest.Mock };
  let auditRepository: { create: jest.Mock; save: jest.Mock };
  let savedEntities: Record<string, unknown>[];
  let transaction: jest.Mock;

  function configure(env: Record<string, string | undefined>) {
    process.env = { ...originalEnv, FRONTEND_URL: 'http://localhost:3000', ...env };
  }

  beforeEach(async () => {
    savedEntities = [];
    adminRepository = { count: jest.fn().mockResolvedValue(0) };
    roleRepository = { findOne: jest.fn().mockResolvedValue({ id: 'role-1', slug: SUPER_ADMIN_ROLE_SLUG }) };
    auditRepository = { create: jest.fn((value) => value), save: jest.fn().mockResolvedValue({}) };

    const manager = {
      create: jest.fn((_entity, value) => value),
      save: jest.fn(async (value) => {
        const record = Array.isArray(value) ? value[0] : value;
        savedEntities.push(record as Record<string, unknown>);
        return { id: 'admin-1', ...(record as object) };
      }),
    };

    transaction = jest.fn(async (callback: (m: typeof manager) => Promise<unknown>) => callback(manager));

    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminBootstrapService,
        { provide: getRepositoryToken(AdminUserEntity), useValue: adminRepository },
        { provide: getRepositoryToken(AdminRoleEntity), useValue: roleRepository },
        { provide: getRepositoryToken(AuditLogEntity), useValue: auditRepository },
        { provide: PasswordService, useValue: { hash: jest.fn().mockResolvedValue('hashed') } },
        { provide: DataSource, useValue: { transaction } },
      ],
    }).compile();

    service = moduleRef.get(AdminBootstrapService);
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  it('creates the Super Admin when no admin exists', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'Founder@Example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    const result = await service.bootstrapSuperAdmin();

    expect(result).toEqual({ created: true, reason: 'created' });
    expect(savedEntities[0]).toMatchObject({ email: 'founder@example.com', isActive: true });
  });

  it('forces a password change, so the environment value buys exactly one sign-in', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    await service.bootstrapSuperAdmin();

    expect(savedEntities[0]).toMatchObject({ mustChangePassword: true });
  });

  it('assigns the Super Admin role', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    await service.bootstrapSuperAdmin();

    expect(savedEntities[1]).toMatchObject({ roleId: 'role-1' });
  });

  it('does nothing when an admin already exists, whatever the variables say', async () => {
    adminRepository.count.mockResolvedValue(1);
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'someone-else@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    const result = await service.bootstrapSuperAdmin();

    expect(result).toEqual({ created: false, reason: 'already_bootstrapped' });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('never overwrites on a later boot, even with a changed bootstrap email', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'first@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });
    await service.bootstrapSuperAdmin();

    // Second boot: an admin now exists and the operator has rotated the variable.
    adminRepository.count.mockResolvedValue(1);
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'rotated@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    const second = await service.bootstrapSuperAdmin();

    expect(second.created).toBe(false);
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when neither variable is set', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: undefined, BOOTSTRAP_ADMIN_PASSWORD: undefined });

    expect(await service.bootstrapSuperAdmin()).toEqual({ created: false, reason: 'not_configured' });
  });

  it('refuses a half-configured pair rather than guessing', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: undefined });

    expect((await service.bootstrapSuperAdmin()).reason).toBe('incomplete_configuration');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('refuses a password that does not meet the admin policy', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: 'password123' });

    expect((await service.bootstrapSuperAdmin()).reason).toBe('weak_password');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('refuses an invalid email', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'not-an-email', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    expect((await service.bootstrapSuperAdmin()).reason).toBe('invalid_email');
  });

  it('skips when the Super Admin role is missing, rather than creating an admin with no access', async () => {
    roleRepository.findOne.mockResolvedValue(null);
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    expect((await service.bootstrapSuperAdmin()).reason).toBe('missing_role');
  });

  it('treats a concurrent insert from another instance as success', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });
    transaction.mockRejectedValue(Object.assign(new Error('duplicate key'), { code: '23505' }));

    expect(await service.bootstrapSuperAdmin()).toEqual({ created: false, reason: 'already_bootstrapped' });
  });

  it('derives a readable name from the email when none is given', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'ada.lovelace@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });

    await service.bootstrapSuperAdmin();

    expect(savedEntities[0]).toMatchObject({ fullName: 'Ada Lovelace' });
  });

  it('prefers an explicit bootstrap name', async () => {
    configure({
      BOOTSTRAP_ADMIN_EMAIL: 'ada.lovelace@example.com',
      BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD,
      BOOTSTRAP_ADMIN_NAME: 'Ada, Countess of Lovelace',
    });

    await service.bootstrapSuperAdmin();

    expect(savedEntities[0]).toMatchObject({ fullName: 'Ada, Countess of Lovelace' });
  });

  it('never lets a bootstrap failure stop the application from starting', async () => {
    configure({ BOOTSTRAP_ADMIN_EMAIL: 'founder@example.com', BOOTSTRAP_ADMIN_PASSWORD: STRONG_PASSWORD });
    adminRepository.count.mockRejectedValue(new Error('database is down'));

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
