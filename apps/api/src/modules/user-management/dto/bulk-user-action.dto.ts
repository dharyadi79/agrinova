import { IsArray, IsEnum, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum BulkUserAction {
  ACTIVATE = 'activate',
  DEACTIVATE = 'deactivate',
  SUSPEND = 'suspend',
  DELETE = 'delete',
}

export class BulkUserActionDto {
  @ApiProperty({ description: 'Array of user IDs to perform action on', type: [String] })
  @IsArray()
  @IsUUID('all', { each: true })
  userIds: string[];

  @ApiProperty({ description: 'Action to perform', enum: BulkUserAction })
  @IsEnum(BulkUserAction)
  action: BulkUserAction;
}