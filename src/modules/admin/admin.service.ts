import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { Logger, PinoLogger } from 'nestjs-pino';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AdminService.name);
  }

  async overview() {
    this.logger.info('Fetching admin dashboard overview', {
      type: 'admin_overview',
    });

    try {
      const [
        usersTotal,
        usersVerified,
        usersByRole,
        coursesTotal,
        coursesByStatus,
        coursesByReview,
        enrollmentsByStatus,
        cmsByStatus,
        eventsTotal,
        paymentsCompleted,
        paymentsByCurrency,
        recentUsers,
        recentCourses,
        recentPayments,
        recentAuditLogs,
      ] = await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { isVerified: true } }),
        this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
        this.prisma.course.count(),
        this.prisma.course.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.course.groupBy({ by: ['reviewStatus'], _count: { _all: true } }),
        this.prisma.enrollment.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.cMSPage.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.event.count(),
        this.prisma.payment.count({ where: { status: 'COMPLETED' } }),
        this.prisma.payment.groupBy({
          by: ['currency'],
          where: { status: 'COMPLETED' },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        this.prisma.user.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, email: true, firstName: true, lastName: true, role: true, createdAt: true },
        }),
        this.prisma.course.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, title: true, slug: true, status: true, reviewStatus: true, createdAt: true },
        }),
        this.prisma.payment.findMany({
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, amount: true, currency: true, status: true, provider: true, createdAt: true },
        }),
        this.prisma.auditLog.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { id: true, email: true, role: true } } },
        }),
      ]);

      const overview = {
        users: {
          total: usersTotal,
          verified: usersVerified,
          byRole: usersByRole.map((r: { role: string; _count: { _all: number } }) => ({ role: r.role, count: r._count._all })),
        },
        courses: {
          total: coursesTotal,
          byStatus: coursesByStatus.map((r: { status: string; _count: { _all: number } }) => ({ status: r.status, count: r._count._all })),
          byReviewStatus: coursesByReview.map((r: { reviewStatus: string; _count: { _all: number } }) => ({ status: r.reviewStatus, count: r._count._all })),
        },
        enrollments: {
          byStatus: enrollmentsByStatus.map((r: { status: string; _count: { _all: number } }) => ({ status: r.status, count: r._count._all })),
        },
        cms: {
          byStatus: cmsByStatus.map((r: { status: string; _count: { _all: number } }) => ({ status: r.status, count: r._count._all })),
        },
        events: {
          total: eventsTotal,
        },
        payments: {
          completedCount: paymentsCompleted,
          byCurrency: paymentsByCurrency.map((r: { currency: string; _sum: { amount: number | null }; _count: { _all: number } }) => ({
            currency: r.currency,
            totalAmount: r._sum.amount ?? 0,
            count: r._count._all,
          })),
        },
        recent: {
          users: recentUsers,
          courses: recentCourses,
          payments: recentPayments,
          auditLogs: recentAuditLogs,
        },
      };

      this.logger.info('Admin overview fetched successfully', {
        type: 'admin_overview_success',
        stats: {
          usersTotal,
          coursesTotal,
          eventsTotal,
          paymentsCompleted,
        },
      });

      return overview;
    } catch (error) {
      this.logger.error({
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        type: 'admin_overview_error',
      }, 'Failed to fetch admin overview');
      throw error;
    }
  }

  async auditLogs(params: { page?: number; limit?: number; actorId?: string; entity?: string; action?: string }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const skip = (page - 1) * limit;

    this.logger.info('Fetching audit logs', {
      type: 'audit_logs_fetch',
      params: { page, limit, actorId: params.actorId, entity: params.entity, action: params.action },
    });

    const where: Record<string, unknown> = {};
    if (params.actorId) where.actorId = params.actorId;
    if (params.entity) where.entity = params.entity;
    if (params.action) where.action = params.action;

    try {
      const [logs, total] = await Promise.all([
        this.prisma.auditLog.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { id: true, email: true, role: true } } },
        }),
        this.prisma.auditLog.count({ where }),
      ]);

      const result = {
        data: logs,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
          hasNextPage: page * limit < total,
          hasPrevPage: page > 1,
        },
      };

      this.logger.info('Audit logs fetched successfully', {
        type: 'audit_logs_success',
        total,
        page,
        limit,
      });

      return result;
    } catch (error) {
      this.logger.error({
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        type: 'audit_logs_error',
        params,
      }, 'Failed to fetch audit logs');
      throw error;
    }
  }
}
