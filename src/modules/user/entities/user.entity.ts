import {
  Table,
  Column,
  DataType,
  ForeignKey,
  BelongsTo,
  HasMany,
  UpdatedAt,
  CreatedAt,
  Model,
  DeletedAt,
} from 'sequelize-typescript';
import { Exclude } from 'class-transformer';
import { Role } from 'src/modules/user/entities/role.entity';
import { GenderEnum, OnboardingStatusEnum, ProviderEnum } from 'src/common/enums';
import { Match } from 'src/modules/matches/entities/match.entity';
import { MessageTemplate } from 'src/modules/profile/entities/message-template.entity';
import { Message } from 'src/modules/ai-conversations/entities/message.entity';
import { AiConversation } from 'src/modules/ai-conversations/entities/ai-conversation.entity';
import { UserActivityLog } from 'src/modules/dashboard/entities/user-activity-log.entity';
import { UserDocument } from 'src/modules/profile/entities/user-document.entity';
import { UserOnboardingAnswer } from 'src/modules/onboarding/entities/user-onboarding-answer.entity';
import { VerificationCode } from 'src/modules/auth/entities/verification-code.entity';
import { UserFcmToken } from 'src/modules/user/entities/user-fcm-token.entity';

@Table({
  tableName: 'users',
  paranoid: true,
  timestamps: true,
  underscored: true,
})
@Exclude()
export class User extends Model {
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
  })
  declare id: string;

  @ForeignKey(() => Role)
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare role_id: string;

  @BelongsTo(() => Role)
  declare role: Role;

  @Column({
    type: DataType.ENUM(...Object.values(ProviderEnum)),
    allowNull: false,
    defaultValue: ProviderEnum.PASSWORD,
  })
  declare provider: ProviderEnum;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare first_name: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare last_name: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    unique: true,
  })
  declare email: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare password: string;

  @Column({
    type: DataType.ENUM(...Object.values(GenderEnum)),
    allowNull: true,
  })
  declare gender: GenderEnum;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare age: number;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare date_of_birth: Date;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: false,
  })
  declare is_email_verified: boolean;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
  })
  declare email_notifications: boolean;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare timezone: string;

  @Column({
    type: DataType.ENUM(...Object.values(OnboardingStatusEnum)),
    defaultValue: OnboardingStatusEnum.NOT_STARTED,
  })
  declare onboarding_status: OnboardingStatusEnum;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
  })
  declare is_active: boolean;

  @Column({
    type: DataType.BOOLEAN,
    defaultValue: true,
  })
  declare allow_matching: boolean;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare last_login_at: Date;

  @HasMany(() => Match, {
    foreignKey: 'user_a_id',
    as: 'user_matches_a',
  })
  declare user_matches_a: Match[];

  @HasMany(() => Match, {
    foreignKey: 'user_b_id',
    as: 'user_matches_b',
  })
  declare user_matches_b: Match[];

  @HasMany(() => MessageTemplate, {
    foreignKey: 'user_id',
    as: 'message_templates',
  })
  declare message_templates: MessageTemplate[];

  @HasMany(() => Message, {
    foreignKey: 'sender_id',
    as: 'messages',
  })
  declare messages: Message[];

  @HasMany(() => AiConversation, {
    foreignKey: 'user_a_id',
    as: 'ai_conversations_a',
  })
  declare ai_conversations_a: AiConversation[];

  @HasMany(() => AiConversation, {
    foreignKey: 'user_b_id',
    as: 'ai_conversations_b',
  })
  declare ai_conversations_b: AiConversation[];

  @HasMany(() => UserActivityLog, {
    foreignKey: 'user_id',
    as: 'user_activity_logs',
  })
  declare user_activity_logs: UserActivityLog[];

  @HasMany(() => UserDocument, {
    foreignKey: 'user_id',
    as: 'user_documents',
  })
  declare user_documents: UserDocument[];

  @HasMany(() => UserOnboardingAnswer, {
    foreignKey: 'user_id',
    as: 'user_onboarding_answers',
  })
  declare user_onboarding_answers: UserOnboardingAnswer[];

  @HasMany(() => VerificationCode, {
    foreignKey: 'user_id',
    as: 'verification_codes',
  })
  declare verification_codes: VerificationCode[];

  @HasMany(() => UserFcmToken, {
    foreignKey: 'user_id',
    as: 'userFcmTokens',
  })
  declare userFcmTokens: UserFcmToken[];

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

  @DeletedAt
  @Column({
    type: DataType.DATE,
  })
  declare deleted_at: Date;
}
