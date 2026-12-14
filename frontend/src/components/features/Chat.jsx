import { useCallback, useEffect, useRef, useState } from "react";
import api from "../../api";
import Modal from "../ui/Modal";
import Avatar from "../ui/Avatar";
import { Spinner } from "../ui/Feedback";
import { ChatIcon, SendIcon } from "../ui/Icons";
import { useT } from "../../i18n/core";
import { formatDateTime } from "../../lib/format";

const POLL_MS = 5000;

// Message thread between the donor and one NGO about one request.
export function ChatDialog({ open, requestId, onClose, onRead }) {
  const t = useT();
  const [info, setInfo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);
  const lastAt = useRef(null);

  const scrollDown = () => setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }), 20);

  const addMessages = useCallback((incoming) => {
    if (!incoming?.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m._id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m._id))];
      lastAt.current = next[next.length - 1]?.createdAt || lastAt.current;
      return next;
    });
    scrollDown();
  }, []);

  // First load.
  useEffect(() => {
    if (!open || !requestId) return undefined;
    let alive = true;
    setLoading(true);
    setError("");
    setMessages([]);
    setInfo(null);
    lastAt.current = null;
    api
      .get(`/chat/${requestId}`)
      .then(({ data }) => {
        if (!alive) return;
        const { messages: list, ...rest } = data;
        setInfo(rest);
        addMessages(list);
        onRead?.();
      })
      .catch((err) => alive && setError(t(err.response?.data?.message || "Couldn't open the chat")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, requestId]);

  // Check for new messages while the chat is open.
  const ready = !!info;
  useEffect(() => {
    if (!open || !requestId || !ready) return undefined;
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const after = lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
        const { data } = await api.get(`/chat/${requestId}${after}`);
        addMessages(data.messages);
        setInfo((i) => ({ ...i, closed: data.closed, requestStatus: data.requestStatus }));
      } catch {
        // Try again on the next tick.
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [open, requestId, ready, addMessages]);

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      const { data } = await api.post(`/chat/${requestId}`, { text: body });
      setText("");
      addMessages([data]);
    } catch (err) {
      setError(t(err.response?.data?.message || "Couldn't send. Please try again."));
    } finally {
      setSending(false);
    }
  };

  const other = info?.other;
  const title = other?.name ? t("Chat with {name}", { name: other.name }) : t("Chat");
  const subtitle = info?.donation ? `${info.donation.foodType} · ${info.donation.quantity}` : t("Plan the pickup here, no need to share phone numbers.");

  return (
    <Modal open={open} onClose={onClose} title={title} description={subtitle}>
      <div className="flex h-[min(60vh,28rem)] flex-col">
        <div ref={listRef} className="-mx-6 flex-1 space-y-3 overflow-y-auto bg-slate-50/70 px-6 py-4">
          {loading ? (
            <div className="grid h-full place-items-center text-slate-400">
              <Spinner className="h-6 w-6" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ChatIcon className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">{t("No messages yet")}</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                {t("Agree on a pickup time and place here. Your phone number stays private.")}
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m._id} className={`flex items-end gap-2 ${m.mine ? "justify-end" : ""}`}>
                {!m.mine && <Avatar name={other?.name || "?"} size="sm" />}
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                    m.mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className={`mt-1 text-[10px] ${m.mine ? "text-brand-100" : "text-slate-400"}`}>{formatDateTime(m.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}

        {info?.closed ? (
          <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2.5 text-center text-sm text-slate-600">
            {t("This chat is closed because the donor chose another organisation.")}
          </p>
        ) : (
          <form onSubmit={send} className="mt-4 flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 1000))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) send(e);
              }}
              rows={1}
              placeholder={t("Write a message…")}
              aria-label={t("Message")}
              disabled={loading || !!(error && !info)}
              className="input max-h-32 min-h-[2.75rem] flex-1 resize-none py-2.5"
            />
            <button type="submit" disabled={sending || !text.trim() || !info} className="btn btn-primary h-11 px-3.5" aria-label={t("Send")}>
              {sending ? <Spinner /> : <SendIcon className="h-4 w-4" />}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}

// Button that opens a chat, with an unread count.
export function ChatButton({ unread = 0, onClick, label, className = "btn btn-secondary btn-sm" }) {
  const t = useT();
  return (
    <button type="button" onClick={onClick} className={`${className} relative`}>
      <ChatIcon className="h-3.5 w-3.5" />
      {label || t("Message")}
      {unread > 0 && (
        <span className="ml-0.5 inline-grid min-w-[1.25rem] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
