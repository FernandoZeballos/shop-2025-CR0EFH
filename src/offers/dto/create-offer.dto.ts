import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateOfferDto {
  @ApiProperty({ description: 'Offer title' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty({ description: 'Offer description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Discount percentage (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPercentage: number;

  @ApiProperty({ description: 'Whether the offer is active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ description: 'Type of offer' })
  @IsIn(['discount', 'volume', 'bundle'])
  @IsOptional()
  offerType?: string;

  @ApiProperty({ description: 'Quantity to buy for volume discount' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  buyQuantity?: number;

  @ApiProperty({ description: 'Quantity to pay for volume discount' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  payQuantity?: number;

  @ApiProperty({ description: 'Start date (ISO string)' })
  @IsDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty({ description: 'End date (ISO string)' })
  @IsDateString()
  @IsOptional()
  endDate?: string;

  @ApiProperty({ description: 'Array of product IDs to include' })
  @IsArray()
  @IsUUID('4', { each: true })
  productIds: string[];

  @ApiProperty({ description: 'Exclusive product ID (gift/bonus)' })
  @IsUUID('4')
  @IsOptional()
  exclusiveProductId?: string;

  @ApiProperty({ description: 'Show as hero offer in home page' })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;
}
