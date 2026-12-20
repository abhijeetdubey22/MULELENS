# MuleLens — Cross-Bank Mule Network Detection (`FIN06`)

> **DECODEP HACKDAY 2.0** · Track: **FinTech for Social Good** · Problem ID: **`FIN06`**  
> **Live App:** [https://mulelens.vercel.app/](https://mulelens.vercel.app/) · **Interactive Slides:** [https://mulelens.vercel.app/slides.html](https://mulelens.vercel.app/slides.html)  
> **Disclaimer:** 100% synthetic dummy accounts, institutions, and transactions. Zero real PII, credentials, or funds. Public industry stats (RBI, NPCI, I4C) are cited strictly on Slides 1, 5 & 6.

MuleLens is a privacy-preserving, explainable cross-bank graph intelligence console that separates **coordinated mule rings** (rapid layering, circular wash loops, sub-₹1L structuring, dormant wakeups, stealth daytime evaders) from **legitimate high-volume hubs** (retail merchants, corporate payroll, marketplace escrow) — **without exposing raw customer identities across banks.**

---

## Presentation Decks Included

- **Print-Ready 7-Slide Vector PDF:** [`MuleLens_FIN06_HACKDAY2.pdf`](./MuleLens_FIN06_HACKDAY2.pdf)
- **Widescreen PowerPoint (with Speaker Notes):** [`MuleLens_FIN06_HACKDAY2.pptx`](./MuleLens_FIN06_HACKDAY2.pptx)
- **Interactive Web Slides:** `/slides.html` (included in production build)

---

## Key Features

1. **Single-Bank Blindspot vs. Cross-Bank Consortium Reveal**  
   Toggle between **1 Bank Only (Blind)** (`17.6%` recall on Seed `#42`) and **All 5 Banks Shared** (`94.1%` recall via zero-PII daily-salted SHA-256 token aliases) — closing a **`+76.5%` recall gap** visually with live animated money-flow pulses.
2. **Merchant Shield & Counterfactual Explanations**  
   Traditional static volume/count rules wrongly freeze innocent hubs (`66.7%` Merchant FPR, `₹17.29L` frozen on Seed `#42`). MuleLens applies protective credits for repeat-customer loyalty, healthy settlement dwell, mature tenure, and business-hours cadence — achieving **`0.0%` Merchant FPR across all 5 test seeds**.
3. **Trained In-Browser ML Classifier (Zero Data Leakage)**  
   Includes a real L2-regularized Logistic Regression model trained via gradient descent on **8 disjoint synthetic seeds (`#1–#8`)** in **`~34ms`**, compared side-by-side against Naive Rules and Explainable Graph Rules with live **ROC-AUC**, **PR-AUC**, and **learned feature weights**.
4. **Optimal Min-Cut Freeze Simulator**  
   Click **Freeze Account** (or **Freeze Now**) to halt live downstream pulses and measure exact `₹ Blocked` vs `₹ Innocent Collateral`. On Seed `#42`, freezing `ML-A1` intercepts **`36.5%`** of total illicit flow with **`₹0`** innocent impact.
5. **Live 5K / 10K / 25K-Txn Scale Benchmark + DPIP-Lite Privacy API**  
   Under **API & Scale**, run an actual `O(V + E)` temporal dwell benchmark on your device (`20.9ms` for 10,000 txns = **`478,792 txns/sec` single-threaded**), inspect a real Web Crypto `SHA-256` zero-PII `POST /v1/consortium/risk-check` payload, and log disputes in the **Erroneous-Flag Appeal Queue**.
6. **Red-Team Scenario Injector & Realistic Bank Noise Toggle**  
   Inject live **4-bank layering rings**, **3-bank wash loops**, **sub-₹1L structuring**, **daytime Stealth Evaders**, or **benign Festival Shop spikes** — and flip on **Realistic Bank Noise** to stress-test honestly.

---

## Verified Benchmark Results (Threshold `52`, Clean Mode)

| Seed | Consortium Prec | Consortium Recall | Siloed (Apex) Recall | MuleLens Merch FPR | Naive Rule Merch FPR | Innocent Frozen (Naive → MuleLens) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **`#42`** (Default) | **100.0%** | **94.1%** | 17.6% | **0.0%** | 66.7% | ₹17.29L → **₹0** |
| `#108` | 88.9% | 94.1% | 17.6% | **0.0%** | 66.7% | ₹17.37L → ₹1.22L |
| `#256` | **100.0%** | **94.1%** | 17.6% | **0.0%** | 66.7% | ₹18.02L → **₹0** |
| `#777` | **100.0%** | **94.1%** | 17.6% | **0.0%** | 66.7% | ₹17.96L → **₹0** |
| `#999` | **100.0%** | **94.1%** | 17.6% | **0.0%** | 66.7% | ₹17.85L → **₹0** |

*(All metrics are computed live in browser — never hardcoded.)*

---

## Automated Tests & Local Setup

```bash
git clone https://github.com/abhijeetdubey22/MULELENS.git
cd MULELENS
npm install
npm test        # 6/6 automated engine, ML, geometry & 10K-scale tests
npm run dev     # http://localhost:5173
```

Production build (ready for **Vercel** via `vercel.json`):

```bash
npm run typecheck
npm run build
```

## Tech Stack

React 19 · TypeScript (strict) · Vite 6 · Tailwind CSS v4 · Lucide Icons · Web Crypto SHA-256 · Zero backend / Zero API keys · `110.9 kB` gzipped JS
