// Exercise the actual HTTP request handler without requiring loopback socket access.
// This is a test transport, never imported by the application or public build.
import { Readable, Writable } from 'node:stream';
export function createTestTransport(server) {
  const base = 'http://127.0.0.1:41731',
    handler = server.listeners('request')[0];
  if (!handler) throw new Error('HTTP request handler is missing');
  async function fetch(input, options = {}) {
    const url = new URL(String(input), base),
      headers = new Headers(options.headers || {});
    headers.set('host', url.host);
    const req = Readable.from(options.body ? [Buffer.from(String(options.body))] : []);
    req.url = url.pathname + url.search;
    req.method = options.method || 'GET';
    req.headers = Object.fromEntries(headers.entries());
    return new Promise((resolve, reject) => {
      const chunks = [],
        responseHeaders = new Headers();
      const res = new Writable({
        write(chunk, _encoding, callback) {
          chunks.push(Buffer.from(chunk));
          callback();
        }
      });
      res.statusCode = 200;
      res.setHeader = (name, value) => responseHeaders.set(name, String(value));
      res.getHeader = name => responseHeaders.get(name);
      res.writeHead = (code, fields = {}) => {
        res.statusCode = code;
        for (const [name, value] of Object.entries(fields)) res.setHeader(name, value);
        return res;
      };
      res.once('finish', () => resolve(new Response([204, 304].includes(res.statusCode) ? null : Buffer.concat(chunks), {
        status: res.statusCode,
        headers: responseHeaders
      })));
      res.once('error', reject);
      req.once('error', reject);
      Promise.resolve(handler(req, res)).catch(reject);
    });
  }
  return {
    base,
    fetch,
    close: async () => {
      server.removeAllListeners('request');
    }
  };
}
