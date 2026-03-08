import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import { convert } from '@ttc/converter';

const app = Fastify({ logger: true });

app.get('/health', async () => ({ ok: true }));
app.get('/api/health', async () => ({ ok: true }));

async function convertHandler(
  request: FastifyRequest<{ Body: { tokens?: unknown } }>,
  reply: FastifyReply,
) {
  const body = request.body as { tokens?: unknown };

  if (!body?.tokens || typeof body.tokens !== 'object') {
    return reply.code(400).send({ error: 'Missing tokens payload.' });
  }

  try {
    const result = await convert(body.tokens as Record<string, unknown>);
    return result;
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({
      error: error instanceof Error ? error.message : 'Conversion failed.',
    });
  }
}

app.post('/convert', convertHandler);
app.post('/api/convert', convertHandler);

const port = Number(process.env.PORT || 3002);

app.listen({ port, host: '0.0.0.0' }).catch((error) => {
  app.log.error(error);
  process.exit(1);
});
