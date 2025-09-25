import { BadRequestException, Injectable } from '@nestjs/common';
import { CreateMeDto } from './dto/create-me.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UserService } from 'src/modules/user/user.service';
import { Role } from 'src/modules/user/entities/role.entity';

@Injectable()
export class MeService {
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

  async saveFcmToken(userId: string, token: string) {
    return await this.userService.upsertFcmToken(userId, token);
  }

  create(createMeDto: CreateMeDto) {
    return 'This action adds a new me';
  }

  findAll() {
    return `This action returns all me`;
  }

  findOne(id: number) {
    return `This action returns a #${id} me`;
  }

  update(id: number, updateMeDto: UpdateMeDto) {
    return `This action updates a #${id} me`;
  }

  remove(id: number) {
    return `This action removes a #${id} me`;
  }
}
