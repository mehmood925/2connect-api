import { Injectable, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';

@Injectable()
// Extends Passport JWT guard to add role checks via @Roles() and nicer errors
export class JwtRolesGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  /**
   * Step 1: Run the base JWT guard. If token is valid, then enforce roles.
   * Returning `true` lets the request continue; `false` blocks it.
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // First, verify JWT using the parent guard
    const canActivateJwt = await super.canActivate(context);
    if (!canActivateJwt) {
      return false;
    }

    // Read required roles from method/class metadata set by @Roles(...)
    const requiredRoles = this.reflector.getAllAndOverride<RoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no roles are required, only JWT is needed
    if (!requiredRoles) {
      return true;
    }

    // Grab the user attached by the JWT strategy
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // If user or role missing → fail the role check
    if (!user || !user.role) {
      return false;
    }

    // Allow if any one of the required roles matches the user's role
    return requiredRoles.some(role => user.role.name === role);
  }

  /**
   * Step 2: Customize error handling + cookie cleanup.
   * If token is expired → clear auth cookie and throw 401 with clear message.
   * If roles don't match → throw 403.
   */
  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const res: Response = context.switchToHttp().getResponse();

    // JWT errors or no user → unauthorized
    if (err || !user) {
      // Clear cookie on expiry to stop client from reusing it
      if (info?.name === 'TokenExpiredError') {
        res.clearCookie('access_token');
        throw new UnauthorizedException('Access token expired. Please log in again.');
      }

      throw new UnauthorizedException('Invalid or missing token');
    }

    // Also enforce roles here (defensive; canActivate already checks)
    const requiredRoles = this.reflector.getAllAndOverride<RoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If roles are required but user doesn't have one of them → forbidden
    if (requiredRoles && (!user.role || !requiredRoles.includes(user.role.name))) {
      // Use 403 instead of generic Error
      throw new ForbiddenException('Insufficient permissions');
    }

    // Success path
    return user;
  }
}
