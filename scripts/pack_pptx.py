"""
Packages the 7 ultra-sharp 2560x1440 rendered slides into a widescreen 16:9
MuleLens_FIN06_HACKDAY2.pptx with updated honest, fact-checked speaker notes.
"""
import os
from pptx import Presentation
from pptx.util import Inches

PNG_DIR = r"C:\Users\Abhijeet\.gemini\antigravity\brain\968754e0-fd97-4530-8761-6cecf0cc1ee5\scratch\slide-pngs"
OUT_PATH = "MuleLens_FIN06_HACKDAY2.pptx"

SPEAKER_NOTES = [
    "Slide 1 (Problem Statement — FIN06): I4C/MHA reported ₹22,845 Cr cyber-fraud losses in 2024 and ₹22,495 Cr in 2025, with ₹8,189+ Cr saved via 1930/CFCFRMS liens. Scope note: RBI's FY25 Card/Internet figure (₹520 Cr, 13,516 cases) covers bank-reported card/internet fraud, while I4C logs all citizen cyber-fraud complaints. The FY25 drop occurred alongside tighter controls and reporting shifts. Two gaps remain: cross-bank blindspots and innocent merchant freezes.",
    "Slide 2 (Proposed Solution — MuleLens): Live screenshot of mulelens.vercel.app. Note our tightened DPDP-aware privacy claim: hashed IDs are pseudonymised personal data, NOT zero-PII. Prototype uses local SHA-256; production uses HSM-held epoch HMAC keys (limiting cross-day linkage) and upgrades to Private Set Intersection (PSI). Freezes are advisory only — requiring human dual-approval alongside 1930/CFCFRMS workflows.",
    "Slide 3 (Target Users): Primary wedge is 1,497 mid-tier Indian institutions (1,457 UCBs + 28 RRBs + 12 SFBs, official RBI/PIB figures). Also fintechs/PSPs, fraud analysts handling 1930 alerts, and regulators/consortiums complementing RBIH MuleHunter.AI. Honest validation note: no live bank pilot yet — first post-hackathon step is 5 analyst interviews.",
    "Slide 4 (Technical Approach): Clean vs. Realistic Noise across 5 seeds with exact counts (16/17 mules caught, +76.5 percentage points over 1-bank silo's 3/17). Under realistic noise, precision honestly drops to 76.2–88.9% (2–5 FPs), while benign hubs stay 0/6 (vs 4/6 naive). Explicitly note: fixed 4-ring topology keeps 16/17 constant, synthetic ML ROC-AUC shares generator family, and 10K benchmark (10/12 rings, no DFS) is a separate fast pass.",
    "Slide 5 (Market & Business Potential): Competitive positioning vs RBIH MuleHunter.AI (complement, not replace) and legacy rules. Cold-start solved: Bank #1 gets standalone value from Merchant Shield + internal cycle/dwell scoring. Indicative SaaS hypothesis: ₹1.5L/mo (100 banks ≈ ₹18 Cr ARR) + ₹0.25–₹1/API call. Break-even hypothesis: 1 prevented ≥₹1.5L scam or ~30–50 saved dispute hours/month.",
    "Slide 6 (Scalability & Architecture): Honest throughput scope: 20.9ms (478K/s) is in-memory, scoring-only, single-thread without I/O, DB, mTLS, or DFS. Compared against both FY26 UPI average (7,662 txns/s) and illustrative peak burst (~25K–40K txns/s). Full Phase 2–3 production data flow diagram shown: Bank Rails (HSM HMAC) → Kafka/Flink → Memgraph/Redis → PSI/Fed GNN → Dual-approval Console & 1930.",
    "Slide 7 (If We Had More Time): 5 fraud-analyst interviews, PaySim/AMLSim benchmark at 0.1% fraud prevalence, Go/FastAPI + HSM HMAC service, and Private Set Intersection. Live demo QR code points straight to https://mulelens.vercel.app/.",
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
    slide.notes_slide.notes_text_frame.text = SPEAKER_NOTES[i - 1]

prs.save(OUT_PATH)
print(f"Packed {len(prs.slides)} audited retina slides + notes into {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)")
