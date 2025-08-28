import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, Length } from 'class-validator';

export class RequestPasswordResetDto {
  @ApiProperty({
    description: 'Email address to send password reset link',
    example: 'john.doe@agrinova.com',
  })
  @IsEmail()
  @IsNotEmpty()
  @Length(5, 100)
  email: string;
}