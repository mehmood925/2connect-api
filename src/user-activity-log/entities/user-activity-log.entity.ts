import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  Model,
  CreatedAt,
} from 'sequelize-typescript';
import { User } from 'src/user/entities/user.entity';
//import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'user_activity_logs',
  paranoid: false,
  timestamps: false,
})
export class UserActivityLog extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //  field: 'id',
  })
  declare id: string;

  //  @ApiProperty({ description: 'Foreign key to users.id' })
  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    //  field: 'user_id',
  })
  declare user_id: string;

  @BelongsTo(() => User)
  declare user: User;

  //  @ApiProperty({ description: 'Type of activity event' })
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
    //  field: 'event_type',
  })
  declare event_type: string;

  //  @ApiProperty({ description: 'Timestamp when the event occurred' })
  @Column({
    type: DataType.DATE,
    allowNull: false,
    //  field: 'event_time',
  })
  declare event_time: Date;

  //  @ApiProperty({ description: 'Additional event metadata', nullable: true })
  @Column({
    type: DataType.JSONB,
    allowNull: true,
    //  field: 'metadata',
  })
  declare metadata: Record<string, any>;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    type: DataType.DATE,
  })
  declare created_at: Date;
}
