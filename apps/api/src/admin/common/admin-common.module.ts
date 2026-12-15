import { Module } from '@nestjs/common';
import { AdminExceptionFilter } from './admin-exception.filter';
import { AdminExceptionMapper } from './admin-exception.mapper';
import { AdminHttpClientService } from './admin-http-client.service';
import { AdminInputParserService } from './admin-input-parser.service';
import { AdminServerScopeService } from './admin-server-scope.service';
import { RequestOriginService } from './request-origin.service';
import { SseStreamService } from './sse-stream.service';

@Module({
  providers: [
    RequestOriginService,
    SseStreamService,
    AdminExceptionMapper,
    AdminExceptionFilter,
    AdminHttpClientService,
    AdminInputParserService,
    AdminServerScopeService,
  ],
  exports: [
    RequestOriginService,
    SseStreamService,
    AdminExceptionMapper,
    AdminExceptionFilter,
    AdminHttpClientService,
    AdminInputParserService,
    AdminServerScopeService,
  ],
})
export class AdminCommonModule {}
