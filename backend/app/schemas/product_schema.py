# backend/app/schemas/product_schema.py
from marshmallow import Schema, fields, validate, EXCLUDE


# ---------------- Categories ----------------

class CategoryCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=120))
    description = fields.Str(allow_none=True, validate=validate.Length(max=1000))


class CategoryUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=120))
    description = fields.Str(allow_none=True, validate=validate.Length(max=1000))
    is_active = fields.Bool()


# ---------------- Products ----------------

class ProductUnitSchema(Schema):
    class Meta:
        unknown = EXCLUDE
    unit_name = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    conversion_factor = fields.Decimal(
        required=True, places=3, as_string=False,
        validate=validate.Range(min=0.001),
    )


class ProductCreateSchema(Schema):
    name = fields.Str(required=True, validate=validate.Length(min=2, max=200))
    sku = fields.Str(allow_none=True, validate=validate.Length(max=60))
    barcode = fields.Str(allow_none=True, validate=validate.Length(max=60))
    description = fields.Str(allow_none=True, validate=validate.Length(max=2000))

    category_id = fields.Int(required=True)
    purchase_cost = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0),
    )
    selling_price = fields.Decimal(
        required=True, places=2, as_string=False,
        validate=validate.Range(min=0),
    )
    base_unit = fields.Str(required=True, validate=validate.Length(min=1, max=30))
    minimum_stock = fields.Decimal(
        load_default=0, places=3, as_string=False,
        validate=validate.Range(min=0),
    )
    units = fields.List(fields.Nested(ProductUnitSchema), load_default=list)


class ProductUpdateSchema(Schema):
    name = fields.Str(validate=validate.Length(min=2, max=200))
    sku = fields.Str(allow_none=True, validate=validate.Length(max=60))
    barcode = fields.Str(allow_none=True, validate=validate.Length(max=60))
    description = fields.Str(allow_none=True, validate=validate.Length(max=2000))
    category_id = fields.Int()
    purchase_cost = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0))
    selling_price = fields.Decimal(places=2, as_string=False, validate=validate.Range(min=0))
    base_unit = fields.Str(validate=validate.Length(min=1, max=30))
    minimum_stock = fields.Decimal(places=3, as_string=False, validate=validate.Range(min=0))
    is_active = fields.Bool()
    units = fields.List(fields.Nested(ProductUnitSchema))
    # NOTE: current_stock intentionally NOT here — stock only changes via stock movements