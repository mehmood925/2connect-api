import { PartialType } from '@nestjs/swagger';
import { CreateOnBoardingDto } from './create-onboarding.dto';

export class UpdateOnBoardingDto extends PartialType(CreateOnBoardingDto) {}
