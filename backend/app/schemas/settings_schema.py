# backend/app/schemas/settings_schema.py
from marshmallow import Schema, fields, validate


class SettingsUpdateSchema(Schema):
    shop_name = fields.Str(validate=validate.Length(min=2, max=200))
    address = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    phone = fields.Str(allow_none=True, validate=validate.Length(max=30))
    email = fields.Email(allow_none=True, validate=validate.Length(max=255))
    receipt_footer = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    receipt_prefix = fields.Str(validate=validate.Length(min=1, max=20))
    tax_enabled = fields.Bool()
    tax_name = fields.Str(validate=validate.Length(min=1, max=50))
    tax_rate = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0, max=100))
    low_stock_alerts_enabled = fields.Bool()