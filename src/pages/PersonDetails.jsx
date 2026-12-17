
import { useMemo, useState } from "react";
import { eur, sum, dt } from "../utils/formatters";

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return date.toLocaleDateString("el-GR");
};

const monthLabel = (value) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 7)}-01T00:00:00`);
  return date.toLocaleDateString("el-GR", {
    month: "long",
    year: "numeric",
  });
};

export default function PersonDetailsPage({ person, kind, db, api, back }) {
  const isEmployee = kind === "employee";
  const table = isEmployee ? "employees" : "engineers";
  const title = isEmployee ? "ΥΠΑΛΛΗΛΟΥ" : "ΜΗΧΑΝΙΚΟΥ";
  const paymentKind = isEmployee ? "employee" : "engineer";
  const foreignKey = isEmployee ? "employee_id" : "engineer_id";

  const [tab, setTab] = useState("overview");
  const [editing, setEditing] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showStampForm, setShowStampForm] = useState(false);
  const [editingStamp, setEditingStamp] = useState(null);
  const [stampError, setStampError] = useState("");

  const today = new Date().toISOString().slice(0, 10);

  const [stampForm, setStampForm] = useState({
    period: today,
    stamps: "1",
    notes: "",
  });

  const [form, setForm] = useState({
    name: person.name || "",
    phone: person.phone || "",
    email: person.email || "",
    address: person.address || "",
    tax_id: person.tax_id || "",
    notes: person.notes || "",
    ...(isEmployee
      ? {
          birth_date: person.birth_date || "",
          hire_date: person.hire_date || "",
          job_title: person.job_title || "",
          department: person.department || "",
          employment_type: person.employment_type || "",
          salary: person.salary ?? "",
          hourly_rate: person.hourly_rate ?? "",
          bank_name: person.bank_name || "",
          iban: person.iban || "",
          emergency_contact: person.emergency_contact || "",
          emergency_phone: person.emergency_phone || "",
          active: person.active !== false,
        }
      : { specialty: person.specialty || "" }),
  });

  const payments = useMemo(
    () =>
      db.payments
        .filter((p) => p.kind === paymentKind && p[foreignKey] === person.id)
        .sort((a, b) => (b.day || "").localeCompare(a.day || "")),
    [db.payments, paymentKind, foreignKey, person.id],
  );

  // Αναλυτικές εγγραφές ενσήμων ανά ημερομηνία
  const insuranceStamps = useMemo(
    () =>
      (db.employee_insurance_stamps || [])
        .filter((row) => row.employee_id === person.id)
        .sort((a, b) => (b.period || "").localeCompare(a.period || "")),
    [db.employee_insurance_stamps, person.id],
  );

  // Συνολικά ένσημα
  const totalStamps = insuranceStamps.reduce(
    (total, row) => total + Number(row.stamps || 0),
    0,
  );

  const currentYear = String(new Date().getFullYear());

  const currentYearStamps = insuranceStamps
    .filter((row) => row.period?.slice(0, 4) === currentYear)
    .reduce((total, row) => total + Number(row.stamps || 0), 0);

  // Ομαδοποίηση εγγραφών ανά μήνα
  const monthlyStamps = useMemo(() => {
    const groups = {};

    insuranceStamps.forEach((row) => {
      const month = row.period?.slice(0, 7);
      if (!month) return;

      if (!groups[month]) {
        groups[month] = {
          month,
          total: 0,
          entries: [],
        };
      }

      groups[month].total += Number(row.stamps || 0);
      groups[month].entries.push(row);
    });

    return Object.values(groups).sort((a, b) =>
      b.month.localeCompare(a.month),
    );
  }, [insuranceStamps]);

  const projects = useMemo(() => {
    if (!isEmployee) {
      return db.projects.filter((p) => p.engineer_id === person.id);
    }

    const projectIds = new Set(
      payments.map((p) => p.project_id).filter(Boolean),
    );

    return db.projects.filter((p) => projectIds.has(p.id));
  }, [db.projects, payments, isEmployee, person.id]);

  const totalPaid = sum(payments, "amount");

  const save = async (e) => {
    e.preventDefault();

    const data = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [
        k,
        typeof v === "string" ? v.trim() || null : v,
      ]),
    );

    const result = await api.upd(table, person.id, data);

    if (result !== false) setEditing(false);
  };

  const sendPayment = async (e) => {
    e.preventDefault();

    const data = new FormData(e.currentTarget);

    const row = {
      kind: paymentKind,
      [foreignKey]: person.id,
      project_id: data.get("project_id") || null,
      amount: data.get("amount"),
      day: data.get("day"),
      payment_method: data.get("payment_method") || null,
      reference: data.get("reference") || null,
      note: data.get("note") || null,
    };

    const result = await api.add("payments", row);

    if (result !== false) setShowPayment(false);
  };

  const openNewStamp = () => {
    setEditingStamp(null);
    setStampError("");

    setStampForm({
      period: today,
      stamps: "1",
      notes: "",
    });

    setShowStampForm(true);
  };

  const openEditStamp = (row) => {
    setEditingStamp(row);
    setStampError("");

    setStampForm({
      period: row.period?.slice(0, 10) || today,
      stamps: String(row.stamps ?? ""),
      notes: row.notes || "",
    });

    setShowStampForm(true);
  };

  // Γρήγορη προσθήκη +1, +2, +5 κ.λπ.
  const addStampAmount = (amount) => {
    setStampForm((old) => ({
      ...old,
      stamps: String(Number(old.stamps || 0) + amount),
    }));
  };

  const saveStamp = async (e) => {
    e.preventDefault();

    const day = stampForm.period;
    const count = Number(stampForm.stamps);

    if (!day || !Number.isInteger(count) || count <= 0) {
      setStampError("Συμπλήρωσε ημερομηνία και θετικό ακέραιο αριθμό ενσήμων.");
      return;
    }

    const payload = {
      employee_id: person.id,
      period: day,
      stamps: count,
      notes: stampForm.notes.trim() || null,
    };

    const result = editingStamp
      ? await api.upd("employee_insurance_stamps", editingStamp.id, payload)
      : await api.add("employee_insurance_stamps", payload);

    if (result !== false) {
      setShowStampForm(false);
      setEditingStamp(null);
      setStampError("");
    }
  };

  const mailSubject = encodeURIComponent(
    isEmployee ? "Επικοινωνία" : "Συνεργασία",
  );

  const mailBody = encodeURIComponent(
    `Καλησπέρα ${person.name || ""},\n\n`,
  );

  const callLink = person.phone ? `tel:${person.phone}` : null;

  const emailLink = person.email
    ? `mailto:${person.email}?subject=${mailSubject}&body=${mailBody}`
    : null;

  const updateField = (key, value) =>
    setForm((old) => ({ ...old, [key]: value }));

  return (
    <section className="client-details">
      <div className="client-detail-top">
        <button className="back-link" onClick={back}>
          ← {isEmployee ? "Υπάλληλοι" : "Μηχανικοί"}
        </button>

        <div className="detail-top-actions">
          {callLink && (
            <a className="ghost" href={callLink}>
              <span>☎ Κλήση</span>
            </a>
          )}

          {emailLink && (
            <a className="ghost" href={emailLink}>
              <span>✉ Email</span>
            </a>
          )}

          <button className="ghost" onClick={() => window.print()}>
            Εκτύπωση / PDF
          </button>

          <button onClick={() => setEditing(!editing)}>
            {editing ? "Κλείσιμο επεξεργασίας" : "✎ Επεξεργασία"}
          </button>
        </div>
      </div>

      <div className="client-profile-head">
        <div className="client-avatar">
          {(person.name || "?").trim().slice(0, 1).toLocaleUpperCase("el")}
        </div>

        <div className="client-profile-name">
          <div className="eyebrow">ΚΑΡΤΕΛΑ {title}</div>
          <h2>{person.name}</h2>
          <p>
            {[
              person.job_title || person.specialty,
              person.phone,
              person.email,
            ]
              .filter(Boolean)
              .join(" · ") || "Δεν έχουν συμπληρωθεί στοιχεία"}
          </p>
        </div>
      </div>

      {editing && (
        <form className="client-edit-panel" onSubmit={save}>
          <h3>Στοιχεία {isEmployee ? "υπαλλήλου" : "μηχανικού"}</h3>

          <div className="client-form">
            {[
              ["name", "Ονοματεπώνυμο"],
              ["phone", "Τηλέφωνο"],
              ["email", "Email"],
              ["address", "Διεύθυνση"],
              ["tax_id", "ΑΦΜ"],
            ].map(([k, label]) => (
              <label className="client-field" key={k}>
                {label}
                <input
                  value={form[k] || ""}
                  onChange={(e) => updateField(k, e.target.value)}
                />
              </label>
            ))}

            {isEmployee ? (
              <>
                {[
                  ["birth_date", "Ημερομηνία γέννησης", "date"],
                  ["hire_date", "Ημερομηνία πρόσληψης", "date"],
                  ["job_title", "Θέση εργασίας"],
                  ["department", "Τμήμα"],
                  ["employment_type", "Τύπος απασχόλησης"],
                  ["salary", "Μηνιαίος μισθός €", "number"],
                  ["hourly_rate", "Ωρομίσθιο €", "number"],
                  ["bank_name", "Τράπεζα"],
                  ["iban", "IBAN"],
                  ["emergency_contact", "Πρόσωπο έκτακτης ανάγκης"],
                  ["emergency_phone", "Τηλέφωνο έκτακτης ανάγκης"],
                ].map(([k, label, type]) => (
                  <label className="client-field" key={k}>
                    {label}
                    <input
                      type={type || "text"}
                      step={type === "number" ? "any" : undefined}
                      value={form[k] ?? ""}
                      onChange={(e) => updateField(k, e.target.value)}
                    />
                  </label>
                ))}

                <label className="client-field">
                  Κατάσταση
                  <select
                    value={form.active ? "true" : "false"}
                    onChange={(e) =>
                      updateField("active", e.target.value === "true")
                    }
                  >
                    <option value="true">Ενεργός/ή</option>
                    <option value="false">Ανενεργός/ή</option>
                  </select>
                </label>
              </>
            ) : (
              <label className="client-field">
                Ειδικότητα
                <input
                  value={form.specialty || ""}
                  onChange={(e) =>
                    updateField("specialty", e.target.value)
                  }
                />
              </label>
            )}

            <label className="client-field client-wide">
              Παρατηρήσεις
              <textarea
                rows="4"
                value={form.notes || ""}
                onChange={(e) => updateField("notes", e.target.value)}
              />
            </label>

            <div className="client-actions client-wide">
              <button type="submit">Αποθήκευση αλλαγών</button>
            </div>
          </div>
        </form>
      )}

      <div className="client-balance-cards">
        <div>
          <span>Συνολικές πληρωμές</span>
          <strong>{eur(totalPaid)}</strong>
        </div>

        <div>
          <span>Αριθμός κινήσεων</span>
          <strong>{payments.length}</strong>
        </div>

        <div>
          <span>Συνδεδεμένα έργα</span>
          <strong>{projects.length}</strong>
        </div>

        {isEmployee && (
          <div>
            <span>Συνολικά ένσημα</span>
            <strong>{totalStamps.toLocaleString("el-GR")}</strong>
          </div>
        )}
      </div>

      <nav className="client-tabs">
        {[
          ["overview", "Επισκόπηση"],
          ["projects", "Έργα"],
          ["transactions", "Οικονομικές κινήσεις"],
          ["notes", "Παρατηρήσεις"],
          ...(isEmployee ? [["insurance", "Ασφαλιστικά ένσημα"]] : []),
        ].map(([k, label]) => (
          <button
            key={k}
            className={tab === k ? "active" : ""}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="client-detail-grid">
          <article className="client-panel">
            <h3>Στοιχεία επικοινωνίας</h3>

            <dl>
              <dt>Ονοματεπώνυμο</dt>
              <dd>{person.name}</dd>

              <dt>Τηλέφωνο</dt>
              <dd>{person.phone || "—"}</dd>

              <dt>Email</dt>
              <dd>{person.email || "—"}</dd>

              <dt>Διεύθυνση</dt>
              <dd>{person.address || "—"}</dd>

              <dt>ΑΦΜ</dt>
              <dd>{person.tax_id || "—"}</dd>

              {isEmployee ? (
                <>
                  <dt>Θέση εργασίας</dt>
                  <dd>{person.job_title || "—"}</dd>

                  <dt>Τμήμα</dt>
                  <dd>{person.department || "—"}</dd>

                  <dt>Ημερομηνία πρόσληψης</dt>
                  <dd>{person.hire_date ? dt(person.hire_date) : "—"}</dd>

                  <dt>Κατάσταση</dt>
                  <dd>
                    {person.active === false ? "Ανενεργός/ή" : "Ενεργός/ή"}
                  </dd>
                </>
              ) : (
                <>
                  <dt>Ειδικότητα</dt>
                  <dd>{person.specialty || "—"}</dd>
                </>
              )}
            </dl>
          </article>

          <article className="client-panel">
            <h3>Οικονομική σύνοψη</h3>

            <div className="summary-line">
              <span>Οικονομικές κινήσεις</span>
              <b>{payments.length}</b>
            </div>

            <div className="summary-line">
              <span>Συνδεδεμένα έργα</span>
              <b>{projects.length}</b>
            </div>

            {isEmployee && (
              <>
                <div className="summary-line">
                  <span>Μηνιαίος μισθός</span>
                  <b>{person.salary ? eur(person.salary) : "—"}</b>
                </div>

                <div className="summary-line">
                  <span>Ωρομίσθιο</span>
                  <b>{person.hourly_rate ? eur(person.hourly_rate) : "—"}</b>
                </div>

                <div className="summary-line">
                  <span>Ένσημα τρέχοντος έτους</span>
                  <b>{currentYearStamps.toLocaleString("el-GR")}</b>
                </div>
              </>
            )}

            <div className="summary-line total">
              <span>Συνολικές πληρωμές</span>
              <b>{eur(totalPaid)}</b>
            </div>
          </article>
        </div>
      )}

      {tab === "projects" && (
        <div className="client-panel">
          <h3>Συνδεδεμένα έργα</h3>

          <div className="clients-table-wrap">
            <table className="clients-table">
              <thead>
                <tr>
                  <th>ΕΡΓΟ</th>
                  <th>ΚΑΤΑΣΤΑΣΗ</th>
                  <th>ΤΟΠΟΘΕΣΙΑ</th>
                </tr>
              </thead>

              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.name}</b></td>
                    <td>{p.status || "Σε εξέλιξη"}</td>
                    <td>{p.location || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!projects.length && (
              <div className="clients-empty">
                Δεν υπάρχουν συνδεδεμένα έργα.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "transactions" && (
        <div className="client-panel">
          <div className="client-detail-top">
            <h3>Ιστορικό πληρωμών</h3>
            <button onClick={() => setShowPayment(true)}>
              + Νέα πληρωμή
            </button>
          </div>

          <div className="clients-table-wrap">
            <table className="clients-table">
              <thead>
                <tr>
                  <th>ΗΜΕΡΟΜΗΝΙΑ</th>
                  <th>ΕΡΓΟ</th>
                  <th>ΤΡΟΠΟΣ</th>
                  <th>ΑΙΤΙΟΛΟΓΙΑ</th>
                  <th className="right">ΠΟΣΟ</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{dt(p.day)}</td>
                    <td>
                      {db.projects.find((x) => x.id === p.project_id)?.name || "—"}
                    </td>
                    <td>{p.payment_method || "—"}</td>
                    <td>{p.note || p.reference || "—"}</td>
                    <td className="right money">{eur(p.amount)}</td>
                    <td>
                      <button
                        className="danger"
                        onClick={() => api.del("payments", p.id)}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {!payments.length && (
              <div className="clients-empty">
                Δεν υπάρχουν καταχωρημένες πληρωμές.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "notes" && (
        <div className="client-panel">
          <h3>Παρατηρήσεις</h3>
          <p className="client-notes">
            {person.notes || "Δεν έχουν καταχωρηθεί παρατηρήσεις."}
          </p>
          <button className="ghost" onClick={() => setEditing(true)}>
            Επεξεργασία παρατηρήσεων
          </button>
        </div>
      )}

      {tab === "insurance" && isEmployee && (
        <div className="client-panel">
          <div className="client-detail-top">
            <div>
              <h3>Ασφαλιστικά ένσημα</h3>
              <p className="client-notes">
                Καταχώρησε ένσημα με ακριβή ημερομηνία. Μπορείς να κάνεις
                πολλές καταχωρήσεις μέσα στον ίδιο μήνα.
              </p>
            </div>

            <button onClick={openNewStamp}>
              + Προσθήκη ενσήμων
            </button>
          </div>

          <div className="client-balance-cards">
            <div>
              <span>Σύνολο ενσήμων</span>
              <strong>{totalStamps.toLocaleString("el-GR")}</strong>
            </div>

            <div>
              <span>Ένσημα {currentYear}</span>
              <strong>{currentYearStamps.toLocaleString("el-GR")}</strong>
            </div>

            <div>
              <span>Μήνες με καταχώρηση</span>
              <strong>{monthlyStamps.length}</strong>
            </div>

            <div>
              <span>Συνολικές εγγραφές</span>
              <strong>{insuranceStamps.length}</strong>
            </div>
          </div>

          {!insuranceStamps.length ? (
            <div className="clients-empty">
              Δεν υπάρχουν ακόμη καταχωρήσεις ενσήμων για αυτόν τον υπάλληλο.
            </div>
          ) : (
            <div>
              {monthlyStamps.map((group) => (
                <div
                  key={group.month}
                  className="client-panel"
                  style={{ marginTop: "16px" }}
                >
                  <div className="client-detail-top">
                    <h3>{monthLabel(group.month)}</h3>
                    <strong>
                      Σύνολο μήνα: {group.total.toLocaleString("el-GR")} ένσημα
                    </strong>
                  </div>

                  <div className="clients-table-wrap">
                    <table className="clients-table">
                      <thead>
                        <tr>
                          <th>ΗΜΕΡΟΜΗΝΙΑ</th>
                          <th className="right">ΕΝΣΗΜΑ</th>
                          <th>ΠΑΡΑΤΗΡΗΣΕΙΣ</th>
                          <th>ΕΝΕΡΓΕΙΕΣ</th>
                        </tr>
                      </thead>

                      <tbody>
                        {group.entries.map((row) => (
                          <tr key={row.id}>
                            <td><b>{dateLabel(row.period)}</b></td>

                            <td className="right money">
                              +{Number(row.stamps || 0).toLocaleString("el-GR")}
                            </td>

                            <td>{row.notes || "—"}</td>

                            <td>
                              <button
                                className="ghost"
                                onClick={() => openEditStamp(row)}
                              >
                                Επεξεργασία
                              </button>{" "}

                              <button
                                className="danger"
                                onClick={() =>
                                  api.del("employee_insurance_stamps", row.id)
                                }
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showPayment && (
        <div className="overlay no-print">
          <div className="modal">
            <header>
              <h3>Νέα πληρωμή</h3>
              <button
                className="x"
                onClick={() => setShowPayment(false)}
              >
                ×
              </button>
            </header>

            <form className="row" onSubmit={sendPayment}>
              <label>
                Έργο
                <select name="project_id" defaultValue="">
                  <option value="">Χωρίς σύνδεση με έργο</option>
                  {db.projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Ποσό €
                <input
                  name="amount"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                />
              </label>

              <label>
                Ημερομηνία
                <input
                  name="day"
                  type="date"
                  defaultValue={today}
                  required
                />
              </label>

              <label>
                Τρόπος πληρωμής
                <select name="payment_method" defaultValue="">
                  <option value="">—</option>
                  <option value="Μετρητά">Μετρητά</option>
                  <option value="Τραπεζική μεταφορά">Τραπεζική μεταφορά</option>
                  <option value="Κάρτα">Κάρτα</option>
                  <option value="Άλλο">Άλλο</option>
                </select>
              </label>

              <label>
                Παραστατικό / Αναφορά
                <input name="reference" />
              </label>

              <label>
                Αιτιολογία
                <input name="note" />
              </label>

              <div className="client-actions" style={{ width: "100%" }}>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShowPayment(false)}
                >
                  Ακύρωση
                </button>

                <button type="submit">Καταχώρηση πληρωμής</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showStampForm && (
        <div className="overlay no-print">
          <div className="modal">
            <header>
              <h3>
                {editingStamp ? "Επεξεργασία ενσήμων" : "Προσθήκη ενσήμων"}
              </h3>

              <button
                className="x"
                onClick={() => setShowStampForm(false)}
              >
                ×
              </button>
            </header>

            <form className="row" onSubmit={saveStamp}>
              {stampError && (
                <p
                  className="client-notes"
                  style={{ color: "#b42318", width: "100%" }}
                >
                  {stampError}
                </p>
              )}

              <label style={{ width: "100%" }}>
                Ημερομηνία ενσήμων
                <input
                  type="date"
                  value={stampForm.period}
                  required
                  onChange={(e) =>
                    setStampForm((old) => ({
                      ...old,
                      period: e.target.value,
                    }))
                  }
                />
              </label>

              <label style={{ width: "100%" }}>
                Αριθμός ενσήμων
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={stampForm.stamps}
                  required
                  onChange={(e) =>
                    setStampForm((old) => ({
                      ...old,
                      stamps: e.target.value,
                    }))
                  }
                />
              </label>

              {!editingStamp && (
                <div style={{ width: "100%" }}>
                  <p style={{ marginBottom: "8px" }}>
                    Γρήγορη προσθήκη:
                  </p>

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    {[1, 2, 3, 5, 10].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        className="ghost"
                        onClick={() => addStampAmount(amount)}
                      >
                        +{amount}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="ghost"
                      onClick={() =>
                        setStampForm((old) => ({ ...old, stamps: "1" }))
                      }
                    >
                      Μηδενισμός
                    </button>
                  </div>
                </div>
              )}

              <label style={{ width: "100%" }}>
                Παρατηρήσεις
                <textarea
                  rows="3"
                  value={stampForm.notes}
                  onChange={(e) =>
                    setStampForm((old) => ({
                      ...old,
                      notes: e.target.value,
                    }))
                  }
                />
              </label>

              <div className="client-actions" style={{ width: "100%" }}>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShowStampForm(false)}
                >
                  Ακύρωση
                </button>

                <button type="submit">
                  {editingStamp ? "Αποθήκευση αλλαγών" : "Καταχώρηση ενσήμων"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
