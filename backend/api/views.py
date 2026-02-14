from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import models
from django.db.models import Sum, Count, Q, F
from django.db.models.functions import Coalesce
from django.utils import timezone
from datetime import timedelta
from django.http import HttpResponse
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from .models import Category, Product, Sale, SaleItem, Repair, Debt
from .serializers import (
    CategorySerializer, ProductSerializer, SaleSerializer, 
    RepairSerializer, DebtSerializer
)

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer

    def get_queryset(self):
        queryset = Product.objects.all()
        category = self.request.query_params.get('category', None)
        low_stock = self.request.query_params.get('low_stock', None)
        
        search_query = self.request.query_params.get('search', None)
        
        if category:
            queryset = queryset.filter(category_id=category)
        if low_stock:
            # Using __lte to filter products whose quantitiy is less than or equal to min_stock_alert
            queryset = queryset.filter(quantity__lte=models.F('min_stock_alert'))
        if search_query:
            queryset = queryset.filter(name__icontains=search_query)
            
        return queryset

class SaleViewSet(viewsets.ModelViewSet):
    queryset = Sale.objects.all()
    serializer_class = SaleSerializer

    @action(detail=False, methods=['get'])
    def statistics(self, request):
        range_type = request.query_params.get('range', 'day')
        now = timezone.now()
        
        if range_type == 'day':
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
        elif range_type == 'month':
            start_date = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        else:
            start_date = now - timedelta(days=30)
            
        sales = Sale.objects.filter(date__gte=start_date)
        total_sales = sales.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
        total_points = sales.count()
        
        return Response({
            'total_sales': total_sales,
            'total_points': total_points,
            'range': range_type
        })

    @action(detail=True, methods=['get'])
    def invoice(self, request, pk=None):
        sale = self.get_object()
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="invoice_{sale.id}.pdf"'

        p = canvas.Canvas(response, pagesize=letter)
        p.setFont("Helvetica-Bold", 16)
        p.drawString(100, 750, "PC STORE - INVOICE")
        p.setFont("Helvetica", 12)
        p.drawString(100, 730, f"Invoice ID: {sale.id}")
        p.drawString(100, 710, f"Date: {sale.date.strftime('%Y-%m-%d %H:%M')}")
        p.drawString(100, 690, f"Client: {sale.client_name or 'Walk-in'}")

        y = 650
        p.setFont("Helvetica-Bold", 10)
        p.drawString(100, y, "Product")
        p.drawString(300, y, "Qty")
        p.drawString(350, y, "Price")
        p.drawString(450, y, "Total")
        y -= 20
        p.line(100, y+5, 550, y+5)

        p.setFont("Helvetica", 10)
        for item in sale.items.all():
            p.drawString(100, y, item.product.name)
            p.drawString(300, y, str(item.quantity))
            p.drawString(350, y, f"${item.unit_price}")
            p.drawString(450, y, f"${item.quantity * item.unit_price}")
            y -= 20

        p.line(100, y+5, 550, y+5)
        p.setFont("Helvetica-Bold", 12)
        p.drawString(350, y-20, f"Total Amount: ${sale.total_amount}")
        p.drawString(350, y-40, f"Paid Amount: ${sale.paid_amount}")
        if sale.is_debt:
            p.drawString(350, y-60, f"Remaining: ${sale.total_amount - sale.paid_amount}")

        p.showPage()
        p.save()
        return response

class RepairViewSet(viewsets.ModelViewSet):
    queryset = Repair.objects.all()
    serializer_class = RepairSerializer
    
    def get_queryset(self):
        queryset = Repair.objects.all()
        status_filter = self.request.query_params.get('status', None)
        start_date = self.request.query_params.get('start_date', None)
        end_date = self.request.query_params.get('end_date', None)
        
        statuses = status_filter.split(',') if status_filter else []
        if statuses:
            queryset = queryset.filter(status__in=statuses)
        
        is_history_request = 'DELIVERED' in statuses

        if start_date and end_date:
            try:
                sd = timezone.make_aware(timezone.datetime.strptime(start_date, '%Y-%m-%d'))
                ed = timezone.make_aware(timezone.datetime.strptime(end_date, '%Y-%m-%d') + timedelta(days=1))
                if is_history_request:
                    # Some might not have date_delivered yet if just finished
                    queryset = queryset.filter(
                        Q(date_delivered__gte=sd, date_delivered__lt=ed) |
                        Q(date_received__gte=sd, date_received__lt=ed)
                    )
                else:
                    queryset = queryset.filter(date_received__gte=sd, date_received__lt=ed)
            except (ValueError, TypeError):
                pass
                
        return queryset.order_by('-date_received')

    def perform_update(self, serializer):
        # Automatically set date_delivered if status changes to DELIVERED
        # and it was not provided in the request
        status = serializer.validated_data.get('status')
        date_delivered = serializer.validated_data.get('date_delivered')
        
        if status == 'DELIVERED' and not date_delivered and not serializer.instance.date_delivered:
            serializer.save(date_delivered=timezone.now())
        else:
            serializer.save()

    @action(detail=False, methods=['get'])
    def income(self, request):
        total = Repair.objects.filter(status='DELIVERED').aggregate(Sum('repair_price'))['repair_price__sum'] or 0
        return Response({'total_repair_income': total})

class DebtViewSet(viewsets.ModelViewSet):
    queryset = Debt.objects.all()
    serializer_class = DebtSerializer

    @action(detail=True, methods=['post'])
    def pay(self, request, pk=None):
        debt = self.get_object()
        amount = request.data.get('amount')
        
        if not amount:
            return Response({'error': 'Amount is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        from decimal import Decimal
        try:
            amount = Decimal(str(amount))
        except:
            return Response({'error': 'Invalid amount'}, status=status.HTTP_400_BAD_REQUEST)

        # Validate against remaining debt to be safe (frontend checks too but backend must enforce)
        if amount > debt.remaining_amount:
            return Response({'error': 'Amount exceeds remaining debt'}, status=status.HTTP_400_BAD_REQUEST)

        debt.remaining_amount -= amount
        debt.save()
        
        # Update original sale paid amount
        sale = debt.sale
        sale.paid_amount += amount
        if debt.remaining_amount <= 0:
            sale.is_debt = False
            debt.delete()
        
        sale.save()
        
        return Response({'status': 'payment recorded', 'remaining': debt.remaining_amount if debt.id else 0})

class DashboardViewSet(viewsets.ViewSet):
    def list(self, request):
        now = timezone.now()
        start_date_str = request.query_params.get('start_date')
        end_date_str = request.query_params.get('end_date')

        if start_date_str and end_date_str:
            try:
                # Assuming format YYYY-MM-DD
                start_date = timezone.datetime.strptime(start_date_str, '%Y-%m-%d')
                end_date = timezone.datetime.strptime(end_date_str, '%Y-%m-%d') + timedelta(days=1)
                start_date = timezone.make_aware(start_date)
                end_date = timezone.make_aware(end_date)
            except ValueError:
                #Fallback to today
                start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
                end_date = now + timedelta(days=1)
        else:
            # Default to today
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now + timedelta(days=1)
        
        # Sales Stats
        sales_qs = Sale.objects.filter(date__gte=start_date, date__lt=end_date)
        total_sales = sales_qs.aggregate(Sum('total_amount'))['total_amount__sum'] or 0
        total_sales_count = sales_qs.count()

        # Profit Calculation
        total_profit = 0
        total_cost = 0
        
        # Iterate efficiently. Prefetch related products.
        for sale in sales_qs.prefetch_related('items__product'):
            for item in sale.items.all():
                # Profit = (Unit Price - Buy Price) * Quantity
                # Fallback to 0 if buy_price is missing or product deleted (handled by on_delete=CASCADE usually but good to be safe)
                if item.product:
                    cost = item.product.buy_price * item.quantity
                    revenue = item.unit_price * item.quantity
                    total_cost += cost
                    total_profit += (revenue - cost)

        # Repair Stats
        # Filter by date_delivered if status is DELIVERED, or date_received otherwise?
        # Requirement: "see what we repair in day". Usually means finished/delivered.
        # Let's count repairs finished/delivered in the range for income.
        repairs_qs = Repair.objects.filter(
            status='DELIVERED',
            date_delivered__gte=start_date,
            date_delivered__lt=end_date
        )
        total_repair_income = repairs_qs.aggregate(Sum('repair_price'))['repair_price__sum'] or 0
        repairs_count = repairs_qs.count()

        # Pending Repairs (Global count, not range dependent)
        pending_repairs = Repair.objects.exclude(status='DELIVERED').count()
        
        # Total Debt (Global)
        total_debt = Debt.objects.aggregate(Sum('remaining_amount'))['remaining_amount__sum'] or 0
        
        # Low Stock (Global)
        low_stock_count = Product.objects.filter(quantity__lte=models.F('min_stock_alert')).count()
        
        # Product Sales Stats
        # We use Coalesce to ensure we don't get None
        from django.db.models.functions import Coalesce
        
        product_stats = (
            SaleItem.objects
            .filter(sale__date__gte=start_date, sale__date__lt=end_date)
            .values('product__name')
            .annotate(
                total_qty=Sum('quantity'),
                total_revenue=Sum(models.F('unit_price') * models.F('quantity'))
            )
            .order_by('-total_revenue')
        )

        return Response({
            'total_sales': total_sales,
            'total_sales_count': total_sales_count,
            'total_profit': total_profit,
            'total_cost': total_cost,
            'total_repair_income': total_repair_income,
            'repairs_count': repairs_count,
            'pending_repairs': pending_repairs,
            'total_debt': total_debt,
            'low_stock_count': low_stock_count,
            'product_stats': list(product_stats),
            'range': {
                'start': start_date.strftime('%Y-%m-%d'),
                'end': (end_date - timedelta(days=1)).strftime('%Y-%m-%d')
            }
        })
