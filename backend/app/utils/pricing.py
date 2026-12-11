"""Pricing rules.

Estimated price = assignment weightage + a FIXED additional amount of 25.
(25 is an absolute amount, not a percentage.)
"""

from __future__ import annotations

ADDITIONAL_AMOUNT = 25
MIN_WEIGHTAGE = 1
MAX_WEIGHTAGE = 100


def calculate_estimated_price(weightage: int) -> int:
    if isinstance(weightage, bool) or not isinstance(weightage, int):
        raise TypeError("weightage must be an integer")
    if not MIN_WEIGHTAGE <= weightage <= MAX_WEIGHTAGE:
        raise ValueError(f"weightage must be between {MIN_WEIGHTAGE} and {MAX_WEIGHTAGE}")
    return weightage + ADDITIONAL_AMOUNT


def format_price(amount: int, currency_symbol: str = "", currency_code: str = "") -> str:
    if currency_symbol:
        return f"{currency_symbol}{amount}"
    if currency_code:
        return f"{amount} {currency_code}"
    return str(amount)
