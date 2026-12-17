export const eur = n => new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n || 0)
export const today = () => new Date().toISOString().slice(0, 10)
export const sum = (a, k) => a.reduce((s, x) => s + (Number(k ? x[k] : x) || 0), 0)
export const dt = d => (d ? d.split('-').reverse().join('-') : '')
export const cost = (db, id) => sum(db.workdays.filter(w => w.project_id === id), 'amount') + sum(db.materials.filter(m => m.project_id === id), 'amount')
export const STATUS = ['Σε εξέλιξη', 'Ολοκληρωμένο', 'Σε αναμονή'].map(s => ({ v: s, l: s }))
export const badge = s => (s === 'Ολοκληρωμένο' ? 'ok' : s === 'Σε αναμονή' ? 'wait' : '')
export const nm = (list, id) => list.find(x => x.id === id)?.name || '—'
