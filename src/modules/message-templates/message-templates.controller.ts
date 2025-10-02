import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { MessageTemplatesService } from './message-templates.service';

@Controller('message-templates')
export class MessageTemplatesController {
  constructor(private readonly messageTemplatesService: MessageTemplatesService) {}

}
