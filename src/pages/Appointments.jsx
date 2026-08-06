import React from 'react';
import { useState } from 'react';
import { CheckCircle, XCircle } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { appointmentApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../state/AuthContext.jsx';

export default function Appointments() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const { data, loading, error, reload } = useAsync(appointmentApi.list, []);

  const cancel = async (id) => {
    setMessage('');
    setErrorMessage('');
    try {
      await appointmentApi.cancel(id);
      setMessage('Appointment cancelled');
      reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const complete = async (id) => {
    setMessage('');
    setErrorMessage('');
    try {
      await appointmentApi.updateStatus(id, 'COMPLETED');
      setMessage('Consultancy marked completed');
      reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const accept = async (id) => {
    setMessage('');
    setErrorMessage('');
    try {
      await appointmentApi.updateStatus(id, 'BOOKED');
      setMessage('Appointment accepted');
      reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const reject = async (id) => {
    setMessage('');
    setErrorMessage('');
    try {
      await appointmentApi.updateStatus(id, 'CANCELLED');
      setMessage('Appointment request rejected');
      reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  return (
    <section className="page-grid">
      <div className="section-title">
        <span className="eyebrow">Schedule</span>
        <h2>Appointments</h2>
      </div>
      <ErrorBlock error={error || errorMessage} />
      <SuccessBlock message={message} />

      {loading ? (
        <LoadingBlock />
      ) : data?.length ? (
        <div className="card-grid">
          {data.map((item) => (
            (() => {
              const isConsultant = item.doctor?.id === user?.id || item.doctor === user?.id;
              const isRequester = item.patient?.id === user?.id || item.patient === user?.id;
              return (
                <DataCard
                  key={item.id}
                  title={
                    isConsultant
                      ? item.patient?.name || item.patient_name || item.patient || 'Patient'
                      : item.doctor?.name || item.doctor_name || item.doctor || 'Doctor'
                  }
                  meta={`${new Date(item.scheduled_time).toLocaleString()} | ${item.status}`}
                  actions={
                    <>
                      {isConsultant && item.status === 'REQUESTED' && (
                        <>
                          <button className="icon-button" title="Accept request" onClick={() => accept(item.id)}>
                            <CheckCircle size={18} />
                          </button>
                          <button className="icon-button danger" title="Reject request" onClick={() => reject(item.id)}>
                            <XCircle size={18} />
                          </button>
                        </>
                      )}
                      {isConsultant && item.status === 'BOOKED' && (
                        <>
                          <button className="icon-button" title="Mark completed" onClick={() => complete(item.id)}>
                            <CheckCircle size={18} />
                          </button>
                          <button className="icon-button danger" title="Cancel appointment" onClick={() => cancel(item.id)}>
                            <XCircle size={18} />
                          </button>
                        </>
                      )}
                      {isRequester && ['REQUESTED', 'BOOKED'].includes(item.status) && (
                        <button className="icon-button danger" title="Cancel" onClick={() => cancel(item.id)}>
                          <XCircle size={18} />
                        </button>
                      )}
                    </>
                  }
                >
                  <p>Patient: {item.patient?.name || item.patient_name || item.patient || 'Patient'}</p>
                </DataCard>
              );
            })()
          ))}
        </div>
      ) : (
        <EmptyBlock label="No appointments yet" />
      )}
    </section>
  );
}
