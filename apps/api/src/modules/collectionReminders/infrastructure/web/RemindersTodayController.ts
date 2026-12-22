import { Controller, Get, HttpStatus, Inject } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  remindersTodayResponseSchema,
  type TRemindersTodayResponse,
} from '@repo/schemas';
import { RequirePermissions } from '../../../../shared/decorators/RequirePermissions';
import { ZodApiResponse } from '../../../../shared/decorators/zodSwagger';
import { SessionToken } from '../../../auth/infrastructure/web/SessionToken';
import type { RemindersTodayPort } from '../../application/ports/RemindersTodayPort';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';
import { toTodayResponse } from './ReminderChannelPresenter';

/** It covers the three channels, so it asks for no channel's permission, like Saba. */
@ApiTags('collections')
@RequirePermissions({ permissions: ['collections:access'] })
@Controller('collections/reminders/today')
export class RemindersTodayController {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.RemindersToday)
    private readonly remindersToday: RemindersTodayPort
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Recordatorios enviados y fallidos hoy por SMS, email y push',
    description: 'Hoy es el día de Caracas. Las pruebas no cuentan.',
  })
  @ZodApiResponse(HttpStatus.OK, remindersTodayResponseSchema)
  async read(@SessionToken() token: string): Promise<TRemindersTodayResponse> {
    return toTodayResponse(await this.remindersToday.readToday(token));
  }
}
