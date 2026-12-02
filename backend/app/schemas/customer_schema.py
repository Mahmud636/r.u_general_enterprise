# backend/app/schemas/customer_schema.py
from marshmallow import Schema, fields, validate


class CustomerCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    phone = fields.Str(allow_none=True, validate=validate.Length(max=30))
    email = fields.Email(allow_none=True, validate=validate.Length(max=255))
    address = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    credit_limit = fields.Decimal(
        load_default=0, places=2, as_string=False,
        validate=validate.Range(min=0),
    )
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))


class CustomerUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=200))
    phone = fields.Str(allow_none=True, validate=validate.Length(max=30))
    email = fields.Email(allow_none=True, validate=validate.Length(max=255))
    address = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    credit_limit = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    is_active = fields.Bool()


class CustomerPaymentSchema(Schema):
    """Pay down an outstanding customer debt (not tied to a specific sale)."""
    amount = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0.01),
    )
    method = fields.Str(
        load_default="CASH",
        validate=validate.OneOf(["CASH", "BANK_TRANSFER", "POS_CARD"]),
    )
    notes = fields.Str(allow_none=True, validate=validate.Length(max=500))