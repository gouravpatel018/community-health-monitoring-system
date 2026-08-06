import React from 'react';

export function LoadingBlock({ label = 'Loading data' }) {
  return <div className="state-block">{label}...</div>;
}

export function EmptyBlock({ label }) {
  return <div className="state-block muted">{label}</div>;
}

export function ErrorBlock({ error }) {
  if (!error) return null;
  return <div className="alert error">{error}</div>;
}

export function SuccessBlock({ message }) {
  if (!message) return null;
  return <div className="alert success">{message}</div>;
}
