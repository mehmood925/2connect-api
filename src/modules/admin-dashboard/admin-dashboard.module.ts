import { Module } from '@nestjs/common';
import { AdminAuthModule } from './auth/auth.module';

/**
 * AdminDashboardModule
 * --------------------
 * Purpose:
 * - Container for admin/super-admin features.
 *
 * Summary:
 * - Imports AdminAuthModule for admin-only endpoints.
 * - Future admin features (analytics, user management, etc.) can be added here.
 * - All child modules enforce role-based access control.
 */
@Module({
  imports: [AdminAuthModule],
  controllers: [],
  providers: [],
})
export class AdminDashboardModule {}

