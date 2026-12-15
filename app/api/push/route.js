import { cookies } from 'next/headers';
import { db, json, fail, sha, withOptionalUser } from '@/lib/server';

// Token FCM dikaitkan ke akun dari SESI (cookie), bukan dari user_id kiriman klien.
// - Login   -> token tertaut ke akun yang sedang login
// - Logout  -> aplikasi mendaftarkan ulang token tanpa sesi, sehingga tertaut ke tamu (user_id = null)
export const POST = withOptionalUser(async (req, u) => {
  const { fcm_token } = await req.json();
  if (!fcm_token || typeof fcm_token !== 'string' || fcm_token.length > 4096) return fail('Token kosong');

  const rawChat = cookies().get('chat')?.value;
  const chatHash = /^[a-f0-9]{48}$/.test(rawChat || '') ? sha(rawChat) : null;

  await db.from('bsc_push_tokens').upsert({
    token: String(fcm_token),
    user_id: u ? String(u.id) : null,
    chat_token: chatHash,
    updated_at: new Date().toISOString(),
  });

  return json({ ok: true });
});
