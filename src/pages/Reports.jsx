import React from 'react';
import { useState } from 'react';
import { MapPin } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { FormField, TextInput } from '../components/FormField.jsx';
import { analyticsApi, reportApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useCurrentLocation } from '../hooks/useCurrentLocation.js';
import { useAuth } from '../state/AuthContext.jsx';
import { roles } from '../config.js';

export default function Reports() {
  const { user } = useAuth();
  const isDoctor = user?.role === roles.DOCTOR;
  const [form, setForm] = useState({ city: '', latitude: '', longitude: '', notes: '', symptom_ids: [] });
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const location = useCurrentLocation();
  const symptoms = useAsync(reportApi.symptoms, []);
  const reports = useAsync(reportApi.list, []);
  const alerts = useAsync(analyticsApi.alerts, []);

  const setValue = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const fillCurrentLocation = async () => {
    setMessage('');
    setErrorMessage('');
    try {
      const coords = await location.getLocation();
      setForm((current) => ({ ...current, ...coords }));
      setMessage('Current location added');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const toggleSymptom = (id) => {
    setForm((current) => ({
      ...current,
      symptom_ids: current.symptom_ids.includes(id)
        ? current.symptom_ids.filter((item) => item !== id)
        : [...current.symptom_ids, id],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setErrorMessage('');
    try {
      await reportApi.create({
        city: form.city,
        notes: form.notes,
        symptom_ids: form.symptom_ids,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      });
      setForm({ city: '', latitude: '', longitude: '', notes: '', symptom_ids: [] });
      setMessage('Report submitted');
      reports.reload();
      alerts.reload();
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  return (
    <section className="page-grid two-col">
      <div className="panel">
        <div className="section-title">
          <span className="eyebrow">Reports</span>
          <h2>Submit symptoms</h2>
        </div>
        <form className="form-grid" onSubmit={submit}>
          <FormField label="City">
            <TextInput value={form.city} onChange={(e) => setValue('city', e.target.value)} required />
          </FormField>
          <div className="button-row">
            <button className="secondary-button" type="button" onClick={fillCurrentLocation} disabled={location.loading}>
              <MapPin size={16} />
              {location.loading ? 'Fetching location...' : 'Use current location'}
            </button>
          </div>
          <FormField label="Latitude">
            <TextInput type="number" step="0.000001" value={form.latitude} onChange={(e) => setValue('latitude', e.target.value)} required />
          </FormField>
          <FormField label="Longitude">
            <TextInput type="number" step="0.000001" value={form.longitude} onChange={(e) => setValue('longitude', e.target.value)} required />
          </FormField>
          <FormField label="Notes">
            <TextInput value={form.notes} onChange={(e) => setValue('notes', e.target.value)} placeholder="Feeling unwell" />
          </FormField>
          <div className="checkbox-grid">
            {(symptoms.data || []).map((symptom) => (
              <label key={symptom.id} className="check-row">
                <input type="checkbox" checked={form.symptom_ids.includes(symptom.id)} onChange={() => toggleSymptom(symptom.id)} />
                <span>{symptom.name}</span>
              </label>
            ))}
          </div>
          <ErrorBlock error={symptoms.error || errorMessage || location.error} />
          <SuccessBlock message={message} />
          <button className="primary-button">Submit report</button>
        </form>
      </div>

      <div className="stack">
        <div className="section-title">
          <span className="eyebrow">Analytics</span>
          <h2>Outbreak alerts</h2>
        </div>
        {alerts.loading ? (
          <LoadingBlock />
        ) : alerts.data?.length ? (
          alerts.data.map((alert) => (
            <DataCard key={alert.id || `${alert.city}-${alert.symptom_signature}`} title={alert.city} meta={alert.symptom_signature}>
              <p>Count: {alert.count} | Threshold crossed: {alert.threshold_crossed_at || alert.date || 'N/A'}</p>
            </DataCard>
          ))
        ) : (
          <EmptyBlock label="No outbreak alerts" />
        )}

        <div className="section-title small-title">
          <span className="eyebrow">History</span>
          <h2>{isDoctor ? 'Consulted patient reports' : 'Your reports'}</h2>
        </div>
        {reports.loading ? (
          <LoadingBlock />
        ) : reports.data?.length ? (
          reports.data.slice(0, 5).map((report) => (
            <DataCard
              key={report.id}
              title={isDoctor ? report.patient?.name || report.patient?.email || 'Patient' : report.city}
              meta={isDoctor ? `${report.city} | ${report.symptom_signature || 'Symptoms submitted'}` : report.symptom_signature || 'Symptoms submitted'}
            >
              <p>{new Date(report.created_at).toLocaleString()}</p>
            </DataCard>
          ))
        ) : (
          <EmptyBlock label={isDoctor ? 'No reports from consulted patients' : 'No reports yet'} />
        )}
      </div>
    </section>
  );
}
