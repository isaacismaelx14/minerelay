import { NotFoundException, BadGatewayException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';

const fakeHome = { dir: '' };
const s3Send = jest.fn();

jest.mock('node:os', () => {
  const actual = jest.requireActual<typeof import('node:os')>('node:os');
  return { ...actual, homedir: () => fakeHome.dir };
});

jest.mock('@aws-sdk/client-s3', () => {
  const actual =
    jest.requireActual<typeof import('@aws-sdk/client-s3')>(
      '@aws-sdk/client-s3',
    );
  return {
    ...actual,
    S3Client: class {
      send = s3Send;
    },
  };
});

import { ArtifactsStorageService } from './artifacts-storage.service';

function configFrom(values: Record<string, string>): ConfigService {
  return {
    get: (name: string) => values[name],
  } as unknown as ConfigService;
}

describe('ArtifactsStorageService', () => {
  let workDir: string;
  let artifactsDir: string;
  let legacyDir: string;

  beforeEach(async () => {
    jest.clearAllMocks();
    workDir = await mkdtemp(join(tmpdir(), 'mrl-artifacts-'));
    artifactsDir = join(workDir, 'artifacts');
    fakeHome.dir = join(workDir, 'home');
    legacyDir = join(fakeHome.dir, '.mss-client', 'artifacts');
    await mkdir(artifactsDir, { recursive: true });
    await mkdir(legacyDir, { recursive: true });
  });

  afterEach(async () => {
    await rm(workDir, { recursive: true, force: true });
  });

  describe('local backend', () => {
    const localService = () =>
      new ArtifactsStorageService(
        configFrom({
          ASSETS_STORAGE_BACKEND: 'local',
          ARTIFACTS_DIR: artifactsDir,
        }),
      );

    it('opens a stream with content length and type instead of buffering', async () => {
      await mkdir(join(artifactsDir, 'mods'), { recursive: true });
      await writeFile(join(artifactsDir, 'mods', 'a.jar'), 'jar-bytes');

      const artifact = await localService().openArtifactStream('mods/a.jar');

      expect(artifact.stream).toBeInstanceOf(Readable);
      expect(artifact.contentLength).toBe(9);
      expect(artifact.contentType).toBe('application/java-archive');
      expect((await buffer(artifact.stream)).toString()).toBe('jar-bytes');
    });

    it('falls back to the legacy directory when the primary file is missing', async () => {
      await writeFile(join(legacyDir, 'icon.png'), 'legacy');

      const artifact = await localService().openArtifactStream('icon.png');

      expect(artifact.contentLength).toBe(6);
      expect(artifact.contentType).toBe('image/png');
      expect((await buffer(artifact.stream)).toString()).toBe('legacy');
    });

    it('prefers the primary directory over the legacy one', async () => {
      await writeFile(join(artifactsDir, 'icon.png'), 'primary');
      await writeFile(join(legacyDir, 'icon.png'), 'legacy');

      const artifact = await localService().openArtifactStream('icon.png');

      expect((await buffer(artifact.stream)).toString()).toBe('primary');
    });

    it('throws NotFound when neither location has the file', async () => {
      await expect(
        localService().openArtifactStream('missing.zip'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws NotFound for directories', async () => {
      await mkdir(join(artifactsDir, 'folder'), { recursive: true });

      await expect(
        localService().openArtifactStream('folder'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects traversal keys', async () => {
      await expect(
        localService().openArtifactStream('../secret.txt'),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('still returns a buffered body from getArtifact for internal callers', async () => {
      await writeFile(join(artifactsDir, 'bundle.zip'), 'zip');

      const artifact = await localService().getArtifact('bundle.zip');

      expect(artifact.body.toString()).toBe('zip');
      expect(artifact.contentType).toBe('application/zip');
    });
  });

  describe('s3 backend', () => {
    const s3Service = () =>
      new ArtifactsStorageService(
        configFrom({
          ASSETS_STORAGE_BACKEND: 's3',
          ASSETS_S3_ENDPOINT: 'https://s3.example.com',
          ASSETS_S3_BUCKET: 'bucket',
          ASSETS_S3_ACCESS_KEY_ID: 'key',
          ASSETS_S3_SECRET_ACCESS_KEY: 'secret',
        }),
      );

    it('returns the object body stream without buffering it', async () => {
      const body = Readable.from([Buffer.from('s3-bytes')]);
      const transformToByteArray = jest.fn();
      Object.assign(body, { transformToByteArray });
      s3Send.mockResolvedValue({
        Body: body,
        ContentLength: 8,
        ContentType: 'application/zip',
      });

      const artifact = await s3Service().openArtifactStream('pack.zip');

      expect(artifact.stream).toBe(body);
      expect(artifact.contentLength).toBe(8);
      expect(artifact.contentType).toBe('application/zip');
      expect(transformToByteArray).not.toHaveBeenCalled();
    });

    it('maps NoSuchKey to NotFound', async () => {
      s3Send.mockRejectedValue(
        Object.assign(new Error('missing'), { name: 'NoSuchKey' }),
      );

      await expect(
        s3Service().openArtifactStream('pack.zip'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('treats empty objects as NotFound', async () => {
      s3Send.mockResolvedValue({
        Body: Readable.from([]),
        ContentLength: 0,
      });

      await expect(
        s3Service().openArtifactStream('pack.zip'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
