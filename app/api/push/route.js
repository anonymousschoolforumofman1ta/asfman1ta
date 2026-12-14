import { cookies } from 'next/headers';
import { db, json, fail, safe, sha } from '@/lib/server';

export const POST = safe(async (req) => {
  const { fcm_token, user_id } = await req.json();
  if (!fcm_token) return fail('Token kosong');

  const rawChat = cookies().get('chat')?.value;
  const chatHash = /^[a-f0-9]{48}$/.test(rawChat || '') ? sha(rawChat) : null;

  await db.from('bsc_push_tokens').upsert({
    token: String(fcm_token),
    user_id: user_id ? String(user_id) : null,
    chat_token: chatHash,
    updated_at: new Date().toISOString(),
  });

  return json({ ok: true });
});
