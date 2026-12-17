export const sum = (items = [], key) =>
  items.reduce(
    (total, item) => total + (Number(key ? item?.[key] : item) || 0),
    0
  )

export const projectCost = (db, projectId) => {
  const workdays = (db.workdays || []).filter(x => x.project_id === projectId)
  const materials = (db.materials || []).filter(x => x.project_id === projectId)
  return sum(workdays, 'amount') + sum(materials, 'amount')
}

export const projectClientPayments = (db, projectId) =>
  sum(
    (db.payments || []).filter(
      x => x.project_id === projectId && x.kind === 'client'
    ),
    'amount'
  )

export const projectBalance = (db, projectId) =>
  projectCost(db, projectId) - projectClientPayments(db, projectId)

export const clientBalance = (db, clientId) => {
  const projects = (db.projects || []).filter(x => x.client_id === clientId)
  const charges = sum(projects.map(x => projectCost(db, x.id)))
  const receipts = sum(
    (db.payments || []).filter(
      x => x.client_id === clientId && x.kind === 'client'
    ),
    'amount'
  )
  return charges - receipts
}
