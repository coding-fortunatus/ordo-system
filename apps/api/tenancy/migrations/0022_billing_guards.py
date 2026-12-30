from django.db import migrations

# The paper trail is only worth having if nobody can rewrite it, a developer
# with a shell included. Truncating is still possible (the test suite does).
GUARDS = """
CREATE FUNCTION public.billing_refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Billing records cannot be changed or deleted (% on %)', TG_OP, TG_TABLE_NAME
        USING ERRCODE = 'restrict_violation';
END $$;

CREATE FUNCTION public.billing_guard_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (OLD.number, OLD.school_id, OLD.kind, OLD.seller, OLD.buyer, OLD.bank, OLD.lines,
        OLD.subtotal_kobo, OLD.vat_basis_points, OLD.vat_kobo, OLD.total_kobo,
        OLD.period_start, OLD.period_end, OLD.issued_on, OLD.due_on, OLD.created_at)
       IS DISTINCT FROM
       (NEW.number, NEW.school_id, NEW.kind, NEW.seller, NEW.buyer, NEW.bank, NEW.lines,
        NEW.subtotal_kobo, NEW.vat_basis_points, NEW.vat_kobo, NEW.total_kobo,
        NEW.period_start, NEW.period_end, NEW.issued_on, NEW.due_on, NEW.created_at)
       OR (OLD.status = 'void' AND NEW IS DISTINCT FROM OLD)
    THEN
        RAISE EXCEPTION 'An issued invoice cannot be changed (%)', OLD.number
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE FUNCTION public.billing_guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.status <> 'pending' AND NEW IS DISTINCT FROM OLD THEN
        RAISE EXCEPTION 'A reviewed payment cannot be changed (%)', OLD.id
            USING ERRCODE = 'restrict_violation';
    END IF;
    IF (OLD.kind, OLD.amount_kobo, OLD.provider_ref, OLD.reference, OLD.payer, OLD.detail,
        OLD.document_id, OLD.received_at, OLD.recorded_by, OLD.created_at)
       IS DISTINCT FROM
       (NEW.kind, NEW.amount_kobo, NEW.provider_ref, NEW.reference, NEW.payer, NEW.detail,
        NEW.document_id, NEW.received_at, NEW.recorded_by, NEW.created_at)
    THEN
        RAISE EXCEPTION 'What was received cannot be changed (payment %)', OLD.id
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE FUNCTION public.billing_guard_bachs_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF (OLD.event_id, OLD.type, OLD.payload, OLD.received_at)
       IS DISTINCT FROM (NEW.event_id, NEW.type, NEW.payload, NEW.received_at)
    THEN
        RAISE EXCEPTION 'A received webhook cannot be changed (%)', OLD.event_id
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER billing_event_append_only BEFORE UPDATE OR DELETE ON public.tenancy_billingevent
    FOR EACH ROW EXECUTE FUNCTION public.billing_refuse_change();
CREATE TRIGGER billing_document_append_only BEFORE UPDATE OR DELETE ON public.tenancy_billingdocument
    FOR EACH ROW EXECUTE FUNCTION public.billing_refuse_change();
CREATE TRIGGER invoice_no_delete BEFORE DELETE ON public.tenancy_invoice
    FOR EACH ROW EXECUTE FUNCTION public.billing_refuse_change();
CREATE TRIGGER invoice_guard BEFORE UPDATE ON public.tenancy_invoice
    FOR EACH ROW EXECUTE FUNCTION public.billing_guard_invoice();
CREATE TRIGGER payment_no_delete BEFORE DELETE ON public.tenancy_payment
    FOR EACH ROW EXECUTE FUNCTION public.billing_refuse_change();
CREATE TRIGGER payment_guard BEFORE UPDATE ON public.tenancy_payment
    FOR EACH ROW EXECUTE FUNCTION public.billing_guard_payment();
CREATE TRIGGER bachs_event_no_delete BEFORE DELETE ON public.tenancy_bachsevent
    FOR EACH ROW EXECUTE FUNCTION public.billing_refuse_change();
CREATE TRIGGER bachs_event_guard BEFORE UPDATE ON public.tenancy_bachsevent
    FOR EACH ROW EXECUTE FUNCTION public.billing_guard_bachs_event();
"""

UNDO = """
DROP TRIGGER billing_event_append_only ON public.tenancy_billingevent;
DROP TRIGGER billing_document_append_only ON public.tenancy_billingdocument;
DROP TRIGGER invoice_no_delete ON public.tenancy_invoice;
DROP TRIGGER invoice_guard ON public.tenancy_invoice;
DROP TRIGGER payment_no_delete ON public.tenancy_payment;
DROP TRIGGER payment_guard ON public.tenancy_payment;
DROP TRIGGER bachs_event_no_delete ON public.tenancy_bachsevent;
DROP TRIGGER bachs_event_guard ON public.tenancy_bachsevent;
DROP FUNCTION public.billing_refuse_change();
DROP FUNCTION public.billing_guard_invoice();
DROP FUNCTION public.billing_guard_payment();
DROP FUNCTION public.billing_guard_bachs_event();
"""


class Migration(migrations.Migration):

    dependencies = [("tenancy", "0021_billing")]

    operations = [migrations.RunSQL(GUARDS, UNDO)]
