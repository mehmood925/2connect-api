import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnboardingSectionsService } from './onboarding-sections.service';
import { CreateOnboardingSectionDto } from './dto/create-onboarding-section.dto';
import { UpdateOnboardingSectionDto } from './dto/update-onboarding-section.dto';

@Controller('onboarding-sections')
export class OnboardingSectionsController {
  constructor(private readonly onboardingSectionsService: OnboardingSectionsService) {}

  @Post()
  create(@Body() createOnboardingSectionDto: CreateOnboardingSectionDto) {
    return this.onboardingSectionsService.create(createOnboardingSectionDto);
  }

  @Get()
  findAll() {
    return this.onboardingSectionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.onboardingSectionsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateOnboardingSectionDto: UpdateOnboardingSectionDto) {
    return this.onboardingSectionsService.update(+id, updateOnboardingSectionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.onboardingSectionsService.remove(+id);
  }
}
