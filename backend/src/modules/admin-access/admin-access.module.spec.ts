import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { AuthTokenStoreService } from '../auth/services/auth-token-store.service';
import { MfaService } from '../auth/services/mfa.service';
import { PasswordService } from '../auth/services/password.service';
import { AdminAuthService } from '../admin-auth/admin-auth.service';
import { AdminSessionService } from '../admin-auth/services/admin-session.service';
import { AdminAccessModule } from './admin-access.module';
import { AdminRbacService } from './admin-rbac.service';
import { AdminRolesService } from './admin-roles.service';
import { AdminUsersService } from './admin-users.service';
import { AdminRolePermissionEntity } from './entities/admin-role-permission.entity';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

/**
 * Stands in for what `TypeOrmModule.forRoot` normally publishes app-wide. Global so the
 * admin modules resolve `DataSource` exactly as they do at runtime.
 */
@Global()
@Module({
  providers: [
    {
      provide: DataSource,
      useValue: {
        transaction: jest.fn(),
        getRepository: jest.fn(() => repositoryMock()),
      },
    },
  ],
  exports: [DataSource],
})
class DataSourceStubModule {}

function repositoryMock() {
  return {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn(),
    create: jest.fn((value) => value),
    count: jest.fn().mockResolvedValue(0),
    delete: jest.fn(),
    softDelete: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
}

/**
 * `AdminAccessModule` and `AdminAuthModule` import each other through `forwardRef`, which
 * TypeScript cannot check — a broken cycle only surfaces when Nest builds the injector at
 * boot. This compiles the real module graph so that failure is caught here rather than in a
 * deploy.
 */
describe('admin module graph', () => {
  const originalEnv = process.env;

  beforeAll(() => {
    // AdminAuthModule builds a real JwtModule from the environment, and getEnvironment()
    // refuses to resolve without a frontend URL. Values only need to be non-empty: nothing
    // here signs a token.
    process.env = {
      ...originalEnv,
      FRONTEND_URL: 'http://localhost:3000',
      JWT_PRIVATE_KEY: 'test-private-key',
      JWT_PUBLIC_KEY: 'test-public-key',
      APP_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  async function buildTestingModule() {
    return Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), DataSourceStubModule, AdminAccessModule],
    })
      .overrideProvider(getRepositoryToken(AdminUserEntity))
      .useValue(repositoryMock())
      .overrideProvider(getRepositoryToken(AdminRoleEntity))
      .useValue(repositoryMock())
      .overrideProvider(getRepositoryToken(AdminRolePermissionEntity))
      .useValue(repositoryMock())
      .overrideProvider(getRepositoryToken(AdminUserRoleEntity))
      .useValue(repositoryMock())
      .overrideProvider(getRepositoryToken(AuditLogEntity))
      .useValue(repositoryMock())
      .overrideModule(AuthModule)
      .useModule(
        (() => {
          // AuthModule drags in Users, Notifications, Audit and a live JWT config. The admin
          // modules only need the three services it exports to them, so stand those in.
          @Module({
            imports: [JwtModule.register({ secret: 'test-secret' })],
            providers: [
              { provide: PasswordService, useValue: { hash: jest.fn(), compare: jest.fn(), hashToken: jest.fn() } },
              { provide: MfaService, useValue: {} },
              { provide: AuthTokenStoreService, useValue: {} },
            ],
            exports: [PasswordService, MfaService, AuthTokenStoreService, JwtModule],
          })
          class AuthModuleStub {}

          return AuthModuleStub;
        })(),
      )
      .compile();
  }

  it('resolves the forwardRef cycle between admin access and admin auth', async () => {
    const moduleRef = await buildTestingModule();

    expect(moduleRef.get(AdminRbacService)).toBeDefined();
    expect(moduleRef.get(AdminUsersService)).toBeDefined();
    expect(moduleRef.get(AdminRolesService)).toBeDefined();

    await moduleRef.close();
  });

  it('exposes the admin auth services that the CRUD services depend on for revocation', async () => {
    const moduleRef = await buildTestingModule();

    expect(moduleRef.get(AdminSessionService, { strict: false })).toBeDefined();
    expect(moduleRef.get(AdminAuthService, { strict: false })).toBeDefined();

    await moduleRef.close();
  });
});
