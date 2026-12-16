import { Controller, Get, Param, Res, StreamableFile } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ArtifactsStorageService } from './artifacts-storage.service';

@ApiTags('artifacts')
@Throttle({ public_read: { limit: 120, ttl: 60000 } })
@Controller('/artifacts')
export class ArtifactsController {
  constructor(private readonly storage: ArtifactsStorageService) {}

  @Get('*assetPath')
  @ApiOkResponse({ description: 'Returns static launcher-managed artifact' })
  async getArtifact(
    @Param('assetPath') assetPath: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const artifact = await this.storage.openArtifactStream(assetPath);
    res.setHeader('Content-Type', artifact.contentType);
    if (artifact.contentLength !== undefined) {
      res.setHeader('Content-Length', String(artifact.contentLength));
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    // Tauri WebView origin differs from API origin (tauri:// vs http://localhost),
    // so artifacts must be explicitly marked cross-origin renderable.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    // Nest pipes the stream but never destroys it if the client disconnects,
    // which would leak the file descriptor or the S3 socket.
    res.once('close', () => artifact.stream.destroy());
    res.status(200);
    return new StreamableFile(artifact.stream);
  }
}
