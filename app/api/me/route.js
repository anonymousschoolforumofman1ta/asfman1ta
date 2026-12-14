import { json, withOptionalUser, checkPassword } from '@/lib/server';
export const dynamic = 'force-dynamic';

export const GET = withOptionalUser(async (req, u) => {
  if (!u) return json({ guest: true });
  const out = {
    username: u.username,
    nis: u.nis,
    unread: u.unread,
    next_rotation: u.next_rotation,
    is_testing: !!u.is_testing,
  };
  if (new URL(req.url).searchParams.get('full')) out.default_password = checkPassword(u.nis, u.password_hash);
  return json(out);
});
