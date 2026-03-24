import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, DataSource, LessThanOrEqual, MoreThanOrEqual, IsNull, Not } from 'typeorm';
import { Offer, OfferType } from './entities/offer.entity';
import { Product } from '../products/entities/product.entity';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';

export interface MappedProduct {
  id: string;
  title: string;
  price: number;
  category: string;
  images: string[];
  discountPercentage: number;
}

export interface MappedOffer extends Omit<Offer, 'products' | 'exclusiveProduct'> {
  products: MappedProduct[];
  exclusiveProduct: MappedProduct | null;
  active?: boolean;
}

@Injectable()
export class OffersService {
  constructor(
    @InjectRepository(Offer)
    private readonly offerRepository: Repository<Offer>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly dataSource: DataSource,
  ) {}

  private mapOffer(offer: Offer): MappedOffer {
    const mapProduct = (p: Product): MappedProduct => ({
      id: p.id,
      title: p.title,
      price: p.price,
      category: p.category,
      images: p.images?.map((img) => img.url) || [],
      discountPercentage: p.discountPercentage || 0,
    });

    return {
      ...offer,
      active: offer.isActive,
      products: offer.products?.map(mapProduct) || [],
      exclusiveProduct: offer.exclusiveProduct
        ? mapProduct(offer.exclusiveProduct)
        : null,
      isFeatured: offer.isFeatured,
    };
  }

  async create(createOfferDto: CreateOfferDto): Promise<MappedOffer> {
    const { productIds = [], exclusiveProductId, offerType, isFeatured, ...rest } =
      createOfferDto;
    
    const [products, exclusiveProduct] = await Promise.all([
      this.findProductsByIds(productIds),
      this.findExclusiveProduct(exclusiveProductId),
    ]);

    const offer = this.offerRepository.create({
      ...rest,
      isFeatured: isFeatured || false,
      offerType: (offerType as OfferType) ?? 'discount',
      products,
      exclusiveProduct,
    });

    const savedOffer = await this.offerRepository.save(offer);

    await this.recalculateProductsOfferStatus([...productIds, ...(exclusiveProductId ? [exclusiveProductId] : [])]);

    return this.mapOffer(savedOffer);
  }

  async findAll(): Promise<MappedOffer[]> {
    const offers = await this.offerRepository.find({
      relations: [
        'products',
        'products.images',
        'exclusiveProduct',
        'exclusiveProduct.images',
      ],
      order: { createdAt: 'DESC' },
    });
    return offers.map((offer) => this.mapOffer(offer));
  }

  async findActiveOffers(): Promise<MappedOffer[]> {
    const now = new Date();
    
    const offers = await this.offerRepository.find({
      where: [
        { isActive: true, startDate: LessThanOrEqual(now), endDate: MoreThanOrEqual(now) },
        { isActive: true, startDate: IsNull(), endDate: MoreThanOrEqual(now) },
        { isActive: true, startDate: LessThanOrEqual(now), endDate: IsNull() },
        { isActive: true, startDate: IsNull(), endDate: IsNull() }
      ],
      relations: [
        'products',
        'products.images',
        'exclusiveProduct',
        'exclusiveProduct.images',
      ],
      order: { createdAt: 'DESC' },
    });
    return offers.map((offer) => this.mapOffer(offer));
  }

  async findFeaturedOffer(): Promise<MappedOffer[]> {
    const activeOffers = await this.findActiveOffers();
    const featured = activeOffers.filter(o => o.isFeatured);
    return featured;
  }

  async findOne(id: string): Promise<MappedOffer> {
    const offer = await this.offerRepository.findOne({
      where: { id },
      relations: [
        'products',
        'products.images',
        'exclusiveProduct',
        'exclusiveProduct.images',
      ],
    });
    if (!offer) throw new NotFoundException(`Offer ${id} not found`);
    return this.mapOffer(offer);
  }

  async update(id: string, updateOfferDto: UpdateOfferDto): Promise<MappedOffer> {
    const currentOffer = await this.offerRepository.findOne({
      where: { id },
      relations: ['products', 'exclusiveProduct'],
    });
    if (!currentOffer) throw new NotFoundException(`Offer ${id} not found`);

    const { productIds, exclusiveProductId, offerType, isFeatured, ...rest } = updateOfferDto;

    const oldIds = [
      ...currentOffer.products.map(p => p.id),
      ...(currentOffer.exclusiveProduct ? [currentOffer.exclusiveProduct.id] : [])
    ];

    if (productIds) currentOffer.products = await this.findProductsByIds(productIds);
    if (exclusiveProductId !== undefined) {
      currentOffer.exclusiveProduct = await this.findExclusiveProduct(exclusiveProductId);
    }

    Object.assign(currentOffer, {
      ...rest,
      ...(offerType ? { offerType: offerType as OfferType } : {}),
      ...(isFeatured !== undefined ? { isFeatured } : {}),
    });

    const savedOffer = await this.offerRepository.save(currentOffer);
    
    const newIds = [
      ...savedOffer.products.map(p => p.id),
      ...(savedOffer.exclusiveProduct ? [savedOffer.exclusiveProduct.id] : [])
    ];

    await this.recalculateProductsOfferStatus([...oldIds, ...newIds]);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const offer = await this.offerRepository.findOne({
      where: { id },
      relations: ['products', 'exclusiveProduct'],
    });
    if (!offer) throw new NotFoundException(`Offer ${id} not found`);

    const ids = [
      ...offer.products.map(p => p.id),
      ...(offer.exclusiveProduct ? [offer.exclusiveProduct.id] : [])
    ];

    await this.offerRepository.remove(offer);
    await this.recalculateProductsOfferStatus(ids);
  }

  async getActiveStatus(): Promise<{ isOffersEnabled: boolean }> {
    const activeOffers = await this.findActiveOffers();
    return { isOffersEnabled: activeOffers.length > 0 };
  }

  private async findProductsByIds(ids: string[]): Promise<Product[]> {
    if (!ids || ids.length === 0) return [];
    const products = await this.productRepository.findBy({ id: In(ids) });
    if (products.length !== ids.length) throw new BadRequestException('Invalid product IDs');
    return products;
  }

  private async findExclusiveProduct(id?: string): Promise<Product | undefined> {
    if (!id) return undefined;
    const product = await this.productRepository.findOneBy({ id });
    if (!product) throw new BadRequestException(`Exclusive product ${id} not found`);
    return product;
  }

  private async recalculateProductsOfferStatus(productIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(productIds)];
    if (uniqueIds.length === 0) return;

    const activeOffers = await this.findActiveOffers();

    for (const pid of uniqueIds) {
      let isOnOffer = false;
      let maxDiscount = 0;

      for (const offer of activeOffers) {
        const isInOffer = offer.products.some(p => p.id === pid) || offer.exclusiveProduct?.id === pid;
        
        if (isInOffer) {
          isOnOffer = true;
          if (offer.offerType === 'discount') {
            maxDiscount = Math.max(maxDiscount, offer.discountPercentage);
          }
        }
      }

      await this.productRepository.update({ id: pid }, { isOnOffer, discountPercentage: maxDiscount });
    }
  }
}
