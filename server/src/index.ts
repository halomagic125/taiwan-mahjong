import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomState } from './roomState.js';
import { registerSocketHandlers } from './socketHandlers.js';
import { ROOM_CONFIGS, type RoomId } from './types.js';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const rooms = new Map<RoomId, RoomState>(
  ROOM_CONFIGS.map((meta) => [meta.id, new RoomState(meta)]),
);

app.get('/api/health', (_req, res) => {
  const summaries = Array.from(rooms.values()).map((r) => r.getSummary());
  const totalOnline = summaries.reduce((acc, r) => acc + r.onlineCount, 0);
  res.json({
    status: 'ok',
    onlineCount: totalOnline,
    rooms: summaries.map((r) => ({
      id: r.id,
      name: r.name,
      onlineCount: r.onlineCount,
      seatedCount: r.seatedCount,
      gameStatus: r.gameStatus,
    })),
  });
});

// 正式部署若前端已編譯至 client/dist，後端也可直接託管靜態檔案
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');

if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

registerSocketHandlers(io, rooms);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[台灣麻將伺服器] 已啟動：http://0.0.0.0:${PORT}（靜態前端：${fs.existsSync(clientDistDir) ? '已掛載 client/dist' : '開發模式未掛載'}）`);
});
