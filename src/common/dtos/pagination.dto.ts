import { ApiProperty } from '@nestjs/swagger';

import { Type } from 'class-transformer';
import { IsOptional, IsPositive, Min } from 'class-validator';

export class PaginationDto {
  @ApiProperty({
    default: 10,
    description: 'How many rows do you need',
  })
  @IsOptional()
  @IsPositive()
  @Type(() => Number) // enableImplicitConversions: true
  limit?: number;

  @ApiProperty({
    default: 0,
    description: 'How many rows do you want to skip',
  })
  @IsOptional()
  @Min(0)
  @Type(() => Number) // enableImplicitConversions: true
  offset?: number;

  @ApiProperty({
    default: '',
    description: 'Filter results by category',
    enum: ['ropa', 'cosmetica', 'regalos', 'impresiones', ''],
    example: 'ropa',
  })
  @IsOptional()
  category?: 'ropa' | 'cosmetica' | 'regalos' | 'impresiones' | '';

  @ApiProperty({
    required: false,
    description: 'Precio mínimo para filtrar resultados',
    example: 0,
  })
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  minPrice?: number;

  @ApiProperty({
    required: false,
    description: 'Precio máximo para filtrar resultados',
    example: 50,
  })
  @IsOptional()
  @Min(0)
  @Type(() => Number)
  maxPrice?: number;

  @ApiProperty({
    required: false,
    description: 'Filtrar resultados por unidades. Ejemplo: "kg,g,u"',
    isArray: false,
    example: 'kg,g,u',
  })
  @IsOptional()
  @Type(() => String)
  units?: string;

  @ApiProperty({
    required: false,
    description: 'Query para filtrar resultados',
    example: 'query',
  })
  @IsOptional()
  @Type(() => String)
  q?: string;

  @ApiProperty({
    required: false,
    description: 'Filtrar resultados por talles. Ejemplo: "S,M,L"',
    example: 'S,M',
  })
  @IsOptional()
  @Type(() => String)
  sizes?: string;

  @ApiProperty({
    required: false,
    description: 'Filtrar resultados por genero. Ejemplo: "men,women"',
    example: 'men',
  })
  @IsOptional()
  @Type(() => String)
  gender?: string;

  @ApiProperty({
    required: false,
    description: 'Filtrar resultados solo ofertas (true/false)',
    example: 'true',
  })
  @IsOptional()
  @Type(() => String)
  isOnOffer?: string;

  @ApiProperty({
    required: false,
    description: 'Filtrar resultados por nivel de stock (outOfStock, lowStock, inStock)',
    example: 'outOfStock',
  })
  @IsOptional()
  @Type(() => String)
  stockFilter?: string;
}
