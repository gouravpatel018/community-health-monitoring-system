import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { PhoneCall, PhoneOff } from 'lucide-react';
import { WS_BASE_URL } from '../config.js';
import { meetingApi } from '../services/api.js';
import { useAuth } from '../state/AuthContext.jsx';

export default function IncomingCall({ navigate }) {
  const { accessToken, isAuthenticated } = useAuth();
  const [incoming, setIncoming] = useState(null);
  const [notice, setNotice] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return undefined;
    const socket = new WebSocket(`${WS_BASE_URL}/calls/?token=${accessToken}`);
    socketRef.current = socket;

    socket.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type === 'incoming_call') {
        setNotice('');
        setIncoming(payload);
      }
      if (payload.type === 'call_rejected') {
        setIncoming(null);
        setNotice(`${payload.rejected_by?.name || 'The other user'} rejected the call.`);
      }
      if (payload.type === 'appointment_cancelled') {
        setIncoming(null);
        setNotice('Appointment was cancelled. Chat and video call are no longer active.');
      }
    };

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [accessToken, isAuthenticated]);

  const accept = () => {
    if (!incoming?.meeting?.id) return;
    const meetingId = incoming.meeting.id;
    setIncoming(null);
    navigate(`/meetings?call=${meetingId}`);
  };

  const reject = async () => {
    if (!incoming?.meeting?.id) return;
    const meetingId = incoming.meeting.id;
    setIncoming(null);
    await meetingApi.rejectCall(meetingId).catch(() => {});
  };

  if (!incoming && !notice) return null;

  return (
    <div className="call-toast" role="status" aria-live="polite">
      {incoming ? (
        <>
          <div>
            <span className="eyebrow">Incoming call</span>
            <strong>{incoming.caller?.name || 'Healthcare user'}</strong>
            <p>{incoming.meeting?.scheduled_time ? new Date(incoming.meeting.scheduled_time).toLocaleString() : 'Video meeting'}</p>
          </div>
          <div className="button-row">
            <button className="primary-button" type="button" onClick={accept}>
              <PhoneCall size={16} />
              Accept
            </button>
            <button className="danger-button" type="button" onClick={reject}>
              <PhoneOff size={16} />
              Reject
            </button>
          </div>
        </>
      ) : (
        <>
          <strong>Call ended</strong>
          <p>{notice}</p>
          <button className="secondary-button" type="button" onClick={() => setNotice('')}>
            Dismiss
          </button>
        </>
      )}
    </div>
  );
}
