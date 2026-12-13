from django.shortcuts import render, redirect, get_object_or_404
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.contrib.auth import login, logout, authenticate, update_session_auth_hash
from django.contrib.auth.decorators import login_required, user_passes_test
from django.contrib import messages
from django.db import transaction
from django.views.decorators.http import require_http_methods
from django.core.serializers import serialize
from django.forms.models import model_to_dict
from .forms import (
    FraudDetectionForm, CustomUserCreationForm, CustomAuthenticationForm, 
    BankAccountForm, BankTransactionForm
)
from .models import CustomUser, UserLoginHistory, BankAccount, BankTransaction, FailedLoginAttempt, Notification, AuditLog
from .ml_model import FraudModel
from .advanced_ml_service import advanced_ml_service
from .dashboard_utils import generate_dashboard_visualizations, generate_dashboard_from_database
from .notification_service import notification_service
from .report_service import report_service
from .mfa_service import mfa_service
from .cache_service import cache_service
from .performance_service import performance_monitor
from .sms_service import sms_service
import json
import pandas as pd
from datetime import datetime, timedelta
import os
import numpy as np
import uuid
from django.db import models
import joblib
import random
from django.db.models import Q

# Initialize the fraud model
fraud_model = FraudModel()

# Load the fraud detection model with error handling
model = None
try:
    model_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        'transaction_detector',
        'transaction_fraud_model.pkl',
    )
    if os.path.exists(model_path):
        import warnings
        with warnings.catch_warnings():
            warnings.filterwarnings("ignore", category=UserWarning)
            model = joblib.load(model_path)
    else:
        print("Warning: transaction_fraud_model.pkl not found")
except Exception as e:
    print(f"Warning: Could not load transaction_fraud_model.pkl: {e}")
    print("Model will be trained on-demand or use fallback prediction")

def simple_fraud_prediction(data):
    """Simple fraud prediction when ML model is not available"""
    # Basic heuristics for fraud detection
    risk_score = 0
    
    # Amount factor (higher amounts = higher risk)
    amount = float(data.get('amount', 0))
    if amount > 10000:
        risk_score += 30
    elif amount > 5000:
        risk_score += 20
    elif amount > 1000:
        risk_score += 10
    
    # Time factor (late night transactions = higher risk)
    from datetime import datetime
    current_hour = datetime.now().hour
    if current_hour < 6 or current_hour > 22:
        risk_score += 15
    
    # Merchant factor (suspicious merchants)
    merchant = data.get('merchant', '').lower()
    suspicious_merchants = ['unknown', 'test', 'suspicious', 'fraud']
    if any(susp in merchant for susp in suspicious_merchants):
        risk_score += 25
    
    # Category factor
    category = data.get('category', '').lower()
    high_risk_categories = ['gambling', 'adult', 'crypto', 'forex']
    if any(cat in category for cat in high_risk_categories):
        risk_score += 20
    
    # Random factor for demonstration
    risk_score += np.random.randint(0, 20)
    
    # Cap at 95%
    risk_score = min(risk_score, 95)
    
    # Determine if fraud based on risk score
    is_fraud = risk_score > 70
    
    return is_fraud, risk_score / 100.0

def get_client_ip(request):
    """Get client's IP address from request"""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip

def get_or_create_device_id(request):
    """Get or create a unique device ID that persists across sessions"""
    device_id = request.COOKIES.get('device_id')
    
    if not device_id:
        device_id = str(uuid.uuid4())
    
    return device_id

def _calculate_enhanced_risk_score(amount, failed_attempts, location, ip_address, device_id, user, transaction_data):
    """Calculate enhanced risk score using multiple advanced features"""
    try:
        risk_score = 0
        
        # Initialize all risk factors to 0
        amount_risk = 0
        security_risk = 0
        location_risk = 0
        time_risk = 0
        device_risk = 0
        ip_risk = 0
        velocity_risk = 0
        amount_pattern_risk = 0
        merchant_risk = 0
        
        # 1. Amount-based risk (25% weight)
        try:
            amount_float = float(amount)
            amount_risk = min((amount_float / 100000) * 25, 25)
            risk_score += amount_risk
        except (ValueError, TypeError):
            amount_risk = 10  # Default risk for invalid amount
            risk_score += amount_risk
        
        # 2. Security risk (15% weight)
        try:
            security_risk = min(int(failed_attempts) * 5, 15)
            risk_score += security_risk
        except (ValueError, TypeError):
            security_risk = 5  # Default risk
            risk_score += security_risk
        
        # 3. Location risk (15% weight)
        try:
            location_risk = 0
            if location and location != 'Unknown':
                # Check if location matches user's usual location
                user_location = getattr(user, 'usual_location', 'Unknown')
                location_risk = 15 if location != user_location else 0
            risk_score += location_risk
        except Exception:
            location_risk = 5  # Default location risk
            risk_score += location_risk
        
        # 4. Time-based risk (15% weight)
        try:
            current_hour = datetime.now().hour
            time_risk = 0
            if current_hour < 6 or current_hour > 22:  # Late night transactions
                time_risk = 15
            elif current_hour < 9 or current_hour > 17:  # Outside business hours
                time_risk = 8
            risk_score += time_risk
        except Exception:
            time_risk = 5  # Default time risk
            risk_score += time_risk
        
        # 5. Device risk (10% weight)
        try:
            device_risk = calculate_device_risk(device_id, user)
            risk_score += device_risk
        except Exception:
            device_risk = 5  # Default device risk
            risk_score += device_risk
        
        # 6. IP risk (10% weight)
        try:
            ip_risk = calculate_ip_risk(ip_address)
            risk_score += ip_risk
        except Exception:
            ip_risk = 5  # Default IP risk
            risk_score += ip_risk
        
        # 7. Velocity risk (10% weight)
        try:
            velocity_risk = calculate_velocity_risk(user, amount)
            risk_score += velocity_risk
        except Exception:
            velocity_risk = 3  # Default velocity risk
            risk_score += velocity_risk
        
        # 8. Amount pattern risk (5% weight)
        try:
            amount_pattern_risk = calculate_amount_pattern_risk(amount)
            risk_score += amount_pattern_risk
        except Exception:
            amount_pattern_risk = 2  # Default pattern risk
            risk_score += amount_pattern_risk
        
        # 9. Merchant risk (5% weight)
        try:
            merchant_risk = calculate_merchant_risk(transaction_data)
            risk_score += merchant_risk
        except Exception:
            merchant_risk = 2  # Default merchant risk
            risk_score += merchant_risk
        
        # Verify the addition is correct
        calculated_total = amount_risk + security_risk + location_risk + time_risk + device_risk + ip_risk + velocity_risk + amount_pattern_risk + merchant_risk
        
        # Cap at 95% and ensure minimum of 1%
        risk_score = max(1, min(risk_score, 95))
        
        print(f"Risk calculation breakdown:")
        print(f"  Amount Risk: {amount_risk:.1f}%")
        print(f"  Security Risk: {security_risk:.1f}%")
        print(f"  Location Risk: {location_risk:.1f}%")
        print(f"  Time Risk: {time_risk:.1f}%")
        print(f"  Device Risk: {device_risk:.1f}%")
        print(f"  IP Risk: {ip_risk:.1f}%")
        print(f"  Velocity Risk: {velocity_risk:.1f}%")
        print(f"  Pattern Risk: {amount_pattern_risk:.1f}%")
        print(f"  Merchant Risk: {merchant_risk:.1f}%")
        print(f"  Calculated Total: {calculated_total:.1f}%")
        print(f"  Final Risk Score: {risk_score:.1f}%")
        
        return risk_score
        
    except Exception as e:
        print(f"Error in enhanced risk calculation: {e}")
        # Fallback to simple calculation
        try:
            amount_float = float(amount)
            fallback_risk = min((amount_float / 100000) * 30, 30)
            return max(1, min(fallback_risk, 95))
        except:
            return 15  # Default risk score

def calculate_device_risk(device_id, user):
    """Calculate device-based risk score"""
    try:
        # In production, this would check device history
        # For now, return a simulated risk score
        if hasattr(user, 'trusted_devices') and device_id in getattr(user, 'trusted_devices', []):
            return 0
        else:
            return 10  # New device risk
    except Exception:
        return 5  # Default device risk

def calculate_ip_risk(ip_address):
    """Calculate IP-based risk score"""
    try:
        # In production, this would check IP reputation databases
        # For now, return a simulated risk score
        suspicious_ips = ['192.168.1.1', '10.0.0.1', '127.0.0.1']  # Example suspicious IPs
        if ip_address in suspicious_ips:
            return 10
        elif not ip_address or ip_address == 'unknown':
            return 8  # Unknown IP risk
        else:
            return 5  # Default IP risk
    except Exception:
        return 5  # Default IP risk

def calculate_velocity_risk(user, amount):
    """Calculate velocity-based risk score"""
    try:
        # In production, this would check recent transaction history
        # For now, return a simulated risk score based on amount
        amount_float = float(amount)
        
        # High amount transactions might indicate velocity risk
        if amount_float > 50000:
            return 10
        elif amount_float > 20000:
            return 7
        elif amount_float > 10000:
            return 5
        else:
            return 3
    except Exception:
        return 3  # Default velocity risk

def calculate_amount_pattern_risk(amount):
    """Calculate amount pattern risk score"""
    try:
        amount = float(amount)
        
        # Round amount risk
        if amount % 100 == 0:
            return 5
        
        # Just below threshold risk
        thresholds = [10000, 50000, 100000]
        for threshold in thresholds:
            if 0.9 * threshold <= amount < threshold:
                return 5
        
        return 0
    except (ValueError, TypeError):
        return 2  # Default risk for invalid amount

def calculate_merchant_risk(transaction_data):
    """Calculate merchant-based risk score"""
    try:
        merchant = transaction_data.get('merchant', '').lower()
        category = transaction_data.get('category', '').lower()
        
        # High-risk merchants
        suspicious_merchants = ['unknown', 'test', 'suspicious', 'fraud', 'casino', 'gambling']
        if any(susp in merchant for susp in suspicious_merchants):
            return 5
        
        # High-risk categories
        high_risk_categories = ['gambling', 'adult', 'crypto', 'forex', 'betting']
        if any(cat in category for cat in high_risk_categories):
            return 5
        
        # New/unknown merchants
        if not merchant or merchant in ['', 'unknown', 'test']:
            return 3
        
        return 0
    except Exception:
        return 2  # Default merchant risk

def calculate_advanced_features(user, transaction_data, amount, ip_address, device_id):
    """Calculate all advanced fraud detection features"""
    features = {}
    
    # 1. Risk factors breakdown
    features['risk_factors'] = {
        'amount_risk': min((float(amount) / 100000) * 30, 30),
        'security_risk': min(getattr(user, 'failed_login_attempts', 0) * 10, 20),
        'location_risk': 15 if transaction_data.get('location', 'Unknown') != 'Unknown' else 0,
        'time_risk': 10 if datetime.now().hour < 6 or datetime.now().hour > 22 else 5,
        'device_risk': calculate_device_risk(device_id, user),
        'ip_risk': calculate_ip_risk(ip_address),
        'velocity_risk': calculate_velocity_risk(user, amount),
        'amount_pattern_risk': calculate_amount_pattern_risk(amount)
    }
    
    # 2. Velocity features
    features['velocity_features'] = {
        'txn_per_hour': getattr(user, 'recent_transaction_count', 0),
        'txn_per_day': getattr(user, 'daily_transaction_count', 0),
        'amount_per_day': float(amount) * getattr(user, 'daily_transaction_count', 1),
        'velocity_anomaly': 1 if getattr(user, 'recent_transaction_count', 0) > 5 else 0
    }
    
    # 3. Device features
    features['device_features'] = {
        'device_trust_score': 0.8 if device_id in getattr(user, 'trusted_devices', []) else 0.3,
        'device_age_days': 30,  # Simulated
        'device_transaction_count': getattr(user, 'device_transaction_count', 0),
        'is_new_device': 1 if device_id not in getattr(user, 'trusted_devices', []) else 0
    }
    
    # 4. Geographic features
    features['geographic_features'] = {
        'country_risk_score': 0.3,  # Simulated
        'city_risk_score': 0.2,     # Simulated
        'is_high_risk_country': 0,
        'distance_from_usual_location': 0,  # Simulated
        'location_change_frequency': getattr(user, 'location_change_count', 0)
    }
    
    # 5. Temporal features
    current_time = datetime.now()
    features['temporal_features'] = {
        'hour_of_day': current_time.hour,
        'day_of_week': current_time.weekday(),
        'day_of_month': current_time.day,
        'month': current_time.month,
        'is_weekend': 1 if current_time.weekday() >= 5 else 0,
        'is_late_night': 1 if current_time.hour < 6 or current_time.hour > 22 else 0,
        'is_business_hours': 1 if 9 <= current_time.hour <= 17 else 0,
        'is_month_end': 1 if current_time.day >= 25 else 0,
        'is_month_start': 1 if current_time.day <= 5 else 0
    }
    
    # 6. Amount features
    features['amount_features'] = {
        'amount_log': np.log(float(amount) + 1),
        'amount_sqrt': np.sqrt(float(amount)),
        'is_round_amount': 1 if float(amount) % 100 == 0 else 0,
        'is_just_below_threshold': 1 if any(0.9 * t <= float(amount) < t for t in [10000, 50000, 100000]) else 0,
        'amount_percentile': 0.5,  # Simulated
        'is_outlier_amount': 1 if float(amount) > 50000 else 0
    }
    
    # 7. Merchant features
    merchant = transaction_data.get('receiver_bank_name', '')
    features['merchant_features'] = {
        'merchant_name_length': len(str(merchant)),
        'merchant_entropy': calculate_entropy(str(merchant)),
        'merchant_risk_score': 0.3,  # Simulated
        'merchant_age_days': 365,    # Simulated
        'merchant_transaction_count': 100,  # Simulated
        'merchant_fraud_rate': 0.02,  # Simulated
        'is_high_risk_merchant': 0
    }
    
    return features

def calculate_entropy(text):
    """Calculate entropy of text string"""
    if not text:
        return 0
    char_counts = {}
    for char in text:
        char_counts[char] = char_counts.get(char, 0) + 1
    probabilities = [count/len(text) for count in char_counts.values()]
    return -sum(p * np.log2(p) for p in probabilities)

def log_audit_event(user, action, description, metadata=None, request=None):
    """Log audit event"""
    try:
        ip_address = get_client_ip(request) if request else 'Unknown'
        user_agent = request.META.get('HTTP_USER_AGENT', '') if request else ''
        
        AuditLog.objects.create(
            user=user,
            action=action,
            description=description,
            ip_address=ip_address,
            user_agent=user_agent,
            metadata=metadata or {}
        )
    except Exception as e:
        print(f"Error logging audit event: {e}")

@csrf_exempt
@require_http_methods(["POST"])
def api_register(request):
    """API endpoint for user registration"""
    try:
        data = json.loads(request.body)
        
        # Validate required fields
        required_fields = ['username', 'email', 'password1', 'password2']
        for field in required_fields:
            if field not in data:
                return JsonResponse({
                    'success': False,
                    'error': f'Missing required field: {field}'
                }, status=400)
        
        # Check if passwords match
        if data['password1'] != data['password2']:
            return JsonResponse({
                'success': False,
                'error': 'Passwords do not match'
            }, status=400)
        
        # Check if user already exists
        if CustomUser.objects.filter(username=data['username']).exists():
            return JsonResponse({
                'success': False,
                'error': 'Username already exists'
            }, status=400)
        
        if CustomUser.objects.filter(email=data['email']).exists():
            return JsonResponse({
                'success': False,
                'error': 'Email already exists'
            }, status=400)
        
        # Create user
        user = CustomUser.objects.create_user(
            username=data['username'],
            email=data['email'],
            password=data['password1'],
            ip_address=get_client_ip(request),
            device_id=get_or_create_device_id(request)
        )
        
        # Create login history entry
        UserLoginHistory.objects.create(
            user=user,
            ip_address=user.ip_address,
            device_id=user.device_id
        )
        
        # Log audit event
        log_audit_event(user, 'registration', f'User {user.username} registered successfully', request=request)
        
        # Send welcome notification
        notification_service.create_notification(
            user, 'welcome', 'Welcome!', 
            f'Welcome to our platform, {user.username}! Your account has been created successfully.',
            'info'
        )
        
        return JsonResponse({
            'success': True,
            'message': 'Registration successful! Please login to continue.',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email
            }
        })
        
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON data'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def api_login(request):
    """API endpoint for user login"""
    try:
        data = json.loads(request.body)
        
        # Validate required fields
        if 'username' not in data or 'password' not in data:
            return JsonResponse({
                'success': False,
                'error': 'Username and password are required'
            }, status=400)
        
        # Authenticate user
        user = authenticate(username=data['username'], password=data['password'])
        
        if user is not None:
            # Check if MFA is required
            if mfa_service.is_mfa_required(user):
                # Return MFA challenge
                return JsonResponse({
                    'success': True,
                    'mfa_required': True,
                    'message': 'MFA token required',
                    'user_id': user.id
                })
            
            # Update user's last login info
            ip_address = get_client_ip(request)
            device_id = get_or_create_device_id(request)
            
            user.last_login_ip = ip_address
            user.last_login_device = device_id
            user.save()
            
            # Create login history entry
            UserLoginHistory.objects.create(
                user=user,
                ip_address=ip_address,
                device_id=device_id
            )
            
            # Log the user in
            login(request, user)
            
            # Log audit event
            log_audit_event(user, 'login', f'User {user.username} logged in successfully', request=request)
            
            # Send login alert if from new location
            if user.last_login_ip != ip_address:
                notification_service.send_login_alert(user, ip_address, device_id)
            
            return JsonResponse({
                'success': True,
                'message': 'Login successful',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email
                }
            })
        else:
            # Handle failed login attempt
            username = data.get('username', '')
            ip_address = get_client_ip(request)
            device_id = get_or_create_device_id(request)
            
            # Record the failed login attempt
            FailedLoginAttempt.objects.create(
                username=username,
                ip_address=ip_address,
                device_id=device_id
            )
            
            # If the user exists, increment their failed login counter
            try:
                user = CustomUser.objects.get(username=username)
                user.failed_login_attempts += 1
                user.save()
                
                # Log audit event
                log_audit_event(user, 'login_failed', f'Failed login attempt for user {username}', request=request)
                
                # Send security alert if too many failed attempts
                if user.failed_login_attempts >= 5:
                    notification_service.create_notification(
                        user, 'login_alert', 'Security Alert', 
                        f'Multiple failed login attempts detected for your account. Please review your security settings.',
                        'high'
                    )
                    
            except CustomUser.DoesNotExist:
                pass
            
            return JsonResponse({
                'success': False,
                'error': 'Invalid username or password'
            }, status=401)
            
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Invalid JSON data'
        }, status=400)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def api_mfa_verify(request):
    """API endpoint for MFA verification"""
    try:
        data = json.loads(request.body)
        user_id = data.get('user_id')
        token = data.get('token')
        
        if not user_id or not token:
            return JsonResponse({
                'success': False,
                'error': 'User ID and token are required'
            }, status=400)
        
        user = CustomUser.objects.get(id=user_id)
        
        if mfa_service.verify_mfa(user, token):
            # Log the user in
            login(request, user)
            
            # Log audit event
            log_audit_event(user, 'mfa_login', f'User {user.username} logged in with MFA', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'MFA verification successful',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email
                }
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Invalid MFA token'
            }, status=401)
            
    except CustomUser.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'User not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["GET"])
def api_mfa_status(request):
    """API endpoint to get MFA status"""
    try:
        user = request.user
        mfa_status = mfa_service.get_mfa_status(user)
        
        return JsonResponse({
            'success': True,
            'mfa_status': mfa_status
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mfa_setup(request):
    """API endpoint to setup MFA"""
    try:
        user = request.user
        
        # Check if MFA is already enabled
        if mfa_service.is_mfa_required(user):
            return JsonResponse({
                'success': False,
                'error': 'MFA is already enabled'
            }, status=400)
        
        # Setup MFA
        setup_result = mfa_service.setup_mfa(user)
        
        if setup_result:
            # Log audit event
            log_audit_event(user, 'mfa_setup_initiated', 'MFA setup initiated', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'MFA setup initiated',
                'qr_code': setup_result['qr_code'],
                'backup_codes': setup_result['backup_codes'],
                'secret': setup_result['secret']
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to setup MFA'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mfa_verify_setup(request):
    """API endpoint to verify MFA setup"""
    try:
        data = json.loads(request.body)
        token = data.get('token')
        
        if not token:
            return JsonResponse({
                'success': False,
                'error': 'Token is required'
            }, status=400)
        
        user = request.user
        
        # Verify the token
        if mfa_service.verify_totp(user.totp_secret, token):
            # Log audit event
            log_audit_event(user, 'mfa_setup_verified', 'MFA setup verified', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'MFA setup verified successfully'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Invalid token'
            }, status=400)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mfa_disable(request):
    """API endpoint to disable MFA"""
    try:
        user = request.user
        
        # Disable MFA
        if mfa_service.disable_mfa(user):
            # Log audit event
            log_audit_event(user, 'mfa_disabled', 'MFA disabled', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'MFA disabled successfully'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to disable MFA'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mfa_regenerate_backup_codes(request):
    """API endpoint to regenerate backup codes"""
    try:
        user = request.user
        
        # Check if MFA is enabled
        if not mfa_service.is_mfa_required(user):
            return JsonResponse({
                'success': False,
                'error': 'MFA is not enabled'
            }, status=400)
        
        # Regenerate backup codes
        new_codes = mfa_service.regenerate_backup_codes(user)
        
        if new_codes:
            # Log audit event
            log_audit_event(user, 'mfa_backup_codes_regenerated', 'MFA backup codes regenerated', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'Backup codes regenerated successfully',
                'backup_codes': new_codes
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to regenerate backup codes'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
def api_logout(request):
    """API endpoint for user logout"""
    try:
        user = request.user
        logout(request)
        
        # Log audit event
        log_audit_event(user, 'logout', f'User {user.username} logged out', request=request)
        
        return JsonResponse({
            'success': True,
            'message': 'Logout successful'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_profile(request):
    """API endpoint to get user profile data"""
    try:
        user = request.user
        print(f"Profile request for user: {user.username}")
        
        # Ensure the user has at least one bank account (auto-provision a default if none)
        try:
            if not BankAccount.objects.filter(user=user).exists():
                default_account = BankAccount.objects.create(
                    user=user,
                    account_holder_name=f"{user.first_name or user.username} {user.last_name or ''}".strip(),
                    account_number=f"{random.randint(10**9, 10**10 - 1)}",
                    bank_name='HDFC Bank',
                    ifsc_code='HDFC0001234',
                    branch_name='Mumbai Branch',
                    mobile_number=(user.phone_number or '9876543210')[:10],
                    current_balance=1000000,
                    is_primary=True
                )
                print(f"Auto-provisioned default bank account: {default_account.id}")
        except Exception as provision_error:
            print(f"Bank account auto-provisioning skipped/failed: {provision_error}")
        
        login_history = user.login_history.all()[:10]
        print(f"Login history count: {login_history.count()}")
        
        bank_accounts = user.bank_accounts.all()
        print(f"Bank accounts count: {bank_accounts.count()}")
        
        # Get user's transactions
        sent_transactions = BankTransaction.objects.filter(sender__user=user).order_by('-transaction_date')[:10]
        received_transactions = BankTransaction.objects.filter(receiver__user=user).order_by('-transaction_date')[:10]
        
        # Get failed login attempts
        failed_logins = FailedLoginAttempt.objects.filter(username=user.username)[:10]
        print(f"Failed logins count: {failed_logins.count()}")
        
        # Get notifications
        notifications = user.notifications.all()[:10]
        unread_count = notification_service.get_unread_count(user)
        
        # Get MFA status
        mfa_status = mfa_service.get_mfa_status(user)
        
        return JsonResponse({
            'success': True,
            'user': {
                'id': user.id,
                'username': user.username,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'email': user.email,
                'date_joined': user.date_joined.isoformat(),
                'last_login': user.last_login.isoformat() if user.last_login else None,
                'failed_login_attempts': user.failed_login_attempts,
                'email_notifications': user.email_notifications,
                'sms_notifications': user.sms_notifications,
                'phone_number': user.phone_number,
                # Include bank accounts within the user object for frontend compatibility
                'bank_accounts': [
                    {
                        'id': account.id,
                        'account_holder_name': account.account_holder_name,
                        'account_number': account.account_number,
                        'bank_name': account.bank_name,
                        'ifsc_code': account.ifsc_code,
                        'branch_name': account.branch_name,
                        'current_balance': float(account.current_balance),
                        'is_primary': account.is_primary,
                        'is_active': account.is_active
                    } for account in bank_accounts
                ]
            },
            'mfa_status': mfa_status,
            'notifications': {
                'unread_count': unread_count,
                'recent': [
                    {
                        'id': notif.id,
                        'title': notif.title,
                        'message': notif.message,
                        'type': notif.notification_type,
                        'priority': notif.priority,
                        'is_read': notif.is_read,
                        'created_at': notif.created_at.isoformat()
                    } for notif in notifications
                ]
            },
            'login_history': [
                {
                    'login_time': entry.login_time.isoformat(),
                    'ip_address': entry.ip_address,
                    'device_id': entry.device_id
                } for entry in login_history
            ],
            'bank_accounts': [
                {
                    'id': account.id,
                    'account_holder_name': account.account_holder_name,
                    'account_number': account.account_number,
                    'bank_name': account.bank_name,
                    'ifsc_code': account.ifsc_code,
                    'branch_name': account.branch_name,
                    'current_balance': float(account.current_balance),
                    'is_primary': account.is_primary,
                    'is_active': account.is_active
                } for account in bank_accounts
            ],
            'sent_transactions': [
                {
                    'id': tx.id,
                    'reference_id': tx.reference_id,
                    'amount': float(tx.amount),
                    'receiver_account': tx.receiver_account_number,
                    'status': tx.status,
                    'risk_percentage': tx.risk_percentage,
                    'is_fraudulent': tx.is_fraudulent,
                    'transaction_date': tx.transaction_date.isoformat()
                } for tx in sent_transactions
            ],
            'failed_logins': [
                {
                    'attempt_time': entry.attempt_time.isoformat(),
                    'ip_address': entry.ip_address,
                    'device_id': entry.device_id
                } for entry in failed_logins
            ]
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_notifications(request):
    """API endpoint to get user notifications"""
    try:
        user = request.user
        notifications = notification_service.get_notifications(user, limit=50)
        unread_count = notification_service.get_unread_count(user)
        
        return JsonResponse({
            'success': True,
            'notifications': {
                'unread_count': unread_count,
                'notifications': [
                    {
                        'id': notif.id,
                        'title': notif.title,
                        'message': notif.message,
                        'type': notif.notification_type,
                        'priority': notif.priority,
                        'is_read': notif.is_read,
                        'created_at': notif.created_at.isoformat(),
                        'read_at': notif.read_at.isoformat() if notif.read_at else None
                    } for notif in notifications
                ]
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mark_notification_read(request, notification_id):
    """API endpoint to mark a notification as read"""
    try:
        user = request.user
        
        if notification_service.mark_as_read(notification_id, user):
            # Log audit event
            log_audit_event(user, 'notification_marked_read', f'Notification {notification_id} marked as read', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'Notification marked as read'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Notification not found or access denied'
            }, status=404)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_mark_all_notifications_read(request):
    """API endpoint to mark all notifications as read"""
    try:
        user = request.user
        
        # Mark all unread notifications as read
        unread_notifications = Notification.objects.filter(user=user, is_read=False)
        count = unread_notifications.count()
        unread_notifications.update(is_read=True, read_at=datetime.now())
        
        # Log audit event
        log_audit_event(user, 'all_notifications_marked_read', f'{count} notifications marked as read', request=request)
        
        return JsonResponse({
            'success': True,
            'message': f'{count} notifications marked as read'
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@csrf_exempt
def api_dashboard(request):
    """API endpoint to get dashboard data"""
    try:
        # Generate dashboard visualizations from database
        dashboard_data = generate_dashboard_from_database()
        
        # Get user-specific data
        user = request.user
        recent_transactions = BankTransaction.objects.filter(sender__user=user).order_by('-transaction_date')[:5]
        recent_notifications = user.notifications.all()[:5]
        
        dashboard_data['user_data'] = {
            'recent_transactions': [
                {
                    'id': tx.id,
                    'amount': float(tx.amount),
                    'status': tx.status,
                    'risk_percentage': tx.risk_percentage,
                    'is_fraudulent': tx.is_fraudulent,
                    'date': tx.transaction_date.isoformat()
                } for tx in recent_transactions
            ],
            'recent_notifications': [
                {
                    'id': notif.id,
                    'title': notif.title,
                    'type': notif.notification_type,
                    'priority': notif.priority,
                    'created_at': notif.created_at.isoformat()
                } for notif in recent_notifications
            ]
        }
        
        return JsonResponse({
            'success': True,
            'dashboard': dashboard_data
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
def api_detect_fraud(request):
    """API endpoint for fraud detection"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            
            # Validate required fields
            required_fields = ['cc_num', 'merchant', 'category', 'amount']
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                return JsonResponse({
                    'success': False,
                    'error': f"Missing required fields: {', '.join(missing_fields)}"
                }, status=400)
            
            # Add current timestamp if not provided
            if 'trans_date_time' not in data:
                data['trans_date_time'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                
            # Fill in default values for missing fields
            if 'merch_lat' not in data and 'lat' in data:
                data['merch_lat'] = data['lat'] + np.random.uniform(-0.5, 0.5)
            if 'merch_long' not in data and 'long' in data:
                data['merch_long'] = data['long'] + np.random.uniform(-0.5, 0.5)
            
            # Try to use ML model, fallback to simple prediction
            try:
                # Ensure model is loaded
                if fraud_model.model is None:
                    try:
                        fraud_model.load_model()
                    except:
                        # Train model if it doesn't exist
                        fraud_model.train()
                
                # Make prediction with ML model
                is_fraud, fraud_prob = fraud_model.predict(data)
            except Exception as e:
                print(f"ML model prediction failed: {e}")
                # Use fallback prediction
                is_fraud, fraud_prob = simple_fraud_prediction(data)
            
            # Log audit event (handle case where user might not be authenticated)
            try:
                if hasattr(request, 'user') and request.user.is_authenticated:
                    log_audit_event(request.user, 'fraud_detection', f'Fraud detection performed: {fraud_prob:.2%} risk', request=request)
                    
                    # Send notification if fraud is detected
                    if is_fraud or fraud_prob > 0.5:
                        notification_service.send_fraud_alert(request.user, None, fraud_prob * 100)
                else:
                    print(f'Fraud detection performed by anonymous user: {fraud_prob:.2%} risk')
            except Exception as audit_error:
                print(f'Audit logging failed: {audit_error}')
            
            # Prepare result
            result = {
                'is_fraud': bool(is_fraud),
                'fraud_probability': round(float(fraud_prob) * 100, 2),
                'risk_level': 'high' if fraud_prob > 0.7 else 'medium' if fraud_prob > 0.3 else 'low',
                'transaction': data
            }
            
            return JsonResponse({
                'success': True,
                'result': result
            })
            
        except json.JSONDecodeError:
            return JsonResponse({
                'success': False,
                'error': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    else:
        return JsonResponse({
            'success': False,
            'error': 'Only POST method allowed'
        }, status=405)

@login_required
@csrf_exempt
def api_add_bank_account(request):
    """API endpoint to add bank account"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            
            # Validate required fields
            required_fields = ['account_holder_name', 'account_number', 'bank_name', 'ifsc_code', 'branch_name', 'mobile_number']
            for field in required_fields:
                if field not in data:
                    return JsonResponse({
                        'success': False,
                        'error': f'Missing required field: {field}'
                    }, status=400)
            
            # Create bank account
            bank_account = BankAccount.objects.create(
                user=request.user,
                account_holder_name=data['account_holder_name'],
                account_number=data['account_number'],
                bank_name=data['bank_name'],
                ifsc_code=data['ifsc_code'],
                branch_name=data['branch_name'],
                mobile_number=data['mobile_number'],
                current_balance=data.get('current_balance', 1000000),
                is_primary=data.get('is_primary', False)
            )
            
            # Log audit event
            log_audit_event(request.user, 'bank_account_added', f'Bank account added: {bank_account.account_number}', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'Bank account added successfully',
                'account': {
                    'id': bank_account.id,
                    'account_holder_name': bank_account.account_holder_name,
                    'account_number': bank_account.account_number,
                    'bank_name': bank_account.bank_name,
                    'ifsc_code': bank_account.ifsc_code,
                    'branch_name': bank_account.branch_name,
                    'current_balance': float(bank_account.current_balance),
                    'is_primary': bank_account.is_primary
                }
            })
            
        except json.JSONDecodeError:
            return JsonResponse({
                'success': False,
                'error': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    else:
        return JsonResponse({
            'success': False,
            'error': 'Only POST method allowed'
        }, status=405)

@login_required
@csrf_exempt
def api_make_transaction(request):
    """API endpoint to make a transaction"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            print(f"Make transaction request data: {data}")
            print(f"User: {request.user.username if request.user.is_authenticated else 'Anonymous'}")
            
            # Validate required fields (sender account can be inferred/created)
            required_fields = ['receiver_account_number', 'receiver_bank_name', 'receiver_ifsc_code', 'amount']
            for field in required_fields:
                if field not in data:
                    print(f"Missing required field: {field}")
                    return JsonResponse({
                        'success': False,
                        'error': f'Missing required field: {field}'
                    }, status=400)
            
            amount = float(data['amount'])
            
            # Ensure the user has a bank account; create a default if none
            sender_account = None
            try:
                if 'sender_account_id' in data:
                    try:
                        sender_account = BankAccount.objects.get(id=data['sender_account_id'], user=request.user)
                    except BankAccount.DoesNotExist:
                        print('Provided sender_account_id not found or not owned by user; falling back to primary/default account')
                if sender_account is None:
                    sender_account = BankAccount.objects.filter(user=request.user, is_primary=True).first()
                if sender_account is None:
                    # Auto-provision a default primary account
                    sender_account = BankAccount.objects.create(
                        user=request.user,
                        account_holder_name=f"{request.user.first_name or request.user.username} {request.user.last_name or ''}".strip(),
                        account_number=f"{random.randint(10**9, 10**10 - 1)}",
                        bank_name='HDFC Bank',
                        ifsc_code='HDFC0001234',
                        branch_name='Mumbai Branch',
                        mobile_number=(request.user.phone_number or '9876543210')[:10],
                        current_balance=1000000,
                        is_primary=True
                    )
                    print(f"Auto-created primary sender account: {sender_account.id}")
            except Exception as sender_error:
                return JsonResponse({
                    'success': False,
                    'error': f'Could not determine sender account: {sender_error}'
                }, status=400)
            
            # Check if sufficient balance
            # Check if sender has sufficient balance
            insufficient_balance = sender_account.current_balance < amount
            
            # For high-risk transactions, we'll still record them but mark as pending
            if insufficient_balance and risk_score < 50:  # Only block low-risk insufficient balance
                return JsonResponse({
                    'success': False,
                    'error': 'Insufficient balance'
                }, status=400)
            
            # Get receiver account (if exists in our system)
            receiver_account = None
            try:
                receiver_account = BankAccount.objects.get(
                    account_number=data['receiver_account_number'],
                    ifsc_code=data['receiver_ifsc_code']
                )
            except BankAccount.DoesNotExist:
                pass
            
            # Calculate enhanced risk score with advanced features
            ip_address = get_client_ip(request)
            device_id = get_or_create_device_id(request)
            location = data.get('location', 'Unknown')
            failed_attempts = request.session.get('failed_login_attempts', 0)
            
            # Advanced risk calculation with multiple factors
            try:
                risk_score = _calculate_enhanced_risk_score(
                    amount=amount,
                    failed_attempts=failed_attempts,
                    location=location,
                    ip_address=ip_address,
                    device_id=device_id,
                    user=request.user,
                    transaction_data=data
                )
            except Exception as e:
                print(f"Error calculating risk score: {e}")
                # Fallback to simple risk calculation
                risk_score = min((float(amount) / 100000) * 30, 30)  # Basic amount-based risk
            
            is_fraudulent = risk_score > 75  # Consider transactions with >75% risk as fraudulent
            
            # Send fraud alert notification for high-risk transactions
            if is_fraudulent:
                notification_service.send_fraud_alert(request.user, None, risk_score)
            
            # Calculate advanced features
            try:
                advanced_features = calculate_advanced_features(request.user, data, amount, ip_address, device_id)
                print(f"Advanced features calculated successfully")
            except Exception as e:
                print(f"Error calculating advanced features: {e}")
                # Use default features if calculation fails
                advanced_features = {
                    'risk_factors': {},
                    'velocity_features': {},
                    'device_features': {},
                    'geographic_features': {},
                    'temporal_features': {},
                    'amount_features': {},
                    'merchant_features': {}
                }
            
            # Determine transaction status based on risk and balance
            transaction_status = 'completed'
            if risk_score >= 70:  # High risk transactions
                transaction_status = 'pending_fraud_review'
            elif insufficient_balance and risk_score >= 50:
                transaction_status = 'pending_fraud_review'
            elif insufficient_balance:
                transaction_status = 'failed'
            
            # Create transaction record with enhanced fraud detection results
            print(f"Creating transaction with sender: {sender_account.id}, amount: {amount}, status: {transaction_status}")
            print(f"Risk score: {risk_score}, Is fraudulent: {is_fraudulent}")
            print(f"User: {request.user.username}, User ID: {request.user.id}")
            
            try:
                bank_transaction = BankTransaction.objects.create(
                    sender=sender_account,
                    receiver=receiver_account,
                    receiver_account_number=data['receiver_account_number'],
                    receiver_bank_name=data['receiver_bank_name'],
                    receiver_ifsc_code=data['receiver_ifsc_code'],
                    amount=amount,
                    remarks=data.get('remarks', ''),
                    status=transaction_status,
                    risk_percentage=risk_score,
                    enhanced_risk_score=risk_score,  # Store enhanced risk score
                    is_fraudulent=is_fraudulent,
                    device_id=device_id,
                    ip_address=ip_address,
                    failed_login_attempts=failed_attempts,
                    # Store advanced features
                    risk_factors=advanced_features['risk_factors'],
                    velocity_features=advanced_features['velocity_features'],
                    device_features=advanced_features['device_features'],
                    geographic_features=advanced_features['geographic_features'],
                    temporal_features=advanced_features['temporal_features'],
                    amount_features=advanced_features['amount_features'],
                    merchant_features=advanced_features['merchant_features'],
                    # Store fraud detection results if provided
                    location_data=data.get('fraud_detection_results', {}),
                    ml_prediction_confidence=data.get('fraud_detection_results', {}).get('fraud_probability', 0)
                )
                print(f"Transaction created successfully: {bank_transaction.id}")
                print(f"Transaction status: {bank_transaction.status}")
                print(f"Transaction sender: {bank_transaction.sender.id}")
                print(f"Transaction amount: {bank_transaction.amount}")
            except Exception as e:
                print(f"Error creating transaction: {e}")
                raise e
            
            # Update sender's balance
            # Update sender account balance only for completed transactions
            if transaction_status == 'completed':
                sender_account.current_balance = models.F('current_balance') - amount
                sender_account.save()
            
            # Log audit event
            log_audit_event(request.user, 'transaction', f'Transaction made: {bank_transaction.reference_id}', request=request)
            
            # Send transaction notification
            notification_service.create_notification(
                request.user, 'transaction_alert', 'Transaction Successful', 
                f'Your transaction of ${amount} has been completed successfully. Reference: {bank_transaction.reference_id}',
                'low'
            )
            
            # Prepare response based on transaction status and risk
            response_data = {
                'success': True,
                'transaction': {
                    'id': bank_transaction.id,
                    'reference_id': bank_transaction.reference_id,
                    'amount': float(bank_transaction.amount),
                    'status': bank_transaction.status,
                    'risk_percentage': bank_transaction.risk_percentage,
                    'is_fraudulent': bank_transaction.is_fraudulent,
                    'transaction_date': bank_transaction.transaction_date.isoformat()
                },
                'requires_confirmation': False,
                'warning_message': None
            }
            
            # Handle high-risk transactions
            if risk_score >= 70:
                response_data['requires_confirmation'] = True
                response_data['warning_message'] = f'⚠️ HIGH RISK TRANSACTION DETECTED! Risk Score: {risk_score:.1f}%. This transaction shows suspicious patterns. Do you want to proceed?'
                response_data['message'] = f'Transaction created but requires confirmation due to high fraud risk. Risk score: {risk_score:.1f}%'
            elif risk_score >= 50:
                response_data['requires_confirmation'] = True
                response_data['warning_message'] = f'⚠️ MEDIUM RISK TRANSACTION DETECTED! Risk Score: {risk_score:.1f}%. Please review before proceeding.'
                response_data['message'] = f'Transaction created but requires confirmation due to medium fraud risk. Risk score: {risk_score:.1f}%'
            elif insufficient_balance and risk_score >= 50:
                response_data['message'] = f'High-risk transaction recorded for fraud monitoring (insufficient balance). Risk score: {risk_score:.1f}%'
            elif transaction_status == 'completed':
                response_data['message'] = f'Transaction successful! Risk score: {risk_score:.1f}%'
            else:
                response_data['message'] = f'Transaction processed. Risk score: {risk_score:.1f}%'
            
            return JsonResponse(response_data)
            
        except BankAccount.DoesNotExist:
            return JsonResponse({
                'success': False,
                'error': 'Bank account not found'
            }, status=404)
        except json.JSONDecodeError:
            return JsonResponse({
                'success': False,
                'error': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    else:
        return JsonResponse({
            'success': False,
            'error': 'Only POST method allowed'
        }, status=405)

@login_required
def api_transaction_history(request):
    """API endpoint to get transaction history"""
    try:
        # Get filter parameters
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        status = request.GET.get('status', '')
        search = request.GET.get('search', '')
        
        # Build query - include all transaction statuses including pending_fraud_review
        transactions = BankTransaction.objects.filter(sender__user=request.user)
        
        # Apply search filter if provided
        if search:
            transactions = transactions.filter(
                Q(reference_id__icontains=search) |
                Q(receiver_account_number__icontains=search) |
                Q(receiver_bank_name__icontains=search) |
                Q(remarks__icontains=search) |
                Q(amount__icontains=search)
            )
        
        if status:
            transactions = transactions.filter(status=status)
        else:
            # Show all transactions including pending fraud review
            transactions = transactions.filter(status__in=['completed', 'pending_fraud_review', 'failed', 'cancelled'])
        
        # Get total count
        total_count = transactions.count()
        
        # Debug info
        print(f"User: {request.user.username}")
        print(f"User ID: {request.user.id}")
        print(f"Total transactions found: {total_count}")
        print(f"Bank accounts for user: {BankAccount.objects.filter(user=request.user).count()}")
        
        # List all transactions for debugging
        all_transactions = BankTransaction.objects.filter(sender__user=request.user)
        print(f"All transactions for user: {list(all_transactions.values('id', 'amount', 'status', 'sender_id'))}")
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        transactions = transactions[start:end]
        
        # Prepare transaction data
        transactions_data = []
        for tx in transactions:
            tx_data = {
                'id': tx.id,
                'reference_id': tx.reference_id,
                'amount': float(tx.amount),
                # Use field names the frontend expects
                'receiver_account_number': tx.receiver_account_number,
                'receiver_bank_name': tx.receiver_bank_name,
                'status': tx.status,
                'risk_percentage': tx.risk_percentage,
                'is_fraudulent': tx.is_fraudulent,
                'transaction_date': tx.transaction_date.isoformat(),
                'remarks': tx.remarks,
                'ip_address': tx.ip_address,
                'device_id': tx.device_id,
                'fraud_detection_results': tx.location_data if tx.location_data else None,
                'ml_prediction_confidence': tx.ml_prediction_confidence
            }
            transactions_data.append(tx_data)
        
        return JsonResponse({
            'success': True,
            'transactions': transactions_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            },
            'debug_info': {
                'user': request.user.username,
                'total_transactions': total_count,
                'bank_accounts_count': BankAccount.objects.filter(user=request.user).count()
            }
        })
        
    except Exception as e:
        print(f"Error in transaction history: {e}")
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

# Keep the existing predict endpoint for backward compatibility
@csrf_exempt
def predict(request):
    """API endpoint for fraud prediction"""
    if request.method == 'POST':
        try:
            # Parse JSON data from request
            data = json.loads(request.body)
            
            # Ensure required fields are present
            required_fields = ['cc_num', 'merchant', 'category', 'amount']
            missing_fields = [field for field in required_fields if field not in data]
            
            if missing_fields:
                return JsonResponse({
                    'error': f"Missing required fields: {', '.join(missing_fields)}"
                }, status=400)
            
            # Add current timestamp if not provided
            if 'trans_date_time' not in data:
                data['trans_date_time'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                
            # Fill in default values for missing fields
            if 'merch_lat' not in data and 'lat' in data:
                data['merch_lat'] = data['lat'] + np.random.uniform(-0.5, 0.5)
            if 'merch_long' not in data and 'long' in data:
                data['merch_long'] = data['long'] + np.random.uniform(-0.5, 0.5)
            
            # Try to use ML model, fallback to simple prediction
            try:
                # Ensure model is loaded
                if fraud_model.model is None:
                    try:
                        fraud_model.load_model()
                    except:
                        # Train model if it doesn't exist
                        fraud_model.train()
                
                # Make prediction with ML model
                is_fraud, fraud_prob = fraud_model.predict(data)
            except Exception as e:
                print(f"ML model prediction failed: {e}")
                # Use fallback prediction
                is_fraud, fraud_prob = simple_fraud_prediction(data)
            
            # Prepare response
            response = {
                'is_fraud': bool(is_fraud),
                'fraud_probability': round(float(fraud_prob) * 100, 2),
                'risk_level': 'high' if fraud_prob > 0.7 else 'medium' if fraud_prob > 0.3 else 'low'
            }
            
            return JsonResponse(response)
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Invalid JSON data'}, status=400)
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)
    else:
        # GET request - return API usage instructions
        return JsonResponse({
            'message': 'Fraud Detection API',
            'usage': {
                'method': 'POST',
                'content_type': 'application/json',
                'required_fields': ['cc_num', 'merchant', 'category', 'amount'],
                'optional_fields': ['lat', 'long', 'city_pop', 'state', 'zip_code', 'trans_date_time']
            }
        })

@login_required
@csrf_exempt
def get_account_holder_details(request):
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            account_number = data.get('account_number')
            bank_name = data.get('bank_name')
            ifsc_code = data.get('ifsc_code')
            
            if not all([account_number, bank_name, ifsc_code]):
                return JsonResponse({
                    'status': 'error',
                    'message': 'Please provide all required fields'
                }, status=400)
            
            account = BankAccount.objects.filter(
                account_number=account_number,
                bank_name=bank_name,
                ifsc_code=ifsc_code
            ).first()
            
            if account:
                return JsonResponse({
                    'status': 'success',
                    'data': {
                        'account_holder_name': account.account_holder_name,
                        'bank_name': account.bank_name,
                        'ifsc_code': account.ifsc_code
                    }
                })
            else:
                return JsonResponse({
                    'status': 'not_found',
                    'message': 'Account not found. Please verify the details.'
                })
                
        except json.JSONDecodeError:
            return JsonResponse({
                'status': 'error',
                'message': 'Invalid JSON data'
            }, status=400)
        except Exception as e:
            return JsonResponse({
                'status': 'error',
                'message': str(e)
            }, status=500)
    else:
        return JsonResponse({
            'status': 'error',
            'message': 'Only POST method allowed'
        }, status=405)

# Legacy template rendering functions (kept for backward compatibility but will be removed)
@login_required
def home(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def dashboard(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def detect_fraud(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def profile(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def add_bank_account(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def make_transaction(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def transaction_history(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def user_login(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def user_logout(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def register(request):
    return JsonResponse({'error': 'Use React frontend'}, status=400)

@login_required
def api_audit_logs(request):
    """API endpoint to get audit logs with filtering - shows only current user's logs"""
    try:
        # Get filter parameters
        search = request.GET.get('search', '')
        action = request.GET.get('action', '')
        severity = request.GET.get('severity', '')
        user = request.GET.get('user', '')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        
        # Build query - filter by current user only
        audit_logs = AuditLog.objects.select_related('user').filter(user=request.user)
        
        if search:
            audit_logs = audit_logs.filter(
                Q(description__icontains=search) |
                Q(action__icontains=search) |
                Q(user__username__icontains=search)
            )
        
        if action:
            audit_logs = audit_logs.filter(action=action)
        
        if severity:
            audit_logs = audit_logs.filter(severity=severity)
        
        if user:
            audit_logs = audit_logs.filter(user__username__icontains=user)
        
        if start_date:
            audit_logs = audit_logs.filter(created_at__gte=start_date)
        
        if end_date:
            audit_logs = audit_logs.filter(created_at__lte=end_date)
        
        # Get total count
        total_count = audit_logs.count()
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        audit_logs = audit_logs[start:end]
        
        # Prepare audit log data
        audit_logs_data = []
        for log in audit_logs:
            log_data = {
                'id': log.id,
                'user': log.user.username if log.user else 'System',
                'action': log.action,
                'description': log.description,
                'severity': log.severity,
                'ip_address': log.ip_address,
                'created_at': log.created_at.isoformat(),
                'metadata': log.metadata
            }
            audit_logs_data.append(log_data)
        
        return JsonResponse({
            'success': True,
            'audit_logs': audit_logs_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_performance_metrics(request):
    """API endpoint to get performance metrics"""
    try:
        # Get current metrics
        current_metrics = performance_monitor.get_current_metrics()
        
        # Get historical data for charts
        cpu_history = performance_monitor.get_metrics_history('cpu_usage', hours=1)
        memory_history = performance_monitor.get_metrics_history('memory_usage', hours=1)
        
        # Get performance summary
        performance_summary = performance_monitor.get_performance_summary()
        
        return JsonResponse({
            'success': True,
            'metrics': {
                'current': current_metrics,
                'cpu_history': cpu_history,
                'memory_history': memory_history,
                'trends': performance_summary.get('trends', {}),
                'alerts': performance_summary.get('alerts', [])
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_performance_summary(request):
    """API endpoint to get performance summary"""
    try:
        summary = performance_monitor.get_performance_summary()
        
        return JsonResponse({
            'success': True,
            'summary': summary
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_cache_stats(request):
    """API endpoint to get cache statistics"""
    try:
        stats = cache_service.get_cache_stats()
        
        return JsonResponse({
            'success': True,
            'stats': stats
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_clear_cache(request):
    """API endpoint to clear cache"""
    try:
        data = json.loads(request.body)
        cache_type = data.get('cache_type', 'all')
        
        if cache_type == 'all':
            cache_service.clear_all_cache()
        elif cache_type == 'user':
            cache_service.clear_all_user_cache()
        elif cache_type == 'admin':
            cache_service.clear_all_admin_cache()
        
        return JsonResponse({
            'success': True,
            'message': f'Cache cleared successfully: {cache_type}'
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_export_transaction_report(request):
    """API endpoint to export transaction report"""
    try:
        print("Transaction report export requested")
        format_type = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        user_id = request.GET.get('user_id', '')
        
        print(f"Export params: format={format_type}, start_date={start_date}, end_date={end_date}, user_id={user_id}")
        
        # Parse dates
        start_dt = None
        end_dt = None
        
        if start_date:
            start_dt = datetime.strptime(start_date, '%Y-%m-%d')
        if end_date:
            end_dt = datetime.strptime(end_date, '%Y-%m-%d')
        
        # Get user
        if user_id:
            user = CustomUser.objects.get(id=user_id)
        else:
            user = request.user
        
        print(f"User: {user.username}")
        
        # Get transactions directly from database
        transactions = BankTransaction.objects.filter(sender__user=user).order_by('-transaction_date')
        
        # Apply date filters if provided
        if start_dt:
            transactions = transactions.filter(transaction_date__gte=start_dt)
        if end_dt:
            # Make end date inclusive by advancing to next day and using lt
            from datetime import timedelta as _td
            transactions = transactions.filter(transaction_date__lt=(end_dt + _td(days=1)))
        
        print(f"Found {transactions.count()} transactions")
        
        # Prepare report data
        report_data = []
        for transaction in transactions:
            report_data.append({
                'Transaction ID': transaction.id,
                'Date & Time': transaction.transaction_date.strftime('%Y-%m-%d %H:%M:%S'),
                'Amount': float(transaction.amount),
                'Receiver Account': transaction.receiver_account_number,
                'Receiver Bank': transaction.receiver_bank_name,
                'Status': transaction.status,
                'Risk Percentage': float(transaction.risk_percentage) if transaction.risk_percentage else 0,
                'Risk Level': 'High' if transaction.risk_percentage and transaction.risk_percentage > 70 else 'Medium' if transaction.risk_percentage and transaction.risk_percentage > 30 else 'Low',
                'Remarks': transaction.remarks or '',
                'IP Address': transaction.ip_address or '',
                'Device ID': transaction.device_id or '',
                'Created At': transaction.transaction_date.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        # If no transactions found, return a single informative row instead of static sample data
        if not report_data:
            print("No transactions found for given criteria")
            report_data = [
                {
                    'Message': 'No transactions found for the selected period',
                    'Username': user.username,
                    'Start Date': start_dt.strftime('%Y-%m-%d') if start_dt else 'All Time',
                    'End Date': end_dt.strftime('%Y-%m-%d') if end_dt else 'All Time',
                    'Generated At': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                }
            ]
        
        print(f"Prepared {len(report_data)} rows of data for export")
        
        # Generate report based on format
        if format_type == 'excel':
            result = report_service._export_to_excel(report_data, f"transaction_report_{user.username}")
        elif format_type == 'pdf':
            result = report_service._export_to_pdf(report_data, f"transaction_report_{user.username}", user)
        elif format_type == 'csv':
            result = report_service._export_to_csv(report_data, f"transaction_report_{user.username}")
        elif format_type == 'json':
            result = report_service._export_to_json(report_data, f"transaction_report_{user.username}")
        else:
            raise ValueError(f"Unsupported format: {format_type}")
        
        if result is None:
            raise Exception("Report generation failed")
        
        print("Report export successful")
        return result
        
    except Exception as e:
        print(f"Export error: {e}")
        import traceback
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_export_audit_log_report(request):
    """API endpoint to export audit log report"""
    try:
        # Get filter parameters
        format_type = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        action = request.GET.get('action', '')
        severity = request.GET.get('severity', '')
        user = request.GET.get('user', '')  # username substring
        user_id = request.GET.get('user_id', '')
        username = request.GET.get('username', '')
        search = request.GET.get('search', '')
        selected_logs = request.GET.get('selected_logs', '')
        
        # Normalize dates (keep only YYYY-MM-DD) in case frontend sends ISO strings
        if start_date:
            start_date = start_date[:10]
        if end_date:
            end_date = end_date[:10]

        # Debug: log incoming params
        try:
            print(f"Audit export params: format={format_type}, start_date={start_date}, end_date={end_date}, action={action}, severity={severity}, user={user}, user_id={user_id}, username={username}, search={search}, selected_logs={selected_logs}")
        except Exception:
            pass
        
        # Parse selected logs
        log_ids = []
        if selected_logs:
            log_ids = [int(id.strip()) for id in selected_logs.split(',') if id.strip()]
        
        # Build query - Filter by user if not admin
        if request.user.is_staff or request.user.is_superuser:
            # Admin can see all audit logs
            audit_logs = AuditLog.objects.select_related('user').all().order_by('-created_at')
        else:
            # Regular users can only see their own audit logs
            audit_logs = AuditLog.objects.select_related('user').filter(user=request.user).order_by('-created_at')
        
        try:
            print(f"Initial audit logs count: {audit_logs.count()}")
        except Exception:
            pass
        
        if log_ids:
            audit_logs = audit_logs.filter(id__in=log_ids)
        else:
            if action:
                # Support comma-separated actions
                actions = [a.strip() for a in action.split(',') if a.strip()]
                audit_logs = audit_logs.filter(action__in=actions)
            
            if severity:
                severities = [s.strip() for s in severity.split(',') if s.strip()]
                audit_logs = audit_logs.filter(severity__in=severities)
            
            # Only apply user filters for admin users
            if request.user.is_staff or request.user.is_superuser:
                if user:
                    audit_logs = audit_logs.filter(user__username__icontains=user)
                if username:
                    audit_logs = audit_logs.filter(user__username__icontains=username)
                if user_id:
                    try:
                        audit_logs = audit_logs.filter(user__id=int(user_id))
                    except Exception:
                        pass

            if search:
                audit_logs = audit_logs.filter(
                    Q(description__icontains=search) |
                    Q(action__icontains=search) |
                    Q(user__username__icontains=search)
                )
            
            if start_date:
                # Filter by date component to avoid timezone issues
                audit_logs = audit_logs.filter(created_at__date__gte=start_date)
            
            if end_date:
                audit_logs = audit_logs.filter(created_at__date__lte=end_date)
        try:
            print(f"Filtered audit logs count: {audit_logs.count()}")
        except Exception:
            pass
        
        # Prepare report data
        report_data = []
        for log in audit_logs:
            report_data.append({
                'ID': log.id,
                'Timestamp': log.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'User': log.user.username if log.user else 'System',
                'Action': log.action,
                'Description': log.description,
                'Severity': log.severity,
                'IP Address': log.ip_address or 'N/A',
                'Session ID': log.session_id or 'N/A',
                'Response Time': f"{log.response_time:.2f}ms" if log.response_time else 'N/A'
            })
        
        # Add a helpful row when no data is found
        if not report_data:
            report_data = [{
                'Message': 'No audit logs found for the selected criteria',
                'Start Date': start_date or 'All Time',
                'End Date': end_date or 'All Time',
                'Generated At': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            }]
        
        # Log export action into audit logs
        try:
            export_count = len(report_data)
            # If we inserted the no-data message, real count is 0
            if export_count == 1 and 'Message' in report_data[0]:
                export_count = 0
            log_audit_event(
                request.user,
                'data_export',
                f'Audit log report exported as {format_type.upper()} with {export_count} rows',
                metadata={
                    'report': 'audit_log',
                    'format': format_type,
                    'filters': {
                        'start_date': start_date,
                        'end_date': end_date,
                        'action': action,
                        'severity': severity,
                        'user': user,
                        'user_id': user_id,
                        'username': username,
                        'search': search,
                        'selected_logs': selected_logs,
                    },
                    'row_count': export_count,
                },
                request=request,
            )
        except Exception:
            pass
        
        # Generate report
        if format_type == 'excel':
            return report_service._export_to_excel(report_data, "audit_log_report")
        elif format_type == 'pdf':
            return report_service._export_to_pdf(report_data, "audit_log_report")
        elif format_type == 'csv':
            return report_service._export_to_csv(report_data, "audit_log_report")
        elif format_type == 'json':
            return report_service._export_to_json(report_data, "audit_log_report")
        else:
            raise ValueError(f"Unsupported format: {format_type}")
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_export_fraud_analysis_report(request):
    """API endpoint to export fraud analysis report"""
    try:
        format_type = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        
        # Parse dates
        start_dt = None
        end_dt = None
        
        if start_date:
            start_dt = datetime.strptime(start_date, '%Y-%m-%d')
        if end_date:
            end_dt = datetime.strptime(end_date, '%Y-%m-%d')
        
        # Generate report
        return report_service.generate_fraud_analysis_report(start_dt, end_dt, format_type)
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_export_user_activity_report(request):
    """API endpoint to export user activity report"""
    try:
        format_type = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        user_id = request.GET.get('user_id', '')
        
        # Parse dates
        start_dt = None
        end_dt = None
        
        if start_date:
            start_dt = datetime.strptime(start_date, '%Y-%m-%d')
        if end_date:
            end_dt = datetime.strptime(end_date, '%Y-%m-%d')
        
        # Get user
        if user_id:
            user = CustomUser.objects.get(id=user_id)
        else:
            user = request.user
        
        # Generate report
        return report_service.generate_user_activity_report(user, start_dt, end_dt, format_type)
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_update_profile(request):
    """API endpoint to update user profile"""
    try:
        data = json.loads(request.body)
        user = request.user
        
        # Update allowed fields
        if 'email' in data:
            user.email = data['email']
        if 'phone_number' in data:
            user.phone_number = data['phone_number']
        if 'email_notifications' in data:
            user.email_notifications = data['email_notifications']
        if 'sms_notifications' in data:
            user.sms_notifications = data['sms_notifications']
        
        user.save()
        
        # Log audit event
        log_audit_event(user, 'profile_updated', 'User profile updated', request=request)
        
        return JsonResponse({
            'success': True,
            'message': 'Profile updated successfully',
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'phone_number': user.phone_number,
                'email_notifications': user.email_notifications,
                'sms_notifications': user.sms_notifications
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_update_notification_settings(request):
    """API endpoint to update notification settings"""
    try:
        data = json.loads(request.body)
        user = request.user
        
        # Update notification settings
        if 'email_notifications' in data:
            user.email_notifications = data['email_notifications']
        if 'sms_notifications' in data:
            user.sms_notifications = data['sms_notifications']
        
        user.save()
        
        # Log audit event
        log_audit_event(user, 'notification_settings_updated', 'Notification settings updated', request=request)
        
        return JsonResponse({
            'success': True,
            'message': 'Notification settings updated successfully',
            'settings': {
                'email_notifications': user.email_notifications,
                'sms_notifications': user.sms_notifications
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_test_connection(request):
    """API endpoint to test connection and system status"""
    try:
        # Check database connection
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        
        # Check ML model status
        model_status = "loaded" if fraud_model.model is not None else "not_loaded"
        
        # Check cache status
        cache_status = "available" if cache_service.get('test_key', 'test_value') == 'test_value' else "unavailable"
        
        return JsonResponse({
            'success': True,
            'status': 'healthy',
            'services': {
                'database': 'connected',
                'ml_model': model_status,
                'cache': cache_status
            },
            'message': 'All systems operational'
        })
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@csrf_exempt
def api_simple_test(request):
    """Simple test endpoint that doesn't require authentication"""
    return JsonResponse({
        'success': True,
        'message': 'Backend is working!',
        'timestamp': datetime.now().isoformat()
    })

@login_required
@csrf_exempt
def api_create_sample_transactions(request):
    """Create sample transactions for testing"""
    try:
        # Create sample transactions for the current user
        user = request.user
        
        # Check if user has a bank account
        try:
            bank_account = BankAccount.objects.get(user=user, is_primary=True)
        except BankAccount.DoesNotExist:
            # Create a default bank account if none exists
            bank_account = BankAccount.objects.create(
                user=user,
                account_holder_name=f'{user.first_name} {user.last_name}',
                account_number=f'{random.randint(1000000000, 9999999999)}',
                bank_name='HDFC Bank',
                ifsc_code='HDFC0001234',
                branch_name='Mumbai Branch',
                mobile_number=user.phone_number or '9876543210',
                current_balance=1000000,
                is_primary=True
            )
        
        # Create sample transactions
        sample_transactions = [
            {
                'amount': 1500.00,
                'receiver_account_number': '1234567890',
                'receiver_bank_name': 'HDFC Bank',
                'receiver_ifsc_code': 'HDFC0001234',
                'status': 'completed',
                'risk_percentage': 25.5,
                'remarks': 'Sample transaction for testing',
                'ip_address': '192.168.1.1',
                'device_id': 'DEVICE-001'
            },
            {
                'amount': 2500.00,
                'receiver_account_number': '0987654321',
                'receiver_bank_name': 'ICICI Bank',
                'receiver_ifsc_code': 'ICIC0005678',
                'status': 'completed',
                'risk_percentage': 75.2,
                'remarks': 'Sample high-risk transaction',
                'ip_address': '103.234.220.197',
                'device_id': 'DEVICE-002'
            },
            {
                'amount': 500.00,
                'receiver_account_number': '5555666677',
                'receiver_bank_name': 'SBI Bank',
                'receiver_ifsc_code': 'SBIN0009012',
                'status': 'pending',
                'risk_percentage': 45.8,
                'remarks': 'Sample pending transaction',
                'ip_address': '192.168.1.100',
                'device_id': 'DEVICE-003'
            }
        ]
        
        created_count = 0
        for sample in sample_transactions:
            transaction = BankTransaction.objects.create(
                sender=bank_account,
                receiver_account_number=sample['receiver_account_number'],
                receiver_bank_name=sample['receiver_bank_name'],
                receiver_ifsc_code=sample['receiver_ifsc_code'],
                amount=sample['amount'],
                remarks=sample['remarks'],
                status=sample['status'],
                risk_percentage=sample['risk_percentage'],
                device_id=sample['device_id'],
                ip_address=sample['ip_address'],
                transaction_type='transfer',
                category='shopping'
            )
            created_count += 1
        
        return JsonResponse({
            'success': True,
            'message': f'Created {created_count} sample transactions',
            'transactions_created': created_count
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_test_report_download(request):
    """Test endpoint for report download"""
    try:
        format_type = request.GET.get('format', 'excel')
        
        # Create simple test data
        test_data = [
            {
                'Test Column 1': 'Test Value 1',
                'Test Column 2': 'Test Value 2',
                'Test Column 3': 'Test Value 3'
            },
            {
                'Test Column 1': 'Test Value 4',
                'Test Column 2': 'Test Value 5',
                'Test Column 3': 'Test Value 6'
            }
        ]
        
        # Generate report based on format
        if format_type == 'excel':
            return report_service._export_to_excel(test_data, "test_report")
        elif format_type == 'csv':
            return report_service._export_to_csv(test_data, "test_report")
        elif format_type == 'json':
            return report_service._export_to_json(test_data, "test_report")
        else:
            raise ValueError(f"Unsupported format: {format_type}")
        
    except Exception as e:
        print(f"Test report error: {e}")
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_profile_update(request):
    """API endpoint to update user profile"""
    if request.method == 'POST':
        try:
            print(f"Profile update request received for user: {request.user.username}")
            data = json.loads(request.body)
            print(f"Profile update data: {data}")
            user = request.user
            
            # Update user fields
            if 'first_name' in data:
                user.first_name = data['first_name']
            if 'last_name' in data:
                user.last_name = data['last_name']
            if 'email' in data:
                user.email = data['email']
            if 'phone_number' in data:
                user.phone_number = data['phone_number']
            if 'email_notifications' in data:
                user.email_notifications = data['email_notifications']
            if 'sms_notifications' in data:
                user.sms_notifications = data['sms_notifications']
            
            user.save()
            print(f"User profile saved successfully")
            
            # Log the profile update
            try:
                log_audit_event(user, 'profile_update', f'User {user.username} updated their profile', request=request)
                print("Audit log created successfully")
            except Exception as audit_error:
                print(f"Audit log error (non-critical): {audit_error}")
            
            return JsonResponse({
                'success': True,
                'message': 'Profile updated successfully',
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'phone_number': user.phone_number,
                    'email_notifications': user.email_notifications,
                    'sms_notifications': user.sms_notifications,
                    'date_joined': user.date_joined.isoformat(),
                    'last_login': user.last_login.isoformat() if user.last_login else None,
                    'failed_login_attempts': user.failed_login_attempts
                }
            })
            
        except Exception as e:
            print(f"Profile update error: {e}")
            import traceback
            traceback.print_exc()
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    
    return JsonResponse({
        'success': False,
        'error': 'Method not allowed'
    }, status=405)

# Advanced ML and SMS API endpoints
@login_required
@user_passes_test(lambda u: u.is_staff)
def api_train_ml_model(request):
    """API endpoint to train/retrain ML model"""
    try:
        force_retrain = request.GET.get('force', 'false').lower() == 'true'
        
        success = advanced_ml_service.train_ensemble_model()
        
        if success:
            return JsonResponse({
                'success': True,
                'message': 'ML model trained successfully'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to train ML model'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_setup_ab_test(request):
    """API endpoint to setup A/B testing"""
    try:
        data = json.loads(request.body)
        model_a = data.get('model_a')
        model_b = data.get('model_b')
        traffic_split = data.get('traffic_split', 0.5)
        
        success = advanced_ml_service.setup_ab_test(model_a, model_b, traffic_split)
        
        if success:
            return JsonResponse({
                'success': True,
                'message': f'A/B test setup: {model_a} vs {model_b}'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to setup A/B test'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_get_ab_test_results(request):
    """API endpoint to get A/B test results"""
    try:
        results = advanced_ml_service.get_ab_test_results()
        
        if results:
            return JsonResponse({
                'success': True,
                'results': results
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'No A/B test results available'
            }, status=404)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_get_ml_performance(request):
    """API endpoint to get ML model performance"""
    try:
        model_name = request.GET.get('model_name')
        performance = advanced_ml_service.get_model_performance(model_name)
        
        if performance:
            return JsonResponse({
                'success': True,
                'performance': performance
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Model performance not found'
            }, status=404)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_generate_ml_report(request):
    """API endpoint to generate ML performance report"""
    try:
        report = advanced_ml_service.generate_performance_report()
        
        if report:
            return JsonResponse({
                'success': True,
                'report': report
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to generate ML report'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_test_sms_service(request):
    """API endpoint to test SMS service"""
    try:
        test_result = sms_service.test_connection()
        
        return JsonResponse({
            'success': True,
            'test_result': test_result
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(lambda u: u.is_staff)
def api_send_test_sms(request):
    """API endpoint to send test SMS"""
    try:
        data = json.loads(request.body)
        phone_number = data.get('phone_number')
        message = data.get('message', 'Test SMS from Fraud Detection System')
        
        if not phone_number:
            return JsonResponse({
                'success': False,
                'error': 'Phone number is required'
            }, status=400)
        
        success = sms_service.send_sms(phone_number, message, request.user)
        
        if success:
            return JsonResponse({
                'success': True,
                'message': 'Test SMS sent successfully'
            })
        else:
            return JsonResponse({
                'success': False,
                'error': 'Failed to send test SMS'
            }, status=500)
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_get_real_time_stats(request):
    """API endpoint to get real-time statistics"""
    try:
        from django.utils import timezone
        from datetime import timedelta
        
        now = timezone.now()
        last_hour = now - timedelta(hours=1)
        last_24h = now - timedelta(hours=24)
        
        # Get real-time statistics
        hourly_transactions = BankTransaction.objects.filter(
            transaction_date__gte=last_hour
        ).count()
        
        hourly_fraud = BankTransaction.objects.filter(
            transaction_date__gte=last_hour,
            is_fraudulent=True
        ).count()
        
        daily_transactions = BankTransaction.objects.filter(
            transaction_date__gte=last_24h
        ).count()
        
        daily_fraud = BankTransaction.objects.filter(
            transaction_date__gte=last_24h,
            is_fraudulent=True
        ).count()
        
        # Get active users
        active_users = CustomUser.objects.filter(
            last_activity__gte=last_hour
        ).count()
        
        # Get system alerts
        recent_alerts = Notification.objects.filter(
            created_at__gte=last_hour,
            priority__in=['high', 'critical']
        ).count()
        
        stats = {
            'hourly_transactions': hourly_transactions,
            'hourly_fraud': hourly_fraud,
            'hourly_fraud_rate': (hourly_fraud / hourly_transactions * 100) if hourly_transactions > 0 else 0,
            'daily_transactions': daily_transactions,
            'daily_fraud': daily_fraud,
            'daily_fraud_rate': (daily_fraud / daily_transactions * 100) if daily_transactions > 0 else 0,
            'active_users': active_users,
            'recent_alerts': recent_alerts,
            'timestamp': now.isoformat()
        }
        
        return JsonResponse({
            'success': True,
            'stats': stats
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_change_password(request):
    """API endpoint to change user password"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            user = request.user
            
            current_password = data.get('current_password')
            new_password = data.get('new_password')
            
            if not current_password or not new_password:
                return JsonResponse({
                    'success': False,
                    'error': 'Current password and new password are required'
                }, status=400)
            
            # Verify current password
            if not user.check_password(current_password):
                return JsonResponse({
                    'success': False,
                    'error': 'Current password is incorrect'
                }, status=400)
            
            # Validate new password
            if len(new_password) < 8:
                return JsonResponse({
                    'success': False,
                    'error': 'New password must be at least 8 characters long'
                }, status=400)
            
            # Set new password
            user.set_password(new_password)
            user.save()
            
            # Keep the user logged in after password change
            update_session_auth_hash(request, user)
            
            # Log the password change
            log_audit_event(user, 'password_change', f'User {user.username} changed their password', request=request)
            
            return JsonResponse({
                'success': True,
                'message': 'Password changed successfully'
            })
            
        except Exception as e:
            print(f"Password change error: {e}")
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    
    return JsonResponse({
        'success': False,
        'error': 'Method not allowed'
    }, status=405)

@login_required
def api_advanced_features(request):
    """API endpoint to get advanced fraud detection features for a transaction"""
    try:
        data = json.loads(request.body)
        
        # Calculate advanced features
        advanced_features = calculate_advanced_features(
            request.user, 
            data, 
            data.get('amount', 0), 
            get_client_ip(request), 
            get_or_create_device_id(request)
        )
        
        return JsonResponse({
            'success': True,
            'features': advanced_features
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_risk_analysis(request):
    """API endpoint to get detailed risk analysis for a transaction"""
    try:
        data = json.loads(request.body)
        amount = float(data.get('amount', 0))
        ip_address = get_client_ip(request)
        device_id = get_or_create_device_id(request)
        
        # Calculate detailed risk breakdown
        risk_analysis = {
            'total_risk_score': 0,
            'risk_factors': {
                'amount_risk': min((amount / 100000) * 30, 30),
                'security_risk': min(request.session.get('failed_login_attempts', 0) * 10, 20),
                'location_risk': 15 if data.get('location', 'Unknown') != 'Unknown' else 0,
                'time_risk': 10 if datetime.now().hour < 6 or datetime.now().hour > 22 else 5,
                'device_risk': calculate_device_risk(device_id, request.user),
                'ip_risk': calculate_ip_risk(ip_address),
                'velocity_risk': calculate_velocity_risk(request.user, amount),
                'amount_pattern_risk': calculate_amount_pattern_risk(amount)
            },
            'recommendations': []
        }
        
        # Calculate total risk
        risk_analysis['total_risk_score'] = sum(risk_analysis['risk_factors'].values())
        
        # Add recommendations based on risk factors
        if risk_analysis['risk_factors']['amount_risk'] > 20:
            risk_analysis['recommendations'].append('High amount detected - consider additional verification')
        
        if risk_analysis['risk_factors']['time_risk'] > 5:
            risk_analysis['recommendations'].append('Unusual transaction time - monitor for suspicious activity')
        
        if risk_analysis['risk_factors']['device_risk'] > 5:
            risk_analysis['recommendations'].append('New device detected - consider additional authentication')
        
        return JsonResponse({
            'success': True,
            'risk_analysis': risk_analysis
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_confirm_transaction(request):
    """API endpoint to confirm high-risk transactions"""
    try:
        data = json.loads(request.body)
        transaction_id = data.get('transaction_id')
        confirmed = data.get('confirmed', False)
        
        # Get the transaction
        transaction = BankTransaction.objects.get(id=transaction_id, sender__user=request.user)
        
        if confirmed:
            # Update transaction status to completed
            transaction.status = 'completed'
            transaction.save()
            
            # Deduct balance from sender account
            sender_account = transaction.sender
            sender_account.current_balance = models.F('current_balance') - transaction.amount
            sender_account.save()
            
            # Log the confirmation
            log_audit_event(
                request.user, 
                'transaction_confirmed', 
                f'High-risk transaction {transaction_id} confirmed by user',
                {'transaction_id': transaction_id, 'risk_score': transaction.risk_percentage},
                request
            )
            
            return JsonResponse({
                'success': True,
                'message': 'Transaction confirmed and completed successfully'
            })
        else:
            # Mark transaction as cancelled
            transaction.status = 'cancelled'
            transaction.save()
            
            # Log the cancellation
            log_audit_event(
                request.user, 
                'transaction_cancelled', 
                f'High-risk transaction {transaction_id} cancelled by user',
                {'transaction_id': transaction_id, 'risk_score': transaction.risk_percentage},
                request
            )
            
            return JsonResponse({
                'success': True,
                'message': 'Transaction cancelled successfully'
            })
            
    except BankTransaction.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Transaction not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_test_transaction_creation(request):
    """Test endpoint to check transaction creation"""
    try:
        # Get user's bank account
        sender_account = BankAccount.objects.filter(user=request.user).first()
        if not sender_account:
            return JsonResponse({
                'success': False,
                'error': 'No bank account found for user'
            }, status=400)
        
        # Create a simple test transaction
        test_transaction = BankTransaction.objects.create(
            sender=sender_account,
            receiver=None,
            receiver_account_number='TEST123',
            receiver_bank_name='Test Bank',
            receiver_ifsc_code='TEST0001234',
            amount=100.0,
            remarks='Test transaction',
            status='completed',
            risk_percentage=10.0,
            enhanced_risk_score=10.0,
            is_fraudulent=False,
            device_id='test_device',
            ip_address='127.0.0.1',
            failed_login_attempts=0
        )
        
        return JsonResponse({
            'success': True,
            'message': f'Test transaction created with ID: {test_transaction.id}',
            'transaction_id': test_transaction.id
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
def api_feature_importance(request):
    """API endpoint to get feature importance for fraud detection"""
    try:
        # Feature importance based on the ML model
        feature_importance = {
            'amount': 0.25,
            'hour': 0.15,
            'distance': 0.12,
            'failed_attempts': 0.10,
            'device_trust': 0.08,
            'ip_risk': 0.08,
            'velocity': 0.07,
            'location': 0.06,
            'amount_pattern': 0.05,
            'merchant_risk': 0.04
        }
        
        return JsonResponse({
            'success': True,
            'feature_importance': feature_importance
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@csrf_exempt
def api_test_notification(request):
    """API endpoint to test notifications"""
    if request.method == 'POST':
        try:
            data = json.loads(request.body)
            notification_type = data.get('type', 'test')
            
            if notification_type == 'email':
                # Test email notification
                notification_service.send_email_notification(
                    request.user, 
                    'Test Email Notification', 
                    'This is a test email notification from the fraud detection system.'
                )
                message = 'Test email notification sent'
            elif notification_type == 'sms':
                # Test SMS notification
                if request.user.phone_number:
                    notification_service.send_sms_notification(
                        request.user.phone_number,
                        'Test SMS notification from fraud detection system',
                        request.user
                    )
                    message = 'Test SMS notification sent'
                else:
                    return JsonResponse({
                        'success': False,
                        'error': 'User does not have a phone number configured'
                    }, status=400)
            else:
                # Test general notification
                notification_service.create_notification(
                    request.user,
                    'test_notification',
                    'Test Notification',
                    'This is a test notification to verify the notification system is working.',
                    'low'
                )
                message = 'Test notification created'
            
            return JsonResponse({
                'success': True,
                'message': message
            })
        except Exception as e:
            return JsonResponse({
                'success': False,
                'error': str(e)
            }, status=500)
    
    return JsonResponse({
        'success': False,
        'error': 'Only POST method allowed'
    }, status=405)
