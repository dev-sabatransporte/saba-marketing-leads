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
  emailReminderPreviewResponseSchema,
  emailRemindersResponseSchema,
  emailReminderTemplateResponseSchema,
  previewEmailReminderSchema,
  reminderChannelResponseSchema,
  reminderPageQuerySchema,
  reminderRuleResponseSchema,
  reminderSendsQuerySchema,
  reminderSendsResponseSchema,
  reminderStageParamsSchema,
  reminderTestResponseSchema,
  saveEmailReminderTemplateSchema,
  type TEmailReminderPreviewResponse,
  type TEmailRemindersResponse,
  type TEmailReminderTemplateResponse,
  type TReminderChannelResponse,
  type TReminderRuleResponse,
  type TReminderSendsResponse,
  type TReminderTestResponse,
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
import type { EmailRemindersPort } from '../../application/ports/EmailRemindersPort';
import { COLLECTION_REMINDERS_TOKENS } from '../../tokens';
import {
  toEmailRemindersResponse,
  toPreviewResponse,
  toTemplateResponse,
} from './EmailRemindersPresenter';
import {
  toChannelResponse,
  toRuleResponse,
  toSendsResponse,
  toTestResponse,
  toUpcomingResponse,
} from './ReminderChannelPresenter';

class StageParamsDto extends createZodDto(reminderStageParamsSchema) {}
class PageQueryDto extends createZodDto(reminderPageQuerySchema) {}
class SendsQueryDto extends createZodDto(reminderSendsQuerySchema) {}
class UpdateChannelDto extends createZodDto(updateReminderChannelSchema) {}
class UpdateRuleDto extends createZodDto(updateReminderRuleSchema) {}
class SaveTemplateDto extends createZodDto(saveEmailReminderTemplateSchema) {}
class PreviewDto extends createZodDto(previewEmailReminderSchema) {}

/** Each test is a real email. */
const TEST_THROTTLE = { global: { limit: 10, ttl: 60_000 } };

@ApiTags('collections')
@RequirePermissions({
  permissions: ['collections:access', 'collections:email_reminders'],
})
@Controller('collections/reminders/email')
export class EmailRemindersController {
  constructor(
    @Inject(COLLECTION_REMINDERS_TOKENS.EmailReminders)
    private readonly reminders: EmailRemindersPort
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Recordatorios por email: interruptor, etapas y plantillas',
    description: 'Se leen del servidor de Saba con la sesión del agente.',
  })
  @ZodApiResponse(HttpStatus.OK, emailRemindersResponseSchema)
  async read(@SessionToken() token: string): Promise<TEmailRemindersResponse> {
    return toEmailRemindersResponse(await this.reminders.read(token));
  }

  @Patch()
  @ApiOperation({ summary: 'Enciende o apaga el canal email' })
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

  @Get('sends')
  @ApiOperation({
    summary: 'Historial de emails, del más nuevo al más viejo',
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
    summary: 'Quiénes reciben hoy el email de una etapa, y con qué asunto',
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
    summary: 'Guarda el asunto y la introducción de una etapa',
    description:
      'El diseño del correo es de Saba. Sin introducción, Saba usa su texto por defecto.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiBody(saveEmailReminderTemplateSchema)
  @ZodApiResponse(HttpStatus.OK, emailReminderTemplateResponseSchema)
  async saveTemplate(
    @Param() { slug }: StageParamsDto,
    @Body() { subject, intro }: SaveTemplateDto,
    @SessionToken() token: string
  ): Promise<TEmailReminderTemplateResponse> {
    return toTemplateResponse(
      await this.reminders.saveTemplate({ slug, subject, intro }, token)
    );
  }

  @Post('stages/:slug/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Arma el correo de una etapa con un borrador',
    description:
      'Lo arma Saba con sus datos de ejemplo. No guarda ni envía nada.',
  })
  @ApiParam({ name: 'slug', type: String })
  @ZodApiBody(previewEmailReminderSchema)
  @ZodApiResponse(HttpStatus.OK, emailReminderPreviewResponseSchema)
  async preview(
    @Param() { slug }: StageParamsDto,
    @Body() { subject, intro }: PreviewDto,
    @SessionToken() token: string
  ): Promise<TEmailReminderPreviewResponse> {
    return toPreviewResponse(
      await this.reminders.preview({ slug, subject, intro }, token)
    );
  }

  @Post('stages/:slug/test')
  @HttpCode(HttpStatus.OK)
  @Throttle(TEST_THROTTLE)
  @ApiOperation({
    summary: 'Envía un email de prueba con la plantilla guardada',
    description:
      'Va al correo de prueba de Saba, nunca a un cliente. Con el canal apagado responde 409.',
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
