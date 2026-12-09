import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';
import { RequestWithId } from './request-id.middleware';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
};

/** Єдиний формат помилок: { statusCode, code, message, requestId }. Деталі БД клієнту не віддаються. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<RequestWithId>();
    const body = this.toBody(exception);

    if (body.statusCode >= 500) {
      this.logger.error(`[${req.id}] ${exception instanceof Error ? exception.stack : String(exception)}`);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.warn(`[${req.id}] Prisma ${exception.code}`);
    }

    res.status(body.statusCode).json({ ...body, requestId: req.id });
  }

  private toBody(e: unknown): ErrorBody {
    if (e instanceof HttpException) {
      const statusCode = e.getStatus();
      const r = e.getResponse();
      if (typeof r === 'string') {
        return { statusCode, code: DEFAULT_CODES[statusCode] ?? 'HTTP_ERROR', message: r };
      }
      const o = r as { code?: string; message?: unknown; details?: unknown };
      const message = typeof o.message === 'string' ? o.message : 'Некоректний запит';
      return {
        statusCode,
        code: o.code ?? DEFAULT_CODES[statusCode] ?? 'HTTP_ERROR',
        message,
        ...(o.details !== undefined ? { details: o.details } : {}),
      };
    }

    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      switch (e.code) {
        case 'P2002':
          return { statusCode: 409, code: 'CONFLICT', message: 'Запис із такими даними вже існує' };
        case 'P2003':
          return { statusCode: 400, code: 'INVALID_REFERENCE', message: 'Вказаний пов’язаний запис не існує' };
        case 'P2025':
          return { statusCode: 404, code: 'NOT_FOUND', message: 'Запис не знайдено' };
      }
    }

    return { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Внутрішня помилка сервера' };
  }
}
