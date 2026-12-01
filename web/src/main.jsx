import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import Landing from './pages/Landing';
import Create from './pages/Create';
import Join from './pages/Join';
import Status from './pages/Status';
import Rate from './pages/Rate';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/create" element={<Create />} />
        <Route path="/s/:sessionId" element={<Join />} />
        <Route path="/s/:sessionId/result" element={<Status />} />
        <Route path="/s/:sessionId/rate" element={<Rate />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
