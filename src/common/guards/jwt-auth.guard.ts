import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any, info: any, context: any) {
    const res: Response = context.switchToHttp().getResponse();

    if (err || !user) {
      if (info?.name === 'TokenExpiredError') {
        res.clearCookie('access_token');
        throw new UnauthorizedException('Access token expired. Please log in again.');
      }

      throw new UnauthorizedException('Invalid or missing token');
    }

    return user;
  }
}
