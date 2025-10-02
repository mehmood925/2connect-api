import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import { UserService } from 'src/modules/user/user.service';
import { MessageTemplate } from 'src/common/entities/message-template.entity';
import {
  CreateMessageTemplatesDto,
  UpdateMessageTemplateDto,
} from 'src/modules/message-templates/dto/message-templates.dto';

@Injectable()
export class MessageTemplatesService {
  constructor(
    @InjectModel(MessageTemplate)
    private messageTemplateModel: typeof MessageTemplate,
    private readonly userService: UserService,
    private readonly sequelize: Sequelize,
    private readonly configService: ConfigService,
  ) {}

  async createMessageTemplate(userId: string, dto: CreateMessageTemplatesDto) {
    return this.sequelize.transaction(async (t: Transaction) => {
      // 1) Enforce per-user limit
      const limit = Number(this.configService.get('MESSAGE_TEMPLATES_LIMIT', 5));
      const existingCount = await this.messageTemplateModel.count({
        where: { user_id: userId },
        transaction: t,
      });
      if (existingCount >= limit) {
        throw new BadRequestException('Maximum limit of message templates reached');
      }

      // 2) Deactivate ALL current templates for this user (atomic inside TX)
      await this.messageTemplateModel.update(
        { is_active: false },
        { where: { user_id: userId }, transaction: t },
      );

      // 3) Create the new template as active (it will be the only active one)
      const insertedRecord = await this.messageTemplateModel.create(
        {
          user_id: userId,
          title: dto.title,
          body: dto.body,
          is_active: true, // force active for the new one
        },
        { transaction: t },
      );

      // 4) Return plain object
      return insertedRecord.get({ plain: true });
    });
  }

  async getSingleMessageTemplate(userId: string, id: string) {
    const template: any = await this.messageTemplateModel.findOne({
      where: {
        id,
        user_id: userId,
      },
      attributes: ['id', 'title', 'body', 'is_active'],
      raw: true,
      nest: true,
    });

    return template;
  }

  async getAllMessageTemplate(userId: string) {
    const template: any = await this.messageTemplateModel.findAll({
      where: {
        user_id: userId,
      },
      attributes: ['id', 'title', 'body', 'is_active'],
      raw: true,
      nest: true,
    });

    return template;
  }

  async updateMessageTemplate(userId: string, dto: UpdateMessageTemplateDto, id: string) {
    return this.sequelize.transaction(async (t: Transaction) => {
      // Load current record
      const template = await this.messageTemplateModel.findOne({
        where: { id, user_id: userId },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!template) throw new NotFoundException('Message template not found');

      // Count other actives for this user
      const otherActiveCount = await this.messageTemplateModel.count({
        where: { user_id: userId, is_active: true, id: { [Op.ne]: id } },
        transaction: t,
      });
      console.log({ otherActiveCount });

      // Enforce "at least one active"
      if (dto.is_active === false && otherActiveCount === 0) {
        throw new BadRequestException('At least one template must remain active.');
      }

      // Prepare updates (keep undefined fields untouched)
      const updates: Partial<MessageTemplate> = {
        is_active: dto.is_active,
      };
      if (dto.title !== undefined) updates.title = dto.title;
      if (dto.body !== undefined) updates.body = dto.body;

      // If activating this one → deactivate all others for the same user
      if (dto.is_active === true) {
        await this.messageTemplateModel.update(
          { is_active: false },
          {
            where: { user_id: userId, id: { [Op.ne]: id } },
            transaction: t,
          },
        );
      }

      // Persist current record
      await template.update(updates, { transaction: t });

      // Return final state (or `true` if you prefer)
      return template.get({ plain: true });
    });
  }
}
