import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { MatchesService } from 'src/modules/matches/matches.service';
import { MatchesController } from 'src/modules/matches/matches.controller';
import { Match } from 'src/common/entities/match.entity';
import { MatchBatch } from 'src/common/entities/match-batch.entity';

@Module({
  imports: [SequelizeModule.forFeature([MatchBatch, Match])],
  controllers: [MatchesController],
  providers: [MatchesService],
})
export class MatchesModule {}
