import { Injectable } from '@nestjs/common';
import { CreateMatchBatchDto } from './dto/create-match-batch.dto';
import { UpdateMatchBatchDto } from './dto/update-match-batch.dto';

@Injectable()
export class MatchBatchesService {
  create(createMatchBatchDto: CreateMatchBatchDto) {
    return 'This action adds a new matchBatch';
  }

  findAll() {
    return `This action returns all matchBatches`;
  }

  findOne(id: number) {
    return `This action returns a #${id} matchBatch`;
  }

  update(id: number, updateMatchBatchDto: UpdateMatchBatchDto) {
    return `This action updates a #${id} matchBatch`;
  }

  remove(id: number) {
    return `This action removes a #${id} matchBatch`;
  }
}
