import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InventoryService, ResolvedItem } from './inventory.service';
import { Auth } from '../auth/decorators';
import { ValidRoles } from '../auth/interfaces';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Inventory')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('scan-invoice')
  @Auth(ValidRoles.admin, ValidRoles.superUser)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 1024 * 1024 * 50 }, // 50MB
    }),
  )
  async scanInvoice(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    try {
      const result = await this.inventoryService.scanInvoiceWithGemini(file);
      return result;
    } catch (error) {
      throw new BadRequestException(error.message || 'Failed to scan invoice');
    }
  }

  @Post('commit-invoice')
  @Auth(ValidRoles.admin, ValidRoles.superUser)
  async commitInvoice(@Body() payload: any) {
    // Expected to receive the payload from frontend to save products inside a transaction
    return this.inventoryService.commitInvoice(payload);
  }
}
