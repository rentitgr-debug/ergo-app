
import { useState } from "react";

function Form({ fields, init = {}, onSubmit, btn = "Προσθήκη", keep }) {
  const [v, setV] = useState(init);

  const F = typeof fields === "function" ? fields(v) : fields;

  const set = (k, x) => {
    setV((prev) => ({ ...prev, [k]: x }));
  };

  return (
    <form
      className="row no-print app-form"
      onSubmit={async (e) => {
        e.preventDefault();

        const result = await onSubmit(
          Object.fromEntries(
            Object.entries(v).map(([k, x]) => [
              k,
              x === "" ? null : x,
            ]),
          ),
        );

        if (!keep && result !== false) {
          setV(init);
        }
      }}
    >
      {F.map((f) => (
        <label className="app-form-field" key={f.k}>
          <span className="app-form-label">{f.l}</span>

          {f.opts ? (
            <select
              className="app-form-control"
              value={v[f.k] ?? ""}
              required={f.req}
              onChange={(e) => set(f.k, e.target.value)}
            >
              <option value="">—</option>

              {f.opts.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.l}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="app-form-control"
              type={f.t || "text"}
              step="any"
              list={f.list}
              required={f.req}
              value={v[f.k] ?? ""}
              onChange={(e) => set(f.k, e.target.value)}
            />
          )}
        </label>
      ))}

      <button className="app-form-submit" type="submit">
        {btn}
      </button>
    </form>
  );
}

export default Form;
