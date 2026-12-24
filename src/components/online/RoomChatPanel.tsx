import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { QUICK_EMOTES, type OnlineChatMessage } from '../../hooks/useOnlineRoom';
import { playChatSound, playTapSound } from '../../utils/sound';

interface RoomChatPanelProps {
  roomCode: string;
  currentUid: string;
  messages: OnlineChatMessage[];
  onSendMessage: (text: string) => Promise<boolean>;
  bottomOffsetClass?: string;
  soundEnabled?: boolean;
}

export function RoomChatPanel({
  roomCode,
  currentUid,
  messages,
  onSendMessage,
  bottomOffsetClass = 'bottom-28',
  soundEnabled = true,
}: RoomChatPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [seenCount, setSeenCount] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const prevLenRef = useRef(messages.length);

  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.senderUid !== currentUid) {
        playChatSound(soundEnabled);
      }
    }
    prevLenRef.current = messages.length;
    if (open) {
      setSeenCount(messages.length);
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentUid, messages, open, soundEnabled]);

  const unread = !open ? Math.max(0, messages.length - seenCount) : 0;

  const handleSend = async (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean || sending) return;
    setSending(true);
    const ok = await onSendMessage(clean);
    if (ok) {
      playChatSound(soundEnabled);
      if (!textToSend) setDraft('');
    }
    setSending(false);
  };

  return (
    <div className={`fixed left-3 sm:left-4 ${bottomOffsetClass} z-30 flex flex-col items-start gap-2`}>
      {open && (
        <div
          className="animate-pop-in w-[290px] sm:w-[330px] rounded-2xl bg-white/95 border-2 border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="px-3.5 py-2.5 bg-indigo-600 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <MessageSquare className="w-4 h-4" />
              <span>Oda Sohbeti · {roomCode}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Sohbeti küçült"
              className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-44 overflow-y-auto p-3 flex flex-col gap-2 bg-slate-50">
            {messages.length === 0 ? (
              <div className="text-center text-xs font-semibold text-slate-400 my-auto">
                Henüz mesaj yok. İlk mesajı sen yaz!
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.senderUid === currentUid;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] font-bold text-slate-500 px-1 mb-0.5 flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: m.senderColor }}
                      />
                      {m.senderName}
                    </span>
                    <div
                      className={`max-w-[85%] px-3 py-1.5 rounded-2xl text-xs font-bold leading-snug break-words shadow-xs ${
                        mine
                          ? 'bg-indigo-600 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          <div className="px-2.5 py-1.5 bg-white border-t border-slate-200 flex gap-1 overflow-x-auto">
            {QUICK_EMOTES.slice(0, 4).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void handleSend(q)}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-[10px] font-extrabold text-slate-700 whitespace-nowrap cursor-pointer shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="p-2 bg-white border-t border-slate-200 flex items-center gap-1.5"
          >
            <input
              type="text"
              maxLength={160}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Mesaj yaz..."
              className="flex-1 h-9 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Gönder"
              className="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          playTapSound(soundEnabled);
          setOpen((v) => !v);
        }}
        className="relative inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-[3px] border-indigo-900 text-white text-xs font-extrabold shadow-lg cursor-pointer"
      >
        <MessageSquare className="w-4 h-4" />
        <span>Sohbet</span>
        {unread > 0 && (
          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-black">
            {unread}
          </span>
        )}
      </button>
    </div>
  );
}
