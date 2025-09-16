import {
  Table,
  Column,
  DataType,
  HasMany,
  Model,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src//user/entities/user.entity';

@Table({
  tableName: 'roles',
  paranoid: false,
  timestamps: true,
})
export class Role extends Model {
  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    field: 'id',
  })
  declare id: string;

  @ApiProperty({ description: 'Unique role title' })
  @Column({
    type: DataType.STRING(100),
    unique: true,
    allowNull: false,
  })
  title: string;

  @HasMany(() => User)
  users: User[];

  @ApiProperty()
  @CreatedAt
  @Column({ field: 'created_at', type: DataType.DATE })
  declare created_at: Date;

  @ApiProperty()
  @UpdatedAt
  @Column({ field: 'updated_at', type: DataType.DATE })
  declare updated_at: Date;
}
