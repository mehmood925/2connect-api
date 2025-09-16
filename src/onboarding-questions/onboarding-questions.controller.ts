import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { OnBoardingQuestionsService } from './onboarding-questions.service';
import { CreateOnBoardingQuestionDto } from './dto/create-onboarding-question.dto';
import { UpdateOnBoardingQuestionDto } from './dto/update-onboarding-question.dto';

@Controller('on-boarding-questions')
export class OnBoardingQuestionsController {
  constructor(private readonly onBoardingQuestionsService: OnBoardingQuestionsService) {}

  @Post()
  create(@Body() createOnBoardingQuestionDto: CreateOnBoardingQuestionDto) {
    return this.onBoardingQuestionsService.create(createOnBoardingQuestionDto);
  }

  @Get()
  findAll() {
    return this.onBoardingQuestionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.onBoardingQuestionsService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateOnBoardingQuestionDto: UpdateOnBoardingQuestionDto,
  ) {
    return this.onBoardingQuestionsService.update(+id, updateOnBoardingQuestionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.onBoardingQuestionsService.remove(+id);
  }
}
