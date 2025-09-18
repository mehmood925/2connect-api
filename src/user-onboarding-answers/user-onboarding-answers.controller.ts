import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UserOnBoardingAnswersService } from './user-onboarding-answers.service';
import { CreateUserOnBoardingAnswerDto } from './dto/create-user-onboarding-answer.dto';
import { UpdateUserOnBoardingAnswerDto } from './dto/update-user-onboarding-answer.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('User Onboarding Answers')
@Controller('user-on-boarding-answers')
export class UserOnBoardingAnswersController {
  constructor(private readonly userOnBoardingAnswersService: UserOnBoardingAnswersService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createUserOnBoardingAnswerDto: CreateUserOnBoardingAnswerDto) {
    return this.userOnBoardingAnswersService.create(createUserOnBoardingAnswerDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.userOnBoardingAnswersService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.userOnBoardingAnswersService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(
    @Param('id') id: string,
    @Body() updateUserOnBoardingAnswerDto: UpdateUserOnBoardingAnswerDto,
  ) {
    return this.userOnBoardingAnswersService.update(+id, updateUserOnBoardingAnswerDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.userOnBoardingAnswersService.remove(+id);
  }
}
