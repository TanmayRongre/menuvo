import { useCallback, useEffect, useState } from "react";
import { Check, MessageSquare, Star, Trash2 } from "lucide-react";
import { api } from "../../api/client.js";
import { PageState } from "../../components/PageState.jsx";

export default function FeedbackInboxPage() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (targetPage = page) => {
    setState("loading");
    setError("");
    try {
      const data = await api(`/api/feedback?page=${targetPage}&limit=20`);
      setItems(data.feedback || []);
      setPages(Math.max(1, data.pages || 1));
      setTotal(data.total || 0);
      setUnreadCount(data.unreadCount || 0);
      setState("ready");
    } catch (requestError) {
      setError(requestError.message || "Feedback could not be loaded.");
      setState("error");
    }
  }, [page]);

  useEffect(() => {
    load(page);
  }, [load, page]);

  async function markRead(id) {
    setBusyId(id);
    setActionError("");
    try {
      const { feedback } = await api(`/api/feedback/${id}/read`, { method: "PATCH" });
      setItems((list) => list.map((item) => (item._id === id ? feedback : item)));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (requestError) {
      setActionError(requestError.message || "Could not mark feedback as read.");
    } finally {
      setBusyId("");
    }
  }

  async function removeItem(id) {
    setBusyId(id);
    setActionError("");
    try {
      const removed = items.find((item) => item._id === id);
      await api(`/api/feedback/${id}`, { method: "DELETE" });
      setItems((list) => list.filter((item) => item._id !== id));
      setTotal((count) => Math.max(0, count - 1));
      if (removed && !removed.isRead) setUnreadCount((count) => Math.max(0, count - 1));
      setConfirmDeleteId("");
    } catch (requestError) {
      setActionError(requestError.message || "Could not delete feedback.");
    } finally {
      setBusyId("");
    }
  }

  if (state === "loading") {
    return <PageState loading title="Loading feedback" description="Fetching messages from your guests." />;
  }
  if (state === "error") {
    return <PageState error title="Feedback unavailable" description={error} onRetry={() => load(page)} />;
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Private inbox</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
            Guest feedback
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {total} {total === 1 ? "message" : "messages"} · {unreadCount} unread
          </p>
        </div>
      </header>

      {actionError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {actionError}
        </p>
      )}

      {items.length === 0 ? (
        <div className="card p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
            <MessageSquare size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-ink">No feedback yet</h2>
          <p className="mt-1 text-sm text-stone-600">
            When guests send private feedback from your landing page, their messages will appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item._id}
              className={`card p-5 transition ${item.isRead ? "bg-white" : "border-brand-200 bg-brand-50/40"}`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isRead && (
                      <span className="rounded-full bg-brand-700 px-2.5 py-0.5 text-xs font-bold text-white">
                        Unread
                      </span>
                    )}
                    {typeof item.rating === "number" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        <Star size={12} className="fill-amber-500 text-amber-500" aria-hidden="true" />
                        {item.rating} / 5
                      </span>
                    )}
                    <span className="text-xs text-stone-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink">
                    {item.message}
                  </p>
                  {item.contact && (
                    <p className="text-xs font-medium text-stone-600">
                      Contact: {item.contact}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!item.isRead && (
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => markRead(item._id)}
                      className="button-secondary min-h-11 px-3 text-xs"
                    >
                      <Check size={15} aria-hidden="true" />
                      Mark as read
                    </button>
                  )}
                  {confirmDeleteId === item._id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item._id}
                        onClick={() => removeItem(item._id)}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-55"
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item._id}
                        onClick={() => setConfirmDeleteId("")}
                        className="button-secondary min-h-11 px-3 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === item._id}
                      onClick={() => setConfirmDeleteId(item._id)}
                      className="button-secondary min-h-11 px-3 text-xs text-rose-700 hover:bg-rose-50"
                      aria-label="Delete feedback"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between pt-2" aria-label="Feedback pagination">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="button-secondary min-h-11 px-4"
          >
            Previous
          </button>
          <span className="text-sm text-stone-600">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            className="button-secondary min-h-11 px-4"
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
