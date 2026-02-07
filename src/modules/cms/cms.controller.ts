import { Controller, Get, Param, Query, Post, Patch, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CmsService } from './cms.service';
import { CreateCmsPageDto } from './dto/create-cms-page.dto';
import { UpdateCmsPageDto } from './dto/update-cms-page.dto';
import { Region } from '../../common/decorators/region.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, JwtPayload } from '../../shared';

@ApiTags('cms')
@Controller('cms')
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get('pages/:slug')
  @ApiOperation({ summary: 'Get published CMS page by slug' })
  async getPublished(@Param('slug') slug: string, @Region() regionCode: string) {
    const page = await this.cmsService.getPublishedBySlug(slug, regionCode);
    return { success: true, data: page };
  }

  @Get('pages')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiQuery({ name: 'region', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiOperation({ summary: 'List CMS pages (admin only)' })
  async listAll(@Query('region') region?: string, @Query('status') status?: string) {
    const pages = await this.cmsService.listAll(region, status);
    return { success: true, data: pages };
  }

  @Post('pages')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create CMS page' })
  async create(@CurrentUser() user: JwtPayload, @Body() dto: CreateCmsPageDto) {
    const page = await this.cmsService.create({ ...dto, actorId: user.sub });
    return { success: true, data: page };
  }

  @Patch('pages/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update CMS page' })
  async update(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateCmsPageDto) {
    const page = await this.cmsService.update(id, { ...dto, actorId: user.sub });
    return { success: true, data: page };
  }

  @Post('pages/:id/publish')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Publish CMS page' })
  async publish(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const page = await this.cmsService.publish(id, user.sub);
    return { success: true, data: page };
  }

  @Post('pages/:id/archive')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Archive CMS page' })
  async archive(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    const page = await this.cmsService.archive(id, user.sub);
    return { success: true, data: page };
  }
}
