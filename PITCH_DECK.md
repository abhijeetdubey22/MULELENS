# MuleLens (`FIN06`) — 7-Slide Pitch Deck Content
*Directly aligned to DECODEP HACKDAY 2.0's official 7-slide PPT format.*

---

## Slide 1 — Problem Statement (`FIN06`)
**Title:** *Banks Fight Cross-Bank Fraud Blindfolded — and Freeze Innocent Merchants*
- Fraud rings (digital arrest scams, UPI/IMPS mule networks) bounce stolen money across **4–5 banks in under 15 minutes** before cashing out.
- **Two real-world failures today:**
  1. **Institutional Blindspot:** Bank A cannot inspect Bank B's ledger, breaking detection chains across banks.
  2. **High-Volume False Positives:** Static volume/count rules freeze innocent kirana stores, payroll accounts, and marketplaces (`66.7%` merchant false positives in our baseline).
- **Goal:** Detect coordinated multi-bank mule networks accurately, explain *why*, protect legitimate merchants, and expose zero customer PII.

---

## Slide 2 — Proposed Solution: **MuleLens**
**Title:** *Privacy-Preserving Cross-Bank Graph Intelligence with Merchant Shield*
- **Zero-PII Token Exchange:** Banks share only salted cryptographic aliases (`TK-XXXX-XXXX`) + graph edge metadata — no names, KYC, or raw balances.
- **Explainable Risk Engine (0–100):** Combines temporal dwell time, pass-through ratio, DFS wash cycles, sub-₹1L structuring, dormant spikes, and multi-bank reach — plus **negative Merchant Shield credits** that clear genuine commerce.
- **Minimum-Cut Freeze Simulator:** Identifies the *single* highest-leverage node to freeze to stop maximum stolen rupees with minimal collateral harm.
- **Live Interactive Proof:** 4-Step Judge Tour, Time-Replay playback, Red-Team Scenario Injector, and SAR Evidence Export.

---

## Slide 3 — Target Users
- **Tier-2 / Tier-3 & Co-operative Banks:** Need cross-bank mule visibility without building massive in-house graph teams.
- **Fintechs, Payment Aggregators & UPI Apps:** Lose trust and revenue when merchant settlements are falsely frozen.
- **Fraud & AML Investigation Units:** Need concise **reason codes** and copy-ready SAR briefs during the golden hour — not black-box alerts.
- **Regulators / Consortium Operators:** (e.g., central fraud registries & DPIP-style networks) evaluating privacy-preserving signal sharing.

---

## Slide 4 — Technical Approach
- **100% Deterministic TypeScript Graph Engine (runs client-side for live demo reliability):**
  - *Synthetic 5-Bank Generator:* Planted layering chains, circular wash loops, ₹1L-threshold structuring, dormant wakeups + tricky legitimate retail/payroll/escrow hubs.
  - *Feature Extraction:* Median fund dwell time, pass-through symmetry, bounded DFS cycle detection (hops 2–5), 2-hop cross-bank reach, repeat-counterparty loyalty, off-hours IST entropy.
  - *Interdiction Engine:* Time-respecting downstream BFS freeze simulator maximizing `illicitBlocked − 2.5 × innocentCollateral`.
- **Verified Results (5 independent seeds, threshold `52`):**
  - **Siloed Bank Recall:** `17.6%` → **Cross-Bank Consortium Recall:** **`94.1%` (`+76.5%` gap closed)**
  - **Merchant FPR:** Naive Rules **`66.7%` (`₹21.8L` frozen)** → MuleLens **`0.0%` (`₹0` frozen)**
  - **Seed #42 F1 Score:** **`97.0%`** (`100.0%` Precision, `94.1%` Recall)

---

## Slide 5 — Market & Business Potential
- **Urgency:** Rapid growth in instant-payment scams has pushed regulators worldwide (e.g., RBI MuleHunter.ai, NPCI initiatives, UK/EU AML reforms) to mandate cross-institution mule monitoring.
- **Revenue Model (B2B SaaS / Consortium API):**
  - **Tiered Subscription** for banks & fintechs based on monthly monitored account volume.
  - **Per-API-Call Risk Check** for consortium partners (DPIP-Lite token query).
  - **Compliance Pack** for automated SAR documentation and false-positive audit trails.
- **ROI Pitch:** Reducing innocent merchant freezes cuts support/dispute ops cost and churn *immediately*, paying for the platform before counting prevented fraud losses.

---

## Slide 6 — Scalability & Future Scope
- **Streaming Architecture:** Swap client engine for Kafka/Flink micro-batches + distributed graph database (Neo4j / TigerGraph / Memgraph) for sub-100ms payment-time scoring.
- **Privacy Upgrade:** Upgrade salted hashes to **Private Set Intersection (PSI)** and **Federated GNNs** so banks learn ring patterns without revealing raw graph topology.
- **Human-in-the-Loop Governance:** Add erroneous-flag appeal workflow, audit logging, and RBAC (ties directly into regulator fairness mandates).

---

## Slide 7 — If We Had More Time
1. **Real-Time Temporal GNN Benchmark:** Compare our interpretable heuristic model against TGN / GraphSAGE on larger synthetic graphs (100K+ accounts, 1M+ edges).
2. **DPIP-Lite REST API:** Expose `/v1/risk-check` and `/v1/signal-report` with time-decayed shared risk scores and measured p99 latency.
3. **Adversarial Evader Red-Team:** Simulate smarter rings that deliberately mimic merchant daylight hours and small repeat transfers to harden Merchant Shield precision.
4. **Live Multi-Role Investigator Workflow:** Collaborative case locking, analyst feedback labels, and automated drift alerts when merchant patterns shift during festivals.
