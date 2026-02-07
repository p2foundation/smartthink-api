import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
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

    return {
      users: {
        total: usersTotal,
        verified: usersVerified,
        byRole: usersByRole.map((r) => ({ role: r.role, count: r._count._all })),
      },
      courses: {
        total: coursesTotal,
        byStatus: coursesByStatus.map((r) => ({ status: r.status, count: r._count._all })),
        byReviewStatus: coursesByReview.map((r) => ({ status: r.reviewStatus, count: r._count._all })),
      },
      enrollments: {
        byStatus: enrollmentsByStatus.map((r) => ({ status: r.status, count: r._count._all })),
      },
      cms: {
        byStatus: cmsByStatus.map((r) => ({ status: r.status, count: r._count._all })),
      },
      events: {
        total: eventsTotal,
      },
      payments: {
        completedCount: paymentsCompleted,
        byCurrency: paymentsByCurrency.map((r) => ({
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
  }

  async auditLogs(params: { page?: number; limit?: number; actorId?: string; entity?: string; action?: string }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (params.actorId) where.actorId = params.actorId;
    if (params.entity) where.entity = params.entity;
    if (params.action) where.action = params.action;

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

    return {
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
  }
}
