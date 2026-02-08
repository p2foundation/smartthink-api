import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { PinoLogger } from 'nestjs-pino';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    [key: string]: any;
  };
  requestId?: string;
}

@Injectable()
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(HttpExceptionFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<AuthenticatedRequest>();
    const requestId = request.requestId || 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: Record<string, string[]> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const resp = exceptionResponse as Record<string, unknown>;
        message = (resp.message as string) ?? message;
        if (Array.isArray(resp.message)) {
          errors = { validation: resp.message as string[] };
          message = 'Validation failed';
        }
      }

      // Log HTTP exceptions with structured data
      this.logger.warn({
        requestId,
        method: request.method,
        url: request.url,
        status,
        message,
        errors,
        userId: request.user?.id,
        ip: request.ip,
        userAgent: request.get('User-Agent'),
        type: 'http_exception',
      }, 'HTTP exception occurred');
    } else if (exception instanceof Error) {
      message = exception.message;
      
      // Log unexpected errors with full context
      this.logger.error({
        requestId,
        method: request.method,
        url: request.url,
        error: {
          name: exception.name,
          message: exception.message,
          stack: exception.stack,
        },
        userId: request.user?.id,
        ip: request.ip,
        userAgent: request.get('User-Agent'),
        body: request.body,
        headers: {
          'content-type': request.get('Content-Type'),
          authorization: request.get('Authorization') ? '[REDACTED]' : undefined,
        },
        type: 'unhandled_exception',
      }, 'Unhandled exception');
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      errors,
      path: request.url,
      timestamp: new Date().toISOString(),
      requestId,
    });
  }
}
