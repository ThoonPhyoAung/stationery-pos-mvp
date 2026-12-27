from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from sales.models import Sale
from sales.serializers import CheckoutInputSerializer, SaleSerializer
from sales.services import (
    SaleServiceError,
    get_sales_report,
    mark_sale_as_paid,
    parse_date_range,
    process_checkout,
)


class SaleListView(generics.ListAPIView):
    serializer_class = SaleSerializer

    def get_queryset(self):
        queryset = Sale.objects.prefetch_related("items__product")
        params = self.request.query_params

        if params.get("status", "").lower() == "unpaid":
            queryset = queryset.filter(sale_type="CREDIT", is_paid=False)

        date_str = params.get("date", "").strip() or None
        month_str = params.get("month", "").strip() or None
        year_str = params.get("year", "").strip() or None

        try:
            start_dt, end_dt = parse_date_range(
                date_str=date_str,
                month_str=month_str,
                year_str=year_str,
            )
        except SaleServiceError as exc:
            raise ValidationError({"detail": exc.message})

        if start_dt is not None and end_dt is not None:
            queryset = queryset.filter(created_at__gte=start_dt, created_at__lt=end_dt)

        return queryset


class CheckoutView(APIView):
    def post(self, request):
        serializer = CheckoutInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            sale = process_checkout(**serializer.validated_data)
        except SaleServiceError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(SaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class MarkSalePaidView(APIView):
    def post(self, request, pk):
        try:
            sale = mark_sale_as_paid(pk)
        except SaleServiceError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(SaleSerializer(sale).data, status=status.HTTP_200_OK)


class SalesReportView(APIView):
    def get(self, request):
        params = request.query_params
        try:
            report = get_sales_report(
                period=params.get("period", "daily"),
                date_str=params.get("date", "").strip() or None,
                month_str=params.get("month", "").strip() or None,
                year_str=params.get("year", "").strip() or None,
            )
        except SaleServiceError as exc:
            return Response({"detail": exc.message}, status=exc.status_code)

        return Response(report, status=status.HTTP_200_OK)
