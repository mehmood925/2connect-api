import { Module } from '@nestjs/common';
import { MatchBatchesService } from './match-batches.service';
import { MatchBatchesController } from './match-batches.controller';
import { MatchBatch } from './entities/match-batch.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import { Match } from 'src/matches/entities/match.entity';

@Module({
  imports: [SequelizeModule.forFeature([MatchBatch, Match])],
  controllers: [MatchBatchesController],
  providers: [MatchBatchesService],
})
export class MatchBatchesModule {}
