import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { User } from '../../auth/entities';
import { OrderItem } from './order-item.entity';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text', {
    default: 'pendiente', // pendiente, completado, enviado, cancelado
  })
  status: string;

  @Column('float', {
    default: 0,
  })
  total: number;

  @Column('text', {
    default: 'efectivo',
  })
  paymentMethod: string;

  @Column('text', {
    nullable: true
  })
  shippingAddress: string;

  @Column('text', {
    nullable: true
  })
  contactPhone: string;

  @Column('text', {
    nullable: true
  })
  customerName: string;

  @Column('text', {
    nullable: true
  })
  notes: string;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(
    () => User,
    (user) => user.orders,
    { eager: true }, // always load user info
  )
  user: User;

  @OneToMany(
    () => OrderItem,
    (orderItem) => orderItem.order,
    { cascade: true, eager: true }, // Load items automatically and save them when saving order
  )
  items: OrderItem[];
}
