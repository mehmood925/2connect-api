import { Table, Column, DataType, Model, CreatedAt, UpdatedAt } from 'sequelize-typescript';
//import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'daily_analytics',
  timestamps: true,
})
export class DailyAnalytics extends Model {
  //  @ApiProperty({ description: 'ID' })
  @Column({
    type: DataType.UUID,
    primaryKey: true,
    defaultValue: DataType.UUIDV4,
    //    field: 'id',
  })
  declare id: string;

  //  @ApiProperty()
  @Column({
    //    field: 'date',
    type: DataType.DATEONLY,
    allowNull: false,
  })
  declare date: Date;

  //  @ApiProperty()
  @Column({
    //    field: 'signups',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare signups: number;

  //  @ApiProperty()
  @Column({
    //    field: 'logins',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare logins: number;

  //  @ApiProperty()
  @Column({
    //    field: 'onboarding_completed',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare onboarding_completed: number;

  //  @ApiProperty()
  @Column({
    //    field: 'summaries_created',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare summaries_created: number;

  //  @ApiProperty()
  @Column({
    //    field: 'personas_created',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare personas_created: number;

  //  @ApiProperty()
  @Column({
    //    field: 'matches_total',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare matches_total: number;

  //  @ApiProperty()
  @Column({
    //    field: 'matches_approved',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare matches_approved: number;

  //  @ApiProperty()
  @Column({
    //    field: 'matches_declined',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare matches_declined: number;

  //  @ApiProperty()
  @Column({
    //    field: 'matches_ai_rejected',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare matches_ai_rejected: number;

  //  @ApiProperty()
  @Column({
    //    field: 'matches_ai_accepted',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare matches_ai_accepted: number;

  //  @ApiProperty()
  @Column({
    //    field: 'conversations_ai_to_ai',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare conversations_ai_to_ai: number;

  //  @ApiProperty()
  @Column({
    //    field: 'conversations_user_to_user',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare conversations_user_to_user: number;

  //  @ApiProperty()
  @Column({
    //    field: 'perfect_matches',
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  declare perfect_matches: number;

  //  @ApiProperty()
  @CreatedAt
  @Column({
    //   field: 'created_at',
    type: DataType.DATE,
  })
  declare created_at: Date;

  // @ApiProperty()
  @UpdatedAt
  @Column({
    //   field: 'updated_at',
    type: DataType.DATE,
  })
  declare updated_at: Date;
}
