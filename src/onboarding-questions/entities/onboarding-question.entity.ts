import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  Model,
  CreatedAt,
  UpdatedAt,
  HasMany,
} from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';
import { OnboardingSection } from 'src/onboarding-sections/entities/onboarding-section.entity';
import { UserOnboardingAnswer } from 'src/user-onboarding-answers/entities/user-onboarding-answer.entity';

@Table({
  tableName: 'onboarding_questions',
  paranoid: false,
  timestamps: true,
})
export class OnboardingQuestion extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty({ description: 'Foreign key to onboarding section id' })
  @ForeignKey(() => OnboardingSection)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    field: 'section_id',
  })
  declare section_id: string;

  @BelongsTo(() => OnboardingSection)
  declare onboarding_section: OnboardingSection;

  //  @ApiProperty({ description: 'Unique code identifier for the question' })
  @Column({
    type: DataType.STRING,
    allowNull: false,
    //    field: 'code',
  })
  declare code: string;

  //  @ApiProperty({ description: 'Question prompt text' })
  @Column({
    type: DataType.TEXT,
    allowNull: false,
    //    field: 'prompt',
  })
  declare prompt: string;

  //  @ApiProperty({ description: 'Question narration' })
  @Column({
    type: DataType.TEXT,
    allowNull: false,
    //    field: 'prompt',
  })
  declare narration: string;

  //  @ApiProperty({ description: 'Question description', nullable: true })
  @Column({
    type: DataType.TEXT,
    allowNull: true,
    //    field: 'description',
  })
  declare description: string;

  //  @ApiProperty({ description: 'Input type for the question' })
  @Column({
    type: DataType.STRING(30),
    allowNull: false,
    //    field: 'input_type',
  })
  declare input_type: string;

  //  @ApiProperty({ description: 'Available options for the question', nullable: true })
  @Column({
    type: DataType.JSONB,
    allowNull: true,
    //   field: 'options',
  })
  declare options: Record<string, any>;

  //  @ApiProperty({ description: 'Suggestion chips for the question', nullable: true })
  @Column({
    type: DataType.JSONB,
    allowNull: true,
    //    field: 'suggestion_chips',
  })
  declare suggestion_chips: Record<string, any>;

  //  @ApiProperty({ description: 'Whether the question can be resumed' })
  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
    //    field: 'is_required',
  })
  declare is_required: boolean;

  //  @ApiProperty({ description: 'Display order within the section' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    //    field: 'display_order',
  })
  declare display_order: number;

  //  @ApiProperty({ description: 'Whether the question is active' })
  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
    //    field: 'is_active',
  })
  declare is_active: boolean;

  //  @ApiProperty({ description: 'Whether the question has nested questions' })
  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
    //    field: 'has_nested_question',
  })
  declare has_nested_question: boolean;

  //  @ApiProperty({ description: 'Nested question data', nullable: true })
  @Column({
    type: DataType.JSONB,
    allowNull: true,
    //    field: 'nested_question',
  })
  declare nested_question: Record<string, any>;

  @HasMany(() => UserOnboardingAnswer, {
    foreignKey: 'question_id',
    as: 'user_answers',
  })
  declare user_answers: UserOnboardingAnswer[];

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
