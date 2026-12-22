import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Param,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  reminderApplicationParamsSchema,
  reminderPageQuerySchema,
  reminderSendsResponseSchema,
  type TReminderSendsResponse,
} from '@repo/schemas';
import { RequirePermissions } from '../../../../shared/decorators/RequirePermissions';
import { ZodApiResponse } from '../../../../shared/decorators/zodSwagger';
import { createZodDto } from '../../../../shared/utils/createZodDto';
import { SessionToken } from '../../../auth/infrastructure/web/SessionToken';
import type { CustomerSendsPort } from '../../application/ports/CustomerSendsPort';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';
import { toSendsResponse } from './ReminderChannelPresenter';

class ApplicationParamsDto extends createZodDto(
  reminderApplicationParamsSchema
) {}
class PageQueryDto extends createZodDto(reminderPageQuerySchema) {}

/** It covers the three channels, so it asks for no channel's permission, like Saba. */
@ApiTags('collections')
@RequirePermissions({ permissions: ['collections:access'] })
@Controller('collections/reminders/applications')
export class CustomerSendsController {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.CustomerSends)
    private readonly customerSends: CustomerSendsPort
  ) {}

  @Get(':applicationId/sends')
  @ApiOperation({
    summary: 'Recordatorios enviados a un cliente por SMS, email y push',
    description: 'Del más nuevo al más viejo, de 20 en 20.',
  })
  @ApiParam({ name: 'applicationId', type: String })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ZodApiResponse(HttpStatus.OK, reminderSendsResponseSchema)
  async listSends(
    @Param() { applicationId }: ApplicationParamsDto,
    @Query() { page }: PageQueryDto,
    @SessionToken() token: string
  ): Promise<TReminderSendsResponse> {
    return toSendsResponse(
      await this.customerSends.listSends(applicationId, page, token)
    );
  }
}
