import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnBoardingQuestionsService } from './onboarding-questions.service';
import { CreateOnBoardingQuestionDto } from './dto/create-onboarding-question.dto';
import { UpdateOnBoardingQuestionDto } from './dto/update-onboarding-question.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Onboarding Questions')
@Controller('on-boarding-questions')
export class OnBoardingQuestionsController {
  constructor(private readonly onBoardingQuestionsService: OnBoardingQuestionsService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createOnBoardingQuestionDto: CreateOnBoardingQuestionDto) {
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
    @Body() updateOnBoardingQuestionDto: UpdateOnBoardingQuestionDto,
  ) {
    return this.onBoardingQuestionsService.update(+id, updateOnBoardingQuestionDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.onBoardingQuestionsService.remove(+id);
  }
}
