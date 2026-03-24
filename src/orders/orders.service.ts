import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { User } from '../auth/entities/user.entity';
import { Product } from '../products/entities/product.entity';
import { MessagesWsGateway } from '../messages-ws/messages-ws.gateway';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger('OrdersService');

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly notificationsGateway: MessagesWsGateway,
  ) {}

  async create(createOrderDto: CreateOrderDto, user: User) {
    try {
      if (!createOrderDto.items || createOrderDto.items.length === 0) {
        throw new BadRequestException('Order must contain at least one item');
      }

      const orderItems: OrderItem[] = [];
      let orderTotal = 0;
      
      // Mapear cantidades totales por producto para evitar venta en sobre-stock con talles distintos
      const productQuantities = new Map<string, number>();
      for (const item of createOrderDto.items) {
        productQuantities.set(item.productId, (productQuantities.get(item.productId) || 0) + item.quantity);
      }

      for (const item of createOrderDto.items) {
        const product = await this.productRepository.findOneBy({
          id: item.productId,
        });

        if (!product) {
          throw new NotFoundException(
            `El producto no existe (ID: ${item.productId})`,
          );
        }

        const requestedTotal = productQuantities.get(item.productId) || 0;
        if (product.stock < requestedTotal) {
          throw new BadRequestException(
            `No hay suficiente stock para el producto "${product.title}". Stock disponible: ${product.stock}`,
          );
        }

        const orderItem = this.orderItemRepository.create({
          quantity: item.quantity,
          priceAtPurchase: product.price,
          product: product,
        });

        orderItems.push(orderItem);
        orderTotal += product.price * item.quantity;
      }

      const order = this.orderRepository.create({
        user,
        items: orderItems,
        total: orderTotal,
        status: 'pendiente',
        paymentMethod: createOrderDto.paymentMethod || 'efectivo',
        shippingAddress: createOrderDto.shippingAddress,
        contactPhone: createOrderDto.contactPhone,
        customerName: createOrderDto.customerName,
        notes: createOrderDto.notes,
      });

      await this.orderRepository.save(order);

      // Descontar stock (opcional pero recomendado)
      for (const item of createOrderDto.items) {
        const product = await this.productRepository.findOneBy({
          id: item.productId,
        });
        if (product) {
          product.stock -= item.quantity;
          await this.productRepository.save(product);

          if (product.stock <= product.lowStockThreshold) {
            const isOutOfStock = product.stock <= 0;
            this.notificationsGateway.notifyAdmins(
              'stock',
              isOutOfStock 
                ? `Producto agotado: "${product.title}" se quedó sin stock.`
                : `Alerta de stock: "${product.title}" solo tiene ${product.stock} unidades.`,
              { productId: product.id }
            );
          }
        }
      }

      this.notificationsGateway.notifyAdmins(
        'order',
        `Nuevo pedido por $${orderTotal.toLocaleString()} recibido.`,
        { orderId: order.id }
      );

      return {
        id: order.id,
        total: order.total,
        status: order.status,
        createdAt: order.createdAt,
      };
    } catch (error) {
      this.handleDBExceptions(error);
    }
  }

  async findAll() {
    return this.orderRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findByUser(user: User) {
    return this.orderRepository.find({
      where: { user: { id: user.id } },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: User) {
    const order = await this.orderRepository.findOneBy({ id });

    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    // Si no es admin y la orden no es suya
    if (!user.roles.includes('admin') && order.user.id !== user.id) {
      throw new BadRequestException(
        'You do not have permission to view this order',
      );
    }

    return order;
  }

  async updateStatus(id: string, status: string) {
    const order = await this.orderRepository.findOneBy({ id });

    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    order.status = status;
    await this.orderRepository.save(order);

    return order;
  }

  async remove(id: string) {
    const order = await this.orderRepository.findOneBy({ id });

    if (!order) {
      throw new NotFoundException(`Order with id ${id} not found`);
    }

    await this.orderRepository.remove(order);
    return { ok: true, message: `Order ${id} removed` };
  }

  private handleDBExceptions(error: any) {
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException
    ) {
      throw error;
    }

    this.logger.error(error);
    throw new InternalServerErrorException(
      'Unexpected error, check server logs',
    );
  }
}
