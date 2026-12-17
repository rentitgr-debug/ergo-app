import { useState } from "react";
import { today } from "../../utils/formatters";


function WorkdayForm({ employees = [], onSubmit }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [day, setDay] = useState(today());
  const [hours, setHours] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const activeEmployees = employees.filter((e) => e.active !== false);

  const filtered = activeEmployees.filter((e) =>
    `${e.name || ""} ${e.phone || ""}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const submit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!selected) {
      setMessage("Επίλεξε έναν υπάλληλο από τη λίστα.");
      return;
    }

    if (!day || !amount || Number(amount) < 0) {
      setMessage("Έλεγξε την ημερομηνία και το ποσό.");
      return;
    }

    setSaving(true);

    const result = await onSubmit({
      worker: selected.name,
      day,
      hours: hours === "" ? null : Number(hours),
      amount: Number(amount),
    });

    setSaving(false);

    if (result !== false) {
      setSelected(null);
      setSearch("");
      setHours("");
      setAmount("");
      setDay(today());
      setMessage("Το μεροκάματο καταχωρήθηκε επιτυχώς.");
    } else {
      setMessage("Δεν ήταν δυνατή η καταχώρηση. Έλεγξε τα στοιχεία.");
    }
  };

  return (
    <form className="card" onSubmit={submit} style={{ marginBottom: 18 }}>
      <h3>Νέο μεροκάματο</h3>

      <label>
        Αναζήτηση υπαλλήλου με όνομα ή τηλέφωνο
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelected(null);
          }}
          placeholder="Γράψε όνομα ή αριθμό τηλεφώνου..."
          autoComplete="off"
        />
      </label>

      {!selected && (
        <div
          style={{
            border: "1px solid #dce3e0",
            borderRadius: 8,
            maxHeight: 190,
            overflowY: "auto",
            marginTop: 6,
            background: "#fff",
          }}
        >
          {filtered.map((employee) => (
            <button
              key={employee.id}
              type="button"
              className="ghost"
              style={{
                display: "flex",
                width: "100%",
                justifyContent: "space-between",
                textAlign: "left",
                borderRadius: 0,
                borderBottom: "1px solid #edf0ee",
              }}
              onClick={() => {
                setSelected(employee);
                setSearch(employee.name);
              }}
            >
              <b>{employee.name}</b>
              <span className="sub">{employee.phone || "Χωρίς τηλέφωνο"}</span>
            </button>
          ))}

          {!filtered.length && (
            <p className="sub" style={{ padding: 12 }}>
              {activeEmployees.length
                ? "Δεν βρέθηκε υπάλληλος με αυτά τα στοιχεία."
                : "Δεν υπάρχουν ενεργοί υπάλληλοι."}
            </p>
          )}
        </div>
      )}

      {selected && (
        <div className="app-notice success" style={{ marginTop: 10 }}>
          <span>
            Επιλέχθηκε: <b>{selected.name}</b>
            {selected.phone ? ` · ${selected.phone}` : ""}
          </span>

          <button
            type="button"
            className="x"
            onClick={() => {
              setSelected(null);
              setSearch("");
            }}
          >
            Αλλαγή
          </button>
        </div>
      )}

      <div className="row">
        <label>
          Ημερομηνία
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            required
          />
        </label>

        <label>
          Ώρες
          <input
            type="number"
            min="0"
            step="0.5"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="π.χ. 8"
          />
        </label>

        <label>
          Μεροκάματο €
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
      </div>

      {message && (
        <div className="app-notice" role="status">
          {message}
        </div>
      )}

      <button type="submit" disabled={saving || !selected}>
        {saving ? "Καταχώρηση…" : "Καταχώρηση μεροκάματου"}
      </button>
    </form>
  );
}

export default WorkdayForm;
