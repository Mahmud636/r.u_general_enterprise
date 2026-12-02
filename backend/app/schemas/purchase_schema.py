# backend/app/schemas/purchase_schema.py
from marshmallow import Schema, fields, validate, EXCLUDE


class PurchaseItemSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    product_id = fields.Int(required=True)
    unit_name = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    quantity = fields.Decimal(
        required=True, places=3, as_string=False,
        validate=validate.Range(min=0.001),
    )
    unit_cost = fields.Decimal(
        required=True, places=4, as_string=False,
        validate=validate.Range(min=0),
    )


class PurchaseCreateSchema(Schema):
    supplier_id = fields.Int(required=True)
    amount_paid = fields.Decimal(
        load_default=0, places=2, as_string=False,
        validate=validate.Range(min=0),
    )
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    items = fields.List(
        fields.Nested(PurchaseItemSchema), required=True, validate=validate.Length(min=1)
    )


class PurchaseUpdateSchema(Schema):
    # Once created, only `amount_paid`, `notes`, and items (if still DRAFT) can change
    amount_paid = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    items = fields.List(fields.Nested(PurchaseItemSchema))