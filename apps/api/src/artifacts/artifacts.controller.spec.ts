import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import { ArtifactsController } from './artifacts.controller';
import type { ArtifactsStorageService } from './artifacts-storage.service';

describe('ArtifactsController', () => {
  it('streams the artifact with length and existing response headers', async () => {
    const stream = Readable.from([Buffer.from('jar-bytes')]);
    const storage = {
      openArtifactStream: jest.fn().mockResolvedValue({
        stream,
        contentType: 'application/java-archive',
        contentLength: 9,
      }),
    };
    const headers: Record<string, string> = {};
    const res = {
      setHeader: jest.fn((name: string, value: string) => {
        headers[name] = value;
      }),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
      once: jest.fn(),
    };

    const controller = new ArtifactsController(
      storage as unknown as ArtifactsStorageService,
    );
    const result = await controller.getArtifact(
      'mods/a.jar',
      res as unknown as Response,
    );

    expect(storage.openArtifactStream).toHaveBeenCalledWith('mods/a.jar');
    expect(res.send).not.toHaveBeenCalled();
    expect(result).toBeInstanceOf(StreamableFile);
    expect(result.getStream()).toBe(stream);
    expect(headers).toEqual({
      'Content-Type': 'application/java-archive',
      'Content-Length': '9',
      'Cache-Control': 'public, max-age=300',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
  });

  it('omits Content-Length when the size is unknown', async () => {
    const storage = {
      openArtifactStream: jest.fn().mockResolvedValue({
        stream: Readable.from([]),
        contentType: 'application/zip',
      }),
    };
    const res = {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      once: jest.fn(),
    };

    const controller = new ArtifactsController(
      storage as unknown as ArtifactsStorageService,
    );
    await controller.getArtifact('a.zip', res as unknown as Response);

    expect(res.setHeader).not.toHaveBeenCalledWith(
      'Content-Length',
      expect.anything(),
    );
  });

  it('destroys the source stream when the response closes early', async () => {
    const stream = new Readable({ read() {} });
    const storage = {
      openArtifactStream: jest.fn().mockResolvedValue({
        stream,
        contentType: 'application/zip',
        contentLength: 10,
      }),
    };
    const listeners: Record<string, () => void> = {};
    const res = {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      once: jest.fn((event: string, cb: () => void) => {
        listeners[event] = cb;
      }),
    };

    const controller = new ArtifactsController(
      storage as unknown as ArtifactsStorageService,
    );
    await controller.getArtifact('a.zip', res as unknown as Response);
    listeners.close?.();

    expect(stream.destroyed).toBe(true);
  });
});
