import type { mongo, Types } from 'mongoose';
import { pusher } from './lib/pusher';
import { Post, toPostDTO, type PostFields } from './models/Post';

type PostDocument = PostFields & { _id: Types.ObjectId };

const REOPEN_DELAY_MS = 5000;

async function broadcast({ fullDocument }: mongo.ChangeStreamInsertDocument<PostDocument>) {
  try {
    await pusher.trigger('posts', 'inserted', toPostDTO(fullDocument));
  } catch (error) {
    // A failed trigger must never crash the process.
    console.error('Pusher trigger failed:', error instanceof Error ? error.message : 'unknown');
  }
}

/** One server-side stream that sends every inserted post to all clients. */
export function startChangeStream() {
  const stream = Post.watch<PostDocument, mongo.ChangeStreamInsertDocument<PostDocument>>([
    { $match: { operationType: 'insert' } },
  ]);
  let ended = false;

  // `error` is followed by `close`: only the first one schedules a reopen, so streams never overlap.
  function reopen(reason: string) {
    if (ended) return;
    ended = true;
    console.error(`Change stream ${reason}; reopening in ${REOPEN_DELAY_MS / 1000}s`);
    stream.close().catch(() => undefined);
    setTimeout(startChangeStream, REOPEN_DELAY_MS);
  }

  stream.on('change', broadcast);
  stream.on('error', (error) => reopen(`error: ${error.name}`));
  stream.on('close', () => reopen('closed'));
}
