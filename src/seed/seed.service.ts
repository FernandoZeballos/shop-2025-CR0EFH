import { Injectable } from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { ProductsService } from './../products/products.service';
import { initialData } from './data/seed-data';
import { User } from '../auth/entities/user.entity';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class SeedService {
  constructor(
    private readonly productsService: ProductsService,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly dataSource: DataSource,

    private readonly settingsService: SettingsService,
  ) {}

  async runSeed() {
    await this.deleteTables();
    const adminUser = await this.insertUsers();

    await this.insertNewProducts(adminUser);

    await this.insertDefaultSettings();

    return 'SEED EXECUTED';
  }

  private async deleteTables() {
    try {
      // Robustly wipe all core tables bypassing structural fk constraints in Postgres
      await this.dataSource.query(`TRUNCATE TABLE products CASCADE;`);
      await this.dataSource.query(`TRUNCATE TABLE users CASCADE;`);
      await this.dataSource.query(`TRUNCATE TABLE settings CASCADE;`);
    } catch (e) {
      // Fallback to standard explicit deletions
      await this.productsService.deleteAllProducts();
      await this.userRepository
        .createQueryBuilder()
        .delete()
        .where({})
        .execute();
    }
  }

  private async insertUsers() {
    const seedUsers = initialData.users;

    const users: User[] = [];

    seedUsers.forEach((user) => {
      users.push(this.userRepository.create(user));
    });

    const dbUsers = await this.userRepository.save(seedUsers);

    return dbUsers[0];
  }

  private async insertNewProducts(user: User) {
    await this.productsService.deleteAllProducts();

    const products = initialData.products;

    const insertPromises = [];

    products.forEach((product) => {
      insertPromises.push(this.productsService.create(product, user));
    });

    await Promise.all(insertPromises);

    return true;
  }

  private async insertDefaultSettings() {
    await this.settingsService.update({
      storeName: 'Tienda de Mamá',
      storeDescription: 'Tu tienda de confianza con los mejores productos.',
      storePhone: '+54 11 1234-5678',
      storeAddress: 'Av. San Martín 1234, Buenos Aires',
      homeProductsLimit: '8',
    });
  }
}
