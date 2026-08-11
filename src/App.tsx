import React from 'react';

export default function App() {
  return (
    <div style={{ padding: 24, minHeight: '100vh', backgroundColor: '#f5f5f5' }}>
      <h1 style={{ color: '#333', marginBottom: 16 }}>GOLD Treasury System</h1>
      <p style={{ color: '#666', fontSize: 16 }}>Application loaded successfully. Ready for integration.</p>
      <div style={{ marginTop: 24, padding: 16, backgroundColor: '#fff', border: '1px solid #ddd', borderRadius: 8 }}>
        <h2 style={{ fontSize: 16, marginBottom: 12 }}>Next Steps:</h2>
        <ul style={{ marginLeft: 20 }}>
          <li>Configure login page</li>
          <li>Integrate with /api/auth/login endpoint</li>
          <li>Build out dashboard UI</li>
          <li>Connect to treasury routes</li>
        </ul>
      </div>
    </div>
  );
}

