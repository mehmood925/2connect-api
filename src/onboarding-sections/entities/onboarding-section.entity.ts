import {
  Table,
  Column,
  DataType,
  Model,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';
import { OnboardingQuestion } from 'src/onboarding-questions/entities/onboarding-question.entity';

@Table({
  tableName: 'onboarding_sections',
  paranoid: false,
  timestamps: true,
})
export class OnboardingSection extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty({ description: 'Section title' })
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    //    field: 'title',
  })
  declare title: string;

  //  @ApiProperty({ description: 'Section code' })
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    //    field: 'code',
  })
  declare code: string;

  //  @ApiProperty({ description: 'Section description' })
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    //    field: 'code',
  })
  declare description: string;

  //  @ApiProperty({ description: 'Display order of the section' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    //    field: 'display_order',
  })
  declare display_order: number;

  //  @ApiProperty({ description: 'Whether the section is active' })
  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
    //    field: 'is_active',
  })
  declare is_active: boolean;

  @HasMany(() => OnboardingQuestion, {
    foreignKey: 'section_id',
    as: 'questions',
  })
  declare questions: OnboardingQuestion[];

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
