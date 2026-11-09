import { useCallback, useEffect, useRef, useState } from 'react';
import { Inbox, MessageSquare, BookOpen, MonitorPlay, RefreshCw, Phone, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../services/supabase';
import './AdminArizalar.css';

const TABLE = 'ittat_web_leads';
const SIZE = 10;
const SECTIONS = [
  ['consultation', 'Konsultatsiya', MessageSquare, 'Bepul maslahat olish uchun murojaatlar'],
  ['registration', 'Kursga yozilganlar', BookOpen, 'O‘quv markazi kurslariga kelgan arizalar'],
  ['online', 'Onlayn darsga yozilganlar', MonitorPlay, 'Onlayn ta’lim uchun ro‘yxatdan o‘tganlar'],
];
const STATUSES = [['new', 'Yangi'], ['contacted', 'Bog‘lanildi'], ['completed', 'Yakunlandi']];
const dateFormat = new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tashkent' });

export function LeadSection({ kind, title, Icon, description }) {
  const [rows, setRows] = useState([]), [count, setCount] = useState(0);
  const [page, setPage] = useState(0), [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [saving, setSaving] = useState(null), [updated, setUpdated] = useState(null);
  const sequence = useRef(0), busy = useRef(false);
  const load = useCallback(async () => {
    const id = ++sequence.current;
    setLoading(true);
    try {
      const access = await supabase.rpc('ittat_web_is_admin');
      if (access.error) throw access.error;
      if (access.data !== true) throw Error('Faol admin hisobi bilan kirish talab qilinadi.');
      let query = supabase.from(TABLE).select('id,name,phone,phone2,course,status,created_at', { count: 'exact' }).eq('kind', kind);
      if (status) query = query.eq('status', status);
      const result = await query.order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1);
      if (result.error) throw result.error;
      if (id !== sequence.current) return;
      const last = Math.max(0, Math.ceil((result.count || 0) / SIZE) - 1);
      if (page > last) { setPage(last); return; }
      setRows(result.data || []); setCount(result.count || 0); setError(''); setUpdated(new Date());
    } catch (e) {
      if (id === sequence.current) { setRows([]); setError(e.message || 'Arizalar yuklanmadi. Qayta urinib ko‘ring.'); }
    } finally { if (id === sequence.current) setLoading(false); }
  }, [kind, page, status]);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!busy.current && document.visibilityState === 'visible') load(); }, 30000);
    return () => { clearInterval(timer); sequence.current += 1; };
  }, [load]);
  async function updateStatus(row, next) {
    if (busy.current) return;
    busy.current = true; setSaving(row.id); setError('');
    const id = ++sequence.current;
    try {
      const result = await supabase.from(TABLE).update({ status: next }).eq('id', row.id).eq('status', row.status).select('id,status').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw Error('Ariza boshqa admin tomonidan o‘zgartirilgan yoki ruxsat yo‘q. Yangilashni bosing.');
      if (id === sequence.current) await load();
    } catch (e) { if (id === sequence.current) setError(e.message || 'Holat saqlanmadi.'); }
    finally { busy.current = false; setSaving(null); }
  }
  const pages = Math.max(1, Math.ceil(count / SIZE));
  return <section className={`web-leads-card web-leads-${kind}`}>
    <header className="web-leads-card-head">
      <div className="web-leads-title"><span className="web-leads-icon"><Icon size={23} /></span><div><h2>{title}</h2><p>{description}</p></div></div>
      <span className="web-leads-count">{error ? '—' : count} ta</span>
    </header>
    <div className="web-leads-tools">
      <label>Holat<select aria-label={`${title}: holat filtri`} value={status} disabled={saving !== null} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="">Barchasi</option>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button type="button" onClick={load} disabled={loading || saving !== null}><RefreshCw size={16} />{loading ? 'Yuklanmoqda…' : 'Yangilash'}</button>
    </div>
    {error && <p role="alert" className="web-leads-error">{error}</p>}
    <div className="web-leads-table" tabIndex={0} role="region" aria-label={`${title} ro‘yxati`} aria-busy={loading}>
      <table><thead><tr><th>Ism</th><th>Aloqa raqami</th>{kind === 'online' && <th>Ikkinchi raqam</th>}<th>Kurs</th><th>Kelgan sana</th><th>Holat</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td className="web-leads-name">{row.name}</td><td><a href={`tel:${row.phone}`}><Phone size={13} />{row.phone}</a></td>
          {kind === 'online' && <td>{row.phone2 ? <a href={`tel:${row.phone2}`}>{row.phone2}</a> : '—'}</td>}
          <td>{row.course || 'Ko‘rsatilmagan'}</td><td>{dateFormat.format(new Date(row.created_at))}</td>
          <td><select className={`web-leads-status ${row.status}`} aria-label={`${row.name}: ariza holati`} value={row.status} disabled={loading || saving !== null} onChange={e => updateStatus(row, e.target.value)}>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{saving === row.id && <small role="status">Saqlanmoqda…</small>}</td>
        </tr>)}</tbody></table>
      {!rows.length && <div className="web-leads-empty"><Inbox size={30} /><strong>{loading ? 'Arizalar yuklanmoqda' : error ? 'Arizalar olinmadi' : 'Hozircha arizalar yo‘q'}</strong><p>{error ? 'Ulanish va ruxsatlarni tekshirib, qayta urinib ko‘ring.' : 'Saytdan kelgan arizalar shu yerda ko‘rinadi.'}</p></div>}
    </div>
    <footer className="web-leads-footer"><span>{updated && !error ? `Yangilandi: ${updated.toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' })}` : 'Toshkent vaqti'}</span><div><button type="button" aria-label={`${title}: oldingi sahifa`} disabled={!page || loading || saving !== null} onClick={() => setPage(p => p - 1)}><ChevronLeft size={17} /></button><span>{page + 1} / {pages}</span><button type="button" aria-label={`${title}: keyingi sahifa`} disabled={page + 1 >= pages || loading || saving !== null} onClick={() => setPage(p => p + 1)}><ChevronRight size={17} /></button></div></footer>
  </section>;
}
export default function AdminArizalar() {
  const { user, cloud } = useApp();
  const allowed = user?.role === 'admin' && user.active === true && !user.deletedAt;
  return <div className="web-leads-page"><header className="web-leads-heading"><span>SAYT ARIZALARI</span><h1>Yangi imkoniyatlar shu yerdan boshlanadi</h1><p>Konsultatsiya, kurs va onlayn ta’lim arizalari — bir sahifada, alohida tartibda.</p></header>
    {!allowed ? <p className="web-leads-error" role="alert">Bu bo‘lim faqat faol adminlar uchun ochiq.</p> : !cloud || !supabase ? <p className="web-leads-error" role="alert">Arizalarni ko‘rish uchun Supabase ulangan onlayn rejimda kiring. Demo ma’lumotlar ko‘rsatilmaydi.</p> : <><p className="web-leads-note">Har 30 soniyada yangilanadi · Eng yangi arizalar yuqorida · Toshkent vaqti</p>{SECTIONS.map(([kind, title, Icon, description]) => <LeadSection key={`${user.id}-${kind}`} {...{kind, title, Icon, description}} />)}</>}
  </div>;
}
