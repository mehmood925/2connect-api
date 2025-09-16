import { PartialType } from '@nestjs/swagger';
import { CreateUserOnBoardingAnswerDto } from './create-user-onboarding-answer.dto';

export class UpdateUserOnBoardingAnswerDto extends PartialType(CreateUserOnBoardingAnswerDto) {}
