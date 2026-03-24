import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Setting } from './entities/setting.entity';
import { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settingRepository: Repository<Setting>,
  ) {}

  async findAll() {
    const settings = await this.settingRepository.find();

    // Convert array of {key, value} to an object
    return settings.reduce(
      (acc, curr) => {
        acc[curr.key] = curr.value;
        return acc;
      },
      {} as Record<string, string>,
    );
  }

  async update(updateSettingsDto: UpdateSettingsDto) {
    const updatePromises = Object.entries(updateSettingsDto).map(
      ([key, value]) => {
        if (value !== undefined) {
          return this.settingRepository.save({ key, value });
        }
      },
    );

    await Promise.all(updatePromises);
    return this.findAll();
  }
}
