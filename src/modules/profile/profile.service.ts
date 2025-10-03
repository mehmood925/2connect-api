import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { UserService } from 'src/modules/user/user.service';
import { Role } from 'src/common/entities/role.entity';
import { User } from 'src/common/entities/user.entity';
import { UserSummaries } from 'src/common/entities/user-summaries.entity';
import { UpdateProfileDto, UpdateAvatarDto } from 'src/modules/profile/dto/profile.dto';
import { S3Service } from 'src/common/utils/s3.service';
import { UserDocument } from 'src/common/entities/user-document.entity';

@Injectable()
export class ProfileService {
  constructor(
    @InjectModel(UserSummaries)
    private userSummaryModel: typeof UserSummaries,
    @InjectModel(User)
    private userModel: typeof User,
    private readonly s3: S3Service,
    private readonly userService: UserService,
  ) {}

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
        {
          model: UserDocument,
          attributes: ['url'],
        },
      ],
      raw: true,
      nest: true,
    });
    if (!user) throw new BadRequestException('Something went worng. Try again in a few minutes');
    return user;
  }

  async updateProfileData(userId: string, dto: UpdateProfileDto) {
    await this.userService.update(dto, {
      where: {
        id: userId,
      },
    });
    return true;
  }

  async updateProfileAvatar(userId: string, dto: UpdateAvatarDto) {
    await this.userModel.update(
      {
        avatar: dto.url,
      },
      {
        where: {
          id: userId,
        },
      },
    );
    return true;
  }

  async uploadAvatar(file: Express.Multer.File, userId?: string) {
    const keyPrefix = userId
      ? `2connect/users/avatars/${userId}/`
      : `2connect/users/avatars/userId/`;
    const uploaded = await this.s3.uploadBuffer({
      buffer: file.buffer,
      contentType: file.mimetype,
      originalName: file.originalname,
      keyPrefix,
    });

    return {
      url: uploaded.url,
      key: uploaded.key,
      size: file.size,
      contentType: file.mimetype,
    };
  }

  async deleteProfileAvatar(url: string, userId?: string) {
    // deletes from s3 and sets the url for avatar column to null in users table
    await this.userModel.update(
      {
        avatar: null,
      },
      {
        where: {
          id: userId,
        },
      },
    );
    await this.s3.deleteByUrl(url);
    return true;
  }

  async getSummary(userId: string) {
    let summaryRecord: any = await this.userSummaryModel.findOne({
      where: { user_id: userId },
      attributes: ['id', 'summary', 'status', 'version'],
      order: [['created_at', 'DESC']],
      raw: true,
      nest: true,
    });

    if (summaryRecord) {
      summaryRecord.summary = JSON.parse(summaryRecord.summary);
    }
    return summaryRecord;
  }
}
