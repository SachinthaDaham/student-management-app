import React from 'react';

export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="page-container">
      <h1>{title}</h1>
      <div className="glass-panel">
        <p>This module is currently connected to the {title.toLowerCase().replace(' ', '-')} microservice.</p>
        <p>UI components are being rapidly developed.</p>
      </div>
    </div>
  );
}
