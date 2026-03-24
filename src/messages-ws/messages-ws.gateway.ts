import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';

@WebSocketGateway({ cors: { origin: '*' }, namespace: 'notifications' })
export class MessagesWsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() runtimeServer: Server;
  private readonly logger = new Logger('NotificationsGateway');

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    const token = client.handshake.headers.authentication as string;
    try {
      const payload = this.jwtService.verify(token);
      this.logger.log(`Admin conectado: ${payload.id}`);
      client.join('admins'); // Unimos al cliente a la sala de administradores
    } catch (e) {
      client.disconnect();
      return;
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Cliente desconectado: ${client.id}`);
  }

  // Método para emitir notificaciones desde otros servicios
  notifyAdmins(type: 'stock' | 'order' | 'info', message: string, data?: any) {
    this.runtimeServer.to('admins').emit('new-notification', {
      id: randomUUID(),
      type,
      title: this.getTitleByType(type),
      description: message,
      time: new Date().toISOString(),
      read: false,
      data
    });
  }

  private getTitleByType(type: string) {
    if (type === 'stock') return 'Alerta de Inventario';
    if (type === 'order') return 'Nuevo Pedido';
    return 'Notificación del Sistema';
  }
}
