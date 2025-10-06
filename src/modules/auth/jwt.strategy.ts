import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { User } from 'src/common/entities/user.entity';
import { Role } from 'src/common/entities/role.entity';

type JwtPayload = {
  sub: string;           // user id
  email?: string;        // optional, depends on your signer
  iat?: number;          // issued at
  exp?: number;          // expiration
  // aud?: string;       // optional: audience if you set it
  // iss?: string;       // optional: issuer if you set it
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService) {
    // Configure how to read JWT and how to verify it
    super({
      // Read token from either Authorization header (Bearer) or httpOnly cookie
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: any) => {
          const authHeader = req?.headers?.authorization;
          const cookieToken = req?.cookies?.access_token;

          // Prefer Bearer header for APIs/Native apps
          if (authHeader && authHeader.startsWith('Bearer ')) {
            // SECURITY: never log tokens in prod
            return authHeader.slice(7);
          }

          // Web flows can use httpOnly cookie
          if (cookieToken) return cookieToken;

          // No token → return null so Passport fails gracefully
          return null;
        },
      ]),
      ignoreExpiration: false, // reject expired tokens
      secretOrKey: configService.get<string>('JWT_SECRET'), // HMAC secret
      // Optional hardening (enable if you set them at sign-time):
      // issuer: configService.get<string>('JWT_ISSUER'),
      // audience: configService.get<string>('JWT_AUDIENCE'),
      // clockTolerance: 5, // seconds of leeway for clock skew
    });
  }

  /**
   * After JWT is verified, load the minimal user snapshot we attach to `req.user`.
   * Keep this lightweight (only the fields you need for guards/policies).
   */
  async validate(payload: JwtPayload) {
    // Fetch user + role; restrict columns for performance and safety
    const user = await User.findByPk(payload.sub, {
      include: [Role], // sequelize-typescript relation
      attributes: [
        'id',
        'email',
        'first_name',
        'last_name',
        'is_email_verified',
        'is_active',
        'deleted_at',
      ],
      raw: true,  // flat object
      nest: true, // keep included models nested (role.*)
    });

    // Block unknown users
    if (!user) throw new UnauthorizedException('User not found');

    // Block disabled/deactivated users
    if (!user.is_active) throw new UnauthorizedException('Account is not active');

    // Optional: block soft-deleted users
    // if (user.deleted_at) throw new UnauthorizedException('Account removed');

    // DO NOT return sensitive fields; this object becomes req.user
    return user;
  }
}
