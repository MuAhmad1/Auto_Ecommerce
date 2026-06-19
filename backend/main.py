import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict, Any, List

app = FastAPI(
    title="Autonomous E-Commerce Returns Optimizer",
    description="Refactored Standalone Lightweight Dashboard API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# UPGRADED MOCK DATABASE (8 Premium Products & Profiles)
# ---------------------------------------------------------------------------
mock_orders = [
    {
        "order_number": "ORD-123456", 
        "product_name": "Wireless Headphones", 
        "sku": "HP-WRLS-01", 
        "category": "Electronics", 
        "price": 99.99, 
        "quantity": 1, 
        "customer_name": "Ahmad Ali", 
        "customer_email": "ahmad@example.com", 
        "order_date": "2026-06-10T10:00:00"
    },
    {
        "order_number": "ORD-789101", 
        "product_name": "Running Shoes", 
        "sku": "SH-RUN-02", 
        "category": "Apparel", 
        "price": 120.00, 
        "quantity": 1, 
        "customer_name": "Zainab Khan", 
        "customer_email": "zainab@example.com", 
        "order_date": "2026-06-12T14:30:00"
    },
    {
        "order_number": "ORD-112233", 
        "product_name": "Mechanical Keyboard", 
        "sku": "KB-MECH-05", 
        "category": "Electronics", 
        "price": 85.50, 
        "quantity": 1, 
        "customer_name": "Omar Farooq", 
        "customer_email": "omar@example.com", 
        "order_date": "2026-06-15T09:15:00"
    },
    {
        "order_number": "ORD-445566", 
        "product_name": "Smart Fitness Watch", 
        "sku": "WT-SMART-09", 
        "category": "Electronics", 
        "price": 199.00, 
        "quantity": 1, 
        "customer_name": "Ayesha Bilal", 
        "customer_email": "ayesha@example.com", 
        "order_date": "2026-06-16T18:20:00"
    },
    {
        "order_number": "ORD-778899", 
        "product_name": "Leather Travel Backpack", 
        "sku": "BK-LTHR-03", 
        "category": "Apparel", 
        "price": 145.00, 
        "quantity": 1, 
        "customer_name": "Hamza Tariq", 
        "customer_email": "hamza@example.com", 
        "order_date": "2026-06-17T11:45:00"
    },
    {
        "order_number": "ORD-990011", 
        "product_name": "Ergonomic Office Chair", 
        "sku": "CH-ERGO-11", 
        "category": "Furniture", 
        "price": 250.00, 
        "quantity": 1, 
        "customer_name": "Sana Malik", 
        "customer_email": "sana@example.com", 
        "order_date": "2026-06-18T13:10:00"
    },
    {
        "order_number": "ORD-223344", 
        "product_name": "4K Ultra-Wide Monitor", 
        "sku": "MN-4K-07", 
        "category": "Electronics", 
        "price": 349.99, 
        "quantity": 1, 
        "customer_name": "Bilal Siddiqui", 
        "customer_email": "bilal@example.com", 
        "order_date": "2026-06-18T16:05:00"
    },
    {
        "order_number": "ORD-556677", 
        "product_name": "Premium Coffee Maker", 
        "sku": "CF-PREM-22", 
        "category": "Home Appliances", 
        "price": 79.95, 
        "quantity": 1, 
        "customer_name": "Mariam Khan", 
        "customer_email": "mariam@example.com", 
        "order_date": "2026-06-19T08:30:00"
    }
]

processed_returns = []
mock_notifications = []

# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "returns-optimizer-api", "timestamp": datetime.datetime.utcnow().isoformat()}


@app.get("/api/orders")
def list_orders():
    """Lists mock orders -- useful for the dashboard's 'submit a return' form."""
    return {"count": len(mock_orders), "orders": mock_orders}


@app.post("/api/returns/submit")
def submit_return(payload: Dict[str, Any]):
    """Accepts a return request and runs the single agent simulator pipeline with dynamic frequency tracking."""
    order_number = payload.get("order_number")
    reason = payload.get("reason", "")

    # Find the order in our mock DB
    order = next((o for o in mock_orders if o["order_number"] == order_number), None)
    if not order:
        raise HTTPException(status_code=404, detail=f"Order '{order_number}' not found")

    return_id = len(processed_returns) + 1
    
    # 🌟 DYNAMIC HISTORY CHECK: Count how many times this customer has already filed a return
    past_returns_count = sum(1 for r in processed_returns if r["customer_name"] == order["customer_name"])
    
    # Base risk factor matching previous keyword setup
    base_risk = 75 if "never received" in reason.lower() or "missing" in reason.lower() else 20
    
    # Frequency Multiplier: Add 25% risk for each previously intercepted return
    fraud_risk = base_risk + (past_returns_count * 25)
    fraud_risk = min(100, fraud_risk)  # Cap it at 100%
    
    # Dynamic Decision matrix based on accumulated serial behavior metrics
    if fraud_risk >= 60:
        decision = "Route to Manual Review"
    else:
        decision = "Replacement" if "damaged" in reason.lower() else "Approve Refund"
    
    classification_data = {"category_key": "CUSTOMER_DISSATISFACTION" if fraud_risk < 50 else "HIGH_RISK_CLAIM", "confidence": 0.92}
    fraud_data = {"fraud_risk_score": fraud_risk, "flags": ["High-frequency risk", f"History matches serial profile ({past_returns_count} past hits)"] if fraud_risk >= 60 else [], "is_serial_returner": fraud_risk >= 60}
    
    routing_justification = (
        f"High risk security protocol triggered due to suspicious frequency loops ({past_returns_count} past matches)."
        if fraud_risk >= 60 else 
        f"Automated compliance evaluation triggered based on risk profile status ({fraud_risk}%)."
    )
    
    routing_data = {"decision": decision, "justification": routing_justification}
    communication_data = {"subject": f"Update regarding your return request for {order_number}", "body": f"Hi {order['customer_name']}, your return request status is currently processed as: [{decision}]."}

    result = {
        "return_id": return_id,
        "order_number": order_number,
        "product_name": order["product_name"],
        "customer_name": order["customer_name"],
        "raw_reason": reason,
        "category_key": classification_data["category_key"],
        "fraud_risk_score": fraud_risk,
        "routing_decision": decision,
        "classification": classification_data,
        "fraud": fraud_data,
        "routing": routing_data,
        "communication": communication_data,
        "status": "processed",
        "created_at": datetime.datetime.utcnow().isoformat(),
        "processed_at": datetime.datetime.utcnow().isoformat()
    }

    processed_returns.append(result)

    # Add to mock notifications
    mock_notifications.append({
        "id": len(mock_notifications) + 1,
        "return_request_id": return_id,
        "recipient_email": order["customer_email"],
        "subject": communication_data["subject"],
        "body": communication_data["body"],
        "channel": "email",
        "sent_at": datetime.datetime.utcnow().isoformat()
    })

    return result


@app.get("/api/returns")
def list_returns():
    """Lists recent return requests for the dashboard table."""
    return {"count": len(processed_returns), "returns": processed_returns[::-1]}


@app.get("/api/notifications")
def list_notifications():
    """Mock notification tray contents."""
    return {"count": len(mock_notifications), "notifications": mock_notifications[::-1]}


@app.get("/api/analytics/raw")
def get_analytics_raw():
    """Instant, deterministic KPI numbers computed directly for dashboard metrics layout."""
    total_orders = len(mock_orders) + 50  # Base padding numbers
    total_returns = len(processed_returns)
    return_rate = round((total_returns / total_orders) * 100, 1) if total_orders else 0.0

    category_counts = {}
    routing_counts = {}
    fraud_flagged = 0

    for r in processed_returns:
        cat = r["category_key"]
        dec = r["routing_decision"]
        category_counts[cat] = category_counts.get(cat, 0) + 1
        routing_counts[dec] = routing_counts.get(dec, 0) + 1
        if r["fraud_risk_score"] >= 60:
            fraud_flagged += 1

    return {
        "total_orders": total_orders,
        "total_returns": total_returns,
        "overall_return_rate_pct": return_rate,
        "top_category": max(category_counts, key=category_counts.get) if category_counts else "None",
        "fraud_flagged_count": fraud_flagged,
        "category_counts": category_counts,
        "routing_decision_counts": routing_counts,
        "generated_at": datetime.datetime.utcnow().isoformat(),
    }


@app.get("/api/analytics")
def get_analytics():
    """Fallback endpoint redirection to prevent dashboard schema template crashing."""
    return {
        "total_returns_analyzed": len(processed_returns),
        "overall_return_rate_pct": 4.2,
        "top_category": "Electronics",
        "fraud_flagged_count": len([r for r in processed_returns if r["fraud_risk_score"] >= 60]),
        "summary": "System metrics operational. Return patterns are safely simulated within dynamic thresholds.",
        "generated_at": datetime.datetime.utcnow().isoformat(),
    }


@app.post("/api/admin/reseed")
def reseed():
    global processed_returns, mock_notifications
    processed_returns = []
    mock_notifications = []
    return {"reseeded": True, "details": "Mock environment storage reset successful."}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)