"""
Packages the 7 ultra-sharp 2560x1440 rendered slides into a widescreen 16:9
MuleLens_FIN06_HACKDAY2.pptx with full judge-ready presenter speaker notes.
"""
import os
from pptx import Presentation
from pptx.util import Inches

PNG_DIR = r"C:\Users\Abhijeet\.gemini\antigravity\brain\968754e0-fd97-4530-8761-6cecf0cc1ee5\scratch\slide-pngs"
OUT_PATH = "MuleLens_FIN06_HACKDAY2.pptx"

SPEAKER_NOTES = [
    "Slide 1 (Problem Statement — FIN06): India saw ₹22,845 Cr in reported cyber-fraud losses in 2024 and ₹22,495 Cr in 2025 (I4C/MHA). Around 99% rely on layered mule accounts. Meanwhile, RBI's Annual Report shows Card/Internet fraud cases fell 53.5% (29,082 → 13,516) when layered controls were deployed — proving real-time layered detection works. The two remaining gaps are cross-bank blindspots and innocent merchant freezes.",
    "Slide 2 (Proposed Solution — MuleLens): 5-step zero-PII pipeline. Banks share only daily-salted SHA-256 token aliases (DPIP-Lite). Graph + ML scores velocity, cycles, and structuring while Merchant Shield protects legitimate shops. On Seed #42 (synthetic benchmark), Recall jumps from 17.6% to 94.1% (+76.5%) with 0.0% Merchant FPR and ₹0 innocent frozen.",
    "Slide 3 (Target Users): Tier-2/3 & co-op banks (fastest adoption), fintechs/PSPs (immediate merchant-churn ROI), fraud/AML investigators (golden-hour triage with 1-click SAR export), and regulators/consortiums (aligned with RBIH MuleHunter.AI & I4C Suspect Registry).",
    "Slide 4 (Technical Approach): Deterministic TypeScript engine (DFS cycles, temporal dwell, BFS min-cut freeze, Web Crypto SHA-256) + in-browser L2 Logistic Regression trained on disjoint seeds #1–#8 in 34.1ms (100% synthetic ROC-AUC). 6/6 automated regression tests pass via npm test. Honest caveat: real bank logs are noisier, testable live via our Realistic Noise toggle.",
    "Slide 5 (Market & Business Potential): Official NPCI UPI volume surged +84% in 2 years (131.1B FY24 → 185.9B FY25 → 241.6B FY26, ₹314.2L Cr value). Three-tier B2B monetization: per-check consortium API, monthly SaaS bank license, and enterprise compliance/dispute pack.",
    "Slide 6 (Scalability & Future Scope): Live single-thread 10K-txn benchmark hits 478,792 txns/sec (20.9ms) — 62× India's FY26 average daily UPI rate (7,662 txns/s) — before distributed overhead. Roadmap: Phase 2 Kafka/Flink + Memgraph/Neo4j (<100ms), Phase 3 Private Set Intersection (PSI) + Federated GNNs.",
    "Slide 7 (If We Had More Time): Temporal GNN vs. logistic benchmark on 100K+ accounts, PaySim/AMLSim real-noise calibration, production Go/FastAPI service with Redis decay + mTLS, and collaborative multi-bank RBAC workspace. Closing cue: switch straight to Start Demo in the live app!",
]

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
blank = prs.slide_layouts[6]

for i in range(1, 8):
    path = os.path.join(PNG_DIR, f"slide_{i}.png")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Missing rendered slide: {path}")
    slide = prs.slides.add_slide(blank)
    slide.shapes.add_picture(path, Inches(0), Inches(0), prs.slide_width, prs.slide_height)
    notes = slide.notes_slide
    notes.notes_text_frame.text = SPEAKER_NOTES[i - 1]

prs.save(OUT_PATH)
print(f"Packed {len(prs.slides)} retina slides + speaker notes into {OUT_PATH} ({os.path.getsize(OUT_PATH) / 1024:.1f} KB)")
