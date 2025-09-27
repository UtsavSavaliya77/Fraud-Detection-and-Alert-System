"""
Advanced Fraud Detection Features
This module contains additional features that can be integrated into the fraud detection system
"""

import numpy as np
import pandas as pd
from datetime import datetime, timedelta
import hashlib
import json
from typing import Dict, List, Any

class AdvancedFraudFeatures:
    """Advanced features for enhanced fraud detection"""
    
    def __init__(self):
        self.user_profiles = {}
        self.device_profiles = {}
        self.merchant_risk_scores = {}
        
    def calculate_velocity_features(self, user_id: str, transaction_data: Dict) -> Dict:
        """Calculate velocity-based features (transactions per time period)"""
        features = {}
        
        # Transaction velocity (transactions per hour)
        features['txn_per_hour'] = self._get_transaction_count(user_id, hours=1)
        features['txn_per_day'] = self._get_transaction_count(user_id, hours=24)
        features['txn_per_week'] = self._get_transaction_count(user_id, hours=168)
        
        # Amount velocity (total amount per time period)
        features['amount_per_hour'] = self._get_total_amount(user_id, hours=1)
        features['amount_per_day'] = self._get_total_amount(user_id, hours=24)
        features['amount_per_week'] = self._get_total_amount(user_id, hours=168)
        
        # Velocity anomalies
        features['hourly_velocity_anomaly'] = 1 if features['txn_per_hour'] > 5 else 0
        features['daily_velocity_anomaly'] = 1 if features['txn_per_day'] > 20 else 0
        features['weekly_velocity_anomaly'] = 1 if features['txn_per_week'] > 100 else 0
        
        return features
    
    def calculate_network_features(self, transaction_data: Dict) -> Dict:
        """Calculate network and device-based features"""
        features = {}
        
        # Device fingerprinting
        device_id = transaction_data.get('device_id', '')
        features['device_trust_score'] = self._get_device_trust_score(device_id)
        features['device_age_days'] = self._get_device_age(device_id)
        features['device_transaction_count'] = self._get_device_transaction_count(device_id)
        
        # Network analysis
        ip_address = transaction_data.get('ip_address', '')
        features['ip_risk_score'] = self._get_ip_risk_score(ip_address)
        features['ip_country'] = self._get_ip_country(ip_address)
        features['ip_asn'] = self._get_ip_asn(ip_address)
        features['is_vpn'] = self._is_vpn_ip(ip_address)
        features['is_proxy'] = self._is_proxy_ip(ip_address)
        
        # Browser/User Agent analysis
        user_agent = transaction_data.get('user_agent', '')
        features['browser_trust_score'] = self._get_browser_trust_score(user_agent)
        features['is_mobile'] = self._is_mobile_device(user_agent)
        features['is_bot'] = self._is_bot_user_agent(user_agent)
        
        return features
    
    def calculate_merchant_features(self, transaction_data: Dict) -> Dict:
        """Calculate merchant and category-based features"""
        features = {}
        
        merchant = transaction_data.get('merchant', '')
        category = transaction_data.get('category', '')
        
        # Merchant risk scoring
        features['merchant_risk_score'] = self._get_merchant_risk_score(merchant)
        features['merchant_age_days'] = self._get_merchant_age(merchant)
        features['merchant_transaction_count'] = self._get_merchant_transaction_count(merchant)
        features['merchant_fraud_rate'] = self._get_merchant_fraud_rate(merchant)
        
        # Category risk analysis
        features['category_risk_score'] = self._get_category_risk_score(category)
        features['category_fraud_rate'] = self._get_category_fraud_rate(category)
        features['is_high_risk_category'] = self._is_high_risk_category(category)
        
        # Merchant-category correlation
        features['merchant_category_mismatch'] = self._check_merchant_category_mismatch(merchant, category)
        
        return features
    
    def calculate_temporal_features(self, transaction_data: Dict) -> Dict:
        """Calculate advanced temporal features"""
        features = {}
        
        transaction_time = transaction_data.get('transaction_time', datetime.now())
        if isinstance(transaction_time, str):
            transaction_time = datetime.fromisoformat(transaction_time.replace('Z', '+00:00'))
        
        # Time-based features
        features['hour_of_day'] = transaction_time.hour
        features['day_of_week'] = transaction_time.weekday()
        features['day_of_month'] = transaction_time.day
        features['month'] = transaction_time.month
        features['is_weekend'] = 1 if transaction_time.weekday() >= 5 else 0
        features['is_holiday'] = self._is_holiday(transaction_time)
        
        # Time anomalies
        features['is_late_night'] = 1 if transaction_time.hour in [0, 1, 2, 3, 4, 5] else 0
        features['is_early_morning'] = 1 if transaction_time.hour in [6, 7, 8, 9] else 0
        features['is_business_hours'] = 1 if 9 <= transaction_time.hour <= 17 else 0
        
        # Seasonal patterns
        features['is_month_end'] = 1 if transaction_time.day >= 25 else 0
        features['is_month_start'] = 1 if transaction_time.day <= 5 else 0
        features['is_quarter_end'] = self._is_quarter_end(transaction_time)
        
        return features
    
    def calculate_amount_features(self, transaction_data: Dict) -> Dict:
        """Calculate advanced amount-based features"""
        features = {}
        
        amount = float(transaction_data.get('amount', 0))
        
        # Amount analysis
        features['amount_log'] = np.log(amount + 1) if amount > 0 else 0
        features['amount_sqrt'] = np.sqrt(amount) if amount >= 0 else 0
        features['is_round_amount'] = 1 if amount % 100 == 0 else 0
        features['is_just_below_threshold'] = self._is_just_below_threshold(amount)
        
        # Amount percentiles
        features['amount_percentile'] = self._get_amount_percentile(amount)
        features['is_outlier_amount'] = 1 if self._is_amount_outlier(amount) else 0
        
        # Currency and formatting
        features['currency'] = transaction_data.get('currency', 'USD')
        features['amount_decimal_places'] = self._get_decimal_places(amount)
        
        return features
    
    def calculate_user_profile_features(self, user_id: str, transaction_data: Dict) -> Dict:
        """Calculate user profile and behavior features"""
        features = {}
        
        # User behavior patterns
        features['user_avg_amount'] = self._get_user_avg_amount(user_id)
        features['user_std_amount'] = self._get_user_std_amount(user_id)
        features['user_transaction_frequency'] = self._get_user_transaction_frequency(user_id)
        
        # User risk profile
        features['user_risk_score'] = self._get_user_risk_score(user_id)
        features['user_account_age_days'] = self._get_user_account_age(user_id)
        features['user_verification_status'] = self._get_user_verification_status(user_id)
        
        # User location patterns
        features['user_usual_locations'] = self._get_user_usual_locations(user_id)
        features['location_change_frequency'] = self._get_location_change_frequency(user_id)
        
        # User device patterns
        features['user_usual_devices'] = self._get_user_usual_devices(user_id)
        features['device_change_frequency'] = self._get_device_change_frequency(user_id)
        
        return features
    
    def calculate_geographic_features(self, transaction_data: Dict) -> Dict:
        """Calculate advanced geographic features"""
        features = {}
        
        # Location data
        lat = transaction_data.get('lat', 0)
        long = transaction_data.get('long', 0)
        merch_lat = transaction_data.get('merch_lat', 0)
        merch_long = transaction_data.get('merch_long', 0)
        
        # Distance calculations
        features['customer_merchant_distance'] = self._calculate_distance(lat, long, merch_lat, merch_long)
        features['distance_anomaly'] = self._is_distance_anomaly(features['customer_merchant_distance'])
        
        # Geographic risk
        features['country_risk_score'] = self._get_country_risk_score(lat, long)
        features['city_risk_score'] = self._get_city_risk_score(lat, long)
        features['is_high_risk_country'] = self._is_high_risk_country(lat, long)
        
        # Travel velocity (if previous location available)
        features['travel_velocity'] = self._calculate_travel_velocity(user_id, lat, long)
        features['impossible_travel'] = 1 if features['travel_velocity'] > 1000 else 0  # km/h
        
        return features
    
    def calculate_advanced_ml_features(self, transaction_data: Dict) -> Dict:
        """Calculate features for advanced ML models"""
        features = {}
        
        # Text-based features
        merchant = transaction_data.get('merchant', '').lower()
        features['merchant_name_length'] = len(merchant)
        features['merchant_name_entropy'] = self._calculate_entropy(merchant)
        features['merchant_name_suspicious_words'] = self._count_suspicious_words(merchant)
        
        # Numerical transformations
        amount = float(transaction_data.get('amount', 0))
        features['amount_binned'] = self._bin_amount(amount)
        features['amount_scaled'] = self._scale_amount(amount)
        
        # Interaction features
        features['amount_hour_interaction'] = amount * transaction_data.get('hour_of_day', 12)
        features['amount_distance_interaction'] = amount * transaction_data.get('customer_merchant_distance', 0)
        
        return features
    
    # Helper methods (implementations would connect to database)
    def _get_transaction_count(self, user_id: str, hours: int) -> int:
        """Get transaction count for user in given hours"""
        # Implementation would query database
        return 0
    
    def _get_total_amount(self, user_id: str, hours: int) -> float:
        """Get total amount for user in given hours"""
        # Implementation would query database
        return 0.0
    
    def _get_device_trust_score(self, device_id: str) -> float:
        """Get device trust score based on history"""
        # Implementation would calculate based on device history
        return 0.5
    
    def _get_ip_risk_score(self, ip_address: str) -> float:
        """Get IP risk score based on reputation"""
        # Implementation would check IP reputation databases
        return 0.5
    
    def _is_vpn_ip(self, ip_address: str) -> bool:
        """Check if IP is from VPN"""
        # Implementation would check VPN databases
        return False
    
    def _is_proxy_ip(self, ip_address: str) -> bool:
        """Check if IP is from proxy"""
        # Implementation would check proxy databases
        return False
    
    def _get_merchant_risk_score(self, merchant: str) -> float:
        """Get merchant risk score"""
        # Implementation would calculate based on merchant history
        return 0.5
    
    def _is_high_risk_category(self, category: str) -> bool:
        """Check if category is high risk"""
        high_risk_categories = ['gambling', 'crypto', 'forex', 'adult', 'gaming']
        return category.lower() in high_risk_categories
    
    def _is_holiday(self, date: datetime) -> bool:
        """Check if date is a holiday"""
        # Implementation would check holiday calendar
        return False
    
    def _is_quarter_end(self, date: datetime) -> bool:
        """Check if date is quarter end"""
        return date.month in [3, 6, 9, 12] and date.day >= 25
    
    def _is_just_below_threshold(self, amount: float) -> bool:
        """Check if amount is just below reporting threshold"""
        thresholds = [10000, 50000, 100000]
        return any(0.9 * threshold <= amount < threshold for threshold in thresholds)
    
    def _calculate_distance(self, lat1: float, long1: float, lat2: float, long2: float) -> float:
        """Calculate distance between two points"""
        # Haversine formula implementation
        R = 6371  # Earth's radius in kilometers
        dlat = np.radians(lat2 - lat1)
        dlong = np.radians(long2 - long1)
        a = (np.sin(dlat/2)**2 + np.cos(np.radians(lat1)) * np.cos(np.radians(lat2)) * np.sin(dlong/2)**2)
        c = 2 * np.arctan2(np.sqrt(a), np.sqrt(1-a))
        return R * c
    
    def _calculate_entropy(self, text: str) -> float:
        """Calculate entropy of text string"""
        if not text:
            return 0
        char_counts = {}
        for char in text:
            char_counts[char] = char_counts.get(char, 0) + 1
        probabilities = [count/len(text) for count in char_counts.values()]
        return -sum(p * np.log2(p) for p in probabilities)
    
    def _count_suspicious_words(self, text: str) -> int:
        """Count suspicious words in text"""
        suspicious_words = ['test', 'fake', 'fraud', 'suspicious', 'unknown', 'temp']
        return sum(1 for word in suspicious_words if word in text.lower())
    
    def _bin_amount(self, amount: float) -> int:
        """Bin amount into categories"""
        if amount < 100:
            return 0
        elif amount < 1000:
            return 1
        elif amount < 10000:
            return 2
        else:
            return 3
    
    def _scale_amount(self, amount: float) -> float:
        """Scale amount using log transformation"""
        return np.log(amount + 1) if amount > 0 else 0
