import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';

import { AUDIT_KEY, AuditOptions, SKIP_AUDIT_KEY } from '../common/decorators';
import type { RequestWithUser } from '../common/types';

import { AuditService } from './audit.service';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Audits every successful write (actor, action, entity, IP, timestamp via createdAt) and any read
 * handler explicitly decorated with @Audited. Request bodies are never stored.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const options = this.reflector.get<AuditOptions | undefined>(AUDIT_KEY, context.getHandler());
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const isWrite = WRITE_METHODS.has(request.method);

    if (skip || (!isWrite && !options)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap((result: unknown) => {
        const path = request.originalUrl.split('?')[0] ?? request.originalUrl;
        const entityType = options?.entityType ?? this.entityTypeFromPath(path);
        const resultId =
          typeof result === 'object' && result !== null && 'id' in result
            ? String((result as { id: unknown }).id)
            : null;
        void this.audit.record({
          actorId: request.user?.id ?? null,
          action: options?.action ?? `${request.method} ${path}`,
          entityType,
          entityId: request.params?.id ?? resultId,
          metadata: { method: request.method, path },
          ip: request.ip ?? null,
        });
      }),
    );
  }

  private entityTypeFromPath(path: string): string {
    const segment = path.replace(/^\/api\/v\d+\//, '').split('/')[0] ?? 'unknown';
    return segment.length > 0 ? segment : 'unknown';
  }
}
