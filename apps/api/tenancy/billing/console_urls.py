from django.urls import path

from tenancy.billing import console_views as views

urlpatterns = [
    path("", views.OverviewView.as_view()),
    path("analytics/", views.AnalyticsView.as_view()),
    path("invoices/", views.InvoiceListView.as_view()),
    path("invoices/<str:number>/", views.InvoiceDetailView.as_view()),
    path("invoices/<str:number>/pdf/", views.InvoicePdfView.as_view()),
    path("invoices/<str:number>/void/", views.InvoiceVoidView.as_view()),
    path("invoices/<str:number>/extend/", views.InvoiceExtendView.as_view()),
    path("invoices/<str:number>/payments/", views.InvoicePaymentView.as_view()),
    path("payments/", views.PaymentListView.as_view()),
    path("payments/<int:pk>/approve/", views.PaymentApproveView.as_view()),
    path("payments/<int:pk>/reject/", views.PaymentRejectView.as_view()),
    path("payments/<int:pk>/reverse/", views.PaymentReverseView.as_view()),
    path("receipts/<str:number>/pdf/", views.ReceiptPdfView.as_view()),
    path("documents/<int:pk>/", views.DocumentView.as_view()),
    path("events/<int:pk>/dismiss/", views.EventDismissView.as_view()),
    path("history/", views.HistoryView.as_view()),
    path("history/export/", views.HistoryExportView.as_view()),
    path("schools/<int:pk>/", views.SchoolAccountView.as_view()),
    path("schools/<int:pk>/invoices/", views.SchoolInvoiceView.as_view()),
    path("schools/<int:pk>/statement/", views.SchoolStatementView.as_view()),
]
