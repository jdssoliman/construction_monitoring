from __future__ import annotations

from datetime import date, datetime
from enum import Enum
from typing import Optional

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel


class Role(str, Enum):
    admin = "admin"
    site_engineer = "site_engineer"
    management = "management"


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    full_name: str = ""
    role: Role = Field(default=Role.management)
    password_hash: str
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Material(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)  # e.g. Cement, Steel, Sand
    unit: str = "unit"  # e.g. bag, kg, ton, m3, pcs
    low_stock_threshold: float = 0.0
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Project(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    slug: str = Field(index=True, unique=True)
    name: str
    location: str = ""
    original_total_contract_price: float = 0.0
    start_date: Optional[date] = None
    target_end_date: Optional[date] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class UserProjectAccess(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("user_id", "project_id", name="uq_user_project_access"),)

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    project_id: int = Field(foreign_key="project.id", index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class VariationOrder(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="project.id", index=True)
    name: str
    cost: float = 0.0
    created_at: datetime = Field(default_factory=datetime.utcnow)


class PlannedMaterial(SQLModel, table=True):
    __table_args__ = (UniqueConstraint("project_id", "material_id", name="uq_planned_material_project_material"),)

    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="project.id", index=True)
    material_id: int = Field(foreign_key="material.id", index=True)
    planned_quantity: float
    unit_cost: float = 0.0
    planned_start: Optional[date] = None
    planned_end: Optional[date] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class DeliveryStatus(str, Enum):
    pending = "pending"
    delivered = "delivered"
    rejected = "rejected"


class Delivery(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="project.id", index=True)
    material_id: int = Field(foreign_key="material.id", index=True)
    delivery_date: date = Field(index=True)
    quantity: float
    unit_cost: float = 0.0
    receipt_url: str = ""
    photo_url: str = ""
    supplier: str = ""
    status: DeliveryStatus = Field(default=DeliveryStatus.delivered, index=True)
    notes: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MaterialUsage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="project.id", index=True)
    material_id: int = Field(foreign_key="material.id", index=True)
    usage_date: date = Field(index=True)
    quantity_used: float
    evidence_url: str = ""
    notes: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ProjectBudget(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="project.id", index=True, unique=True)
    currency: str = "USD"
    total_budget: float = 0.0
    created_at: datetime = Field(default_factory=datetime.utcnow)

