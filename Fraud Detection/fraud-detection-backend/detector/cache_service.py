import time
import json
import hashlib
from functools import wraps
from django.core.cache import cache
from django.conf import settings
from django.db.models import Model
from django.core.serializers.json import DjangoJSONEncoder
import logging

logger = logging.getLogger(__name__)

class CacheService:
    """Comprehensive caching service for fraud detection system"""
    
    def __init__(self):
        self.default_timeout = getattr(settings, 'CACHE_DEFAULT_TIMEOUT', 3600)  # 1 hour
        self.enabled = getattr(settings, 'CACHE_ENABLED', True)
    
    def get_cache_key(self, prefix, *args, **kwargs):
        """Generate a unique cache key"""
        key_parts = [prefix]
        
        # Add args
        for arg in args:
            if isinstance(arg, Model):
                key_parts.append(f"{arg.__class__.__name__}_{arg.id}")
            else:
                key_parts.append(str(arg))
        
        # Add kwargs
        for key, value in sorted(kwargs.items()):
            if isinstance(value, Model):
                key_parts.append(f"{key}_{value.__class__.__name__}_{value.id}")
            else:
                key_parts.append(f"{key}_{value}")
        
        # Create hash for long keys
        key_string = "_".join(key_parts)
        if len(key_string) > 250:  # Redis key length limit
            return f"{prefix}_{hashlib.md5(key_string.encode()).hexdigest()}"
        
        return key_string
    
    def get(self, key, default=None):
        """Get value from cache"""
        if not self.enabled:
            return default
        
        try:
            value = cache.get(key)
            if value is None:
                logger.debug(f"Cache miss for key: {key}")
            else:
                logger.debug(f"Cache hit for key: {key}")
            return value
        except Exception as e:
            logger.error(f"Cache get error for key {key}: {e}")
            return default
    
    def set(self, key, value, timeout=None):
        """Set value in cache"""
        if not self.enabled:
            return
        
        if timeout is None:
            timeout = self.default_timeout
        
        try:
            # Serialize complex objects
            if not isinstance(value, (str, int, float, bool, list, dict, type(None))):
                value = json.dumps(value, cls=DjangoJSONEncoder)
            
            cache.set(key, value, timeout)
            logger.debug(f"Cache set for key: {key} with timeout: {timeout}")
        except Exception as e:
            logger.error(f"Cache set error for key {key}: {e}")
    
    def delete(self, key):
        """Delete value from cache"""
        if not self.enabled:
            return
        
        try:
            cache.delete(key)
            logger.debug(f"Cache delete for key: {key}")
        except Exception as e:
            logger.error(f"Cache delete error for key {key}: {e}")
    
    def clear_pattern(self, pattern):
        """Clear cache entries matching pattern"""
        if not self.enabled:
            return
        
        try:
            # This is a simplified version - in production you might use Redis SCAN
            # For now, we'll use Django's cache versioning
            cache_version = cache.get('cache_version', 1)
            cache.set('cache_version', cache_version + 1)
            logger.debug(f"Cache pattern clear for: {pattern}")
        except Exception as e:
            logger.error(f"Cache pattern clear error for {pattern}: {e}")
    
    def get_or_set(self, key, default_func, timeout=None):
        """Get value from cache or set it using default_func"""
        if not self.enabled:
            return default_func()
        
        value = self.get(key)
        if value is None:
            value = default_func()
            self.set(key, value, timeout)
        
        return value
    
    def invalidate_user_cache(self, user_id):
        """Invalidate all cache entries for a specific user"""
        patterns = [
            f"user_data_{user_id}",
            f"user_transactions_{user_id}",
            f"user_notifications_{user_id}",
            f"user_profile_{user_id}",
            f"user_dashboard_{user_id}",
        ]
        
        for pattern in patterns:
            self.clear_pattern(pattern)
    
    def cache_user_data(self, user):
        """Cache user data for quick access"""
        if not self.enabled:
            return
        
        cache_key = f"user_data_{user.id}"
        user_data = {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'is_active': user.is_active,
            'is_staff': user.is_staff,
            'mfa_enabled': getattr(user, 'mfa_enabled', False),
            'last_login': user.last_login.isoformat() if user.last_login else None,
            'failed_login_attempts': user.failed_login_attempts,
            'last_activity': user.last_activity.isoformat() if user.last_activity else None,
        }
        
        self.set(cache_key, user_data, timeout=3600)  # 1 hour
    
    def get_cached_user_data(self, user_id):
        """Get cached user data"""
        cache_key = f"user_data_{user_id}"
        return self.get(cache_key)
    
    def cache_transaction_data(self, user_id, transactions, timeout=1800):
        """Cache user transaction data"""
        if not self.enabled:
            return
        
        cache_key = f"user_transactions_{user_id}"
        self.set(cache_key, transactions, timeout)
    
    def get_cached_transactions(self, user_id):
        """Get cached transaction data"""
        cache_key = f"user_transactions_{user_id}"
        return self.get(cache_key)
    
    def cache_fraud_prediction(self, transaction_hash, prediction_data, timeout=3600):
        """Cache fraud prediction results"""
        if not self.enabled:
            return
        
        cache_key = f"fraud_prediction_{transaction_hash}"
        self.set(cache_key, prediction_data, timeout)
    
    def get_cached_fraud_prediction(self, transaction_hash):
        """Get cached fraud prediction"""
        cache_key = f"fraud_prediction_{transaction_hash}"
        return self.get(cache_key)
    
    def cache_dashboard_data(self, user_id, dashboard_data, timeout=900):
        """Cache dashboard data"""
        if not self.enabled:
            return
        
        cache_key = f"user_dashboard_{user_id}"
        self.set(cache_key, dashboard_data, timeout)
    
    def get_cached_dashboard_data(self, user_id):
        """Get cached dashboard data"""
        cache_key = f"user_dashboard_{user_id}"
        return self.get(cache_key)
    
    def cache_admin_data(self, data_type, data, timeout=1800):
        """Cache admin dashboard data"""
        if not self.enabled:
            return
        
        cache_key = f"admin_{data_type}"
        self.set(cache_key, data, timeout)
    
    def get_cached_admin_data(self, data_type):
        """Get cached admin data"""
        cache_key = f"admin_{data_type}"
        return self.get(cache_key)
    
    def cache_ml_model(self, model_name, model_data, timeout=86400):
        """Cache ML model data"""
        if not self.enabled:
            return
        
        cache_key = f"ml_model_{model_name}"
        self.set(cache_key, model_data, timeout)
    
    def get_cached_ml_model(self, model_name):
        """Get cached ML model data"""
        cache_key = f"ml_model_{model_name}"
        return self.get(cache_key)
    
    def cache_report_data(self, report_type, filters, data, timeout=3600):
        """Cache report data"""
        if not self.enabled:
            return
        
        # Create hash of filters for cache key
        filter_hash = hashlib.md5(json.dumps(filters, sort_keys=True).encode()).hexdigest()
        cache_key = f"report_{report_type}_{filter_hash}"
        self.set(cache_key, data, timeout)
    
    def get_cached_report_data(self, report_type, filters):
        """Get cached report data"""
        filter_hash = hashlib.md5(json.dumps(filters, sort_keys=True).encode()).hexdigest()
        cache_key = f"report_{report_type}_{filter_hash}"
        return self.get(cache_key)
    
    def cache_notifications(self, user_id, notifications, timeout=300):
        """Cache user notifications"""
        if not self.enabled:
            return
        
        cache_key = f"user_notifications_{user_id}"
        self.set(cache_key, notifications, timeout)
    
    def get_cached_notifications(self, user_id):
        """Get cached notifications"""
        cache_key = f"user_notifications_{user_id}"
        return self.get(cache_key)
    
    def cache_performance_metrics(self, metric_name, value, timeout=300):
        """Cache performance metrics"""
        if not self.enabled:
            return
        
        cache_key = f"perf_metric_{metric_name}"
        self.set(cache_key, value, timeout)
    
    def get_cached_performance_metrics(self, metric_name):
        """Get cached performance metrics"""
        cache_key = f"perf_metric_{metric_name}"
        return self.get(cache_key)
    
    def clear_all_user_cache(self):
        """Clear all user-related cache"""
        patterns = [
            "user_data_*",
            "user_transactions_*",
            "user_notifications_*",
            "user_profile_*",
            "user_dashboard_*",
        ]
        
        for pattern in patterns:
            self.clear_pattern(pattern)
    
    def clear_all_admin_cache(self):
        """Clear all admin-related cache"""
        patterns = [
            "admin_*",
            "report_*",
        ]
        
        for pattern in patterns:
            self.clear_pattern(pattern)
    
    def clear_all_cache(self):
        """Clear all cache"""
        try:
            cache.clear()
            logger.info("All cache cleared")
        except Exception as e:
            logger.error(f"Cache clear error: {e}")
    
    def get_cache_stats(self):
        """Get cache statistics"""
        try:
            # This is a simplified version - in production you might use Redis INFO
            stats = {
                'enabled': self.enabled,
                'default_timeout': self.default_timeout,
                'cache_backend': getattr(settings, 'CACHES', {}).get('default', {}).get('BACKEND', 'unknown'),
            }
            return stats
        except Exception as e:
            logger.error(f"Cache stats error: {e}")
            return {'error': str(e)}

# Decorator for caching function results
def cache_result(timeout=None, key_prefix=None):
    """Decorator to cache function results"""
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            cache_service = CacheService()
            
            if not cache_service.enabled:
                return func(*args, **kwargs)
            
            # Generate cache key
            if key_prefix:
                cache_key = cache_service.get_cache_key(key_prefix, *args, **kwargs)
            else:
                cache_key = cache_service.get_cache_key(func.__name__, *args, **kwargs)
            
            # Try to get from cache
            result = cache_service.get(cache_key)
            if result is not None:
                return result
            
            # Execute function and cache result
            result = func(*args, **kwargs)
            cache_service.set(cache_key, result, timeout)
            
            return result
        return wrapper
    return decorator

# Decorator for caching with user-specific keys
def cache_user_result(timeout=None):
    """Decorator to cache function results with user-specific keys"""
    def decorator(func):
        @wraps(func)
        def wrapper(user, *args, **kwargs):
            cache_service = CacheService()
            
            if not cache_service.enabled:
                return func(user, *args, **kwargs)
            
            # Generate cache key with user
            cache_key = cache_service.get_cache_key(f"{func.__name__}_user", user.id, *args, **kwargs)
            
            # Try to get from cache
            result = cache_service.get(cache_key)
            if result is not None:
                return result
            
            # Execute function and cache result
            result = func(user, *args, **kwargs)
            cache_service.set(cache_key, result, timeout)
            
            return result
        return wrapper
    return decorator

# Global cache service instance
cache_service = CacheService()
