import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { User } from 'src/modules/user/entities/user.entity';
import { Role } from 'src/modules/user/entities/role.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        req => {
          const cookieToken = req?.cookies?.access_token;
          const authHeader = req?.headers?.authorization;

          console.log('JwtStrategy → Extracting token', req.cookies, req.headers);

          if (authHeader && authHeader.startsWith('Bearer ')) {
            console.log('→ Token from Authorization header', authHeader.slice(7));
            return authHeader.slice(7);
          }

          if (cookieToken) {
            console.log('→ Token from cookie', cookieToken);
            return cookieToken;
          }

          console.log('→ No token found');
          return null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    const user = await User.findByPk(payload.sub, {
      include: [Role],
      attributes: [
        'id',
        'email',
        'first_name',
        'last_name',
        'is_email_verified',
        'is_active',
        'deleted_at',
      ],
      raw: true,
      nest: true,
    });

    if (!user) throw new UnauthorizedException('User not found');

    const isActive = user.is_active;
    if (!isActive) throw new UnauthorizedException('Account is not active');

    console.log('JwtStrategy → Validated user role:', user.role?.title);

    return user;
  }
}
