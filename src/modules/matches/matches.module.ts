import { Module } from '@nestjs/common';
import { MatchesService } from './matches.service';
import { MatchesController } from './matches.controller';
import { Match } from 'src/modules/matches/entities/match.entity';
import { MatchBatch } from 'src/modules/matches/entities/match-batch.entity';
import { SequelizeModule } from '@nestjs/sequelize';

@Module({
  imports: [SequelizeModule.forFeature([MatchBatch, Match])],
  controllers: [MatchesController],
  providers: [MatchesService],
})
export class MatchesModule {}
