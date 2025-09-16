import { Module } from '@nestjs/common';
import { OnboardingSectionsService } from './onboarding-sections.service';
import { OnboardingSectionsController } from './onboarding-sections.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingSection } from './entities/onboarding-section.entity';

@Module({
  imports: [SequelizeModule.forFeature([OnboardingSection])],
  controllers: [OnboardingSectionsController],
  providers: [OnboardingSectionsService],
})
export class OnboardingSectionsModule {}
