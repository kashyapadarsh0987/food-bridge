import { useState } from "react";
import api from "../../api";
import { Spinner } from "../ui/Feedback";
import { DownloadIcon } from "../ui/Icons";
import { useToast } from "../ui/toast-context";
import { useT } from "../../i18n/core";

// Donor button: downloads a PDF certificate with meals saved, food weight and CO2 avoided.
export default function ImpactReportButton({ className = "btn btn-secondary", label }) {
  const t = useT();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const { data } = await api.get("/stats/report");
      if (!data.donationsRescued) {
        notify({ type: "info", title: t("Nothing to report yet"), message: t("Your certificate is ready once an NGO collects your first donation.") });
        return;
      }
      const { downloadImpactPdf } = await import("../../lib/impactReport");
      await downloadImpactPdf(data);
      notify({ type: "success", title: t("Impact report downloaded"), message: t("Share it with your team or customers.") });
    } catch (err) {
      notify({ type: "error", title: t("Couldn't make the report"), message: t(err.response?.data?.message || "Please try again") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={download} disabled={busy} className={className}>
      {busy ? <Spinner /> : <DownloadIcon className="h-4 w-4" />}
      {label || t("Impact report (PDF)")}
    </button>
  );
}
