from django.urls import path

from tenancy.billing import school_views as views

urlpatterns = [
    path("", views.SummaryView.as_view()),
    path("statement/", views.StatementPdfView.as_view()),
    path("invoices/", views.InvoiceListView.as_view()),
    path("invoices/<str:number>/", views.InvoiceDetailView.as_view()),
    path("invoices/<str:number>/pdf/", views.InvoicePdfView.as_view()),
    path("invoices/<str:number>/pay/", views.PayView.as_view()),
    path("invoices/<str:number>/withholding/", views.WithholdingView.as_view()),
    path("receipts/<str:number>/pdf/", views.ReceiptPdfView.as_view()),
    path("documents/<int:pk>/", views.DocumentView.as_view()),
]
