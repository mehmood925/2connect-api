import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UserOnBoardingAnswersService } from './user-on-boarding-answers.service';
import { CreateUserOnBoardingAnswerDto } from './dto/create-user-on-boarding-answer.dto';
import { UpdateUserOnBoardingAnswerDto } from './dto/update-user-on-boarding-answer.dto';

@Controller('user-on-boarding-answers')
export class UserOnBoardingAnswersController {
  constructor(private readonly userOnBoardingAnswersService: UserOnBoardingAnswersService) {}

  @Post()
  create(@Body() createUserOnBoardingAnswerDto: CreateUserOnBoardingAnswerDto) {
    return this.userOnBoardingAnswersService.create(createUserOnBoardingAnswerDto);
  }

  @Get()
  findAll() {
    return this.userOnBoardingAnswersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.userOnBoardingAnswersService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateUserOnBoardingAnswerDto: UpdateUserOnBoardingAnswerDto,
  ) {
    return this.userOnBoardingAnswersService.update(+id, updateUserOnBoardingAnswerDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.userOnBoardingAnswersService.remove(+id);
  }
}
