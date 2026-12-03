"""Build editable 10-slide 16:9 PowerPoint pitch deck for DanDan (Team NoPainNoGain)."""

import os
from io import BytesIO
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE_DASH_STYLE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls
from pptx.util import Pt

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SHOTS_DIR = os.path.join(ROOT, "docs", "screenshots")
ASSETS_DIR = os.path.join(ROOT, "docs", "submission", "assets")
OUT_PPTX = os.path.join(ROOT, "submission_ready", "NoPainNoGain_DanDan_PitchDeck_10Slides.pptx")

FONT_SANS = "Segoe UI"
FONT_MONO = "Consolas"

# Palette matching docs/submission/pitch-deck.html
C_CERAMIC = RGBColor(0xF5, 0xF6, 0xF5)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_SOFT = RGBColor(0xF9, 0xFA, 0xFB)
C_INK = RGBColor(0x14, 0x16, 0x19)
C_MUTED = RGBColor(0x52, 0x5B, 0x66)
C_BORDER = RGBColor(0xE2, 0xE5, 0xE9)
C_BORDER_STRONG = RGBColor(0xCB, 0xD2, 0xD9)
C_ACCENT = RGBColor(0x4F, 0x46, 0xE5)
C_ACCENT_SOFT = RGBColor(0xEE, 0xF2, 0xFF)
C_ACCENT_BORDER = RGBColor(0xC7, 0xD2, 0xFE)
C_ACCENT_DEEP = RGBColor(0x37, 0x30, 0xA3)
C_ACCENT_TEXT = RGBColor(0x43, 0x38, 0xCA)
C_EMERALD = RGBColor(0x04, 0x78, 0x57)
C_EMERALD_SOFT = RGBColor(0xEC, 0xFD, 0xF5)
C_ROSE = RGBColor(0xBE, 0x12, 0x3C)
C_ROSE_SOFT = RGBColor(0xFF, 0xF1, 0xF2)
C_ROSE_BORDER = RGBColor(0xFE, 0xCD, 0xD3)
C_ROSE_DEEP = RGBColor(0x88, 0x13, 0x37)

C_OBSIDIAN = RGBColor(0x07, 0x0A, 0x14)
C_OBS_CARD = RGBColor(0x12, 0x17, 0x26)
C_OBS_BORDER = RGBColor(0x2D, 0x35, 0x4C)
C_OBS_TEXT = RGBColor(0xF8, 0xFA, 0xFC)
C_OBS_MUTED = RGBColor(0xCB, 0xD5, 0xE1)
C_OBS_FOOTER = RGBColor(0x94, 0xA3, 0xB8)
C_OBS_FOOT_LINE = RGBColor(0x26, 0x2D, 0x40)
C_CYAN = RGBColor(0x7D, 0xD3, 0xFC)
C_SLATE_200 = RGBColor(0xE2, 0xE8, 0xF0)
C_VIOLET_BORDER = RGBColor(0x4C, 0x36, 0x7C)
C_CHROME_BG = RGBColor(0xF8, 0xFA, 0xFC)


def p(px):
    """Convert 1920x1080 CSS px directly to PowerPoint Pt (960x540 pt canvas)."""
    return Pt(px / 2.0)


def set_solid_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def set_image_bg(slide, img_path):
    """Embed image into actual Slide Background (p:bg -> p:bgPr -> a:blipFill) so it cannot be dragged."""
    part = slide.part
    with open(img_path, "rb") as f:
        from pptx.parts.image import Image as PptxImage
        image_part, r_id = part.get_or_add_image_part(BytesIO(f.read()))
    cSld = slide._element.cSld
    for existing in cSld.findall("{http://schemas.openxmlformats.org/presentationml/2006/main}bg"):
        cSld.remove(existing)
    bg_xml = parse_xml(
        f'<p:bg {nsdecls("p", "a", "r")}>'
        f'  <p:bgPr>'
        f'    <a:blipFill dpi="0" rotWithShape="1">'
        f'      <a:blip r:embed="{r_id}"/>'
        f'      <a:stretch><a:fillRect/></a:stretch>'
        f'    </a:blipFill>'
        f'    <a:effectLst/>'
        f'  </p:bgPr>'
        f'</p:bg>'
    )
    cSld.insert(0, bg_xml)


def no_shadow(shape):
    shape.shadow.inherit = False


def set_rounded_corner(shape, px_radius, w_px, h_px):
    min_dim = min(w_px, h_px)
    if min_dim > 0 and len(shape.adjustments) > 0:
        shape.adjustments[0] = min(0.5, px_radius / min_dim)


def add_box(slide, x, y, w, h, fill=None, border=None, border_pt=0.75, radius=None, shape_type=MSO_SHAPE.ROUNDED_RECTANGLE):
    shp = slide.shapes.add_shape(shape_type, p(x), p(y), p(w), p(h))
    no_shadow(shp)
    if fill is not None:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    else:
        shp.fill.background()
    if border is not None:
        shp.line.color.rgb = border
        shp.line.width = Pt(border_pt)
    else:
        shp.line.fill.background()
    if radius is not None and shape_type == MSO_SHAPE.ROUNDED_RECTANGLE:
        set_rounded_corner(shp, radius, w, h)
    # Remove default centered text frame insets cleanly
    tf = shp.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Pt(0)
    return shp


def add_text(
    slide,
    x,
    y,
    w,
    h,
    runs,
    size_px=19,
    color=C_INK,
    font=FONT_SANS,
    bold=False,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    line_spacing=1.25,
):
    """Add native editable textbox. `runs` may be a str or list of (str, dict_overrides)."""
    tb = slide.shapes.add_textbox(p(x), p(y), p(w), p(h))
    no_shadow(tb)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Pt(0)
    para = tf.paragraphs[0]
    para.alignment = align
    para.line_spacing = line_spacing
    if isinstance(runs, str):
        runs = [(runs, {})]
    for i, (txt, ov) in enumerate(runs):
        r = para.runs[0] if i == 0 and len(para.runs) > 0 else para.add_run()
        r.text = txt
        r.font.name = ov.get("font", font)
        r.font.size = Pt(ov.get("size_px", size_px) / 2.0)
        r.font.bold = ov.get("bold", bold)
        r.font.color.rgb = ov.get("color", color)
    return tb


def add_pill_shape(slide, x, y, w, h, text, fill, text_color, border=None, font=FONT_MONO, size_px=13, bold=True, align=PP_ALIGN.CENTER):
    shp = add_box(slide, x, y, w, h, fill=fill, border=border, border_pt=0.75, radius=h / 2)
    tf = shp.text_frame
    tf.word_wrap = False
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = p(12)
    tf.margin_right = p(12)
    para = tf.paragraphs[0]
    para.alignment = align
    r = para.add_run()
    r.text = text
    r.font.name = font
    r.font.size = Pt(size_px / 2.0)
    r.font.bold = bold
    r.font.color.rgb = text_color
    return shp


def add_slide_header(slide, eyebrow, title, subtitle=None, dark=False):
    add_text(
        slide, 108, 76, 1704, 24,
        eyebrow.upper(), size_px=15,
        color=C_CYAN if dark else C_ACCENT,
        font=FONT_MONO, bold=True, line_spacing=1.0
    )
    add_text(
        slide, 108, 108, 1704, 62,
        title, size_px=45,
        color=C_OBS_TEXT if dark else C_INK,
        font=FONT_SANS, bold=True, line_spacing=1.12
    )
    if subtitle:
        add_text(
            slide, 108, 176, 1180, 74,
            subtitle, size_px=22,
            color=C_OBS_MUTED if dark else C_MUTED,
            font=FONT_SANS, bold=False, line_spacing=1.35
        )


def add_slide_footer(slide, left_text, page_num_str, dark=False):
    line_color = C_OBS_FOOT_LINE if dark else C_BORDER
    txt_color = C_OBS_FOOTER if dark else C_MUTED
    line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, p(108), p(975), p(1704), Pt(0.75))
    no_shadow(line)
    line.fill.solid()
    line.fill.fore_color.rgb = line_color
    line.line.fill.background()

    add_text(slide, 108, 991, 900, 26, left_text, size_px=15, color=txt_color, font=FONT_SANS)
    add_text(slide, 1650, 991, 162, 26, page_num_str, size_px=15, color=txt_color, font=FONT_MONO, bold=True, align=PP_ALIGN.RIGHT)


def prep_cover_rounded_image(src_path, target_w_px, target_h_px, radius_top=0, radius_bottom=0, scale=2):
    """Crop image using CSS object-fit:cover; object-position:top center and apply crisp rounded corners."""
    tw, th = int(round(target_w_px * scale)), int(round(target_h_px * scale))
    img = Image.open(src_path).convert("RGBA")
    sw, sh = img.size
    target_ratio = tw / th
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        new_w = int(round(sh * target_ratio))
        left = (sw - new_w) // 2
        img = img.crop((left, 0, left + new_w, sh))
    else:
        new_h = int(round(sw / target_ratio))
        img = img.crop((0, 0, sw, new_h))
    img = img.resize((tw, th), Image.LANCZOS)

    if radius_top or radius_bottom:
        mask = Image.new("L", (tw, th), 0)
        draw = ImageDraw.Draw(mask)
        rt = int(radius_top * scale)
        rb = int(radius_bottom * scale)
        r_max = max(rt, rb)
        draw.rounded_rectangle([0, 0, tw - 1, th - 1], radius=r_max, fill=255)
        if rt == 0:
            draw.rectangle([0, 0, tw - 1, r_max], fill=255)
        if rb == 0:
            draw.rectangle([0, th - 1 - r_max, tw - 1, th - 1], fill=255)
        img.putalpha(mask)

    buf = BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf


def build_deck():
    prs = Presentation()
    prs.slide_width = p(1920)   # 13.3333 in
    prs.slide_height = p(1080)  # 7.5 in
    blank = prs.slide_layouts[6]

    obs_bg_path = os.path.join(ASSETS_DIR, "obsidian_bg.png")

    # =========================================================================
    # SLIDE 01: COVER (OBSIDIAN)
    # =========================================================================
    s1 = prs.slides.add_slide(blank)
    set_image_bg(s1, obs_bg_path)

    s1.shapes.add_picture(os.path.join(ASSETS_DIR, "dandan_logo.png"), p(108), p(315), p(72), p(72))
    add_text(s1, 200, 323, 360, 22, "MOMO TECH CONTEST 2026", size_px=15, color=C_CYAN, font=FONT_MONO, bold=True)
    add_text(s1, 200, 350, 360, 28, "Team NoPainNoGain", size_px=20, color=C_SLATE_200, font=FONT_SANS, bold=True)

    add_text(s1, 108, 415, 860, 96, "DanDan", size_px=84, color=C_OBS_TEXT, font=FONT_SANS, bold=True, line_spacing=1.02)
    add_text(s1, 108, 520, 880, 44, "Trợ lý Cá nhân AI cho Công việc & Tài chính", size_px=31, color=C_SLATE_200, font=FONT_SANS, bold=True, line_spacing=1.18)
    add_text(
        s1, 108, 582, 860, 74,
        "Gom gọn lịch trình, hộp thư, chi tiêu hằng tuần và bảo vệ an toàn giao dịch ngay trên trình duyệt.",
        size_px=22, color=C_OBS_MUTED, font=FONT_SANS, line_spacing=1.35
    )

    add_pill_shape(
        s1, 108, 686, 364, 49, "https://dandanait.vercel.app",
        fill=RGBColor(0x18, 0x1E, 0x2F), text_color=C_OBS_TEXT,
        border=RGBColor(0x47, 0x6F, 0x91), font=FONT_MONO, size_px=17.5, bold=True
    )

    s1.shapes.add_picture(os.path.join(ASSETS_DIR, "orb_hero_card.png"), p(1033), p(275.5), p(779), p(500))
    add_pill_shape(
        s1, 1265, 716, 315, 36, "3D WebGL Orb · Phản hồi tức thì",
        fill=RGBColor(0x10, 0x17, 0x29), text_color=C_OBS_MUTED,
        border=RGBColor(0x3B, 0x45, 0x5C), font=FONT_MONO, size_px=13, bold=True
    )
    add_slide_footer(s1, "Team NoPainNoGain · MoMo Tech Contest 2026", "01 / 10", dark=True)

    # =========================================================================
    # SLIDE 02: PROBLEM
    # =========================================================================
    s2 = prs.slides.add_slide(blank)
    set_solid_bg(s2, C_CERAMIC)
    add_slide_header(
        s2, "02 · Vấn đề thực tế",
        "Quá tải tác vụ rời rạc và rủi ro lừa đảo số",
        "Sinh viên và người đi làm trẻ đang xử lý lịch trình, thông báo và tiền bạc qua quá nhiều ứng dụng tách biệt."
    )

    s2_cards = [
        ("4–5 ứng dụng rời rạc", C_ACCENT, "Thông tin cá nhân bị xé lẻ",
         "Lịch học, email thông báo, ghi chú deadline và chi tiêu MoMo/ngân hàng nằm mỗi nơi một app, rất dễ quên việc.", 32),
        ("Trùng lịch & lố ngân sách", C_ACCENT, "Thiếu bức tranh tổng thể trong ngày",
         "Ghi chép thủ công khiến dễ nhận trùng giờ họp đột xuất và chi tiêu vượt hạn mức tuần mà không kịp để ý.", 32),
        ("Bẫy lừa đảo &\nlo lộ dữ liệu", C_ROSE, "Ngại đưa thông tin nhạy cảm lên AI",
         "Tin nhắn giả MoMo/ngân hàng ngày càng tinh vi, nhưng người dùng e ngại dán tin nhắn chứa CCCD hay mã OTP thẳng lên AI đám mây.", 30),
    ]
    xs_s2 = [108, 685.3, 1262.7]
    for idx, (callout, col_accent, ch, cp, cfs) in enumerate(s2_cards):
        cx = xs_s2[idx]
        add_box(s2, cx, 456, 549.3, 306, fill=C_WHITE, border=C_BORDER, radius=24)
        is_two_line = "\n" in callout
        call_h = 84 if is_two_line else 46
        add_text(s2, cx + 31, 486, 487, call_h, callout, size_px=cfs, color=col_accent, font=FONT_MONO, bold=True, line_spacing=1.18)
        div_y = 486 + call_h + 10
        div = s2.shapes.add_shape(MSO_SHAPE.RECTANGLE, p(cx + 31), p(div_y), p(487), Pt(0.75))
        no_shadow(div)
        div.fill.solid()
        div.fill.fore_color.rgb = C_BORDER
        div.line.fill.background()
        ch_y = div_y + 18
        add_text(s2, cx + 31, ch_y, 487, 36, ch, size_px=24, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s2, cx + 31, ch_y + 42, 487, 108, cp, size_px=18.5, color=C_MUTED, font=FONT_SANS, line_spacing=1.35)

    add_slide_footer(s2, "DanDan · Team NoPainNoGain", "02 / 10")

    # =========================================================================
    # SLIDE 03: SOLUTION
    # =========================================================================
    s3 = prs.slides.add_slide(blank)
    set_solid_bg(s3, C_CERAMIC)
    add_slide_header(s3, "03 · Giải pháp hợp nhất", "Một không gian gọn cho cả ngày làm việc")

    # Desktop frame + macOS chrome bar + TodayHub screenshot
    add_box(s3, 108, 264, 919, 565, fill=C_WHITE, border=None, radius=22)
    add_box(s3, 109, 265, 917, 42, fill=C_CHROME_BG, border=None, radius=21)
    add_box(s3, 109, 286, 917, 10, fill=C_CHROME_BG, border=None, shape_type=MSO_SHAPE.RECTANGLE)
    for d_i in range(3):
        add_box(s3, 123 + d_i * 16, 275, 9, 9, fill=C_BORDER_STRONG, border=None, shape_type=MSO_SHAPE.OVAL)
    add_text(s3, 181, 272, 260, 18, "https://dandanait.vercel.app", size_px=12, color=C_MUTED, font=FONT_MONO)
    today_buf = prep_cover_rounded_image(os.path.join(SHOTS_DIR, "slide-today.png"), 917, 533, radius_top=0, radius_bottom=20)
    s3.shapes.add_picture(today_buf, p(109), p(295), p(917), p(533))
    add_box(s3, 108, 264, 919, 565, fill=None, border=C_BORDER_STRONG, border_pt=0.75, radius=22)

    # iPhone bezel overlapping right edge
    add_box(s3, 1005, 412, 218, 456, fill=C_INK, border=C_INK, radius=32)
    mob_buf = prep_cover_rounded_image(os.path.join(SHOTS_DIR, "slide-mobile-pwa.png"), 208, 446, radius_top=27, radius_bottom=27)
    s3.shapes.add_picture(mob_buf, p(1010), p(417), p(208), p(446))

    # 3 right pillars
    pillars = [
        ("Lịch & Deadline", C_ACCENT, "Tự phát hiện trùng giờ, xếp việc theo mức ưu tiên.", 363, 118),
        ("Hộp thư & Tin sáng", C_ACCENT, "Gom lịch từ email, tóm tắt tin tức và hỏi đáp ghi chú.", 497, 118),
        ("Ví tiền & Chống lừa đảo", C_EMERALD, "Theo dõi hạn mức tuần và quét link độc hại ngay tại máy.", 631, 144),
    ]
    for ph, pcol, pp_txt, py, ph_h in pillars:
        add_box(s3, 1263, py, 549, ph_h, fill=C_WHITE, border=C_BORDER, radius=22)
        add_text(s3, 1290, py + 24, 495, 30, ph, size_px=22, color=pcol, font=FONT_SANS, bold=True)
        add_text(s3, 1290, py + 62, 495, 62, pp_txt, size_px=17.5, color=C_MUTED, font=FONT_SANS, line_spacing=1.32)

    add_slide_footer(s3, "DanDan · https://dandanait.vercel.app", "03 / 10")

    # =========================================================================
    # SLIDE 04: ARCHITECTURE (100% NATIVE EDITABLE CARDS + DIAGRAM BRIDGE)
    # =========================================================================
    s4 = prs.slides.add_slide(blank)
    set_solid_bg(s4, C_CERAMIC)
    add_slide_header(s4, "04 · Điểm khác biệt kỹ thuật", "Xử lý dữ liệu nhạy cảm tại máy, suy luận sâu trên Cloud")

    # Tier 1 (Left)
    add_box(s4, 108, 376, 726, 388, fill=C_WHITE, border=C_BORDER_STRONG, border_pt=1.0, radius=24)
    add_pill_shape(s4, 137, 403, 412, 29, "BƯỚC 1 · NGAY TRÊN TRÌNH DUYỆT (EDGE AI)", fill=C_EMERALD_SOFT, text_color=C_EMERALD, size_px=12.5)
    t1_boxes = [
        ("1. Tự động che thông tin nhạy cảm", "Ẩn số CCCD, mã OTP, số điện thoại và số thẻ trước khi gửi dữ liệu ra ngoài.", C_SOFT, C_BORDER, C_INK, C_MUTED, 446, 87),
        ("2. Tìm kiếm ghi chú tức thì", "Đối chiếu ngữ nghĩa trên dữ liệu lưu cục bộ mà không phụ thuộc mạng.", C_SOFT, C_BORDER, C_INK, C_MUTED, 547, 87),
        ("3. Quét tin nhắn & link giả mạo (<30ms)", "Phát hiện tên miền giả mạo ngân hàng/MoMo ngay tại thiết bị.", C_ROSE_SOFT, C_ROSE_BORDER, C_ROSE, C_ROSE_DEEP, 648, 87),
    ]
    for sh, sp_t, bf, bb, hc, pc, sy, sh_h in t1_boxes:
        add_box(s4, 137, sy, 668, sh_h, fill=bf, border=bb, radius=16)
        add_text(s4, 156, sy + 16, 630, 26, sh, size_px=18, color=hc, font=FONT_SANS, bold=True)
        add_text(s4, 156, sy + 45, 630, 32, sp_t, size_px=15.5, color=pc, font=FONT_SANS, line_spacing=1.25)

    # Center Bridge (Native shapes + dashed connector + arrow)
    from pptx.enum.shapes import MSO_CONNECTOR
    dash_conn = s4.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, p(834), p(569), p(850), p(569))
    no_shadow(dash_conn)
    dash_conn.line.color.rgb = C_ACCENT
    dash_conn.line.width = Pt(2.0)
    dash_conn.line.dash_style = MSO_LINE_DASH_STYLE.DASH

    sol_line = s4.shapes.add_shape(MSO_SHAPE.RECTANGLE, p(1068), p(568), p(11), Pt(2.25))
    no_shadow(sol_line)
    sol_line.fill.solid()
    sol_line.fill.fore_color.rgb = C_ACCENT
    sol_line.line.fill.background()

    arr = s4.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, p(1070), p(559), p(16), p(20))
    no_shadow(arr)
    arr.fill.solid()
    arr.fill.fore_color.rgb = C_ACCENT
    arr.line.fill.background()

    add_box(s4, 850, 497, 220, 144, fill=C_INK, border=RGBColor(0x31, 0x4A, 0x61), border_pt=1.2, radius=20)
    add_text(s4, 858, 531, 204, 24, "Dữ liệu đã ẩn danh →", size_px=14.5, color=C_CYAN, font=FONT_SANS, bold=True, align=PP_ALIGN.CENTER)
    add_text(s4, 858, 571, 204, 28, "[CCCD_1] [OTP_1]", size_px=15.5, color=C_WHITE, font=FONT_MONO, bold=True, align=PP_ALIGN.CENTER)

    # Tier 2 (Right)
    add_box(s4, 1086, 365, 726, 412, fill=C_WHITE, border=C_BORDER_STRONG, border_pt=1.0, radius=24)
    add_pill_shape(s4, 1115, 392, 412, 29, "BƯỚC 2 · MÁY CHỦ & TÍCH HỢP THẬT (CLOUD)", fill=C_ACCENT_SOFT, text_color=C_ACCENT, size_px=12.5)
    t2_boxes = [
        ("1. Gemini 2.5 Flash & Đọc ảnh hóa đơn", "Tách nhiều yêu cầu trong một câu, chống trùng lịch và bóc tách biên lai.", C_SOFT, C_BORDER, C_INK, C_MUTED, 435, 87),
        ("2. Đồng bộ Google Calendar & Gmail", "Đăng nhập Google an toàn, tự động cập nhật lịch 2 chiều và lọc thư quan trọng.", C_SOFT, C_BORDER, C_INK, C_MUTED, 536, 87),
        ("3. Bảo mật tài khoản & Gửi mail thật", "Cô lập dữ liệu từng người dùng qua Supabase RLS, mã hóa token AES-256-GCM và gửi nhắc lịch qua Gmail SMTP.", C_ACCENT_SOFT, C_ACCENT_BORDER, C_ACCENT_DEEP, C_ACCENT_TEXT, 637, 114),
    ]
    for sh, sp_t, bf, bb, hc, pc, sy, sh_h in t2_boxes:
        add_box(s4, 1115, sy, 668, sh_h, fill=bf, border=bb, radius=16)
        add_text(s4, 1134, sy + 16, 630, 26, sh, size_px=18, color=hc, font=FONT_SANS, bold=True)
        add_text(s4, 1134, sy + 45, 630, 56, sp_t, size_px=15.5, color=pc, font=FONT_SANS, line_spacing=1.25)

    add_slide_footer(s4, "DanDan · Team NoPainNoGain", "04 / 10")

    # =========================================================================
    # SLIDE 05: INTERACTIVE ORB & HUMAN CONFIRMATION (OBSIDIAN)
    # =========================================================================
    s5 = prs.slides.add_slide(blank)
    set_image_bg(s5, obs_bg_path)
    add_slide_header(s5, "05 · Trợ lý tương tác", "Quả cầu 3D & Quyền duyệt của bạn", dark=True)

    add_box(s5, 108, 253, 660, 632, fill=RGBColor(0x08, 0x0C, 0x18), border=C_VIOLET_BORDER, radius=26)
    orb_act_buf = prep_cover_rounded_image(os.path.join(SHOTS_DIR, "slide-orb-action.png"), 638, 610, radius_top=18, radius_bottom=18)
    s5.shapes.add_picture(orb_act_buf, p(119), p(264), p(638), p(610))

    s5_cards = [
        ("Giao diện 3D phản hồi tức thì", "Triệu hồi nhanh bằng Ctrl + K với chuyển động mượt 60fps và phản hồi âm thanh tinh tế."),
        ("Hiểu nhiều ý trong một câu nói", "Tự tách lịch họp, việc cần làm và khoản chi MoMo thành từng thẻ rõ ràng."),
        ("Cảnh báo trùng giờ & gợi ý giờ trống", "Phát hiện va chạm với lịch có sẵn và đề xuất khung giờ rảnh để đổi bằng 1 chạm."),
        ("Luôn chờ bạn xác nhận", "AI chỉ chuẩn bị sẵn đề xuất; không tự ý lưu hoặc thay đổi dữ liệu nếu bạn chưa bấm duyệt."),
    ]
    for idx, (ch, cp_t) in enumerate(s5_cards):
        cy = 332.5 + idx * 122.4
        add_box(s5, 812, cy, 1000, 106.4, fill=C_OBS_CARD, border=C_OBS_BORDER, radius=20)
        add_text(s5, 839, cy + 20, 946, 28, ch, size_px=21.5, color=C_OBS_TEXT, font=FONT_SANS, bold=True)
        add_text(s5, 839, cy + 54, 946, 36, cp_t, size_px=17, color=C_OBS_MUTED, font=FONT_SANS, line_spacing=1.25)

    add_slide_footer(s5, "DanDan · Team NoPainNoGain", "05 / 10", dark=True)

    # =========================================================================
    # SLIDE 06: FINANCE & SCAM SHIELD
    # =========================================================================
    s6 = prs.slides.add_slide(blank)
    set_solid_bg(s6, C_CERAMIC)
    add_slide_header(s6, "06 · Tài chính & An toàn ví", "Quản lý chi tiêu tuần & Chặn bẫy lừa đảo tại máy")

    s6_cols = [
        (108, "slide-finance.png", "Hạn mức 14 vạch · OCR biên lai", C_INK, C_BORDER_STRONG,
         "Theo dõi chi tiêu đa ví & đọc ảnh biên lai",
         "Tự chỉnh hạn mức tuần, xem tiến độ qua thước đo 14 vạch và tải ảnh hóa đơn để AI tự ghi giao dịch."),
        (977, "slide-finance-scam.png", "100% Nguy cơ · Ẩn danh PII tại máy", C_ROSE, C_ROSE_BORDER,
         "Khiên chống lừa đảo & che thông tin tại máy",
         "Nhận diện chiêu trò giả mạo sinh trắc học/ví điện tử, tự che CCCD và OTP cục bộ trước khi gửi báo cáo về Email."),
    ]
    for cx, img_name, pill_txt, pcol, pborder, ch, cp_t in s6_cols:
        add_box(s6, cx, 235, 835, 522, fill=C_WHITE, border=C_BORDER_STRONG, radius=22)
        shot_buf = prep_cover_rounded_image(os.path.join(SHOTS_DIR, img_name), 833, 520, radius_top=21, radius_bottom=21)
        s6.shapes.add_picture(shot_buf, p(cx + 1), p(236), p(833), p(520))
        add_pill_shape(s6, cx + 520, 250, 300, 33, pill_txt, fill=C_WHITE, text_color=pcol, border=pborder, size_px=12.5)
        add_box(s6, cx, 773, 835, 134, fill=C_WHITE, border=C_BORDER, radius=20)
        add_text(s6, cx + 25, 793, 785, 30, ch, size_px=21.5, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s6, cx + 25, 829, 785, 62, cp_t, size_px=17, color=C_MUTED, font=FONT_SANS, line_spacing=1.32)

    add_slide_footer(s6, "DanDan · Team NoPainNoGain", "06 / 10")

    # =========================================================================
    # SLIDE 07: DAILY AUTOMATION
    # =========================================================================
    s7 = prs.slides.add_slide(blank)
    set_solid_bg(s7, C_CERAMIC)
    add_slide_header(s7, "07 · Tự động hóa hằng ngày", "Tự động gom lịch từ Gmail & Bản tin sáng mỗi ngày")

    s7_cols = [
        (108, "slide-email.png", "Gom lịch hẹn & hóa đơn từ hộp thư",
         "Kết nối Gmail và Calendar 2 chiều tự động, tách thư mời họp, hóa đơn thanh toán và cách ly email giả mạo."),
        (977, "slide-email-brief.png", "Bản tin sáng theo sở thích & giọng đọc Việt",
         "Tổng hợp tin công nghệ, tài chính từ nguồn tin chính thống, nghe giọng đọc trực tiếp hoặc gửi tóm tắt về Email."),
    ]
    for cx, img_name, ch, cp_t in s7_cols:
        add_box(s7, cx, 235, 835, 522, fill=C_WHITE, border=C_BORDER_STRONG, radius=22)
        shot_buf = prep_cover_rounded_image(os.path.join(SHOTS_DIR, img_name), 833, 520, radius_top=21, radius_bottom=21)
        s7.shapes.add_picture(shot_buf, p(cx + 1), p(236), p(833), p(520))
        add_box(s7, cx, 773, 835, 134, fill=C_WHITE, border=C_BORDER, radius=20)
        add_text(s7, cx + 25, 793, 785, 30, ch, size_px=21.5, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s7, cx + 25, 829, 785, 62, cp_t, size_px=17, color=C_MUTED, font=FONT_SANS, line_spacing=1.32)

    add_slide_footer(s7, "DanDan · Team NoPainNoGain", "07 / 10")

    # =========================================================================
    # SLIDE 08: QUALITY & SECURITY
    # =========================================================================
    s8 = prs.slides.add_slide(blank)
    set_solid_bg(s8, C_CERAMIC)
    add_slide_header(s8, "08 · Chất lượng hoàn thiện thực tế", "Phản hồi tức thì, bảo mật nhiều lớp và sẵn sàng trên di động")

    s8_cards = [
        (108, 299, "< 16ms", "Giao diện phản hồi tức thì",
         "Mọi thao tác thêm, sửa, xóa cập nhật ngay lập tức và tự đồng bộ an toàn với cơ sở dữ liệu."),
        (972, 299, "AES-256-GCM", "Bảo mật & cô lập dữ liệu",
         "Phân quyền chặt chẽ từng tài khoản trên Supabase RLS và mã hóa toàn bộ token Google OAuth."),
        (108, 542, "< 1 giây", "Tối ưu tốc độ khởi động",
         "Đồ họa WebGL & âm thanh viết thuần không dùng thư viện nặng; mô hình AI chạy nền mượt mà."),
        (972, 542, "iOS & Android", "Cài đặt như ứng dụng thật",
         "Hỗ trợ đầy đủ chuẩn PWA với bộ icon riêng sắc nét và bố cục chuẩn trên màn hình điện thoại."),
    ]
    for cx, cy, metric, ch, cp_t in s8_cards:
        add_box(s8, cx, cy, 840, 219, fill=C_WHITE, border=C_BORDER, radius=22)
        add_text(s8, cx + 31, cy + 25, 778, 46, metric, size_px=37, color=C_ACCENT, font=FONT_MONO, bold=True)
        add_text(s8, cx + 31, cy + 80, 778, 32, ch, size_px=24, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s8, cx + 31, cy + 124, 778, 64, cp_t, size_px=18.5, color=C_MUTED, font=FONT_SANS, line_spacing=1.35)

    add_box(s8, 108, 784, 1704, 56, fill=C_WHITE, border=C_BORDER_STRONG, radius=16)
    add_text(
        s8, 132, 800, 1656, 26,
        [
            ("✓ Playwright E2E (Desktop + 390×844)", {"color": C_EMERALD, "bold": True}),
            ("     ·     ", {"color": C_MUTED, "bold": False}),
            ("✓ node --test (29/29 passed)", {"color": C_EMERALD, "bold": True}),
            ("     ·     ", {"color": C_MUTED, "bold": False}),
            ("✓ 0 cảnh báo giao diện", {"color": C_EMERALD, "bold": True}),
            ("     ·     ", {"color": C_MUTED, "bold": False}),
            ("Vercel sin1 + Supabase", {"color": C_INK, "bold": True}),
        ],
        size_px=15, font=FONT_MONO, align=PP_ALIGN.CENTER
    )

    add_slide_footer(s8, "DanDan · Team NoPainNoGain", "08 / 10")

    # =========================================================================
    # SLIDE 09: IMPACT & ROADMAP
    # =========================================================================
    s9 = prs.slides.add_slide(blank)
    set_solid_bg(s9, C_CERAMIC)
    add_slide_header(s9, "09 · Tiềm năng ứng dụng & Lộ trình", "Từ trợ lý sinh viên đến người bạn đồng hành tài chính số")

    add_box(s9, 108, 385, 685.5, 368, fill=C_WHITE, border=C_BORDER, radius=24)
    add_pill_shape(s9, 139, 415, 290, 29, "ĐỐI TƯỢNG & GIÁ TRỊ THỰC TẾ", fill=C_EMERALD_SOFT, text_color=C_EMERALD, size_px=12.5)
    add_text(s9, 139, 462, 623.5, 36, "Thiết kế sát nhu cầu người trẻ Việt", size_px=26, color=C_INK, font=FONT_SANS, bold=True)
    add_text(
        s9, 139, 514, 623.5, 132,
        [
            ("Phục vụ sinh viên, freelancer và người trẻ dùng ví số tại Việt Nam; vận hành theo mô hình ", {"color": C_MUTED}),
            ("Freemium dễ tiếp cận", {"color": C_INK, "bold": True}),
            (": miễn phí các tính năng AI chạy tại máy, mở rộng gói nâng cao cho đồng bộ sâu và báo cáo định kỳ.", {"color": C_MUTED}),
        ],
        size_px=18.5, font=FONT_SANS, line_spacing=1.35
    )
    div9 = s9.shapes.add_shape(MSO_SHAPE.RECTANGLE, p(139), p(654), p(623.5), Pt(0.75))
    no_shadow(div9)
    div9.fill.solid()
    div9.fill.fore_color.rgb = C_BORDER
    div9.line.fill.background()
    add_text(
        s9, 139, 670, 623.5, 58,
        "Truy cập ngay trên trình duyệt hoặc cài về màn hình chính điện thoại không qua trung gian.",
        size_px=16, color=C_MUTED, font=FONT_SANS, line_spacing=1.32
    )

    s9_steps = [
        ("HIỆN TẠI", "Nền tảng trợ lý hoàn chỉnh",
         "Hoàn thiện trợ lý 3D, che dữ liệu nhạy cảm tại máy, đồng bộ Google Calendar/Gmail và gửi thông báo email thật.", 337.7),
        ("NGẮN HẠN", "Tích hợp sâu Ví điện tử & Mini App",
         "Kết nối sâu hệ sinh thái ví điện tử / Mini App để cảnh báo giao dịch bất thường và nhắc hạn mức chi tiêu theo thời gian thực.", 498.1),
        ("MỞ RỘNG", "Không gian Nhóm & Quỹ chung",
         "Phát triển không gian làm việc nhóm cho đồ án sinh viên và đội nhóm nhỏ với lịch chung và quỹ nhóm minh bạch.", 658.5),
    ]
    for phase, ch, cp_t, sy in s9_steps:
        add_box(s9, 825.5, sy, 986.5, 144, fill=C_WHITE, border=C_BORDER, radius=22)
        phase_box = add_box(s9, 854.5, sy + 52, 164, 40, fill=C_ACCENT_SOFT, border=None, radius=12)
        ptf = phase_box.text_frame
        ptf.vertical_anchor = MSO_ANCHOR.MIDDLE
        pr = ptf.paragraphs[0].add_run()
        pr.text = phase
        pr.font.name = FONT_MONO
        pr.font.size = Pt(14.5 / 2.0)
        pr.font.bold = True
        pr.font.color.rgb = C_ACCENT
        ptf.paragraphs[0].alignment = PP_ALIGN.CENTER
        add_text(s9, 1040.5, sy + 24, 742.5, 30, ch, size_px=21.5, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s9, 1040.5, sy + 62, 742.5, 64, cp_t, size_px=17, color=C_MUTED, font=FONT_SANS, line_spacing=1.32)

    add_slide_footer(s9, "DanDan · Team NoPainNoGain", "09 / 10")

    # =========================================================================
    # SLIDE 10: TEAM & TRY-OUT QR
    # =========================================================================
    s10 = prs.slides.add_slide(blank)
    set_solid_bg(s10, C_CERAMIC)
    add_slide_header(s10, "10 · Thông tin đội & Trải nghiệm trực tiếp", "Team NoPainNoGain · Thử ngay DanDan")

    # Left Team card
    add_box(s10, 108, 378, 851, 384, fill=C_WHITE, border=C_BORDER, radius=24)
    add_text(s10, 139, 408, 789, 22, "ĐỘI THI MOMO TECH CONTEST 2026", size_px=14.5, color=C_ACCENT, font=FONT_SANS, bold=True)

    members = [
        ("Đặng Hoàng Anh Duy · MSSV: 25520412",
         "ĐH Công nghệ Thông tin (UIT – ĐHQG TP.HCM) — Kiến trúc Edge + Cloud AI & Giao diện", 446, 104),
        ("Võ Hoàng Gia · MSSV: 25520460",
         "ĐH Công nghệ Thông tin (UIT – ĐHQG TP.HCM) — Backend API, Google OAuth & Cơ sở dữ liệu", 566, 104),
    ]
    for m_name, m_role, my, mh in members:
        add_box(s10, 139, my, 789, mh, fill=C_CERAMIC, border=C_BORDER, radius=18)
        add_text(s10, 164, my + 20, 739, 30, m_name, size_px=21.5, color=C_INK, font=FONT_SANS, bold=True)
        add_text(s10, 164, my + 56, 739, 34, m_role, size_px=16.5, color=C_MUTED, font=FONT_SANS, line_spacing=1.25)

    div10 = s10.shapes.add_shape(MSO_SHAPE.RECTANGLE, p(139), p(692), p(789), Pt(0.75))
    no_shadow(div10)
    div10.fill.solid()
    div10.fill.fore_color.rgb = C_BORDER
    div10.line.fill.background()
    add_text(s10, 139, 710, 789, 28, "Mã nguồn mở giấy phép MIT · Kiểm thử tự động bởi Playwright & node --test.", size_px=15.5, color=C_MUTED, font=FONT_SANS)

    # Right QR & Try-out card
    add_box(s10, 995, 388, 817, 364, fill=C_WHITE, border=C_BORDER, radius=24)
    add_box(s10, 1026, 434, 270, 270, fill=C_WHITE, border=C_BORDER_STRONG, radius=22)
    s10.shapes.add_picture(os.path.join(ASSETS_DIR, "qr_dandan.png"), p(1041), p(449), p(240), p(240))

    add_pill_shape(
        s10, 1330, 418, 326, 43, "https://dandanait.vercel.app",
        fill=C_ACCENT_SOFT, text_color=C_ACCENT, border=C_ACCENT_BORDER, size_px=15.5
    )
    add_text(s10, 1330, 480, 452, 32, "3 bước trải nghiệm nhanh", size_px=23, color=C_INK, font=FONT_SANS, bold=True)

    guide_steps = [
        ("1", [("Chọn ", {}), ("Tiếp tục với Google", {"bold": True}), (" hoặc tạo tài khoản email.", {})], 530),
        ("2", [("Nhấn ", {}), ("Ctrl + K", {"bold": True}), (" để gọi quả cầu DanDan tách nhiều ý định.", {})], 598),
        ("3", [("Trải nghiệm ", {}), ("Lịch trình", {"bold": True}), (", ", {}), ("Bản tin sáng", {"bold": True}), (" & ", {}), ("Khiên bảo vệ", {"bold": True}), (".", {})], 666),
    ]
    for dot_n, runs, gy in guide_steps:
        dot = add_box(s10, 1330, gy + 10, 32, 32, fill=C_INK, border=None, shape_type=MSO_SHAPE.OVAL)
        tf = dot.text_frame
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        r = tf.paragraphs[0].add_run()
        r.text = dot_n
        r.font.name = FONT_MONO
        r.font.size = Pt(14.5 / 2.0)
        r.font.bold = True
        r.font.color.rgb = C_WHITE
        tf.paragraphs[0].alignment = PP_ALIGN.CENTER

        add_text(s10, 1376, gy, 412, 54, runs, size_px=18, color=C_INK, font=FONT_SANS, line_spacing=1.28)

    add_slide_footer(s10, "Cảm ơn Ban Giám khảo MoMo Tech Contest 2026", "10 / 10")

    os.makedirs(os.path.dirname(OUT_PPTX), exist_ok=True)
    prs.save(OUT_PPTX)
    print("SAVED_PPTX:", OUT_PPTX, "BYTES:", os.path.getsize(OUT_PPTX))


if __name__ == "__main__":
    build_deck()
