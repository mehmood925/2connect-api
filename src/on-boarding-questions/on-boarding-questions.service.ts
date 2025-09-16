import { Injectable } from '@nestjs/common';
import { CreateOnBoardingQuestionDto } from './dto/create-on-boarding-question.dto';
import { UpdateOnBoardingQuestionDto } from './dto/update-on-boarding-question.dto';

@Injectable()
export class OnBoardingQuestionsService {
  create(createOnBoardingQuestionDto: CreateOnBoardingQuestionDto) {
    return 'This action adds a new onBoardingQuestion';
  }

  findAll() {
    return `This action returns all onBoardingQuestions`;
  }

  findOne(id: number) {
    return `This action returns a #${id} onBoardingQuestion`;
  }

  update(id: number, updateOnBoardingQuestionDto: UpdateOnBoardingQuestionDto) {
    return `This action updates a #${id} onBoardingQuestion`;
  }

  remove(id: number) {
    return `This action removes a #${id} onBoardingQuestion`;
  }
}
