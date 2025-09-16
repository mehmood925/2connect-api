import { Module } from '@nestjs/common';
import { MatchesService } from './matches.service';
import { MatchesController } from './matches.controller';
import { MatchBatch } from 'src/match-batches/entities/match-batch.entity';
import { SequelizeModule } from '@nestjs/sequelize';
import { Match } from './entities/match.entity';

@Module({
  imports: [SequelizeModule.forFeature([MatchBatch, Match])],
  controllers: [MatchesController],
  providers: [MatchesService],
})
export class MatchesModule {}
