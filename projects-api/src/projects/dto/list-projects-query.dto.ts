import { ProjectStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const SORT_FIELDS = ['createdAt', 'updatedAt', 'name'] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_ORDERS)[number];

export const DEFAULT_PAGE = 1;
export const DEFAULT_SIZE = 10;
export const MAX_SIZE = 100;

/** Рядок із цілого числа -> number; усе інше ("abc", "1.5", "1e1") -> NaN, що не пройде @IsInt. */
const toStrictInt = ({ value }: { value: unknown }) => {
  if (value === undefined) return undefined;
  return typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : NaN;
};

export class ListProjectsQueryDto {
  @IsOptional()
  @Transform(toStrictInt)
  @IsInt({ message: 'page має бути цілим числом' })
  @Min(1, { message: 'page має бути не менше 1' })
  page?: number;

  @IsOptional()
  @Transform(toStrictInt)
  @IsInt({ message: 'size має бути цілим числом' })
  @Min(1, { message: 'size має бути не менше 1' })
  @Max(MAX_SIZE, { message: `size має бути не більше ${MAX_SIZE}` })
  size?: number;

  @IsOptional()
  @IsEnum(ProjectStatus, { message: `status має бути одним зі значень: ${Object.values(ProjectStatus).join(', ')}` })
  status?: ProjectStatus;

  @IsOptional()
  @IsUUID('all', { message: 'assigneeId має бути UUID' })
  assigneeId?: string;

  @IsOptional()
  @IsIn(SORT_FIELDS, { message: `sort має бути одним зі значень: ${SORT_FIELDS.join(', ')}` })
  sort?: SortField;

  @IsOptional()
  @IsIn(SORT_ORDERS, { message: `order має бути одним зі значень: ${SORT_ORDERS.join(', ')}` })
  order?: SortDirection;
}
