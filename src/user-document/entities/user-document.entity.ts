import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  Model,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { User } from 'src/user/entities/user.entity';
//import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'user_documents',
  paranoid: false,
  timestamps: true,
})
export class UserDocument extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty({ description: 'Foreign key to users.id' })
  @ForeignKey(() => User)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    //    field: 'user_id',
  })
  declare user_id: string;

  @BelongsTo(() => User)
  declare user: User;

  //  @ApiProperty({ description: 'Type of document' })
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
    //    field: 'type',
  })
  declare type: string;

  //  @ApiProperty({ description: 'URL to the document file' })
  @Column({
    type: DataType.TEXT,
    allowNull: false,
    //    field: 'url',
  })
  declare url: string;

  //  @ApiProperty({ description: 'Parsed document metadata', nullable: true })
  @Column({
    type: DataType.JSONB,
    allowNull: true,
    //    field: 'parsed_metadata',
  })
  declare parsed_metadata: Record<string, any>;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    type: DataType.DATE,
  })
  declare created_at: Date;

  //@ApiProperty()
  @UpdatedAt
  @Column({
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
