import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        regionCode: true,
        avatarUrl: true,
        isVerified: true,
        emailVerifiedAt: true,
        twoFactorEnabled: true,
        twoFactorMethod: true,
        whatsappOptIn: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          regionCode: true,
          isVerified: true,
        emailVerifiedAt: true,
        twoFactorEnabled: true,
        twoFactorMethod: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count(),
    ]);

    return {
      data: users,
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

  async updateProfile(userId: string, data: { firstName?: string; lastName?: string; phone?: string; whatsappOptIn?: boolean }) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        regionCode: true,
        avatarUrl: true,
        isVerified: true,
        emailVerifiedAt: true,
        twoFactorEnabled: true,
        twoFactorMethod: true,
        whatsappOptIn: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }
}
