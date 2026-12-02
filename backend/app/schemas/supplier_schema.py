# backend/app/schemas/supplier_schema.py
from marshmallow import Schema, fields, validate


class SupplierCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    contact_person = fields.Str(allow_none=True, validate=validate.Length(max=150))
    phone = fields.Str(allow_none=True, validate=validate.Length(max=30))
    email = fields.Email(allow_none=True, validate=validate.Length(max=255))
    address = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))


class SupplierUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=200))
    contact_person = fields.Str(allow_none=True, validate=validate.Length(max=150))
    phone = fields.Str(allow_none=True, validate=validate.Length(max=30))
    email = fields.Email(allow_none=True, validate=validate.Length(max=255))
    address = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    is_active = fields.Bool()