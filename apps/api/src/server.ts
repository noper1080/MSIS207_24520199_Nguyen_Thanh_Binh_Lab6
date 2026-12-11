import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { startChangeStream } from './changeStream';
import { env } from './env';
import { errorHandler } from './middleware/errorHandler';
import { mediaRouter } from './routes/media';
import { postsRouter } from './routes/posts';

// Boot order: env (parsed on import) -> MongoDB -> change stream -> listen.
// Long-running process, not serverless: the change stream must stay open.
await mongoose.connect(env.MONGODB_URI);
startChangeStream();

const app = express();
app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '10kb' }));
app.use('/api/v2/posts', postsRouter);
app.use('/api/v2/media', mediaRouter);
app.use(errorHandler);

app.listen(env.PORT, (error) => {
  if (error) throw error;
  process.stdout.write(`API listening on port ${env.PORT}, database "${mongoose.connection.name}"\n`);
});
