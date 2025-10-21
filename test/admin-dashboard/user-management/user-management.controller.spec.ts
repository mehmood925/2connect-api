import { Test, TestingModule } from '@nestjs/testing';
import { UserManagementController } from 'src/modules/admin-dashboard/user-management/user-management.controller';
import { UserManagementService } from 'src/modules/admin-dashboard/user-management/user-management.service';
import { ListUsersDto } from 'src/modules/admin-dashboard/user-management/dto/list-users.dto';
import { SearchUsersDto } from 'src/modules/admin-dashboard/user-management/dto/search-users.dto';

/**
 * UserManagementController Tests
 * ------------------------------
 * Purpose:
 * - Test user management endpoints: list, search, detail.
 *
 * Test Coverage:
 * - GET /admin/users/list endpoint
 * - GET /admin/users/search endpoint
 * - GET /admin/users/:id endpoint
 * - Proper parameter passing to service
 * - Response shape validation
 */
describe('UserManagementController', () => {
  let controller: UserManagementController;
  let service: UserManagementService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserManagementController],
      providers: [
        {
          provide: UserManagementService,
          useValue: {
            listUsers: jest.fn(),
            searchUsers: jest.fn(),
            getUserDetail: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<UserManagementController>(UserManagementController);
    service = module.get<UserManagementService>(UserManagementService);
  });

  describe('listUsers', () => {
    it('should call service.listUsers with query', async () => {
      const query: ListUsersDto = {
        page: 1,
        limit: 20,
        sort: 'created_at',
        order: 'DESC',
      };

      const expectedResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      };

      jest.spyOn(service, 'listUsers').mockResolvedValue(expectedResult);

      const result = await controller.listUsers(query);

      expect(service.listUsers).toHaveBeenCalledWith(query);
      expect(result).toEqual(expectedResult);
    });

    it('should handle empty result list', async () => {
      const query: ListUsersDto = { page: 1, limit: 20 };

      const expectedResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      };

      jest.spyOn(service, 'listUsers').mockResolvedValue(expectedResult);

      const result = await controller.listUsers(query);

      expect(result.data.length).toBe(0);
      expect(result.total).toBe(0);
    });

    it('should pass all filter parameters to service', async () => {
      const query: ListUsersDto = {
        page: 2,
        limit: 50,
        sort: 'first_name',
        order: 'ASC',
        search: 'john',
        onboarding_status: 'completed',
        account_status: 'active',
        gender: 'male',
      };

      jest
        .spyOn(service, 'listUsers')
        .mockResolvedValue({ data: [], total: 0, page: 2, limit: 50, totalPages: 0 });

      await controller.listUsers(query);

      expect(service.listUsers).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          limit: 50,
          sort: 'first_name',
          order: 'ASC',
          search: 'john',
          onboarding_status: 'completed',
          account_status: 'active',
          gender: 'male',
        }),
      );
    });
  });

  describe('searchUsers', () => {
    it('should call service.searchUsers with query', async () => {
      const query: SearchUsersDto = { query: 'john' };

      const expectedResult = {
        data: [
          {
            id: 'user-1',
            first_name: 'John',
            last_name: 'Doe',
            email: 'john@test.com',
            gender: 'Male',
            age: 34,
          },
        ],
        total: 1,
      };

      jest.spyOn(service, 'searchUsers').mockResolvedValue(expectedResult);

      const result = await controller.searchUsers(query);

      expect(service.searchUsers).toHaveBeenCalledWith(query);
      expect(result).toEqual(expectedResult);
    });

    it('should handle empty search results', async () => {
      const query: SearchUsersDto = { query: 'nonexistent' };

      const expectedResult = {
        data: [],
        total: 0,
      };

      jest.spyOn(service, 'searchUsers').mockResolvedValue(expectedResult);

      const result = await controller.searchUsers(query);

      expect(result.data.length).toBe(0);
      expect(result.total).toBe(0);
    });

    it('should pass search query and limit to service', async () => {
      const query: SearchUsersDto = { query: 'test', limit: 10 };

      jest.spyOn(service, 'searchUsers').mockResolvedValue({ data: [], total: 0 });

      await controller.searchUsers(query);

      expect(service.searchUsers).toHaveBeenCalledWith(
        expect.objectContaining({
          query: 'test',
          limit: 10,
        }),
      );
    });

    it('should return only 6 fields per user', async () => {
      const query: SearchUsersDto = { query: 'john' };

      const expectedResult = {
        data: [
          {
            id: 'user-1',
            first_name: 'John',
            last_name: 'Doe',
            email: 'john@test.com',
            gender: 'Male',
            age: 34,
          },
        ],
        total: 1,
      };

      jest.spyOn(service, 'searchUsers').mockResolvedValue(expectedResult);

      const result = await controller.searchUsers(query);

      const userKeys = Object.keys(result.data[0]);
      expect(userKeys.length).toBe(6);
    });
  });

  describe('getUserDetail', () => {
    it('should call service.getUserDetail with id', async () => {
      const userId = 'user-1';

      const expectedResult = {
        user: {
          id: userId,
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@test.com',
          gender: 'Male',
          age: 34,
          date_of_birth: new Date('1990-01-01'),
          bio: 'Test bio',
          objective: 'Test objective',
          avatar: null,
          linkedin_profile: null,
          onboarding_status: 'Completed',
          is_active: true,
          account_status: 'Active',
          is_email_verified: true,
          email_notifications: true,
          allow_matching: true,
          timezone: null,
          last_login_at: null,
          created_at: new Date(),
          updated_at: new Date(),
        },
        documents: [],
        summary: null,
        activity_logs: [],
      };

      jest.spyOn(service, 'getUserDetail').mockResolvedValue(expectedResult);

      const result = await controller.getUserDetail({ id: userId });

      expect(service.getUserDetail).toHaveBeenCalledWith(userId);
      expect(result).toEqual(expectedResult);
    });

    it('should return complete user detail structure', async () => {
      const userId = 'user-1';

      const expectedResult = {
        user: expect.any(Object),
        documents: expect.any(Array),
        summary: null,
        activity_logs: expect.any(Array),
      };

      jest.spyOn(service, 'getUserDetail').mockResolvedValue(expectedResult);

      const result = await controller.getUserDetail({ id: userId });

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('documents');
      expect(result).toHaveProperty('summary');
      expect(result).toHaveProperty('activity_logs');
    });

    it('should handle user with documents', async () => {
      const userId = 'user-1';

      const expectedResult = {
        user: { id: userId } as unknown as any,
        documents: [
          {
            id: 'doc-1',
            user_id: userId,
            document_url: 'https://example.com/doc.pdf',
            document_type: 'resume',
            parsed_metadata: { pages: 1 },
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
        summary: null,
        activity_logs: [],
      };

      jest.spyOn(service, 'getUserDetail').mockResolvedValue(expectedResult);

      const result = await controller.getUserDetail({ id: userId });

      expect(result.documents.length).toBe(1);
      expect(result.documents[0]).toHaveProperty('document_url');
    });

    it('should handle user with summary', async () => {
      const userId = 'user-1';

      const expectedResult = {
        user: { id: userId } as unknown as any,
        documents: [],
        summary: {
          id: 'summary-1',
          user_id: userId,
          summary_text: 'Test summary',
          status: 'approved',
          version: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
        activity_logs: [],
      };

      jest.spyOn(service, 'getUserDetail').mockResolvedValue(expectedResult);

      const result = await controller.getUserDetail({ id: userId });

      expect(result.summary).not.toBeNull();
      expect(result.summary?.summary_text).toBe('Test summary');
    });

    it('should handle user with activity logs', async () => {
      const userId = 'user-1';

      const expectedResult = {
        user: { id: userId } as unknown as any,
        documents: [],
        summary: null,
        activity_logs: [
          {
            id: 'log-1',
            user_id: userId,
            event_type: 'Signed In',
            event_time: new Date(),
            metadata: {},
            created_at: new Date(),
          },
        ],
      };

      jest.spyOn(service, 'getUserDetail').mockResolvedValue(expectedResult);

      const result = await controller.getUserDetail({ id: userId });

      expect(result.activity_logs.length).toBe(1);
      expect(result.activity_logs[0].event_type).toBe('Signed In');
    });

    it('should handle service errors gracefully', async () => {
      const userId = 'nonexistent';

      jest
        .spyOn(service, 'getUserDetail')
        .mockRejectedValue(new Error('User not found'));

      await expect(controller.getUserDetail({ id: userId })).rejects.toThrow();
    });
  });
});
