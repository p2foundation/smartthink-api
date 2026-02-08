import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PinoLogger } from 'nestjs-pino';

export interface AuditLogData {
  actorId: string;
  entity: string;
  entityId?: string;
  action: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditLoggerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuditLoggerService.name);
  }

  async log(data: AuditLogData): Promise<void> {
    try {
      const metadata: Record<string, any> = {
        ...data.metadata,
      };

      // Include old and new values in metadata if provided
      if (data.oldValues) {
        metadata.oldValues = data.oldValues;
      }
      if (data.newValues) {
        metadata.newValues = data.newValues;
      }

      await this.prisma.auditLog.create({
        data: {
          actorId: data.actorId,
          entity: data.entity,
          entityId: data.entityId,
          action: data.action,
          metadata,
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        },
      });

      this.logger.info('Audit log created', {
        type: 'audit',
        actorId: data.actorId,
        entity: data.entity,
        action: data.action,
        entityId: data.entityId,
      });
    } catch (error) {
      this.logger.error({
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        auditData: data,
        type: 'audit_error',
      }, 'Failed to create audit log');
    }
  }

  async logUserAction(
    userId: string,
    action: string,
    entity: string,
    entityId?: string,
    changes?: { old?: Record<string, any>; new?: Record<string, any> },
    request?: { ip?: string; userAgent?: string },
  ): Promise<void> {
    await this.log({
      actorId: userId,
      entity,
      entityId,
      action,
      oldValues: changes?.old,
      newValues: changes?.new,
      ipAddress: request?.ip,
      userAgent: request?.userAgent,
    });
  }
}
