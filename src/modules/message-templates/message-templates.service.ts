/**
 * MessageTemplatesService
 * -----------------------
 * Purpose:
 * - Manage create, read, and update operations for a user's message templates.
 *
 * Summary:
 * - createMessageTemplate: Enforce per-user limit, deactivate others, create one active template (TX).
 * - getSingleMessageTemplate: Read one template for the user in a short read transaction (TX).
 * - getAllMessageTemplate: Read all templates for the user in a short read transaction (TX).
 * - updateMessageTemplate: Update fields, enforce active rules, ensure only one active when needed (TX).
 */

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

  /**
   * createMessageTemplate
   * ---------------------
   * Input: userId, dto
   * Action: Enforce limit, deactivate existing, create new active template (atomic).
   * Output: Plain created record.
   */
  async createMessageTemplate(userId: string, dto: CreateMessageTemplatesDto) {
    return this.sequelize.transaction(async (t: Transaction) => {
      const limit = Number(this.configService.get('MESSAGE_TEMPLATES_LIMIT', 5));

      const existingCount = await this.messageTemplateModel.count({
        where: { user_id: userId },
        transaction: t,
      });
      if (existingCount >= limit) {
        throw new BadRequestException('Maximum limit of message templates reached');
      }

      await this.messageTemplateModel.update(
        { is_active: false },
        { where: { user_id: userId }, transaction: t },
      );

      const insertedRecord = await this.messageTemplateModel.create(
        {
          user_id: userId,
          title: dto.title,
          body: dto.body,
          is_active: true,
        },
        { transaction: t },
      );

      return insertedRecord.get({ plain: true });
    });
  }

  /**
   * getSingleMessageTemplate
   * ------------------------
   * Input: userId, id
   * Action: Read single template for the user in a read transaction.
   * Output: Template (or null).
   */
  async getSingleMessageTemplate(userId: string, id: string) {
    return this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (t) => {
        const template: any = await this.messageTemplateModel.findOne({
          where: { id, user_id: userId },
          attributes: ['id', 'title', 'body', 'is_active'],
          raw: true,
          nest: true,
          transaction: t,
        });
        return template;
      },
    );
  }

  /**
   * getAllMessageTemplate
   * ---------------------
   * Input: userId
   * Action: Read all templates for the user in a read transaction.
   * Output: Array of templates.
   */
  async getAllMessageTemplate(userId: string) {
    return this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (t) => {
        const templates: any = await this.messageTemplateModel.findAll({
          where: { user_id: userId },
          attributes: ['id', 'title', 'body', 'is_active'],
          raw: true,
          nest: true,
          transaction: t,
        });
        return templates;
      },
    );
  }

  /**
   * updateMessageTemplate
   * ---------------------
   * Input: userId, dto, id
   * Action:
   *  - Lock current record
   *  - Enforce at least one active template
   *  - If activating this one, deactivate others for the same user
   *  - Update current record
   * Output: Plain updated record.
   */
  async updateMessageTemplate(userId: string, dto: UpdateMessageTemplateDto, id: string) {
    return this.sequelize.transaction(async (t: Transaction) => {
      const template = await this.messageTemplateModel.findOne({
        where: { id, user_id: userId },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!template) throw new NotFoundException('Message template not found');

      const otherActiveCount = await this.messageTemplateModel.count({
        where: { user_id: userId, is_active: true, id: { [Op.ne]: id } },
        transaction: t,
      });

      if (dto.is_active === false && otherActiveCount === 0) {
        throw new BadRequestException('At least one template must remain active.');
      }

      const updates: Partial<MessageTemplate> = { is_active: dto.is_active };
      if (dto.title !== undefined) updates.title = dto.title;
      if (dto.body !== undefined) updates.body = dto.body;

      if (dto.is_active === true) {
        await this.messageTemplateModel.update(
          { is_active: false },
          { where: { user_id: userId, id: { [Op.ne]: id } }, transaction: t },
        );
      }

      await template.update(updates, { transaction: t });
      return template.get({ plain: true });
    });
  }
}
