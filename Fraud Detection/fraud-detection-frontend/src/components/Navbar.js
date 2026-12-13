import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FaShieldAlt, FaHome, FaSearch, FaChartLine, FaHistory, FaUser, 
  FaSignOutAlt, FaSignInAlt, FaUserPlus, FaDownload, FaClipboardList, 
  FaTachometerAlt, FaCog, FaUsers, FaBrain, FaSms, FaBell
} from 'react-icons/fa';

const Navbar = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => {
    return location.pathname === path;
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark py-4">
      <div className="container">
        <Link className="navbar-brand" to="/">
          <FaShieldAlt className="me-2" />
          Fraud Detection
        </Link>
        
        <button 
          className="navbar-toggler" 
          type="button" 
          data-bs-toggle="collapse" 
          data-bs-target="#navbarNav"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        
        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav ms-auto">
            <li className="nav-item">
              <Link 
                className={`nav-link ${isActive('/') ? 'active' : ''}`} 
                to="/"
              >
                <FaHome className="me-1" />
                Home
              </Link>
            </li>
            
            {isAuthenticated && (
              <>
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/detect') ? 'active' : ''}`} 
                    to="/detect"
                  >
                    <FaSearch className="me-1" />
                    Detect Fraud
                  </Link>
                </li>
                
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/dashboard') ? 'active' : ''}`} 
                    to="/dashboard"
                  >
                    <FaChartLine className="me-1" />
                    Dashboard
                  </Link>
                </li>
                
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/transaction-history') ? 'active' : ''}`} 
                    to="/transaction-history"
                  >
                    <FaHistory className="me-2" />
                    Transaction History
                  </Link>
                </li>
                
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/reports') ? 'active' : ''}`} 
                    to="/reports"
                  >
                    <FaDownload className="me-1" />
                    Reports
                  </Link>
                </li>
                
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/user-audit-logs') ? 'active' : ''}`} 
                    to="/user-audit-logs"
                  >
                    <FaClipboardList className="me-1" />
                    Activity Log
                  </Link>
                </li>
              </>
            )}
            
            {isAuthenticated && user?.is_staff && (
              <>
                <li className="nav-item dropdown">
                  <button 
                    className="nav-link dropdown-toggle btn btn-link" 
                    type="button" 
                    data-bs-toggle="dropdown"
                    style={{ background: 'none', border: 'none', color: 'rgba(255, 255, 255, 0.8)' }}
                  >
                    <FaCog className="me-1" />
                    Admin
                  </button>
                  <ul className="dropdown-menu">
                    <li>
                      <Link className="dropdown-item" to="/admin">
                        <FaUsers className="me-2" />
                        User Management
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/performance">
                        <FaTachometerAlt className="me-2" />
                        Performance Monitor
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/audit-logs">
                        <FaClipboardList className="me-2" />
                        System Audit Logs
                      </Link>
                    </li>
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                      <Link className="dropdown-item" to="/advanced-ml">
                        <FaBrain className="me-2" />
                        Advanced ML
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/sms-management">
                        <FaSms className="me-2" />
                        SMS Management
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/real-time">
                        <FaBell className="me-2" />
                        Real-time Notifications
                      </Link>
                    </li>
                    <li>
                      <Link className="dropdown-item" to="/advanced-features">
                        <FaBrain className="me-2" />
                        Advanced Features
                      </Link>
                    </li>
                  </ul>
                </li>
              </>
            )}
            
            {isAuthenticated ? (
              <>
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/profile') ? 'active' : ''}`} 
                    to="/profile"
                  >
                    <FaUser className="me-1" />
                    {user?.username || 'Profile'}
                  </Link>
                </li>
                
                <li className="nav-item">
                  <button 
                    className="nav-link btn btn-link" 
                    onClick={handleLogout}
                    style={{ background: 'none', border: 'none', color: 'rgba(255, 255, 255, 0.8)' }}
                  >
                    <FaSignOutAlt className="me-1" />
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <>
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/login') ? 'active' : ''}`} 
                    to="/login"
                  >
                    <FaSignInAlt className="me-1" />
                    Login
                  </Link>
                </li>
                
                <li className="nav-item">
                  <Link 
                    className={`nav-link ${location.pathname.includes('/register') ? 'active' : ''}`} 
                    to="/register"
                  >
                    <FaUserPlus className="me-1" />
                    Register
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
