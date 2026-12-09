import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateProjectDto {
  @Transform(trim)
  @IsString({ message: 'name має бути рядком' })
  @IsNotEmpty({ message: 'name обов’язкове' })
  @MaxLength(200, { message: 'name не довше 200 символів' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'description має бути рядком' })
  @MaxLength(2000, { message: 'description не довше 2000 символів' })
  description?: string;

  @IsOptional()
  @IsUUID('all', { message: 'assigneeId має бути UUID' })
  assigneeId?: string;

  /** Без авторизації власник передається в тілі; з авторизацією його треба брати з поточного користувача. */
  @IsUUID('all', { message: 'ownerId має бути UUID' })
  ownerId!: string;
}
