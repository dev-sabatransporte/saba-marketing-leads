import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  bulkSmsCampaignParamsSchema,
  bulkSmsCampaignsResponseSchema,
  bulkSmsPreviewResponseSchema,
  bulkSmsRecipientsQuerySchema,
  bulkSmsRecipientsResponseSchema,
  reminderPageQuerySchema,
  startBulkSmsSchema,
  startedBulkSmsResponseSchema,
  type TBulkSmsCampaignsResponse,
  type TBulkSmsPreviewResponse,
  type TBulkSmsRecipientsResponse,
  type TStartedBulkSmsResponse,
} from '@repo/schemas';
import { RequirePermissions } from '../../../../shared/decorators/RequirePermissions';
import {
  ZodApiBody,
  ZodApiResponse,
} from '../../../../shared/decorators/zodSwagger';
import { createZodDto } from '../../../../shared/utils/createZodDto';
import { SessionToken } from '../../../auth/infrastructure/web/SessionToken';
import type { BulkSmsPort } from '../../application/ports/BulkSmsPort';
import { BULK_SMS_TOKENS } from '../../tokens';
import {
  toCampaignsResponse,
  toPreviewResponse,
  toRecipientsResponse,
  toStartedResponse,
} from './BulkSmsPresenter';

class PageQueryDto extends createZodDto(reminderPageQuerySchema) {}
class CampaignParamsDto extends createZodDto(bulkSmsCampaignParamsSchema) {}
class RecipientsQueryDto extends createZodDto(bulkSmsRecipientsQuerySchema) {}
class StartDto extends createZodDto(startBulkSmsSchema) {}

/** Each start texts every customer. */
const START_THROTTLE = { global: { limit: 3, ttl: 60_000 } };

@ApiTags('collections')
@RequirePermissions({ permissions: ['collections:access'] })
@Controller('collections/bulk-sms')
export class BulkSmsController {
  constructor(
    @Inject(BULK_SMS_TOKENS.BulkSms) private readonly bulkSms: BulkSmsPort
  ) {}

  @Get('preview')
  @ApiOperation({
    summary: 'A quiénes va un SMS masivo',
    description:
      'Clientes con moto entregada: cuántos tienen teléfono, cuántos no y una muestra.',
  })
  @ZodApiResponse(HttpStatus.OK, bulkSmsPreviewResponseSchema)
  async preview(
    @SessionToken() token: string
  ): Promise<TBulkSmsPreviewResponse> {
    return toPreviewResponse(await this.bulkSms.preview(token));
  }

  @Get('campaigns')
  @ApiOperation({
    summary: 'Campañas de SMS masivo, de la más nueva a la más vieja',
    description: 'De 20 en 20, con su avance.',
  })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ZodApiResponse(HttpStatus.OK, bulkSmsCampaignsResponseSchema)
  async listCampaigns(
    @Query() { page }: PageQueryDto,
    @SessionToken() token: string
  ): Promise<TBulkSmsCampaignsResponse> {
    return toCampaignsResponse(await this.bulkSms.listCampaigns(page, token));
  }

  @Post('campaigns')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(START_THROTTLE)
  @RequirePermissions({
    permissions: ['collections:access', 'collections:bulk_sms'],
  })
  @ApiOperation({
    summary: 'Envía un SMS a todos los clientes con moto entregada',
    description:
      'No se puede deshacer. Responde al crear la campaña; Saba sigue enviando. Máximo 160 caracteres, medidos sin acentos ni símbolos.',
  })
  @ZodApiBody(startBulkSmsSchema)
  @ZodApiResponse(HttpStatus.ACCEPTED, startedBulkSmsResponseSchema)
  async start(
    @Body() { message }: StartDto,
    @SessionToken() token: string
  ): Promise<TStartedBulkSmsResponse> {
    return toStartedResponse(await this.bulkSms.start(message, token));
  }

  @Get('campaigns/:campaignId/recipients')
  @ApiOperation({
    summary: 'Destinatarios de una campaña, con el avance de la campaña',
    description:
      'De 20 en 20. `search` busca en el nombre, el teléfono y el error.',
  })
  @ApiParam({ name: 'campaignId', type: String })
  @ApiQuery({ name: 'page', type: Number, required: false })
  @ApiQuery({
    name: 'status',
    enum: ['sent', 'failed', 'skipped'],
    required: false,
  })
  @ApiQuery({ name: 'search', type: String, required: false })
  @ZodApiResponse(HttpStatus.OK, bulkSmsRecipientsResponseSchema)
  async listRecipients(
    @Param() { campaignId }: CampaignParamsDto,
    @Query() { page, ...filters }: RecipientsQueryDto,
    @SessionToken() token: string
  ): Promise<TBulkSmsRecipientsResponse> {
    return toRecipientsResponse(
      await this.bulkSms.listRecipients(campaignId, page, filters, token)
    );
  }
}
