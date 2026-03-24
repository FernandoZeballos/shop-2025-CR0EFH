import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ArrayOverlap,
  Between,
  DataSource,
  FindOptionsWhere,
  ILike,
  In,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { existsSync, unlinkSync } from 'fs';
import { join } from 'path';

import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

import { validate as isUUID } from 'uuid';
import { ProductImage, Product } from './entities';
import { User } from '../auth/entities/user.entity';
import { MessagesWsGateway } from '../messages-ws/messages-ws.gateway';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger('ProductsService');

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,

    private readonly dataSource: DataSource,
    private readonly notificationsGateway: MessagesWsGateway,
  ) {}

  async create(createProductDto: CreateProductDto, user: User) {
    try {
      const { images = [], ...productDetails } = createProductDto;

      const product = this.productRepository.create({
        ...productDetails,
        images: images.map((image) =>
          this.productImageRepository.create({ url: image }),
        ),
        user,
      });

      await this.productRepository.save(product);

      return { ...product, images };
    } catch (error) {
      this.handleDBExceptions(error as Error & { code?: string; detail?: string });
    }
  }

  async findAll(paginationDto: PaginationDto) {
    const { limit = 10, offset = 0 } = paginationDto;
    const where = this.buildWhereConditions(paginationDto);

    const [products, totalProducts] = await Promise.all([
      this.productRepository.find({
        take: limit,
        skip: offset,
        relations: { images: true },
        order: { id: 'ASC' },
        where,
      }),
      this.productRepository.count({ where }),
    ]);

    return {
      count: totalProducts,
      pages: Math.ceil(totalProducts / limit),
      products: products.map((product) => ({
        ...product,
        images: product.images.map((img) => img.url),
      })),
    };
  }

  private buildWhereConditions(paginationDto: PaginationDto): FindOptionsWhere<Product> {
    const { category, minPrice, maxPrice, units, q: query, sizes, gender, isOnOffer, stockFilter } = paginationDto;

    const unitsArray = units?.toUpperCase().split(',');
    const sizesArray = sizes?.toUpperCase().split(',');
    const genderArray = gender?.toLowerCase().split(',');

    const where: FindOptionsWhere<Product> = {
      price: this.getPriceRange(minPrice, maxPrice),
      units: unitsArray ? ArrayOverlap(unitsArray) : undefined,
      sizes: sizesArray ? ArrayOverlap(sizesArray) : undefined,
      gender: genderArray && genderArray.length > 0 ? In(genderArray) : undefined,
      title: query ? ILike(`%${query}%`) : undefined,
    };

    if (category) where.category = category;
    if (isOnOffer === 'true') where.isOnOffer = true;
    if (isOnOffer === 'false') where.isOnOffer = false;

    if (stockFilter === 'outOfStock') where.stock = 0;
    if (stockFilter === 'lowStock') where.stock = Between(1, 5);
    if (stockFilter === 'inStock') where.stock = MoreThanOrEqual(6);

    return where;
  }

  private getPriceRange(minPrice?: number, maxPrice?: number) {
    if (minPrice !== undefined && maxPrice !== undefined) return Between(minPrice, maxPrice);
    if (minPrice !== undefined) return MoreThanOrEqual(minPrice);
    if (maxPrice !== undefined) return LessThanOrEqual(maxPrice);
    return undefined;
  }

  async findOne(term: string) {
    let product: Product | null;

    if (isUUID(term)) {
      product = await this.productRepository.findOne({
        where: { id: term },
        relations: { images: true },
      });
    } else {
      product = await this.productRepository
        .createQueryBuilder('prod')
        .where('UPPER(title) =:title or slug =:slug', {
          title: term.toUpperCase(),
          slug: term.toLowerCase(),
        })
        .leftJoinAndSelect('prod.images', 'prodImages')
        .getOne();
    }

    if (!product) throw new NotFoundException(`Product with ${term} not found`);
    return product;
  }

  async findOnePlain(term: string) {
    const { images = [], ...rest } = await this.findOne(term);
    return { ...rest, images: images.map((image) => image.url) };
  }

  async update(id: string, updateProductDto: UpdateProductDto, user: User) {
    const { images, ...toUpdate } = updateProductDto;
    const product = await this.productRepository.preload({ id, ...toUpdate });

    if (!product) throw new NotFoundException(`Product with id: ${id} not found`);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      if (images) {
        await this.removeOrphanedImageFiles(id, images);
        await queryRunner.manager.delete(ProductImage, { product: { id } });
        product.images = images.map((image) => this.productImageRepository.create({ url: image }));
      }

      product.user = user;
      await queryRunner.manager.save(product);
      await queryRunner.commitTransaction();

      return this.findOnePlain(id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.handleDBExceptions(error as Error);
    } finally {
      await queryRunner.release();
    }
  }

  private checkStockAlert(product: Product) {
    if (product.stock <= product.lowStockThreshold) {
      this.notificationsGateway.notifyAdmins(
        'stock', 
        `Alerta de stock: "${product.title}" solo tiene ${product.stock} unidades.`,
        { productId: product.id }
      );
    }
  }

  async remove(id: string) {
    try {
      const product = await this.findOne(id);

      // Borrar imágenes del disco antes de borrar de la DB
      if (product.images) {
        for (const img of product.images) {
          this.deleteImageFile(img.url);
        }
      }

      await this.productRepository.remove(product);
    } catch (error) {
      this.handleDBExceptions(error as Error & { code?: string; detail?: string });
    }
  }

  async deleteAllProducts() {
    const query = this.productRepository.createQueryBuilder('product');
    try {
      return await query.delete().where({}).execute();
    } catch (error) {
      this.handleDBExceptions(error as Error);
    }
  }

  private async removeOrphanedImageFiles(productId: string, imagesToKeep: string[]): Promise<void> {
    const currentImages = await this.productImageRepository.find({ where: { product: { id: productId } } });
    const orphanedImages = currentImages.filter((img) => !imagesToKeep.includes(img.url));
    for (const img of orphanedImages) {
      this.deleteImageFile(img.url);
    }
  }

  private deleteImageFile(filename: string): void {
    const filePath = join(__dirname, '../../static/products', filename);
    if (existsSync(filePath)) {
      try {
        unlinkSync(filePath);
      } catch (error) {
        this.logger.warn(`Could not delete image file: ${filename}`);
      }
    }
  }

  private handleDBExceptions(error: Error & { code?: string; detail?: string }) {
    if (error.code === '23505') throw new BadRequestException(error.detail);
    this.logger.error(error);
    throw new InternalServerErrorException('Unexpected error, check server logs');
  }
}
