import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';

@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getPublishedBySlug(slug: string, regionCode?: string) {
    const page = await this.prisma.cMSPage.findFirst({
      where: {
        slug,
        status: 'PUBLISHED',
        ...(regionCode ? { regionCode } : {}),
      },
    });

    if (!page) throw new NotFoundException('Page not found');
    return page;
  }

  async listAll(regionCode?: string, status?: string) {
    return this.prisma.cMSPage.findMany({
      where: {
        ...(regionCode ? { regionCode } : {}),
        ...(status ? { status: status as any } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async create(input: {
    slug: string;
    title: string;
    content: Record<string, unknown>;
    regionCode?: string;
    actorId?: string;
  }) {
    const page = await this.prisma.cMSPage.create({
      data: {
        slug: input.slug,
        title: input.title,
        content: input.content as any,
        regionCode: input.regionCode,
      },
    });

    await this.audit.log({
      actorId: input.actorId,
      action: 'cms.create',
      entity: 'CMSPage',
      entityId: page.id,
      metadata: { slug: page.slug },
    });

    return page;
  }

  async update(id: string, input: { title?: string; content?: Record<string, unknown>; actorId?: string }) {
    const page = await this.prisma.cMSPage.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title } : {}),
        ...(input.content ? { content: input.content as any } : {}),
      },
    });

    await this.audit.log({
      actorId: input.actorId,
      action: 'cms.update',
      entity: 'CMSPage',
      entityId: page.id,
      metadata: { slug: page.slug },
    });

    return page;
  }

  async publish(id: string, actorId?: string) {
    const page = await this.prisma.cMSPage.update({
      where: { id },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });

    await this.audit.log({
      actorId,
      action: 'cms.publish',
      entity: 'CMSPage',
      entityId: page.id,
      metadata: { slug: page.slug },
    });

    return page;
  }

  async archive(id: string, actorId?: string) {
    const page = await this.prisma.cMSPage.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });

    await this.audit.log({
      actorId,
      action: 'cms.archive',
      entity: 'CMSPage',
      entityId: page.id,
      metadata: { slug: page.slug },
    });

    return page;
  }
}
