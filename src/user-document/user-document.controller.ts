import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UserDocumentService } from './user-document.service';
import { CreateUserDocumentDto } from './dto/create-user-document.dto';
import { UpdateUserDocumentDto } from './dto/update-user-document.dto';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('User Documents')
@Controller('user-document')
export class UserDocumentController {
  constructor(private readonly userDocumentService: UserDocumentService) {}

  @Post()
  @ApiExcludeEndpoint()
  create(@Body() createUserDocumentDto: CreateUserDocumentDto) {
    return this.userDocumentService.create(createUserDocumentDto);
  }

  @Get()
  @ApiExcludeEndpoint()
  findAll() {
    return this.userDocumentService.findAll();
  }

  @Get(':id')
  @ApiExcludeEndpoint()
  findOne(@Param('id') id: string) {
    return this.userDocumentService.findOne(+id);
  }

  @Patch(':id')
  @ApiExcludeEndpoint()
  update(@Param('id') id: string, @Body() updateUserDocumentDto: UpdateUserDocumentDto) {
    return this.userDocumentService.update(+id, updateUserDocumentDto);
  }

  @Delete(':id')
  @ApiExcludeEndpoint()
  remove(@Param('id') id: string) {
    return this.userDocumentService.remove(+id);
  }
}
