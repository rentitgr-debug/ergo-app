import { useEffect, useState } from "react";
import Form from "./components/common/Form";
import Modal from "./components/common/Modal";
import Login from "./components/common/Login";
import Tbl from "./components/common/Table";
import Board from "./components/projects/Board";
import WorkdayForm from "./components/projects/WorkdayForm";
import PayForm from "./components/payments/PayForm";
import CompanySettings from "./components/settings/CompanySettings";
import { supabase } from "./supabase";
import useDB from "./hooks/useDB";
import {
  eur,
  today,
  sum,
  dt,
  cost,
  STATUS,
  badge,
  nm,
} from "./utils/formatters";
import ClientsPage from "./pages/Clients";
import ClientDetailsPage from "./pages/ClientDetails";
import PersonDetailsPage from "./pages/PersonDetails";
import Payments from "./pages/Payments";

/* ---------- Θέματα εμφάνισης ---------- */

const THEME_STORAGE_KEY = "ergo-app-theme";

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : "light";
  } catch {
    return "light";
  }
}

/* ---------- Έργο ---------- */

function ProjectPage({ p, db, api, back, company }) {
  const [tab, setTab] = useState("info");
  const [notes, setNotes] = useState(p.notes || "");

  const [plans, setPlans] = useState(() => {
    const saved = p.drawing;

    if (
      Array.isArray(saved) &&
      saved.length > 0 &&
      saved[0] &&
      Array.isArray(saved[0].shapes)
    ) {
      return saved.map((plan, index) => ({
        id: plan.id || `plan-${index + 1}`,
        name: plan.name || `Σχέδιο ${index + 1}`,
        shapes: plan.shapes || [],
        scale: Number(plan.scale) || 100,
      }));
    }

    return [
      {
        id: "plan-1",
        name: "Σχέδιο 1",
        shapes: Array.isArray(saved) ? saved : [],
        scale: Number(p.scale) || 100,
      },
    ];
  });

  const [activePlanId, setActivePlanId] = useState("plan-1");

  const activePlan = plans.find((plan) => plan.id === activePlanId) || plans[0];

  const updateActivePlan = (changes) => {
    setPlans((current) =>
      current.map((plan) =>
        plan.id === activePlanId ? { ...plan, ...changes } : plan,
      ),
    );
  };

  const addPlan = () => {
    const nextNumber = plans.length + 1;
    const newPlan = {
      id: `plan-${Date.now()}`,
      name: `Σχέδιο ${nextNumber}`,
      shapes: [],
      scale: 100,
    };

    setPlans((current) => [...current, newPlan]);
    setActivePlanId(newPlan.id);
  };

  const deletePlan = (id) => {
    if (plans.length <= 1) {
      window.alert("Πρέπει να υπάρχει τουλάχιστον ένα σχέδιο στο έργο.");
      return;
    }

    const remaining = plans.filter((plan) => plan.id !== id);
    setPlans(remaining);

    if (activePlanId === id) {
      setActivePlanId(remaining[0].id);
    }
  };

  const save = async () =>
    api.upd("projects", p.id, {
      drawing: plans,
      scale: activePlan?.scale || 100,
      notes,
    });

  const wd = db.workdays.filter((w) => w.project_id === p.id);
  const mt = db.materials.filter((m) => m.project_id === p.id);
  const pay = db.payments.filter((x) => x.project_id === p.id);

  const total = cost(db, p.id);

  const paid = sum(
    pay.filter((x) => x.kind === "client"),
    "amount",
  );

  const del = (t, id) => (
    <button className="danger no-print" onClick={() => api.del(t, id)}>
      ×
    </button>
  );

  const o = (l) =>
    l.map((x) => ({
      v: x.id,
      l: x.name,
    }));

  const who = (x) => {
    if (x.kind === "client") return nm(db.clients, x.client_id);
    if (x.kind === "employee") return nm(db.employees || [], x.employee_id);
    return nm(db.engineers, x.engineer_id);
  };

  const wdRows = wd.map((w) => (
    <tr key={w.id}>
      <td>{dt(w.day)}</td>
      <td>{w.worker}</td>
      <td>{w.hours}</td>
      <td className="n">{eur(w.amount)}</td>
      <td>{del("workdays", w.id)}</td>
    </tr>
  ));

  const mtRows = mt.map((m) => (
    <tr key={m.id}>
      <td>{dt(m.day)}</td>
      <td>{m.description}</td>
      <td className="n">{eur(m.amount)}</td>
      <td>{del("materials", m.id)}</td>
    </tr>
  ));

  const payRows = pay.map((x) => (
    <tr key={x.id}>
      <td>{dt(x.day)}</td>
      <td>
        {x.kind === "client"
          ? "Είσπραξη από πελάτη"
          : x.kind === "employee"
            ? "Πληρωμή υπαλλήλου"
            : "Πληρωμή μηχανικού"}
      </td>
      <td>{who(x)}</td>
      <td>{x.note}</td>
      <td className="n">{eur(x.amount)}</td>
      <td>{del("payments", x.id)}</td>
    </tr>
  ));

  return (
    <div>
      <div className="bar no-print">
        <button className="ghost" onClick={back}>
          ← Έργα
        </button>

        <button onClick={save}>Αποθήκευση</button>

        <button className="ghost" onClick={() => window.print()}>
          Εξαγωγή PDF
        </button>
      </div>

      <div className="head">
        <div>
          <h2>{p.name}</h2>
          <span className="sub">
            {[p.location, p.start_date && dt(p.start_date)]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>

        <span className={"badge " + badge(p.status)}>
          {p.status || "Σε εξέλιξη"}
        </span>
      </div>

      <div className="stats">
        <div>
          <span>Πελάτης</span>
          <b>{nm(db.clients, p.client_id)}</b>
        </div>
        <div>
          <span>Μηχανικός</span>
          <b>{nm(db.engineers, p.engineer_id)}</b>
        </div>
        <div>
          <span>Κόστος</span>
          <b>{eur(total)}</b>
        </div>
        <div>
          <span>Εισπράξεις</span>
          <b>{eur(paid)}</b>
        </div>
        <div>
          <span>Υπόλοιπο</span>
          <b className={total - paid > 0 ? "owe" : ""}>{eur(total - paid)}</b>
        </div>
      </div>

      <div className="tabs no-print">
        {[
          ["info", "Στοιχεία"],
          ["plan", "Σχέδια"],
          ["notes", "Σημειώσεις"],
          ["wd", `Μεροκάματα (${wd.length})`],
          ["mt", `Υλικά (${mt.length})`],
          ["pay", `Πληρωμές (${pay.length})`],
        ].map(([k, l]) => (
          <button
            key={k}
            className={tab === k ? "on" : "ghost"}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="no-print">
        {tab === "info" && (
          <div className="card">
            <Form
              keep
              btn="Αποθήκευση στοιχείων"
              init={{
                name: p.name,
                client_id: p.client_id,
                engineer_id: p.engineer_id,
                location: p.location,
                start_date: p.start_date,
                status: p.status || "Σε εξέλιξη",
              }}
              fields={[
                { k: "name", l: "Όνομα έργου", req: 1 },
                { k: "client_id", l: "Πελάτης", opts: o(db.clients), req: 1 },
                { k: "engineer_id", l: "Μηχανικός", opts: o(db.engineers) },
                { k: "location", l: "Τοποθεσία" },
                { k: "start_date", l: "Έναρξη", t: "date" },
                { k: "status", l: "Κατάσταση", opts: STATUS },
              ]}
              onSubmit={(r) => api.upd("projects", p.id, r)}
            />
          </div>
        )}

        {tab === "plan" && (
          <div>
            <div
              className="bar"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 8,
                marginBottom: 14,
              }}
            >
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <button
                    className={activePlanId === plan.id ? "on" : "ghost"}
                    onClick={() => setActivePlanId(plan.id)}
                  >
                    {plan.name}
                  </button>

                  {plans.length > 1 && (
                    <button
                      type="button"
                      className="danger"
                      title={`Διαγραφή ${plan.name}`}
                      onClick={() => deletePlan(plan.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}

              <button type="button" onClick={addPlan}>
                + Νέο σχέδιο
              </button>
            </div>

            {activePlan && (
              <>
                <h3>{activePlan.name}</h3>

                <label style={{ marginBottom: 8, maxWidth: 260 }}>
                  Κλίμακα (εικονοστοιχεία ανά μέτρο)
                  <input
                    type="number"
                    value={activePlan.scale}
                    min="10"
                    onChange={(e) =>
                      updateActivePlan({
                        scale: Number(e.target.value) || 100,
                      })
                    }
                  />
                </label>

                <Board
                  key={activePlan.id}
                  shapes={activePlan.shapes}
                  onChange={(newShapes) =>
                    updateActivePlan({ shapes: newShapes })
                  }
                  scale={activePlan.scale}
                  company={company}
                />
              </>
            )}
          </div>
        )}

        {tab === "notes" && (
          <textarea
            className="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Σημειώσεις έργου…"
          />
        )}

        {tab === "wd" && (
          <>
            <WorkdayForm
              employees={db.employees || []}
              onSubmit={(r) => api.add("workdays", { ...r, project_id: p.id })}
            />

            <div className="head">
              <div>
                <h3>Καταχωρημένα μεροκάματα</h3>
                <span className="sub">{wd.length} καταχωρήσεις</span>
              </div>
              <b>{eur(sum(wd, "amount"))}</b>
            </div>

            <Tbl
              head={["Ημερομηνία", "Εργαζόμενος", "Ώρες", "€Ποσό", ""]}
              rows={wdRows}
            />
          </>
        )}

        {tab === "mt" && (
          <>
            <Form
              init={{ day: today() }}
              fields={[
                { k: "description", l: "Περιγραφή", req: 1 },
                { k: "day", l: "Ημερομηνία", t: "date" },
                { k: "amount", l: "Ποσό €", t: "number", req: 1 },
              ]}
              onSubmit={(r) => api.add("materials", { ...r, project_id: p.id })}
            />

            <Tbl
              head={["Ημερομηνία", "Περιγραφή", "€Ποσό", ""]}
              rows={mtRows}
            />
          </>
        )}

        {tab === "pay" && (
          <>
            <PayForm
              db={db}
              api={api}
              init={{
                kind: "client",
                client_id: p.client_id,
                project_id: p.id,
                day: today(),
              }}
            />

            <Tbl
              head={["Ημερομηνία", "Τύπος", "Όνομα", "Σημείωση", "€Ποσό", ""]}
              rows={payRows}
            />
          </>
        )}
      </div>

      <div className="print-only">
        {plans.map((plan) => (
          <div key={plan.id}>
            <h3>{plan.name}</h3>
            <Board
              shapes={plan.shapes}
              scale={plan.scale}
              readOnly
              onChange={() => {}}
              company={company}
            />
          </div>
        ))}

        <h3>Σημειώσεις</h3>
        <p style={{ whiteSpace: "pre-wrap" }}>{notes}</p>

        <h3>Μεροκάματα</h3>
        <Tbl
          head={["Ημερομηνία", "Εργαζόμενος", "Ώρες", "€Ποσό", ""]}
          rows={wdRows}
        />

        <h3>Υλικά</h3>
        <Tbl head={["Ημερομηνία", "Περιγραφή", "€Ποσό", ""]} rows={mtRows} />

        <h3>Πληρωμές</h3>
        <Tbl
          head={["Ημερομηνία", "Τύπος", "Όνομα", "Σημείωση", "€Ποσό", ""]}
          rows={payRows}
        />
      </div>
    </div>
  );
}

/* ---------- Έργα ---------- */

function Projects({ db, api, open }) {
  const [show, setShow] = useState(false);
  const [q, setQ] = useState("");

  const o = (l) =>
    l.map((x) => ({
      v: x.id,
      l: x.name,
    }));

  const list = db.projects.filter((p) =>
    [p.name, nm(db.clients, p.client_id), p.location]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );

  const projectData = (p) => {
    const total = cost(db, p.id);
    const paid = sum(
      db.payments.filter((x) => x.project_id === p.id && x.kind === "client"),
      "amount",
    );

    return { total, balance: total - paid };
  };

  return (
    <div className="projects-page">
      <div className="head projects-header">
        <div>
          <h2>Έργα</h2>
          <span className="sub">{db.projects.length} συνολικά</span>
        </div>

        <div className="bar projects-toolbar">
          <input
            placeholder="Αναζήτηση έργου…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button onClick={() => setShow(true)}>+ Νέο έργο</button>
        </div>
      </div>

      {show && (
        <Modal title="Νέο έργο" onClose={() => setShow(false)}>
          <Form
            btn="Δημιουργία έργου"
            init={{
              status: "Σε εξέλιξη",
              start_date: today(),
            }}
            fields={[
              { k: "name", l: "Όνομα έργου", req: 1 },
              { k: "client_id", l: "Πελάτης", opts: o(db.clients), req: 1 },
              { k: "engineer_id", l: "Μηχανικός", opts: o(db.engineers) },
              { k: "location", l: "Τοποθεσία" },
              { k: "start_date", l: "Έναρξη", t: "date" },
              { k: "status", l: "Κατάσταση", opts: STATUS },
            ]}
            onSubmit={async (r) => {
              const ok = await api.add("projects", r);
              if (ok !== false) setShow(false);
              return ok;
            }}
          />
        </Modal>
      )}

      {/* Προβολή υπολογιστή */}
      <div className="projects-desktop">
        <Tbl
          head={[
            "Έργο",
            "Πελάτης",
            "Μηχανικός",
            "Κατάσταση",
            "€Κόστος",
            "€Υπόλοιπο",
            "",
          ]}
          rows={list.map((p) => {
            const { total, balance } = projectData(p);

            return (
              <tr key={p.id} className="click" onClick={() => open(p.id)}>
                <td>
                  <b>{p.name}</b>
                  <div className="sub">{p.location}</div>
                </td>
                <td>{nm(db.clients, p.client_id)}</td>
                <td>{nm(db.engineers, p.engineer_id)}</td>
                <td>
                  <span className={"badge " + badge(p.status)}>
                    {p.status || "Σε εξέλιξη"}
                  </span>
                </td>
                <td className="n">{eur(total)}</td>
                <td className={"n " + (balance > 0 ? "owe" : "")}>
                  {eur(balance)}
                </td>
                <td>
                  <button
                    className="danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      api.del("projects", p.id);
                    }}
                  >
                    ×
                  </button>
                </td>
              </tr>
            );
          })}
        />
      </div>

      {/* Προβολή κινητού */}
      <div className="projects-mobile">
        {list.map((p) => {
          const { total, balance } = projectData(p);

          return (
            <div
              key={p.id}
              className="project-mobile-card"
              onClick={() => open(p.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") open(p.id);
              }}
            >
              <div className="project-mobile-top">
                <div>
                  <b className="project-mobile-name">{p.name}</b>
                  <div className="sub">{p.location || "Χωρίς τοποθεσία"}</div>
                </div>
                <span className={"badge " + badge(p.status)}>
                  {p.status || "Σε εξέλιξη"}
                </span>
              </div>

              <div className="project-mobile-details">
                <div>
                  <span>Πελάτης</span>
                  <b>{nm(db.clients, p.client_id)}</b>
                </div>
                <div>
                  <span>Μηχανικός</span>
                  <b>{nm(db.engineers, p.engineer_id)}</b>
                </div>
              </div>

              <div className="project-mobile-finances">
                <div>
                  <span>Κόστος</span>
                  <b>{eur(total)}</b>
                </div>
                <div>
                  <span>Υπόλοιπο</span>
                  <b className={balance > 0 ? "owe" : ""}>{eur(balance)}</b>
                </div>
              </div>

              <div className="project-mobile-actions">
                <span>Προβολή έργου →</span>
                <button
                  className="danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    api.del("projects", p.id);
                  }}
                  aria-label="Διαγραφή έργου"
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {!list.length && (
        <p className="sub">
          Δεν υπάρχουν έργα. Πάτα «+ Νέο έργο» για να ξεκινήσεις.
        </p>
      )}
    </div>
  );
}

/* ---------- Μηχανικοί και υπάλληλοι ---------- */


function ContactsFallback({ kind, db, api, onOpen }) {
  const isEmployee = kind === "employees";
  const table = isEmployee ? "employees" : "engineers";
  const title = isEmployee ? "Υπάλληλοι" : "Μηχανικοί";
  const people = isEmployee ? db.employees || [] : db.engineers;

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const openEdit = (person) => {
    setEditing(person?.id || "new");

    setForm(
      person
        ? { ...person }
        : {
            name: "",
            phone: "",
            email: "",
            address: "",
            notes: "",
            ...(isEmployee
              ? {
                  tax_id: "",
                  birth_date: "",
                  hire_date: "",
                  job_title: "",
                  department: "",
                  employment_type: "",
                  salary: "",
                  hourly_rate: "",
                  bank_name: "",
                  iban: "",
                  emergency_contact: "",
                  emergency_phone: "",
                  active: true,
                }
              : { specialty: "", tax_id: "" }),
          },
    );
  };

  const paymentsFor = (person) =>
    db.payments.filter((p) =>
      isEmployee
        ? p.kind === "employee" && p.employee_id === person.id
        : p.kind === "engineer" && p.engineer_id === person.id,
    );

  const paidFor = (person) => sum(paymentsFor(person), "amount");

  const save = async (e) => {
    e.preventDefault();

    const data = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v === "" ? null : v]),
    );

    const result =
      editing === "new"
        ? await api.add(table, data)
        : await api.upd(table, editing, data);

    if (result !== false) setEditing(null);
  };

  const contactActions = (person) => (
    <div className="contact-card-actions">
      <button
        className="ghost"
        onClick={(e) => {
          e.stopPropagation();
          openEdit(person);
        }}
      >
        Επεξεργασία
      </button>
      <button
        className="danger"
        onClick={(e) => {
          e.stopPropagation();
          api.del(table, person.id);
        }}
      >
        ×
      </button>
    </div>
  );

  const personCard = (person) => (
    <div
      key={person.id}
      className="contact-mobile-card"
      onClick={() => onOpen(person.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(person.id);
      }}
    >
      <div className="contact-card-top">
        <b>{person.name}</b>
        {isEmployee && (
          <span className={"badge " + (person.active === false ? "danger" : "ok")}>
            {person.active === false ? "Ανενεργός/ή" : "Ενεργός/ή"}
          </span>
        )}
      </div>

      <div className="contact-card-info">
        <div>
          <span>Τηλέφωνο</span>
          {person.phone ? (
            <a
              href={`tel:${person.phone}`}
              onClick={(e) => e.stopPropagation()}
            >
              {person.phone}
            </a>
          ) : (
            <b>—</b>
          )}
        </div>

        <div>
          <span>Email</span>
          {person.email ? (
            <a
              href={`mailto:${person.email}`}
              onClick={(e) => e.stopPropagation()}
            >
              {person.email}
            </a>
          ) : (
            <b>—</b>
          )}
        </div>

        <div>
          <span>{isEmployee ? "Θέση" : "Ειδικότητα"}</span>
          <b>{isEmployee ? person.job_title || "—" : person.specialty || "—"}</b>
        </div>

        <div>
          <span>Συνολικές πληρωμές</span>
          <b>{eur(paidFor(person))}</b>
        </div>
      </div>

      <div className="contact-card-bottom">
        <span>Προβολή στοιχείων →</span>
        {contactActions(person)}
      </div>
    </div>
  );

  return (
    <div className="contacts-page">
      <div className="head contacts-header">
        <div>
          <h2>{title}</h2>
          <span className="sub">{people.length} συνολικά</span>
        </div>

        <button onClick={() => openEdit(null)}>+ Νέα καταχώρηση</button>
      </div>

      {editing && (
        <Modal
          title={
            editing === "new"
              ? `Νέος/Νέα ${isEmployee ? "υπάλληλος" : "μηχανικός"}`
              : "Επεξεργασία στοιχείων"
          }
          onClose={() => setEditing(null)}
        >
          <form className="row" onSubmit={save}>
            <label>
              Ονοματεπώνυμο *
              <input required value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label>
              Τηλέφωνο
              <input value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label>
              Email
              <input type="email" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label>
              Διεύθυνση
              <input value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <label>
              ΑΦΜ
              <input value={form.tax_id || ""} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
            </label>

            {!isEmployee && (
              <label>
                Ειδικότητα
                <input value={form.specialty || ""} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
              </label>
            )}

            {isEmployee && (
              <>
                <label>Ημερομηνία γέννησης<input type="date" value={form.birth_date || ""} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} /></label>
                <label>Ημερομηνία πρόσληψης<input type="date" value={form.hire_date || ""} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} /></label>
                <label>Θέση εργασίας<input value={form.job_title || ""} onChange={(e) => setForm({ ...form, job_title: e.target.value })} /></label>
                <label>Τμήμα<input value={form.department || ""} onChange={(e) => setForm({ ...form, department: e.target.value })} /></label>
                <label>
                  Τύπος απασχόλησης
                  <select value={form.employment_type || ""} onChange={(e) => setForm({ ...form, employment_type: e.target.value })}>
                    <option value="">—</option>
                    <option value="Πλήρης απασχόληση">Πλήρης απασχόληση</option>
                    <option value="Μερική απασχόληση">Μερική απασχόληση</option>
                    <option value="Σύμβαση">Σύμβαση</option>
                    <option value="Εξωτερικός συνεργάτης">Εξωτερικός συνεργάτης</option>
                  </select>
                </label>
                <label>Μηνιαίος μισθός €<input type="number" step="any" value={form.salary ?? ""} onChange={(e) => setForm({ ...form, salary: e.target.value })} /></label>
                <label>Ωρομίσθιο €<input type="number" step="any" value={form.hourly_rate ?? ""} onChange={(e) => setForm({ ...form, hourly_rate: e.target.value })} /></label>
                <label>Τράπεζα<input value={form.bank_name || ""} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} /></label>
                <label>IBAN<input value={form.iban || ""} onChange={(e) => setForm({ ...form, iban: e.target.value })} /></label>
                <label>Πρόσωπο έκτακτης ανάγκης<input value={form.emergency_contact || ""} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} /></label>
                <label>Τηλέφωνο έκτακτης ανάγκης<input value={form.emergency_phone || ""} onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })} /></label>
                <label>
                  Κατάσταση
                  <select value={form.active === false ? "false" : "true"} onChange={(e) => setForm({ ...form, active: e.target.value === "true" })}>
                    <option value="true">Ενεργός/ή</option>
                    <option value="false">Ανενεργός/ή</option>
                  </select>
                </label>
              </>
            )}

            <label style={{ minWidth: "100%" }}>
              Παρατηρήσεις
              <textarea rows="3" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>

            <div className="client-actions" style={{ width: "100%" }}>
              <button type="button" className="ghost" onClick={() => setEditing(null)}>Ακύρωση</button>
              <button type="submit">Αποθήκευση</button>
            </div>
          </form>
        </Modal>
      )}

      <div className="contacts-desktop">
        <Tbl
          head={[
            "Ονοματεπώνυμο",
            "Τηλέφωνο",
            "Email",
            ...(isEmployee ? ["Θέση", "Κατάσταση"] : ["Ειδικότητα"]),
            "€Πληρωμές",
            "Ενέργειες",
          ]}
          rows={people.map((person) => (
            <tr key={person.id} className="click" onClick={() => onOpen(person.id)}>
              <td><b>{person.name}</b></td>
              <td>
                {person.phone ? <a href={`tel:${person.phone}`} onClick={(e) => e.stopPropagation()}>{person.phone}</a> : "—"}
              </td>
              <td>
                {person.email ? <a href={`mailto:${person.email}`} onClick={(e) => e.stopPropagation()}>{person.email}</a> : "—"}
              </td>
              <td>{isEmployee ? person.job_title || "—" : person.specialty || "—"}</td>
              {isEmployee && <td>{person.active === false ? "Ανενεργός/ή" : "Ενεργός/ή"}</td>}
              <td className="n">{eur(paidFor(person))}</td>
              <td>{contactActions(person)}</td>
            </tr>
          ))}
        />
      </div>

      <div className="contacts-mobile">
        {people.map(personCard)}
      </div>

      {!people.length && <p className="sub">Δεν υπάρχουν καταχωρήσεις ακόμη.</p>}
    </div>
  );
}

/* ---------- Κεντρική εφαρμογή ---------- */

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s));

    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return null;
  }

  return session ? <Main /> : <Login />;
}

function Main() {
  const {
    db,
    loading,
    error,
    reload,
    notice,
    clearNotice,
    deleteRequest,
    confirmDelete,
    cancelDelete,
    company,
    saveCompany,
    ...api
  } = useDB();

  const [nav, setNav] = useState({
    page: "projects",
    id: null,
  });

  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dark / Light Mode με αποθήκευση επιλογής.
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Η εφαρμογή συνεχίζει κανονικά χωρίς localStorage.
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  const go = (page, id = null) =>
    setNav({
      page,
      id,
    });

  const { page, id } = nav;

  const pages = [
    ["projects", "Έργα"],
    ["clients", "Πελάτες"],
    ["engineers", "Μηχανικοί"],
    ["employees", "Υπάλληλοι"],
    ["payments", "Πληρωμές και εισπράξεις"],
    ["settings", "Ρυθμίσεις"],
  ];

  const item = (list) => (db[list] || []).find((x) => x.id === id);

  const logout = async () => {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    setLoggingOut(false);

    if (error) {
      console.error("Logout error:", error.message);
      setLogoutConfirm(false);
    }
  };

  if (loading) {
    return <div className="app-loading">Φόρτωση δεδομένων…</div>;
  }

  if (error) {
    return (
      <div className="app-loading">
        <p>Πρόβλημα φόρτωσης: {error}</p>
        <button onClick={reload}>Δοκιμή ξανά</button>
      </div>
    );
  }

  let view;

  if (page === "projects") {
    view =
      id && item("projects") ? (
        <ProjectPage
          key={id}
          p={item("projects")}
          db={db}
          api={api}
          back={() => go("projects")}
          company={company}
        />
      ) : (
        <Projects db={db} api={api} open={(i) => go("projects", i)} />
      );
  } else if (page === "payments") {
    view = <Payments db={db} api={api} />;
  } else if (page === "clients") {
    view =
      id && item("clients") ? (
        <ClientDetailsPage
          client={item("clients")}
          db={db}
          api={api}
          back={() => go("clients")}
        />
      ) : (
        <ClientsPage db={db} api={api} open={(i) => go("clients", i)} />
      );
  } else if (page === "engineers" || page === "employees") {
    const person = id
      ? (page === "employees" ? db.employees || [] : db.engineers).find(
          (x) => x.id === id,
        )
      : null;

    view = person ? (
      <PersonDetailsPage
        key={`${page}-${id}`}
        person={person}
        kind={page === "employees" ? "employee" : "engineer"}
        db={db}
        api={api}
        back={() => go(page)}
      />
    ) : (
      <ContactsFallback
        kind={page}
        db={db}
        api={api}
        onOpen={(personId) => go(page, personId)}
      />
    );
  } else if (page === "settings") {
    view = <CompanySettings company={company} saveCompany={saveCompany} />;
  }

  const noticeText = typeof notice === "string" ? notice : notice?.message;

  const noticeType =
    typeof notice === "object" && notice?.type ? notice.type : "success";

  return (
    <div className="app">
      {mobileMenuOpen && (
        <div
          className="mobile-menu-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <nav
        className={`side ${mobileMenuOpen ? "mobile-open" : ""}`}
        aria-label="Κύριο μενού"
      >
        <div className="side-brand">
          <div className="side-logo">Ε</div>

          <div className="side-brand-text">
            <h1>Διαχείριση</h1>
            <span>ΕΡΓΑ & ΟΙΚΟΝΟΜΙΚΑ</span>
          </div>

          <button
            type="button"
            className="burger-button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Άνοιγμα ή κλείσιμο μενού"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>

        <div className="side-menu">
          <div className="side-menu-label">ΚΕΝΤΡΙΚΗ ΔΙΑΧΕΙΡΙΣΗ</div>

          {pages.map(([k, l]) => {
            const icons = {
              projects: "📁",
              clients: "👥",
              engineers: "📐",
              employees: "🧑‍💼",
              payments: "💶",
              settings: "⚙️",
            };

            return (
              <button
                key={k}
                type="button"
                className={`side-link ${page === k ? "on" : ""}`}
                onClick={() => {
                  go(k);
                  setMobileMenuOpen(false);
                }}
              >
                <span className="side-icon">{icons[k]}</span>
                <span className="side-link-text">{l}</span>

                {page === k && <span className="side-active-dot" />}
              </button>
            );
          })}
        </div>

        <div className="side-footer">
          <button
            type="button"
            className="side-link theme-toggle"
            onClick={toggleTheme}
            aria-label={
              theme === "dark"
                ? "Ενεργοποίηση φωτεινής εμφάνισης"
                : "Ενεργοποίηση σκοτεινής εμφάνισης"
            }
            aria-pressed={theme === "dark"}
          >
            <span className="side-icon">{theme === "dark" ? "☀️" : "🌙"}</span>
            <span className="side-link-text">
              {theme === "dark" ? "Φωτεινή εμφάνιση" : "Σκοτεινή εμφάνιση"}
            </span>
          </button>

          <button
            type="button"
            className="side-logout"
            onClick={() => {
              setMobileMenuOpen(false);
              setLogoutConfirm(true);
            }}
          >
            <span>↪</span>
            Αποσύνδεση
          </button>

          {/* <div className="side-version">· v1.0 ·</div> */}
        </div>
      </nav>

      <main className="main">
        <div className="mobile-topbar">
          <button
            type="button"
            className="mobile-topbar-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Κλείσιμο μενού" : "Άνοιγμα μενού"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>

          <div>
            <strong>Διαχείριση Έργων</strong>
            <span>{pages.find(([k]) => k === page)?.[1]}</span>
          </div>
        </div>

        {view}

        {noticeText && (
          <div className={`app-notice ${noticeType}`} role="status">
            <span>{noticeText}</span>

            <button
              className="x"
              onClick={clearNotice}
              aria-label="Κλείσιμο μηνύματος"
            >
              ×
            </button>
          </div>
        )}
      </main>

      {deleteRequest && (
        <Modal title="Επιβεβαίωση διαγραφής" onClose={cancelDelete}>
          <p>
            {deleteRequest.message ||
              "Θέλεις σίγουρα να διαγράψεις αυτή την εγγραφή;"}
          </p>

          <div className="client-actions">
            <button className="ghost" onClick={cancelDelete}>
              Ακύρωση
            </button>

            <button className="danger" onClick={confirmDelete}>
              Ναι, διαγραφή
            </button>
          </div>
        </Modal>
      )}

      {logoutConfirm && (
        <Modal
          title="Επιβεβαίωση αποσύνδεσης"
          onClose={() => !loggingOut && setLogoutConfirm(false)}
        >
          <p>Θέλεις σίγουρα να αποσυνδεθείς από την εφαρμογή;</p>

          <div className="client-actions">
            <button
              className="ghost"
              disabled={loggingOut}
              onClick={() => setLogoutConfirm(false)}
            >
              Ακύρωση
            </button>

            <button className="danger" disabled={loggingOut} onClick={logout}>
              {loggingOut ? "Αποσύνδεση…" : "Ναι, αποσύνδεση"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
