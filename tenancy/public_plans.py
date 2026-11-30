"""The plans on offer, for the marketing site's pricing.

``GET /api/public/plans/`` needs no token: the site's server fetches it at
render time (the browser never calls the API, see the site's README). Only
offered plans (``is_active``) are listed, so archiving a plan in the console
takes it off the site. Nothing about schools is exposed.
"""
from django.db.models import F
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from tenancy.features import KEYS, LABELS
from tenancy.models import Plan

# The site's server caches nothing itself; let a proxy hold the list briefly.
CACHE_SECONDS = 5 * 60


class PublicPlanSerializer(serializers.ModelSerializer):
    """``price`` is whole naira per academic session, null for priced by
    quotation. Null limits are unlimited. Features come in a fixed order
    with the name people read."""

    features = serializers.SerializerMethodField()

    class Meta:
        model = Plan
        fields = ["code", "name", "max_students", "max_staff_users", "price", "features"]

    def get_features(self, plan):
        keys = [key for key in LABELS if key in set(plan.features or ()) & KEYS]
        return [{"key": key, "label": LABELS[key]} for key in keys]


class PublicPlanListView(APIView):
    """Offered plans, cheapest first; plans priced by quotation come last."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        plans = Plan.objects.filter(is_active=True).order_by(
            F("price").asc(nulls_last=True),
            F("max_students").asc(nulls_last=True),
            "name",
        )
        response = Response({"results": PublicPlanSerializer(plans, many=True).data})
        response["Cache-Control"] = f"public, max-age={CACHE_SECONDS}"
        return response
