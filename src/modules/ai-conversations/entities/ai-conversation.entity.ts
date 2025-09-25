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
import { User } from 'src/modules/user/entities/user.entity';
import { Match } from 'src/modules/matches/entities/match.entity';
import { ConversationStatusEnum } from 'src/common/enums';
import { Message } from 'src/modules/ai-conversations/entities/message.entity';

@Table({
  tableName: 'ai_conversations',
  timestamps: true,
  paranoid: false,
})
export class AiConversation extends Model {
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_a_id: string;

  @BelongsTo(() => User, 'user_a_id')
  declare user_a: User;

  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_b_id: string;

  @BelongsTo(() => User, 'user_b_id')
  declare user_b: User;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_a_feedback: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare user_b_feedback: string;

  @ForeignKey(() => Match)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare match_id: string;

  @BelongsTo(() => Match)
  declare match: Match;

  @Column({
    type: DataType.ENUM(...Object.values(ConversationStatusEnum)),
    defaultValue: ConversationStatusEnum.OPEN,
    allowNull: false,
  })
  declare status: ConversationStatusEnum;

  @Column({
    type: DataType.JSONB,
    allowNull: true,
  })
  declare ai_chat_summary: Record<string, any>;

  @Column({
    type: DataType.JSONB,
    allowNull: true,
  })
  declare ai_chat_metrics: Record<string, any>;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare user_to_user_conversation: boolean;

  @HasMany(() => Message, {
    foreignKey: 'conversation_id',
    as: 'messages',
  })
  declare messages: Message[];

  @CreatedAt
  @Column({
    type: DataType.DATE,
  })
  declare created_at: Date;

  @UpdatedAt
  @Column({
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
