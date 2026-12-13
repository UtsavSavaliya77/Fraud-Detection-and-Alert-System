import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import apiService from '../services/api';


const TestTransaction = () => {
  const { isAuthenticated, user } = useAuth();
  const [testResults, setTestResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const addResult = (step, success, message, data = null) => {
    setTestResults(prev => [...prev, {
      step,
      success,
      message,
      data,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const runTest = async () => {
    setLoading(true);
    setTestResults([]);

    try {
      // Step 1: Check authentication
      addResult('Authentication Check', isAuthenticated, 
        isAuthenticated ? `User is authenticated: ${user?.username}` : 'User is not authenticated');
      
      if (!isAuthenticated) {
        addResult('Test Failed', false, 'Cannot proceed without authentication');
        return;
      }

      // Step 2: Test transaction creation
      addResult('Creating Transaction', true, 'Attempting to create a test transaction...');
      
      const transactionData = {
        receiver_account_number: '9999999999',
        receiver_bank_name: 'Test Bank',
        receiver_ifsc_code: 'TEST0009999',
        amount: 100,
        remarks: 'Test transaction from frontend'
      };

      const createResponse = await apiService.makeTransaction(transactionData);
      
      if (createResponse.success) {
        addResult('Transaction Creation', true, 'Transaction created successfully', createResponse.transaction);
      } else {
        addResult('Transaction Creation', false, `Failed to create transaction: ${createResponse.error}`);
        return;
      }

      // Step 3: Test transaction history
      addResult('Fetching History', true, 'Attempting to fetch transaction history...');
      
      const historyResponse = await apiService.getTransactionHistory(1, 20, '');
      
      if (historyResponse.success) {
        addResult('Transaction History', true, 
          `Found ${historyResponse.transactions.length} transactions`, 
          historyResponse.transactions);
      } else {
        addResult('Transaction History', false, `Failed to fetch history: ${historyResponse.error}`);
      }

    } catch (error) {
      addResult('Test Error', false, `Unexpected error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const clearResults = () => {
    setTestResults([]);
  };

  return (
    <div className="container py-5">
      <div className="row">
        <div className="col-12">
          <h1 className="mb-4">Transaction Flow Test</h1>
          
          <div className="card mb-4">
            <div className="card-header">
              <h5>Authentication Status</h5>
            </div>
            <div className="card-body">
              <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
              <p><strong>User:</strong> {user?.username || 'None'}</p>
            </div>
          </div>

          <div className="card mb-4">
            <div className="card-header">
              <h5>Test Controls</h5>
            </div>
            <div className="card-body">
              <button 
                className="btn btn-primary me-2" 
                onClick={runTest}
                disabled={loading}
              >
                {loading ? 'Running Test...' : 'Run Transaction Test'}
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={clearResults}
              >
                Clear Results
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h5>Test Results</h5>
            </div>
            <div className="card-body">
              {testResults.length === 0 ? (
                <p className="text-muted">No test results yet. Click "Run Transaction Test" to start.</p>
              ) : (
                <div className="list-group">
                  {testResults.map((result, index) => (
                    <div key={index} className={`list-group-item ${result.success ? 'list-group-item-success' : 'list-group-item-danger'}`}>
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <h6 className="mb-1">{result.step}</h6>
                          <p className="mb-1">{result.message}</p>
                          {result.data && (
                            <small className="text-muted">
                              <pre>{JSON.stringify(result.data, null, 2)}</pre>
                            </small>
                          )}
                        </div>
                        <small className="text-muted">{result.timestamp}</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestTransaction;
