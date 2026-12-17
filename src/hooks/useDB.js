
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";

const TABLES = [
  "clients",
  "engineers",
  "employees",
  "projects",
  "workdays",
  "materials",
  "payments",
  "employee_insurance_stamps",
];

const EMPTY_COMPANY = {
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

export default function useDB() {
  const [db, setDb] = useState(
    Object.fromEntries(TABLES.map((t) => [t, []]))
  );

  const [company, setCompany] = useState(EMPTY_COMPANY);
  const [companyLoading, setCompanyLoading] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [deleteRequest, setDeleteRequest] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setCompanyLoading(true);
    setError("");

    try {
      const [tableResults, companyResult] = await Promise.all([
        Promise.all(
          TABLES.map((t) =>
            supabase
              .from(t)
              .select("*")
              .order("created_at", { ascending: false })
          )
        ),
        supabase
          .from("company_settings")
          .select("*")
          .maybeSingle(),
      ]);

      const failed = tableResults.find((r) => r.error);

      if (failed) {
        setError(failed.error.message);
      }

      if (companyResult.error) {
        setError((current) =>
          current
            ? `${current} | ${companyResult.error.message}`
            : companyResult.error.message
        );
      }

      setDb(
        Object.fromEntries(
          TABLES.map((t, i) => [t, tableResults[i].data || []])
        )
      );

      setCompany({
        ...EMPTY_COMPANY,
        ...(companyResult.data || {}),
      });
    } catch (err) {
      setError(
        err.message || "Πρόβλημα σύνδεσης με τη βάση."
      );
    } finally {
      setLoading(false);
      setCompanyLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const showNotice = (type, message) => {
    setNotice({
      type,
      message,
      id: Date.now(),
    });
  };

  const clearNotice = () => {
    setNotice(null);
  };

  const run = async (query, successMessage) => {
    try {
      const { error: actionError } = await query;

      if (actionError) {
        showNotice("error", `Σφάλμα: ${actionError.message}`);
        return false;
      }

      await load();

      if (successMessage) {
        showNotice("success", successMessage);
      }

      return true;
    } catch (err) {
      showNotice(
        "error",
        `Σφάλμα: ${err.message || "Η ενέργεια απέτυχε."}`
      );
      return false;
    }
  };

  const add = (table, row) =>
    run(
      supabase.from(table).insert(row),
      "Η καταχώρηση ολοκληρώθηκε."
    );

  const upd = (table, id, row) =>
    run(
      supabase.from(table).update(row).eq("id", id),
      "Οι αλλαγές αποθηκεύτηκαν."
    );

  const saveCompany = async (values) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        showNotice("error", "Πρέπει να συνδεθείς πρώτα.");
        return false;
      }

      const payload = {
        ...EMPTY_COMPANY,
        ...values,
        user_id: user.id,
        updated_at: new Date().toISOString(),
      };

      const { data, error: saveError } = await supabase
        .from("company_settings")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (saveError) throw saveError;

      setCompany({
        ...EMPTY_COMPANY,
        ...data,
      });

      showNotice("success", "Οι ρυθμίσεις της επιχείρησης αποθηκεύτηκαν.");
      return true;
    } catch (err) {
      showNotice(
        "error",
        `Σφάλμα αποθήκευσης: ${err.message || "Η ενέργεια απέτυχε."}`
      );
      return false;
    }
  };

  const del = (table, id) =>
    new Promise((resolve) => {
      setDeleteRequest({
        table,
        id,
        resolve,
      });
    });

  const cancelDelete = () => {
    if (!deleteRequest) return;

    deleteRequest.resolve(false);
    setDeleteRequest(null);
  };

  const confirmDelete = async () => {
    if (!deleteRequest) return;

    const request = deleteRequest;
    setDeleteRequest(null);

    const result = await run(
      supabase
        .from(request.table)
        .delete()
        .eq("id", request.id),
      "Η διαγραφή ολοκληρώθηκε."
    );

    request.resolve(result);
  };

  return {
    db,
    loading,
    error,
    reload: load,

    add,
    upd,
    del,

    company,
    companyLoading,
    saveCompany,

    notice,
    clearNotice,

    deleteRequest,
    confirmDelete,
    cancelDelete,
  };
}

