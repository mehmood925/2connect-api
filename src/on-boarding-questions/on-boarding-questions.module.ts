import { Module } from '@nestjs/common';
import { OnBoardingQuestionsService } from './on-boarding-questions.service';
import { OnBoardingQuestionsController } from './on-boarding-questions.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingQuestion } from './entities/on-boarding-question.entity';

@Module({
  imports: [SequelizeModule.forFeature([OnboardingQuestion])],
  controllers: [OnBoardingQuestionsController],
  providers: [OnBoardingQuestionsService],
})
export class OnBoardingQuestionsModule {}
