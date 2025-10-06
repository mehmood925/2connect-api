import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
  Res,
  HttpCode,
  Param,                 // ✅ use @Param instead of req.params
  ParseUUIDPipe,         // ✅ validate :id quickly (or ParseIntPipe if numeric)
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import type { Response } from 'express'; // ✅ was missing in original
import { MessageTemplatesService } from 'src/modules/message-templates/message-templates.service';
import { RESPONSES } from 'src/common/responses';
import {
  CreateMessageTemplatesDto,
  UpdateMessageTemplateDto,
} from 'src/modules/message-templates/dto/message-templates.dto';

/**
 * Message Templates endpoints
 * - All routes require auth (guarded per-handler)
 * - Keep controller thin; delegate business logic to service
 * - Use DTOs for validation + Swagger types
 */
@ApiTags('Message Templates')
@Controller('message-templates')
export class MessageTemplatesController {
  constructor(private readonly messageTemplatesService: MessageTemplatesService) {}

  /**
   * Create a new message template for the current user.
   */
  @Post('create')
  @HttpCode(200) // optional; POST defaults to 201. Using 200 for uniform API shape is fine.
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a message template' })
  @ApiResponse({
    status: RESPONSES.messageTemplateCreateSuccess.code,
    description: RESPONSES.messageTemplateCreateSuccess.message,
    example: RESPONSES.messageTemplateCreateSuccess,
  })
  @ApiResponse({
    status: RESPONSES.messageTemplateCreateFailure.code,
    description: RESPONSES.messageTemplateCreateFailure.message,
    example: RESPONSES.messageTemplateCreateFailure,
  })
  async createMessageTemplate(
    @Request() req,
    @Body() dto: CreateMessageTemplatesDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id; // set by JwtStrategy
    // ⚠️ Service likely returns a Promise: add await
    const response = await this.messageTemplatesService.createMessageTemplate(userId, dto);
    return response;
  }

  /**
   * Get a single template by id (must belong to current user).
   */
  @Get('get-single/:id') // tip: consider RESTy `/message-templates/:id`
  @HttpCode(200) // not required for GET, but harmless
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get one message template' })
  @ApiResponse({
    status: RESPONSES.messageTemplateGetSingleSuccess.code,
    description: RESPONSES.messageTemplateGetSingleSuccess.message,
    example: RESPONSES.messageTemplateGetSingleSuccess,
  })
  async getSingleMessageTemplate(
    @Request() req,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, // ✅ fast param validation (adjust if not UUID)
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    // ⚠️ Add await
    const response = await this.messageTemplatesService.getSingleMessageTemplate(userId, id);
    return response;
  }

  /**
   * Get all templates for current user.
   * Tip: add pagination (page, limit) to avoid big payloads.
   */
  @Get('get-all') // tip: consider plain GET `/message-templates`
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List message templates for current user' })
  @ApiResponse({
    status: RESPONSES.messageTemplateGetAllSuccess.code,
    description: RESPONSES.messageTemplateGetAllSuccess.message,
    example: RESPONSES.messageTemplateGetAllSuccess,
  })
  async getAllMessageTemplate(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    // ⚠️ Add await
    const response = await this.messageTemplatesService.getAllMessageTemplate(userId);
    return response;
  }

  /**
   * Update a template by id (must belong to current user).
   */
  @Patch('update/:id') // tip: consider PATCH `/message-templates/:id`
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a message template' })
  @ApiResponse({
    status: RESPONSES.messageTemplateUpdateSuccess.code,
    description: RESPONSES.messageTemplateUpdateSuccess.message,
    example: RESPONSES.messageTemplateUpdateSuccess,
  })
  async updateMessageTemplate(
    @Request() req,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, // ✅ validate id
    @Body() dto: UpdateMessageTemplateDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user.id;
    // ⚠️ Add await
    const response = await this.messageTemplatesService.updateMessageTemplate(userId, dto, id);
    return response;
  }
}
