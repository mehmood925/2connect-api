import { Injectable } from '@nestjs/common';
import { CreateOnBoardingDto } from './dto/create-onboarding.dto';
import { UpdateOnBoardingDto } from './dto/update-onboarding.dto';

@Injectable()
export class OnBoardingQuestionsService {
  create(createOnBoardingQuestionDto: CreateOnBoardingDto) {
    return 'This action adds a new onBoardingQuestion';
  }

  findAll() {
    return `This action returns all onBoardingQuestions`;
  }

  findOne(id: number) {
    return `This action returns a #${id} onBoardingQuestion`;
  }

  update(id: number, updateOnBoardingQuestionDto: UpdateOnBoardingDto) {
    return `This action updates a #${id} onBoardingQuestion`;
  }

  remove(id: number) {
    return `This action removes a #${id} onBoardingQuestion`;
  }
}
