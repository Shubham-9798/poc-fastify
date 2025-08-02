import Fastify from 'fastify';
import fastifyJwt from 'fastify-jwt';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { WebSocketServer } from 'ws';
import pino from 'pino';
import { randomUUID } from 'crypto';


import { setUpMongoDbConnection} from './mongodb-connection.js'; // .js required in ESM
import { setConfigureEndPoint } from './auth/index.js'; // also needs .js or correct extension

const PORT = process.env.PORT || 3100;
const ENV = process.env.NODE_ENV || 'development';
const logger = pino();
const fastify = Fastify({
  logger: {
    level: 'info',   // or 'debug', 'warn', 'error'
    transport: {
      target: 'pino-pretty',  // for human-readable logs
      options: {
        colorize: true
      }
    }
  }
});

// ---------------------------- WS ----------------------------------------
const clients = new Map(); // Map client IDs to sockets

function WsConnection () {
  const wss = new WebSocketServer({ noServer: true });

  // Upgrade HTTP server to accept WS connections
  fastify.server.on('upgrade', (request, socket, head) => {
    logger.info({
      url: request.url
    })

    if (request.url === '/uploadWs') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
    }

    // For demo, accept all upgrade requests
    wss.handleUpgrade(request, socket, head, (ws) => {
      const clientId = generateUniqueId();
      console.log("Handle Upgrade | clientId: " + clientId)

      clients.set(clientId, ws);
      ws.send(JSON.stringify({ message: 'Connected', clientId }));

      ws.on('close', () => {
        logger.debug("Deleting WS connection : clientId", clientId)
        clients.delete(clientId)
       });
    });
  });

  // wss.on('connection', function connection(ws) {
  //   if (ws.readyState === WebSocket.OPEN) {
  //     ws.send('Hello Client!');
  //   }
  // });

  function generateUniqueId() {
    return Math.random().toString(36).substring(2, 10);
  }
}

// fastify.options('*', async (request, reply) => {
//   reply.status(204).send();
// });

// ---------------------------- WS ----------------------------------------

// Register plugins
await fastify.register(fastifyJwt, {
  secret: 'your-super-secret-key', // Use a secure secret in prod
});

await fastify.register(cors, {
  origin: `http://localhost:3000`,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});

// Connections
setUpMongoDbConnection(fastify);

// Declare a route
fastify.get('/', function (request, reply) {
  reply.send({ hello: 'world' })
})

fastify.get('/a', function (request, reply) {
  reply.send({ hello: 'world' })
})

fastify.get('/user/:id', async function (req, reply) {
  // Or this.mongo.client.db('mydb').collection('users')
  const users = this.mongo.db.collection('users')

  // if the id is an ObjectId format, you need to create a new ObjectId
  const id = req.params.id;

  try {
    const user = await users.findOne({ _id: Number(id) });
    return user
  } catch (err) {
    return err
  }
});

// Register multipart plugin
await fastify.register(multipart, {
  limits: {
    fileSize: 1024 * 1024 * 1024 // 100MB max upload
  }
});

// Upload endpoint
fastify.post('/uploads', async function (req, reply) {
  const parts = req.parts();

  for await (const part of parts) {
    if (part.file) {
      const ext = path.extname(part.filename);
      const saveTo = path.join('./uploads', Date.now() + '-' + part.filename);

      await pipeline(part.file, fs.createWriteStream(saveTo));
      fastify.log.info(`Saved: ${saveTo}`);
    }
  }

  reply.send({ status: 'uploaded' });
});


// Issue with keeping the connection, will make connection if loggedIn to the system
fastify.post('/uploadWs', async (req, reply) => {
  const clientId = req.headers['x-client-id'];
  const ws = clients.get(clientId);
  const parts = req.parts();
  console.log(`---------- ${clientId} ----------------------`, clients.size, ws.readyState, WebSocketServer.OPEN);

  // if (!ws || ws.readyState) {
  //   reply.code(400).send({ error: 'WebSocket connection not found' });
  //   return;
  // }

  for await (const part of parts) {
    if (part.file) {
      const uploadDir = path.join(process.cwd(), 'uploads');
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

      const filePath = path.join(uploadDir, `${Date.now()}-${part.filename}`);
      const fileSize = Number(req?.headers['content-length']) || 0;
      let uploadedBytes = 0;

      part.file.on('data', (chunk) => {
        uploadedBytes += chunk.length;
        if (fileSize) {
          const percent = ((uploadedBytes / fileSize) * 100).toFixed(2);
          // if (ws.readyState === WebSocketServer.OPEN) {
            let status = { filename: part.filename, progress: percent };
            console.log("------------ status ------------------", status)
            ws.send(JSON.stringify(status));
          // }
        }
      });

      await pipeline(part.file, fs.createWriteStream(filePath));
    }
  }

  reply.send({ status: 'uploaded' });
});

// Create upload directory if not exists
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

setConfigureEndPoint(fastify);

// Run the server!
fastify.listen({ port: PORT, host: '0.0.0.0' }, function (err, address) {
  logger.info(`[${ENV.toUpperCase()}] App running at port:`);
  logger.info({ port: PORT }, 'Running on port');

  WsConnection()

  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
  // Server is now listening on ${address}
})