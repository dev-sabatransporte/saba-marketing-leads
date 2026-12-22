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
  pushRemindersResponseSchema,
  pushReminderTemplateResponseSchema,
  reminderChannelResponseSchema,
  reminderPageQuerySchema,
  reminderRuleResponseSchema,
  reminderSendsQuerySchema,
  reminderSendsResponseSchema,
  reminderStageParamsSchema,
  reminderTestResponseSchema,
  reminderTotalsResponseSchema,
  savePushReminderTemplateSchema,
  type TPushRemindersResponse,
  type TPushReminderTemplateResponse,
  type TReminderChannelResponse,
  type TReminderRuleResponse,
  type TReminderSendsResponse,
  type TReminderTestResponse,
  type TReminderTotalsResponse,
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
import type { PushRemindersPort } from '../../application/ports/PushRemindersPort';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';
import {
  toPushRemindersResponse,
  toTemplateResponse,
} from './PushRemindersPresenter';
import {
  toChannelResponse,
  toRuleResponse,
  toSendsResponse,
  toTestResponse,
  toTotalsResponse,
  toUpcomingResponse,
} from './ReminderChannelPresenter';

class StageParamsDto extends createZodDto(reminderStageParamsSchema) {}
class PageQueryDto extends createZodDto(reminderPageQuerySchema) {}
class SendsQueryDto extends createZodDto(reminderSendsQuerySchema) {}
class UpdateChannelDto extends createZodDto(updateReminderChannelSchema) {}
class UpdateRuleDto extends createZodDto(updateReminderRuleSchema) {}
class SaveTemplateDto extends createZodDto(savePushReminderTemplateSchema) {}

/** Each test is a real push. */
const TEST_THROTTLE = { global: { limit: 10, ttl: 60_000 } };

@ApiTags('collections')
@RequirePermissions({
  permissions: ['collections:access', 'collections:push_reminders'],
})
@Controller('collections/reminders/push')
export class PushRemindersController {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.PushReminders)
    private readonly reminders: PushRemindersPort
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Recordatorios por push: interruptor, etapas y plantillas',
    description: 'Se leen del servidor de Saba con la sesión del agente.',
  })
  @ZodApiResponse(HttpStatus.OK, pushRemindersResponseSchema)
  async read(@SessionToken() token: string): Promise<TPushRemindersResponse> {
    return toPushRemindersResponse(await this.reminders.read(token));
  }

  @Patch()
  @ApiOperation({ summary: 'Enciende o apaga el canal push' })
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
  @ApiOperation({
    summary: 'Total histórico de avisos push enviados y fallidos',
  })
  @ZodApiResponse(HttpStatus.OK, reminderTotalsResponseSchema)
  async readTotals(
    @SessionToken() token: string
  ): Promise<TReminderTotalsResponse> {
    return toTotalsResponse(await this.reminders.readTotals(token));
  }

  @Get('sends')
  @ApiOperation({
    summary: 'Historial de avisos push, del más nuevo al más viejo',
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
    summary: 'Quiénes reciben hoy el push de una etapa, y con qué texto',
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
    summary: 'Guarda el título y el mensaje de una etapa',
    description:
      'Máximo 65 caracteres en el título y 178 en el mensaje, medidos con las variables llenas con los datos de ejemplo.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiBody(savePushReminderTemplateSchema)
  @ZodApiResponse(HttpStatus.OK, pushReminderTemplateResponseSchema)
  async saveTemplate(
    @Param() { slug }: StageParamsDto,
    @Body() { title, message }: SaveTemplateDto,
    @SessionToken() token: string
  ): Promise<TPushReminderTemplateResponse> {
    return toTemplateResponse(
      await this.reminders.saveTemplate({ slug, title, message }, token)
    );
  }

  @Post('stages/:slug/test')
  @HttpCode(HttpStatus.OK)
  @Throttle(TEST_THROTTLE)
  @ApiOperation({
    summary: 'Envía un push de prueba con la plantilla guardada',
    description:
      'Va a los dispositivos del agente, nunca a un cliente. Sin dispositivos registrados, o con el canal apagado, responde 409.',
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
