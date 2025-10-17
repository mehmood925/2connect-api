import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { User } from 'src/common/entities/user.entity';
import { Match } from 'src/common/entities/match.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Match)
    private matchModel: typeof Match,

    @InjectModel(User)
    private readonly userModel: typeof User,

    // Transaction manager
    private readonly sequelize: Sequelize,
  ) {}

  async getOnboardingMatches(userId: string) {
    // Use SQL-safe literal for CASE comparisons

    const userOnboardingMatches = await this.userModel.findOne({
      where: { id: userId },
      attributes: ['onboarding_matches'],
      raw: true,
    });
    
    if (userOnboardingMatches?.onboarding_matches)
      throw new BadRequestException('You have used this API before');
    
    await this.userModel.update(
      {
        onboarding_matches: true,
      },
      {
        where: { id: userId },
      },
    );
    
    const uid = this.sequelize.escape(userId);

    const rows = await this.matchModel.findAll({
      where: {
        [Op.or]: [{ user_a_id: userId }, { user_b_id: userId }],
      },
      include: [
        // IMPORTANT: use the same "as" as in model
        { model: this.userModel, as: 'userA', attributes: [] },
        { model: this.userModel, as: 'userB', attributes: [] },
      ],
      attributes: [
        'id',
        ['created_at', 'match_date'],
        'status',

        // other_user_id (handy for profile links)
        [
          this.sequelize.literal(
            `CASE 
               WHEN "Match"."user_a_id" = ${uid} THEN "userB"."id"
               ELSE "userA"."id"
             END`,
          ),
          'other_user_id',
        ],

        // other user's name from joined users
        [
          this.sequelize.literal(
            `CASE 
               WHEN "Match"."user_a_id" = ${uid}
                 THEN COALESCE("userB"."first_name",'') || ' ' || COALESCE("userB"."last_name",'')
               ELSE COALESCE("userA"."first_name",'') || ' ' || COALESCE("userA"."last_name",'')
             END`,
          ),
          'other_user_name',
        ],

        // designation is stored per-side on match
        [
          this.sequelize.literal(
            `CASE 
               WHEN "Match"."user_a_id" = ${uid} THEN "Match"."user_b_designation"
               ELSE "Match"."user_a_designation"
             END`,
          ),
          'other_user_designation',
        ],

        // objective from USERS table (joined as userA/userB)
        [
          this.sequelize.literal(
            `CASE 
               WHEN "Match"."user_a_id" = ${uid} THEN "userB"."objective"
               ELSE "userA"."objective"
             END`,
          ),
          'other_user_objective',
        ],
      ],
      order: [['created_at', 'DESC']],
      raw: true, // flat rows ready for FE
      nest: false,
    });

    // small post-shape for FE
    return rows.map((r: any) => ({
      id: r.id,
      match_date: r.match_date,
      status: r.status,
      other_user: {
        id: r.other_user_id,
        name: String(r.other_user_name || '').trim(),
        designation: r.other_user_designation || null,
        objective: r.other_user_objective || null,
      },
    }));
  }
}
