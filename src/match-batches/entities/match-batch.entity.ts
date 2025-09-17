import { Table, Column, DataType, HasMany, CreatedAt, Model } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';
import { MatchBatchStatusEnum } from 'src/common/enums';
import { Match } from 'src/matches/entities/match.entity';

@Table({
  tableName: 'match_batches',
  paranoid: false,
  timestamps: false,
})
export class MatchBatch extends Model {
  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    field: 'id',
  })
  declare id: string;

  @ApiProperty({ description: 'Batch data in JSON format' })
  @Column({
    field: 'data',
    type: DataType.JSONB,
    allowNull: false,
  })
  declare data: Record<string, any>;

  @ApiProperty({ enum: MatchBatchStatusEnum, description: 'Status of the match batch' })
  @Column({
    field: 'status',
    type: DataType.ENUM(...Object.values(MatchBatchStatusEnum)),
    allowNull: false,
    defaultValue: MatchBatchStatusEnum.DRAFT,
  })
  declare status: MatchBatchStatusEnum;

  @ApiProperty({ description: 'Date for the match batch' })
  @Column({
    field: 'match_date',
    type: DataType.DATE,
    allowNull: false,
  })
  declare match_date: Date;

  @HasMany(() => Match, {
    foreignKey: 'batch_id',
    as: 'matches',
  })
  declare matches: Match[];

  @ApiProperty()
  @CreatedAt
  @Column({ field: 'created_at', type: DataType.DATE })
  declare created_at: Date;
}
