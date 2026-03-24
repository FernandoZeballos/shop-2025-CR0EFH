import {
  Injectable,
  InternalServerErrorException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface ScannedItem {
  scannedName: string;
  quantity: number;
  wholesaleCostUnit: number;
  wholesaleCostTotal: number;
  category: string;
  suggestedGender?: 'men' | 'women' | 'unisex' | 'kid_boy' | 'kid_girl';
  suggestedSizes?: string[];
}

export interface ResolvedItem extends ScannedItem {
  status: 'ENCONTRADO' | 'NUEVO';
  matchedProductId: string | null;
  matchedProductTitle: string | null;
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger('InventoryService');
  private genAI: GoogleGenerativeAI;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    private readonly dataSource: DataSource,
  ) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    } else {
      this.logger.warn('GEMINI_API_KEY no definida.');
    }
  }

  async scanInvoiceWithGemini(file: Express.Multer.File): Promise<ResolvedItem[]> {
    this.validateAIConfig();

    const modelName = 'gemini-2.5-flash'; 
    try {
      this.logger.log(`Iniciando Escaneo Inteligente Total con: ${modelName}`);
      const fileBase64 = file.buffer.toString('base64');
      const model = this.genAI.getGenerativeModel({ model: modelName });

      const prompt = `
        Analiza esta imagen de boleta comercial. Extrae los productos y clasifícalos con inteligencia.
        Devuelve EXCLUSIVAMENTE un array JSON puro.
        
        REGLAS DE CLASIFICACIÓN:
        - "ropa": Si es ropa, calzado o accesorios. Detecta talles (S, M, L, etc) y género si es posible.
        - "cosmetica": Cremas, perfumes, maquillaje.
        - "impresiones": Papelería, copias, cuadernos.
        - "regalos": Todo lo demás personalizado.

        ESQUEMA JSON:
        [{
          "scannedName": "nombre", 
          "quantity": 1, 
          "wholesaleCostUnit": 100, 
          "wholesaleCostTotal": 100, 
          "category": "ropa" | "cosmetica" | "regalos" | "impresiones",
          "suggestedGender": "unisex" | "men" | "women",
          "suggestedSizes": ["M", "L"]
        }]
      `;

      const result = await model.generateContent([
        { inlineData: { data: fileBase64, mimeType: file.mimetype } },
        prompt,
      ]);

      const responseText = result.response.text();
      return await this.resolveConflicts(this.parseAIResponse(responseText));
    } catch (error) {
      this.logger.error(`Fallo en IA:`, error.message);
      throw new BadRequestException(`Fallo en el Escáner: ${error.message}`);
    }
  }

  private validateAIConfig() {
    if (!this.genAI) throw new InternalServerErrorException('API Key de Gemini no configurada.');
  }

  private parseAIResponse(text: string): ScannedItem[] {
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('No se detectó el formato de lista.');
    return JSON.parse(match[0]);
  }

  private async resolveConflicts(scannedItems: ScannedItem[]): Promise<ResolvedItem[]> {
    const allProducts = await this.productRepository.find({ select: ['id', 'title', 'category'] });

    return scannedItems.map((item) => {
      const name = item.scannedName || 'Desconocido';
      const match = allProducts.find((p) => 
        p.title.toLowerCase().includes(name.toLowerCase()) ||
        name.toLowerCase().includes(p.title.toLowerCase())
      );

      return {
        ...item,
        scannedName: name,
        quantity: Number(item.quantity) || 0,
        wholesaleCostUnit: Number(item.wholesaleCostUnit) || 0,
        wholesaleCostTotal: Number(item.wholesaleCostTotal) || 0,
        category: match?.category || item.category || 'regalos',
        status: match ? 'ENCONTRADO' : 'NUEVO',
        matchedProductId: match?.id || null,
        matchedProductTitle: match?.title || null,
      };
    });
  }

  async commitInvoice(items: any[]) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      for (const item of items) {
        await this.processItem(queryRunner, item);
      }
      await queryRunner.commitTransaction();
      return { success: true, message: `Catálogo actualizado.` };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException('Fallo al guardar.');
    } finally {
      await queryRunner.release();
    }
  }

  private async processItem(queryRunner: any, item: any) {
    const title = item.title || item.scannedName;
    if (!title) return;

    if (item.action === 'CREATE_NEW' || !item.productId) {
      const product = queryRunner.manager.create(Product, {
        title: title,
        price: Number(item.retailPrice) || 0, 
        costPrice: Number(item.wholesaleCostUnit) || 0,
        stock: Number(item.quantity) || 0,
        category: item.category,
        units: item.units || ['u'],
        sizes: item.sizes || [],
        gender: item.gender || 'unisex',
        images: [],
        slug: title.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now(),
      });
      return queryRunner.manager.save(product);
    } 
    
    const product = await queryRunner.manager.findOne(Product, { where: { id: item.productId } });
    if (product) {
      product.price = Number(item.retailPrice) || product.price;
      product.stock += Number(item.quantity) || 0;
      product.costPrice = Number(item.wholesaleCostUnit) || product.costPrice;
      product.category = item.category || product.category;
      return queryRunner.manager.save(product);
    }
  }
}
