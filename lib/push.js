import admin from 'firebase-admin';
import { createClient } from '@supabase/supabase-js';

const sbUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sb = sbUrl && sbKey ? createClient(sbUrl, sbKey) : null;

function getMessaging() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return null;
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),
    });
  }
  return admin.messaging();
}

export async function pushToUser(userId, { title, body, route = '/notifications' }) {
  try {
    const msg = getMessaging();
    if (!msg || !sb || !userId) return;
    const { data } = await sb.from('bsc_push_tokens').select('token').eq('user_id', String(userId));
    const tokens = (data || []).map((r) => r.token);
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { route },
      android: { priority: 'high', notification: { channelId: 'asf_general', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push user error:', e);
  }
}

export async function pushToChat(chatToken, { title, body, route = '/chat' }) {
  try {
    const msg = getMessaging();
    if (!msg || !sb || !chatToken) return;
    const { data } = await sb.from('bsc_push_tokens').select('token').eq('chat_token', String(chatToken));
    const tokens = (data || []).map((r) => r.token);
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { route },
      android: { priority: 'high', notification: { channelId: 'asf_general', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push chat error:', e);
  }
}

export async function pushToAll({ title, body, route = '/notices' }) {
  try {
    const msg = getMessaging();
    if (!msg || !sb) return;
    const { data } = await sb.from('bsc_push_tokens').select('token');
    const tokens = (data || []).map((r) => r.token);
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { route },
      android: { priority: 'high', notification: { channelId: 'asf_notices', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push broadcast error:', e);
  }
}
