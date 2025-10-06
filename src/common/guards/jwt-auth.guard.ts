import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';

@Injectable()
// Extends Passport's built-in JWT guard to customize error handling and cookie cleanup
export class JwtAuthGuard extends AuthGuard('jwt') {
  /**
   * Called by Passport after it tries to authenticate the request.
   * If `user` is present, auth succeeded and we return it.
   * If `err` or `!user`, we throw 401 with a clear message.
   *
   * @param err    Any error thrown by the underlying strategy
   * @param user   The deserialized user object set by the strategy (if successful)
   * @param info   Extra details from the strategy (e.g., TokenExpiredError)
   * @param context Nest execution context (to access req/res)
   */
  handleRequest(err: any, user: any, info: any, context: any) {
    // We only need `res` to clear the auth cookie on certain failures
    const res: Response = context.switchToHttp().getResponse();

    // If the strategy threw an error or couldn't attach a user → unauthorized
    if (err || !user) {
      // When JWT is expired, also clear the cookie so the client stops reusing it
      if (info?.name === 'TokenExpiredError') {
        // Cookie name must match where you set it (e.g., in login flow)
        res.clearCookie('access_token'); // httpOnly cookie holding the JWT
        throw new UnauthorizedException('Access token expired. Please log in again.');
      }

      // Any other invalid/missing token scenario
      throw new UnauthorizedException('Invalid or missing token');
    }

    // Success path: attach the user to request lifecycle
    return user;
  }
}
