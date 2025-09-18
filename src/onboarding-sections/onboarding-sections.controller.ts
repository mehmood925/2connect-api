import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnboardingSectionsService } from './onboarding-sections.service';
import { CreateOnboardingSectionDto } from './dto/create-onboarding-section.dto';
import { UpdateOnboardingSectionDto } from './dto/update-onboarding-section.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Onboarding Sections')
@Controller('onboarding-sections')
export class OnboardingSectionsController {
  constructor(private readonly onboardingSectionsService: OnboardingSectionsService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createOnboardingSectionDto: CreateOnboardingSectionDto) {
    return this.onboardingSectionsService.create(createOnboardingSectionDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.onboardingSectionsService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.onboardingSectionsService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateOnboardingSectionDto: UpdateOnboardingSectionDto) {
    return this.onboardingSectionsService.update(+id, updateOnboardingSectionDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.onboardingSectionsService.remove(+id);
  }
}
