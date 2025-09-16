import { PartialType } from '@nestjs/swagger';
import { CreateUserOnBoardingAnswerDto } from './create-user-on-boarding-answer.dto';

export class UpdateUserOnBoardingAnswerDto extends PartialType(CreateUserOnBoardingAnswerDto) {}
