import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnBoardingQuestionsService } from './onboarding.service';
import { CreateOnBoardingDto } from './dto/create-onboarding.dto';
import { UpdateOnBoardingDto } from './dto/update-onboarding.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Onboarding Questions')
@Controller('on-boarding-questions')
export class OnBoardingQuestionsController {
  constructor(private readonly onBoardingQuestionsService: OnBoardingQuestionsService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createOnBoardingQuestionDto: CreateOnBoardingDto) {
    return this.onBoardingQuestionsService.create(createOnBoardingQuestionDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.onBoardingQuestionsService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.onBoardingQuestionsService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(
    @Param('id') id: string,
    @Body() updateOnBoardingQuestionDto: UpdateOnBoardingDto,
  ) {
    return this.onBoardingQuestionsService.update(+id, updateOnBoardingQuestionDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.onBoardingQuestionsService.remove(+id);
  }
}
