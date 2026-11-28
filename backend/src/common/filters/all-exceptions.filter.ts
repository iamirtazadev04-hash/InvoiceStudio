import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  CORRELATION_ID_HEADER,
  formatLogEvent,
  redactSensitiveData,
  resolveCorrelationId,
  sanitizeLogText,
  sanitizeUrlPath,
} from '../logging/log-redaction';

type RequestWithCorrelation = Request & { correlationId?: string };

function getHttpErrorStatus(exception: unknown): number {
  if (exception instanceof HttpException) {
    return exception.getStatus();
  }
  if (exception !== null && typeof exception === 'object') {
    const record = exception as Record<string, unknown>;
    const candidate =
      typeof record.statusCode === 'number'
        ? record.statusCode
        : typeof record.status === 'number'
          ? record.status
          : undefined;
    if (candidate !== undefined && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }
  return HttpStatus.INTERNAL_SERVER_ERROR;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithCorrelation>();
    const correlationId =
      request.correlationId ??
      resolveCorrelationId(request.headers[CORRELATION_ID_HEADER]);

    response.setHeader('X-Correlation-Id', correlationId);

    const status = getHttpErrorStatus(exception);
    let message: unknown = 'An unexpected error occurred';
    let fieldErrors: Record<string, string> | undefined;
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'object' && res !== null && 'message' in res) {
        const responseBody = res as Record<string, unknown>;
        message = responseBody.message;
        if (
          responseBody.fieldErrors &&
          typeof responseBody.fieldErrors === 'object' &&
          !Array.isArray(responseBody.fieldErrors)
        ) {
          fieldErrors = responseBody.fieldErrors as Record<string, string>;
        }
      } else {
        message = res;
      }
    } else if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
      message = 'Request payload is too large';
    }

    const safePath = sanitizeUrlPath(request.originalUrl || request.url);
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const rawStack =
        exception instanceof Error ? sanitizeLogText(exception.stack ?? exception.message) : undefined;
      this.logger.error(
        formatLogEvent({
          event: 'unhandled_exception',
          correlationId,
          method: request.method,
          path: safePath,
          statusCode: status,
          error: exception instanceof Error ? sanitizeLogText(exception.message) : 'Unknown error',
        }),
        rawStack,
      );
    } else {
      this.logger.warn(
        formatLogEvent({
          event: 'http_exception',
          correlationId,
          method: request.method,
          path: safePath,
          statusCode: status,
          message: redactSensitiveData(message),
        }),
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
      correlationId,
    });
  }
}
