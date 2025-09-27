from django.urls import path
from . import views

app_name = 'transaction_detector'

urlpatterns = [
    # API Endpoints for React Frontend
    path('api/make-transaction/', views.api_make_transaction, name='api_make_transaction'),
    path('api/transaction-history/', views.api_transaction_history, name='api_transaction_history'),
    
    # Legacy endpoints (for backward compatibility)
    path('make-transaction/', views.make_transaction, name='make_transaction'),
    path('transaction-history/', views.transaction_history, name='transaction_history'),
] 