# backend/app/schemas/sale_schema.py
from marshmallow import Schema, fields, validate, EXCLUDE


class SaleItemInputSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    product_id = fields.Int(required=True)
    unit_name = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    quantity = fields.Decimal(
        required=True, places=3, as_string=False,
        validate=validate.Range(min=0.001),
    )
    unit_price = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0),
    )


class PaymentInputSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    method = fields.Str(
        required=True,
        validate=validate.OneOf(["CASH", "BANK_TRANSFER", "POS_CARD"]),
    )
    amount = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0.01),
    )
    reference = fields.Str(allow_none=True, validate=validate.Length(max=100))


class SaleCreateSchema(Schema):
    customer_id = fields.Int(required=True)
    discount = fields.Decimal(
        load_default=0, places=2, as_string=False,
        validate=validate.Range(min=0),
    )
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    items = fields.List(
        fields.Nested(SaleItemInputSchema),
        required=True,
        validate=validate.Length(min=1),
    )
    # Payments submitted at time of sale. Any remaining amount becomes "CREDIT".
    payments = fields.List(fields.Nested(PaymentInputSchema), load_default=list)