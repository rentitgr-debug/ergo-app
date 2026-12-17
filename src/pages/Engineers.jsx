
import { useMemo, useState } from "react";
import { eur, sum, dt } from "../utils/formatters";

function EngineerForm({ engineer, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: engineer?.name || "",
    phone: engineer?.phone || "",
    email: engineer?.email || "",
    address: engineer?.address || "",
    specialty: engineer?.specialty || "",
    tax_id: engineer?.tax_id || "",
    notes: engineer?.notes || "",
  });

  const set = (key, value) =>
    setForm((old) => ({ ...old, [key]: value }));

  return (
    <form
      className="client-edit-panel"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(
          Object.fromEntries(
            Object.entries(form).map(([k, v]) => [
              k,
              v.trim() || null,
            ]),
          ),
        );
      }}
    >
      <h3>{engineer ? "Επεξεργασία μηχανικού" : "Νέος μηχανικός"}</h3>

      <div className="client-form">
        {[
          ["name", "Ονοματεπώνυμο", true],
          ["specialty", "Ειδικότητα"],
          ["phone", "Τηλέφωνο"],
          ["email", "Email"],
          ["address", "Διεύθυνση"],
          ["tax_id", "ΑΦΜ"],
        ].map(([key, label, required]) => (
          <label className="client-field" key={key}>
            {label}
            <input
              required={required}
              type={key === "email" ? "email" : "text"}
              value={form[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}

        <label className="client-field client-wide">
          Παρατηρήσεις
          <textarea
            rows="4"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </label>

        <div className="client-actions client-wide">
          <button type="submit">Αποθήκευση</button>
          <button type="button" className="ghost" onClick={onCancel}>
            Ακύρωση
          </button>
        </div>
      </div>
    </form>
  );
}

export default function EngineersPage({ db, api }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const engineers = useMemo(() => {
    return db.engineers.filter((e) =>
      [
        e.name,
        e.phone,
        e.email,
        e.specialty,
        e.tax_id,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  }, [db.engineers, search]);

  const paymentTotal = (id) =>
    sum(
      db.payments.filter(
        (p) => p.engineer_id === id && p.kind === "engineer",
      ),
      "amount",
    );

  const saveNew = async (data) => {
    const ok = await api.add("engineers", data);
    if (ok !== false) setCreating(false);
  };

  const saveEdit = async (data) => {
    const ok = await api.upd("engineers", editing.id, data);
    if (ok !== false) setEditing(null);
  };

  return (
    <section className="client-details">
      <div className="head">
        <div>
          <h2>Μηχανικοί</h2>
          <span className="sub">
            {db.engineers.length} καταχωρημένοι μηχανικοί
          </span>
        </div>

        <div className="bar">
          <input
            placeholder="Αναζήτηση μηχανικού…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <button onClick={() => setCreating(!creating)}>
            + Νέος μηχανικός
          </button>
        </div>
      </div>

      {creating && (
        <EngineerForm
          onSave={saveNew}
          onCancel={() => setCreating(false)}
        />
      )}

      {editing && (
        <EngineerForm
          engineer={editing}
          onSave={saveEdit}
          onCancel={() => setEditing(null)}
        />
      )}

      <div className="client-balance-cards">
        <div>
          <span>Σύνολο μηχανικών</span>
          <strong>{db.engineers.length}</strong>
        </div>

        <div>
          <span>Συνολικές πληρωμές</span>
          <strong>
            {eur(
              sum(
                db.payments.filter((p) => p.kind === "engineer"),
                "amount",
              ),
            )}
          </strong>
        </div>
      </div>

      <div className="clients-table-wrap">
        <table className="clients-table">
          <thead>
            <tr>
              <th>ΜΗΧΑΝΙΚΟΣ</th>
              <th>ΕΙΔΙΚΟΤΗΤΑ</th>
              <th>ΤΗΛΕΦΩΝΟ</th>
              <th>EMAIL</th>
              <th className="right">ΠΛΗΡΩΜΕΣ</th>
              <th>ΕΝΕΡΓΕΙΕΣ</th>
            </tr>
          </thead>

          <tbody>
            {engineers.map((e) => (
              <tr key={e.id}>
                <td>
                  <b>{e.name}</b>
                  <small>{e.tax_id ? `ΑΦΜ: ${e.tax_id}` : ""}</small>
                </td>

                <td>{e.specialty || "—"}</td>

                <td>
                  {e.phone ? (
                    <a href={`tel:${e.phone}`}>{e.phone}</a>
                  ) : "—"}
                </td>

                <td>
                  {e.email ? (
                    <a href={`mailto:${e.email}`}>{e.email}</a>
                  ) : "—"}
                </td>

                <td className="right money">
                  {eur(paymentTotal(e.id))}
                </td>

                <td>
                  <div className="client-actions">
                    <button
                      className="ghost"
                      onClick={() => setEditing(e)}
                    >
                      Επεξεργασία
                    </button>

                    <button
                      className="danger"
                      onClick={() => api.del("engineers", e.id)}
                    >
                      Διαγραφή
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!engineers.length && (
          <div className="clients-empty">
            Δεν βρέθηκαν μηχανικοί.
          </div>
        )}
      </div>
    </section>
  );
}
