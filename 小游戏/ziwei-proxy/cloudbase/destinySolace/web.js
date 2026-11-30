const http = require('http');
const { main } = require('./index.js');

const server = http.createServer(async function (req, res) {
  let body = '';
  req.on('data', function (chunk) {
    body += chunk;
  });
  req.on('end', async function () {
    try {
      const out = await main(
        {
          httpMethod: req.method,
          path: String(req.url || '/').split('?')[0],
          headers: req.headers,
          body: body,
          isBase64Encoded: false
        },
        {}
      );
      res.writeHead(out.statusCode || 200, out.headers || {});
      res.end(out.body || '');
    } catch (e) {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: '服务暂时不可用' }));
    }
  });
});

server.listen(Number(process.env.PORT || 9000), '0.0.0.0');
