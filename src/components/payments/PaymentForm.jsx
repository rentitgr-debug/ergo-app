import { useState } from 'react'
import { today } from '../../utils/formatters'

const initial = {
  kind: 'client',
  client_id: '',
  engineer_id: '',
  employee_id: '',
  project_id: '',
  amount: '',
  day: today(),
  note: '',
  payment_method: '',
  reference: ''
}

export default function PaymentForm({ db, api }) {
  const [form, setForm] = useState(initial)
  const isReceipt = form.kind === 'client'

  const save = async e => {
    e.preventDefault()

    if (!form.amount || Number(form.amount) <= 0) {
      alert('Συμπλήρωσε έγκυρο ποσό.')
      return
    }

    const row = {
      kind: form.kind,
      client_id: form.kind === 'client' ? form.client_id || null : null,
      engineer_id: form.kind === 'engineer' ? form.engineer_id || null : null,
      employee_id: form.kind === 'employee' ? form.employee_id || null : null,
      project_id: form.project_id || null,
      amount: Number(form.amount),
      day: form.day,
      note: form.note.trim() || null,
      payment_method: form.payment_method || null,
      reference: form.reference.trim() || null
    }

    const personId = form.kind === 'client'
      ? row.client_id
      : form.kind === 'engineer'
        ? row.engineer_id
        : row.employee_id

    if (!personId) {
      alert('Επίλεξε το πρόσωπο που αφορά η κίνηση.')
      return
    }

    const ok = await api.add('payments', row)
    if (ok !== false) setForm({ ...initial, day: today() })
  }

  return (
    <form className="client-form" onSubmit={save}>
      <label className="client-field">
        Είδος κίνησης
        <select
          value={form.kind}
          onChange={e => setForm({ ...initial, day: form.day, kind: e.target.value })}
        >
          <option value="client">Είσπραξη από πελάτη</option>
          <option value="engineer">Πληρωμή μηχανικού</option>
          <option value="employee">Πληρωμή υπαλλήλου</option>
        </select>
      </label>

      {form.kind === 'client' && (
        <label className="client-field">
          Πελάτης
          <select required value={form.client_id} onChange={e => setForm({ ...form, client_id: e.target.value })}>
            <option value="">Επίλεξε πελάτη</option>
            {db.clients.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}

      {form.kind === 'engineer' && (
        <label className="client-field">
          Μηχανικός
          <select required value={form.engineer_id} onChange={e => setForm({ ...form, engineer_id: e.target.value })}>
            <option value="">Επίλεξε μηχανικό</option>
            {db.engineers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}

      {form.kind === 'employee' && (
        <label className="client-field">
          Υπάλληλος
          <select required value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })}>
            <option value="">Επίλεξε υπάλληλο</option>
            {db.employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}

      <label className="client-field">
        Έργο (προαιρετικά)
        <select value={form.project_id} onChange={e => setForm({ ...form, project_id: e.target.value })}>
          <option value="">Χωρίς σύνδεση με έργο</option>
          {db.projects.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>

      <label className="client-field">
        Ποσό €
        <input type="number" min="0.01" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
      </label>

      <label className="client-field">
        Ημερομηνία
        <input type="date" required value={form.day} onChange={e => setForm({ ...form, day: e.target.value })} />
      </label>

      <label className="client-field">
        Τρόπος πληρωμής
        <select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })}>
          <option value="">Δεν ορίστηκε</option>
          <option value="Μετρητά">Μετρητά</option>
          <option value="Τραπεζική μεταφορά">Τραπεζική μεταφορά</option>
          <option value="POS">POS / Κάρτα</option>
          <option value="Επιταγή">Επιταγή</option>
          <option value="Άλλο">Άλλο</option>
        </select>
      </label>

      <label className="client-field">
        Αριθμός παραστατικού / αναφορά
        <input value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} />
      </label>

      <label className="client-field client-wide">
        Αιτιολογία / Σημείωση
        <textarea rows="2" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
      </label>

      <div className="client-actions client-wide">
        <button type="submit">Καταχώρηση {isReceipt ? 'είσπραξης' : 'πληρωμής'}</button>
      </div>
    </form>
  )
}
