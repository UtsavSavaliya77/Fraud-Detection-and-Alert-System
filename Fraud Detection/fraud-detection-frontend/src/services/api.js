export const API_BASE_URL = (
  process.env.REACT_APP_API_URL !== undefined
    ? process.env.REACT_APP_API_URL
    : process.env.NODE_ENV === 'production'
      ? ''
      : 'http://localhost:8000'
).replace(/\/+$/, '');

class ApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  async makeRequest(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const defaultOptions = {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const finalOptions = {
      ...defaultOptions,
      ...options,
      headers: {
        ...defaultOptions.headers,
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, finalOptions);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }
      
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication endpoints
  async register(userData) {
    return this.makeRequest('/api/register/', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(credentials) {
    return this.makeRequest('/api/login/', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async mfaVerify(userId, token) {
    return this.makeRequest('/api/mfa/verify/', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, token }),
    });
  }

  async logout() {
    return this.makeRequest('/api/logout/', {
      method: 'POST',
    });
  }

  async checkAuth() {
    try {
      const response = await this.makeRequest('/api/profile/');
      return response.success;
    } catch (error) {
      return false;
    }
  }

  // User profile and dashboard
  async getProfile() {
    return this.makeRequest('/api/profile/');
  }

  async getDashboard() {
    return this.makeRequest('/api/dashboard/');
  }

  // Fraud detection
  async detectFraud(transactionData) {
    return this.makeRequest('/api/detect-fraud/', {
      method: 'POST',
      body: JSON.stringify(transactionData),
    });
  }

  // Bank account management
  async addBankAccount(accountData) {
    return this.makeRequest('/api/add-bank-account/', {
      method: 'POST',
      body: JSON.stringify(accountData),
    });
  }

  async getAccountHolderDetails(accountData) {
    return this.makeRequest('/api/get-account-holder-details/', {
      method: 'POST',
      body: JSON.stringify(accountData),
    });
  }

  // Transaction management
  async makeTransaction(transactionData) {
    return this.makeRequest('/api/make-transaction/', {
      method: 'POST',
      body: JSON.stringify(transactionData),
    });
  }

  async getTransactionHistory(page = 1, perPage = 20, status = '', search = '') {
    const params = new URLSearchParams({
      page: page.toString(),
      per_page: perPage.toString(),
      ...(status && status !== 'all' ? { status } : {}),
      ...(search && { search }),
    });
    return this.makeRequest(`/api/transaction-history/?${params.toString()}`);
  }

  async createSampleTransactions() {
    return this.makeRequest('/api/create-sample-transactions/', {
      method: 'POST',
    });
  }

  // Transaction detector app endpoints
  async makeTransactionDetector(transactionData) {
    return this.makeRequest('/transaction_detector/api/make-transaction/', {
      method: 'POST',
      body: JSON.stringify(transactionData),
    });
  }

  async getTransactionHistoryDetector(page = 1, perPage = 20) {
    return this.makeRequest(`/transaction_detector/api/transaction-history/?page=${page}&per_page=${perPage}`);
  }

  // Notifications
  async getNotifications() {
    return this.makeRequest('/api/notifications/');
  }

  async markNotificationAsRead(notificationId) {
    return this.makeRequest(`/api/notifications/${notificationId}/mark-read/`, {
      method: 'POST',
    });
  }

  async markAllNotificationsAsRead() {
    return this.makeRequest('/api/notifications/mark-all-read/', {
      method: 'POST',
    });
  }

  async testNotification(type = 'test') {
    return this.makeRequest('/api/test-notification/', {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  }

  // MFA (Multi-Factor Authentication)
  async getMFAStatus() {
    return this.makeRequest('/api/mfa/status/');
  }

  async setupMFA() {
    return this.makeRequest('/api/mfa/setup/', {
      method: 'POST',
    });
  }

  async verifyMFASetup(token) {
    return this.makeRequest('/api/mfa/verify-setup/', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  async disableMFA() {
    return this.makeRequest('/api/mfa/disable/', {
      method: 'POST',
    });
  }

  async regenerateBackupCodes() {
    return this.makeRequest('/api/mfa/regenerate-backup-codes/', {
      method: 'POST',
    });
  }

  // Reports
  async generateTransactionReport(format = 'excel', startDate = null, endDate = null) {
    const params = new URLSearchParams({
      format,
      ...(startDate && { start_date: startDate }),
      ...(endDate && { end_date: endDate }),
    });
    return this.makeRequest(`/api/reports/transaction/?${params}`);
  }

  async generateUserActivityReport(format = 'excel', startDate = null, endDate = null) {
    const params = new URLSearchParams({
      format,
      ...(startDate && { start_date: startDate }),
      ...(endDate && { end_date: endDate }),
    });
    return this.makeRequest(`/api/reports/user-activity/?${params}`);
  }

  // Admin endpoints
  async getAdminDashboard(days = 30) {
    return this.makeRequest(`/api/admin/dashboard/?days=${days}`);
  }

  async getAdminUsers(search = '', status = '', page = 1, perPage = 20) {
    const params = new URLSearchParams({
      search,
      status,
      page: page.toString(),
      per_page: perPage.toString(),
    });
    return this.makeRequest(`/api/admin/users/?${params}`);
  }

  async getAdminTransactions(search = '', userId = '', fraudStatus = '', riskMin = '', riskMax = '', dateFrom = '', dateTo = '', page = 1, perPage = 20) {
    const params = new URLSearchParams({
      search,
      user_id: userId,
      fraud_status: fraudStatus,
      risk_min: riskMin,
      risk_max: riskMax,
      date_from: dateFrom,
      date_to: dateTo,
      page: page.toString(),
      per_page: perPage.toString(),
    });
    return this.makeRequest(`/api/admin/transactions/?${params}`);
  }

  async manualFraudReview(transactionId, isFraudulent, adminNotes = '') {
    return this.makeRequest('/api/admin/manual-fraud-review/', {
      method: 'POST',
      body: JSON.stringify({
        transaction_id: transactionId,
        is_fraudulent: isFraudulent,
        admin_notes: adminNotes,
      }),
    });
  }

  async getAdminNotifications(page = 1, perPage = 20, type = '') {
    const params = new URLSearchParams({
      page: page.toString(),
      per_page: perPage.toString(),
      type,
    });
    return this.makeRequest(`/api/admin/notifications/?${params}`);
  }

  async exportAdminReport(type = 'fraud_analysis', format = 'excel', startDate = '', endDate = '', userId = '') {
    const params = new URLSearchParams({
      type,
      format,
      start_date: startDate,
      end_date: endDate,
      user_id: userId,
    });
    
    const url = `${this.baseURL}/api/admin/export-report/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Export request failed:', error);
      throw error;
    }
  }

  // Report Download APIs
  async downloadTransactionReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      include_charts: filters.includeCharts,
      include_summary: filters.includeSummary,
      user_id: filters.userId,
      _ts: Date.now().toString(),
    });
    
    const url = `${this.baseURL}/api/reports/transaction/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
        cache: 'no-store',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Transaction report download failed:', error);
      throw error;
    }
  }

  async downloadFraudAnalysisReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      include_charts: filters.includeCharts,
      include_summary: filters.includeSummary,
      _ts: Date.now().toString(),
    });
    
    const url = `${this.baseURL}/api/reports/fraud-analysis/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
        cache: 'no-store',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Fraud analysis report download failed:', error);
      throw error;
    }
  }

  async downloadUserActivityReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      include_charts: filters.includeCharts,
      include_summary: filters.includeSummary,
      user_id: filters.userId,
      _ts: Date.now().toString(),
    });
    
    const url = `${this.baseURL}/api/reports/user-activity/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
        cache: 'no-store',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('User activity report download failed:', error);
      throw error;
    }
  }

  async downloadAuditLogReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      action: filters.action,
      severity: filters.severity,
      user: filters.user,
      selected_logs: filters.selectedLogs ? filters.selectedLogs.join(',') : '',
      _ts: Date.now().toString(),
    });
    
    const url = `${this.baseURL}/api/reports/audit-log/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
        cache: 'no-store',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Audit log report download failed:', error);
      throw error;
    }
  }

  // Audit Log APIs
  async getAuditLogs(filters = {}) {
    const params = new URLSearchParams({
      search: filters.search || '',
      action: filters.action || '',
      severity: filters.severity || '',
      user: filters.user || '',
      start_date: filters.startDate || '',
      end_date: filters.endDate || '',
      page: filters.page || 1,
      per_page: filters.perPage || 20,
    });
    
    return this.makeRequest(`/api/audit-logs/?${params}`);
  }

  async getAdminAuditLogs(filters = {}) {
    const params = new URLSearchParams({
      search: filters.search || '',
      action: filters.action || '',
      severity: filters.severity || '',
      user: filters.user || '',
      start_date: filters.startDate || '',
      end_date: filters.endDate || '',
      page: filters.page || 1,
      per_page: filters.perPage || 20,
    });
    
    return this.makeRequest(`/api/admin/audit-logs/?${params}`);
  }

  async exportAuditLogReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      action: filters.action,
      severity: filters.severity,
      user: filters.user,
      selected_logs: filters.selectedLogs ? filters.selectedLogs.join(',') : '',
    });
    
    const url = `${this.baseURL}/api/reports/audit-log/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Audit log export failed:', error);
      throw error;
    }
  }

  async exportAdminAuditLogReport(filters) {
    const params = new URLSearchParams({
      format: filters.format,
      start_date: filters.startDate,
      end_date: filters.endDate,
      action: filters.action,
      severity: filters.severity,
      user: filters.user,
      selected_logs: filters.selectedLogs ? filters.selectedLogs.join(',') : '',
    });
    
    const url = `${this.baseURL}/api/admin/reports/audit-log/?${params}`;
    
    try {
      const response = await fetch(url, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response;
    } catch (error) {
      console.error('Admin audit log export failed:', error);
      throw error;
    }
  }

  // Performance Monitoring APIs
  async getPerformanceMetrics() {
    return this.makeRequest('/api/performance/metrics/');
  }

  async getPerformanceHistory(metricName, hours = 24) {
    const params = new URLSearchParams({
      metric_name: metricName,
      hours: hours,
    });
    
    return this.makeRequest(`/api/performance/history/?${params}`);
  }

  async getPerformanceSummary() {
    return this.makeRequest('/api/performance/summary/');
  }

  async getCacheStats() {
    return this.makeRequest('/api/performance/cache-stats/');
  }

  async clearCache(cacheType = 'all') {
    return this.makeRequest('/api/performance/clear-cache/', {
      method: 'POST',
      body: JSON.stringify({ cache_type: cacheType }),
    });
  }

  // User management
  async updateProfile(profileData) {
    return this.makeRequest('/api/profile/update/', {
      method: 'POST',
      body: JSON.stringify(profileData),
    });
  }

  async changePassword(passwordData) {
    return this.makeRequest('/api/change-password/', {
      method: 'POST',
      body: JSON.stringify(passwordData),
    });
  }

  async updateUserProfile(profileData) {
    return this.makeRequest('/api/profile/update/', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async updateNotificationSettings(settings) {
    return this.makeRequest('/api/profile/notification-settings/', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  // Utility endpoints
  async getPredictEndpoint() {
    return this.makeRequest('/predict/');
  }

  async testConnection() {
    return this.makeRequest('/api/test-connection/');
  }

  async simpleTest() {
    return this.makeRequest('/api/simple-test/');
  }

  // Advanced ML endpoints
  async trainMLModel() {
    return this.makeRequest('/api/ml/train/');
  }

  async setupABTest(data) {
    return this.makeRequest('/api/ml/ab-test/setup/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getABTestResults() {
    return this.makeRequest('/api/ml/ab-test/results/');
  }

  async getMLPerformance(modelName = null) {
    const url = modelName 
      ? `/api/ml/performance/?model_name=${modelName}`
      : '/api/ml/performance/';
    return this.makeRequest(url);
  }

  async generateMLReport() {
    return this.makeRequest('/api/ml/report/');
  }

  // SMS endpoints
  async testSMSService() {
    return this.makeRequest('/api/sms/test/');
  }

  async sendTestSMS(data) {
    return this.makeRequest('/api/sms/send-test/', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Real-time endpoints
  async getRealTimeStats() {
    return this.makeRequest('/api/realtime/stats/');
  }

  // Error handling utility
  handleError(error) {
    console.error('API Error:', error);
    if (error.message.includes('401')) {
      // Handle unauthorized access
      window.location.href = '/login';
    }
    throw error;
  }
}

// Create and export a singleton instance
const apiService = new ApiService();
export default apiService;
