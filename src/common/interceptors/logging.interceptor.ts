import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PinoLogger } from 'nestjs-pino';

interface RequestWithId extends Request {
  requestId?: string;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(LoggingInterceptor.name);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<RequestWithId>();
    const { method, url, ip } = request;
    const userAgent = request.get('User-Agent') || '';
    const startTime = Date.now();
    const headerRequestId = request.headers['x-request-id'];
    const requestId =
      (Array.isArray(headerRequestId) ? headerRequestId[0] : headerRequestId) ||
      this.generateRequestId();

    // Add request ID to request for downstream use
    request.requestId = requestId;

    this.logger.info({
      requestId,
      method,
      url,
      ip,
      userAgent,
      type: 'request_start',
    }, 'Incoming Request');

    return next
      .handle()
      .pipe(
        tap({
          next: (data) => {
            const duration = Date.now() - startTime;
            this.logger.info({
              requestId,
              method,
              url,
              duration: `${duration}ms`,
              statusCode: context.switchToHttp().getResponse().statusCode,
              type: 'request_end',
            }, 'Request completed');
          },
          error: (error) => {
            const duration = Date.now() - startTime;
            this.logger.error({
              requestId,
              method,
              url,
              duration: `${duration}ms`,
              error: error.message,
              stack: error.stack,
              type: 'request_error',
            }, 'Request failed');
          },
        }),
      );
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
