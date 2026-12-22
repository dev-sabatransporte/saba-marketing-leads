import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  reminderChannelResponseSchema,
  reminderPageQuerySchema,
  reminderRuleResponseSchema,
  reminderSendsQuerySchema,
  reminderSendsResponseSchema,
  reminderStageParamsSchema,
  reminderTestResponseSchema,
  reminderTotalsResponseSchema,
  saveSmsReminderTemplateSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  type TReminderChannelResponse,
  type TReminderRuleResponse,
  type TReminderSendsResponse,
  type TReminderTestResponse,
  type TReminderTotalsResponse,
  type TSmsRemindersResponse,
  type TSmsReminderTemplateResponse,
  type TUpcomingRemindersResponse,
  upcomingRemindersResponseSchema,
  updateReminderChannelSchema,
  updateReminderRuleSchema,
} from '@repo/schemas';
import { RequirePermissions } from '../../../../shared/decorators/RequirePermissions';
import {
  ZodApiBody,
  ZodApiResponse,
} from '../../../../shared/decorators/zodSwagger';
import { createZodDto } from '../../../../shared/utils/createZodDto';
import { SessionToken } from '../../../auth/infrastructure/web/SessionToken';
import type { SmsRemindersPort } from '../../application/ports/SmsRemindersPort';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';
import {
  toChannelResponse,
  toRuleResponse,
  toSendsResponse,
  toTestResponse,
  toTotalsResponse,
  toUpcomingResponse,
} from './ReminderChannelPresenter';
import {
  toSmsRemindersResponse,
  toTemplateResponse,
} from './SmsRemindersPresenter';

class StageParamsDto extends createZodDto(reminderStageParamsSchema) {}
class PageQueryDto extends createZodDto(reminderPageQuerySchema) {}
class SendsQueryDto extends createZodDto(reminderSendsQuerySchema) {}
class UpdateChannelDto extends createZodDto(updateReminderChannelSchema) {}
class UpdateRuleDto extends createZodDto(updateReminderRuleSchema) {}
class SaveTemplateDto extends createZodDto(saveSmsReminderTemplateSchema) {}

/** Each test is a real, paid SMS. */
const TEST_THROTTLE = { global: { limit: 10, ttl: 60_000 } };

@ApiTags('collections')
@RequirePermissions({
  permissions: ['collections:access', 'collections:sms_reminders'],
})
@Controller('collections/reminders/sms')
export class SmsRemindersController {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.SmsReminders)
    private readonly reminders: SmsRemindersPort
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Recordatorios por SMS: interruptor, etapas y plantillas',
    description: 'Se leen del servidor de Saba con la sesión del agente.',
  })
  @ZodApiResponse(HttpStatus.OK, smsRemindersResponseSchema)
  async read(@SessionToken() token: string): Promise<TSmsRemindersResponse> {
    return toSmsRemindersResponse(await this.reminders.read(token));
  }

  @Patch()
  @ApiOperation({ summary: 'Enciende o apaga el canal SMS' })
  @ZodApiBody(updateReminderChannelSchema)
  @ZodApiResponse(HttpStatus.OK, reminderChannelResponseSchema)
  async updateChannel(
    @Body() body: UpdateChannelDto,
    @SessionToken() token: string
  ): Promise<TReminderChannelResponse> {
    return toChannelResponse(
      await this.reminders.setEnabled(body.enabled, token)
    );
  }

  @Get('totals')
  @ApiOperation({ summary: 'Total histórico de SMS enviados y fallidos' })
  @ZodApiResponse(HttpStatus.OK, reminderTotalsResponseSchema)
  async readTotals(
    @SessionToken() token: string
  ): Promise<TReminderTotalsResponse> {
    return toTotalsResponse(await this.reminders.readTotals(token));
  }

  @Get('sends')
  @ApiOperation({
    summary: 'Historial de SMS, del más nuevo al más viejo',
    description:
      'De 20 en 20. `from` y `to` son días de Caracas (AAAA-MM-DD), los dos incluidos.',
  })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ApiQuery({ name: 'from', type: String, required: false })
  @ApiQuery({ name: 'to', type: String, required: false })
  @ApiQuery({ name: 'status', enum: ['sent', 'failed'], required: false })
  @ZodApiResponse(HttpStatus.OK, reminderSendsResponseSchema)
  async listSends(
    @Query() { page, ...filters }: SendsQueryDto,
    @SessionToken() token: string
  ): Promise<TReminderSendsResponse> {
    return toSendsResponse(
      await this.reminders.listSends(page, filters, token)
    );
  }

  @Get('stages/:slug/upcoming')
  @ApiOperation({
    summary: 'Quiénes reciben hoy el SMS de una etapa, y con qué mensaje',
    description:
      'De 20 en 20. Con el canal o la etapa apagados la lista sale vacía.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ZodApiResponse(HttpStatus.OK, upcomingRemindersResponseSchema)
  async listUpcoming(
    @Param() { slug }: StageParamsDto,
    @Query() { page }: PageQueryDto,
    @SessionToken() token: string
  ): Promise<TUpcomingRemindersResponse> {
    return toUpcomingResponse(
      await this.reminders.listUpcoming(slug, page, token)
    );
  }

  @Patch('stages/:slug')
  @ApiOperation({
    summary: 'Enciende o apaga una etapa, o cambia su hora de envío',
    description: 'Solo lo que cambia. La hora va en hora de Caracas.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiBody(updateReminderRuleSchema)
  @ZodApiResponse(HttpStatus.OK, reminderRuleResponseSchema)
  async updateRule(
    @Param() { slug }: StageParamsDto,
    @Body() body: UpdateRuleDto,
    @SessionToken() token: string
  ): Promise<TReminderRuleResponse> {
    return toRuleResponse(await this.reminders.updateRule(slug, body, token));
  }

  @Put('stages/:slug/template')
  @ApiOperation({
    summary: 'Guarda la plantilla de una etapa',
    description:
      'Máximo 160 caracteres, medidos con las variables llenas con los datos de ejemplo.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiBody(saveSmsReminderTemplateSchema)
  @ZodApiResponse(HttpStatus.OK, smsReminderTemplateResponseSchema)
  async saveTemplate(
    @Param() { slug }: StageParamsDto,
    @Body() { message }: SaveTemplateDto,
    @SessionToken() token: string
  ): Promise<TSmsReminderTemplateResponse> {
    return toTemplateResponse(
      await this.reminders.saveTemplate({ slug, message }, token)
    );
  }

  @Post('stages/:slug/test')
  @HttpCode(HttpStatus.OK)
  @Throttle(TEST_THROTTLE)
  @ApiOperation({
    summary: 'Envía un SMS de prueba con la plantilla guardada',
    description:
      'Va al número de prueba de Saba, nunca a un cliente. Con el canal apagado responde 409.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiResponse(HttpStatus.OK, reminderTestResponseSchema)
  async sendTest(
    @Param() { slug }: StageParamsDto,
    @SessionToken() token: string
  ): Promise<TReminderTestResponse> {
    return toTestResponse(await this.reminders.sendTest(slug, token));
  }
}
