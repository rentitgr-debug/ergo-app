import Form from "../common/Form";

export default function PayForm({ db, api, init }) {
  const o = (l) =>
    l.map((x) => ({
      v: x.id,
      l: x.name,
    }));

  return (
    <Form
      btn="Καταχώρηση"
      init={init}
      onSubmit={(r) => {
        if (r.kind === "client") {
          delete r.engineer_id;
          delete r.employee_id;
        } else if (r.kind === "engineer") {
          delete r.client_id;
          delete r.employee_id;
        } else {
          delete r.client_id;
          delete r.engineer_id;
        }

        return api.add("payments", r);
      }}
      fields={(v) => [
        {
          k: "kind",
          l: "Τύπος κίνησης",
          opts: [
            {
              v: "client",
              l: "Είσπραξη από πελάτη",
            },
            {
              v: "engineer",
              l: "Πληρωμή σε μηχανικό",
            },
            {
              v: "employee",
              l: "Πληρωμή σε υπάλληλο",
            },
          ],
          req: 1,
        },

        v.kind === "engineer"
          ? {
              k: "engineer_id",
              l: "Μηχανικός",
              opts: o(db.engineers),
              req: 1,
            }
          : v.kind === "employee"
            ? {
                k: "employee_id",
                l: "Υπάλληλος",
                opts: o(db.employees || []),
                req: 1,
              }
            : {
                k: "client_id",
                l: "Πελάτης",
                opts: o(db.clients),
                req: 1,
              },

        {
          k: "project_id",
          l: "Έργο",
          opts: o(db.projects),
        },
        {
          k: "amount",
          l: "Ποσό €",
          t: "number",
          req: 1,
        },
        {
          k: "day",
          l: "Ημερομηνία",
          t: "date",
          req: 1,
        },
        {
          k: "payment_method",
          l: "Τρόπος πληρωμής",
        },
        {
          k: "reference",
          l: "Αριθμός παραστατικού / αναφορά",
        },
        {
          k: "note",
          l: "Αιτιολογία / Σημείωση",
        },
      ]}
    />
  );
}
