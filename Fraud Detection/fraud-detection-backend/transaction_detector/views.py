from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from .models import Transaction, FraudDetectionResult
import joblib
import pandas as pd
from datetime import datetime
import numpy as np
from django.contrib import messages
import json
import os

# Load the trained model and preprocessor with error handling
model = None
preprocessor = None

try:
    _td_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(_td_dir, 'transaction_fraud_model.pkl')
    preprocessor_path = os.path.join(_td_dir, 'transaction_fraud_preprocessor.pkl')
    
    if os.path.exists(model_path):
        import warnings
        with warnings.catch_warnings():
            warnings.filterwarnings("ignore", category=UserWarning)
            model = joblib.load(model_path)
    if os.path.exists(preprocessor_path):
        import warnings
        with warnings.catch_warnings():
            warnings.filterwarnings("ignore", category=UserWarning)
            preprocessor = joblib.load(preprocessor_path)
except Exception as e:
    print(f"Warning: Could not load pre-trained models: {e}")
    print("Models will be trained on-demand or use fallback prediction")

def get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0]
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip

def get_device_id(request):
    # In a real application, you would implement device fingerprinting
    # For now, we'll use user agent as a simple device identifier
    return request.META.get('HTTP_USER_AGENT', 'unknown')

def simple_fraud_prediction(amount, hour, failed_attempts, ip_address, device_id, location):
    """Simple fraud prediction when ML model is not available"""
    # Basic heuristics for fraud detection
    risk_score = 0
    
    # Amount factor (higher amounts = higher risk)
    if amount > 10000:
        risk_score += 30
    elif amount > 5000:
        risk_score += 20
    elif amount > 1000:
        risk_score += 10
    
    # Time factor (late night transactions = higher risk)
    if hour < 6 or hour > 22:
        risk_score += 15
    
    # Failed login attempts factor
    risk_score += failed_attempts * 5
    
    # Location factor (simplified)
    if location and 'unknown' in location.lower():
        risk_score += 10
    
    # Random factor for demonstration
    risk_score += np.random.randint(0, 20)
    
    # Cap at 95%
    return min(risk_score, 95)

@login_required
@csrf_exempt
@require_http_methods(["POST"])
def api_make_transaction(request):
    """API endpoint for making transactions"""
    try:
        data = json.loads(request.body)
        
        # Validate required fields
        if 'amount' not in data:
            return JsonResponse({
                'success': False,
                'error': 'Amount is required'
            }, status=400)
        
        amount = float(data['amount'])
        location = data.get('location', 'Unknown')
        
        # Create transaction record
        transaction = Transaction.objects.create(
            user=request.user,
            amount=amount,
            ip_address=get_client_ip(request),
            device_id=get_device_id(request),
            location=location,
            status='PENDING'
        )
        
        # Prepare data for fraud detection
        current_hour = datetime.now().hour
        failed_attempts = request.session.get('failed_login_attempts', 0)
        
        # Make prediction using available method
        if model is not None:
            try:
                # Create feature vector for prediction
                features = {
                    'amount': [amount],
                    'hour': [current_hour],
                    'failed_login_attempts': [failed_attempts],
                    'ip_address': [get_client_ip(request)],
                    'device_id': [get_device_id(request)],
                    'location': [location]
                }
                
                # Convert to DataFrame
                df = pd.DataFrame(features)
                
                # Make prediction
                risk_score = model.predict_proba(df)[0][1] * 100
            except Exception as e:
                print(f"ML model prediction failed: {e}")
                risk_score = simple_fraud_prediction(amount, current_hour, failed_attempts, 
                                                   get_client_ip(request), get_device_id(request), location)
        else:
            # Use simple prediction
            risk_score = simple_fraud_prediction(amount, current_hour, failed_attempts, 
                                               get_client_ip(request), get_device_id(request), location)
        
        is_fraudulent = risk_score > 75  # Consider transactions with >75% risk as fraudulent
        
        # Save fraud detection result
        fraud_result = FraudDetectionResult.objects.create(
            transaction=transaction,
            risk_percentage=risk_score,
            is_fraudulent=is_fraudulent,
            failed_login_attempts=failed_attempts
        )
        
        # Update transaction status
        transaction.status = 'SUCCESS' if not is_fraudulent else 'FAILED'
        transaction.save()
        
        if is_fraudulent:
            return JsonResponse({
                'success': False,
                'error': f'Transaction blocked: High fraud risk ({risk_score:.1f}%)',
                'risk_score': risk_score,
                'is_fraudulent': is_fraudulent
            }, status=400)
        
        return JsonResponse({
            'success': True,
            'message': f'Transaction successful! Fraud risk: {risk_score:.1f}%',
            'transaction': {
                'id': transaction.id,
                'amount': float(transaction.amount),
                'status': transaction.status,
                'created_at': transaction.created_at.isoformat(),
                'risk_score': risk_score,
                'is_fraudulent': is_fraudulent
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

@login_required
def api_transaction_history(request):
    """API endpoint for getting transaction history"""
    try:
        transactions = Transaction.objects.filter(user=request.user).order_by('-created_at')
        
        transaction_list = []
        for transaction in transactions:
            try:
                fraud_result = transaction.frauddetectionresult_set.first()
                transaction_data = {
                    'id': transaction.id,
                    'amount': float(transaction.amount),
                    'status': transaction.status,
                    'created_at': transaction.created_at.isoformat(),
                    'ip_address': transaction.ip_address,
                    'device_id': transaction.device_id,
                    'location': transaction.location,
                    'risk_score': fraud_result.risk_percentage if fraud_result else 0,
                    'is_fraudulent': fraud_result.is_fraudulent if fraud_result else False
                }
                transaction_list.append(transaction_data)
            except Exception as e:
                # Skip transactions with issues
                continue
        
        return JsonResponse({
            'success': True,
            'transactions': transaction_list
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

# Legacy template rendering functions (kept for backward compatibility but will be removed)
@login_required
def make_transaction(request):
    return JsonResponse({'error': 'Use /api/make-transaction endpoint'}, status=400)

@login_required
def transaction_history(request):
    return JsonResponse({'error': 'Use /api/transaction-history endpoint'}, status=400)
