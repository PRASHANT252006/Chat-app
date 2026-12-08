import { useEffect, useState } from "react";
import Avatar from "./Avatar.jsx";
import { getUsersRequest, searchMessagesRequest } from "../api.js";

const formatDate = (value) =>
  new Date(value).toLocaleDateString([], { day: "numeric", month: "short" });

const Sidebar = ({
  me,
  items,
  activeId,
  loading,
  onlineIds,
  onOpenChat,
  onOpenUser,
  onOpenMessage,
  onLogout,
  onError,
}) => {
  const [mode, setMode] = useState("people");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const term = search.trim();

  useEffect(() => {
    setResults([]);
    if (!term) {
      setSearching(false);
      return undefined;
    }
    let ignore = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data =
          mode === "people"
            ? await getUsersRequest(term)
            : await searchMessagesRequest(term);
        if (!ignore) setResults(data);
      } catch (err) {
        if (!ignore) onError(err);
      } finally {
        if (!ignore) setSearching(false);
      }
    }, 300);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [term, mode]);

  const openUser = (u) => {
    setSearch("");
    onOpenUser(u);
  };

  const openMessage = (m) => {
    setSearch("");
    onOpenMessage(String(m.conversation), m._id);
  };

  const renderPeople = () =>
    results.map((u) => (
      <button key={u._id} className="row" onClick={() => openUser(u)}>
        <Avatar
          src={u.avatar}
          name={u.username}
          size={40}
          online={onlineIds.has(String(u._id))}
        />
        <div className="row-text">
          <strong>{u.username}</strong>
          <span>Start a chat</span>
        </div>
      </button>
    ));

  const renderMessages = () =>
    results.map((m) => {
      const chat = items.find((item) => item.id === String(m.conversation));
      return (
        <button key={m._id} className="row" onClick={() => openMessage(m)}>
          <Avatar
            src={chat?.other.avatar}
            name={chat?.other.username || "Chat"}
            size={40}
          />
          <div className="row-text">
            <strong>{chat ? chat.other.username : "Chat"}</strong>
            <span>{m.text}</span>
          </div>
          <span className="result-time">{formatDate(m.createdAt)}</span>
        </button>
      );
    });

  const renderList = () => {
    if (term) {
      if (searching) return <p className="side-note">Searching...</p>;
      if (results.length === 0) {
        return (
          <p className="side-note">
            {mode === "people" ? "No people found" : "No messages found"}
          </p>
        );
      }
      return mode === "people" ? renderPeople() : renderMessages();
    }
    if (loading) return <p className="side-note">Loading chats...</p>;
    if (items.length === 0) {
      return <p className="side-note">No chats yet. Search a username to start one.</p>;
    }
    return items.map((item) => (
      <button
        key={item.id}
        className={item.id === activeId ? "row active" : "row"}
        onClick={() => onOpenChat(item.id)}
      >
        <Avatar
          src={item.other.avatar}
          name={item.other.username}
          size={40}
          online={item.online}
        />
        <div className="row-text">
          <strong>{item.other.username}</strong>
          {item.typing ? (
            <span className="typing-text">typing...</span>
          ) : (
            <span>{item.lastText}</span>
          )}
        </div>
        {item.unread > 0 && (
          <span className="badge">{item.unread > 99 ? "99+" : item.unread}</span>
        )}
      </button>
    ));
  };

  return (
    <aside className="side">
      <div className="side-top">
        <div className="who">
          <Avatar src={me.avatar} name={me.username} size={40} />
          <strong>{me.username}</strong>
        </div>
        <button className="ghost" onClick={onLogout}>
          Log out
        </button>
      </div>
      <div className="side-search">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={mode === "people" ? "Search people by username" : "Search messages"}
          aria-label={mode === "people" ? "Search people by username" : "Search messages"}
        />
        <div className="tabs">
          <button
            type="button"
            className={mode === "people" ? "tab active" : "tab"}
            onClick={() => setMode("people")}
          >
            People
          </button>
          <button
            type="button"
            className={mode === "messages" ? "tab active" : "tab"}
            onClick={() => setMode("messages")}
          >
            Messages
          </button>
        </div>
      </div>
      <div className="side-list">{renderList()}</div>
    </aside>
  );
};

export default Sidebar;
