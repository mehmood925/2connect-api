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
import { User } from 'src/modules/user/entities/user.entity';
import { OnboardingSection } from 'src/modules/onboarding/entities/onboarding-section.entity';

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

  @ForeignKey(() => OnboardingSection)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare section_id: string;

  @BelongsTo(() => OnboardingSection)
  declare onboarding_section: OnboardingSection;

  @Column({
    type: DataType.JSONB,
    allowNull: false,
  })
  declare answer: Record<string, any>;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare objective: string;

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
