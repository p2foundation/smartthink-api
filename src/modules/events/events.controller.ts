import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List events and live sessions' })
  @ApiQuery({ name: 'region', required: false, type: String })
  async list(@Query('region') region?: string) {
    const events = await this.eventsService.list(region);
    return { success: true, data: events };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event by ID' })
  async getById(@Param('id') id: string) {
    const event = await this.eventsService.getById(id);
    return { success: true, data: event };
  }

  @Post()
  @ApiOperation({ summary: 'Create an event with a live session placeholder' })
  async create(@Body() dto: CreateEventDto) {
    const event = await this.eventsService.create(dto);
    return { success: true, data: event };
  }
}
