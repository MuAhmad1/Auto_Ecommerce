import datetime
import json
from typing import Optional, List, Dict, Any

# ---------------------------------------------------------------------------
# Public entry points -- fully mocked to mimic the upstream sequential logic
# ---------------------------------------------------------------------------

def run_returns_crew(
    raw_reason: str,
    customer_history: dict,
    current_return: dict,
    order_value: float,
    customer_name: str,
    product_name: str,
) -> dict:
    """
    Simulates the sequential execution of 4 agents (Classification -> Fraud -> Routing -> Communication)
    without using external CrewAI dependencies, preventing Python version compiler crashes.
    """
    
    # 1. Simulate Classification Specialist
    reason_lower = raw_reason.lower()
    if "size" in reason_lower or "fit" in reason_lower:
        category_key = "size_issue"
        reasoning = "Customer explicitly mentioned sizing or fitting issues."
    elif "damage" in reason_lower or "broken" in reason_lower or "defect" in reason_lower:
        category_key = "damaged_defective"
        reasoning = "Item reported as physically damaged or malfunctioning."
    elif "wrong" in reason_lower or "incorrect" in reason_lower:
        category_key = "wrong_item"
        reasoning = "Customer received an item variation different from order description."
    else:
        category_key = "changed_mind"
        reasoning = "Standard return category applied based on evaluation thresholds."

    classification_result = {
        "category_key": category_key,
        "confidence": 0.95,
        "reasoning": reasoning
    }

    # 2. Simulate Fraud & Abuse Risk Analyst
    total_returns = customer_history.get("total_returns", 0)
    is_serial = total_returns > 2 or customer_history.get("is_flagged_high_risk", False)
    
    # Dynamic Scoring Logic
    fraud_risk_score = 20.0
    flags = []
    if is_serial:
        fraud_risk_score += 45.0
        flags.append("high_return_frequency")
    if "never received" in reason_lower or "missing" in reason_lower:
        fraud_risk_score += 30.0
        flags.append("high_risk_claim_pattern")
        
    fraud_result = {
        "fraud_risk_score": min(fraud_risk_score, 100.0),
        "is_serial_returner": is_serial,
        "flags": flags,
        "reasoning": f"Risk assessed dynamically. Total customer historic returns evaluated: {total_returns}."
    }

    # 3. Simulate Returns Routing Decision Engine
    # Apply strict business rules from specification requirements
    if fraud_result["fraud_risk_score"] >= 70 or fraud_result["is_serial_returner"]:
        decision = "Route to Manual Review"
        justification = "Flagged automatically due to elevated fraud risk profile or serial return traits."
        requires_review = True
    elif category_key in ["damaged_defective", "wrong_item"] and fraud_result["fraud_risk_score"] < 40:
        decision = "Approve Replacement"
        justification = "Approved for complimentary replacement dispatch based on product delivery malfunction classification."
        requires_review = False
    elif category_key in ["size_issue", "changed_mind"] and fraud_result["fraud_risk_score"] < 40:
        decision = "Approve Refund"
        justification = "Standard merchant refund pipeline authorization granted."
        requires_review = False
    else:
        decision = "Route to Manual Review"
        justification = "System defaulted transaction routing threshold to human desk review."
        requires_review = True

    routing_result = {
        "decision": decision,
        "justification": justification,
        "requires_human_review": requires_review
    }

    # 4. Simulate Customer Communication Specialist
    if decision == "Approve Refund":
        subject = "Your return refund has been initialized"
        body = f"Hi {customer_name}, we have approved your return request for \"{product_name}\". Your financial statement credits will process within 3-5 business days."
        tone = "reassuring"
    elif decision == "Approve Replacement":
        subject = "Your replacement package order is on the way!"
        body = f"Hi {customer_name}, great news! A brand new replacement unit for \"{product_name}\" has been scheduled for dispatch. Tracking links will follow."
        tone = "neutral"
    else:
        subject = "We are reviewing your return request"
        body = f"Hi {customer_name}, your return query regarding \"{product_name}\" has been safely submitted to our dedicated support tier. Expect updates within 24-48 hours."
        tone = "neutral"

    communication_result = {
        "subject": subject,
        "body": body,
        "tone": tone
    }

    return {
        "classification": classification_result,
        "fraud": fraud_result,
        "routing": routing_result,
        "communication": communication_result,
        "processed_at": datetime.datetime.utcnow().isoformat(),
    }


def run_analytics_crew(aggregate_data: dict) -> dict:
    """Simulates the Operations Analyst rolling up analytical KPIs safely."""
    total_returns = aggregate_data.get("total_returns", 0)
    total_orders = aggregate_data.get("total_orders", 50)
    
    return_rate = round((total_returns / total_orders) * 100, 1) if total_orders else 0.0
    
    return {
        "total_returns_analyzed": total_returns,
        "overall_return_rate_pct": return_rate,
        "top_category": "size_issue",
        "fraud_flagged_count": aggregate_data.get("fraud_flagged_raw_count", 0),
        "summary": "E-commerce merchant operational returns logs fall within nominal distribution parameters. Risk tracking index is active."
    }