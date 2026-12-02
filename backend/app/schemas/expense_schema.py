# backend/app/schemas/expense_schema.py
from marshmallow import Schema, fields, validate


class ExpenseCategoryCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=120))
    description = fields.Str(allow_none=True, validate=validate.Length(max=1000))


class ExpenseCategoryUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=120))
    description = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    is_active = fields.Bool()


class ExpenseCreateSchema(Schema):
    category_id = fields.Int(required=True)
    amount = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0.01),
    )
    description = fields.Str(required=True, validate=validate.Length(min=2, max=2000))
    expense_date = fields.DateTime(required=True)
    payment_method = fields.Str(
        load_default="CASH",
        validate=validate.OneOf(["CASH", "BANK_TRANSFER", "POS_CARD", "CHEQUE", "OTHER"]),
    )
    reference = fields.Str(allow_none=True, validate=validate.Length(max=100))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))


class ExpenseUpdateSchema(Schema):
    category_id = fields.Int()
    amount = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0.01))
    description = fields.Str(validate=validate.Length(min=2, max=2000))
    expense_date = fields.DateTime()
    payment_method = fields.Str(
        validate=validate.OneOf(["CASH", "BANK_TRANSFER", "POS_CARD", "CHEQUE", "OTHER"])
    )
    reference = fields.Str(allow_none=True, validate=validate.Length(max=100))
    notes = fields.Str(allow_none=True, validate=validate.Length(max=2000))