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
import { OnboardingQuestion } from 'src/onboarding-questions/entities/onboarding-question.entity';

@Table({
  tableName: 'user_onboarding_answers',
  paranoid: false,
  timestamps: true,
})
export class UserOnboardingAnswer extends Model {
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
  declare user_id: string;

  @BelongsTo(() => User)
  declare user: User;

  @ForeignKey(() => OnboardingQuestion)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare question_id: string;

  @BelongsTo(() => OnboardingQuestion)
  declare onboarding_question: OnboardingQuestion;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare answer: Record<string, any>;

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
