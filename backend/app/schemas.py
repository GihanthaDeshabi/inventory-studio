"""Pydantic schemas: the shape of data going in and out of the API.

Models (models.py) describe storage; schemas describe the public contract.
Keeping them separate means we can change one without breaking the other.
"""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    computed_field,
    field_validator,
    model_validator,
)

# Exact decimal inside Python, plain number in JSON (easier for the frontend).
Money = Annotated[
    Decimal,
    Field(ge=0, max_digits=10, decimal_places=2),
    PlainSerializer(float, return_type=float, when_used="json"),
]
SKU_PATTERN = r"^[A-Za-z0-9][A-Za-z0-9_-]*$"


class _Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    @field_validator("sku", check_fields=False)
    @classmethod
    def uppercase_sku(cls, value: str | None) -> str | None:
        return value.upper() if value else value


# ---------- Products ----------
class ProductCreate(_Input):
    sku: str = Field(min_length=2, max_length=32, pattern=SKU_PATTERN, examples=["LAP-001"])
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    category: str = Field(default="General", min_length=1, max_length=60)
    price: Money
    quantity: int = Field(default=0, ge=0, le=1_000_000, description="Opening stock")
    reorder_level: int = Field(default=5, ge=0, le=1_000_000)


class ProductUpdate(_Input):
    """Partial update. Quantity is deliberately absent: it only changes via stock movements."""

    sku: str | None = Field(default=None, min_length=2, max_length=32, pattern=SKU_PATTERN)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    price: Money | None = None
    reorder_level: int | None = Field(default=None, ge=0, le=1_000_000)


class ProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    description: str
    category: str
    price: Money
    quantity: int
    reorder_level: int
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def is_low_stock(self) -> bool:
        return self.quantity <= self.reorder_level


# ---------- Stock movements ----------
STOCK_IN = {"restock", "return"}
STOCK_OUT = {"sale", "damaged"}


class StockAdjust(_Input):
    change: int = Field(ge=-1_000_000, le=1_000_000, description="+ for stock in, - for out")
    reason: Literal["restock", "return", "sale", "damaged", "adjustment"]
    note: str = Field(default="", max_length=255)

    @model_validator(mode="after")
    def check_direction(self) -> "StockAdjust":
        if self.change == 0:
            raise ValueError("Change must not be zero")
        if self.reason in STOCK_IN and self.change < 0:
            raise ValueError(f"'{self.reason}' must add stock (positive change)")
        if self.reason in STOCK_OUT and self.change > 0:
            raise ValueError(f"'{self.reason}' must remove stock (negative change)")
        return self


class MovementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_sku: str
    product_name: str
    change: int
    quantity_after: int
    reason: str
    note: str
    created_at: datetime


# ---------- CSV import ----------
class ImportResult(BaseModel):
    created: int
    updated: int


# ---------- Dashboard ----------
class DashboardStats(BaseModel):
    total_products: int
    total_units: int
    inventory_value: Money
    low_stock_count: int
    out_of_stock_count: int
