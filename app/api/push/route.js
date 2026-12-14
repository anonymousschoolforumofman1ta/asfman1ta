import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { json, fail } from '@/lib/server';

const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = sbUrl && sbKey ? createClient(sbUrl, sbKey) : null;

export async function POST(req) {
  try {
    if (!sb) return fail('Server belum terkonfigurasi');
    const { fcm_token, user_id, chat_token } = await req.json();
    if (!fcm_token) return fail('Token kosong');
    const c = await cookies();
    const sid = c.get('bsc_session')?.value || null;
    await sb.from('bsc_push_tokens').upsert({
      token: String(fcm_token),
      user_id: user_id ? String(user_id) : null,
      chat_token: chat_token || sid,
      updated_at: new Date().toISOString(),
    });
    return json({ ok: true });
  } catch {
    return fail('Gagal menyimpan token notifikasi');
  }
}
