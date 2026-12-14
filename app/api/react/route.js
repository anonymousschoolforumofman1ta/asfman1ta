import { db, rpc, json, fail, withOptionalUser } from '@/lib/server';
import { pushToUser } from '@/lib/push';

export const POST = withOptionalUser(async (req, u) => {
  const { post_id, kind } = await req.json();
  const k = String(kind);

  if (k === 'share') {
    if (!u) {
      try {
        const r = await rpc('bsc_react', { p_uid: null, p_post_id: String(post_id), p_kind: 'share' });
        return r?.error ? json({ ok: true }) : json(r || { ok: true });
      } catch {
        return json({ ok: true });
      }
    }
    const r = await rpc('bsc_react', { p_uid: u.id, p_post_id: String(post_id), p_kind: 'share' });
    return r?.error ? fail(r.error) : json(r);
  }

  if (!u) return fail('Verifikasi NIS dulu', 401, { needVerify: true });
  const r = await rpc('bsc_react', { p_uid: u.id, p_post_id: String(post_id), p_kind: k });
  if (r.error) return fail(r.error);

  if (k === 'like' && (r.liked || r.on)) {
    try {
      const { data: post } = await db.from('bsc_posts').select('*').eq('id', String(post_id)).maybeSingle();
      const ownerId = post?.user_id || post?.uid || post?.author_id;
      if (ownerId && String(ownerId) !== String(u.id)) {
        await pushToUser(ownerId, {
          title: 'Postingan Disukai ❤️',
          body: `${u.username || 'Seseorang'} menyukai postinganmu.`,
          route: `/p/${post_id}`,
        });
      }
    } catch {}
  }

  return json(r);
});
