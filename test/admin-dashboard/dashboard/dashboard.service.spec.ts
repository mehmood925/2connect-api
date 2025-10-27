import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { DashboardService } from 'src/modules/super-admin/dashboard/dashboard.service';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';

/**
 * DashboardService Tests
 * ----------------------
 * Purpose:
 * - Test dashboard operations: counts for users and summaries.
 *
 * Test Coverage:
 * - Get dashboard counts with proper filtering
 */
describe('DashboardService', () => {
  let service: DashboardService;
  let userModel: Record<string, jest.Mock>;
  let userSummariesModel: Record<string, jest.Mock>;

  beforeEach(async () => {
    userModel = {
      count: jest.fn(),
    };

    userSummariesModel = {
      count: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        {
          provide: getModelToken(User),
          useValue: userModel,
        },
        {
          provide: getModelToken(UserSummaries),
          useValue: userSummariesModel,
        },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  describe('getDashboardCounts', () => {
    it('should return dashboard counts with labels and values', async () => {
      jest.spyOn(userModel, 'count').mockResolvedValueOnce(150); // totalUsers
      jest.spyOn(userModel, 'count').mockResolvedValueOnce(120); // activeUsers
      jest.spyOn(userSummariesModel, 'count').mockResolvedValue(85); // totalSummaries

      const result = await service.getDashboardCounts();

      expect(result).toEqual([
        { label: 'Total Users', value: 150 },
        { label: 'Active Users', value: 120 },
        { label: 'AI Generated Summaries', value: 85 },
      ]);
    });

    it('should call userModel.count with correct where clauses for total users', async () => {
      jest.spyOn(userModel, 'count').mockResolvedValue(0);
      jest.spyOn(userSummariesModel, 'count').mockResolvedValue(0);

      await service.getDashboardCounts();

      expect(userModel.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            '$role.title$': expect.any(Object),
          }),
          include: [{ association: 'role', required: true }],
        }),
      );
    });

    it('should call userModel.count with correct where clauses for active users', async () => {
      jest.spyOn(userModel, 'count').mockResolvedValue(0);
      jest.spyOn(userSummariesModel, 'count').mockResolvedValue(0);

      await service.getDashboardCounts();

      expect(userModel.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            is_active: true,
            '$role.title$': expect.any(Object),
          }),
          include: [{ association: 'role', required: true }],
        }),
      );
    });

    it('should call userSummariesModel.count for total summaries', async () => {
      jest.spyOn(userModel, 'count').mockResolvedValue(0);
      jest.spyOn(userSummariesModel, 'count').mockResolvedValue(0);

      await service.getDashboardCounts();

      expect(userSummariesModel.count).toHaveBeenCalledWith();
    });
  });
});