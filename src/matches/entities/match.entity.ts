import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  Model,
  UpdatedAt,
  CreatedAt,
  HasMany,
} from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';
import { MatchBatch } from 'src/match-batches/entities/match-batch.entity';
import { User } from 'src/user/entities/user.entity';
import { MatchStatusEnum } from 'src/common/enums';
import { AiConversation } from 'src/ai-conversations/entities/ai-conversation.entity';

@Table({
  tableName: 'matches',
  paranoid: false,
  timestamps: true,
})
export class Match extends Model {
  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    field: 'id',
  })
  declare id: string;

  @ApiProperty({ description: 'Foreign key to match batch id' })
  @ForeignKey(() => MatchBatch)
  @Column({
    field: 'batch_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare batch_id: string;

  @BelongsTo(() => MatchBatch)
  declare match_batch: MatchBatch;

  @ApiProperty({ description: 'Foreign key to user A id' })
  @ForeignKey(() => User)
  @Column({
    field: 'user_a_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_a_id: string;

  @BelongsTo(() => User, 'user_a_id')
  declare user_a: User;

  @ApiProperty({ description: 'Foreign key to user B id' })
  @ForeignKey(() => User)
  @Column({
    field: 'user_b_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_b_id: string;

  @BelongsTo(() => User, 'user_b_id')
  declare user_b: User;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_a_feedback',
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_a_feedback: string;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_b_feedback',
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_b_feedback: string;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_a_persona_compatibility_score',
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare user_a_persona_compatibility_score: number;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_b_persona_compatibility_score',
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare user_b_persona_compatibility_score: number;

  @ApiProperty({ enum: MatchStatusEnum, nullable: true })
  @Column({
    field: 'user_a_decision',
    type: DataType.ENUM(...Object.values(MatchStatusEnum)),
    allowNull: true,
  })
  declare user_a_decision: MatchStatusEnum;

  @ApiProperty({ enum: MatchStatusEnum, nullable: true })
  @Column({
    field: 'user_b_decision',
    type: DataType.ENUM(...Object.values(MatchStatusEnum)),
    allowNull: true,
  })
  declare user_b_decision: MatchStatusEnum;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_a_designation',
    type: DataType.STRING,
    allowNull: true,
  })
  declare user_a_designation: string;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_b_designation',
    type: DataType.STRING,
    allowNull: true,
  })
  declare user_b_designation: string;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_a_objective',
    type: DataType.STRING,
    allowNull: true,
  })
  declare user_a_objective: string;

  @ApiProperty({ nullable: true })
  @Column({
    field: 'user_b_objective',
    type: DataType.STRING,
    allowNull: true,
  })
  declare user_b_objective: string;

  @ApiProperty({ enum: MatchStatusEnum, nullable: true })
  @Column({
    field: 'ai_remarks_after_chat',
    type: DataType.ENUM(...Object.values(MatchStatusEnum)),
    allowNull: true,
  })
  declare ai_remarks_after_chat: MatchStatusEnum;

  @ApiProperty({ default: false })
  @Column({
    field: 'user_to_user_conversation',
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare user_to_user_conversation: boolean;

  @ApiProperty({ enum: MatchStatusEnum })
  @Column({
    field: 'status',
    type: DataType.ENUM(...Object.values(MatchStatusEnum)),
    defaultValue: MatchStatusEnum.PENDING,
  })
  declare status: MatchStatusEnum;

  @ApiProperty({ default: false })
  @Column({
    field: 'perfect_match',
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare perfect_match: boolean;

  @HasMany(() => AiConversation, {
    foreignKey: 'match_id',
    as: 'ai_conversations',
  })
  declare ai_conversations: AiConversation[];

  @ApiProperty()
  @CreatedAt
  @Column({ field: 'created_at', type: DataType.DATE })
  declare created_at: Date;

  @ApiProperty()
  @UpdatedAt
  @Column({ field: 'updated_at', type: DataType.DATE })
  declare updated_at: Date;
}
