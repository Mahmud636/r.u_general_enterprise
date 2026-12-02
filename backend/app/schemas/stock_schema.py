# backend/app/schemas/stock_schema.py
from marshmallow import Schema, fields, validate


class StockAdjustmentSchema(Schema):
    product_id = fields.Int(required=True)
    # IN/OUT types — DAMAGE_OUT, EXPIRY_OUT, ADJUSTMENT_IN, ADJUSTMENT_OUT
    movement_type = fields.Str(
        required=True,
        validate=validate.OneOf(
            ["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "DAMAGE_OUT", "EXPIRY_OUT"]
        ),
    )
    quantity = fields.Decimal(
        required=True, places=3, as_string=False,
        validate=validate.Range(min=0.001),
    )
    notes = fields.Str(required=True, validate=validate.Length(min=2, max=2000))