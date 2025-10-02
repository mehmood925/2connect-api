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
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { MessageTemplatesService } from 'src/modules/message-templates/message-templates.service';
import { RESPONSES } from 'src/common/responses';
import { CreateMessageTemplatesDto, UpdateMessageTemplateDto } from 'src/modules/message-templates/dto/message-templates.dto'

@ApiTags('Message Templates')
@Controller('message-templates')
export class MessageTemplatesController {
  constructor(private readonly messageTemplatesService: MessageTemplatesService) {}

  @Post('create')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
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
    @Res({ passthrough: true }) res: Response
  ) {
    const userId = req.user.id;
    const response = this.messageTemplatesService.createMessageTemplate(userId, dto);
    return response;
  }

  @Get('get-single/:id')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.messageTemplateGetSingleSuccess.code,
    description: RESPONSES.messageTemplateGetSingleSuccess.message,
    example: RESPONSES.messageTemplateGetSingleSuccess,
  })
  async getSingleMessageTemplate(
    @Request() req, 
    @Res({ passthrough: true }) res: Response
  ) {
    const userId = req.user.id;
    const id = req.params.id;
    const response = this.messageTemplatesService.getSingleMessageTemplate(userId, id);
    return response;
  }

  @Get('get-all')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.messageTemplateGetAllSuccess.code,
    description: RESPONSES.messageTemplateGetAllSuccess.message,
    example: RESPONSES.messageTemplateGetAllSuccess,
  })
  async getAllMessageTemplate(
    @Request() req, 
    @Res({ passthrough: true }) res: Response
  ) {
    const userId = req.user.id;
    const response = this.messageTemplatesService.getAllMessageTemplate(userId);
    return response;
  }

  @Patch('update/:id')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.messageTemplateUpdateSuccess.code,
    description: RESPONSES.messageTemplateUpdateSuccess.message,
    example: RESPONSES.messageTemplateUpdateSuccess,
  })
  async updateMessageTemplate(
    @Request() req, 
    @Body() dto: UpdateMessageTemplateDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const userId = req.user.id;
    const id = req.params.id;
    const response = this.messageTemplatesService.updateMessageTemplate(userId, dto, id);
    return response;
  }

  // @Patch('update-profile')
  // @HttpCode(200)
  // @UseGuards(AuthGuard('jwt'))
  // @ApiBearerAuth()
  // @ApiResponse({
  //   status: RESPONSES.updateProfileSuccess.code,
  //   description: RESPONSES.updateProfileSuccess.message,
  //   example: RESPONSES.updateProfileSuccess,
  // })
  // async updateProfileData(
  //   @Request() req, 
  //   @Body() dto: UpdateProfileDto,
  //   @Res({ passthrough: true }) res: Response
  // ) {
  //   const userId = req.user.id;
  //   const response = this.messageTemplatesService.updateProfileData(userId, dto);
  //   return response;
  // }

}
