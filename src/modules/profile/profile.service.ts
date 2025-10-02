import { BadRequestException, Injectable } from '@nestjs/common';
import { UserService } from 'src/modules/user/user.service';
import { Role } from 'src/common/entities/role.entity';

@Injectable()
export class ProfileService {
  constructor(private readonly userService: UserService) {}

  async getProfileData(userId: string) {
    const user: any = await this.userService.findOne({
      where: {
        id: userId,
      },
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Role,
          attributes: ['id', 'title'],
        },
      ],
      raw: true,
      nest: true,
    });
    if (!user) throw new BadRequestException('Something went worng. Try again in a few minutes');
    return user;
  }

   async updateProfileData(userId: string, dto: object) {
    await this.userService.update(
      dto,
      {
        where: {
          id: userId,
        }
      });
    return true;
  }

}
