import { Module } from '@nestjs/common';
import { OnBoardingService } from './onboarding.service';
import { OnBoardingController } from './onboarding.controller';
import { SequelizeModule } from '@nestjs/sequelize';
import { OnboardingQuestion } from 'src/common/entities/onboarding-question.entity';
import { OnboardingSection } from 'src/common/entities/onboarding-section.entity';
import { UserOnboardingAnswer } from 'src/common/entities/user-onboarding-answer.entity';
import { User } from '../../common/entities/user.entity';
import { Role } from '../../common/entities/role.entity';
import { UserFcmToken } from '../../common/entities/user-fcm-token.entity';
import { S3Service } from '../../utils/s3.service';
import { UserService } from '../user/user.service';
import { NotificationService } from '../notifications/notification.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      OnboardingQuestion,
      OnboardingSection,
      UserOnboardingAnswer,
      Role,
      User,
      UserFcmToken,
    ]),
  ],
  controllers: [OnBoardingController],
  providers: [OnBoardingService, S3Service, UserService, NotificationService],
})
export class OnBoardingModule {}
