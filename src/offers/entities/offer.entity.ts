import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
  JoinTable,
  ManyToOne,
} from 'typeorm';
import { Product } from '../../products/entities/product.entity';
export type OfferType = 'discount' | 'volume' | 'bundle';

@Entity('offers')
export class Offer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text')
  title: string;

  @Column('text', { nullable: true })
  description: string;

  @Column('float', { default: 0 })
  discountPercentage: number;

  @Column('boolean', { default: true })
  isActive: boolean;

  @Column('text', { default: 'discount' })
  offerType: OfferType;

  @Column({ type: 'timestamp', nullable: true })
  startDate: Date;

  @Column({ type: 'timestamp', nullable: true })
  endDate: Date;

  @Column('int', { nullable: true })
  buyQuantity: number;

  @Column('int', { nullable: true })
  payQuantity: number;

  @ManyToMany(() => Product, { eager: true })
  @JoinTable({ name: 'offer_products' })
  products: Product[];

  @ManyToOne(() => Product, { nullable: true, eager: true, onDelete: 'SET NULL' })
  exclusiveProduct: Product;

  @Column('boolean', { default: false })
  isFeatured: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
