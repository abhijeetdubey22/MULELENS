# MuleLens — Requirements (`FIN06`)

## Challenge
- **Hackathon:** DECODEP HACKDAY 2.0 (19–20 December 2026)
- **Problem ID:** `FIN06` — Cross-Bank Mule Network Detection (Graph Demo)
- **Mode:** 100% synthetic simulation data (zero real PII, credentials, or external API dependencies)

## Core Goals
1. **Synthetic Multi-Bank Transaction Graph:** 5 fictional Indian-style banks with planted mule typologies (Fan-Out/Fan-In Layering, Circular Wash Loop, Threshold Structuring/Smurfing, Dormant Account Wakeup) and tricky legitimate high-volume hubs (Retail Merchant, Corporate Payroll, Marketplace Escrow).
2. **Real Explainable Risk Engine:** Deterministic graph & temporal scoring (`0–100`) returning transparent weighted **Reason Codes** and **Merchant Shield** clearing factors.
3. **Cross-Bank Privacy Visibility Switch (Key Differentiator):** Live toggle comparing **Single-Bank Siloed View** (exposing the real-world blindspot where cross-bank rings look fragmented) vs. **Cross-Bank Consortium Graph** (using salted HMAC-style token hashes with zero PII leakage).
4. **Counterfactual Freeze / Minimum-Cut Simulator (Key Differentiator):** Interactive `Simulate Freeze` on any node plus `Optimal Interdiction` recommender calculating exact `₹ Illicit Blocked`, `% Ring Stopped`, and `Collateral Innocent Customers Impacted`.
5. **Adversarial Scenario Injector:** One-click live injection of new attack rings (Layering, Wash Loop, Structuring, Dormant Wakeup) and benign Festival Merchant Spikes to stress-test the detector live.
6. **Time-Replay Cinema Mode:** Chronological animated playback showing money-flow pulses racing across banks with live dwell-time tracking.
7. **Live Evaluation Lab:** Exact Precision, Recall, F1, Overall FPR, **Merchant-Specific FPR**, Confusion Matrix, interactive PR/FPR threshold curve, **Naive Rule Baseline vs. MuleLens** head-to-head comparison, and multi-seed stability check.
8. **Exportable SAR Brief:** Copy-ready Markdown and downloadable JSON evidence brief clearly marked `SIMULATION ONLY`.

## Non-Functional Constraints
- Runs 100% client-side in-browser for zero-latency demo reliability and instant static deployment.
- Accessible OLED Obsidian dark command-center UI (`Fira Sans` + tabular `Fira Code`, shape-encoded node types, keyboard focus, reduced-motion support).
- Zero hardcoded evaluation metrics — every KPI updates dynamically from graph state and threshold.
