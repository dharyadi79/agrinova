import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(OmitType(CreateUserDto, ['password', 'companyId'] as const)) {
  // All fields from CreateUserDto are optional for updates
  // Removed password and companyId as they should be updated through separate endpoints
}