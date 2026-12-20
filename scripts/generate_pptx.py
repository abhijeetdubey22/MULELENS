"""
Generates MuleLens_FIN06_HACKDAY2.pptx — a custom, dark-mode, widescreen (16:9)
7-slide executive pitch deck matching DECODEP HACKDAY 2.0's official format.
"""
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_LABEL_POSITION
from pptx.chart.data import CategoryChartData

# Design Tokens — matched directly to MuleLens OLED Obsidian UI
BG       = RGBColor(0x02, 0x06, 0x17)
PANEL    = RGBColor(0x0B, 0x11, 0x20)
SURFACE  = RGBColor(0x0F, 0x17, 0x2A)
BORDER   = RGBColor(0x1E, 0x29, 0x3B)
WHITE    = RGBColor(0xF8, 0xFA, 0xFC)
MUTED    = RGBColor(0x94, 0xA3, 0xB8)
DIM      = RGBColor(0x64, 0x74, 0x8B)
SKY      = RGBColor(0x38, 0xBD, 0xF8)
EMERALD  = RGBColor(0x22, 0xC5, 0x5E)
RED      = RGBColor(0xEF, 0x44, 0x44)
AMBER    = RGBColor(0xF5, 0x9E, 0x0B)
VIOLET   = RGBColor(0xA7, 0x8B, 0xFA)

FONT_SANS = "Segoe UI"
FONT_MONO = "Consolas"

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)


def set_bg(slide, color=BG):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, x, y, w, h, fill=PANEL, line=BORDER, line_w=1.0, radius=True):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius and len(shp.adjustments) > 0:
        shp.adjustments[0] = 0.06
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(line_w)
    return shp


def add_text(slide, x, y, w, h, text, size=14, color=WHITE, bold=False,
             font=FONT_SANS, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, line_spacing=1.2):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.02)
    tf.margin_right = Inches(0.02)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    run = p.add_run()
    run.text = text
    run.font.name = font
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.bold = bold
    return tb


def add_bullets(slide, x, y, w, h, items, size=13, color=WHITE, bullet_color=SKY, gap=8):
    """items: list of (bold_prefix, body_text)"""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.02)
    tf.margin_right = Inches(0.02)
    for idx, (prefix, body) in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(gap)
        p.line_spacing = 1.22
        r0 = p.add_run()
        r0.text = "▸ "
        r0.font.name = FONT_SANS
        r0.font.size = Pt(size)
        r0.font.color.rgb = bullet_color
        r0.font.bold = True

        if prefix:
            r1 = p.add_run()
            r1.text = prefix + " "
            r1.font.name = FONT_SANS
            r1.font.size = Pt(size)
            r1.font.color.rgb = WHITE
            r1.font.bold = True

        r2 = p.add_run()
        r2.text = body
        r2.font.name = FONT_SANS
        r2.font.size = Pt(size)
        r2.font.color.rgb = MUTED
    return tb


def add_header(slide, slide_num, kicker, title, accent=SKY):
    # Top accent bar
    add_rect(slide, 0, 0, 13.333, 0.06, fill=accent, line=None, radius=False)
    # Kicker pill
    pill = add_rect(slide, 0.65, 0.38, 2.75, 0.32, fill=SURFACE, line=accent, line_w=0.9)
    tf = pill.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = kicker
    r.font.name = FONT_MONO
    r.font.size = Pt(9.5)
    r.font.bold = True
    r.font.color.rgb = accent

    # Title
    add_text(slide, 0.65, 0.80, 11.4, 0.68, title, size=29, color=WHITE, bold=True)

    # Top-right tag
    add_text(slide, 9.8, 0.40, 2.88, 0.32, f"MULELENS · FIN06 · {slide_num}/7",
             size=9.5, color=DIM, font=FONT_MONO, align=PP_ALIGN.RIGHT, valign=MSO_ANCHOR.MIDDLE)

    # Footer
    add_rect(slide, 0.65, 7.02, 12.03, 0.015, fill=BORDER, line=None, radius=False)
    add_text(slide, 0.65, 7.08, 9.5, 0.28,
             "DECODEP HACKDAY 2.0  |  FinTech for Social Good  |  100% Synthetic Simulation Data (No Real PII)",
             size=8.5, color=DIM, font=FONT_MONO)
    add_text(slide, 10.5, 7.08, 2.18, 0.28, "MuleLens Graph Intelligence",
             size=8.5, color=SKY, font=FONT_SANS, align=PP_ALIGN.RIGHT)


def add_kpi_card(slide, x, y, w, h, value, label, sub, accent=EMERALD):
    add_rect(slide, x, y, w, h, fill=PANEL, line=accent, line_w=1.2)
    add_text(slide, x + 0.18, y + 0.16, w - 0.36, 0.52, value, size=27, color=accent, bold=True, font=FONT_MONO)
    add_text(slide, x + 0.18, y + 0.68, w - 0.36, 0.28, label, size=11.5, color=WHITE, bold=True)
    add_text(slide, x + 0.18, y + 0.96, w - 0.36, 0.34, sub, size=9.5, color=MUTED)


def build_deck(out_path):
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H
    blank = prs.slide_layouts[6]

    # =========================================================================
    # SLIDE 1 — PROBLEM STATEMENT (WITH HOOK + HERO VISUAL)
    # =========================================================================
    s1 = prs.slides.add_slide(blank)
    set_bg(s1)
    add_header(s1, 1, "01 · PROBLEM STATEMENT", "Banks Fight Cross-Bank Fraud Blindfolded —\nand Freeze Innocent Merchants", RED)

    # Left: 2 crisp real-world failure cards
    add_rect(s1, 0.65, 2.05, 6.1, 1.85, fill=PANEL, line=RED, line_w=1.2)
    add_text(s1, 0.92, 2.25, 5.5, 0.35, "FAILURE 1 · THE INSTITUTIONAL BLINDSPOT", size=11, color=RED, bold=True, font=FONT_MONO)
    add_text(s1, 0.92, 2.65, 5.5, 0.42, "17.6% Recall When One Bank Looks Alone", size=18, color=WHITE, bold=True)
    add_text(s1, 0.92, 3.12, 5.5, 0.65,
             "In digital-arrest and UPI scams, stolen money hops across 4–5 banks in under 15 minutes. Bank A cannot see Bank B's ledger, so the laundering chain disappears.",
             size=11.5, color=MUTED)

    add_rect(s1, 0.65, 4.10, 6.1, 1.85, fill=PANEL, line=AMBER, line_w=1.2)
    add_text(s1, 0.92, 4.30, 5.5, 0.35, "FAILURE 2 · COLLATERAL MERCHANT FREEZES", size=11, color=AMBER, bold=True, font=FONT_MONO)
    add_text(s1, 0.92, 4.70, 5.5, 0.42, "66.7% False Positives on Legitimate Hubs", size=18, color=WHITE, bold=True)
    add_text(s1, 0.92, 5.17, 5.5, 0.65,
             "Basic volume/count rules can't tell a mule ring apart from a busy kirana shop, payroll account, or marketplace escrow — freezing ₹17.29L of innocent commerce.",
             size=11.5, color=MUTED)

    # Right: Visual 5-bank scam hop diagram
    add_rect(s1, 7.15, 2.05, 5.53, 3.90, fill=PANEL, line=BORDER, line_w=1.2)
    add_text(s1, 7.42, 2.25, 5.0, 0.32, "HOW A 14-MINUTE MULE RUSH EVADES SILOS", size=10.5, color=SKY, bold=True, font=FONT_MONO)

    nodes = [
        (7.50, 2.85, 1.38, 0.62, "VICTIM\nApex Bank", AMBER),
        (9.22, 2.85, 1.38, 0.62, "MULE A1\n2m hold", RED),
        (10.94, 2.85, 1.40, 0.62, "MULE A2\nSahyadri", RED),
        (7.50, 4.05, 1.50, 0.62, "MULE A3\nDeccan (4m)", RED),
        (9.28, 4.05, 1.50, 0.62, "MULE A4\nMeridian (5m)", RED),
        (11.02, 4.05, 1.32, 0.62, "ATM EXIT\nKonkan (14m)", RED),
    ]
    for nx, ny, nw, nh, label, col in nodes:
        box = add_rect(s1, nx, ny, nw, nh, fill=SURFACE, line=col, line_w=1.5)
        tf = box.text_frame
        tf.word_wrap = True
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        r.text = label
        r.font.name = FONT_MONO
        r.font.size = Pt(9.2)
        r.font.bold = True
        r.font.color.rgb = WHITE

    # Connecting indicators
    add_text(s1, 8.88, 2.98, 0.36, 0.35, "→", size=18, color=RED, bold=True, align=PP_ALIGN.CENTER)
    add_text(s1, 10.60, 2.98, 0.36, 0.35, "→", size=18, color=RED, bold=True, align=PP_ALIGN.CENTER)
    add_text(s1, 9.00, 4.18, 0.30, 0.35, "·", size=18, color=RED, bold=True, align=PP_ALIGN.CENTER)
    add_text(s1, 10.76, 4.18, 0.30, 0.35, "→", size=18, color=RED, bold=True, align=PP_ALIGN.CENTER)

    # Bottom contrast strip inside diagram
    add_rect(s1, 7.42, 5.02, 4.98, 0.66, fill=SURFACE, line=EMERALD, line_w=1.0)
    add_text(s1, 7.62, 5.13, 4.58, 0.44,
             "GOAL (FIN06): Connect multi-bank signals WITHOUT sharing names, catch rings accurately, explain why, and protect real shops.",
             size=10.2, color=EMERALD, bold=True)

    # Bottom ribbon
    add_text(s1, 0.65, 6.20, 12.0, 0.48,
             "DECODEP HACKDAY 2.0  ·  Team Prototype: MuleLens (Cross-Bank Mule Network Detection — Graph Demo)  ·  19–20 Dec 2026",
             size=11, color=DIM, font=FONT_MONO, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 2 — PROPOSED SOLUTION (MULELENS)
    # =========================================================================
    s2 = prs.slides.add_slide(blank)
    set_bg(s2)
    add_header(s2, 2, "02 · PROPOSED SOLUTION", "MuleLens: Zero-PII Cross-Bank Graph Intelligence", EMERALD)

    pillars = [
        ("01", "Zero-PII Token Exchange", SKY,
         "Banks share only daily-salted SHA-256 token hashes (DPIP-Lite) — never customer names, PAN/Aadhaar, account numbers, or raw balances. Closes a +76.5% recall gap."),
        ("02", "Merchant Shield Credits", EMERALD,
         "Instead of naive volume caps, accounts earn negative protective credits for repeat customers, healthy settlement dwell, mature tenure, and business-hours cadence."),
        ("03", "Min-Cut Freeze Simulator", AMBER,
         "Finds the single highest-leverage node to freeze first. Blocking ML-A1 intercepts 36.5% of total illicit flow across all 5 banks with ₹0 innocent collateral."),
        ("04", "Explainable SAR + Appeals", VIOLET,
         "Every alert ships human-readable reason codes, copy-ready Markdown/JSON SAR reports, live attack injection, and an auditable erroneous-flag dispute queue."),
    ]
    for idx, (num, title, col, desc) in enumerate(pillars):
        col_i = idx % 2
        row_i = idx // 2
        px = 0.65 + col_i * 6.18
        py = 1.88 + row_i * 2.06
        add_rect(s2, px, py, 5.85, 1.82, fill=PANEL, line=col, line_w=1.2)
        badge = add_rect(s2, px + 0.22, py + 0.22, 0.56, 0.42, fill=SURFACE, line=col, line_w=1.0)
        tf = badge.text_frame
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        r.text = num
        r.font.name = FONT_MONO
        r.font.size = Pt(12)
        r.font.bold = True
        r.font.color.rgb = col
        add_text(s2, px + 0.94, py + 0.24, 4.65, 0.40, title, size=17, color=WHITE, bold=True)
        add_text(s2, px + 0.22, py + 0.80, 5.40, 0.85, desc, size=11.5, color=MUTED, line_spacing=1.28)

    # Bottom Proof Strip (4 crisp KPIs)
    add_kpi_card(s2, 0.65, 5.98, 2.86, 0.92, "94.1%", "Recall (5 Banks)", "vs 17.6% single-bank", EMERALD)
    add_kpi_card(s2, 3.71, 5.98, 2.86, 0.92, "0.0%", "Merchant FPR", "vs 66.7% naive rules", SKY)
    add_kpi_card(s2, 6.77, 5.98, 2.86, 0.92, "₹0", "Innocent Frozen", "vs ₹17.29L naive", EMERALD)
    add_kpi_card(s2, 9.83, 5.98, 2.85, 0.92, "478K/s", "Live Throughput", "20.9ms for 10K txns", VIOLET)

    # =========================================================================
    # SLIDE 3 — TARGET USERS
    # =========================================================================
    s3 = prs.slides.add_slide(blank)
    set_bg(s3)
    add_header(s3, 3, "03 · TARGET USERS", "Built for Everyone Fighting Mule Fraud —\nand Every Honest Business Caught in the Crossfire", SKY)

    users = [
        ("Tier-2/3 & Co-op Banks", "PRIMARY BUYER", SKY, [
            ("Pain:", "Can't see cross-bank hops or afford huge ML teams."),
            ("Value:", "Plug into consortium risk signals via one lightweight API."),
            ("Impact:", "Stop fast cash-outs before funds leave the network."),
        ]),
        ("Fintechs & Payment Apps", "HIGH-GROWTH SEGMENT", EMERALD, [
            ("Pain:", "False merchant freezes drive churn and support disputes."),
            ("Value:", "Merchant Shield clears genuine high-volume shops automatically."),
            ("Impact:", "Protect merchant GMV and user trust."),
        ]),
        ("Fraud & AML Investigators", "DAILY OPERATORS", AMBER, [
            ("Pain:", "Drowning in noisy alerts with opaque black-box scores."),
            ("Value:", "Animated path replay, reason codes & 1-click SAR export."),
            ("Impact:", "Triage golden-hour scams in minutes, not hours."),
        ]),
        ("Regulators & Consortiums", "ECOSYSTEM ENABLER", VIOLET, [
            ("Pain:", "Mandating fraud sharing while upholding strict privacy."),
            ("Value:", "Zero-PII SHA-256 tokens + auditable dispute override trail."),
            ("Impact:", "Fair, compliant, cross-institution resilience."),
        ]),
    ]
    for idx, (title, tag, col, bullets) in enumerate(users):
        cx = 0.65 + (idx % 2) * 6.18
        cy = 1.92 + (idx // 2) * 2.40
        add_rect(s3, cx, cy, 5.85, 2.16, fill=PANEL, line=col, line_w=1.15)
        add_text(s3, cx + 0.25, cy + 0.20, 5.3, 0.24, tag, size=9.5, color=col, bold=True, font=FONT_MONO)
        add_text(s3, cx + 0.25, cy + 0.46, 5.3, 0.38, title, size=18, color=WHITE, bold=True)
        add_bullets(s3, cx + 0.25, cy + 0.94, 5.35, 1.10, bullets, size=11.5, bullet_color=col, gap=6)

    # =========================================================================
    # SLIDE 4 — TECHNICAL APPROACH (REAL CHART + ARCHITECTURE)
    # =========================================================================
    s4 = prs.slides.add_slide(blank)
    set_bg(s4)
    add_header(s4, 4, "04 · TECHNICAL APPROACH", "Hybrid Graph + In-Browser ML Engine — Verified Live", VIOLET)

    # Left: Pipeline Architecture boxes
    add_text(s4, 0.65, 1.72, 5.4, 0.30, "ARCHITECTURE PIPELINE (100% DETERMINISTIC TS)", size=10, color=SKY, bold=True, font=FONT_MONO)
    stages = [
        ("1. Synthetic 5-Bank Graph", "4 planted scam typologies + 3 benign hubs + Stealth Evader & Realistic Noise toggle", SKY),
        ("2. DPIP-Lite Privacy Layer", "Daily-salted Web Crypto SHA-256 token aliases — zero PII crosses bank boundaries", EMERALD),
        ("3. Temporal Feature Extractor", "Median dwell, pass-through ratio, DFS wash cycles (2–5 hops), ₹1L split ratio, 2-hop reach", VIOLET),
        ("4. Dual Scoring Engines", "Auditable Graph Rules (SAR reason codes) + L2 Logistic ML trained on disjoint seeds #1–#8", AMBER),
        ("5. Interdiction & Proof", "BFS min-cut Freeze Simulator, live PR/FPR curve, 6/6 automated tests (npm test)", RED),
    ]
    for i, (st_title, st_desc, col) in enumerate(stages):
        sy = 2.10 + i * 0.88
        add_rect(s4, 0.65, sy, 5.55, 0.74, fill=PANEL, line=col, line_w=1.0)
        add_text(s4, 0.85, sy + 0.08, 5.15, 0.26, st_title, size=12, color=WHITE, bold=True)
        add_text(s4, 0.85, sy + 0.34, 5.15, 0.32, st_desc, size=9.8, color=MUTED)

    # Right: Native Editable PowerPoint Bar Chart comparing 3 engines + Silo!
    add_text(s4, 6.55, 1.72, 6.1, 0.30, "VERIFIED BENCHMARK (SEED #42, THRESHOLD 52)", size=10, color=EMERALD, bold=True, font=FONT_MONO)
    chart_data = CategoryChartData()
    chart_data.categories = ["Recall (Caught)", "Precision", "Merchant FPR (Lower = Better)"]
    chart_data.add_series("1 Bank Only", (17.6, 100.0, 0.0))
    chart_data.add_series("Naive Rules", (64.7, 64.7, 66.7))
    chart_data.add_series("MuleLens Graph", (94.1, 100.0, 0.0))

    chart_frame = s4.shapes.add_chart(
        XL_CHART_TYPE.COLUMN_CLUSTERED,
        Inches(6.55), Inches(2.08), Inches(6.13), Inches(3.25),
        chart_data
    )
    chart = chart_frame.chart
    chart.has_title = False
    chart.has_legend = True
    chart.legend.position = XL_LEGEND_POSITION.TOP
    chart.legend.include_in_layout = False
    chart.legend.font.size = Pt(9.5)
    chart.legend.font.color.rgb = MUTED

    plot = chart.plots[0]
    plot.gap_width = 90
    series_colors = [AMBER, RED, EMERALD]
    for idx, ser in enumerate(chart.series):
        ser.format.fill.solid()
        ser.format.fill.fore_color.rgb = series_colors[idx]
        ser.has_data_labels = True
        dl = ser.data_labels
        dl.position = XL_LABEL_POSITION.OUTSIDE_END
        dl.number_format = '0.0"%"'
        dl.font.size = Pt(8)
        dl.font.color.rgb = WHITE

    val_axis = chart.value_axis
    val_axis.minimum_scale = 0
    val_axis.maximum_scale = 115
    val_axis.tick_labels.font.size = Pt(8.5)
    val_axis.tick_labels.font.color.rgb = DIM
    val_axis.major_gridlines.format.line.color.rgb = BORDER

    cat_axis = chart.category_axis
    cat_axis.tick_labels.font.size = Pt(9.5)
    cat_axis.tick_labels.font.color.rgb = WHITE

    # ML & Honest Note Card under chart
    add_rect(s4, 6.55, 5.48, 6.13, 1.02, fill=SURFACE, line=VIOLET, line_w=1.0)
    add_text(s4, 6.78, 5.58, 5.68, 0.28, "OUT-OF-SAMPLE ML + HONEST CAVEAT", size=9.5, color=VIOLET, bold=True, font=FONT_MONO)
    add_text(s4, 6.78, 5.86, 5.68, 0.56,
             "In-browser L2 Logistic ML (trained on seeds #1–#8 in 34.1ms) hits 100% ROC-AUC on synthetic Seed #42. Real bank data is noisier — we built a Realistic Noise toggle to stress-test honestly.",
             size=9.8, color=MUTED)

    # Bottom technical footnote
    add_text(s4, 0.65, 6.62, 12.0, 0.28,
             "Stack: React 19 · TypeScript (strict) · Vite 6 · Tailwind v4 · Web Crypto SHA-256 · Zero external APIs · 110.9 kB gzipped bundle · Vercel-ready",
             size=9.2, color=DIM, font=FONT_MONO, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 5 — MARKET & BUSINESS POTENTIAL
    # =========================================================================
    s5 = prs.slides.add_slide(blank)
    set_bg(s5)
    add_header(s5, 5, "05 · MARKET & BUSINESS POTENTIAL", "Immediate Regulatory Tailwind & Clear B2B SaaS ROI", AMBER)

    # Left: Market tailwind
    add_rect(s5, 0.65, 1.92, 5.85, 4.70, fill=PANEL, line=BORDER, line_w=1.2)
    add_text(s5, 0.92, 2.15, 5.3, 0.30, "WHY NOW · MARKET CATALYSTS", size=10.5, color=AMBER, bold=True, font=FONT_MONO)
    add_bullets(s5, 0.92, 2.58, 5.3, 3.8, [
        ("Exploding Instant-Pay Fraud:", "Real-time rails (UPI, IMPS, FedNow, FPS) cut laundering time from days to minutes — legacy batch AML can't keep up."),
        ("Regulatory Push:", "Central banks worldwide (e.g., RBI MuleHunter.ai, UK APP reimbursement rules, EU AMLR) are actively accelerating cross-bank mule signal sharing."),
        ("Hidden Merchant Churn Cost:", "Every wrongly frozen shop loses sales, files chargebacks, and switches payment providers."),
        ("Underserved Mid-Market:", "Tier-2/3 and co-op banks need turnkey consortium intelligence without 18-month enterprise builds."),
    ], size=12.2, bullet_color=AMBER, gap=14)

    # Right: 3-tier B2B monetization
    add_text(s5, 6.85, 1.92, 5.8, 0.30, "REVENUE MODEL (B2B SAAS + CONSORTIUM API)", size=10.5, color=EMERALD, bold=True, font=FONT_MONO)
    tiers = [
        ("TIER 1 · PER-API RISK CHECK", "Usage-Based DPIP-Lite Endpoint", SKY,
         "Fintechs & PSPs pay per POST /v1/consortium/risk-check call before settling risky high-value payouts."),
        ("TIER 2 · BANK SAAS LICENSE", "Monthly Platform Subscription", EMERALD,
         "Tiered by monitored active accounts — includes graph console, Merchant Shield, replay & SAR export."),
        ("TIER 3 · CONSORTIUM & COMPLIANCE", "Enterprise Audit & Dispute Pack", VIOLET,
         "For banking networks & regulators: RBAC, immutable appeal logs, SLA hosting, and federated model tuning."),
    ]
    for i, (tk, tt, col, td) in enumerate(tiers):
        ty = 2.34 + i * 1.38
        add_rect(s5, 6.85, ty, 5.83, 1.22, fill=PANEL, line=col, line_w=1.15)
        add_text(s5, 7.10, ty + 0.14, 5.3, 0.24, tk, size=9.2, color=col, bold=True, font=FONT_MONO)
        add_text(s5, 7.10, ty + 0.38, 5.3, 0.30, tt, size=14.5, color=WHITE, bold=True)
        add_text(s5, 7.10, ty + 0.72, 5.3, 0.42, td, size=10.5, color=MUTED)

    add_rect(s5, 6.85, 6.42, 5.83, 0.44, fill=SURFACE, line=EMERALD, line_w=0.9)
    add_text(s5, 7.05, 6.50, 5.45, 0.28,
             "ROI Hook: Fewer false merchant freezes saves dispute cost on Day 1.",
             size=10.5, color=EMERALD, bold=True, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

    # =========================================================================
    # SLIDE 6 — SCALABILITY & FUTURE SCOPE
    # =========================================================================
    s6 = prs.slides.add_slide(blank)
    set_bg(s6)
    add_header(s6, 6, "06 · SCALABILITY & FUTURE SCOPE", "Proven 478K txns/s Core — Clear Path to National Scale", SKY)

    # 3 big benchmark cards
    add_kpi_card(s6, 0.65, 1.85, 3.82, 1.26, "478,792 txns/s", "Measured Live Throughput", "10,000 txns scored in 20.9ms (1 thread)", EMERALD)
    add_kpi_card(s6, 4.76, 1.85, 3.82, 1.26, "10 / 12 Rings", "Detected in 10K Noise", "O(V+E) dwell + 5-bit bank reach mask", SKY)
    add_kpi_card(s6, 8.87, 1.85, 3.81, 1.26, "6 / 6 Tests", "Automated Regression Suite", "0 overlaps · 0 train/test leakage · CI-ready", VIOLET)

    # 3-horizon production roadmap
    horizons = [
        ("PHASE 1 · PROTOTYPE (DONE)", "Now — Hackathon Build", EMERALD, [
            ("Deterministic Engine:", "Client-side TS graph + ML scorer + 10K live benchmark."),
            ("Privacy Preview:", "Web Crypto SHA-256 token JSON + dispute queue."),
            ("Zero-Friction Deploy:", "Static 111 kB gzipped bundle on Vercel."),
        ]),
        ("PHASE 2 · STREAMING PILOT", "3–6 Months", SKY, [
            ("Event Pipeline:", "Kafka / Flink micro-batches ingesting live bank rails."),
            ("Graph Database:", "Memgraph / Neo4j scoring hot 1–2 hop subgraphs (<100ms)."),
            ("Partner API:", "Signed mTLS /v1/risk-check gateway with time decay."),
        ]),
        ("PHASE 3 · FEDERATED NETWORK", "6–18 Months", VIOLET, [
            ("Stronger Privacy:", "Private Set Intersection (PSI) so raw graphs stay local."),
            ("Federated GNN:", "Learn cross-bank ring patterns without sharing edges."),
            ("Adaptive Feedback:", "Closed-loop analyst labels & seasonal drift alerts."),
        ]),
    ]
    for i, (hk, ht, col, bullets) in enumerate(horizons):
        hx = 0.65 + i * 4.11
        add_rect(s6, hx, 3.42, 3.82, 3.22, fill=PANEL, line=col, line_w=1.2)
        add_text(s6, hx + 0.22, 3.62, 3.38, 0.26, hk, size=9.2, color=col, bold=True, font=FONT_MONO)
        add_text(s6, hx + 0.22, 3.88, 3.38, 0.36, ht, size=15.5, color=WHITE, bold=True)
        add_bullets(s6, hx + 0.22, 4.38, 3.38, 2.05, bullets, size=11, bullet_color=col, gap=10)

    # =========================================================================
    # SLIDE 7 — IF WE HAD MORE TIME (+ CLOSING CTA)
    # =========================================================================
    s7 = prs.slides.add_slide(blank)
    set_bg(s7)
    add_header(s7, 7, "07 · IF WE HAD MORE TIME", "Honest Next Milestones & Live Demo Takeaway", EMERALD)

    next_items = [
        ("01", "Temporal GNN vs. Logistic Benchmark", SKY,
         "Compare GraphSAGE / TGN models on 100K+ account, 1M+ edge realistic synthetic benchmarks with severe class imbalance (0.1% fraud rate)."),
        ("02", "Production DPIP-Lite Service", EMERALD,
         "Expose real FastAPI/Go endpoints with Redis time-decayed counters, rate limiting, mTLS auth, and measured p99 latency under load."),
        ("03", "Real-World Messy Data Calibration", AMBER,
         "Partner with sandboxed fintech datasets (e.g., PaySim / AMLSim) to stress-test seasonal Diwali spikes, split salaries, and slow sleeper rings."),
        ("04", "Collaborative Analyst RBAC Workspace", VIOLET,
         "Multi-bank case locking, dual-approval freezes, automated SAR filing templates, and full audit history for legal compliance."),
    ]
    for idx, (num, nt, col, nd) in enumerate(next_items):
        nx = 0.65 + (idx % 2) * 6.18
        ny = 1.88 + (idx // 2) * 1.88
        add_rect(s7, nx, ny, 5.85, 1.66, fill=PANEL, line=col, line_w=1.15)
        add_text(s7, nx + 0.22, ny + 0.18, 0.55, 0.36, num, size=16, color=col, bold=True, font=FONT_MONO)
        add_text(s7, nx + 0.80, ny + 0.20, 4.82, 0.36, nt, size=15, color=WHITE, bold=True)
        add_text(s7, nx + 0.22, ny + 0.68, 5.38, 0.82, nd, size=11, color=MUTED, line_spacing=1.26)

    # Strong Closing Banner
    add_rect(s7, 0.65, 5.76, 12.03, 1.06, fill=SURFACE, line=EMERALD, line_w=1.6)
    add_text(s7, 0.95, 5.92, 8.6, 0.38,
             "Catch the Ring. Protect the Shop. Expose Zero Names.",
             size=21, color=WHITE, bold=True)
    add_text(s7, 0.95, 6.32, 8.6, 0.34,
             "Thank you, Judges! Try the 4-Step Interactive Demo, 10K-Txn Benchmark & Zero-PII API live.",
             size=11.5, color=EMERALD)

    tag_box = add_rect(s7, 9.75, 5.98, 2.65, 0.60, fill=PANEL, line=SKY, line_w=1.2)
    tf = tag_box.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = "FIN06 · MULELENS"
    r.font.name = FONT_MONO
    r.font.size = Pt(12)
    r.font.bold = True
    r.font.color.rgb = SKY

    prs.save(out_path)
    print(f"Saved {out_path} with {len(prs.slides)} slides.")


if __name__ == "__main__":
    build_deck("MuleLens_FIN06_HACKDAY2.pptx")
