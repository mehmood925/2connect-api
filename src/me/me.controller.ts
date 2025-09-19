import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Res,
  HttpCode,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiResponse, ApiExcludeEndpoint, ApiBearerAuth } from '@nestjs/swagger';
import { MeService } from './me.service';
import { CreateMeDto } from './dto/create-me.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { RESPONSES } from '../common/responses';

@ApiTags('Me')
@Controller('me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createMeDto: CreateMeDto) {
    return this.meService.create(createMeDto);
  }

  @Get()
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: RESPONSES.myProfileSuccess.code,
    description: RESPONSES.myProfileSuccess.message,
    example: RESPONSES.myProfileSuccess,
  })
  async getProfileData(@Request() req, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.id;
    const response = this.meService.getProfileData(userId);
    return response;
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.meService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateMeDto: UpdateMeDto) {
    return this.meService.update(+id, updateMeDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.meService.remove(+id);
  }
}
