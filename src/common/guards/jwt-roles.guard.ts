import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';

@Injectable()
export class JwtRolesGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const canActivateJwt = await super.canActivate(context);
    if (!canActivateJwt) {
      return false;
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.role) {
      return false;
    }

    return requiredRoles.some(role => user.role.name === role);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const res: Response = context.switchToHttp().getResponse();

    if (err || !user) {
      if (info?.name === 'TokenExpiredError') {
        res.clearCookie('access_token');
        throw new UnauthorizedException('Access token expired. Please log in again.');
      }

      throw new UnauthorizedException('Invalid or missing token');
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredRoles && (!user.role || !requiredRoles.includes(user.role.name))) {
      throw new Error('Insufficient permissions');
    }

    return user;
  }
}
