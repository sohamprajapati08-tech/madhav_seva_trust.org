/**
 * Madhav Seva Trust — Public Contact Message Form Handler
 * Inserts messages directly into Supabase `public.contact_messages` (INSERT-only RLS).
 * Messages are private and viewable ONLY on the separate /payment-record portal.
 */
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-message-form");
  const statusEl = document.getElementById("contact-message-status");
  if (!form || !statusEl) return;

  const submitBtn = form.querySelector('button[type="submit"]');
  const cfg = window.MST_CMS_CONFIG || {};
  const supaUrl = String(cfg.supabaseUrl || "").replace(/\/+$/, "");
  const anonKey = String(cfg.supabaseAnonKey || "").trim();

  const setStatus = (msg, kind = "") => {
    statusEl.textContent = msg;
    statusEl.className = `form-status ${kind}`.trim();
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    if (!supaUrl || !anonKey) {
      setStatus("સંદેશ સેવા અત્યારે ઉપલબ્ધ નથી. કૃપા કરીને WhatsApp પર સંપર્ક કરો.", "error");
      return;
    }

    const fd = new FormData(form);
    const payload = {
      sender_name: String(fd.get("sender_name") || "").trim(),
      sender_phone: String(fd.get("sender_phone") || "").trim(),
      sender_email: String(fd.get("sender_email") || "").trim(),
      source: "contact_form",
      subject: String(fd.get("subject") || "General Inquiry").trim(),
      message: String(fd.get("message") || "").trim(),
      status: "new",
    };

    if (submitBtn) submitBtn.disabled = true;
    setStatus("સંદેશ મોકલાઈ રહ્યો છે...");

    try {
      const res = await fetch(`${supaUrl}/rest/v1/contact_messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "સંદેશ મોકલી શકાયો નથી.");
      }
      form.reset();
      setStatus("આભાર! તમારો સંદેશ સફળતાપૂર્વક મળી ગયો છે.", "success");
    } catch (err) {
      setStatus(err.message || "સંદેશ મોકલવામાં ભૂલ આવી. ફરી પ્રયાસ કરો.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
