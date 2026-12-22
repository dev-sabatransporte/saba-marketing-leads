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
  saveSmsReminderTemplateSchema,
  smsReminderChannelResponseSchema,
  smsReminderRuleResponseSchema,
  smsReminderSendsResponseSchema,
  smsReminderStageParamsSchema,
  smsRemindersResponseSchema,
  smsReminderTemplateResponseSchema,
  smsReminderTestResponseSchema,
  smsReminderTotalsResponseSchema,
  smsSendsQuerySchema,
  type TSmsReminderChannelResponse,
  type TSmsReminderRuleResponse,
  type TSmsReminderSendsResponse,
  type TSmsRemindersResponse,
  type TSmsReminderTemplateResponse,
  type TSmsReminderTestResponse,
  type TSmsReminderTotalsResponse,
  type TUpcomingSmsRemindersResponse,
  upcomingSmsRemindersResponseSchema,
  updateSmsReminderChannelSchema,
  updateSmsReminderRuleSchema,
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
  toSmsRemindersResponse,
  toTemplateResponse,
  toTestResponse,
  toTotalsResponse,
  toUpcomingResponse,
} from './SmsRemindersPresenter';

class StageParamsDto extends createZodDto(smsReminderStageParamsSchema) {}
class SendsQueryDto extends createZodDto(smsSendsQuerySchema) {}
class UpdateChannelDto extends createZodDto(updateSmsReminderChannelSchema) {}
class UpdateRuleDto extends createZodDto(updateSmsReminderRuleSchema) {}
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
  @ZodApiBody(updateSmsReminderChannelSchema)
  @ZodApiResponse(HttpStatus.OK, smsReminderChannelResponseSchema)
  async updateChannel(
    @Body() body: UpdateChannelDto,
    @SessionToken() token: string
  ): Promise<TSmsReminderChannelResponse> {
    return toChannelResponse(
      await this.reminders.setEnabled(body.enabled, token)
    );
  }

  @Get('totals')
  @ApiOperation({ summary: 'Total histórico de SMS enviados y fallidos' })
  @ZodApiResponse(HttpStatus.OK, smsReminderTotalsResponseSchema)
  async readTotals(
    @SessionToken() token: string
  ): Promise<TSmsReminderTotalsResponse> {
    return toTotalsResponse(await this.reminders.readTotals(token));
  }

  @Get('sends')
  @ApiOperation({
    summary: 'Historial de SMS, del más nuevo al más viejo',
    description: 'De 20 en 20.',
  })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ZodApiResponse(HttpStatus.OK, smsReminderSendsResponseSchema)
  async listSends(
    @Query() { page }: SendsQueryDto,
    @SessionToken() token: string
  ): Promise<TSmsReminderSendsResponse> {
    return toSendsResponse(await this.reminders.listSends(page, token));
  }

  @Get('stages/:slug/upcoming')
  @ApiOperation({
    summary: 'Quiénes reciben hoy el SMS de una etapa, y con qué mensaje',
    description:
      'De 20 en 20. Con el canal o la etapa apagados la lista sale vacía.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ZodApiResponse(HttpStatus.OK, upcomingSmsRemindersResponseSchema)
  async listUpcoming(
    @Param() { slug }: StageParamsDto,
    @Query() { page }: SendsQueryDto,
    @SessionToken() token: string
  ): Promise<TUpcomingSmsRemindersResponse> {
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
  @ZodApiBody(updateSmsReminderRuleSchema)
  @ZodApiResponse(HttpStatus.OK, smsReminderRuleResponseSchema)
  async updateRule(
    @Param() { slug }: StageParamsDto,
    @Body() body: UpdateRuleDto,
    @SessionToken() token: string
  ): Promise<TSmsReminderRuleResponse> {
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
  @ZodApiResponse(HttpStatus.OK, smsReminderTestResponseSchema)
  async sendTest(
    @Param() { slug }: StageParamsDto,
    @SessionToken() token: string
  ): Promise<TSmsReminderTestResponse> {
    return toTestResponse(await this.reminders.sendTest(slug, token));
  }
}
