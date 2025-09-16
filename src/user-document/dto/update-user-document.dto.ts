import { PartialType } from '@nestjs/swagger';
import { CreateUserDocumentDto } from './create-user-document.dto';

export class UpdateUserDocumentDto extends PartialType(CreateUserDocumentDto) {}
