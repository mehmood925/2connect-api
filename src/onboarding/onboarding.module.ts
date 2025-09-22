import { Module } from '@nestjs/common';
import { OnBoardingService } from './onboarding.service';
import { OnBoardingController } from './onboarding.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingQuestion } from './entities/onboarding-question.entity';
import { OnboardingSection } from './entities/onboarding-section.entity';
import { UserOnboardingAnswer } from './entities/user-onboarding-answer.entity';
import { User } from '../user/entities/user.entity';
import { Role } from '../user/entities/role.entity';
import { S3Service } from '../utils/s3.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      OnboardingQuestion,
      OnboardingSection,
      UserOnboardingAnswer,
      Role,
      User,
    ]),
  ],
  controllers: [OnBoardingController],
  providers: [OnBoardingService, S3Service],
})
export class OnBoardingQuestionsModule {}
