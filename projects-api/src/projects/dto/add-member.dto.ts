import { MembershipRole } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export class AddMemberDto {
  @IsUUID('all', { message: 'userId має бути UUID' })
  userId!: string;

  @IsOptional()
  @IsEnum(MembershipRole, { message: `role має бути одним зі значень: ${Object.values(MembershipRole).join(', ')}` })
  role?: MembershipRole;
}
