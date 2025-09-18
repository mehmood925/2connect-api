import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
  Model,
} from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src/user/entities/user.entity';

@Table({
  tableName: 'message_templates',
  paranoid: false,
  timestamps: true,
})
export class MessageTemplate extends Model {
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
    //    field: 'user_id',
    type: DataType.UUID,
    allowNull: false,
  })
  declare user_id: string;

  @BelongsTo(() => User)
  declare user: User;

  //  @ApiProperty()
  @Column({
    //    field: 'title',
    type: DataType.STRING,
    allowNull: false,
  })
  declare title: string;

  //  @ApiProperty()
  @Column({
    //    field: 'body',
    type: DataType.TEXT,
    allowNull: false,
  })
  declare body: string;

  //  @ApiProperty()
  @Column({
    //    field: 'is_active',
    type: DataType.BOOLEAN,
    defaultValue: true,
  })
  declare is_active: boolean;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    //    field: 'created_at',
    type: DataType.DATE,
  })
  declare created_at: Date;

  //  @ApiProperty()
  @UpdatedAt
  @Column({
    //    field: 'updated_at',
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
