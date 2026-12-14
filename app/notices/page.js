'use client';
import { useCallback, useEffect, useState } from 'react';
import { Avatar, PageTitle, Text } from '@/components/ui';
import { api, ago, openLogin, shortDate, toast } from '@/lib/client';

function NoticeCard({ x, onSent, guest }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (guest) return openLogin();
    if (!text.trim() || busy) return;
    setBusy(true);
    const r = await api('/api/notices', { notice_id: x.id, content: text });
    setBusy(false);
    if (r.error) return toast(r.error);
    setText('');
    onSent();
  };

  const comments = x.comments || [];

  return (
    <div className="card">
      <div className="pre"><Text t={x.content} /></div>
      <div className="mut small" style={{ marginTop: 6 }}>{shortDate(x.created_at)}</div>

      {comments.length > 0 && (
        <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {comments.map((c) => (
            <div key={c.id} style={{ display: 'flex', gap: 10 }}>
              <Avatar name={c.author} s />
              <div className="pb">
                <div className="ph">
                  <b>{c.author}</b>
                  <span className="mut small">· {ago(c.created_at)}</span>
                </div>
                <div className="pre" style={{ marginTop: 2 }}><Text t={c.content} /></div>

                {(c.replies || []).map((r) => (
                  <div key={r.id} style={{ marginTop: 8, paddingLeft: 10, borderLeft: '2px solid var(--ac)' }}>
                    <div className="ph" style={{ alignItems: 'center' }}>
                      <span className="tag" style={{ borderColor: 'var(--ac)', color: 'var(--ac)' }}>Admin</span>
                      <span className="mut small">· {ago(r.created_at)}</span>
                    </div>
                    <div className="pre" style={{ marginTop: 2 }}><Text t={r.content} /></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <form
        className="row"
        style={{ marginTop: 12, marginBottom: 0 }}
        onSubmit={send}
        onClickCapture={(e) => {
          if (guest) {
            e.preventDefault();
            e.stopPropagation();
            openLogin();
          }
        }}
      >
        <input
          className="in"
          value={text}
          maxLength={300}
          readOnly={guest}
          onFocus={() => { if (guest) openLogin(); }}
          onChange={(e) => setText(e.target.value)}
          placeholder={guest ? 'Login dengan NIS untuk berkomentar…' : 'Tulis komentar di pemberitahuan ini…'}
        />
        <button className="pill" disabled={!text.trim() || busy}>Kirim</button>
      </form>
    </div>
  );
}

export default function Notices() {
  const [l, setL] = useState(null);
  const [guest, setGuest] = useState(false);

  const load = useCallback(() => {
    api('/api/notices').then((d) => {
      if (d?.notices) setL(d.notices);
    });
  }, []);

  const checkUser = useCallback(() => {
    api('/api/me').then((me) => setGuest(!!me?.guest));
  }, []);

  useEffect(() => {
    load();
    checkUser();
    const tick = () => { if (!document.hidden) load(); };
    const i = setInterval(tick, 10000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('bsc-boot', checkUser);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('bsc-boot', checkUser);
    };
  }, [load, checkUser]);

  return (
    <>
      <PageTitle title="Pemberitahuan Admin" />
      <div className="pg">
        <p className="mut">Dihapus otomatis setelah 7 hari.</p>
        {l === null && <div className="sp" />}
        {l?.length === 0 && <p className="mut">Belum ada pemberitahuan.</p>}
        {l?.map((x) => <NoticeCard key={x.id} x={x} guest={guest} onSent={load} />)}
      </div>
    </>
  );
}
