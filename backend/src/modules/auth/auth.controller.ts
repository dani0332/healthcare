import { Body, Controller, Get, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { getEnvironment } from '../../config/environment';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthResponsePayload, AuthSessionUser } from './auth.types';
import { AuthService } from './auth.service';
import { UserEntity } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshSessionDto } from './dto/refresh-session.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { VerifyLoginDto } from './dto/verify-login.dto';
import { MfaVerifyDto } from './dto/mfa-verify.dto';
import { MfaDisableDto } from './dto/mfa-disable.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AUTH_REFRESH_COOKIE } from './auth.constants';
import { buildSessionCookieOptions, clearAuthCookies, setAuthCookies } from './auth.utils';

@ApiTags('auth')
@ApiBearerAuth('access-token')
@Controller('auth')
export class AuthController {
  private readonly cookieOptions = buildSessionCookieOptions({
    secure: getEnvironment().cookieSecure,
    sameSite: (getEnvironment().cookieSameSite as 'strict' | 'lax' | 'none') ?? 'strict',
    domain: getEnvironment().jwtCookieDomain || undefined,
  });

  constructor(private readonly authService: AuthService) {}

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

  @Post('register')
  register(@Body() dto: RegisterDto, @Req() request: Request) {
    return this.authService.register(dto, request.ip);
  }

  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(@Req() request: Request, @Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.login(request.user as UserEntity, dto, request.ip);

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
    }

    return this.formatResponse(result);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@CurrentUser() user: AuthSessionUser, @Res({ passthrough: true }) response: Response) {
    const result = await this.authService.logout({
      id: user.id,
      sessionId: user.sessionId,
      tokenId: user.tokenId,
    });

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
          accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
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

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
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
          accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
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
    const result = await this.authService.verifyLoginChallenge(dto, request.ip);

    if (result.tokens) {
      setAuthCookies(
        response,
        {
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          sessionId: '',
          accessTokenId: '',
          refreshTokenId: '',
        },
        this.cookieOptions,
      );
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
