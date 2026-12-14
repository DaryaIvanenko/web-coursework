import React, { useState, useEffect, useRef } from 'react';
import { Icon } from './Icons';

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

export default function ChatPanel({ socket, connected, user, online, chat, onOpen, onClose, onGeneral }) {
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [joining, setJoining] = useState(false);

  const endRef = useRef(null);

  useEffect(() => {
    if (!chat.open || !connected) return;
    const room = chat.room;

    setMessages([]);
    setMembers([]);
    setError('');
    setJoining(true);

    const onMessage = (m) => {
      if (m.room !== room) return;
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    };
    const onMembers = (p) => {
      if (p.room === room) setMembers(p.users);
    };

    socket.on('chat:message', onMessage);
    socket.on('room:members', onMembers);

    socket.timeout(5000).emit('room:join', room, (err, res) => {
      setJoining(false);
      if (err) return setError('Сервер не ответил');
      if (!res.ok) return setError(res.error);
      setMessages((prev) => {
        const ids = new Set(res.messages.map((m) => m.id));
        return [...res.messages, ...prev.filter((m) => !ids.has(m.id))];
      });
    });

    return () => {
      socket.off('chat:message', onMessage);
      socket.off('room:members', onMembers);
      if (socket.connected) socket.emit('room:leave', room);
    };
  }, [socket, connected, chat.open, chat.room]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chat.open]);

  const handleSend = (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || sending || !connected) return;

    setSending(true);
    setError('');
    socket.timeout(5000).emit('chat:message', { room: chat.room, text: value }, (err, res) => {
      setSending(false);
      if (err) return setError('Сервер не ответил, попробуйте ещё раз');
      if (!res.ok) return setError(res.error);
      setText('');
    });
  };

  if (!chat.open) {
    return (
      <button className="chat-fab" onClick={onOpen}>
        <span className={`dot ${connected ? 'on' : ''}`} />
        <Icon name="chat" size={19} />
        Чат · онлайн: {online.length}
      </button>
    );
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <Icon name="chat" size={20} />
        <div className="title">
          <b>{chat.title}</b>
          <span>
            <span className={`dot ${connected ? 'on' : ''}`} style={{ width: 8, height: 8, boxShadow: 'none' }} />
            {connected ? 'Подключено' : 'Нет соединения'}
          </span>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Закрыть чат">
          <Icon name="x" />
        </button>
      </div>

      {chat.room !== 'general' && (
        <button className="chat-back" onClick={onGeneral}>
          <Icon name="arrowLeft" size={15} /> В общий чат
        </button>
      )}

      <div className="chat-meta">
        <span>В комнате: <b>{members.length ? members.join(', ') : '—'}</b></span>
        <span>Онлайн: <b>{online.length ? online.map((u) => u.email).join(', ') : '—'}</b></span>
      </div>

      <div className="chat-body">
        {joining && <div className="chat-empty">Загрузка истории…</div>}
        {!joining && messages.length === 0 && !error && (
          <div className="chat-empty">Сообщений пока нет.<br />Напишите первое!</div>
        )}
        {messages.map((m) => {
          const mine = m.userId === user.id;
          return (
            <div key={m.id} className={`msg ${mine ? 'mine' : ''}`}>
              {!mine && <span className="msg-author">{m.userEmail}</span>}
              <div className="msg-bubble">{m.text}</div>
              <span className="msg-time">{formatTime(m.createdAt)}</span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <div className="chat-error">{error}</div>}
      {!connected && <div className="chat-error">Нет соединения с сервером. Переподключение…</div>}

      <form className="chat-form" onSubmit={handleSend}>
        <input
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!connected || joining}
          maxLength={500}
          placeholder="Введите сообщение…"
        />
        <button className="send" type="submit" disabled={!connected || joining || sending || !text.trim()}>
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  );
}
