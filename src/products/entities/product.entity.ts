import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

import { ProductImage } from './';
import { User } from '../../auth/entities/user.entity';

@Entity({ name: 'products' })
export class Product {
  @ApiProperty({
    example: 'cd533345-f1f3-48c9-a62e-7dc2da50c8f8',
    description: 'Product ID',
    uniqueItems: true,
  })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({
    example: 'T-Shirt Mirian',
    description: 'Product Title',
    uniqueItems: true,
  })
  @Column('text', {
    unique: true,
  })
  title: string;

  @ApiProperty({
    example: 0,
    description: 'Product price',
  })
  @Column('float', {
    default: 0,
  })
  price: number;

  @ApiProperty({
    example: 0,
    description: 'Supplier/Cost price',
  })
  @Column('float', {
    default: 0,
  })
  costPrice: number;

  @Column('timestamp', {
    nullable: true,
    default: () => 'CURRENT_TIMESTAMP',
  })
  lastCostUpdate: Date;

  @ApiProperty({
    example: 'Anim reprehenderit nulla in anim mollit minim irure commodo.',
    description: 'Product description',
    default: null,
  })
  @Column({
    type: 'text',
    nullable: true,
  })
  description: string;

  @ApiProperty({
    example: 't_shirt_mirian',
    description: 'Product SLUG - for SEO',
    uniqueItems: true,
  })
  @Column('text', {
    unique: true,
  })
  slug: string;

  @ApiProperty({
    example: 10,
    description: 'Product stock',
    default: 0,
  })
  @Column('int', {
    default: 0,
  })
  stock: number;

  @ApiProperty({
    example: ['kg', 'g', 'u'],
    description: 'Product units',
  })
  @Column('text', {
    array: true,
    default: [],
  })
  units: string[];

  @ApiProperty({
    example: 'almacen',
    description: 'Product category',
  })
  @Column('text', {
    default: '',
  })
  category: string;

  @ApiProperty()
  @Column('text', {
    array: true,
    default: [],
  })
  tags: string[];

  @ApiProperty({
    example: ['XS', 'S', 'M'],
    description: 'Product sizes',
  })
  @Column('text', {
    array: true,
    default: [],
  })
  sizes: string[];

  @ApiProperty({
    example: 'unisex',
    description: 'Product gender',
  })
  @Column('text', {
    default: 'unisex',
  })
  gender: string;

  @ApiProperty({
    example: 0,
    description: 'Product discount percentage (0-100)',
  })
  @Column('float', {
    default: 0,
  })
  discountPercentage: number;

  @ApiProperty({
    example: false,
    description: 'Whether the product is currently on offer',
  })
  @Column('boolean', {
    default: false,
  })
  isOnOffer: boolean;

  @ApiProperty({
    example: 5,
    description: 'Stock threshold for low-stock alerts',
  })
  @Column('int', {
    default: 5,
  })
  lowStockThreshold: number;

  // images
  @ApiProperty()
  @OneToMany(() => ProductImage, (productImage) => productImage.product, {
    cascade: true,
  })
  images?: ProductImage[];

  @ManyToOne(() => User, (user) => user.product)
  user: User;

  @BeforeInsert()
  checkSlugInsert() {
    if (!this.slug) {
      this.slug = this.title;
    }

    this.slug = this.slug
      .toLowerCase()
      .replaceAll(' ', '_')
      .replaceAll("'", '');
  }

  @BeforeUpdate()
  checkSlugUpdate() {
    this.slug = this.slug
      .toLowerCase()
      .replaceAll(' ', '_')
      .replaceAll("'", '');
  }
}
