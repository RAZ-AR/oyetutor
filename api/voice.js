// POST { voice } → WAV. Озвучивает только подписанные реплики питомца, а не любой текст.
import { body, currentUser, handle, verify } from './_lib/server.js';
import { speak } from './_lib/pet.js';

export const POST = handle(async (req) => {
  await currentUser(req);
  const { say } = await verify((await body(req)).voice, 'voice');
  const audio = await speak(say);
  return new Response(audio.uint8Array, { headers: { 'content-type': audio.mediaType } });
});
