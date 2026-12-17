import { useMemo, useState } from 'react'
import { eur, sum, cost, dt } from '../utils/formatters'

export default function ClientDetailsPage({ client, db, api, back }) {
  const [tab, setTab] = useState('overview')
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: client.name || '', phone: client.phone || '', email: client.email || '', address: client.address || '', notes: client.notes || '' })
  const projects = useMemo(() => db.projects.filter(p => p.client_id === client.id), [db.projects, client.id])
  const payments = useMemo(() => db.payments.filter(p => p.client_id === client.id && p.kind === 'client').sort((a,b) => (b.day || '').localeCompare(a.day || '')), [db.payments, client.id])
  const charges = sum(projects.map(p => cost(db, p.id)))
  const received = sum(payments, 'amount')
  const balance = charges - received
  const save = async e => { e.preventDefault(); await api.upd('clients', client.id, Object.fromEntries(Object.entries(form).map(([k,v]) => [k,v.trim() || null]))); setEditing(false) }

  return <section className="client-details">
    <div className="client-detail-top"><button className="back-link" onClick={back}>← Πελάτες</button><div className="detail-top-actions"><button className="ghost" onClick={() => window.print()}>Εκτύπωση / PDF</button><button onClick={() => setEditing(!editing)}>{editing ? 'Κλείσιμο επεξεργασίας' : '✎ Επεξεργασία'}</button></div></div>
    <div className="client-profile-head"><div className="client-avatar">{(client.name || '?').trim().slice(0,1).toLocaleUpperCase('el')}</div><div className="client-profile-name"><div className="eyebrow">ΚΑΡΤΕΛΑ ΠΕΛΑΤΗ</div><h2>{client.name}</h2><p>{[client.phone, client.email, client.address].filter(Boolean).join('  ·  ') || 'Δεν έχουν συμπληρωθεί στοιχεία επικοινωνίας'}</p></div></div>

    {editing && <form className="client-edit-panel" onSubmit={save}><h3>Στοιχεία πελάτη</h3><div className="client-form">
      {[['name','Ονοματεπώνυμο / Επωνυμία'],['phone','Τηλέφωνο'],['email','Email'],['address','Διεύθυνση']].map(([k,l])=><label className="client-field" key={k}>{l}<input value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
      <label className="client-field client-wide">Παρατηρήσεις<textarea rows="3" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <div className="client-actions client-wide"><button>Αποθήκευση αλλαγών</button></div>
    </div></form>}

    <div className="client-balance-cards">
      <div><span>Συνολικές χρεώσεις έργων</span><strong>{eur(charges)}</strong></div>
      <div><span>Συνολικές εισπράξεις</span><strong>{eur(received)}</strong></div>
      <div className={balance > 0 ? 'balance-due' : 'balance-clear'}><span>Υπόλοιπο πελάτη</span><strong>{eur(balance)}</strong></div>
    </div>

    <nav className="client-tabs">
      {[['overview','Επισκόπηση'],['projects','Έργα'],['transactions','Οικονομικές κινήσεις'],['notes','Παρατηρήσεις']].map(([k,l])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{l}</button>)}
    </nav>

    {tab==='overview' && <div className="client-detail-grid">
      <article className="client-panel"><h3>Στοιχεία επικοινωνίας</h3><dl><dt>Ονοματεπώνυμο / Επωνυμία</dt><dd>{client.name}</dd><dt>Τηλέφωνο</dt><dd>{client.phone || '—'}</dd><dt>Email</dt><dd>{client.email || '—'}</dd><dt>Διεύθυνση</dt><dd>{client.address || '—'}</dd></dl></article>
      <article className="client-panel"><h3>Οικονομική σύνοψη</h3><div className="summary-line"><span>Έργα</span><b>{projects.length}</b></div><div className="summary-line"><span>Χρεώσεις</span><b>{eur(charges)}</b></div><div className="summary-line"><span>Εισπράξεις</span><b>{eur(received)}</b></div><div className="summary-line total"><span>Υπόλοιπο</span><b>{eur(balance)}</b></div></article>
    </div>}

    {tab==='projects' && <div className="client-panel"><h3>Έργα πελάτη</h3><div className="clients-table-wrap"><table className="clients-table"><thead><tr><th>ΕΡΓΟ</th><th>ΚΑΤΑΣΤΑΣΗ</th><th className="right">ΚΟΣΤΟΣ</th><th className="right">ΕΙΣΠΡΑΞΕΙΣ</th></tr></thead><tbody>
      {projects.map(p=>{const c=cost(db,p.id), paid=sum(db.payments.filter(x=>x.project_id===p.id && x.kind==='client'),'amount');return <tr key={p.id}><td><b>{p.name}</b><small>{p.location || ''}</small></td><td>{p.status || 'Σε εξέλιξη'}</td><td className="right money">{eur(c)}</td><td className="right money">{eur(paid)}</td></tr>})}
    </tbody></table>{!projects.length&&<div className="clients-empty">Δεν έχουν συνδεθεί έργα με αυτόν τον πελάτη.</div>}</div></div>}

    {tab==='transactions' && <div className="client-panel"><h3>Ιστορικό εισπράξεων</h3><div className="clients-table-wrap"><table className="clients-table"><thead><tr><th>ΗΜΕΡΟΜΗΝΙΑ</th><th>ΕΡΓΟ</th><th>ΑΙΤΙΟΛΟΓΙΑ</th><th className="right">ΠΟΣΟ</th></tr></thead><tbody>
      {payments.map(p=><tr key={p.id}><td>{dt(p.day)}</td><td>{db.projects.find(x=>x.id===p.project_id)?.name || '—'}</td><td>{p.note || '—'}</td><td className="right money">{eur(p.amount)}</td></tr>)}
    </tbody></table>{!payments.length&&<div className="clients-empty">Δεν υπάρχουν καταχωρημένες εισπράξεις.</div>}</div></div>}

    {tab==='notes' && <div className="client-panel"><h3>Παρατηρήσεις</h3><p className="client-notes">{client.notes || 'Δεν έχουν καταχωρηθεί παρατηρήσεις.'}</p><button className="ghost" onClick={()=>setEditing(true)}>Επεξεργασία παρατηρήσεων</button></div>}
  </section>
}
