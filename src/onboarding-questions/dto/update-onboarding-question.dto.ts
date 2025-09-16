import { PartialType } from '@nestjs/swagger';
import { CreateOnBoardingQuestionDto } from './create-onboarding-question.dto';

export class UpdateOnBoardingQuestionDto extends PartialType(CreateOnBoardingQuestionDto) {}
