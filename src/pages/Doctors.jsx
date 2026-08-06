import React from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, Heart, MessageCircle, Search } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { FormField, TextInput } from '../components/FormField.jsx';
import { appointmentApi, chatApi, doctorSocialApi, profileApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../state/AuthContext.jsx';

function doctorUserId(doctor) {
  return doctor.user?.id || doctor.user || doctor.id;
}

export default function Doctors() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [specialization, setSpecialization] = useState('');
  const [city, setCity] = useState('');
  const [slot, setSlot] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const { data, loading, error, reload } = useAsync(() => profileApi.listDoctors({ specialization, city }), [specialization, city]);

  const book = async (doctor) => {
    setMessage('');
    setErrorMessage('');
    try {
      if (!slot) throw new Error('Select an appointment time first');
      await appointmentApi.create({ doctor: doctorUserId(doctor), scheduled_time: new Date(slot).toISOString() });
      setMessage('Appointment request sent');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const startChat = async (doctor) => {
    setMessage('');
    setErrorMessage('');
    try {
      const room = await chatApi.createRoom({ doctor_id: doctorUserId(doctor) });
      navigate(`/chat?room=${room.id}`);
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const follow = async (doctor) => {
    setMessage('');
    setErrorMessage('');
    try {
      await doctorSocialApi.toggleFollow({ doctor: doctorUserId(doctor) });
      setMessage('Follow status updated');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  return (
    <section className="page-grid">
      <div className="panel">
        <div className="section-title">
          <span className="eyebrow">Doctors</span>
          <h2>Find care providers</h2>
        </div>
        <div className="toolbar">
          <FormField label="Specialization">
            <TextInput value={specialization} onChange={(e) => setSpecialization(e.target.value)} placeholder="Cardiology" />
          </FormField>
          <FormField label="City">
            <TextInput value={city} onChange={(e) => setCity(e.target.value)} placeholder="Indore" />
          </FormField>
          <FormField label="Appointment time">
            <TextInput type="datetime-local" value={slot} onChange={(e) => setSlot(e.target.value)} />
          </FormField>
          <button className="secondary-button" onClick={reload}>
            <Search size={16} />
            Search
          </button>
        </div>
        <ErrorBlock error={error || errorMessage} />
        <SuccessBlock message={message} />
      </div>

      {loading ? (
        <LoadingBlock />
      ) : data?.length ? (
        <div className="card-grid">
          {data.filter((doctor) => String(doctorUserId(doctor)) !== String(user?.id)).map((doctor) => (
            <DataCard
              key={doctor.id || doctorUserId(doctor)}
              title={doctor.user?.name || doctor.name || doctor.user?.email || 'Doctor'}
              meta={`${doctor.specialization || 'General'} | ${doctor.experience_years || 0} years | ${doctor.city || 'City not set'} | Rating ${doctor.rating || 'N/A'}`}
              actions={
                <>
                  <button className="icon-button" title="Book appointment" onClick={() => book(doctor)}>
                    <CalendarPlus size={18} />
                  </button>
                  <button className="icon-button" title="Start chat" onClick={() => startChat(doctor)}>
                    <MessageCircle size={18} />
                  </button>
                  <button className="icon-button" title="Follow" onClick={() => follow(doctor)}>
                    <Heart size={18} />
                  </button>
                </>
              }
            >
              <p>{doctor.bio || 'No bio added yet.'}</p>
            </DataCard>
          ))}
        </div>
      ) : (
        <EmptyBlock label="No doctors found" />
      )}
    </section>
  );
}
