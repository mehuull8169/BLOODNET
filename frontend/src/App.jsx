import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './ThemeContext';
import Navbar from './components/Navbar';
import Auth from './pages/Auth';
import Search from './pages/Search';
import SOS from './pages/SOS';
import Stock from './pages/Stock';
import Community from './pages/Community';
import Admin from './pages/Admin';

function isTokenValid(token) {
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (!payload.exp) return false;
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

function ProtectedRoute({ children, allowedRoles }) {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  if (!isTokenValid(token)) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role) && user.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function HomeRedirect() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  if (!isTokenValid(token)) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'blood_bank') return <Navigate to="/stock" replace />;
  return <Navigate to="/search" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col transition-colors duration-300">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<Auth />} />
              <Route path="/register" element={<Auth />} />

              {/* Citizen & Admin Routes */}
              <Route
                path="/search"
                element={
                  <ProtectedRoute allowedRoles={['citizen']}>
                    <Search />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/sos"
                element={
                  <ProtectedRoute allowedRoles={['citizen']}>
                    <SOS />
                  </ProtectedRoute>
                }
              />

              {/* Blood Bank & Admin Routes */}
              <Route
                path="/stock"
                element={
                  <ProtectedRoute allowedRoles={['blood_bank']}>
                    <Stock />
                  </ProtectedRoute>
                }
              />

              {/* Community & Donation Camps */}
              <Route
                path="/community"
                element={
                  <ProtectedRoute allowedRoles={['citizen', 'blood_bank']}>
                    <Community />
                  </ProtectedRoute>
                }
              />

              {/* Admin Master Oversight */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <Admin />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </ThemeProvider>
  );
}
