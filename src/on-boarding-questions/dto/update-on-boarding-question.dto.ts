import { PartialType } from '@nestjs/swagger';
import { CreateOnBoardingQuestionDto } from './create-on-boarding-question.dto';

export class UpdateOnBoardingQuestionDto extends PartialType(CreateOnBoardingQuestionDto) {}
