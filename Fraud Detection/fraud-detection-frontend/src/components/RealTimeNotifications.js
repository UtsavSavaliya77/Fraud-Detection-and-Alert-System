import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import { 
  FaBell, FaBellSlash, FaCheck, FaTimes, FaExclamationTriangle,
  FaInfoCircle, FaWifi
} from 'react-icons/fa';
import { API_BASE_URL } from '../services/api';

const RealTimeNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [settings, setSettings] = useState({
    soundEnabled: true,
    desktopNotifications: true,
    autoMarkRead: false
  });
  
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const pingIntervalRef = useRef(null);

  useEffect(() => {
    initializeWebSocket();
    return () => {
      cleanupWebSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Update unread count
    setUnreadCount(notifications.filter(n => !n.is_read).length);
  }, [notifications]);

  const initializeWebSocket = () => {
    try {
      // Create WebSocket connection
      const wsBase = (
        process.env.REACT_APP_WS_URL ||
        API_BASE_URL.replace(/^http/, 'ws')
      ).replace(/\/+$/, '');
      const wsUrl = `${wsBase}/ws/notifications/`;
      
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        setIsConnected(true);
        startPingInterval();
        
        // Request initial notifications
        sendWebSocketMessage({
          type: 'get_notifications'
        });
      };
      
      wsRef.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
      };
      
      wsRef.current.onclose = () => {
        console.log('WebSocket disconnected');
        setIsConnected(false);
        stopPingInterval();
        scheduleReconnect();
      };
      
      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setIsConnected(false);
      };
      
    } catch (error) {
      console.error('Error initializing WebSocket:', error);
      setIsConnected(false);
    }
  };

  const cleanupWebSocket = () => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
    }
  };

  const scheduleReconnect = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    reconnectTimeoutRef.current = setTimeout(() => {
      console.log('Attempting to reconnect...');
      initializeWebSocket();
    }, 5000); // Reconnect after 5 seconds
  };

  const startPingInterval = () => {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
    }
    
    pingIntervalRef.current = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendWebSocketMessage({ type: 'ping' });
      }
    }, 30000); // Ping every 30 seconds
  };

  const stopPingInterval = () => {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
  };

  const sendWebSocketMessage = (message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  };

  const handleWebSocketMessage = (data) => {
    switch (data.type) {
      case 'connection_established':
        console.log('WebSocket connection established');
        break;
        
      case 'notification':
        handleNewNotification(data.notification);
        break;
        
      case 'fraud_alert':
        handleFraudAlert(data.alert);
        break;
        
      case 'transaction_update':
        handleTransactionUpdate(data.transaction);
        break;
        
      case 'notifications_list':
        setNotifications(data.notifications);
        break;
        
      case 'pong':
        // Ping response received
        break;
        
      default:
        console.log('Unknown WebSocket message type:', data.type);
    }
  };

  const handleNewNotification = (notification) => {
    setNotifications(prev => [notification, ...prev.slice(0, 49)]); // Keep max 50 notifications
    
    // Show toast notification
    const toastType = notification.priority === 'critical' ? 'error' : 
                     notification.priority === 'high' ? 'warning' : 'info';
    
    toast[toastType](notification.message, {
      position: "top-right",
      autoClose: 5000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
    });
    
    // Play sound if enabled
    if (settings.soundEnabled) {
      playNotificationSound();
    }
    
    // Show desktop notification if enabled
    if (settings.desktopNotifications && 'Notification' in window) {
      showDesktopNotification(notification);
    }
  };

  const handleFraudAlert = (alert) => {
    const notification = {
      id: Date.now(),
      title: 'Fraud Alert',
      message: alert.message,
      type: 'fraud_alert',
      priority: 'critical',
      is_read: false,
      created_at: new Date().toISOString()
    };
    
    handleNewNotification(notification);
  };

  const handleTransactionUpdate = (transaction) => {
    const notification = {
      id: Date.now(),
      title: 'Transaction Update',
      message: `Transaction ${transaction.reference_id} status: ${transaction.status}`,
      type: 'transaction_update',
      priority: 'medium',
      is_read: false,
      created_at: new Date().toISOString()
    };
    
    handleNewNotification(notification);
  };

  const playNotificationSound = () => {
    try {
      const audio = new Audio('/notification-sound.mp3'); // Add a notification sound file
      audio.play().catch(e => console.log('Could not play notification sound:', e));
    } catch (error) {
      console.log('Error playing notification sound:', error);
    }
  };

  const showDesktopNotification = (notification) => {
    if (Notification.permission === 'granted') {
      new Notification(notification.title, {
        body: notification.message,
        icon: '/favicon.ico',
        badge: '/favicon.ico'
      });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          showDesktopNotification(notification);
        }
      });
    }
  };

  const markAsRead = (notificationId) => {
    sendWebSocketMessage({
      type: 'mark_read',
      notification_id: notificationId
    });
    
    setNotifications(prev => 
      prev.map(n => 
        n.id === notificationId ? { ...n, is_read: true } : n
      )
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev => 
      prev.map(n => ({ ...n, is_read: true }))
    );
  };

  const toggleNotifications = () => {
    setShowNotifications(!showNotifications);
  };

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case 'critical':
        return <FaExclamationTriangle className="text-danger" />;
      case 'high':
        return <FaExclamationTriangle className="text-warning" />;
      case 'medium':
        return <FaInfoCircle className="text-info" />;
      case 'low':
        return <FaInfoCircle className="text-muted" />;
      default:
        return <FaInfoCircle className="text-muted" />;
    }
  };

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'critical':
        return 'border-danger';
      case 'high':
        return 'border-warning';
      case 'medium':
        return 'border-info';
      case 'low':
        return 'border-muted';
      default:
        return 'border-muted';
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) { // Less than 1 minute
      return 'Just now';
    } else if (diff < 3600000) { // Less than 1 hour
      return `${Math.floor(diff / 60000)}m ago`;
    } else if (diff < 86400000) { // Less than 1 day
      return `${Math.floor(diff / 3600000)}h ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  return (
    <div className="real-time-notifications">
      {/* Notification Bell */}
      <div className="position-relative">
        <button
          className="btn btn-outline-primary position-relative"
          onClick={toggleNotifications}
        >
          {isConnected ? <FaBell /> : <FaBellSlash />}
          {unreadCount > 0 && (
            <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
        
        {/* Connection Status */}
        <div className="position-absolute top-100 start-0 mt-1">
          <small className={`d-flex align-items-center ${isConnected ? 'text-success' : 'text-danger'}`}>
            {isConnected ? <FaWifi /> : <FaTimes />}
            <span className="ms-1">{isConnected ? 'Connected' : 'Disconnected'}</span>
          </small>
        </div>
      </div>

      {/* Notifications Dropdown */}
      {showNotifications && (
        <div className="position-absolute top-100 start-0 mt-2 notification-dropdown">
          <div className="card" style={{ width: '400px', maxHeight: '500px' }}>
            <div className="card-header d-flex justify-content-between align-items-center">
              <h6 className="mb-0">Notifications</h6>
              <div>
                {unreadCount > 0 && (
                  <button
                    className="btn btn-sm btn-outline-primary me-2"
                    onClick={markAllAsRead}
                  >
                    Mark all read
                  </button>
                )}
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setShowNotifications(false)}
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            
            <div className="card-body p-0" style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {notifications.length === 0 ? (
                <div className="text-center p-4">
                  <FaBell className="text-muted mb-2" style={{ fontSize: '2rem' }} />
                  <p className="text-muted mb-0">No notifications</p>
                </div>
              ) : (
                <div className="list-group list-group-flush">
                  {notifications.map(notification => (
                    <div
                      key={notification.id}
                      className={`list-group-item list-group-item-action ${!notification.is_read ? 'fw-bold' : ''} ${getPriorityClass(notification.priority)}`}
                    >
                      <div className="d-flex justify-content-between align-items-start">
                        <div className="flex-grow-1">
                          <div className="d-flex align-items-center mb-1">
                            {getPriorityIcon(notification.priority)}
                            <span className="ms-2">{notification.title}</span>
                          </div>
                          <p className="mb-1 small">{notification.message}</p>
                          <small className="text-muted">{formatTime(notification.created_at)}</small>
                        </div>
                        
                        {!notification.is_read && (
                          <button
                            className="btn btn-sm btn-outline-success ms-2"
                            onClick={() => markAsRead(notification.id)}
                            title="Mark as read"
                          >
                            <FaCheck />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="card-footer">
              <div className="d-flex justify-content-between align-items-center">
                <small className="text-muted">
                  {unreadCount} unread
                </small>
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setShowNotifications(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal (can be expanded) */}
      <div className="position-absolute top-100 start-0 mt-2" style={{ display: 'none' }}>
        <div className="card">
          <div className="card-header">
            <h6 className="mb-0">Notification Settings</h6>
          </div>
          <div className="card-body">
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                id="soundEnabled"
                checked={settings.soundEnabled}
                onChange={(e) => setSettings({...settings, soundEnabled: e.target.checked})}
              />
              <label className="form-check-label" htmlFor="soundEnabled">
                Enable sound notifications
              </label>
            </div>
            
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                id="desktopNotifications"
                checked={settings.desktopNotifications}
                onChange={(e) => setSettings({...settings, desktopNotifications: e.target.checked})}
              />
              <label className="form-check-label" htmlFor="desktopNotifications">
                Enable desktop notifications
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RealTimeNotifications;
