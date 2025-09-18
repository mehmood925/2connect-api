import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
  Model,
  HasMany,
} from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src/user/entities/user.entity';
import { Match } from 'src/matches/entities/match.entity';
import { ConversationStatusEnum } from 'src/common/enums';
import { Message } from 'src/messages/entities/message.entity';

@Table({
  tableName: 'ai_conversations',
  timestamps: true,
  paranoid: false,
})
export class AiConversation extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty()
  @ForeignKey(() => User)
  @Column({
    //    field: 'user_a_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_a_id: string;

  @BelongsTo(() => User, 'user_a_id')
  declare user_a: User;

  //  @ApiProperty()
  @ForeignKey(() => User)
  @Column({
    //    field: 'user_b_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_b_id: string;

  @BelongsTo(() => User, 'user_b_id')
  declare user_b: User;

  //  @ApiProperty()
  @Column({
    //    field: 'user_a_feedback',
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_a_feedback: string;

  //  @ApiProperty()
  @Column({
    //    field: 'user_b_feedback',
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_b_feedback: string;

  //  @ApiProperty()
  @ForeignKey(() => Match)
  @Column({
    //    field: 'match_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare match_id: string;

  @BelongsTo(() => Match)
  declare match: Match;

  //  @ApiProperty({ enum: ConversationStatusEnum })
  @Column({
    //    field: 'status',
    type: DataType.ENUM(...Object.values(ConversationStatusEnum)),
    allowNull: false,
  })
  declare status: ConversationStatusEnum;

  //  @ApiProperty()
  @Column({
    //    field: 'ai_chat_summary',
    type: DataType.JSONB,
    allowNull: true,
  })
  declare ai_chat_summary: Record<string, any>;

  //  @ApiProperty()
  @Column({
    //    field: 'ai_chat_metrics',
    type: DataType.JSONB,
    allowNull: true,
  })
  declare ai_chat_metrics: Record<string, any>;

  //  @ApiProperty()
  @Column({
    //    field: 'user_to_user_conversation',
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare user_to_user_conversation: boolean;

  @HasMany(() => Message, {
    foreignKey: 'conversation_id',
    as: 'messages',
  })
  declare messages: Message[];

  //  @ApiProperty()
  @CreatedAt
  @Column({
    //  field: 'created_at',
    type: DataType.DATE,
  })
  declare created_at: Date;

  //  @ApiProperty()
  @UpdatedAt
  @Column({
    //  field: 'updated_at',
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
