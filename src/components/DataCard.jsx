import React from 'react';

export default function DataCard({ title, meta, children, actions }) {
  return (
    <article className="data-card">
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {meta && <p>{meta}</p>}
        </div>
        {actions && <div className="card-actions">{actions}</div>}
      </div>
      {children && <div className="card-body">{children}</div>}
    </article>
  );
}
