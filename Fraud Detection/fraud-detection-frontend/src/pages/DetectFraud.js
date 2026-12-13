import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { 
  FaSearch, FaMapMarkerAlt,
  FaLightbulb, FaSpinner
} from 'react-icons/fa';
import apiService from '../services/api';
import { useAuth } from '../context/AuthContext';

// Map click handler component
const MapClickHandler = ({ onLocationSelect }) => {
  useMapEvents({
    click: (e) => {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

// Reverse geocoding service
const reverseGeocode = async (lat, lng) => {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&zoom=10`,
      {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'FraudDetectionApp/1.0'
        }
      }
    );
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(data.error);
    }
    
    const address = data.address;
    return {
      zip_code: address.postcode || '',
      state: address.state || address.province || '',
      city_pop: address.city || address.town || address.village || '',
      city_name: address.city || address.town || address.village || '',
      country: address.country || ''
    };
  } catch (error) {
    console.error('Reverse geocoding failed:', error);
    return null;
  }
};

const DetectFraud = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    cc_num: '',
    merchant: '',
    category: '',
    amount: '',
    zip_code: '',
    state: '',
    city_pop: '',
    lat: '',
    long: '',
    receiver_account_number: '',
    receiver_bank_name: '',
    receiver_ifsc_code: '',
    remarks: '',
  });
  const [loading, setLoading] = useState(false);
  const [geocodingLoading, setGeocodingLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState('None');
  const [bankAccounts, setBankAccounts] = useState([]);
  const [locationDetails, setLocationDetails] = useState(null);

  useEffect(() => {
    // Fetch user's bank accounts from user object (from AuthContext)
    if (user && user.bank_accounts) {
      setBankAccounts(user.bank_accounts);
    } else {
      // If no bank accounts in user object, try to fetch them
      const fetchBankAccounts = async () => {
        try {
          const response = await apiService.getProfile();
          if (response.success && response.user && response.user.bank_accounts) {
            setBankAccounts(response.user.bank_accounts);
          } else {
            console.log('No bank accounts found for user');
            toast.warn('No bank accounts found. Please add a bank account first.');
          }
        } catch (error) {
          console.error('Error fetching bank accounts:', error);
        }
      };
      fetchBankAccounts();
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleLocationSelect = async (lat, lng) => {
    setGeocodingLoading(true);
    setFormData({
      ...formData,
      lat: lat.toFixed(6),
      long: lng.toFixed(6)
    });
    setSelectedLocation(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    
    try {
      // Get location details from coordinates
      const locationData = await reverseGeocode(lat, lng);
      if (locationData) {
        setLocationDetails(locationData);
        setFormData(prev => ({
          ...prev,
          lat: lat.toFixed(6),
          long: lng.toFixed(6),
          zip_code: locationData.zip_code,
          state: locationData.state,
          city_pop: locationData.city_pop || 'Unknown'
        }));
        toast.success(`Location set: ${locationData.city_name}, ${locationData.state}`);
      } else {
        toast.warn('Could not retrieve location details. Please fill manually.');
      }
    } catch (error) {
      console.error('Error getting location details:', error);
      toast.error('Failed to get location details. Please fill manually.');
    } finally {
      setGeocodingLoading(false);
    }
  };

  const fillTestData = () => {
    setFormData({
      cc_num: '1234567890123456',
      merchant: 'Test Merchant',
      category: 'shopping_net',
      amount: '150.00',
      zip_code: '10001',
      state: 'NY',
      city_pop: 'New York',
      lat: '40.7128',
      long: '-74.0060',
      receiver_account_number: '1234567890123456',
      receiver_bank_name: 'Test Bank',
      receiver_ifsc_code: 'TEST1234567',
      remarks: 'Test remarks',
    });
    setSelectedLocation('40.712800, -74.006000');
    setLocationDetails({
      zip_code: '10001',
      state: 'NY',
      city_pop: 'New York',
      city_name: 'New York',
      country: 'United States'
    });
    toast.info('Test data filled! You can now submit the form.');
  };

  const validateForm = () => {
    const requiredFields = ['cc_num', 'merchant', 'category', 'amount', 'receiver_account_number', 'receiver_bank_name', 'receiver_ifsc_code'];
    const missingFields = requiredFields.filter(field => !formData[field]);
    if (missingFields.length > 0) {
      toast.error(`Please fill in all required fields: ${missingFields.join(', ')}`);
      return false;
    }
    if (parseFloat(formData.amount) <= 0) {
      toast.error('Amount must be greater than 0');
      return false;
    }
    if (!formData.lat || !formData.long) {
      toast.error('Please select a location on the map');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) {
      return;
    }
    setLoading(true);
    try {
      // Prepare payload with all required fields
      const payload = { 
        ...formData,
        // Ensure numeric fields are properly formatted
        amount: parseFloat(formData.amount),
        lat: parseFloat(formData.lat),
        long: parseFloat(formData.long)
      };
      
      const response = await apiService.detectFraud(payload);
      if (response.success && response.result) {
        localStorage.setItem('fraudResult', JSON.stringify(response.result));
        toast.success('Fraud detection completed successfully!');
        
        // Auto-add to transaction history with fraud detection results
        console.log('Bank accounts:', bankAccounts);
        if (bankAccounts.length > 0) {
          const senderAccount = bankAccounts.find(acc => acc.is_primary) || bankAccounts[0];
          console.log('Selected sender account:', senderAccount);
          
          const txData = {
            sender_account_id: senderAccount.id,
            receiver_account_number: formData.receiver_account_number,
            receiver_bank_name: formData.receiver_bank_name,
            receiver_ifsc_code: formData.receiver_ifsc_code,
            amount: formData.amount,
            remarks: formData.remarks || `Fraud detection: ${response.result.risk_level} risk (${response.result.fraud_probability}%)`,
            // Include fraud detection results
            fraud_detection_results: {
              is_fraud: response.result.is_fraud,
              fraud_probability: response.result.fraud_probability,
              risk_level: response.result.risk_level,
              transaction_data: response.result.transaction
            }
          };
          console.log('Transaction data to send:', txData);
          
          try {
            const txResponse = await apiService.makeTransaction(txData);
            console.log('Transaction response:', txResponse);
            if (txResponse.success) {
              toast.success('Transaction added to history successfully!');
            } else {
              console.warn('Transaction creation failed:', txResponse.error);
              toast.warn(`Transaction could not be auto-added to history: ${txResponse.error || 'Unknown error'}`);
            }
          } catch (err) {
            console.error('Error adding transaction to history:', err);
            const errorMessage = err.message || 'Network error occurred';
            toast.warn(`Transaction could not be auto-added to history: ${errorMessage}`);
          }
        } else {
          console.log('No bank accounts available for transaction creation');
          toast.warn('No bank accounts found. Transaction will not be added to history.');
        }
        navigate('/result');
      } else {
        toast.error(response.error || 'Failed to detect fraud. Please try again.');
      }
    } catch (error) {
      console.error('Error detecting fraud:', error);
      if (error.message && (error.message.includes('Network Error') || error.message.includes('Failed to fetch'))) {
        toast.error('Unable to connect to the server. Please check if the backend is running.');
      } else if (error.message && error.message.includes('401')) {
        toast.error('Please log in to use the fraud detection feature.');
        navigate('/login');
      } else {
        toast.error('Failed to detect fraud. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row mb-4">
        <div className="col-12 text-center">
          <h1 className="display-5 fw-bold mb-3">Fraud Detection Tool</h1>
          <p className="lead">Enter transaction details to check for potential fraud</p>
        </div>
      </div>

      <div className="row">
        <div className="col-lg-8 mx-auto">
          <div className="card shadow-sm">
            <div className="card-header bg-primary text-white">
              <h5 className="mb-0">
                <FaSearch className="me-2" />
                Transaction Details
              </h5>
            </div>
            <div className="card-body p-4">
              <form onSubmit={handleSubmit}>
                <div className="row mb-3">
                  <div className="col-md-6 mb-3 mb-md-0">
                    <label htmlFor="cc_num" className="form-label">Credit Card Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="cc_num"
                      name="cc_num"
                      value={formData.cc_num}
                      onChange={handleChange}
                      required
                      placeholder="Enter credit card number"
                    />
                  </div>
                  <div className="col-md-6">
                    <label htmlFor="merchant" className="form-label">Merchant Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="merchant"
                      name="merchant"
                      value={formData.merchant}
                      onChange={handleChange}
                      required
                      placeholder="Enter merchant name"
                    />
                  </div>
                </div>
                
                <div className="row mb-3">
                  <div className="col-md-6 mb-3 mb-md-0">
                    <label htmlFor="category" className="form-label">Transaction Category *</label>
                    <select
                      className="form-select"
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select a category</option>
                      <option value="shopping_pos">Shopping - In Person</option>
                      <option value="shopping_net">Shopping - Online</option>
                      <option value="food_dining">Food & Dining</option>
                      <option value="health_fitness">Health & Fitness</option>
                      <option value="entertainment">Entertainment</option>
                      <option value="travel">Travel</option>
                      <option value="grocery_pos">Grocery - In Person</option>
                      <option value="grocery_net">Grocery - Online</option>
                      <option value="gas_transport">Gas & Transport</option>
                      <option value="misc_pos">Miscellaneous - In Person</option>
                      <option value="misc_net">Miscellaneous - Online</option>
                      <option value="kids_pets">Kids & Pets</option>
                      <option value="home">Home</option>
                      <option value="personal_care">Personal Care</option>
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label htmlFor="amount" className="form-label">Amount ($) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="form-control"
                      id="amount"
                      name="amount"
                      value={formData.amount}
                      onChange={handleChange}
                      required
                      placeholder="Enter amount"
                    />
                  </div>
                </div>
                
                <div className="row mb-3">
                  <div className="col-md-4 mb-3 mb-md-0">
                    <label htmlFor="zip_code" className="form-label">ZIP Code *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="zip_code"
                      name="zip_code"
                      value={formData.zip_code}
                      onChange={handleChange}
                      required
                      placeholder="Click map to auto-fill or enter manually"
                    />
                  </div>
                  <div className="col-md-4 mb-3 mb-md-0">
                    <label htmlFor="state" className="form-label">State (2-letter) *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="state"
                      name="state"
                      maxLength="2"
                      value={formData.state}
                      onChange={handleChange}
                      required
                      placeholder="Click map to auto-fill or enter manually"
                    />
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="city_pop" className="form-label">City Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="city_pop"
                      name="city_pop"
                      value={formData.city_pop}
                      onChange={handleChange}
                      required
                      placeholder="Click map to auto-fill or enter manually"
                    />
                  </div>
                </div>
                
                <div className="row mb-3">
                  <div className="col-md-4 mb-3 mb-md-0">
                    <label htmlFor="receiver_account_number" className="form-label">Receiver Account Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_account_number"
                      name="receiver_account_number"
                      value={formData.receiver_account_number}
                      onChange={handleChange}
                      required
                      placeholder="Enter receiver's account number"
                    />
                  </div>
                  <div className="col-md-4 mb-3 mb-md-0">
                    <label htmlFor="receiver_bank_name" className="form-label">Receiver Bank Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_bank_name"
                      name="receiver_bank_name"
                      value={formData.receiver_bank_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter receiver's bank name"
                    />
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="receiver_ifsc_code" className="form-label">Receiver IFSC Code *</label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_ifsc_code"
                      name="receiver_ifsc_code"
                      value={formData.receiver_ifsc_code}
                      onChange={handleChange}
                      required
                      placeholder="Enter IFSC code"
                    />
                  </div>
                </div>
                
                <div className="row mb-4">
                  <div className="col-12">
                    <label className="form-label">
                      <FaMapMarkerAlt className="me-2" />
                      Select Location on Map * (Click to auto-fill location details)
                    </label>
                    <div style={{ height: '400px', width: '100%', borderRadius: '4px', marginBottom: '1rem', position: 'relative' }}>
                      <MapContainer
                        center={[40.7128, -74.0060]}
                        zoom={10}
                        style={{ height: '100%', width: '100%' }}
                      >
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />
                        <MapClickHandler onLocationSelect={handleLocationSelect} />
                        {formData.lat && formData.long && (
                          <Marker position={[parseFloat(formData.lat), parseFloat(formData.long)]} />
                        )}
                      </MapContainer>
                      {geocodingLoading && (
                        <div className="position-absolute top-50 start-50 translate-middle bg-white p-3 rounded shadow">
                          <FaSpinner className="fa-spin me-2" />
                          Getting location details...
                        </div>
                      )}
                    </div>
                    <div className="location-info p-3 bg-light rounded">
                      <strong>Selected location:</strong> {selectedLocation}
                      {locationDetails && (
                        <div className="mt-2">
                          <small className="text-muted">
                            {locationDetails.city_name}, {locationDetails.state}, {locationDetails.country}
                          </small>
                        </div>
                      )}
                    </div>
                    <input type="hidden" id="lat" name="lat" value={formData.lat} />
                    <input type="hidden" id="long" name="long" value={formData.long} />
                  </div>
                </div>
                
                <div className="d-grid gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={loading || geocodingLoading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Detecting...
                      </>
                    ) : (
                      <>
                        <FaSearch className="me-2" />
                        Detect Fraud
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={fillTestData}
                    disabled={geocodingLoading}
                  >
                    <FaLightbulb className="me-2" />
                    Fill with Test Data
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DetectFraud;
