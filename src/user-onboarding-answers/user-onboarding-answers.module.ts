import { Module } from '@nestjs/common';
import { UserOnBoardingAnswersService } from './user-onboarding-answers.service';
import { UserOnBoardingAnswersController } from './user-onboarding-answers.controller';
import { UserOnboardingAnswer } from './entities/user-onboarding-answer.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([UserOnboardingAnswer])],
  controllers: [UserOnBoardingAnswersController],
  providers: [UserOnBoardingAnswersService],
})
export class UserOnBoardingAnswersModule {}
