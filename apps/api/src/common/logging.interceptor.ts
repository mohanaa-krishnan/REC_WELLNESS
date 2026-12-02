import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

/** Logs method, path (no query string), status and duration. Never logs bodies, headers or tokens. */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const started = Date.now();

    return next.handle().pipe(
      tap({
        next: () => this.log(request, response.statusCode, started),
        error: (error: { status?: number }) => this.log(request, error.status ?? 500, started),
      }),
    );
  }

  private log(request: Request, status: number, started: number): void {
    this.logger.log(`${request.method} ${request.path} ${status} ${Date.now() - started}ms`);
  }
}
