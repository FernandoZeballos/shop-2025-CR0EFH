import { Module } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { AuthModule } from '../auth/auth.module';
import { ProductsModule } from '../products/products.module';

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  imports: [AuthModule, ProductsModule],
})
export class AnalyticsModule {}
