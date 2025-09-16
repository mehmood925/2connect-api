import { Module } from '@nestjs/common';
import { OnBoardingQuestionsService } from './onboarding-questions.service';
import { OnBoardingQuestionsController } from './onboarding-questions.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingQuestion } from './entities/onboarding-question.entity';

@Module({
  imports: [SequelizeModule.forFeature([OnboardingQuestion])],
  controllers: [OnBoardingQuestionsController],
  providers: [OnBoardingQuestionsService],
})
export class OnBoardingQuestionsModule {}
