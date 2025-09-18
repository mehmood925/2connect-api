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
//import { ApiProperty } from '@nestjs/swagger';
import { User } from 'src/user/entities/user.entity';
import { OnboardingQuestion } from 'src/onboarding-questions/entities/onboarding-question.entity';

@Table({
  tableName: 'user_onboarding_answers',
  paranoid: false,
  timestamps: true,
})
export class UserOnboardingAnswer extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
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

  //  @ApiProperty({ description: 'Foreign key to onboarding question id' })
  @ForeignKey(() => OnboardingQuestion)
  @Column({
    type: DataType.UUID,
    allowNull: false,
    //    field: 'question_id',
  })
  declare question_id: string;

  @BelongsTo(() => OnboardingQuestion)
  declare onboarding_question: OnboardingQuestion;

  //  @ApiProperty({ description: 'Answer data in JSON format' })
  @Column({
    type: DataType.JSONB,
    allowNull: false,
    //    field: 'answer',
  })
  declare answer: Record<string, any>;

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
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
