import { PartialType } from '@nestjs/swagger';
import { CreateOnboardingSectionDto } from './create-onboarding-section.dto';

export class UpdateOnboardingSectionDto extends PartialType(CreateOnboardingSectionDto) {}
