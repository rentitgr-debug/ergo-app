import { useState } from "react";
import { supabase } from "../../supabase";


function Login() {
  const [e, setE] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");

  return (
    <form
      className="login"
      onSubmit={async (ev) => {
        ev.preventDefault();
        setErr("");

        const { error } = await supabase.auth.signInWithPassword({
          email: e,
          password: p,
        });

        if (error) setErr("Λάθος email ή κωδικός");
      }}
    >
      <h2>Διαχείριση Έργων</h2>

      <label>
        Email
        <input
          type="email"
          value={e}
          onChange={(x) => setE(x.target.value)}
          required
        />
      </label>

      <label>
        Κωδικός
        <input
          type="password"
          value={p}
          onChange={(x) => setP(x.target.value)}
          required
        />
      </label>

      {err && <span className="owe">{err}</span>}
      <button>Είσοδος</button>
    </form>
  );
}

export default Login;
