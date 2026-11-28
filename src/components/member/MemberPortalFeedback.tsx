export type PortalFeedback = { message: string; error: boolean };

export function MemberPortalFeedback({ feedback }: { feedback?: PortalFeedback }) {
  if (!feedback) return null;

  return (
    <p role={feedback.error ? "alert" : "status"} className={
      feedback.error
        ? "rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        : "rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
    }>
      {feedback.message}
    </p>
  );
}
