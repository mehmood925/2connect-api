import { Module } from '@nestjs/common';
import { OnBoardingQuestionsService } from './onboarding.service';
import { OnBoardingQuestionsController } from './onboarding.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingQuestion } from './entities/onboarding-question.entity';
import { OnboardingSection } from './entities/onboarding-section.entity';
import { UserOnboardingAnswer } from './entities/user-onboarding-answer.entity';

@Module({
  imports: [SequelizeModule.forFeature([OnboardingQuestion, OnboardingSection, UserOnboardingAnswer])],
  controllers: [OnBoardingQuestionsController],
  providers: [OnBoardingQuestionsService],
})
export class OnBoardingQuestionsModule {}
