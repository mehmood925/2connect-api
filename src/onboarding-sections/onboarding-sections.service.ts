import { Injectable } from '@nestjs/common';
import { CreateOnboardingSectionDto } from './dto/create-onboarding-section.dto';
import { UpdateOnboardingSectionDto } from './dto/update-onboarding-section.dto';

@Injectable()
export class OnboardingSectionsService {
  create(createOnboardingSectionDto: CreateOnboardingSectionDto) {
    return 'This action adds a new onboardingSection';
  }

  findAll() {
    return `This action returns all onboardingSections`;
  }

  findOne(id: number) {
    return `This action returns a #${id} onboardingSection`;
  }

  update(id: number, updateOnboardingSectionDto: UpdateOnboardingSectionDto) {
    return `This action updates a #${id} onboardingSection`;
  }

  remove(id: number) {
    return `This action removes a #${id} onboardingSection`;
  }
}
