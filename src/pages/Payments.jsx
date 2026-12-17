import { useMemo, useState } from 'react'
import PaymentForm from '../components/payments/PaymentForm'
import { eur, sum, dt } from '../utils/formatters'

export default function PaymentsPage({ db, api }) {
  const [search, setSearch] = useState('')

  const transactions = useMemo(() =>
    [...db.payments]
      .filter(p => {
        const person = p.kind === 'client'
          ? db.clients.find(x => x.id === p.client_id)?.name
          : p.kind === 'engineer'
            ? db.engineers.find(x => x.id === p.engineer_id)?.name
            : db.employees.find(x => x.id === p.employee_id)?.name

        const project = db.projects.find(x => x.id === p.project_id)?.name
        const term = search.toLowerCase()
        return [person, project, p.note, p.reference].some(v => (v || '').toLowerCase().includes(term))
      })
      .sort((a, b) => (b.day || '').localeCompare(a.day || '')),
    [db.payments, db.clients, db.engineers, db.employees, db.projects, search]
  )

  const personName = p => {
    if (p.kind === 'client') return db.clients.find(x => x.id === p.client_id)?.name || 'Πελάτης'
    if (p.kind === 'engineer') return db.engineers.find(x => x.id === p.engineer_id)?.name || 'Μηχανικός'
    return db.employees.find(x => x.id === p.employee_id)?.name || 'Υπάλληλος'
  }

  const projectName = p => db.projects.find(x => x.id === p.project_id)?.name || '—'

  const receipts = sum(db.payments.filter(p => p.kind === 'client'), 'amount')
  const engineerPayments = sum(db.payments.filter(p => p.kind === 'engineer'), 'amount')
  const employeePayments = sum(db.payments.filter(p => p.kind === 'employee'), 'amount')

  return (
    <section className="clients-page">
      <div className="clients-heading">
        <div>
          <div className="eyebrow">ΟΙΚΟΝΟΜΙΚΗ ΔΙΑΧΕΙΡΙΣΗ</div>
          <h2>Πληρωμές και εισπράξεις</h2>
          <p>Καταχώρηση και ιστορικό οικονομικών κινήσεων.</p>
        </div>
      </div>

      <div className="client-metrics">
        <div className="client-metric"><span>Συνολικές εισπράξεις</span><strong>{eur(receipts)}</strong></div>
        <div className="client-metric"><span>Πληρωμές μηχανικών</span><strong>{eur(engineerPayments)}</strong></div>
        <div className="client-metric"><span>Πληρωμές υπαλλήλων</span><strong>{eur(employeePayments)}</strong></div>
      </div>

      <div className="client-panel">
        <h3>Νέα οικονομική κίνηση</h3>
        <PaymentForm db={db} api={api} />
      </div>

      <div className="clients-toolbar">
        <h3>Ιστορικό κινήσεων</h3>
        <input placeholder="Αναζήτηση προσώπου, έργου ή αιτιολογίας..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="clients-table-wrap">
        <table className="clients-table">
          <thead>
            <tr>
              <th>ΗΜΕΡΟΜΗΝΙΑ</th><th>ΕΙΔΟΣ</th><th>ΠΡΟΣΩΠΟ</th><th>ΕΡΓΟ</th><th>ΑΙΤΙΟΛΟΓΙΑ</th><th className="right">ΠΟΣΟ</th><th className="right">ΕΝΕΡΓΕΙΕΣ</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map(p => (
              <tr key={p.id}>
                <td>{dt(p.day)}</td>
                <td>{p.kind === 'client' ? 'Είσπραξη' : p.kind === 'engineer' ? 'Πληρωμή μηχανικού' : 'Πληρωμή υπαλλήλου'}</td>
                <td>{personName(p)}</td>
                <td>{projectName(p)}</td>
                <td>{p.note || '—'}{p.payment_method && <small>{p.payment_method}</small>}{p.reference && <small>Αναφορά: {p.reference}</small>}</td>
                <td className="right money">{eur(p.amount)}</td>
                <td className="right client-row-actions">
                  <button className="icon-button delete" title="Διαγραφή κίνησης" onClick={() => api.del('payments', p.id)}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!transactions.length && <div className="clients-empty">Δεν υπάρχουν οικονομικές κινήσεις.</div>}
      </div>
    </section>
  )
}
