import pytest

from app.utils.pricing import ADDITIONAL_AMOUNT, calculate_estimated_price, format_price


@pytest.mark.parametrize(
    ("weightage", "expected"),
    [(1, 26), (10, 35), (20, 45), (40, 65), (60, 85), (80, 105), (100, 125)],
)
def test_price_is_weightage_plus_fixed_25(weightage, expected):
    assert calculate_estimated_price(weightage) == expected


def test_additional_amount_is_fixed_not_percentage():
    assert ADDITIONAL_AMOUNT == 25
    # 25% of 40 would be 10 -> 50. The rule is a fixed +25 -> 65.
    assert calculate_estimated_price(40) == 65


@pytest.mark.parametrize("weightage", [0, -5, 101, 1000])
def test_out_of_range_weightage_rejected(weightage):
    with pytest.raises(ValueError):
        calculate_estimated_price(weightage)


@pytest.mark.parametrize("weightage", [40.5, "40", True, None])
def test_non_integer_weightage_rejected(weightage):
    with pytest.raises(TypeError):
        calculate_estimated_price(weightage)


def test_format_price():
    assert format_price(65, "£", "GBP") == "£65"
    assert format_price(65, "", "GBP") == "65 GBP"
    assert format_price(65) == "65"
