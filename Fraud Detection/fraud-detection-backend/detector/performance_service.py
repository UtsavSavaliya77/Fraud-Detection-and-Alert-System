import time
import psutil
import threading
from datetime import datetime, timedelta
from django.core.cache import cache
from django.db import connection
from django.conf import settings
from .models import AuditLog
from .cache_service import cache_service
import logging
from functools import wraps

logger = logging.getLogger(__name__)

class PerformanceMonitor:
    """Comprehensive performance monitoring service"""
    
    def __init__(self):
        self.metrics = {}
        self.start_time = time.time()
        self.enabled = getattr(settings, 'PERFORMANCE_MONITORING_ENABLED', True)
        self.monitoring_thread = None
        self.stop_monitoring = False
    
    def start_monitoring(self):
        """Start background performance monitoring"""
        if not self.enabled or self.monitoring_thread:
            return
        
        self.stop_monitoring = False
        self.monitoring_thread = threading.Thread(target=self._monitor_loop, daemon=True)
        self.monitoring_thread.start()
        logger.info("Performance monitoring started")
    
    def stop_monitoring(self):
        """Stop background performance monitoring"""
        self.stop_monitoring = True
        if self.monitoring_thread:
            self.monitoring_thread.join()
            self.monitoring_thread = None
        logger.info("Performance monitoring stopped")
    
    def _monitor_loop(self):
        """Background monitoring loop"""
        while not self.stop_monitoring:
            try:
                self.collect_system_metrics()
                self.collect_database_metrics()
                self.collect_cache_metrics()
                self.collect_application_metrics()
                
                # Store metrics in database
                self.store_metrics()
                
                # Sleep for monitoring interval
                time.sleep(getattr(settings, 'PERFORMANCE_MONITORING_INTERVAL', 60))
                
            except Exception as e:
                logger.error(f"Performance monitoring error: {e}")
                time.sleep(10)  # Wait before retrying
    
    def collect_system_metrics(self):
        """Collect system-level performance metrics"""
        try:
            # CPU usage
            cpu_percent = psutil.cpu_percent(interval=1)
            self.metrics['cpu_usage'] = cpu_percent
            
            # Memory usage
            memory = psutil.virtual_memory()
            self.metrics['memory_usage'] = memory.percent
            self.metrics['memory_available'] = memory.available / (1024**3)  # GB
            
            # Disk usage
            disk = psutil.disk_usage('/')
            self.metrics['disk_usage'] = disk.percent
            self.metrics['disk_free'] = disk.free / (1024**3)  # GB
            
            # Network I/O
            network = psutil.net_io_counters()
            self.metrics['network_bytes_sent'] = network.bytes_sent
            self.metrics['network_bytes_recv'] = network.bytes_recv
            
            # Load average (Unix-like systems)
            try:
                load_avg = psutil.getloadavg()
                self.metrics['load_average_1min'] = load_avg[0]
                self.metrics['load_average_5min'] = load_avg[1]
                self.metrics['load_average_15min'] = load_avg[2]
            except AttributeError:
                pass  # Windows doesn't have load average
            
        except Exception as e:
            logger.error(f"Error collecting system metrics: {e}")
    
    def collect_database_metrics(self):
        """Collect database performance metrics"""
        try:
            # Database connection count
            self.metrics['db_connections'] = len(connection.queries)
            
            # Database query count and time
            if hasattr(connection, 'queries'):
                query_count = len(connection.queries)
                query_time = sum(float(query.get('time', 0)) for query in connection.queries)
                self.metrics['db_query_count'] = query_count
                self.metrics['db_query_time'] = query_time
                
                # Average query time
                if query_count > 0:
                    self.metrics['db_avg_query_time'] = query_time / query_count
                else:
                    self.metrics['db_avg_query_time'] = 0
            
            # Database size (simplified)
            try:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT pg_database_size(current_database())")
                    db_size = cursor.fetchone()[0]
                    self.metrics['db_size_mb'] = db_size / (1024**2)
            except Exception:
                # Fallback for SQLite
                self.metrics['db_size_mb'] = 0
                
        except Exception as e:
            logger.error(f"Error collecting database metrics: {e}")
    
    def collect_cache_metrics(self):
        """Collect cache performance metrics"""
        try:
            # Cache hit/miss ratio (simplified)
            cache_stats = cache_service.get_cache_stats()
            self.metrics['cache_enabled'] = cache_stats.get('enabled', False)
            self.metrics['cache_backend'] = cache_stats.get('cache_backend', 'unknown')
            
            # Cache performance test
            test_key = 'perf_test_key'
            start_time = time.time()
            cache.set(test_key, 'test_value', 10)
            cache_get_time = time.time() - start_time
            
            start_time = time.time()
            cache.get(test_key)
            cache_set_time = time.time() - start_time
            
            self.metrics['cache_set_time_ms'] = cache_set_time * 1000
            self.metrics['cache_get_time_ms'] = cache_get_time * 1000
            
        except Exception as e:
            logger.error(f"Error collecting cache metrics: {e}")
    
    def collect_application_metrics(self):
        """Collect application-specific metrics"""
        try:
            from .models import CustomUser, BankTransaction, AuditLog
            
            # User metrics
            total_users = CustomUser.objects.count()
            active_users = CustomUser.objects.filter(last_login__gte=datetime.now() - timedelta(days=7)).count()
            self.metrics['total_users'] = total_users
            self.metrics['active_users_7d'] = active_users
            
            # Transaction metrics
            total_transactions = BankTransaction.objects.count()
            recent_transactions = BankTransaction.objects.filter(
                transaction_date__gte=datetime.now() - timedelta(hours=1)
            ).count()
            self.metrics['total_transactions'] = total_transactions
            self.metrics['transactions_last_hour'] = recent_transactions
            
            # Fraud detection metrics
            fraudulent_transactions = BankTransaction.objects.filter(is_fraudulent=True).count()
            if total_transactions > 0:
                fraud_rate = (fraudulent_transactions / total_transactions) * 100
            else:
                fraud_rate = 0
            self.metrics['fraudulent_transactions'] = fraudulent_transactions
            self.metrics['fraud_rate_percent'] = fraud_rate
            
            # Audit log metrics
            recent_audit_logs = AuditLog.objects.filter(
                created_at__gte=datetime.now() - timedelta(hours=1)
            ).count()
            self.metrics['audit_logs_last_hour'] = recent_audit_logs
            
            # Uptime
            uptime = time.time() - self.start_time
            self.metrics['uptime_seconds'] = uptime
            
        except Exception as e:
            logger.error(f"Error collecting application metrics: {e}")
    
    def store_metrics(self):
        """Store collected metrics in database"""
        try:
            timestamp = datetime.now()
            
            for metric_name, metric_value in self.metrics.items():
                # Determine metric unit
                unit = 'count'
                if 'time' in metric_name or 'ms' in metric_name:
                    unit = 'milliseconds'
                elif 'percent' in metric_name:
                    unit = 'percent'
                elif 'bytes' in metric_name or 'size' in metric_name:
                    unit = 'bytes'
                elif 'gb' in metric_name:
                    unit = 'gigabytes'
                elif 'seconds' in metric_name:
                    unit = 'seconds'
                
                # Store in database
                # PerformanceMetrics.objects.create(
                #     metric_name=metric_name,
                #     metric_value=float(metric_value),
                #     metric_unit=unit,
                #     category='system',
                #     metadata={'timestamp': timestamp.isoformat()}
                # )
                
                # Cache for quick access
                # cache_service.cache_performance_metrics(metric_name, metric_value)
            
            # Clear old metrics (keep last 24 hours)
            # cutoff_time = datetime.now() - timedelta(hours=24)
            # PerformanceMetrics.objects.filter(timestamp__lt=cutoff_time).delete()
            
        except Exception as e:
            logger.error(f"Error storing metrics: {e}")
    
    def get_current_metrics(self):
        """Get current performance metrics"""
        try:
            # Collect fresh metrics
            self.collect_system_metrics()
            self.collect_database_metrics()
            self.collect_cache_metrics()
            self.collect_application_metrics()
            
            return self.metrics.copy()
            
        except Exception as e:
            logger.error(f"Error getting current metrics: {e}")
            return {}
    
    def get_metrics_history(self, metric_name, hours=24):
        """Get historical metrics for a specific metric"""
        try:
            cutoff_time = datetime.now() - timedelta(hours=hours)
            # metrics = PerformanceMetrics.objects.filter(
            #     metric_name=metric_name,
            #     timestamp__gte=cutoff_time
            # ).order_by('timestamp')
            
            # return [
            #     {
            #         'timestamp': metric.timestamp.isoformat(),
            #         'value': metric.metric_value,
            #         'unit': metric.metric_unit
            #     }
            #     for metric in metrics
            # ]
            return [] # No historical data available without PerformanceMetrics model
            
        except Exception as e:
            logger.error(f"Error getting metrics history: {e}")
            return []
    
    def get_performance_summary(self):
        """Get performance summary for dashboard"""
        try:
            current_metrics = self.get_current_metrics()
            
            # Get historical data for trends
            cpu_history = self.get_metrics_history('cpu_usage', hours=1)
            memory_history = self.get_metrics_history('memory_usage', hours=1)
            
            summary = {
                'current': {
                    'cpu_usage': current_metrics.get('cpu_usage', 0),
                    'memory_usage': current_metrics.get('memory_usage', 0),
                    'disk_usage': current_metrics.get('disk_usage', 0),
                    'active_users': current_metrics.get('active_users_7d', 0),
                    'transactions_last_hour': current_metrics.get('transactions_last_hour', 0),
                    'fraud_rate': current_metrics.get('fraud_rate_percent', 0),
                    'uptime_hours': current_metrics.get('uptime_seconds', 0) / 3600,
                },
                'trends': {
                    'cpu_trend': self._calculate_trend(cpu_history),
                    'memory_trend': self._calculate_trend(memory_history),
                },
                'alerts': self._check_performance_alerts(current_metrics)
            }
            
            return summary
            
        except Exception as e:
            logger.error(f"Error getting performance summary: {e}")
            return {}
    
    def _calculate_trend(self, history_data):
        """Calculate trend from historical data"""
        if len(history_data) < 2:
            return 'stable'
        
        recent_values = [item['value'] for item in history_data[-5:]]  # Last 5 values
        if len(recent_values) < 2:
            return 'stable'
        
        # Simple trend calculation
        first_half = sum(recent_values[:len(recent_values)//2]) / (len(recent_values)//2)
        second_half = sum(recent_values[len(recent_values)//2:]) / (len(recent_values)//2)
        
        if second_half > first_half * 1.1:
            return 'increasing'
        elif second_half < first_half * 0.9:
            return 'decreasing'
        else:
            return 'stable'
    
    def _check_performance_alerts(self, metrics):
        """Check for performance alerts"""
        alerts = []
        
        # CPU usage alert
        if metrics.get('cpu_usage', 0) > 80:
            alerts.append({
                'type': 'warning',
                'message': f"High CPU usage: {metrics['cpu_usage']:.1f}%",
                'metric': 'cpu_usage'
            })
        
        # Memory usage alert
        if metrics.get('memory_usage', 0) > 85:
            alerts.append({
                'type': 'warning',
                'message': f"High memory usage: {metrics['memory_usage']:.1f}%",
                'metric': 'memory_usage'
            })
        
        # Disk usage alert
        if metrics.get('disk_usage', 0) > 90:
            alerts.append({
                'type': 'critical',
                'message': f"Critical disk usage: {metrics['disk_usage']:.1f}%",
                'metric': 'disk_usage'
            })
        
        # Database query time alert
        if metrics.get('db_avg_query_time', 0) > 1000:  # 1 second
            alerts.append({
                'type': 'warning',
                'message': f"Slow database queries: {metrics['db_avg_query_time']:.2f}ms average",
                'metric': 'db_avg_query_time'
            })
        
        return alerts
    
    def log_performance_event(self, event_type, description, metadata=None):
        """Log performance-related events"""
        try:
            AuditLog.log_event(
                action='system_event',
                description=f"Performance Event: {description}",
                severity='info',
                metadata={
                    'event_type': event_type,
                    'performance_metrics': self.get_current_metrics(),
                    **(metadata or {})
                }
            )
        except Exception as e:
            logger.error(f"Error logging performance event: {e}")

# Performance monitoring decorator
def monitor_performance(operation_name=None):
    """Decorator to monitor function performance"""
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            start_time = time.time()
            
            try:
                result = func(*args, **kwargs)
                execution_time = (time.time() - start_time) * 1000  # Convert to milliseconds
                
                # Log performance metric
                if performance_monitor.enabled:
                    performance_monitor.metrics[f'{operation_name or func.__name__}_execution_time'] = execution_time
                    
                    # Log slow operations
                    if execution_time > 1000:  # 1 second
                        performance_monitor.log_performance_event(
                            'slow_operation',
                            f"Slow operation detected: {operation_name or func.__name__} took {execution_time:.2f}ms",
                            {'execution_time_ms': execution_time}
                        )
                
                return result
                
            except Exception as e:
                execution_time = (time.time() - start_time) * 1000
                
                # Log error performance
                if performance_monitor.enabled:
                    performance_monitor.log_performance_event(
                        'operation_error',
                        f"Operation error: {operation_name or func.__name__} failed after {execution_time:.2f}ms",
                        {'execution_time_ms': execution_time, 'error': str(e)}
                    )
                
                raise
                
        return wrapper
    return decorator

# Global performance monitor instance
performance_monitor = PerformanceMonitor()
