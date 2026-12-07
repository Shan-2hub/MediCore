import http from 'node:http';

const port = Number(process.env.FHIR_MOCK_PORT || 9000);
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', mode: 'synthetic-fhir-sandbox' }));
  }

  if (req.method !== 'POST' || !/^\/(Patient|Appointment|Encounter|Observation)$/.test(req.url || '')) {
    res.writeHead(404, { 'content-type': 'application/fhir+json' });
    return res.end(JSON.stringify({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found' }] }));
  }

  let body = '';
  req.on('data', chunk => {
    body += chunk;
    if (body.length > 1024 * 1024) {
      res.writeHead(413);
      res.end();
      req.destroy();
    }
  });
  req.on('end', () => {
    let resource;
    try {
      resource = JSON.parse(body);
    } catch {
      res.writeHead(400, { 'content-type': 'application/fhir+json' });
      return res.end(JSON.stringify({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'invalid' }] }));
    }

    const expectedType = req.url.slice(1);
    if (resource?.resourceType !== expectedType) {
      res.writeHead(400, { 'content-type': 'application/fhir+json' });
      return res.end(JSON.stringify({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'invalid' }] }));
    }

    // Synthetic-only response; no external FHIR system or patient data store is contacted.
    res.writeHead(201, { 'content-type': 'application/fhir+json' });
    res.end(JSON.stringify({ ...resource, id: resource.id || `sandbox-${Date.now()}`, meta: { ...(resource.meta || {}), tag: [{ system: 'urn:medicore:sandbox', code: 'synthetic' }] } }));
  });
});

server.listen(port, '0.0.0.0', () => {
  process.stdout.write(JSON.stringify({ event: 'fhir_mock_ready', port, mode: 'synthetic-fhir-sandbox' }) + '\n');
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
