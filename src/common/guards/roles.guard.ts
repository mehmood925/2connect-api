import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from 'src/common/decorators/roles.decorator';
import { RoleEnum } from 'src/common/enums';

@Injectable()
// Simple roles guard that reads roles from @Roles() and compares with request.user.role.title
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  /**
   * Runs before the route handler.
   * 1) Read required roles from metadata set by @Roles(...)
   * 2) If none required → allow
   * 3) Ensure user and user.role.title exist
   * 4) Check if user's role is included in required roles
   */
  canActivate(context: ExecutionContext): boolean {
    // Read roles defined on method or class (method has priority)
    const requiredRoles = this.reflector.getAllAndOverride<RoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no roles are required, only authentication is needed
    if (!requiredRoles) return true;

    // Access the user object set by an auth guard (e.g., JwtAuthGuard)
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // If user or role is missing, we cannot check permissions
    if (!user || !user.role?.title) {
      throw new ForbiddenException('User role not found.');
    }

    // True if user's role matches any of the required roles
    const hasRole = requiredRoles.includes(user.role.title);
    if (!hasRole) {
      // Include required roles to make debugging easier
      throw new ForbiddenException(`Access denied. Required roles: ${requiredRoles.join(', ')}`);
    }

    // All good
    return true;
  }
}
