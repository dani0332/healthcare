import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminAccessController } from './admin-access.controller';
import { AdminBootstrapService } from './admin-bootstrap.service';
import { AdminRbacService } from './admin-rbac.service';
import { AdminRolesService } from './admin-roles.service';
import { AdminUsersService } from './admin-users.service';
import { AdminRolePermissionEntity } from './entities/admin-role-permission.entity';
import { AdminRoleEntity } from './entities/admin-role.entity';
import { AdminUserRoleEntity } from './entities/admin-user-role.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

/**
 * Owns admin identity: the entities, permission resolution, and the admin/role CRUD surface.
 *
 * `AdminAuthModule` is imported lazily because the dependency genuinely runs both ways —
 * auth needs `AdminRbacService` to resolve permissions, and the CRUD services need
 * `AdminSessionService` to revoke sessions when a role or password changes.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AdminUserEntity,
      AdminRoleEntity,
      AdminRolePermissionEntity,
      AdminUserRoleEntity,
      AuditLogEntity,
    ]),
    AuthModule,
    forwardRef(() => AdminAuthModule),
  ],
  controllers: [AdminAccessController],
  providers: [AdminRbacService, AdminUsersService, AdminRolesService, AdminBootstrapService],
  exports: [AdminRbacService, AdminUsersService, AdminRolesService, AdminBootstrapService, TypeOrmModule],
})
export class AdminAccessModule {}
