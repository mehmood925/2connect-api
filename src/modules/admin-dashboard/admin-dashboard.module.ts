import { Module } from '@nestjs/common';
import { AdminAuthModule } from './auth/auth.module';
import { UserManagementModule } from './user-management/user-management.module';

/**
 * AdminDashboardModule
 * --------------------
 * Purpose:
 * - Container for admin/admin features.
 *
 * Summary:
 * - Imports AdminAuthModule for admin-only authentication endpoints.
 * - Imports UserManagementModule for admin user management endpoints.
 * - Future admin features (analytics, settings, etc.) can be added here.
 * - All child modules enforce role-based access control.
 */
@Module({
  imports: [AdminAuthModule, UserManagementModule],
  controllers: [],
  providers: [],
})
export class AdminDashboardModule {}

