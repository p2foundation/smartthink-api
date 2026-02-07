import { Controller, Get, Param, Query, Post, Patch, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CoursesService } from './courses.service';
import { Region } from '../../common/decorators/region.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, JwtPayload } from '../../shared';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CreateModuleDto } from './dto/create-module.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';

@ApiTags('courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  @ApiOperation({ summary: 'List published courses (filtered by region)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'region', required: false, type: String })
  async findAll(
    @Region() regionCode: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.coursesService.findAll(regionCode, page ?? 1, limit ?? 20);
    return { success: true, ...result };
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get course details by slug' })
  async findBySlug(@Param('slug') slug: string) {
    const course = await this.coursesService.findBySlug(slug);
    return { success: true, data: course };
  }

  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new course (instructor/admin)' })
  async create(@CurrentUser() user: JwtPayload, @Body() dto: CreateCourseDto) {
    const course = await this.coursesService.createCourse(dto, user.sub);
    return { success: true, data: course };
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a course (owner/admin)' })
  async update(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateCourseDto) {
    const course = await this.coursesService.updateCourse(id, dto, user);
    return { success: true, data: course };
  }

  @Post(':id/modules')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Add module to course (owner/admin)' })
  async addModule(@CurrentUser() user: JwtPayload, @Param('id') courseId: string, @Body() dto: CreateModuleDto) {
    const module = await this.coursesService.createModule(courseId, dto, user);
    return { success: true, data: module };
  }

  @Post('modules/:id/lessons')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.CONTENT_MANAGER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Add lesson to module (owner/admin)' })
  async addLesson(@CurrentUser() user: JwtPayload, @Param('id') moduleId: string, @Body() dto: CreateLessonDto) {
    const lesson = await this.coursesService.createLesson(moduleId, dto, user);
    return { success: true, data: lesson };
  }
}
