// strategies/temp-jwt.strategy.ts
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TempJwtStrategy extends PassportStrategy(Strategy, 'temp-jwt') {
  constructor(private readonly config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), // Only from Authorization: Bearer
      ignoreExpiration: false,
      secretOrKey: config.get<string>('TEMP_JWT_SECRET'),
      issuer: config.get<string>('TEMP_JWT_ISS'),
      audience: config.get<string>('TEMP_JWT_AUD'),
    });
  }

  async validate(payload: any) {
    // must be a temp token for password reset
    if (payload?.kind !== 'reset_password') {
      throw new UnauthorizedException('Invalid token kind');
    }
    // we keep it minimal; just return sub as userId
    return { id: payload.sub };
  }
}
