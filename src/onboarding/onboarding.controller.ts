import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnBoardingService } from './onboarding.service';
import { CreateOnBoardingDto } from './dto/create-onboarding.dto';
import { UpdateOnBoardingDto } from './dto/update-onboarding.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Onboarding')
@Controller('onboarding')
export class OnBoardingController {
  constructor(private readonly onBoardingService: OnBoardingService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createOnBoardingQuestionDto: CreateOnBoardingDto) {
    return this.onBoardingService.create(createOnBoardingQuestionDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.onBoardingService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.onBoardingService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(
    @Param('id') id: string,
    @Body() updateOnBoardingQuestionDto: UpdateOnBoardingDto,
  ) {
    return this.onBoardingService.update(+id, updateOnBoardingQuestionDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.onBoardingService.remove(+id);
  }
}
