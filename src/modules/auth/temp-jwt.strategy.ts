// strategies/temp-jwt.strategy.ts
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Shape of the short-lived reset token payload
type TempJwtPayload = {
  sub: string;              // user id
  kind: 'reset_password';   // ensure this strategy only accepts reset tokens
  iat?: number;             // issued at
  exp?: number;             // expiration
  // Optional if you set them when signing:
  // iss?: string;
  // aud?: string;
};

@Injectable()
export class TempJwtStrategy extends PassportStrategy(Strategy, 'temp-jwt') {
  constructor(private readonly config: ConfigService) {
    // Configure how to read and verify the temporary JWT
    super({
      // Only accept from Authorization header (Bearer <token>)
      // This avoids mixing with the normal auth cookie
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false, // reject expired tokens
      secretOrKey: config.get<string>('TEMP_JWT_SECRET'), // separate secret for temp tokens
      issuer: config.get<string>('TEMP_JWT_ISS'),         // optional hardening if set at sign-time
      audience: config.get<string>('TEMP_JWT_AUD'),       // optional hardening if set at sign-time
      // clockTolerance: 5, // seconds of leeway for small clock skew (optional)
    });
  }

  /**
   * Runs after token signature and exp checks pass.
   * We keep the attached `req.user` minimal since this is a short-lived flow.
   */
  async validate(payload: TempJwtPayload) {
    // Accept only tokens explicitly minted for password reset
    if (payload?.kind !== 'reset_password') {
      throw new UnauthorizedException('Invalid token kind');
    }

    // You can also enforce presence of iss/aud here if you sign them:
    // if (payload.iss !== this.config.get('TEMP_JWT_ISS')) throw new UnauthorizedException();
    // if (payload.aud !== this.config.get('TEMP_JWT_AUD')) throw new UnauthorizedException();

    // Return what you need downstream. Keep it tiny.
    return { id: payload.sub };
  }
}
