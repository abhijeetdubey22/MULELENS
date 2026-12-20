"""
Packages the 7 ultra-sharp 2560x1440 rendered slides into a widescreen 16:9
MuleLens_FIN06_HACKDAY2.pptx with updated honest, verified speaker notes.
"""
import os
from pptx import Presentation
from pptx.util import Inches

PNG_DIR = r"C:\Users\Abhijeet\.gemini\antigravity\brain\968754e0-fd97-4530-8761-6cecf0cc1ee5\scratch\slide-pngs"
OUT_PATH = "MuleLens_FIN06_HACKDAY2.pptx"

SPEAKER_NOTES = [
    "Slide 1 (Problem Statement — FIN06): I4C/MHA reported ₹22,845 Cr (2024) and ₹22,495 Cr (2025), with ₹8,189+ Cr saved via 1930/CFCFRMS across 23.61L+ complaints up to 31 Dec 2025 (MHA/PIB). Note: 1,457 UCBs (RBI Trend & Progress, Mar 31, 2025) and ₹1,457 Cr FY24 Card/Internet fraud (RBI Annual Report 2023-24) are a genuine coincidence across two separate RBI reports. FY25 drop occurred alongside tighter controls and reporting shifts.",
    "Slide 2 (Proposed Solution — MuleLens): Large cropped live screenshot of mulelens.vercel.app (scorecard + 5-bank graph, zero text contradiction). DPDP-aware privacy note: hashed IDs remain personal data under DPDP. Prod uses HSM-held epoch HMAC keys → PSI in Phase 3. Freezes are advisory only, requiring Nodal Officer + Compliance dual-approval alongside 1930/CFCFRMS liens.",
    "Slide 3 (Target Users): 1,497 smaller Indian institutions (1,457 UCBs + 28 RRBs + 12 SFBs, RBI/PIB), fintechs/PSPs, fraud analysts, and regulators complementing RBIH MuleHunter.AI. Honest validation status: no pilot or analyst interviews yet; first milestone post-hackathon is 5 interviews.",
    "Slide 4 (Technical Approach): All 4 methods rendered in EVERY bar group on Seed #42 (Thresh 52): Silo (17.6% R, 100% P, 0% Hub FPR), Naive Rules (64.7% R, 68.8% P [11/16], 66.7% Hub FPR [4/6]), Graph Noisy (94.1% R, 84.2% P [16/19], 0% Hub FPR), Graph Clean (94.1% R, 100% P, 0% Hub FPR). Read the 3 caveats out loud: fixed 4 rings, synthetic ML AUC, and Demo DFS vs 10K fast pass.",
    "Slide 5 (Market & Business Potential): Softened complementary positioning vs ecosystem tools (no unsourced claims about MuleHunter.AI internals). Cold-start solved: Bank #1 gets standalone value via Merchant Shield + internal cycle/dwell scoring. Realistic tiered pricing hypothesis: ₹35K/mo (Small UCB/Co-op), ₹1.5L/mo (SFB/Fintech/RRB), ₹0.25–₹1/API call. ROI reframed around compliance, mule-account liability, analyst hours & dispute ops.",
    "Slide 6 (Scalability & Architecture): Explicit Log₁₀ axis (1K → 500K txns/s) directly beneath bars. Honest scope: 20.9ms (478K/s) is in-memory scoring-only without I/O, DB, mTLS, or DFS. Production data flow: Bank Rails (HSM HMAC) → Kafka/Flink → Memgraph/Redis → PSI/Fed GNN → Console & 1930.",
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
print(f"Packed {len(prs.slides)} final retina slides + notes into {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)")
