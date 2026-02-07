import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import type { JwtPayload } from '../../shared';

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async findAll(regionCode?: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { status: 'PUBLISHED' };

    if (regionCode) {
      where.regions = {
        some: { regionCode },
      };
    }

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip,
        take: limit,
        include: {
          instructor: {
            select: { id: true, firstName: true, lastName: true, avatarUrl: true },
          },
          category: { select: { id: true, name: true, slug: true } },
          regions: true,
          _count: { select: { modules: true, enrollments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      data: courses,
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

  async findBySlug(slug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: {
        instructor: {
          select: { id: true, firstName: true, lastName: true, avatarUrl: true },
        },
        category: true,
        regions: true,
        modules: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  async createCourse(
    input: {
      title: string;
      slug: string;
      description: string;
      shortDescription?: string;
      thumbnailUrl?: string;
      level?: string;
      categoryId?: string;
      tags?: string[];
      prerequisites?: string[];
      regionPrices?: Array<{
        regionCode: string;
        price: number;
        currency: string;
        originalPrice?: number;
        discountPercentage?: number;
      }>;
    },
    instructorId: string,
  ) {
    const course = await this.prisma.course.create({
      data: {
        title: input.title,
        slug: input.slug,
        description: input.description,
        shortDescription: input.shortDescription,
        thumbnailUrl: input.thumbnailUrl,
        level: (input.level as any) ?? undefined,
        categoryId: input.categoryId,
        tags: input.tags ?? [],
        prerequisites: input.prerequisites ?? [],
        instructorId,
        status: 'DRAFT',
        reviewStatus: 'PENDING',
        regions: input.regionPrices
          ? {
              create: input.regionPrices.map((r) => ({
                regionCode: r.regionCode,
                price: r.price,
                currency: r.currency,
                originalPrice: r.originalPrice,
                discountPercentage: r.discountPercentage,
              })),
            }
          : undefined,
      },
      include: { regions: true },
    });

    await this.audit.log({
      actorId: instructorId,
      action: 'course.create',
      entity: 'Course',
      entityId: course.id,
      metadata: { slug: course.slug },
    });

    return course;
  }

  async updateCourse(
    courseId: string,
    input: {
      title?: string;
      description?: string;
      shortDescription?: string;
      thumbnailUrl?: string;
      level?: string;
      status?: string;
      reviewStatus?: string;
      categoryId?: string;
      tags?: string[];
      prerequisites?: string[];
    },
    actor: JwtPayload,
  ) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const adminRoles = new Set(['CONTENT_MANAGER', 'ADMIN', 'SUPER_ADMIN']);
    const isAdmin = adminRoles.has(actor.role);
    const isOwner = course.instructorId === actor.sub;

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('You do not have permission to edit this course');
    }

    const data: Record<string, unknown> = {
      title: input.title,
      description: input.description,
      shortDescription: input.shortDescription,
      thumbnailUrl: input.thumbnailUrl,
      level: input.level,
      categoryId: input.categoryId,
      tags: input.tags,
      prerequisites: input.prerequisites,
    };

    if (isAdmin) {
      if (input.reviewStatus) {
        data.reviewStatus = input.reviewStatus;
        data.reviewedById = actor.sub;
        data.reviewedAt = new Date();
      }
      if (input.status) {
        if (input.status === 'PUBLISHED' && input.reviewStatus !== 'APPROVED' && course.reviewStatus !== 'APPROVED') {
          throw new BadRequestException('Course must be approved before publishing');
        }
        data.status = input.status;
      }
    } else {
      // Instructors can edit content but cannot publish/approve
      data.status = 'DRAFT';
      data.reviewStatus = 'PENDING';
    }

    const updated = await this.prisma.course.update({
      where: { id: courseId },
      data,
    });

    await this.audit.log({
      actorId: actor.sub,
      action: 'course.update',
      entity: 'Course',
      entityId: courseId,
      metadata: { status: updated.status, reviewStatus: updated.reviewStatus },
    });

    return updated;
  }

  async createModule(courseId: string, input: { title: string; description?: string; order?: number }, actor: JwtPayload) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const adminRoles = new Set(['CONTENT_MANAGER', 'ADMIN', 'SUPER_ADMIN']);
    const isAdmin = adminRoles.has(actor.role);
    const isOwner = course.instructorId === actor.sub;
    if (!isAdmin && !isOwner) throw new ForbiddenException('You do not have permission to edit this course');

    const module = await this.prisma.module.create({
      data: {
        title: input.title,
        description: input.description,
        order: input.order ?? 0,
        courseId,
      },
    });

    await this.audit.log({
      actorId: actor.sub,
      action: 'course.module_create',
      entity: 'Module',
      entityId: module.id,
      metadata: { courseId },
    });

    return module;
  }

  async createLesson(
    moduleId: string,
    input: {
      title: string;
      content?: string;
      videoUrl?: string;
      thumbnailUrl?: string;
      mediaUrls?: Record<string, unknown>;
      duration?: number;
      order?: number;
      type?: string;
    },
    actor: JwtPayload,
  ) {
    const module = await this.prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: true },
    });
    if (!module) throw new NotFoundException('Module not found');

    const adminRoles = new Set(['CONTENT_MANAGER', 'ADMIN', 'SUPER_ADMIN']);
    const isAdmin = adminRoles.has(actor.role);
    const isOwner = module.course.instructorId === actor.sub;
    if (!isAdmin && !isOwner) throw new ForbiddenException('You do not have permission to edit this course');

    const lesson = await this.prisma.lesson.create({
      data: {
        title: input.title,
        content: input.content,
        videoUrl: input.videoUrl,
        thumbnailUrl: input.thumbnailUrl,
        mediaUrls: input.mediaUrls as any,
        duration: input.duration ?? 0,
        order: input.order ?? 0,
        type: (input.type as any) ?? 'TEXT',
        moduleId,
      },
    });

    await this.audit.log({
      actorId: actor.sub,
      action: 'course.lesson_create',
      entity: 'Lesson',
      entityId: lesson.id,
      metadata: { moduleId },
    });

    return lesson;
  }
}
