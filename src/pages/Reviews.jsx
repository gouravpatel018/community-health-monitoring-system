import React from 'react';
import { useState } from 'react';
import { CalendarPlus, Star } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock, SuccessBlock } from '../components/AsyncState.jsx';
import { FormField, SelectInput, TextArea, TextInput } from '../components/FormField.jsx';
import { appointmentApi, doctorSocialApi, profileApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';

export default function Reviews() {
  const [doctor, setDoctor] = useState('');
  const [reviewDoctor, setReviewDoctor] = useState('');
  const [reviewSearch, setReviewSearch] = useState('');
  const [appointmentSlots, setAppointmentSlots] = useState({});
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const followed = useAsync(doctorSocialApi.followed, []);
  const eligible = useAsync(doctorSocialApi.eligibleForReview, []);
  const doctors = useAsync(() => profileApi.listDoctors({ specialization: reviewSearch }), [reviewSearch]);

  const doctorOptions = eligible.data || [];
  const selectedDoctor = doctorOptions.find((item) => String(item.user?.id || item.user || item.id) === String(doctor));

  const doctorUserId = (item) => item.doctor?.id || item.doctor || item.user?.id || item.user || item.id;

  const setAppointmentSlot = (doctorId, value) => {
    setAppointmentSlots((current) => ({ ...current, [doctorId]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setErrorMessage('');
    try {
      await doctorSocialApi.createReview({ doctor, rating: Number(rating), comment });
      setComment('');
      setDoctor('');
      eligible.reload();
      setMessage('Review submitted');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  const loadReviews = async () => {
      setReviewLoading(true);
      setErrorMessage('');
      try {
      setReviews(await doctorSocialApi.listReviews(reviewDoctor));
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setReviewLoading(false);
    }
  };

  const bookFollowedDoctor = async (item) => {
    setMessage('');
    setErrorMessage('');
    const doctorId = doctorUserId(item);
    const slot = appointmentSlots[doctorId];
    try {
      if (!slot) throw new Error('Select an appointment time first');
      await appointmentApi.create({ doctor: doctorId, scheduled_time: new Date(slot).toISOString() });
      setAppointmentSlot(doctorId, '');
      setMessage('Appointment request sent');
    } catch (err) {
      setErrorMessage(err.message);
    }
  };

  return (
    <section className="page-grid two-col">
      <div className="panel">
        <div className="section-title">
          <span className="eyebrow">Feedback</span>
          <h2>Review a doctor</h2>
        </div>
        <form className="form-grid" onSubmit={submit}>
          <FormField label="Doctor">
            <SelectInput value={doctor} onChange={(e) => setDoctor(e.target.value)} required disabled={!doctorOptions.length}>
              <option value="">{eligible.loading ? 'Loading doctors...' : 'Choose a completed consultancy'}</option>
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
          <FormField label="Rating">
            <SelectInput value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <FormField label="Comment">
            <TextArea rows={5} value={comment} onChange={(e) => setComment(e.target.value)} required />
          </FormField>
          <ErrorBlock error={errorMessage} />
          <ErrorBlock error={eligible.error} />
          <SuccessBlock message={message} />
          <div className="button-row">
            <button className="secondary-button" type="button" onClick={loadReviews} disabled={!doctor}>
              Load reviews
            </button>
            <button className="primary-button" disabled={!doctorOptions.length || !doctor}>
              Submit
            </button>
          </div>
        </form>
        {!eligible.loading && !doctorOptions.length && (
          <EmptyBlock label="No completed consultancies pending review. Accepted appointments appear here after the doctor marks them completed." />
        )}
      </div>

      <div className="stack">
        <div className="section-title">
          <span className="eyebrow">Reviews</span>
          <h2>Doctor reviews</h2>
        </div>
        <div className="form-grid">
          <FormField label="Search doctor">
            <TextInput value={reviewSearch} onChange={(e) => setReviewSearch(e.target.value)} placeholder="Search by specialization" />
          </FormField>
          <FormField label="Doctor">
            <SelectInput value={reviewDoctor} onChange={(e) => setReviewDoctor(e.target.value)} disabled={doctors.loading || !doctors.data?.length}>
              <option value="">{doctors.loading ? 'Loading doctors...' : 'Choose a doctor to load reviews'}</option>
              {(doctors.data || []).map((item) => {
                const doctorId = item.user?.id || item.user || item.id;
                return (
                  <option key={doctorId} value={doctorId}>
                    {item.user?.name || item.user?.email || 'Doctor'} - {item.specialization || 'General'} - {item.city || 'City not set'}
                  </option>
                );
              })}
            </SelectInput>
          </FormField>
          <button className="secondary-button" type="button" onClick={loadReviews} disabled={!reviewDoctor}>
            Load reviews
          </button>
        </div>
        <ErrorBlock error={doctors.error} />
        {reviewLoading ? (
          <LoadingBlock />
        ) : reviews.length ? (
          reviews.map((review) => (
            <DataCard key={review.id} title={review.patient?.name || review.patient || 'Patient'} meta={`${review.rating}/5`}>
              <p>{review.comment}</p>
            </DataCard>
          ))
        ) : (
          <EmptyBlock label={reviewDoctor ? 'No reviews for this doctor yet' : 'Choose a doctor to load reviews'} />
        )}

        <div className="section-title small-title">
          <span className="eyebrow">Following</span>
          <h2>Followed doctors</h2>
        </div>
        {followed.loading ? (
          <LoadingBlock />
        ) : followed.data?.length ? (
          followed.data.map((item) => (
            <DataCard key={item.id || item.doctor} title={item.doctor?.name || item.doctor || 'Doctor'}>
              <p>
                <Star size={15} /> Followed
              </p>
              <div className="form-grid">
                <FormField label="Appointment time">
                  <TextInput
                    type="datetime-local"
                    value={appointmentSlots[doctorUserId(item)] || ''}
                    onChange={(e) => setAppointmentSlot(doctorUserId(item), e.target.value)}
                  />
                </FormField>
                <button className="secondary-button" type="button" onClick={() => bookFollowedDoctor(item)}>
                  <CalendarPlus size={16} />
                  Request appointment
                </button>
              </div>
            </DataCard>
          ))
        ) : (
          <EmptyBlock label="No followed doctors yet" />
        )}
      </div>
    </section>
  );
}
