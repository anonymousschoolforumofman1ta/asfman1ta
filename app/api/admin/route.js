import { db, rpc, json, fail, safe, isAdmin, setAdmin, clearAdmin, adminLogin, hashPassword, ipHash, tooMany, hit, removeMediaFiles } from '@/lib/server';
import { pushToAll, pushToUser, pushToChat } from '@/lib/push';
import { NIS_RE } from '@/lib/shared';
export const dynamic = 'force-dynamic';

const unauthorized = () => fail('unauthorized', 401);

export const GET = safe(async (req) => {
  if (!isAdmin()) return unauthorized();
  const sp = new URL(req.url).searchParams;
  if (sp.get('view') === 'accounts') return json(await rpc('bsc_admin_accounts'));
  if (sp.get('thread')) return json({ messages: await rpc('bsc_admin_chat', { p_thread: Number(sp.get('thread')) }) });
  if (sp.get('post')) {
    const data = await rpc('bsc_admin_post', { p_post_id: sp.get('post') });
    return data ? json(data) : fail('Postingan tidak ditemukan atau sudah terhapus.', 404);
  }
  return json(await rpc('bsc_admin_data'));
});

const ACTIONS = ['delete_post', 'delete_comment', 'dismiss_post', 'dismiss_comment', 'notice', 'edit_notice', 'delnotice', 'reply_notice', 'delnotice_comment', 'delthread',
  'block_nis', 'unblock_nis', 'reset_password', 'new_username', 'set_nis', 'delete_account',
  'set_maintenance', 'create_testing_account', 'toggle_testing'];
const ALLOWED_DAYS = [1, 3, 7, 14, 30, 90, 180, 365];

export const POST = safe(async (req) => {
  const b = await req.json();
  if (b.action === 'login') {
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) return fail('ADMIN_USERNAME / ADMIN_PASSWORD belum diisi di Vercel', 500);
    const key = `admin:${ipHash()}`;
    if (await tooMany(key, 8, 900)) return fail('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 429);
    if (!adminLogin(b.username || '', b.password || '')) { await hit(key); return fail('Username atau password salah', 401); }
    setAdmin(); return json({ ok: true });
  }
  if (b.action === 'logout') { clearAdmin(); return json({ ok: true }); }
  if (!isAdmin()) return unauthorized();

  if (b.action === 'reply') {
    const text = String(b.text || '').trim().slice(0, 1000);
    if (!text) return fail('Pesan kosong');
    await rpc('bsc_admin_reply', { p_thread: Number(b.id), p_body: text });

    try {
      let threadToken = null;
      for (const tbl of ['bsc_chat_threads', 'bsc_threads', 'bsc_chats']) {
        const { data: th } = await db.from(tbl).select('*').eq('id', Number(b.id)).maybeSingle();
        if (th?.token || th?.chat_token) {
          threadToken = th.token || th.chat_token;
          break;
        }
      }
      if (threadToken) {
        await pushToChat(threadToken, {
          title: 'Balasan Admin 💬',
          body: text.slice(0, 110),
          route: '/chat',
        });
      }
    } catch {}

    return json({ ok: true });
  }
  if (!ACTIONS.includes(b.action)) return fail('Aksi tidak dikenal');

  const id = b.id == null ? '' : String(b.id);
  let text = String(b.text || '').trim().slice(0, 1000);
  if ((b.action === 'notice' || b.action === 'edit_notice' || b.action === 'reply_notice') && !text) return fail('Pesan kosong');
  if ((b.action === 'block_nis' || b.action === 'create_testing_account') && !NIS_RE.test(id)) return fail('NIS tidak valid');
  if (b.action === 'set_nis' && !NIS_RE.test(text)) return fail('NIS tidak valid');
  if (b.action === 'create_testing_account') {
    const pw = String(b.password || id);
    if (pw.length < 6 || pw.length > 100) return fail('Password minimal 6 karakter');
    text = hashPassword(pw);
  }
  const rawDays = b.days == null || b.days === '' ? null : Math.floor(Number(b.days));
  if (b.action === 'block_nis' && rawDays !== null && !ALLOWED_DAYS.includes(rawDays)) return fail('Durasi blokir tidak valid');
  if (b.action === 'reset_password') {
    const acc = (await rpc('bsc_admin_accounts')).accounts.find((a) => a.id === id);
    if (!acc) return fail('Akun tidak ditemukan', 404);
    text = hashPassword(acc.nis);
  }

  let mediaPaths = [];
  if (b.action === 'delete_post') {
    mediaPaths = await rpc('bsc_media_paths_for', { p_kind: 'post', p_id: id });
  } else if (b.action === 'delete_comment') {
    mediaPaths = await rpc('bsc_media_paths_for', { p_kind: 'comment', p_id: id });
  } else if (b.action === 'delete_account') {
    mediaPaths = await rpc('bsc_media_paths_for', { p_kind: 'user', p_id: id });
  }

  const error = await rpc('bsc_admin_action', { p_action: b.action, p_id: id, p_text: text, p_days: rawDays });
  if (error) return fail(error);

  if (mediaPaths?.length) await removeMediaFiles(mediaPaths);

  try {
    if (b.action === 'notice') {
      await pushToAll({
        title: 'Pemberitahuan Admin 📢',
        body: text.slice(0, 120),
        route: '/notices',
      });
    } else if (b.action === 'reply_notice') {
      const { data: nc } = await db.from('bsc_notice_comments').select('*').eq('id', id).maybeSingle();
      const commentOwner = nc?.user_id || nc?.uid || nc?.author_id;
      if (commentOwner) {
        await pushToUser(commentOwner, {
          title: 'Balasan Admin 📢',
          body: `Admin membalas komentarmu: "${text.slice(0, 90)}"`,
          route: '/notices',
        });
      }
    }
  } catch {}

  return json({ ok: true });
});
