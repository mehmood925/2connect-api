import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction, UniqueConstraintError } from 'sequelize';
import { DailyAnalytics } from 'src/common/entities/daily-analytics.entity';

/**
 * List of counters we allow incrementing.
 * Keep this in sync with DailyAnalytics numeric columns.
 */
const COUNTER_COLUMNS = [
  'signups',
  'logins',
  'onboarding_completed',
  'summaries_created',
  'personas_created',
  'matches_total',
  'matches_approved',
  'matches_declined',
  'matches_ai_rejected',
  'matches_ai_accepted',
  'conversations_ai_to_ai',
  'conversations_user_to_user',
  'perfect_matches',
] as const;
type CounterColumn = (typeof COUNTER_COLUMNS)[number];

@Injectable()
export class DailyAnalyticsService {
  constructor(
    @InjectModel(DailyAnalytics) private dailyModel: typeof DailyAnalytics,
    private readonly sequelize: Sequelize,
  ) {}

  // 'YYYY-MM-DD' in UTC (matches DATEONLY)
  private todayUTC(): string {
    return new Date().toISOString().slice(0, 10);
  }

  /**
   * Increment today's counter for a given column.
   * - column must be one of COUNTER_COLUMNS
   * - runs within optional transaction
   * - race-safe with UNIQUE(date)
   */
  async bumpToday(
    column: CounterColumn,
    opts?: { by?: number; transaction?: Transaction },
  ): Promise<DailyAnalytics> {
    const tx = opts?.transaction;
    const by = Number.isFinite(opts?.by) ? Number(opts!.by) : 1;
    const today = this.todayUTC();

    // 0) Validate column and amount
    if (!COUNTER_COLUMNS.includes(column)) {
      throw new Error(`Unsupported analytics column: ${column}`);
    }
    if (!Number.isInteger(by) || by <= 0) {
      throw new Error(`'by' must be a positive integer`);
    }

    // 1) Try to increment existing row
    await this.dailyModel.increment(column, {
      by,
      where: { date: today },
      transaction: tx,
    });

    // 2) If the row exists, return it; if not, create it with the counter set
    let row = await this.dailyModel.findOne({ where: { date: today }, transaction: tx });
    if (row) return row;

    // 3) Create first row for today
    try {
      row = await this.dailyModel.create(
        { date: today, [column]: by } as any,
        { transaction: tx },
      );
      return row;
    } catch (err) {
      // 4) Another request created it meanwhile → increment again and return
      if (err instanceof UniqueConstraintError) {
        await this.dailyModel.increment(column, { by, where: { date: today }, transaction: tx });
        const existing = await this.dailyModel.findOne({ where: { date: today }, transaction: tx });
        return existing!;
      }
      throw err;
    }
  }
}
