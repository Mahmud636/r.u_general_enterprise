# backend/app/schemas/auth_schema.py
from marshmallow import Schema, fields, validate


class LoginSchema(Schema):
    username = fields.Str(required=True, validate=validate.Length(min=3, max=80))
    password = fields.Str(required=True, validate=validate.Length(min=6, max=200))


class UpdateProfileSchema(Schema):
    username = fields.Str(validate=validate.Length(min=3, max=80))
    email = fields.Email()
    full_name = fields.Str(validate=validate.Length(max=150), allow_none=True)
    phone = fields.Str(validate=validate.Length(max=30), allow_none=True)


class ChangePasswordSchema(Schema):
    current_password = fields.Str(required=True)
    new_password = fields.Str(required=True, validate=validate.Length(min=8, max=200))