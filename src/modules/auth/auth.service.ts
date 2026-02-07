import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { EmailService } from '../../common/email/email.service';
import { AuditService } from '../../common/audit/audit.service';
import type { RegisterInput, LoginInput, JwtPayload, AuthResponse, AuthTokens } from '../../shared';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
    private readonly auditService: AuditService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResponse> {
    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password with argon2
    const passwordHash = await argon2.hash(input.password);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
        regionCode: input.regionCode ?? 'GH',
      },
    });

    await this.createEmailVerification(user.id, user.email, user.firstName);

    this.logger.log(`New user registered: ${user.email} (${user.regionCode})`);
    await this.auditService.log({
      actorId: user.id,
      action: 'auth.register',
      entity: 'User',
      entityId: user.id,
      metadata: { email: user.email },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? undefined,
        role: user.role as JwtPayload['role'],
        regionCode: user.regionCode as JwtPayload['regionCode'],
        avatarUrl: user.avatarUrl ?? undefined,
        isVerified: user.isVerified,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorMethod: user.twoFactorMethod as any,
        whatsappOptIn: user.whatsappOptIn,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      verificationRequired: true,
    };
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await argon2.verify(user.passwordHash, input.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isVerified) {
      await this.createEmailVerification(user.id, user.email, user.firstName);
      throw new ForbiddenException('Email not verified. Check your inbox for verification.');
    }

    const adminRoles = new Set(['ADMIN', 'SUPER_ADMIN', 'CONTENT_MANAGER']);
    if (adminRoles.has(user.role) && !user.twoFactorEnabled) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { twoFactorEnabled: true, twoFactorMethod: 'EMAIL', twoFactorSecret: null },
      });
    }

    if (user.twoFactorEnabled) {
      const mfaToken = await this.generateMfaToken({
        sub: user.id,
        email: user.email,
        role: user.role as JwtPayload['role'],
        regionCode: user.regionCode as JwtPayload['regionCode'],
      });
      await this.createTwoFactorCode(user.id, user.email, user.firstName);
      return { mfaRequired: true, mfaToken };
    }

    // Generate tokens
    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      role: user.role as JwtPayload['role'],
      regionCode: user.regionCode as JwtPayload['regionCode'],
    });

    // Store refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? undefined,
        role: user.role as JwtPayload['role'],
        regionCode: user.regionCode as JwtPayload['regionCode'],
        avatarUrl: user.avatarUrl ?? undefined,
        isVerified: user.isVerified,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorMethod: user.twoFactorMethod as any,
        whatsappOptIn: user.whatsappOptIn,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      tokens,
    };
  }

  async verifyEmail(token: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    const record = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          isVerified: true,
          emailVerifiedAt: new Date(),
        },
      }),
      this.prisma.emailVerificationToken.delete({ where: { id: record.id } }),
    ]);

    await this.emailService.sendWelcomeEmail(record.user.email, record.user.firstName);
    await this.auditService.log({
      actorId: record.userId,
      action: 'auth.verify_email',
      entity: 'User',
      entityId: record.userId,
    });
  }

  async enableTwoFactor(userId: string, method = 'EMAIL') {
    if (method !== 'EMAIL') {
      throw new BadRequestException('Only EMAIL two-factor is supported right now');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true, twoFactorMethod: 'EMAIL', twoFactorSecret: null },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'auth.2fa_enable',
      entity: 'User',
      entityId: userId,
      metadata: { method: 'EMAIL' },
    });
  }

  async disableTwoFactor(userId: string) {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: false, twoFactorMethod: null, twoFactorSecret: null },
      }),
      this.prisma.twoFactorCode.deleteMany({ where: { userId } }),
    ]);

    await this.auditService.log({
      actorId: userId,
      action: 'auth.2fa_disable',
      entity: 'User',
      entityId: userId,
    });
  }

  async verifyTwoFactor(mfaToken: string, code: string): Promise<AuthResponse> {
    const payload = await this.verifyMfaToken(mfaToken);
    if (payload.type !== 'mfa') {
      throw new UnauthorizedException('Invalid MFA token');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.twoFactorEnabled) {
      throw new UnauthorizedException('Two-factor authentication not enabled');
    }

    const currentCode = await this.prisma.twoFactorCode.findFirst({
      where: { userId: user.id, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!currentCode || currentCode.expiresAt < new Date()) {
      throw new UnauthorizedException('Verification code expired');
    }

    if (currentCode.attempts >= 5) {
      await this.prisma.twoFactorCode.update({
        where: { id: currentCode.id },
        data: { usedAt: new Date() },
      });
      throw new UnauthorizedException('Too many attempts');
    }

    const codeHash = this.hashToken(code);
    if (codeHash !== currentCode.codeHash) {
      await this.prisma.twoFactorCode.update({
        where: { id: currentCode.id },
        data: { attempts: currentCode.attempts + 1 },
      });
      throw new UnauthorizedException('Invalid verification code');
    }

    await this.prisma.twoFactorCode.update({
      where: { id: currentCode.id },
      data: { usedAt: new Date() },
    });

    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      role: user.role as JwtPayload['role'],
      regionCode: user.regionCode as JwtPayload['regionCode'],
    });

    await this.storeRefreshToken(user.id, tokens.refreshToken);

    await this.auditService.log({
      actorId: user.id,
      action: 'auth.2fa_verify',
      entity: 'User',
      entityId: user.id,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone ?? undefined,
        role: user.role as JwtPayload['role'],
        regionCode: user.regionCode as JwtPayload['regionCode'],
        avatarUrl: user.avatarUrl ?? undefined,
        isVerified: user.isVerified,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
        twoFactorEnabled: user.twoFactorEnabled,
        twoFactorMethod: user.twoFactorMethod as any,
        whatsappOptIn: user.whatsappOptIn,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      tokens,
    };
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    await this.emailService.sendPasswordResetEmail(user.email, user.firstName, token);
    await this.auditService.log({
      actorId: user.id,
      action: 'auth.password_reset_requested',
      entity: 'User',
      entityId: user.id,
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.expiresAt < new Date() || record.usedAt) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await argon2.hash(password);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.deleteMany({ where: { userId: record.userId } }),
    ]);

    await this.auditService.log({
      actorId: record.userId,
      action: 'auth.password_reset_completed',
      entity: 'User',
      entityId: record.userId,
    });
  }

  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    // Find and validate stored refresh token
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (storedToken.expiresAt < new Date()) {
      // Clean up expired token
      await this.prisma.refreshToken.delete({ where: { id: storedToken.id } });
      throw new UnauthorizedException('Refresh token expired');
    }

    // Delete old refresh token (rotate)
    await this.prisma.refreshToken.delete({ where: { id: storedToken.id } });

    // Generate new tokens
    const { user } = storedToken;
    const tokens = await this.generateTokens({
      sub: user.id,
      email: user.email,
      role: user.role as JwtPayload['role'],
      regionCode: user.regionCode as JwtPayload['regionCode'],
    });

    // Store new refresh token
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  async logout(userId: string): Promise<void> {
    // Delete all refresh tokens for user
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }

  // ---- Private helpers ----

  private async generateTokens(payload: JwtPayload): Promise<AuthTokens> {
    const tokenPayload = { ...payload } as Record<string, unknown>;
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(tokenPayload, {
        secret: this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-secret',
        expiresIn: this.config.get<string>('JWT_ACCESS_EXPIRATION', '15m') as any,
      }),
      this.jwtService.signAsync(tokenPayload, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET') ?? 'dev-refresh-secret',
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRATION', '7d') as any,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async generateMfaToken(payload: JwtPayload): Promise<string> {
    return this.jwtService.signAsync(
      { ...payload, type: 'mfa' },
      {
        secret: this.config.get<string>('JWT_MFA_SECRET') ?? this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-secret',
        expiresIn: this.config.get<string>('JWT_MFA_EXPIRATION', '10m') as any,
      },
    );
  }

  private async verifyMfaToken(token: string): Promise<JwtPayload & { type?: string }> {
    return this.jwtService.verifyAsync(token, {
      secret: this.config.get<string>('JWT_MFA_SECRET') ?? this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-secret',
    }) as Promise<JwtPayload & { type?: string }>;
  }

  private async createEmailVerification(userId: string, email: string, firstName: string): Promise<void> {
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.emailVerificationToken.deleteMany({ where: { userId } });
    await this.prisma.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    });

    await this.emailService.sendVerificationEmail(email, firstName, token);
  }

  private async createTwoFactorCode(userId: string, email: string, firstName: string): Promise<void> {
    const code = (Math.floor(100000 + Math.random() * 900000)).toString();
    const codeHash = this.hashToken(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.prisma.twoFactorCode.deleteMany({ where: { userId } });
    await this.prisma.twoFactorCode.create({
      data: { userId, codeHash, expiresAt },
    });

    await this.emailService.sendTwoFactorCode(email, firstName, code);
  }

  private hashToken(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private async storeRefreshToken(userId: string, token: string): Promise<void> {
    const expiresIn = this.config.get<string>('JWT_REFRESH_EXPIRATION', '7d');
    const expiresAt = new Date();

    // Parse duration string (e.g., '7d', '24h')
    const match = expiresIn.match(/^(\d+)([dhms])$/);
    if (match) {
      const [, value, unit] = match;
      const multipliers: Record<string, number> = {
        d: 86400000,
        h: 3600000,
        m: 60000,
        s: 1000,
      };
      expiresAt.setTime(expiresAt.getTime() + parseInt(value!) * (multipliers[unit!] ?? 86400000));
    } else {
      // Default to 7 days
      expiresAt.setDate(expiresAt.getDate() + 7);
    }

    await this.prisma.refreshToken.create({
      data: {
        token,
        userId,
        expiresAt,
      },
    });
  }
}
