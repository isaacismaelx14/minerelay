import compression from 'compression';
import type { Request, RequestHandler, Response } from 'express';

// Artifacts are streamed with an exact Content-Length (and are mostly
// already-compressed jars/zips/images); gzip would drop the length and
// switch to chunked encoding, which breaks launcher download progress.
const UNCOMPRESSED_PATH_PREFIXES = ['/v1/artifacts/'];

function shouldCompress(req: Request, res: Response): boolean {
  const path = req.originalUrl ?? req.url ?? '';
  if (UNCOMPRESSED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return false;
  }

  // Compression buffers output, which would stall server-sent events.
  const contentType = String(res.getHeader('Content-Type') ?? '');
  if (contentType.startsWith('text/event-stream')) {
    return false;
  }

  return compression.filter(req, res);
}

export function createCompressionMiddleware(): RequestHandler {
  return compression({ filter: shouldCompress });
}
