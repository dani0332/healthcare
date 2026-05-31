import { ConfigService } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';
import { assertAuthEnvironment, ConfigLike, getEnvironment } from './environment';

function readJwtKey(value: string) {
  if (!value) {
    return '';
  }

  if (value.includes('-----BEGIN')) {
    return value;
  }

  return Buffer.from(value, 'base64').toString('utf8');
}

function createJwtConfig(config: ConfigLike): JwtModuleOptions {
  assertAuthEnvironment(config);

  const env = getEnvironment();
  const privateKey = readJwtKey(config.get<string>('JWT_PRIVATE_KEY') ?? env.jwtPrivateKey);
  const publicKey = readJwtKey(config.get<string>('JWT_PUBLIC_KEY') ?? env.jwtPublicKey);

  return {
    privateKey,
    publicKey,
    signOptions: {
      algorithm: 'RS256',
      issuer: config.get<string>('JWT_ISSUER') ?? env.jwtIssuer,
      audience: config.get<string>('JWT_AUDIENCE') ?? env.jwtAudience,
    },
    verifyOptions: {
      algorithms: ['RS256'],
      issuer: config.get<string>('JWT_ISSUER') ?? env.jwtIssuer,
      audience: config.get<string>('JWT_AUDIENCE') ?? env.jwtAudience,
    },
  };
}

export const jwtConfig = () => ({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => createJwtConfig(config),
});
