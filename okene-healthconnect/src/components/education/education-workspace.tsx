"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { Bell, BookOpen, Check, Languages, MessageSquareHeart, Send } from "lucide-react";
import type { FacilitySummary } from "@/lib/appointments/types";
import {
  markNotificationReadAction,
  sendPatientNotificationAction,
  submitPatientFeedbackAction,
} from "@/lib/community_notifications/actions";
import type {
  FeedbackReportResponse,
  HealthEducationArticleItem,
  NotificationItem,
} from "@/lib/community_notifications/types";
import type { PatientListItem } from "@/lib/patients/types";

type EducationWorkspaceProps = {
  articles: HealthEducationArticleItem[];
  inbox: { unread_count: number; results: NotificationItem[] } | null;
  feedbackReport: FeedbackReportResponse | null;
  facilities: FacilitySummary[];
  patients: PatientListItem[];
  canSendNotifications: boolean;
  canViewFeedbackReport: boolean;
};

export function EducationWorkspace({
  articles,
  inbox,
  feedbackReport,
  facilities,
  patients,
  canSendNotifications,
  canViewFeedbackReport,
}: EducationWorkspaceProps) {
  const [tab, setTab] = useState<"education" | "notifications" | "feedback">("education");
  const [lang, setLang] = useState<"en" | "ebira">("en");
  const [sendState, sendAction, sendPending] = useActionState(sendPatientNotificationAction, { status: "idle" });
  const [fbState, fbAction, fbPending] = useActionState(submitPatientFeedbackAction, { status: "idle" });

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={sendState} successTitle="Notification Sent" />
      <ActionToastFeedback state={fbState} successTitle="Feedback Submitted" />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("education")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition-colors ${
            tab === "education" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <BookOpen className="size-4" aria-hidden="true" />
          <span>Health Education (EN / Ebira)</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("notifications")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition-colors ${
            tab === "notifications" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <Bell className="size-4" aria-hidden="true" />
          <span>Notifications &amp; SMS ({inbox?.unread_count ?? 0} unread)</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("feedback")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold transition-colors ${
            tab === "feedback" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <MessageSquareHeart className="size-4" aria-hidden="true" />
          <span>Patient Feedback &amp; Quality</span>
        </button>
      </div>

      {tab === "education" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs text-muted">
              <Languages className="size-4 text-berry" aria-hidden="true" />
              <span>
                Ebira translations are shown only after review and approval by qualified local health educators.
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`h-8 rounded-full px-3 text-xs font-bold ${
                  lang === "en" ? "bg-berry text-white" : "bg-soft text-muted"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang("ebira")}
                className={`h-8 rounded-full px-3 text-xs font-bold ${
                  lang === "ebira" ? "bg-berry text-white" : "bg-soft text-muted"
                }`}
              >
                Ebira (Validated)
              </button>
            </div>
          </div>

          {articles.length === 0 ? (
            <div className="rounded-3xl border border-line bg-white p-6 text-sm text-muted">
              No health education articles published yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {articles.map((art) => {
                const useEbira = lang === "ebira" && art.ebira_available;
                return (
                  <article key={art.id} className="rounded-3xl border border-line bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                        {art.category_label}
                      </span>
                      {lang === "ebira" && !art.ebira_available && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Ebira pending validation — showing English
                        </span>
                      )}
                      {useEbira && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Validated by {art.validated_by}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 text-base font-extrabold text-ink">
                      {useEbira ? art.title_ebira : art.title_en}
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-berry">
                      {useEbira ? art.summary_ebira : art.summary_en}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-muted">
                      {useEbira ? art.body_ebira : art.body_en}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "notifications" && (
        <div className="space-y-6">
          {canSendNotifications && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <Send className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Dispatch Patient SMS / Email / In-App Reminder</h2>
              </div>

              <form action={sendAction} className="mt-4 space-y-3">
                {sendState.status !== "idle" && sendState.message && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-3 py-2 text-xs font-semibold ${
                      sendState.status === "error"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {sendState.message}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-4">
                  <select
                    name="patient_id"
                    required
                    defaultValue=""
                    className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  >
                    <option value="" disabled>
                      Select patient...
                    </option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.patient_number})
                      </option>
                    ))}
                  </select>
                  <select
                    name="channel"
                    defaultValue="sms"
                    className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  >
                    <option value="sms">SMS Gateway</option>
                    <option value="email">Email</option>
                    <option value="in_app">In-App Notification</option>
                  </select>
                  <select
                    name="language"
                    defaultValue="en"
                    className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  >
                    <option value="en">English</option>
                    <option value="ebira">Ebira</option>
                  </select>
                  <input
                    name="subject"
                    placeholder="Subject (e.g. ANC Visit Reminder)"
                    className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  />
                </div>

                <textarea
                  name="message"
                  required
                  rows={2}
                  placeholder="Enter reminder message..."
                  className="w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sendPending}
                    className="inline-flex h-9 items-center rounded-full bg-berry px-4 text-xs font-bold text-white"
                  >
                    {sendPending ? "Sending..." : "Send Notification"}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">Notification Log &amp; Inbox</h2>
            {!inbox || inbox.results.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No notifications recorded.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {inbox.results.map((n) => (
                  <article key={n.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-warm/60 p-4 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                          {n.channel_label} · {n.language.toUpperCase()}
                        </span>
                        <span className="font-bold text-ink">{n.subject || n.notification_type}</span>
                        <span className="rounded-full border border-line bg-white px-2 py-0.5 text-[11px]">
                          {n.status_label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-ink">{n.message}</p>
                      <p className="mt-1 text-muted">
                        Recipient: {n.patient_name} · {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                    {n.delivery_status !== "read" && (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="notification_id" value={n.id} />
                        <button
                          type="submit"
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          <span>Mark Read</span>
                        </button>
                      </form>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "feedback" && (
        <div className="space-y-6">
          {canViewFeedbackReport && feedbackReport && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-ink">
                Service Quality Averages ({feedbackReport.total_responses} responses)
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: "Waiting Time", val: feedbackReport.averages.waiting_time },
                  { label: "Staff Kindness", val: feedbackReport.averages.staff_responsiveness },
                  { label: "Drug Availability", val: feedbackReport.averages.medicine_availability },
                  { label: "Cleanliness", val: feedbackReport.averages.cleanliness },
                  { label: "Accessibility", val: feedbackReport.averages.accessibility },
                  { label: "Overall Score", val: feedbackReport.averages.overall },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-2xl border border-line bg-soft/60 p-3 text-center">
                    <p className="text-[11px] font-semibold text-muted">{metric.label}</p>
                    <p className="mt-1 text-xl font-extrabold text-berry">{metric.val} / 5</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">Submit Patient Service Quality Feedback</h2>
            <p className="mt-1 text-xs text-muted">
              Rate your clinic visit across six service-quality areas (1 = Poor, 5 = Excellent).
            </p>

            <form action={fbAction} className="mt-4 space-y-4">
              {fbState.status !== "idle" && fbState.message && (
                <div
                  role="status"
                  className={`rounded-2xl border px-3 py-2 text-xs font-semibold ${
                    fbState.status === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {fbState.message}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">
                    PHC Facility Visited <span className="text-berry">*</span>
                  </label>
                  <select
                    name="facility_id"
                    required
                    defaultValue={facilities[0]?.id ?? ""}
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  >
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-ink">
                  <input type="checkbox" name="is_anonymous" defaultChecked className="size-4 accent-berry" />
                  Submit anonymously (no personal identity attached)
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { name: "waiting_time_rating", label: "Waiting Time" },
                  { name: "staff_responsiveness_rating", label: "Staff Responsiveness" },
                  { name: "medicine_availability_rating", label: "Medicine Availability" },
                  { name: "cleanliness_rating", label: "Cleanliness" },
                  { name: "accessibility_rating", label: "Accessibility" },
                  { name: "overall_rating", label: "Overall Rating" },
                ].map((dim) => (
                  <div key={dim.name}>
                    <label className="block text-[11px] font-semibold text-ink">{dim.label}</label>
                    <select
                      name={dim.name}
                      defaultValue="5"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-2 text-xs text-ink"
                    >
                      <option value="5">5 - Excellent</option>
                      <option value="4">4 - Good</option>
                      <option value="3">3 - Fair</option>
                      <option value="2">2 - Poor</option>
                      <option value="1">1 - Very Poor</option>
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink">Additional Comments</label>
                <textarea
                  name="comments"
                  rows={2}
                  placeholder="Share suggestions to improve care at your Okene PHC..."
                  className="mt-1 w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={fbPending}
                  className="inline-flex h-9 items-center rounded-full bg-berry px-5 text-xs font-bold text-white"
                >
                  {fbPending ? "Submitting..." : "Submit Feedback"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
