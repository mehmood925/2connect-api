import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { VerificationCodeService } from './verification-code.service';
import { CreateVerificationCodeDto } from './dto/create-verification-code.dto';
import { UpdateVerificationCodeDto } from './dto/update-verification-code.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('Verification Codes')
@Controller('verification-code')
export class VerificationCodeController {
  constructor(private readonly verificationCodeService: VerificationCodeService) {}
}
