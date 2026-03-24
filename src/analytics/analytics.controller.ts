import { Controller, Get, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { AuthGuard } from '@nestjs/passport';
import { UserRoleGuard } from '../auth/guards/user-role.guard';
import { Auth } from '../auth/decorators/auth.decorator';
import { ValidRoles } from '../auth/interfaces';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Admin Stats')
@Controller('admin-stats')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Auth(ValidRoles.admin, ValidRoles.superUser)
  getDashboardStats() {
    return this.analyticsService.getDashboardStats();
  }

  @Get('inventory')
  @Auth(ValidRoles.admin, ValidRoles.superUser)
  getInventoryReport() {
    return this.analyticsService.getInventoryReport();
  }

  @Get('notifications')
  @Auth(ValidRoles.admin, ValidRoles.superUser)
  getNotifications() {
    return this.analyticsService.getNotifications();
  }
}
