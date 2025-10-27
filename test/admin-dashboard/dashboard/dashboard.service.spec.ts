import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { DashboardService } from 'src/modules/super-admin/dashboard/dashboard.service';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { RoleEnum } from 'src/common/enums';
import { StatisticsVisibilityEnum } from 'src/common/utils/constants/dashboard.constant';

describe('DashboardService', () => {
  let service: DashboardService;
  let userModel: any;
  let userSummariesModel: any;

  beforeEach(async () => {
    userModel = { count: jest.fn() };
    userSummariesModel = { count: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getModelToken(User), useValue: userModel },
        { provide: getModelToken(UserSummaries), useValue: userSummariesModel },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getDashboardCounts', () => {
    it('should return dashboard counts', async () => {
      userModel.count.mockResolvedValueOnce(150);
      userModel.count.mockResolvedValueOnce(120);
      userSummariesModel.count.mockResolvedValueOnce(85);

      const result = await service.getDashboardCounts();

      expect(result).toHaveLength(3);
      expect(result[0].label).toBe('Total Users');
      expect(result[0].value).toBe(150);
      expect(result[1].label).toBe('Active Users');
      expect(result[1].value).toBe(120);
      expect(result[2].label).toBe('AI Generated Summaries');
      expect(result[2].value).toBe(85);
    });

    it('should exclude admins from counts', async () => {
      userModel.count.mockResolvedValueOnce(150);
      userModel.count.mockResolvedValueOnce(120);
      userSummariesModel.count.mockResolvedValueOnce(85);

      await service.getDashboardCounts();

      const calls = userModel.count.mock.calls;
      expect(calls.length).toBeGreaterThan(0);

      calls.forEach(call => {
        const where = call[0].where;
        expect(where['$role.title$']).toBeDefined();
      });
    });
  });

  describe('getUserSignupStatistics', () => {
    it('should return 6 weeks of data', async () => {
      userModel.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(12)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(18);

      const result = await service.getUserSignupStatistics({
        visibility: StatisticsVisibilityEnum.WEEK,
      });

      expect(result).toHaveLength(6);
      expect(result[0].label).toBe('Week 1');
      expect(result[0].value).toBe(5);
      expect(result[1].label).toBe('Week 2');
      expect(result[1].value).toBe(12);
      expect(result[5].label).toBe('Week 6');
      expect(result[5].value).toBe(18);
    });

    it('should return 6 months of data', async () => {
      userModel.count
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(30)
        .mockResolvedValueOnce(22)
        .mockResolvedValueOnce(28)
        .mockResolvedValueOnce(35)
        .mockResolvedValueOnce(40);

      const result = await service.getUserSignupStatistics({
        visibility: StatisticsVisibilityEnum.MONTH,
      });

      expect(result).toHaveLength(6);
      expect(result[0].label).toBe('Month 1');
      expect(result[0].value).toBe(25);
      expect(result[5].label).toBe('Month 6');
      expect(result[5].value).toBe(40);
    });

    it('should default to week mode when visibility not specified', async () => {
      userModel.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(12)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(18);

      const result = await service.getUserSignupStatistics({});

      expect(result).toHaveLength(6);
      expect(result[0].label).toMatch(/^Week /);
    });

    it('should exclude admins from signup statistics', async () => {
      userModel.count.mockResolvedValue(0);

      await service.getUserSignupStatistics({
        visibility: StatisticsVisibilityEnum.WEEK,
      });

      const calls = userModel.count.mock.calls;
      expect(calls).toHaveLength(6);

      calls.forEach(call => {
        const where = call[0].where;
        expect(where['$role.title$']).toBeDefined();
      });
    });

    it('should have correct number of date range queries', async () => {
      userModel.count.mockResolvedValue(0);

      await service.getUserSignupStatistics({
        visibility: StatisticsVisibilityEnum.WEEK,
      });

      expect(userModel.count).toHaveBeenCalledTimes(6);
    });

    it('should include role association in queries', async () => {
      userModel.count.mockResolvedValue(0);

      await service.getUserSignupStatistics({
        visibility: StatisticsVisibilityEnum.WEEK,
      });

      const firstCall = userModel.count.mock.calls[0][0];
      expect(firstCall.include).toBeDefined();
      expect(firstCall.include[0].association).toBe('role');
    });
  });
});
