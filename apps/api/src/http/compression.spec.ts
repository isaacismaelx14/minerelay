import express from 'express';
import request from 'supertest';
import { createCompressionMiddleware } from './compression';

describe('createCompressionMiddleware', () => {
  const largeJson = {
    items: Array.from({ length: 500 }, (_, i) => `mod-${i}`),
  };
  const artifactBody = Buffer.from(JSON.stringify(largeJson));

  const app = express();
  app.use(createCompressionMiddleware());
  app.get('/v1/servers/s1/updates', (_req, res) => {
    res.json(largeJson);
  });
  app.get('/v1/artifacts/pack.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Length', String(artifactBody.length));
    res.end(artifactBody);
  });
  app.get('/v1/launcher/stream', (_req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.end(`data: ${JSON.stringify(largeJson)}\n\n`);
  });

  it('gzips JSON API responses', async () => {
    const response = await request(app)
      .get('/v1/servers/s1/updates')
      .set('Accept-Encoding', 'gzip');

    expect(response.headers['content-encoding']).toBe('gzip');
    expect(response.body).toEqual(largeJson);
  });

  it('leaves artifact streams untouched so Content-Length survives', async () => {
    const response = await request(app)
      .get('/v1/artifacts/pack.json')
      .set('Accept-Encoding', 'gzip');

    expect(response.headers['content-encoding']).toBeUndefined();
    expect(response.headers['content-length']).toBe(
      String(artifactBody.length),
    );
  });

  it('does not buffer server-sent events', async () => {
    const response = await request(app)
      .get('/v1/launcher/stream')
      .set('Accept-Encoding', 'gzip');

    expect(response.headers['content-encoding']).toBeUndefined();
  });
});
