import { Body, Controller, Get, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { RequireTurnstile, TurnstileGuard } from '../../common/guards/turnstile.guard';
import { getEnvironment } from '../../config/environment';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CustomerAccessGuard, RequireCustomerAccess } from '../../common/guards/customer-access.guard';
import { AuthResponsePayload, AuthSessionUser } from './auth.types';
import { AuthService } from './auth.service';
import { UserEntity } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshSessionDto } from './dto/refresh-session.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { VerifyLoginDto } from './dto/verify-login.dto';
import { MfaVerifyDto } from './dto/mfa-verify.dto';
import { MfaDisableDto } from './dto/mfa-disable.dto';
import { VerifyLoginMfaDto } from './dto/verify-login-mfa.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ConfirmEmailChangeDto, RequestEmailChangeDto } from '../users/dto/change-email.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AUTH_LOGIN_VERIFICATION_COOKIE, AUTH_MFA_COOKIE, AUTH_REFRESH_COOKIE } from './auth.constants';
import { buildSessionCookieOptions, clearAuthCookies, setAuthCookies } from './auth.utils';
import { AuthSessionService } from './services/auth-session.service';
import { AuditService } from '../audit/audit.service';

@ApiTags('auth')
@ApiBearerAuth('access-token')
@Controller('auth')
export class AuthController {
  private readonly cookieOptions = buildSessionCookieOptions({
    secure: getEnvironment().cookieSecure,
    sameSite: (getEnvironment().cookieSameSite as 'strict' | 'lax' | 'none') ?? 'strict',
    domain: getEnvironment().jwtCookieDomain || undefined,
  });
  private readonly mfaCookieOptions = buildSessionCookieOptions({
    secure: getEnvironment().cookieSecure,
    sameSite: (getEnvironment().cookieSameSite as 'strict' | 'lax' | 'none') ?? 'strict',
    domain: getEnvironment().jwtCookieDomain || undefined,
  });

  constructor(
    private readonly authService: AuthService,
    private readonly authSessionService: AuthSessionService,
    private readonly auditService: AuditService,
  ) {}

  private formatResponse(payload: AuthResponsePayload) {
    const env = getEnvironment();
    if (env.authReturnTokensInResponse) {
      return payload;
    }

    const { tokens, ...rest } = payload;
    return rest;
  }

  private getRefreshToken(request: Request, dto: RefreshSessionDto) {
    return dto.refreshToken ?? (request.cookies?.[AUTH_REFRESH_COOKIE] as string | undefined);
  }

  private clearMfaChallengeCookie(response: Response) {
    response.clearCookie(AUTH_MFA_COOKIE, this.mfaCookieOptions);
  }

  private clearLoginVerificationCookie(response: Response) {
    response.clearCookie(AUTH_LOGIN_VERIFICATION_COOKIE, this.mfaCookieOptions);
  }

  private async setLoginVerificationCookie(response: Response, userId: string) {
    const challenge = await this.authSessionService.issueChallengeToken(userId, 'login_verification', '30m');
    response.cookie(AUTH_LOGIN_VERIFICATION_COOKIE, challenge.token, {
      ...this.mfaCookieOptions,
      maxAge: challenge.expiresAt.getTime() - Date.now(),
    });
  }

  @UseGuards(CustomerAccessGuard, TurnstileGuard)
  @RequireCustomerAccess(
    'customer_registration',
    'New accounts are not open yet. Join the waitlist and we will let you know when they are.',
  )
  @RequireTurnstile('register')
  @Post('register')
  register(@Body() dto: RegisterDto, @Req() request: Request) {
    return this.authService.register(dto, resolveClientIp(request) ?? undefined);
  }

  /**
   * `CustomerAccessGuard` is listed first deliberately: guards run in order, so when sign-in
   * is closed the request is refused before `LocalAuthGuard` verifies the password.
   */
  @UseGuards(CustomerAccessGuard, TurnstileGuard, LocalAuthGuard)
  @RequireCustomerAccess('customer_sign_in', 'Sign-in is not open yet. Join the waitlist to be notified at launch.')
  @RequireTurnstile('login')
  @Post('login')
  async login(@Req() request: Request, @Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    this.clearMfaChallengeCookie(response);
    this.clearLoginVerificationCookie(response);
    const result = await this.authService.login(request.user as UserEntity, dto, resolveClientIp(request) ?? undefined);

    if (result.mfaChallengeRequired) {
      const challenge = await this.authSessionService.issueChallengeToken(
        (request.user as UserEntity).id,
        'login_mfa',
        undefined,
        { rememberMe: dto.rememberMe },
      );
      response.cookie(AUTH_MFA_COOKIE, challenge.token, {
        ...this.mfaCookieOptions,
        maxAge: challenge.expiresAt.getTime() - Date.now(),
      });
    }

    if (result.loginChallengeRequired) {
      await this.setLoginVerificationCookie(response, (request.user as UserEntity).id);
    }

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
      const actor = request.user as UserEntity;
      await this.auditService.record({
        userId: actor.id,
        userEmail: actor.email,
        userName: actor.fullName,
        action: 'login',
        resourceType: 'auth',
        ipAddress: resolveClientIp(request),
        userAgent: request.headers['user-agent'] ?? null,
      });
    }

    return this.formatResponse(result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@CurrentUser() user: AuthSessionUser, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'logout',
      resourceType: 'auth',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
    const result = await this.authService.logout({
      id: user.id,
      sessionId: user.sessionId,
      tokenId: user.tokenId,
    });

    this.clearMfaChallengeCookie(response);
    this.clearLoginVerificationCookie(response);
    clearAuthCookies(response, this.cookieOptions);
    return this.formatResponse(result);
  }

  @Post('refresh')
  async refresh(
    @Body() dto: RefreshSessionDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = this.getRefreshToken(request, dto);
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required.');
    }

    const result = await this.authService.refresh(refreshToken);
    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
    }

    return this.formatResponse(result);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  /**
   * A fresh email-verification code. Unauthenticated, because the caller has no session
   * yet — so it is deliberately non-enumerating and shares the resend cooldown.
   */
  @Post('resend-verification')
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.formatResponse(await this.authService.resendEmailVerification(dto.email));
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: ChangePasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.changePassword(user.id, dto.currentPassword, dto.newPassword);

    // Changing the password revokes every session on the account, this one included, so
    // the browser that did it is handed the replacement rather than being signed out.
    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
    }

    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'password_changed',
      resourceType: 'auth',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
    return this.formatResponse(result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-email')
  async requestEmailChange(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: RequestEmailChangeDto,
    @Req() request: Request,
  ) {
    const result = await this.authService.requestEmailChange(user.id, dto.email, dto.password);
    await this.auditService.record({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      action: 'email_change_requested',
      resourceType: 'auth',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
      // The requested address is the point of the record: it is what somebody would need to
      // see if an account were taken over this way.
      metadata: { requestedEmail: dto.email.trim().toLowerCase() },
    });
    return this.formatResponse(result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-email/confirm')
  async confirmEmailChange(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: ConfirmEmailChangeDto,
    @Req() request: Request,
  ) {
    const result = await this.authService.confirmEmailChange(user.id, dto.code);
    await this.auditService.record({
      userId: user.id,
      // The address it moved *from*, so the trail reads in the order it happened.
      userEmail: user.email,
      userName: user.fullName,
      action: 'email_changed',
      resourceType: 'auth',
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
      metadata: { newEmail: result.user?.email ?? null },
    });
    return this.formatResponse(result);
  }

  @Post('verify-email')
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.verifyEmail(dto);

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
    }

    return this.formatResponse(result);
  }

  @Post('verify-login')
  async verifyLogin(@Body() dto: VerifyLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.verifyLoginChallenge(dto, resolveClientIp(request) ?? undefined);
    this.clearMfaChallengeCookie(response);
    this.clearLoginVerificationCookie(response);

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
      await this.auditService.record({
        userId: result.user?.id ?? null,
        userEmail: result.user?.email ?? null,
        userName: result.user?.fullName ?? null,
        action: 'login',
        resourceType: 'auth',
        ipAddress: resolveClientIp(request),
        userAgent: request.headers['user-agent'] ?? null,
      });
    }

    if (result.loginChallengeRequired) {
      await this.setLoginVerificationCookie(response, (request.user as UserEntity).id);
    }

    return this.formatResponse(result);
  }

  @Post('resend-login-code')
  async resendLoginCode(@Req() request: Request) {
    const challengeToken = request.cookies?.[AUTH_LOGIN_VERIFICATION_COOKIE] as string | undefined;
    if (!challengeToken) {
      throw new UnauthorizedException('Your sign-in verification session expired. Please sign in again.');
    }

    const challenge = await this.authSessionService.verifyChallengeToken(challengeToken, 'login_verification');
    return this.formatResponse(await this.authService.resendLoginVerificationChallenge(challenge.sub));
  }

  @Post('verify-login-mfa')
  async verifyLoginMfa(@Body() dto: VerifyLoginMfaDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const challengeToken = request.cookies?.[AUTH_MFA_COOKIE] as string | undefined;
    if (!challengeToken) {
      throw new UnauthorizedException('Your MFA sign-in session expired. Please sign in again.');
    }

    const challenge = await this.authSessionService.verifyChallengeToken(challengeToken, 'login_mfa');
    const result = await this.authService.verifyLoginMfaChallenge(
      challenge.sub,
      { ...dto, rememberMe: challenge.rememberMe },
      resolveClientIp(request) ?? undefined,
    );
    this.clearMfaChallengeCookie(response);

    if (result.loginChallengeRequired) {
      await this.setLoginVerificationCookie(response, challenge.sub);
    }

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: result.tokens.accessExpiresAt,
          refreshExpiresAt: result.tokens.refreshExpiresAt,
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
      await this.auditService.record({
        userId: result.user?.id ?? null,
        userEmail: result.user?.email ?? null,
        userName: result.user?.fullName ?? null,
        action: 'login',
        resourceType: 'auth',
        ipAddress: resolveClientIp(request),
        userAgent: request.headers['user-agent'] ?? null,
      });
    }

    return this.formatResponse(result);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthSessionUser) {
    return this.authService.me(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('mfa/setup')
  setupMfa(@CurrentUser() user: AuthSessionUser) {
    return this.authService.setupMfa(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('mfa/verify')
  verifyMfa(@CurrentUser() user: AuthSessionUser, @Body() dto: MfaVerifyDto) {
    return this.authService.verifyMfa(user.id, dto.code);
  }

  @UseGuards(JwtAuthGuard)
  @Post('mfa/disable')
  disableMfa(@CurrentUser() user: AuthSessionUser, @Body() dto: MfaDisableDto) {
    return this.authService.disableMfa({ id: user.id }, dto);
  }
}
