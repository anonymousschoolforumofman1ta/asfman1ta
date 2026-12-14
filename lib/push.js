import admin from 'firebase-admin';
import { db } from '@/lib/server';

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
    if (!msg || !userId) return;
    const { data } = await db.from('bsc_push_tokens').select('token').eq('user_id', String(userId));
    const tokens = [...new Set((data || []).map((r) => r.token).filter(Boolean))];
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { title, body, route },
      android: { priority: 'high', notification: { channelId: 'asf_general', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push user error:', e);
  }
}

export async function pushToChat(chatTokenHash, { title, body, route = '/chat' }) {
  try {
    const msg = getMessaging();
    if (!msg || !chatTokenHash) return;
    const { data } = await db.from('bsc_push_tokens').select('token').eq('chat_token', String(chatTokenHash));
    const tokens = [...new Set((data || []).map((r) => r.token).filter(Boolean))];
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { title, body, route },
      android: { priority: 'high', notification: { channelId: 'asf_general', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push chat error:', e);
  }
}

export async function pushToAll({ title, body, route = '/notices' }) {
  try {
    const msg = getMessaging();
    if (!msg) return;
    const { data } = await db.from('bsc_push_tokens').select('token');
    const tokens = [...new Set((data || []).map((r) => r.token).filter(Boolean))];
    if (!tokens.length) return;
    await msg.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { title, body, route },
      android: { priority: 'high', notification: { channelId: 'asf_notices', sound: 'default' } },
    });
  } catch (e) {
    console.error('Push broadcast error:', e);
  }
}
