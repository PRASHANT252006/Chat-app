import { useEffect, useRef, useState } from "react";
import { getMessagesRequest, sendMessageRequest } from "../api.js";
import { socket } from "../socket.js";
import {
  ALLOWED_TYPES,
  MAX_FILE_SIZE,
  formatSize,
  hasAttachment,
  isImageAttachment,
  safeUrl,
} from "../messageUtils.js";

const formatTime = (value) =>
  new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const Attachment = ({ attachment }) => {
  const url = safeUrl(attachment.url);
  if (!url) return null;
  if (isImageAttachment(attachment)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer">
        <img
          className="msg-image"
          src={url}
          alt={attachment.name || "Photo"}
          loading="lazy"
        />
      </a>
    );
  }
  return (
    <a
      className="file-card"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="file-icon">PDF</span>
      <span className="file-info">
        <strong>{attachment.name || "Document"}</strong>
        <span>{formatSize(attachment.size) || "Open file"}</span>
      </span>
    </a>
  );
};

const ChatWindow = ({ conversationId, meId, incoming, focus, onSent, onError }) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);
  const lastStartRef = useRef(0);
  const stopTimerRef = useRef(null);
  const typingActiveRef = useRef(false);
  const pendingFocus = useRef(null);
  const [flashId, setFlashId] = useState(null);

  const stopTyping = () => {
    clearTimeout(stopTimerRef.current);
    if (typingActiveRef.current && socket.connected) {
      socket.emit("typing:stop", { conversationId });
    }
    typingActiveRef.current = false;
    lastStartRef.current = 0;
  };

  const clearFile = () => {
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  useEffect(() => {
    let ignore = false;
    setMessages([]);
    setText("");
    setFile(null);
    setFileError("");
    setLoading(true);
    getMessagesRequest(conversationId)
      .then((data) => {
        if (!ignore) setMessages(data);
      })
      .catch((err) => {
        if (!ignore) onError(err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [conversationId]);

  useEffect(() => () => stopTyping(), [conversationId]);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!incoming) return;
    if (String(incoming.conversation) !== String(conversationId)) return;
    setMessages((prev) =>
      prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
    );
  }, [incoming]);

  const tryFocus = () => {
    const id = pendingFocus.current;
    if (!id) return false;
    const el = document.getElementById(`msg-${id}`);
    if (!el) return false;
    el.scrollIntoView({ block: "center" });
    pendingFocus.current = null;
    setFlashId(id);
    setTimeout(() => setFlashId(null), 2000);
    return true;
  };

  useEffect(() => {
    pendingFocus.current = focus ? focus.id : null;
    tryFocus();
  }, [focus, conversationId]);

  useEffect(() => {
    if (tryFocus()) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const handleChange = (e) => {
    const value = e.target.value;
    setText(value);
    if (!value.trim()) {
      stopTyping();
      return;
    }
    const now = Date.now();
    if (now - lastStartRef.current > 2000 && socket.connected) {
      socket.emit("typing:start", { conversationId });
      lastStartRef.current = now;
      typingActiveRef.current = true;
    }
    clearTimeout(stopTimerRef.current);
    stopTimerRef.current = setTimeout(stopTyping, 2000);
  };

  const handlePick = (e) => {
    const picked = e.target.files[0];
    e.target.value = "";
    if (!picked) return;
    if (!ALLOWED_TYPES.includes(picked.type)) {
      setFileError("Only JPEG, PNG, WebP, GIF and PDF files are allowed");
      return;
    }
    if (picked.size > MAX_FILE_SIZE) {
      setFileError("File must be 10 MB or smaller");
      return;
    }
    setFileError("");
    setFile(picked);
  };

  const canSend = Boolean(text.trim() || file);

  const send = async () => {
    const value = text.trim();
    if ((!value && !file) || sending) return;
    setSending(true);
    setFileError("");
    stopTyping();
    try {
      const created = await sendMessageRequest(conversationId, value, file);
      setMessages((prev) =>
        prev.some((m) => m._id === created._id) ? prev : [...prev, created]
      );
      setText("");
      clearFile();
      onSent(conversationId, created);
    } catch (err) {
      if (err.status === 400 || err.status === 413) {
        setFileError(err.message);
      } else {
        onError(err);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    send();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <>
      <div className="chat-body">
        {loading && <p className="side-note">Loading messages...</p>}
        {!loading && messages.length === 0 && (
          <p className="side-note">No messages yet. Say hello.</p>
        )}
        {messages.map((m) => (
          <div
            key={m._id}
            id={`msg-${m._id}`}
            className={
              (m.sender?._id === meId ? "msg mine" : "msg") +
              (flashId === m._id ? " flash" : "")
            }
          >
            {hasAttachment(m) && <Attachment attachment={m.attachment} />}
            {m.text && <span className="msg-text">{m.text}</span>}
            <span className="msg-time">{formatTime(m.createdAt)}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      {fileError && <p className="error attach-error">{fileError}</p>}
      {file && (
        <div className="attach-preview">
          {preview ? (
            <img src={preview} alt="Selected" />
          ) : (
            <span className="file-icon">PDF</span>
          )}
          <span className="attach-name">
            {file.name} ({formatSize(file.size)})
          </span>
          <button
            type="button"
            className="ghost"
            onClick={clearFile}
            disabled={sending}
          >
            Remove
          </button>
        </div>
      )}
      <form className="composer" onSubmit={handleSubmit}>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
          onChange={handlePick}
          hidden
        />
        <button
          type="button"
          className="icon-btn"
          onClick={() => fileRef.current.click()}
          disabled={sending}
          aria-label="Attach a file"
          title="Attach a photo or PDF"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
          </svg>
        </button>
        <textarea
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={file ? "Add a caption (optional)" : "Type a message"}
          aria-label="Type a message"
          rows={1}
          maxLength={2000}
        />
        <button type="submit" disabled={sending || !canSend}>
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </>
  );
};

export default ChatWindow;
