import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/AsyncState.jsx';
import { FormField, TextInput } from '../components/FormField.jsx';
import { WS_BASE_URL } from '../config.js';
import { chatApi } from '../services/api.js';
import { useAuth } from '../state/AuthContext.jsx';
import { useAsync } from '../hooks/useAsync.js';

export default function Chat() {
  const { accessToken, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [socketError, setSocketError] = useState('');
  const wsRef = useRef(null);
  const rooms = useAsync(chatApi.rooms, []);

  const otherParticipant = (room) => {
    const doctorId = room.doctor?.id || room.doctor;
    const patientId = room.patient?.id || room.patient;
    if (String(doctorId) === String(user?.id)) return room.patient;
    if (String(patientId) === String(user?.id)) return room.doctor;
    return room.patient || room.doctor;
  };

  const displayName = (person, fallback = 'User') => {
    if (!person) return fallback;
    if (typeof person === 'object') return person.name || person.email || fallback;
    return person;
  };

  useEffect(() => {
    const requestedRoomId = searchParams.get('room');
    if (!requestedRoomId || rooms.loading || !rooms.data?.length) return;
    const room = rooms.data.find((item) => String(item.id) === requestedRoomId);
    if (room) {
      setActiveRoom(room);
      setSearchParams({}, { replace: true });
    }
  }, [rooms.data, rooms.loading, searchParams, setSearchParams]);

  useEffect(() => {
    if (!activeRoom) return undefined;

    let isMounted = true;
    chatApi
      .messages(activeRoom.id)
      .then((data) => {
        if (isMounted) setMessages(data || []);
      })
      .catch((err) => setSocketError(err.message));

    if (!activeRoom.can_chat) {
      setSocketError('Chat is available only while the appointment is fixed. Message history is still visible.');
      return () => {
        isMounted = false;
      };
    }

    const roomKey = activeRoom.room_id || activeRoom.id;
    const socket = new WebSocket(`${WS_BASE_URL}/chat/${roomKey}/?token=${accessToken}`);
    wsRef.current = socket;

    socket.onopen = () => setSocketError('');
    socket.onerror = () => setSocketError('Chat socket connection failed');
    socket.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      setMessages((current) => [...current, payload]);
    };

    return () => {
      isMounted = false;
      socket.close();
    };
  }, [activeRoom, accessToken]);

  const send = (event) => {
    event.preventDefault();
    if (!draft.trim() || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ message: draft.trim() }));
    setDraft('');
  };

  return (
    <section className="split-workspace">
      <aside className="panel side-list">
        <div className="section-title">
          <span className="eyebrow">Rooms</span>
          <h2>Chat</h2>
        </div>
        <ErrorBlock error={rooms.error} />
        {rooms.loading ? (
          <LoadingBlock />
        ) : rooms.data?.length ? (
          rooms.data.map((room) => (
            <button className={`list-button ${activeRoom?.id === room.id ? 'active' : ''}`} key={room.id} onClick={() => setActiveRoom(room)}>
              <strong>{displayName(otherParticipant(room), 'Chat room')}</strong>
              <span>{room.created_at ? new Date(room.created_at).toLocaleDateString() : room.id}</span>
            </button>
          ))
        ) : (
          <EmptyBlock label="No chat rooms. Create one from Doctors." />
        )}
      </aside>

      <main className="panel chat-panel">
        <div className="section-title">
          <span className="eyebrow">Messages</span>
          <h2>{activeRoom ? 'Conversation' : 'Select a room'}</h2>
        </div>
        <ErrorBlock error={socketError} />

        <div className="message-list">
          {messages.length ? (
            messages.map((message, index) => {
              const senderId = message.sender?.id || message.sender_id || message.sender;
              const senderName = message.sender?.name || message.sender_name || message.sender?.email || message.sender || 'User';
              const mine = String(senderId) === String(user?.id) || message.sender?.email === user?.email;
              return (
                <div className={`message-bubble ${mine ? 'mine' : ''}`} key={`${message.id || index}-${message.timestamp || ''}`}>
                  <span>{senderName}</span>
                  <p>{message.content || message.message}</p>
                </div>
              );
            })
          ) : (
            <DataCard title="No messages yet" meta="Send the first message when the room is open." />
          )}
        </div>

        <form className="message-form" onSubmit={send}>
          <FormField label="Message">
            <TextInput value={draft} onChange={(e) => setDraft(e.target.value)} disabled={!activeRoom || !activeRoom.can_chat} />
          </FormField>
          <button className="primary-button" disabled={!activeRoom || !activeRoom.can_chat}>
            <Send size={16} />
            Send
          </button>
        </form>
      </main>
    </section>
  );
}
