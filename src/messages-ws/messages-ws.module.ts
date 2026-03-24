import { Module } from '@nestjs/common';
import { MessagesWsGateway } from './messages-ws.gateway';
import { AuthModule } from '../auth/auth.module';

@Module({
  providers: [MessagesWsGateway],
  imports: [AuthModule],
  exports: [MessagesWsGateway]
})
export class MessagesWsModule {}
