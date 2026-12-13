import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaBell, FaExclamationTriangle, FaCheckCircle, 
  FaInfoCircle, FaTimes, FaEye, FaEyeSlash,
  FaShieldAlt, FaUserShield, FaCreditCard
} from 'react-icons/fa';
import apiService from '../services/api';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchNotifications();
    // Set up real-time updates (polling every 30 seconds)
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchNotifications = async () => {
    try {
      const response = await apiService.getNotifications();
      if (response.success) {
        setNotifications(response.notifications);
        setUnreadCount(response.unread_count);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      const response = await apiService.markNotificationAsRead(notificationId);
      if (response.success) {
        setNotifications(prev => 
          prev.map(notif => 
            notif.id === notificationId 
              ? { ...notif, is_read: true, read_at: new Date().toISOString() }
              : notif
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
        toast.success('Notification marked as read');
      }
    } catch (error) {
      toast.error('Failed to mark notification as read');
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await apiService.markAllNotificationsAsRead();
      if (response.success) {
        setNotifications(prev => 
          prev.map(notif => ({ ...notif, is_read: true }))
        );
        setUnreadCount(0);
        toast.success('All notifications marked as read');
      }
    } catch (error) {
      toast.error('Failed to mark all notifications as read');
    }
  };

  const getNotificationIcon = (type, priority) => {
    const iconClass = `text-${priority === 'critical' ? 'danger' : priority === 'high' ? 'warning' : 'info'}`;
    
    switch (type) {
      case 'fraud_alert':
        return <FaExclamationTriangle className={iconClass} />;
      case 'login_alert':
        return <FaUserShield className={iconClass} />;
      case 'transaction_alert':
        return <FaCreditCard className={iconClass} />;
      case 'system_alert':
        return <FaShieldAlt className={iconClass} />;
      default:
        return <FaInfoCircle className={iconClass} />;
    }
  };

  const getPriorityBadge = (priority) => {
    const badgeClass = {
      'critical': 'badge-danger',
      'high': 'badge-warning',
      'medium': 'badge-info',
      'low': 'badge-success'
    }[priority] || 'badge-secondary';

    return (
      <span className={`badge ${badgeClass} me-2`}>
        {priority.toUpperCase()}
      </span>
    );
  };

  const filteredNotifications = notifications.filter(notif => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !notif.is_read;
    return notif.notification_type === filter;
  });

  const displayedNotifications = showAll ? filteredNotifications : filteredNotifications.slice(0, 5);

  if (loading) {
    return (
      <div className="notifications-container">
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="notifications-container">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex align-items-center">
          <FaBell className="me-2" />
          <h5 className="mb-0">Notifications</h5>
          {unreadCount > 0 && (
            <span className="badge bg-danger ms-2">{unreadCount}</span>
          )}
        </div>
        <div className="d-flex gap-2">
          <select 
            className="form-select form-select-sm" 
            value={filter} 
            onChange={(e) => setFilter(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="all">All</option>
            <option value="unread">Unread</option>
            <option value="fraud_alert">Fraud Alerts</option>
            <option value="login_alert">Login Alerts</option>
            <option value="transaction_alert">Transaction Alerts</option>
            <option value="system_alert">System Alerts</option>
          </select>
          {unreadCount > 0 && (
            <button 
              className="btn btn-sm btn-outline-primary"
              onClick={markAllAsRead}
            >
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {/* Notifications List */}
      {displayedNotifications.length === 0 ? (
        <div className="text-center py-4">
          <FaBell className="text-muted fa-2x mb-3" />
          <p className="text-muted">No notifications found</p>
        </div>
      ) : (
        <div className="notifications-list">
          {displayedNotifications.map(notification => (
            <div 
              key={notification.id} 
              className={`notification-item card mb-2 ${!notification.is_read ? 'border-warning' : ''}`}
            >
              <div className="card-body p-3">
                <div className="d-flex justify-content-between align-items-start">
                  <div className="d-flex align-items-start flex-grow-1">
                    <div className="me-3 mt-1">
                      {getNotificationIcon(notification.notification_type, notification.priority)}
                    </div>
                    <div className="flex-grow-1">
                      <div className="d-flex align-items-center mb-1">
                        <h6 className="mb-0 me-2">{notification.title}</h6>
                        {getPriorityBadge(notification.priority)}
                        {!notification.is_read && (
                          <span className="badge bg-warning">New</span>
                        )}
                      </div>
                      <p className="text-muted mb-2">{notification.message}</p>
                      <div className="d-flex align-items-center text-muted small">
                        <span>{new Date(notification.created_at).toLocaleString()}</span>
                        {notification.read_at && (
                          <span className="ms-3">
                            Read: {new Date(notification.read_at).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="d-flex gap-1">
                    {!notification.is_read && (
                      <button
                        className="btn btn-sm btn-outline-success"
                        onClick={() => markAsRead(notification.id)}
                        title="Mark as read"
                      >
                        <FaEye />
                      </button>
                    )}
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => markAsRead(notification.id)}
                      title={notification.is_read ? "Mark as unread" : "Mark as read"}
                    >
                      {notification.is_read ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Show More/Less Button */}
      {filteredNotifications.length > 5 && (
        <div className="text-center mt-3">
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? 'Show Less' : `Show All (${filteredNotifications.length})`}
          </button>
        </div>
      )}

      {/* Notification Settings */}
      <div className="mt-4">
        <h6>Notification Settings</h6>
        <div className="row">
          <div className="col-md-6">
            <div className="form-check">
              <input className="form-check-input" type="checkbox" id="emailNotifications" defaultChecked />
              <label className="form-check-label" htmlFor="emailNotifications">
                Email Notifications
              </label>
            </div>
          </div>
          <div className="col-md-6">
            <div className="form-check">
              <input className="form-check-input" type="checkbox" id="smsNotifications" />
              <label className="form-check-label" htmlFor="smsNotifications">
                SMS Notifications
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Notifications;
