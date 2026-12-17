
import { useEffect, useState } from "react";
import { supabase } from "../../supabase";

const EMPTY = {
  business_name: "",
  trade_name: "",
  tax_id: "",
  tax_office: "",
  address: "",
  city: "",
  postal_code: "",
  phone: "",
  email: "",
  website: "",
  logo_url: "",
  bank_name: "",
  iban: "",
  legal_representative: "",
  gemi: "",
  watermark_opacity: 10,
};

const fields = [
  ["business_name", "Επωνυμία επιχείρησης", "Βασικά στοιχεία"],
  ["trade_name", "Διακριτικός τίτλος"],
  ["tax_id", "ΑΦΜ"],
  ["tax_office", "ΔΟΥ"],
  ["address", "Διεύθυνση"],
  ["city", "Πόλη"],
  ["postal_code", "Ταχυδρομικός κώδικας"],
  ["phone", "Τηλέφωνο"],
  ["email", "Email"],
  ["website", "Ιστοσελίδα"],
  ["bank_name", "Τράπεζα"],
  ["iban", "IBAN"],
  ["legal_representative", "Νόμιμος εκπρόσωπος"],
  ["gemi", "Αριθμός ΓΕΜΗ"],
];

export default function CompanySettings({
  company = EMPTY,
  saveCompany,
}) {
  const [form, setForm] = useState({ ...EMPTY, ...company });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(company.logo_url || "");

  useEffect(() => {
    setForm({ ...EMPTY, ...company });
    setPreview(company.logo_url || "");
  }, [company]);

  const change = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Επίλεξε αρχείο εικόνας.");
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setMessage("Το λογότυπο πρέπει να είναι έως 3 MB.");
      return;
    }

    setUploading(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Δεν υπάρχει ενεργή σύνδεση.");

      const extension =
        file.name.split(".").pop()?.toLowerCase() || "png";

      const path = `${user.id}/logo-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("company-logos")
        .upload(path, file, {
          upsert: true,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("company-logos")
        .getPublicUrl(path);

      const url = data.publicUrl;

      setPreview(url);
      setForm((current) => ({ ...current, logo_url: url }));
      setMessage(
        "Το λογότυπο ανέβηκε. Πάτησε Αποθήκευση για να κρατηθεί."
      );
    } catch (err) {
      setMessage(`Σφάλμα ανεβάσματος: ${err.message}`);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");

    try {
      const result = await saveCompany(form);

      if (result) {
        setMessage("Οι ρυθμίσεις αποθηκεύτηκαν επιτυχώς.");
      } else {
        setMessage("Δεν ήταν δυνατή η αποθήκευση των ρυθμίσεων.");
      }
    } catch (err) {
      setMessage(`Σφάλμα αποθήκευσης: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const renderFields = (items) => (
    <div className="company-fields">
      {items.map(([key, label]) => (
        <label className="company-field" key={key}>
          <span>{label}</span>
          <input
            type="text"
            value={form[key] || ""}
            onChange={(e) => change(key, e.target.value)}
            placeholder={`Συμπλήρωσε ${label.toLowerCase()}`}
          />
        </label>
      ))}
    </div>
  );

  return (
    <div className="company-settings-page">
      <div className="company-page-heading">
        <div>
          <span className="company-eyebrow">ΡΥΘΜΙΣΕΙΣ</span>
          <h1>Στοιχεία επιχείρησης</h1>
          <p>
            Διαχείριση εταιρικών στοιχείων, λογοτύπου και εμφάνισης εγγράφων.
          </p>
        </div>

        <div className="company-heading-icon">⚙</div>
      </div>

      <form className="company-settings-form" onSubmit={save}>
        <section className="card company-section">
          <div className="company-section-heading">
            <div className="company-section-icon">▤</div>
            <div>
              <h2>Γενικά στοιχεία</h2>
              <p>Ταυτότητα και στοιχεία επικοινωνίας της επιχείρησης.</p>
            </div>
          </div>

          {renderFields(fields.slice(0, 10))}
        </section>

        <section className="card company-section">
          <div className="company-section-heading">
            <div className="company-section-icon">⌑</div>
            <div>
              <h2>Τραπεζικά και νομικά στοιχεία</h2>
              <p>Πληροφορίες για τιμολόγια και επίσημα έγγραφα.</p>
            </div>
          </div>

          {renderFields(fields.slice(10))}
        </section>

        <section className="card company-section">
          <div className="company-section-heading">
            <div className="company-section-icon">▧</div>
            <div>
              <h2>Λογότυπο επιχείρησης</h2>
              <p>Το λογότυπο που θα εμφανίζεται στα PDF των σχεδίων.</p>
            </div>
          </div>

          <div className="company-logo-area">
            <div className="company-logo-preview">
              {preview ? (
                <img src={preview} alt="Λογότυπο επιχείρησης" />
              ) : (
                <div className="company-logo-placeholder">
                  <span>＋</span>
                  <strong>Δεν υπάρχει λογότυπο</strong>
                  <small>PNG, JPG, WEBP ή SVG · έως 3 MB</small>
                </div>
              )}
            </div>

            <div className="company-logo-actions">
              <label className="company-upload-button">
                {uploading ? "Ανεβαίνει..." : "↑ Επιλογή λογοτύπου"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={uploadLogo}
                  disabled={uploading}
                  hidden
                />
              </label>

              {preview && (
                <button
                  type="button"
                  className="company-remove-button"
                  onClick={() => {
                    setPreview("");
                    change("logo_url", "");
                  }}
                >
                  Αφαίρεση λογοτύπου
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="card company-section">
          <div className="company-section-heading">
            <div className="company-section-icon">◉</div>
            <div>
              <h2>Watermark στα PDF</h2>
              <p>
                Ρύθμισε τη διαφάνεια του λογοτύπου πίσω από το σχέδιο.
              </p>
            </div>
          </div>

          <div className="watermark-options">
            {[0, 5, 10, 15, 20].map((value) => (
              <label
                key={value}
                className={
                  Number(form.watermark_opacity) === value
                    ? "selected"
                    : ""
                }
              >
                <input
                  type="radio"
                  name="watermark"
                  checked={Number(form.watermark_opacity) === value}
                  onChange={() => change("watermark_opacity", value)}
                />
                <strong>{value}%</strong>
              </label>
            ))}
          </div>
        </section>

        {message && (
          <div className="company-message" role="status">
            <span>ⓘ</span>
            {message}
          </div>
        )}

        <div className="company-save-bar">
          <div>
            <strong>Ολοκλήρωση ρυθμίσεων</strong>
            <span>Αποθήκευσε τις αλλαγές σου.</span>
          </div>

          <button type="submit" disabled={saving || uploading}>
            {saving ? "Αποθήκευση..." : "✓  Αποθήκευση ρυθμίσεων"}
          </button>
        </div>
      </form>
    </div>
  );
}

