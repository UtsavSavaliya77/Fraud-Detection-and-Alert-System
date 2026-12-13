import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'leaflet/dist/leaflet.css';
import AOS from 'aos';
import 'aos/dist/aos.css';
import './dark-theme.css';

// Components
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import DetectFraud from './pages/DetectFraud';
import Result from './pages/Result';
import Profile from './pages/Profile';
import TransactionHistory from './pages/TransactionHistory';
import MakeTransaction from './pages/MakeTransaction';
import BankAccountForm from './pages/BankAccountForm';
import AdminDashboard from './pages/AdminDashboard';
import Reports from './pages/Reports';
import TestTransaction from './pages/TestTransaction';
import AdvancedFraudFeatures from './pages/AdvancedFraudFeatures';

// New Components for Enhanced Features
import PerformanceDashboard from './components/PerformanceDashboard';
import AuditLogViewer from './components/AuditLogViewer';
import AdvancedMLDashboard from './components/AdvancedMLDashboard';
import SMSManagement from './components/SMSManagement';
import RealTimeNotifications from './components/RealTimeNotifications';

// Context
import { AuthProvider, useAuth } from './context/AuthContext';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
};

// Admin Protected Route Component
const AdminRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  return isAuthenticated && user?.is_staff ? children : <Navigate to="/dashboard" />;
};

// Main App Component
const AppContent = () => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize AOS
    AOS.init({
      duration: 800,
      once: true
    });

    // Simulate page loading
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  }, []);

  if (loading) {
    return (
      <div className="page-loader">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <Navbar />
        <main className="container py-4">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
            <Route path="/detect" element={
              <ProtectedRoute>
                <DetectFraud />
              </ProtectedRoute>
            } />
            <Route path="/result" element={
              <ProtectedRoute>
                <Result />
              </ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            } />
            <Route path="/transaction-history" element={
              <ProtectedRoute>
                <TransactionHistory />
              </ProtectedRoute>
            } />
            <Route path="/make-transaction" element={
              <ProtectedRoute>
                <MakeTransaction />
              </ProtectedRoute>
            } />
            <Route path="/bank-account" element={
              <ProtectedRoute>
                <BankAccountForm />
              </ProtectedRoute>
            } />
            <Route path="/admin" element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            } />
            <Route path="/performance" element={
              <AdminRoute>
                <PerformanceDashboard />
              </AdminRoute>
            } />
            <Route path="/audit-logs" element={
              <AdminRoute>
                <AuditLogViewer isAdmin={true} />
              </AdminRoute>
            } />
            <Route path="/reports" element={
              <ProtectedRoute>
                <Reports />
              </ProtectedRoute>
            } />
            <Route path="/user-audit-logs" element={
              <ProtectedRoute>
                <AuditLogViewer isAdmin={false} />
              </ProtectedRoute>
            } />
            <Route path="/advanced-ml" element={
              <AdminRoute>
                <AdvancedMLDashboard />
              </AdminRoute>
            } />
            <Route path="/sms-management" element={
              <AdminRoute>
                <SMSManagement />
              </AdminRoute>
            } />
            <Route path="/real-time" element={
              <ProtectedRoute>
                <RealTimeNotifications />
              </ProtectedRoute>
            } />
                    <Route path="/test-transaction" element={
          <ProtectedRoute>
            <TestTransaction />
          </ProtectedRoute>
        } />
        <Route path="/advanced-features" element={
          <ProtectedRoute>
            <AdvancedFraudFeatures />
          </ProtectedRoute>
        } />
          </Routes>
        </main>
        <Footer />
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop={false}
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
        />
      </div>
    </Router>
  );
};

// Root App Component with Auth Provider
const App = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
