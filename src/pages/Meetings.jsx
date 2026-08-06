import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mic, MicOff, PhoneCall, PhoneOff, Plus, Video, VideoOff } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { FormField, SelectInput, TextInput } from '../components/FormField.jsx';
import { roles, WS_BASE_URL } from '../config.js';
import { meetingApi, profileApi } from '../services/api.js';
import { useAuth } from '../state/AuthContext.jsx';
import { useAsync } from '../hooks/useAsync.js';

const rtcConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

export default function Meetings() {
  const { accessToken, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [doctor, setDoctor] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [activeMeeting, setActiveMeeting] = useState(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const wsRef = useRef(null);
  const peerRef = useRef(null);
  const streamRef = useRef(null);
  const offerSentRef = useRef(false);
  const pendingIceRef = useRef([]);
  const meetings = useAsync(meetingApi.list, []);
  const doctors = useAsync(profileApi.listDoctors, []);
  const canRequestConsultancy = [roles.PATIENT, roles.DOCTOR].includes(user?.role);
  const doctorOptions = (doctors.data || []).filter((item) => String(item.user?.id || item.user || item.id) !== String(user?.id));
  const autoStartedCallRef = useRef(null);

  useEffect(() => {
    return () => endCall();
  }, []);

  const createMeeting = async (event) => {
    event.preventDefault();
    setMessage('');
    setErrorMessage('');
    try {
      await meetingApi.create({ doctor, scheduled_time: new Date(scheduledTime).toISOString() });
      setDoctor('');
      setScheduledTime('');
      setMessage('Meeting created');
      meetings.reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const setupPeer = async (meeting) => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    streamRef.current = stream;
    setMicEnabled(true);
    setCameraEnabled(true);
    localVideo.current.srcObject = stream;

    const peer = new RTCPeerConnection(rtcConfig);
    peerRef.current = peer;
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    peer.ontrack = (event) => {
      remoteVideo.current.srcObject = event.streams[0];
    };
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        wsRef.current?.send(JSON.stringify({ type: 'ice_candidate', candidate: event.candidate }));
      }
    };

    const roomId = meeting.room_id || meeting.id;
    const socket = new WebSocket(`${WS_BASE_URL}/video/${roomId}/?token=${accessToken}`);
    wsRef.current = socket;
    offerSentRef.current = false;
    pendingIceRef.current = [];

    const amCaller = meeting.patient?.id === user?.id || meeting.patient === user?.id;

    const maybeSendOffer = async () => {
      if (!amCaller || offerSentRef.current || socket.readyState !== WebSocket.OPEN) return;
      offerSentRef.current = true;
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.send(JSON.stringify({ type: 'offer', sdp: offer }));
    };

    socket.onmessage = async (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'room_state') {
        if (data.participants > 1) {
          await maybeSendOffer();
        }
      }
      if (data.type === 'participant_joined') {
        await maybeSendOffer();
      }
      if (data.type === 'offer') {
        if (peer.signalingState !== 'stable') {
          await peer.setLocalDescription({ type: 'rollback' }).catch(() => {});
        }
        await peer.setRemoteDescription(new RTCSessionDescription(data.sdp));
        while (pendingIceRef.current.length) {
          const candidate = pendingIceRef.current.shift();
          await peer.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        socket.send(JSON.stringify({ type: 'answer', sdp: answer }));
      }
      if (data.type === 'answer') {
        await peer.setRemoteDescription(new RTCSessionDescription(data.sdp));
        while (pendingIceRef.current.length) {
          const candidate = pendingIceRef.current.shift();
          await peer.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        }
      }
      if (data.type === 'ice_candidate' && data.candidate) {
        if (peer.remoteDescription) {
          await peer.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(data.candidate);
        }
      }
      if (data.type === 'appointment_cancelled') {
        setErrorMessage(data.message || 'Appointment was cancelled. Video call has ended.');
        endCall();
        meetings.reload();
      }
    };

    return { peer, socket };
  };

  useEffect(() => {
    const meetingId = searchParams.get('call');
    if (!meetingId || meetings.loading || !meetings.data?.length || autoStartedCallRef.current === meetingId) return;
    const meeting = meetings.data.find((item) => String(item.id) === meetingId);
    if (meeting) {
      autoStartedCallRef.current = meetingId;
      setSearchParams({}, { replace: true });
      startCall(meeting, { notify: false });
    }
  }, [meetings.data, meetings.loading, searchParams, setSearchParams]);

  const startCall = async (meeting, { notify = true } = {}) => {
    setErrorMessage('');
    setActiveMeeting(meeting);
    try {
      if (notify) {
        await meetingApi.startCall(meeting.id);
      }
      const { socket } = await setupPeer(meeting);
      socket.onopen = async () => {
        socket.send(JSON.stringify({ type: 'ready', userId: user?.id }));
      };
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const endCall = () => {
    wsRef.current?.close();
    peerRef.current?.close();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    wsRef.current = null;
    peerRef.current = null;
    streamRef.current = null;
    offerSentRef.current = false;
    pendingIceRef.current = [];
    setMicEnabled(true);
    setCameraEnabled(true);
    setActiveMeeting(null);
  };

  const toggleMic = () => {
    const next = !micEnabled;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicEnabled(next);
  };

  const toggleCamera = () => {
    const next = !cameraEnabled;
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCameraEnabled(next);
  };

  return (
    <section className="page-grid two-col">
      <div className="panel">
        <div className="section-title">
          <span className="eyebrow">Meetings</span>
          <h2>{canRequestConsultancy ? 'Create video call' : 'Video call'}</h2>
        </div>
        {canRequestConsultancy && (
          <form className="form-grid" onSubmit={createMeeting}>
            <FormField label="Doctor">
              <SelectInput value={doctor} onChange={(e) => setDoctor(e.target.value)} required disabled={doctors.loading || !doctorOptions.length}>
                <option value="">{doctors.loading ? 'Loading doctors...' : 'Choose a doctor'}</option>
                {doctorOptions.map((item) => {
                  const doctorId = item.user?.id || item.user || item.id;
                  return (
                    <option key={doctorId} value={doctorId}>
                      {item.user?.name || item.user?.email || 'Doctor'} - {item.specialization || 'General'} - {item.city || 'City not set'}
                    </option>
                  );
                })}
              </SelectInput>
            </FormField>
            <FormField label="Scheduled time">
              <TextInput type="datetime-local" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} required />
            </FormField>
            <ErrorBlock error={errorMessage || meetings.error || doctors.error} />
            <SuccessBlock message={message} />
            <button className="primary-button" disabled={doctors.loading || !doctorOptions.length || !doctor}>
              <Plus size={16} />
              Create meeting
            </button>
            {!doctors.loading && !doctorOptions.length && <EmptyBlock label="No other active doctors available" />}
          </form>
        )}
        {!canRequestConsultancy && <ErrorBlock error={errorMessage || meetings.error} />}

        <div className="video-grid">
          <video ref={localVideo} autoPlay muted playsInline />
          <video ref={remoteVideo} autoPlay playsInline />
        </div>
        {activeMeeting && (
          <div className="call-controls">
            <button className={`icon-button ${!micEnabled ? 'danger' : ''}`} type="button" title={micEnabled ? 'Mute microphone' : 'Unmute microphone'} onClick={toggleMic}>
              {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
            </button>
            <button className={`icon-button ${!cameraEnabled ? 'danger' : ''}`} type="button" title={cameraEnabled ? 'Turn camera off' : 'Turn camera on'} onClick={toggleCamera}>
              {cameraEnabled ? <Video size={18} /> : <VideoOff size={18} />}
            </button>
            <button className="danger-button" type="button" onClick={endCall}>
              <PhoneOff size={16} />
              End call
            </button>
          </div>
        )}
      </div>

      <div className="stack">
        <div className="section-title">
          <span className="eyebrow">Rooms</span>
          <h2>Your meetings</h2>
        </div>
        {meetings.loading ? (
          <LoadingBlock />
        ) : meetings.data?.length ? (
          meetings.data.map((meeting) => (
            <DataCard
              key={meeting.id}
              title={
                meeting.doctor?.id === user?.id || meeting.doctor === user?.id
                  ? meeting.patient?.name || meeting.patient || 'Patient'
                  : meeting.doctor?.name || meeting.doctor || 'Doctor'
              }
              meta={`${meeting.status || 'SCHEDULED'} | ${meeting.scheduled_time ? new Date(meeting.scheduled_time).toLocaleString() : ''}`}
              actions={
                <button className="icon-button" title="Start call" onClick={() => startCall(meeting)} disabled={!meeting.can_call}>
                  <PhoneCall size={18} />
                </button>
              }
            >
              <p>
                <Video size={15} /> Room: {meeting.room_id || meeting.id}
              </p>
              {!meeting.can_call && <p>Call available only while the appointment is fixed.</p>}
            </DataCard>
          ))
        ) : (
          <EmptyBlock label="No meetings yet" />
        )}
      </div>
    </section>
  );
}
