import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  Model,
} from 'sequelize-typescript';
import { User } from 'src/user/entities/user.entity';
// import { ApiProperty } from '@nestjs/swagger';
import { CodeTypeEnum } from 'src/common/enums';

@Table({
  tableName: 'verification_codes',
  paranoid: false,
  timestamps: false,
})
export class VerificationCode extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //  field: 'id',
  })
  declare id: string;

  //  @ApiProperty({ description: 'Foreign key to user id' })
  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    //    field: 'user_id',
  })
  declare user_id: string;

  @BelongsTo(() => User)
  declare user: User;

  //  @ApiProperty({ enum: CodeTypeEnum, description: 'Type of verification code' })
  @Column({
    type: DataType.ENUM(...Object.values(CodeTypeEnum)),
    allowNull: false,
    //  field: 'type',
  })
  declare type: CodeTypeEnum;

  //  @ApiProperty({ description: 'The verification code string' })
  @Column({
    type: DataType.STRING,
    allowNull: false,
    //    field: 'code',
  })
  declare code: string;

  //  @ApiProperty({ description: 'Expiration timestamp' })
  @Column({
    type: DataType.DATE,
    allowNull: false,
    //    field: 'expires_at',
  })
  declare expires_at: Date;

  //  @ApiProperty({ description: 'When the code was consumed/used', nullable: true })
  @Column({
    type: DataType.DATE,
    allowNull: true,
    //    field: 'consumed_at',
  })
  declare consumed_at: Date;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    type: DataType.DATE,
    allowNull: false,
  })
  declare created_at: Date;
}
