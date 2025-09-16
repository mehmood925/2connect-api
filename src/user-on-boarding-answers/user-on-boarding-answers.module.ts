import { Module } from '@nestjs/common';
import { UserOnBoardingAnswersService } from './user-on-boarding-answers.service';
import { UserOnBoardingAnswersController } from './user-on-boarding-answers.controller';
import { UserOnboardingAnswer } from './entities/user-on-boarding-answer.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([UserOnboardingAnswer])],
  controllers: [UserOnBoardingAnswersController],
  providers: [UserOnBoardingAnswersService],
})
export class UserOnBoardingAnswersModule {}
