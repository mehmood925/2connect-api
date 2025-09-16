import { Injectable } from '@nestjs/common';
import { CreateUserOnBoardingAnswerDto } from './dto/create-user-on-boarding-answer.dto';
import { UpdateUserOnBoardingAnswerDto } from './dto/update-user-on-boarding-answer.dto';

@Injectable()
export class UserOnBoardingAnswersService {
  create(createUserOnBoardingAnswerDto: CreateUserOnBoardingAnswerDto) {
    return 'This action adds a new userOnBoardingAnswer';
  }

  findAll() {
    return `This action returns all userOnBoardingAnswers`;
  }

  findOne(id: number) {
    return `This action returns a #${id} userOnBoardingAnswer`;
  }

  update(id: number, updateUserOnBoardingAnswerDto: UpdateUserOnBoardingAnswerDto) {
    return `This action updates a #${id} userOnBoardingAnswer`;
  }

  remove(id: number) {
    return `This action removes a #${id} userOnBoardingAnswer`;
  }
}
