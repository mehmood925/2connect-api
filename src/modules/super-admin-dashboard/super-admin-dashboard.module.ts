import { Module } from '@nestjs/common';
import { SuperAdminAuthModule } from './super-admin-auth/super-admin-auth.module';

/**
 * AdminDashboardModule
 * --------------------
 * Purpose:
 * - Container for admin/super-admin features.
 *
 * Summary:
 * - Imports SuperAdminAuthModule for super-admin-only endpoints.
 * - Future admin features (analytics, user management, etc.) can be added here.
 * - All child modules enforce role-based access control.
 */
@Module({
  imports: [SuperAdminAuthModule],
  controllers: [],
  providers: [],
})
export class SuperAdminDashboardModule { }

