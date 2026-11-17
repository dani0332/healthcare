import { Body, Controller, Get, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { AdminAuthService } from './admin-auth.service';
import { ADMIN_MFA_COOKIE, ADMIN_PASSPORT_STRATEGY, ADMIN_REFRESH_COOKIE } from './admin-auth.constants';
import { AdminAuditContext, AdminSessionUser } from './admin-auth.types';
import {
  buildAdminCookieOptions,
  clearAdminAuthCookies,
  setAdminAuthCookies,
  setAdminChallengeCookie,
} from './admin-auth.utils';
import { AdminChangePasswordDto } from './dto/admin-change-password.dto';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminMfaCodeDto } from './dto/admin-mfa-code.dto';

/**
 * The admin console's authentication surface, entirely separate from `/auth`.
 *
 * Tokens are only ever delivered as httpOnly cookies — unlike the end-user controller there
 * is no `AUTH_RETURN_TOKENS_IN_RESPONSE` escape hatch here, so an admin JWT can never end up
 * in a response body, a log, or a browser history entry.
 */
@ApiTags('admin-auth')
@Controller('admin/auth')
export class AdminAuthController {
  private readonly cookieOptions = buildAdminCookieOptions();

  constructor(private readonly adminAuthService: AdminAuthService) {}

  private auditContext(request: Request, admin?: AdminSessionUser): AdminAuditContext {
    return {
      adminUserId: admin?.id ?? null,
      adminEmail: admin?.email ?? null,
      adminFullName: admin?.fullName ?? null,
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }

  private readChallengeToken(request: Request) {
    const token = request.cookies?.[ADMIN_MFA_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('This sign-in attempt has expired. Start again.');
    }
    return token;
  }

  @Post('login')
  async login(@Body() dto: AdminLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    clearAdminAuthCookies(response, this.cookieOptions);
    const result = await this.adminAuthService.login(dto.email, dto.password, this.auditContext(request));

    if (result.type === 'mfa_challenge') {
      setAdminChallengeCookie(response, result.challenge.token, result.challenge.expiresAt, this.cookieOptions);
      return { authenticated: false, admin: null, mfaChallengeRequired: true, message: 'Enter the code from your authenticator app.' };
    }

    if (result.type === 'mfa_enrollment') {
      setAdminChallengeCookie(response, result.challenge.token, result.challenge.expiresAt, this.cookieOptions);
      return {
        authenticated: false,
        admin: null,
        mfaEnrollmentRequired: true,
        message: 'Set up two-factor authentication to finish signing in.',
      };
    }

    setAdminAuthCookies(response, result.tokens, this.cookieOptions);
    return {
      authenticated: true,
      admin: this.adminAuthService.toResponseUser(result.admin),
      mustChangePassword: result.admin.mustChangePassword,
    };
  }

  @Post('login/mfa')
  async verifyLoginMfa(@Body() dto: AdminMfaCodeDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const challengeToken = this.readChallengeToken(request);
    const result = await this.adminAuthService.verifyLoginMfa(challengeToken, dto.code, this.auditContext(request));

    response.clearCookie(ADMIN_MFA_COOKIE, this.cookieOptions);
    setAdminAuthCookies(response, result.tokens, this.cookieOptions);

    return {
      authenticated: true,
      admin: this.adminAuthService.toResponseUser(result.admin),
      mustChangePassword: result.admin.mustChangePassword,
    };
  }

  @Post('mfa/enroll')
  async beginMfaEnrollment(@Req() request: Request) {
    const challengeToken = this.readChallengeToken(request);
    const { secret, otpauthUrl } = await this.adminAuthService.beginMfaEnrollment(challengeToken);

    return { authenticated: false, admin: null, mfaSecret: secret, otpauthUrl };
  }

  @Post('mfa/confirm')
  async confirmMfaEnrollment(@Body() dto: AdminMfaCodeDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const challengeToken = this.readChallengeToken(request);
    const result = await this.adminAuthService.confirmMfaEnrollment(challengeToken, dto.code, this.auditContext(request));

    response.clearCookie(ADMIN_MFA_COOKIE, this.cookieOptions);
    setAdminAuthCookies(response, result.tokens, this.cookieOptions);

    return {
      authenticated: true,
      admin: this.adminAuthService.toResponseUser(result.admin),
      // Shown exactly once. They are hashed on the way into the database and cannot be
      // recovered afterwards.
      backupCodes: result.backupCodes,
      mustChangePassword: result.admin.mustChangePassword,
    };
  }

  @Post('refresh')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const refreshToken = request.cookies?.[ADMIN_REFRESH_COOKIE] as string | undefined;
    if (!refreshToken) {
      throw new UnauthorizedException('Admin session has expired.');
    }

    try {
      const result = await this.adminAuthService.refresh(refreshToken);
      setAdminAuthCookies(response, result.tokens, this.cookieOptions);
      return { authenticated: true, admin: this.adminAuthService.toResponseUser(result.admin) };
    } catch (error) {
      clearAdminAuthCookies(response, this.cookieOptions);
      throw error;
    }
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY))
  @Get('me')
  async me(@CurrentAdmin() admin: AdminSessionUser) {
    return { authenticated: true, admin: await this.adminAuthService.getSession(admin) };
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY))
  @Post('logout')
  async logout(@CurrentAdmin() admin: AdminSessionUser, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.adminAuthService.logout(admin, this.auditContext(request, admin));
    clearAdminAuthCookies(response, this.cookieOptions);
    return { authenticated: false, admin: null };
  }

  /**
   * Carries no permission requirement on purpose: changing your own password is not an
   * administrative action, and requiring a permission here would let a Super Admin create a
   * role that traps its holders — `mustChangePassword` set, but no way to clear it.
   */
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY))
  @Post('change-password')
  async changePassword(
    @CurrentAdmin() admin: AdminSessionUser,
    @Body() dto: AdminChangePasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.adminAuthService.changePassword(
      admin,
      dto.currentPassword,
      dto.newPassword,
      this.auditContext(request, admin),
    );

    setAdminAuthCookies(response, result.tokens, this.cookieOptions);
    return { authenticated: true, admin: this.adminAuthService.toResponseUser(result.admin) };
  }
}
