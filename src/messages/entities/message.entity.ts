import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  Model,
} from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';
import { AiConversation } from 'src/ai-conversations/entities/ai-conversation.entity';
import { User } from 'src/user/entities/user.entity';

@Table({
  tableName: 'messages',
  paranoid: false,
  timestamps: false,
})
export class Message extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty()
  @ForeignKey(() => AiConversation)
  @Column({
    //    field: 'conversation_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare conversation_id: string;

  @BelongsTo(() => AiConversation)
  declare conversation: AiConversation;

  //  @ApiProperty()
  @ForeignKey(() => User)
  @Column({
    //    field: 'sender_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare sender_id: string;

  @BelongsTo(() => User)
  declare sender: User;

  //  @ApiProperty()
  @Column({
    //    field: 'content',
    type: DataType.TEXT,
    allowNull: false,
  })
  declare content: string;

  //  @ApiProperty()
  @Column({
    //    field: 'metadata',
    type: DataType.JSONB,
    allowNull: true,
  })
  declare metadata: Record<string, any>;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    //  field: 'created_at',
    type: DataType.DATE,
  })
  declare created_at: Date;
}
