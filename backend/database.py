"""
database.py
------------
SQLAlchemy setup for the Autonomous E-commerce Returns Optimizer.

Defaults to a local SQLite file (zero-config, instant testing).
Set DATABASE_URL in the environment to point at a real Postgres instance
instead -- no code changes required.

Also contains a dynamic seed function that populates realistic mock
order / customer history on startup so the Fraud Agent has something
meaningful to reason about from the very first request.
"""

import os
import random
import datetime
from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Float,
    DateTime,
    Boolean,
    Text,
    ForeignKey,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker, Session

# ---------------------------------------------------------------------------
# Engine configuration
# ---------------------------------------------------------------------------
# Falls back to SQLite automatically if DATABASE_URL is not set, so the
# project runs with zero external setup. To use real Postgres:
#   export DATABASE_URL="postgresql://user:password@localhost:5432/returns_db"
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./returns_optimizer.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args, echo=False)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class Customer(Base):
    """Mock customer profile -- used by the Fraud Agent to spot serial returners."""

    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False, index=True)
    total_orders = Column(Integer, default=0)
    total_returns = Column(Integer, default=0)
    is_flagged_high_risk = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    orders = relationship("Order", back_populates="customer")
    returns = relationship("ReturnRequest", back_populates="customer")


class Order(Base):
    """Mock historical order -- stands in for a real Shopify order object."""

    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String, unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"))
    product_name = Column(String, nullable=False)
    sku = Column(String, nullable=False)
    category = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    quantity = Column(Integer, default=1)
    order_date = Column(DateTime, default=datetime.datetime.utcnow)
    delivery_status = Column(String, default="delivered")  # mock fulfillment status

    customer = relationship("Customer", back_populates="orders")
    returns = relationship("ReturnRequest", back_populates="order")


class ReturnRequest(Base):
    """A return request as it flows through the 5-agent crew pipeline."""

    __tablename__ = "return_requests"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    customer_id = Column(Integer, ForeignKey("customers.id"))

    raw_reason = Column(Text, nullable=False)  # free-text reason from the customer

    # --- Populated by the Crew, in pipeline order ---
    category_key = Column(String, nullable=True)          # Classification Agent
    fraud_risk_score = Column(Float, nullable=True)        # Fraud Agent (0-100)
    fraud_flags = Column(Text, nullable=True)               # Fraud Agent (JSON-ish string)
    routing_decision = Column(String, nullable=True)        # Routing Agent
    routing_justification = Column(Text, nullable=True)     # Routing Agent
    communication_subject = Column(String, nullable=True)   # Communication Agent
    communication_body = Column(Text, nullable=True)        # Communication Agent

    status = Column(String, default="pending")  # pending -> processed -> closed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    processed_at = Column(DateTime, nullable=True)

    customer = relationship("Customer", back_populates="returns")
    order = relationship("Order", back_populates="returns")


class NotificationLog(Base):
    """Mock notification tray -- stands in for a real email/SMS provider."""

    __tablename__ = "notification_log"

    id = Column(Integer, primary_key=True, index=True)
    return_request_id = Column(Integer, ForeignKey("return_requests.id"))
    recipient_email = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    sent_at = Column(DateTime, default=datetime.datetime.utcnow)
    channel = Column(String, default="email")  # mock channel: email / sms / push


# ---------------------------------------------------------------------------
# Table creation
# ---------------------------------------------------------------------------
def init_db() -> None:
    """Create all tables. Safe to call repeatedly (no-op if they already exist)."""
    Base.metadata.create_all(bind=engine)


def get_db():
    """FastAPI dependency that yields a DB session and guarantees closure."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Seed data
# ---------------------------------------------------------------------------
_FIRST_NAMES = [
    "Ayesha", "Bilal", "Sara", "Daniyal", "Hira", "Omar", "Zara", "Hamza",
    "Mahnoor", "Usman", "Fatima", "Ali", "Noor", "Talha", "Areeba", "Faizan",
]
_LAST_NAMES = [
    "Khan", "Malik", "Siddiqui", "Raza", "Ahmed", "Iqbal", "Shaikh", "Farooq",
    "Hassan", "Qureshi",
]
_PRODUCTS = [
    ("Classic Fit Denim Jacket", "APP-DJ-001", "apparel", 64.99),
    ("Wireless Noise-Cancelling Headphones", "ELEC-HP-014", "electronics", 149.00),
    ("Running Shoes - Trail Edition", "FOOT-RS-022", "footwear", 89.50),
    ("Ceramic Non-Stick Cookware Set", "HOME-CK-007", "home", 119.99),
    ("Smart Fitness Watch", "ELEC-SW-031", "electronics", 199.00),
    ("Organic Cotton T-Shirt Pack", "APP-TS-003", "apparel", 34.99),
    ("Leather Crossbody Bag", "ACC-BAG-018", "accessories", 79.00),
    ("Bluetooth Portable Speaker", "ELEC-SP-009", "electronics", 59.99),
    ("Yoga Mat - Pro Grip", "FIT-YM-005", "fitness", 39.99),
    ("Stainless Steel Water Bottle", "HOME-WB-002", "home", 24.99),
]

_RETURN_REASON_SAMPLES = [
    "size too small, needed a larger fit",
    "item arrived damaged with a crack on the side",
    "wrong color was delivered, ordered black got grey",
    "changed my mind, no longer needed",
    "product stopped working after two days",
    "doesn't match the photos on the website",
    "size too large, runs bigger than expected",
    "received a defective unit, battery won't charge",
    "package arrived empty, item missing",
    "quality is lower than expected for the price",
]


def seed_data(db: Session, force: bool = False) -> dict:
    """
    Populate dummy customers + orders if the DB is empty.
    Set force=True to wipe and reseed regardless of existing data.

    Returns a small summary dict so the caller (startup hook) can log it.
    """
    existing_customers = db.query(Customer).count()
    if existing_customers > 0 and not force:
        return {"seeded": False, "reason": "data already present", "customers": existing_customers}

    if force:
        db.query(NotificationLog).delete()
        db.query(ReturnRequest).delete()
        db.query(Order).delete()
        db.query(Customer).delete()
        db.commit()

    random.seed(42)  # deterministic seed data for reproducible demos

    customers = []
    for i in range(15):
        first = _FIRST_NAMES[i % len(_FIRST_NAMES)]
        last = _LAST_NAMES[i % len(_LAST_NAMES)]
        email = f"{first.lower()}.{last.lower()}@example.com"
        customer = Customer(
            full_name=f"{first} {last}",
            email=email,
            total_orders=0,
            total_returns=0,
            is_flagged_high_risk=False,
        )
        db.add(customer)
        customers.append(customer)
    db.flush()  # assign IDs without committing yet

    # A few customers are deliberately seeded as "serial returners" so the
    # Fraud Agent has realistic high-risk patterns to detect during the demo.
    serial_returner_ids = {customers[2].id, customers[7].id, customers[11].id}

    orders = []
    for customer in customers:
        num_orders = random.randint(2, 6)
        for _ in range(num_orders):
            product_name, sku, category, price = random.choice(_PRODUCTS)
            days_ago = random.randint(3, 120)
            order = Order(
                order_number=f"ORD-{random.randint(100000, 999999)}",
                customer_id=customer.id,
                product_name=product_name,
                sku=sku,
                category=category,
                price=price,
                quantity=random.choice([1, 1, 1, 2]),
                order_date=datetime.datetime.utcnow() - datetime.timedelta(days=days_ago),
                delivery_status="delivered",
            )
            db.add(order)
            orders.append(order)
            customer.total_orders += 1
    db.flush()

    # Seed historical (already-resolved) return requests so the Analytics
    # Agent and dashboard KPIs have meaningful numbers from minute one.
    sample_statuses = ["closed", "closed", "closed", "processed"]
    sample_routing = ["Approve Refund", "Approve Replacement", "Route to Manual Review"]

    for customer in customers:
        is_serial = customer.id in serial_returner_ids
        num_returns = random.randint(3, 6) if is_serial else random.randint(0, 2)
        customer_orders = [o for o in orders if o.customer_id == customer.id]
        if not customer_orders:
            continue

        for _ in range(min(num_returns, len(customer_orders))):
            order = random.choice(customer_orders)
            reason = random.choice(_RETURN_REASON_SAMPLES)
            created_days_ago = random.randint(1, 60)
            rr = ReturnRequest(
                order_id=order.id,
                customer_id=customer.id,
                raw_reason=reason,
                category_key=random.choice(
                    ["size_issue", "damaged_defective", "wrong_item", "changed_mind", "quality_issue"]
                ),
                fraud_risk_score=round(random.uniform(60, 95), 1) if is_serial else round(random.uniform(2, 35), 1),
                routing_decision=random.choice(sample_routing),
                status=random.choice(sample_statuses),
                created_at=datetime.datetime.utcnow() - datetime.timedelta(days=created_days_ago),
                processed_at=datetime.datetime.utcnow() - datetime.timedelta(days=max(created_days_ago - 1, 0)),
            )
            db.add(rr)
            customer.total_returns += 1

        if is_serial:
            customer.is_flagged_high_risk = True

    db.commit()

    return {
        "seeded": True,
        "customers": len(customers),
        "orders": len(orders),
        "serial_returners": len(serial_returner_ids),
    }
