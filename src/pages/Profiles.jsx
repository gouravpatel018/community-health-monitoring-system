import React from 'react';
import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useAuth } from '../state/AuthContext.jsx';
import { roles } from '../config.js';
import { profileApi } from '../services/api.js';
import { ErrorBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { FormField, SelectInput, TextArea, TextInput } from '../components/FormField.jsx';
import { useCurrentLocation } from '../hooks/useCurrentLocation.js';

export default function Profiles() {
  const { user } = useAuth();
  const isDoctor = user?.role === roles.DOCTOR;
  const canChooseMode = user?.role === roles.ADMIN;
  const userMode = isDoctor ? 'doctor' : 'patient';
  const [mode, setMode] = useState(userMode);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [profileExists, setProfileExists] = useState(false);
  const location = useCurrentLocation();
  const [form, setForm] = useState({
    specialization: '',
    experience_years: '',
    bio: '',
    city: '',
    age: '',
    gender: 'OTHER',
    blood_group: '',
    latitude: '',
    longitude: '',
  });

  const setValue = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const fillCurrentLocation = async () => {
    setError('');
    setMessage('');
    try {
      const coords = await location.getLocation();
      setForm((current) => ({ ...current, ...coords }));
      setMessage('Current location added');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!canChooseMode) {
      setMode(userMode);
    }
  }, [canChooseMode, userMode]);

  useEffect(() => {
    setProfileExists(false);
    setMessage('');
    setError('');
  }, [mode]);

  const loadProfile = async ({ showMessage = true } = {}) => {
    setError('');
    if (showMessage) setMessage('');
    try {
      const data = mode === 'doctor' ? await profileApi.getDoctor() : await profileApi.getPatient();
      setForm((current) => ({ ...current, ...data }));
      setProfileExists(true);
      if (showMessage) setMessage('Profile loaded');
    } catch (err) {
      setProfileExists(false);
      if (showMessage && !String(err.message).toLowerCase().includes('not found')) {
        setError(err.message);
      }
    }
  };

  useEffect(() => {
    loadProfile({ showMessage: false });
  }, [mode]);

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const payload =
        mode === 'doctor'
          ? {
              specialization: form.specialization,
              experience_years: Number(form.experience_years || 0),
              bio: form.bio,
              city: form.city,
            }
          : {
              age: Number(form.age || 0),
              gender: form.gender,
              city: form.city,
              blood_group: form.blood_group,
              latitude: Number(form.latitude || 0),
              longitude: Number(form.longitude || 0),
            };

      const saveProfile =
        mode === 'doctor'
          ? profileExists
            ? profileApi.updateDoctor
            : profileApi.saveDoctor
          : profileExists
            ? profileApi.updatePatient
            : profileApi.savePatient;
      try {
        await saveProfile(payload);
      } catch (err) {
        if (!profileExists && String(err.message).toLowerCase().includes('already exists')) {
          const updateProfile = mode === 'doctor' ? profileApi.updateDoctor : profileApi.updatePatient;
          await updateProfile(payload);
        } else {
          throw err;
        }
      }
      setProfileExists(true);
      setMessage('Profile saved');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="panel">
      <div className="section-title inline-title">
        <div>
          <span className="eyebrow">Profile</span>
          <h2>{mode === 'doctor' ? 'Doctor profile' : 'Patient profile'}</h2>
        </div>
        {canChooseMode && (
          <div className="segmented compact">
            <button className={mode === 'patient' ? 'active' : ''} type="button" onClick={() => setMode('patient')}>
              Patient
            </button>
            <button className={mode === 'doctor' ? 'active' : ''} type="button" onClick={() => setMode('doctor')}>
              Doctor
            </button>
          </div>
        )}
      </div>

      <form className="form-grid" onSubmit={save}>
        {mode === 'doctor' ? (
          <>
            <FormField label="Specialization">
              <TextInput value={form.specialization || ''} onChange={(e) => setValue('specialization', e.target.value)} required />
            </FormField>
            <FormField label="Experience in years">
              <TextInput
                type="number"
                min="0"
                value={form.experience_years || ''}
                onChange={(e) => setValue('experience_years', e.target.value)}
                required
              />
            </FormField>
            <FormField label="City">
              <TextInput value={form.city || ''} onChange={(e) => setValue('city', e.target.value)} required />
            </FormField>
            <FormField label="Bio">
              <TextArea value={form.bio || ''} onChange={(e) => setValue('bio', e.target.value)} rows={4} />
            </FormField>
          </>
        ) : (
          <>
            <FormField label="Age">
              <TextInput type="number" min="1" value={form.age || ''} onChange={(e) => setValue('age', e.target.value)} required />
            </FormField>
            <FormField label="Gender">
              <SelectInput value={form.gender || 'OTHER'} onChange={(e) => setValue('gender', e.target.value)}>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </SelectInput>
            </FormField>
            <FormField label="City">
              <TextInput value={form.city || ''} onChange={(e) => setValue('city', e.target.value)} required />
            </FormField>
            <FormField label="Blood group">
              <TextInput value={form.blood_group || ''} onChange={(e) => setValue('blood_group', e.target.value)} placeholder="O+" />
            </FormField>
            <div className="button-row">
              <button className="secondary-button" type="button" onClick={fillCurrentLocation} disabled={location.loading}>
                <MapPin size={16} />
                {location.loading ? 'Fetching location...' : 'Use current location'}
              </button>
            </div>
            <FormField label="Latitude">
              <TextInput type="number" step="0.000001" value={form.latitude || ''} onChange={(e) => setValue('latitude', e.target.value)} required />
            </FormField>
            <FormField label="Longitude">
              <TextInput type="number" step="0.000001" value={form.longitude || ''} onChange={(e) => setValue('longitude', e.target.value)} required />
            </FormField>
          </>
        )}

        <ErrorBlock error={error || location.error} />
        <SuccessBlock message={message} />
        <div className="button-row">
          <button className="secondary-button" type="button" onClick={() => loadProfile()}>
            Load
          </button>
          <button className="primary-button">Save</button>
        </div>
      </form>
    </section>
  );
}
