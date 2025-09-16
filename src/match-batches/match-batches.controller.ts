import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { MatchBatchesService } from './match-batches.service';
import { CreateMatchBatchDto } from './dto/create-match-batch.dto';
import { UpdateMatchBatchDto } from './dto/update-match-batch.dto';

@Controller('match-batches')
export class MatchBatchesController {
  constructor(private readonly matchBatchesService: MatchBatchesService) {}

  @Post()
  create(@Body() createMatchBatchDto: CreateMatchBatchDto) {
    return this.matchBatchesService.create(createMatchBatchDto);
  }

  @Get()
  findAll() {
    return this.matchBatchesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.matchBatchesService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateMatchBatchDto: UpdateMatchBatchDto) {
    return this.matchBatchesService.update(+id, updateMatchBatchDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.matchBatchesService.remove(+id);
  }
}
