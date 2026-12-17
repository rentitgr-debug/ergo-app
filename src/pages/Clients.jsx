
import { useMemo, useState } from 'react'
import { eur, sum, cost } from '../utils/formatters'

function ClientForm({ initial = {}, onSave, onCancel, saving = false }) {
  const [v, setV] = useState({
    name: initial.name || '',
    phone: initial.phone || '',
    email: initial.email || '',
    address: initial.address || '',
    notes: initial.notes || ''
  })

  const field = (key, label, type = 'text') => (
    <label className="client-field" key={key}>
      {label}
      <input
        type={type}
        value={v[key]}
        onChange={e => setV({ ...v, [key]: e.target.value })}
      />
    </label>
  )

  return (
    <form
      className="client-form"
      onSubmit={e => {
        e.preventDefault()
        onSave(
          Object.fromEntries(
            Object.entries(v).map(([k, x]) => [k, x.trim() || null])
          )
        )
      }}
    >
      {field('name', 'Ονοματεπώνυμο / Επωνυμία')}
      {field('phone', 'Τηλέφωνο', 'tel')}
      {field('email', 'Email', 'email')}
      {field('address', 'Διεύθυνση')}

      <label className="client-field client-wide">
        Παρατηρήσεις
        <textarea
          rows="3"
          value={v.notes}
          onChange={e => setV({ ...v, notes: e.target.value })}
        />
      </label>

      <div className="client-actions client-wide">
        <button type="button" className="ghost" onClick={onCancel}>
          Ακύρωση
        </button>
        <button disabled={saving || !v.name.trim()}>
          {saving ? 'Αποθήκευση…' : 'Αποθήκευση πελάτη'}
        </button>
      </div>
    </form>
  )
}

export default function ClientsPage({ db, api, open }) {
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const rows = useMemo(() => db.clients.filter(c =>
    [c.name, c.phone, c.email, c.address]
      .join(' ')
      .toLocaleLowerCase('el')
      .includes(query.toLocaleLowerCase('el'))
  ), [db.clients, query])

  const balance = c => {
    const projects = db.projects.filter(p => p.client_id === c.id)
    const charges = sum(projects.map(p => cost(db, p.id)))
    const receipts = sum(
      db.payments.filter(x => x.client_id === c.id && x.kind === 'client'),
      'amount'
    )
    return charges - receipts
  }

  const phoneLink = phone =>
    `tel:${String(phone || '').replace(/[^\d+*#,;]/g, '')}`

  const save = async data => {
    setSaving(true)

    try {
      if (editing) {
        await api.upd('clients', editing.id, data)
      } else {
        await api.add('clients', data)
      }

      setShowForm(false)
      setEditing(null)
    } finally {
      setSaving(false)
    }
  }

  const closeForm = () => {
    setShowForm(false)
    setEditing(null)
  }

  return (
    <section className="clients-page">
      <div className="clients-heading">
        <div>
          <div className="eyebrow">ΔΙΑΧΕΙΡΙΣΗ ΠΕΛΑΤΟΛΟΓΙΟΥ</div>
          <h2>Πελάτες</h2>
          <p>Κεντρική καρτέλα πελατών, έργων και οικονομικών κινήσεων.</p>
        </div>

        <button onClick={() => {
          setEditing(null)
          setShowForm(true)
        }}>
          ＋ Νέος πελάτης
        </button>
      </div>

      <div className="client-metrics">
        <div className="client-metric">
          <span>Σύνολο πελατών</span>
          <strong>{db.clients.length}</strong>
          <small>Καταχωρημένες καρτέλες</small>
        </div>

        <div className="client-metric">
          <span>Ανοιχτά υπόλοιπα</span>
          <strong>
            {eur(db.clients.reduce(
              (s, c) => s + Math.max(0, balance(c)), 0
            ))}
          </strong>
          <small>Από τα καταχωρημένα έργα</small>
        </div>

        <div className="client-metric">
          <span>Ενεργά έργα</span>
          <strong>
            {db.projects.filter(p => p.status !== 'Ολοκληρωμένο').length}
          </strong>
          <small>Σε εξέλιξη ή αναμονή</small>
        </div>
      </div>

      <div className="clients-toolbar">
        <div>
          <h3>Μητρώο πελατών</h3>
          <span>{rows.length} αποτελέσματα</span>
        </div>

        <input
          aria-label="Αναζήτηση πελατών"
          placeholder="⌕  Αναζήτηση ονόματος, τηλεφώνου, email…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      <div className="clients-table-wrap">
        <table className="clients-table">
          <thead>
            <tr>
              <th>ΠΕΛΑΤΗΣ</th>
              <th>ΤΗΛΕΦΩΝΟ</th>
              <th>EMAIL</th>
              <th>ΕΡΓΑ</th>
              <th className="right">ΥΠΟΛΟΙΠΟ</th>
              <th>ΕΝΕΡΓΕΙΕΣ</th>
            </tr>
          </thead>

          <tbody>
            {rows.map(c => {
              const b = balance(c)
              const count = db.projects.filter(
                p => p.client_id === c.id
              ).length

              return (
                <tr key={c.id}>
                  <td>
                    <button
                      className="client-name-link"
                      onClick={() => open(c.id)}
                    >
                      {c.name}
                    </button>
                    <small>{c.address || 'Χωρίς διεύθυνση'}</small>
                  </td>

                  <td>
                    {c.phone ? (
                      <a
                        className="client-phone-link"
                        href={phoneLink(c.phone)}
                        title={`Κλήση στο ${c.phone}`}
                      >
                        <span>☎</span> {c.phone}
                      </a>
                    ) : '—'}
                  </td>

                  <td>{c.email || '—'}</td>
                  <td>{count}</td>

                  <td className={'right money ' + (b > 0 ? 'negative' : '')}>
                    {eur(b)}
                  </td>

                  <td className="client-row-actions">
                    {c.phone && (
                      <a
                        className="icon-button call"
                        href={phoneLink(c.phone)}
                        title={`Κλήση στον πελάτη ${c.name}`}
                        aria-label={`Κλήση στον πελάτη ${c.name}`}
                      >
                        ☎
                      </a>
                    )}

                    <button
                      className="icon-button"
                      title="Επεξεργασία"
                      onClick={() => {
                        setEditing(c)
                        setShowForm(true)
                      }}
                    >
                      ✎
                    </button>

                    <button
                      className="icon-button delete"
                      title="Διαγραφή"
                      onClick={() => api.del('clients', c.id)}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {!rows.length && (
          <div className="clients-empty">
            {query
              ? 'Δεν βρέθηκαν πελάτες με αυτά τα στοιχεία.'
              : 'Δεν υπάρχουν ακόμη πελάτες. Δημιούργησε την πρώτη καρτέλα.'}
          </div>
        )}
      </div>

      {showForm && (
        <div
          className="client-modal-backdrop"
          onMouseDown={closeForm}
        >
          <div
            className="client-modal"
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="client-modal-head">
              <div>
                <div className="eyebrow">ΜΗΤΡΩΟ ΠΕΛΑΤΩΝ</div>
                <h3>
                  {editing ? 'Επεξεργασία πελάτη' : 'Νέα καρτέλα πελάτη'}
                </h3>
              </div>

              <button
                className="icon-button"
                type="button"
                onClick={closeForm}
              >
                ×
              </button>
            </div>

            <ClientForm
              initial={editing || {}}
              onSave={save}
              onCancel={closeForm}
              saving={saving}
            />
          </div>
        </div>
      )}
    </section>
  )
}
