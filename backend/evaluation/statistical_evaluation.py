"""
Stage 10 — Pilot Before/After Statistical Evaluation Harness (HOD Section 11.4).

Implements:
- Paired t-test (e.g., pre- vs post-deployment waiting times across participating PHCs)
- Mann-Whitney U test (non-parametric comparison for skewed service-time or satisfaction scores)
- Chi-square test of independence (e.g., pre- vs post-deployment immunisation completion or attendance proportions)

Uses Python standard library (`math`) so it runs cleanly in zero-dependency environments.
"""

from __future__ import annotations

import json
import math
from typing import Sequence


def mean(values: Sequence[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def sample_std(values: Sequence[float]) -> float:
    n = len(values)
    if n < 2:
        return 0.0
    m = mean(values)
    return math.sqrt(sum((x - m) ** 2 for x in values) / (n - 1))


def paired_t_test(before: Sequence[float], after: Sequence[float]) -> dict:
    """Computes paired t-statistic and normal-approximated two-sided p-value."""
    if len(before) != len(after) or len(before) < 2:
        raise ValueError("Paired samples must have equal length >= 2.")
    diffs = [a - b for b, a in zip(before, after)]
    n = len(diffs)
    md = mean(diffs)
    sd = sample_std(diffs)
    se = sd / math.sqrt(n) if sd > 0 else 0.0
    t_stat = md / se if se > 0 else 0.0
    # Two-sided p-value approximation via error function for large/moderate n
    p_approx = math.erfc(abs(t_stat) / math.sqrt(2.0))
    return {
        "test": "paired_t_test",
        "n_pairs": n,
        "mean_before": round(mean(before), 3),
        "mean_after": round(mean(after), 3),
        "mean_difference": round(md, 3),
        "t_statistic": round(t_stat, 4),
        "p_value_approx": round(p_approx, 6),
        "statistically_significant_0_05": p_approx < 0.05,
    }


def mann_whitney_u(group_a: Sequence[float], group_b: Sequence[float]) -> dict:
    """Computes Mann-Whitney U statistic and normal-approximated two-sided p-value."""
    n1, n2 = len(group_a), len(group_b)
    if n1 == 0 or n2 == 0:
        raise ValueError("Both groups must be non-empty.")

    combined = [(v, 0) for v in group_a] + [(v, 1) for v in group_b]
    combined.sort(key=lambda x: x[0])

    ranks = [0.0] * len(combined)
    i = 0
    while i < len(combined):
        j = i
        while j + 1 < len(combined) and combined[j + 1][0] == combined[i][0]:
            j += 1
        avg_rank = (i + 1 + j + 1) / 2.0
        for k in range(i, j + 1):
            ranks[k] = avg_rank
        i = j + 1

    r1 = sum(r for r, (_, grp) in zip(ranks, combined) if grp == 0)
    u1 = r1 - n1 * (n1 + 1) / 2.0
    u2 = n1 * n2 - u1
    u_stat = min(u1, u2)

    mu = n1 * n2 / 2.0
    sigma = math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12.0)
    z = (u_stat - mu) / sigma if sigma > 0 else 0.0
    p_approx = math.erfc(abs(z) / math.sqrt(2.0))
    return {
        "test": "mann_whitney_u",
        "n_before": n1,
        "n_after": n2,
        "u_statistic": round(u_stat, 3),
        "z_score": round(z, 4),
        "p_value_approx": round(p_approx, 6),
        "statistically_significant_0_05": p_approx < 0.05,
    }


def chi_square_2x2(before_success: int, before_total: int, after_success: int, after_total: int) -> dict:
    """Computes 2x2 Pearson Chi-square statistic (df=1) and p-value."""
    a = before_success
    b = before_total - before_success
    c = after_success
    d = after_total - after_success
    total = a + b + c + d
    if total == 0:
        raise ValueError("Total observations must be > 0.")

    denom = (a + b) * (c + d) * (a + c) * (b + d)
    chi2 = (total * ((a * d - b * c) ** 2)) / denom if denom > 0 else 0.0
    # For df=1, chi2 == z^2, so p = erfc(sqrt(chi2 / 2))
    p_val = math.erfc(math.sqrt(chi2 / 2.0))
    return {
        "test": "chi_square_2x2",
        "before_rate_pct": round((a / before_total) * 100, 2) if before_total else 0.0,
        "after_rate_pct": round((c / after_total) * 100, 2) if after_total else 0.0,
        "chi_square": round(chi2, 4),
        "df": 1,
        "p_value": round(p_val, 6),
        "statistically_significant_0_05": p_val < 0.05,
    }


def run_synthetic_pilot_evaluation() -> dict:
    """Demonstrates HOD Section 11.4 pilot evaluation on clearly labelled synthetic baseline/post data."""
    wait_before = [68.0, 74.0, 62.0, 80.0, 71.0, 65.0]
    wait_after = [32.0, 35.0, 29.0, 38.0, 31.0, 30.0]

    satisfaction_before = [2.8, 3.0, 2.5, 3.1, 2.9, 2.7]
    satisfaction_after = [4.5, 4.6, 4.2, 4.7, 4.4, 4.5]

    return {
        "dataset_label": "SYNTHETIC_PILOT_BENCHMARK_DEMO",
        "waiting_time_paired_t": paired_t_test(wait_before, wait_after),
        "satisfaction_mann_whitney_u": mann_whitney_u(satisfaction_before, satisfaction_after),
        "immunisation_completion_chi_square": chi_square_2x2(118, 200, 168, 200),
    }


if __name__ == "__main__":
    print(json.dumps(run_synthetic_pilot_evaluation(), indent=2))
