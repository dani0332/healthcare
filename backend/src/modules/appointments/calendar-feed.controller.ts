import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CalendarFeedService } from './calendar-feed.service';

/**
 * The public appointment feed.
 *
 * Its own controller, on its own path, for two reasons. `AppointmentsController` carries a
 * class-level JWT guard, and a calendar application refreshing a subscription has no
 * session to present — the token in the path is the credential. And a top-level path
 * cannot be swallowed by that controller's `:id` route, which is the kind of collision that
 * only shows up once someone actually subscribes.
 */
@ApiTags('calendar')
@Controller('calendar')
export class CalendarFeedController {
  constructor(private readonly calendarFeedService: CalendarFeedService) {}

  @Get(':token')
  async getFeed(@Param('token') token: string, @Res() response: Response) {
    const body = await this.calendarFeedService.buildFeed(token);

    response.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    response.setHeader('Content-Disposition', 'inline; filename="welluna-appointments.ics"');
    // Never held by anything in between: a subscription exists to reflect the current
    // schedule, and a shared cache would also be holding someone's calendar.
    response.setHeader('Cache-Control', 'private, no-store, max-age=0');
    response.send(body);
  }
}
