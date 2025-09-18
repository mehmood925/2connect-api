import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { MatchBatchesService } from './match-batches.service';
import { CreateMatchBatchDto } from './dto/create-match-batch.dto';
import { UpdateMatchBatchDto } from './dto/update-match-batch.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Match Batches')
@Controller('match-batches')
export class MatchBatchesController {
  constructor(private readonly matchBatchesService: MatchBatchesService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createMatchBatchDto: CreateMatchBatchDto) {
    return this.matchBatchesService.create(createMatchBatchDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.matchBatchesService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.matchBatchesService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateMatchBatchDto: UpdateMatchBatchDto) {
    return this.matchBatchesService.update(+id, updateMatchBatchDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.matchBatchesService.remove(+id);
  }
}
