
import { useMemo, useState } from "react";
import { eur, sum, dt } from "../utils/formatters";

function EmployeeForm({ employee, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: employee?.name || "",
    phone: employee?.phone || "",
    email: employee?.email || "",
    address: employee?.address || "",
    tax_id: employee?.tax_id || "",
    birth_date: employee?.birth_date || "",
    hire_date: employee?.hire_date || "",
    job_title: employee?.job_title || "",
    department: employee?.department || "",
    employment_type: employee?.employment_type || "",
    salary: employee?.salary ?? "",
    hourly_rate: employee?.hourly_rate ?? "",
    bank_name: employee?.bank_name || "",
    iban: employee?.iban || "",
    emergency_contact: employee?.emergency_contact || "",
    emergency_phone: employee?.emergency_phone || "",
    notes: employee?.notes || "",
    active: employee?.active ?? true,
  });

  const set = (key, value) =>
    setForm((old) => ({ ...old, [key]: value }));

  const fields = [
    ["name", "Ονοματεπώνυμο", "text", true],
    ["phone", "Τηλέφωνο", "tel"],
    ["email", "Email", "email"],
    ["address", "Διεύθυνση", "text"],
    ["tax_id", "ΑΦΜ", "text"],
    ["birth_date", "Ημερομηνία γέννησης", "date"],
    ["hire_date", "Ημερομηνία πρόσληψης", "date"],
    ["job_title", "Θέση εργασίας", "text"],
    ["department", "Τμήμα", "text"],
    ["employment_type", "Είδος απασχόλησης", "text"],
    ["salary", "Μηνιαίος μισθός €", "number"],
    ["hourly_rate", "Ωρομίσθιο €", "number"],
    ["bank_name", "Τράπεζα", "text"],
    ["iban", "IBAN", "text"],
    ["emergency_contact", "Άτομο έκτακτης ανάγκης", "text"],
    ["emergency_phone", "Τηλέφωνο έκτακτης ανάγκης", "tel"],
  ];

  return (
    <form
      className="client-edit-panel"
      onSubmit={(e) => {
        e.preventDefault();

        const data = {
          ...form,
          salary: form.salary === "" ? null : Number(form.salary),
          hourly_rate:
            form.hourly_rate === "" ? null : Number(form.hourly_rate),
          active: Boolean(form.active),
        };

        onSave(data);
      }}
    >
      <h3>
        {employee ? "Επεξεργασία υπαλλήλου" : "Νέος υπάλληλος"}
      </h3>

      <div className="client-form">
        {fields.map(([key, label, type, required]) => (
          <label className="client-field" key={key}>
            {label}
            <input
              type={type}
              required={required}
              step={type === "number" ? "any" : undefined}
              value={form[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </label>
        ))}

        <label className="client-field">
          Κατάσταση
          <select
            value={form.active ? "true" : "false"}
            onChange={(e) => set("active", e.target.value === "true")}
          >
            <option value="true">Ενεργός</option>
            <option value="false">Ανενεργός</option>
          </select>
        </label>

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
          <button
            type="button"
            className="ghost"
            onClick={onCancel}
          >
            Ακύρωση
          </button>
        </div>
      </div>
    </form>
  );
}

export default function EmployeesPage({ db, api }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);

  const employees = useMemo(
    () =>
      db.employees.filter((e) =>
        [
          e.name,
          e.phone,
          e.email,
          e.tax_id,
          e.job_title,
          e.department,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [db.employees, search],
  );

  const paymentsFor = (id) =>
    db.payments.filter(
      (p) => p.employee_id === id && p.kind === "employee",
    );

  const saveNew = async (data) => {
    const ok = await api.add("employees", data);
    if (ok !== false) setCreating(false);
  };

  const saveEdit = async (data) => {
    const ok = await api.upd("employees", editing.id, data);
    if (ok !== false) setEditing(null);
  };

  const activeCount = db.employees.filter((e) => e.active !== false).length;

  return (
    <section className="client-details">
      <div className="head">
        <div>
          <h2>Υπάλληλοι</h2>
          <span className="sub">
            Διαχείριση προσωπικού και μισθοδοσίας
          </span>
        </div>

        <div className="bar">
          <input
            placeholder="Αναζήτηση υπαλλήλου…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <button onClick={() => setCreating(!creating)}>
            + Νέος υπάλληλος
          </button>
        </div>
      </div>

      {creating && (
        <EmployeeForm
          onSave={saveNew}
          onCancel={() => setCreating(false)}
        />
      )}

      {editing && (
        <EmployeeForm
          employee={editing}
          onSave={saveEdit}
          onCancel={() => setEditing(null)}
        />
      )}

      <div className="client-balance-cards">
        <div>
          <span>Σύνολο υπαλλήλων</span>
          <strong>{db.employees.length}</strong>
        </div>

        <div>
          <span>Ενεργοί υπάλληλοι</span>
          <strong>{activeCount}</strong>
        </div>

        <div>
          <span>Συνολικές πληρωμές</span>
          <strong>
            {eur(
              sum(
                db.payments.filter((p) => p.kind === "employee"),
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
              <th>ΥΠΑΛΛΗΛΟΣ</th>
              <th>ΘΕΣΗ</th>
              <th>ΤΗΛΕΦΩΝΟ</th>
              <th>ΠΡΟΣΛΗΨΗ</th>
              <th>ΚΑΤΑΣΤΑΣΗ</th>
              <th className="right">ΠΛΗΡΩΜΕΣ</th>
              <th>ΕΝΕΡΓΕΙΕΣ</th>
            </tr>
          </thead>

          <tbody>
            {employees.map((e) => (
              <tr key={e.id}>
                <td>
                  <b>{e.name}</b>
                  <small>{e.department || e.email || ""}</small>
                </td>

                <td>{e.job_title || "—"}</td>

                <td>
                  {e.phone ? (
                    <a href={`tel:${e.phone}`}>{e.phone}</a>
                  ) : "—"}
                </td>

                <td>{e.hire_date ? dt(e.hire_date) : "—"}</td>

                <td>
                  <span
                    className={
                      "badge " +
                      (e.active === false ? "cancelled" : "completed")
                    }
                  >
                    {e.active === false ? "Ανενεργός" : "Ενεργός"}
                  </span>
                </td>

                <td className="right money">
                  {eur(sum(paymentsFor(e.id), "amount"))}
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
                      onClick={() => api.del("employees", e.id)}
                    >
                      Διαγραφή
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!employees.length && (
          <div className="clients-empty">
            Δεν βρέθηκαν υπάλληλοι.
          </div>
        )}
      </div>
    </section>
  );
}
