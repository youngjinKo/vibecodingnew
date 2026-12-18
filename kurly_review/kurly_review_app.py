"""
마켓컬리 상품 후기 감성 분석기 (PyQt6 + Pandas + Matplotlib)

- 컬리 상품 페이지 URL에서 상품번호를 뽑아 후기 API로 약 300개 후기를 수집
- Pandas DataFrame 으로 정리한 뒤 한국어 감성 사전 기반으로 긍정/부정/중립 분류
- Matplotlib 도넛 차트 + 키워드 차트를 GUI 안에 출력
- 결과를 엑셀(요약/후기/키워드 시트, 차트 포함) 또는 CSV로 저장
"""
import re
import sys
import time
from collections import Counter

import matplotlib
matplotlib.use("QtAgg")
import pandas as pd
import requests
from matplotlib import font_manager, rcParams
from matplotlib.backends.backend_qtagg import FigureCanvasQTAgg as FigureCanvas
from matplotlib.figure import Figure
from PyQt6.QtCore import QRectF, Qt, QThread, pyqtSignal
from PyQt6.QtGui import QBrush, QColor, QFont, QIcon, QLinearGradient, QPainter, QPixmap
from PyQt6.QtWidgets import (
    QApplication, QCheckBox, QComboBox, QFileDialog, QFrame, QGraphicsDropShadowEffect,
    QHBoxLayout, QHeaderView, QLabel, QLineEdit, QMainWindow, QMessageBox, QProgressBar,
    QPushButton, QSpinBox, QSplitter, QTableWidget, QTableWidgetItem, QTabWidget, QVBoxLayout, QWidget,
)

APP_TITLE = "컬리 후기 감성 분석기"
DEFAULT_URL = "https://www.kurly.com/goods/1000969096?collectionCode=sale231107"
API = "https://api.kurly.com/product-review/v4/contents-products/{no}/reviews"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/120.0 Safari/537.36",
    "Referer": "https://www.kurly.com/",
    "Accept": "application/json",
}
PAGE_SIZE = 50  # API가 허용하는 최대 페이지 크기

# ── 색상 ──────────────────────────────────────────────────────────────
BG = "#0B1120"
CARD = "#151E32"
CARD_2 = "#1C2740"
BORDER = "#2A3654"
TEXT = "#E2E8F0"
MUTED = "#8B9BB8"
COLORS = {"긍정": "#38BDF8", "부정": "#FB7185", "중립": "#94A3B8"}

# ── 한글 폰트 설정 (Windows: 맑은 고딕) ──────────────────────────────
for _name in ("Malgun Gothic", "AppleGothic", "NanumGothic"):
    if any(f.name == _name for f in font_manager.fontManager.ttflist):
        rcParams["font.family"] = _name
        break
rcParams["axes.unicode_minus"] = False

# ── 감성 사전 ─────────────────────────────────────────────────────────
POSITIVE = [
    "맛있", "맛나", "맛좋", "부드럽", "부드러", "연하", "연해", "육즙", "고소", "촉촉",
    "좋아", "좋았", "좋네", "좋고", "좋은", "좋습", "좋음", "좋다", "괜찮", "최고",
    "만족", "추천", "재구매", "또 구매", "또구매", "또 살", "또 시킬", "또 주문",
    "신선", "훌륭", "감동", "대박", "굿", "good", "강추", "든든", "가성비",
    "저렴", "착한 가격", "잘 먹", "잘먹", "맛집", "냄새 안", "잡내 없", "잡내없",
    "누린내 없", "누린내없", "질기지 않", "질기지않", "안 질기", "안질기",
    "편하", "편리", "깔끔", "푸짐", "넉넉", "사랑", "감사", "행복", "인생",
    "짱", "최애", "믿고", "꾸준히", "항상 사", "늘 사", "정착",
    "맛잇", "딱 맞", "딱맞", "자주 먹", "자주 구매", "자주 사", "늘 구매", "항상 구매",
]
NEGATIVE = [
    "질기", "질겨", "질김", "별로", "실망", "아쉽", "아쉬", "비싸", "비쌈",
    "냄새나", "냄새 나", "잡내", "누린내", "비린", "핏물", "퍽퍽", "뻣뻣", "딱딱",
    "맛없", "맛이 없", "맛 없", "싱겁", "짜요", "너무 짜", "기름이 많", "비계",
    "얇아", "얇고", "작아", "적어", "부족", "최악", "환불", "반품", "버렸", "버리",
    "못 먹", "못먹", "다신", "다시는", "안 사", "안사", "재구매 안", "재구매안",
    "재구매는 안", "글쎄", "그닥", "그다지", "그저 그", "그냥 그", "애매",
    "상했", "상한", "변색", "불만", "후회", "힘줄", "질긴", "식감이 별", "아니에요",
    "안좋", "안 좋", "실패", "엉망", "ㅠ", "ㅜ",
]
# 부정 표현에 쓰였을 때 긍정 키워드를 무효화하는 패턴
NEGATED_POSITIVE = [
    r"(맛있|좋|부드럽|연하)[가-힣]*\s*(지\s*않|진\s*않|지는\s*않|지\s*못|진\s*못)",
    r"안\s*(맛있|좋|부드럽)", r"못\s*(맛있|좋)",
]
# 긍정적 뜻으로 쓰인 부정 키워드 (예: "잡내 없", "질기지 않")
NEGATED_NEGATIVE = [
    r"(잡내|누린내|냄새|비린내|핏물)\s*(가|도|는|이)?\s*(전혀\s*)?(없|안\s*나|안나|않)",
    r"(질기|퍽퍽|뻣뻣|딱딱|비싸|짜)[가-힣]*\s*(지\s*않|진\s*않|지도\s*않|지는\s*않)",
    r"안\s*(질기|질겨|퍽퍽|비싸|짜)",
    r"(아쉬|아쉽)[가-힣]*\s*(없|않)",
]
# 키워드 차트에 표시하지 않을 기호성 키워드
HIDDEN_KEYWORDS = {"ㅠ", "ㅜ"}


def count_hits(text: str, words) -> int:
    return sum(text.count(w) for w in words)


def sentiment_score(text: str) -> int:
    """긍정 키워드 수 - 부정 키워드 수 (부정어 처리 포함)."""
    t = str(text).lower()
    pos = count_hits(t, POSITIVE)
    neg = count_hits(t, NEGATIVE)
    for p in NEGATED_NEGATIVE:      # "잡내 없어요" → 긍정
        n = len(re.findall(p, t))
        neg -= n
        pos += n
    for p in NEGATED_POSITIVE:      # "맛있지 않아요" → 부정
        n = len(re.findall(p, t))
        pos -= n
        neg += n
    return max(pos, 0) - max(neg, 0)


def label_of(score: int) -> str:
    if score > 0:
        return "긍정"
    if score < 0:
        return "부정"
    return "중립"


def keyword_counts(df: pd.DataFrame, label: str, words, top: int = 6) -> list[tuple[str, int]]:
    """해당 감성으로 분류된 후기에서 감성 사전 단어가 등장한 후기 수."""
    c = Counter()
    for text in df.loc[df["감성"] == label, "내용"].str.lower():
        for w in words:
            if w not in HIDDEN_KEYWORDS and w in text:
                c[w] += 1
    return c.most_common(top)


def extract_product_no(url: str) -> str:
    m = re.search(r"/goods/(\d+)", url) or re.fullmatch(r"\s*(\d+)\s*", url)
    if not m:
        raise ValueError("URL에서 상품번호를 찾을 수 없습니다. (예: https://www.kurly.com/goods/1000969096)")
    return m.group(1)


def summary_frame(df: pd.DataFrame) -> pd.DataFrame:
    order = ["긍정", "부정", "중립"]
    g = df.groupby("감성").agg(개수=("점수", "size"), 평균점수=("점수", "mean"),
                              평균글자수=("글자수", "mean")).reindex(order).fillna(0)
    g["비율(%)"] = (g["개수"] / g["개수"].sum() * 100).round(1)
    g["개수"] = g["개수"].astype(int)
    g["평균점수"] = g["평균점수"].round(2)
    g["평균글자수"] = g["평균글자수"].round(1)
    return g.reset_index()[["감성", "개수", "비율(%)", "평균점수", "평균글자수"]]


# ── 엑셀 저장 ─────────────────────────────────────────────────────────
def save_excel(df: pd.DataFrame, path: str, product_url: str) -> None:
    from openpyxl.chart import PieChart, Reference
    from openpyxl.chart.label import DataLabelList
    from openpyxl.chart.series import DataPoint
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    summary = summary_frame(df)
    reviews = df[["감성", "점수", "작성일", "작성자", "상품", "좋아요", "글자수", "내용"]].copy()
    reviews["작성일"] = reviews["작성일"].dt.strftime("%Y-%m-%d %H:%M")
    kw_rows = [("긍정", w, n) for w, n in keyword_counts(df, "긍정", POSITIVE, 15)]
    kw_rows += [("부정", w, n) for w, n in keyword_counts(df, "부정", NEGATIVE, 15)]
    keywords = pd.DataFrame(kw_rows, columns=["감성", "키워드", "등장 후기 수"])

    head_fill = PatternFill("solid", fgColor="4C1D95")
    head_font = Font(bold=True, color="FFFFFF")
    thin = Side(style="thin", color="D1D5DB")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    fills = {k: PatternFill("solid", fgColor=v.lstrip("#")) for k, v in COLORS.items()}

    def style_table(ws, header_row: int, n_rows: int, n_cols: int):
        for c in range(1, n_cols + 1):
            cell = ws.cell(row=header_row, column=c)
            cell.fill, cell.font, cell.border = head_fill, head_font, border
            cell.alignment = Alignment(horizontal="center", vertical="center")
        for r in range(header_row + 1, header_row + n_rows + 1):
            for c in range(1, n_cols + 1):
                ws.cell(row=r, column=c).border = border
            label_cell = ws.cell(row=r, column=1)
            if label_cell.value in fills:
                label_cell.fill = fills[label_cell.value]
                label_cell.font = Font(bold=True, color="FFFFFF")
                label_cell.alignment = Alignment(horizontal="center")

    with pd.ExcelWriter(path, engine="openpyxl") as xw:
        summary.to_excel(xw, sheet_name="요약", index=False, startrow=4)
        reviews.to_excel(xw, sheet_name="후기", index=False)
        keywords.to_excel(xw, sheet_name="키워드", index=False)

        # 요약 시트
        ws = xw.sheets["요약"]
        ws["A1"] = "컬리 후기 감성 분석 결과"
        ws["A1"].font = Font(bold=True, size=16, color="4C1D95")
        ws["A2"] = f"상품: {product_url}"
        ws["A3"] = f"분석 후기 수: {len(df)}개 · 생성: {pd.Timestamp.now():%Y-%m-%d %H:%M}"
        for cell in ("A2", "A3"):
            ws[cell].font = Font(color="6B7280")
        style_table(ws, 5, len(summary), summary.shape[1])
        for i, w in enumerate([10, 10, 10, 10, 12], start=1):
            ws.column_dimensions[get_column_letter(i)].width = w

        pie = PieChart()
        pie.title = "긍정 / 부정 / 중립 비율"
        data = Reference(ws, min_col=2, min_row=5, max_row=5 + len(summary))
        cats = Reference(ws, min_col=1, min_row=6, max_row=5 + len(summary))
        pie.add_data(data, titles_from_data=True)
        pie.set_categories(cats)
        series = pie.series[0]
        for i, label in enumerate(summary["감성"]):
            pt = DataPoint(idx=i)
            pt.graphicalProperties.solidFill = COLORS[label].lstrip("#")
            pt.graphicalProperties.line.solidFill = "FFFFFF"
            series.dPt.append(pt)
        series.dLbls = DataLabelList()
        series.dLbls.showPercent = True
        series.dLbls.showVal = False
        series.dLbls.showCatName = True
        series.dLbls.showSerName = False
        series.dLbls.showLeaderLines = False
        pie.height, pie.width = 9, 12
        ws.add_chart(pie, "G2")

        # 후기 시트
        ws = xw.sheets["후기"]
        style_table(ws, 1, len(reviews), reviews.shape[1])
        widths = [8, 7, 17, 10, 42, 8, 8, 90]
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w
        for r in range(2, len(reviews) + 2):
            ws.cell(row=r, column=8).alignment = Alignment(wrap_text=True, vertical="top")
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions

        # 키워드 시트
        ws = xw.sheets["키워드"]
        style_table(ws, 1, len(keywords), keywords.shape[1])
        for i, w in enumerate([8, 16, 14], start=1):
            ws.column_dimensions[get_column_letter(i)].width = w


# ── 앱 아이콘 (코드로 그림) ───────────────────────────────────────────
def make_icon_pixmap(size: int = 256) -> QPixmap:
    pm = QPixmap(size, size)
    pm.fill(Qt.GlobalColor.transparent)
    p = QPainter(pm)
    p.setRenderHint(QPainter.RenderHint.Antialiasing)
    grad = QLinearGradient(0, 0, size, size)
    grad.setColorAt(0, QColor("#7C3AED"))
    grad.setColorAt(1, QColor("#EC4899"))
    p.setBrush(QBrush(grad))
    p.setPen(Qt.PenStyle.NoPen)
    p.drawRoundedRect(QRectF(0, 0, size, size), size * 0.22, size * 0.22)
    m = size * 0.2
    rect = QRectF(m, m, size - 2 * m, size - 2 * m)
    p.setBrush(QColor("#FFFFFF"))
    p.drawPie(rect, 90 * 16, -300 * 16)
    p.setBrush(QColor("#FDE68A"))
    p.drawPie(rect.adjusted(size * 0.04, -size * 0.04, size * 0.04, -size * 0.04), 90 * 16, 60 * 16)
    p.end()
    return pm


# ── 스타일시트 ────────────────────────────────────────────────────────
QSS = f"""
* {{ font-family: 'Malgun Gothic', 'Segoe UI'; color: {TEXT}; }}
QMainWindow, #root {{ background: {BG}; }}
QLabel {{ background: transparent; }}
#header {{
    border-radius: 18px;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
        stop:0 #6D28D9, stop:0.55 #A21CAF, stop:1 #EC4899);
}}
#title {{ font-size: 24px; font-weight: 800; color: white; }}
#subtitle {{ font-size: 13px; color: rgba(255,255,255,0.85); }}
#card {{ background: {CARD}; border: 1px solid {BORDER}; border-radius: 16px; }}
#cardTitle {{ font-size: 15px; font-weight: 700; }}
#muted {{ color: {MUTED}; }}
QLineEdit, QSpinBox, QComboBox {{
    background: {BG}; border: 1px solid {BORDER}; border-radius: 10px;
    padding: 8px 10px; selection-background-color: #7C3AED; min-height: 20px;
}}
QLineEdit:focus, QSpinBox:focus, QComboBox:focus {{ border: 1px solid #A78BFA; }}
QComboBox::drop-down {{ border: none; width: 24px; }}
QComboBox QAbstractItemView {{
    background: {CARD_2}; border: 1px solid {BORDER}; selection-background-color: #7C3AED;
    outline: none; padding: 4px;
}}
QSpinBox::up-button, QSpinBox::down-button {{ width: 18px; border: none; background: transparent; }}
QPushButton {{
    border-radius: 10px; padding: 9px 18px; font-weight: 700; border: none;
    background: {CARD_2}; color: {TEXT};
}}
QPushButton:hover {{ background: #26335A; }}
QPushButton:disabled {{ background: #1E2638; color: #56627A; }}
#primary {{
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #7C3AED, stop:1 #DB2777);
    color: white; padding: 10px 24px; font-size: 14px;
}}
#primary:hover {{
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #8B5CF6, stop:1 #EC4899);
}}
#excel {{ background: #059669; color: white; }}
#excel:hover {{ background: #10B981; }}
#excel:disabled, #primary:disabled {{ background: #1E2638; color: #56627A; }}
QProgressBar {{
    background: {BG}; border: none; border-radius: 6px; height: 12px;
    text-align: center; font-size: 10px; color: {MUTED};
}}
QProgressBar::chunk {{
    border-radius: 6px;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #38BDF8, stop:0.5 #A78BFA, stop:1 #F472B6);
}}
QCheckBox {{ spacing: 8px; }}
QCheckBox::indicator {{
    width: 18px; height: 18px; border-radius: 5px; border: 1px solid {BORDER}; background: {BG};
}}
QCheckBox::indicator:checked {{ background: #8B5CF6; border: 1px solid #A78BFA; }}
QTableWidget {{
    background: {CARD}; alternate-background-color: #182238; border: none;
    gridline-color: transparent; selection-background-color: #3B2A6B; font-size: 13px;
}}
QTableWidget::item {{ padding: 6px; border-bottom: 1px solid #1F2A44; }}
QHeaderView::section {{
    background: {CARD_2}; color: {MUTED}; border: none; padding: 8px; font-weight: 700;
}}
QTableCornerButton::section {{ background: {CARD_2}; border: none; }}
QScrollBar:vertical {{ background: transparent; width: 10px; margin: 2px; }}
QScrollBar::handle:vertical {{ background: #334169; border-radius: 4px; min-height: 30px; }}
QScrollBar::handle:vertical:hover {{ background: #4B5B8C; }}
QScrollBar::add-line, QScrollBar::sub-line {{ height: 0; }}
QScrollBar::add-page, QScrollBar::sub-page {{ background: transparent; }}
QSplitter::handle {{ background: transparent; width: 12px; }}
QTabWidget::pane {{ border: none; background: {CARD}; }}
QTabBar::tab {{
    background: {BG}; color: {MUTED}; padding: 7px 18px; margin-right: 6px;
    border-radius: 9px; font-weight: 700;
}}
QTabBar::tab:selected {{
    color: white;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 #7C3AED, stop:1 #DB2777);
}}
QTabBar::tab:hover:!selected {{ color: {TEXT}; }}
#chip {{ border-radius: 11px; font-weight: 700; color: #0B1120; padding: 0 8px; }}
QMessageBox, QFileDialog {{ background: {CARD}; }}
"""


def add_shadow(w: QWidget, blur: int = 30, alpha: int = 120):
    eff = QGraphicsDropShadowEffect(w)
    eff.setBlurRadius(blur)
    eff.setOffset(0, 6)
    eff.setColor(QColor(0, 0, 0, alpha))
    w.setGraphicsEffect(eff)


def card() -> tuple[QFrame, QVBoxLayout]:
    f = QFrame()
    f.setObjectName("card")
    lay = QVBoxLayout(f)
    lay.setContentsMargins(18, 16, 18, 16)
    lay.setSpacing(10)
    add_shadow(f)
    return f, lay


class StatCard(QFrame):
    def __init__(self, title: str, c1: str, c2: str):
        super().__init__()
        self.setObjectName("stat")
        self.setStyleSheet(
            f"#stat {{ border-radius: 16px; background: qlineargradient(x1:0, y1:0, x2:1, y2:1,"
            f" stop:0 {c1}, stop:1 {c2}); }}"
            "#stat QLabel { color: white; }"
        )
        self.setMinimumHeight(104)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(20, 14, 20, 14)
        lay.setSpacing(2)
        self.title = QLabel(title)
        self.title.setStyleSheet("font-size: 13px; font-weight: 600; color: rgba(255,255,255,0.85);")
        self.value = QLabel("–")
        self.value.setStyleSheet("font-size: 30px; font-weight: 800;")
        self.sub = QLabel(" ")
        self.sub.setStyleSheet("font-size: 12px; color: rgba(255,255,255,0.85);")
        lay.addWidget(self.title)
        lay.addWidget(self.value)
        lay.addWidget(self.sub)
        add_shadow(self, 24, 100)

    def set(self, value: str, sub: str):
        self.value.setText(value)
        self.sub.setText(sub)


# ── 수집 스레드 ───────────────────────────────────────────────────────
class CrawlWorker(QThread):
    progress = pyqtSignal(int, int)          # 현재 수집 개수, 목표 개수
    finished_ok = pyqtSignal(object)         # DataFrame
    failed = pyqtSignal(str)

    def __init__(self, product_no: str, target: int, sort_type: str):
        super().__init__()
        self.product_no = product_no
        self.target = target
        self.sort_type = sort_type

    def run(self):
        rows, after = [], None
        session = requests.Session()
        session.headers.update(HEADERS)
        try:
            while len(rows) < self.target:
                params = {
                    "sortType": self.sort_type,
                    "size": min(PAGE_SIZE, self.target - len(rows)),
                    "onlyImage": "false",
                }
                if after:
                    params["after"] = after
                r = session.get(API.format(no=self.product_no), params=params, timeout=10)
                r.raise_for_status()
                data = (r.json() or {}).get("data") or {}
                reviews = data.get("reviews") or []
                if not reviews:
                    break
                for rv in reviews:
                    rows.append({
                        "번호": rv.get("no"),
                        "작성일": rv.get("registeredAt"),
                        "작성자": rv.get("ownerName"),
                        "상품": rv.get("dealProductName"),
                        "좋아요": rv.get("likeCount", 0),
                        "내용": (rv.get("contents") or "").strip(),
                    })
                self.progress.emit(len(rows), self.target)
                after = (data.get("nextCursor") or {}).get("after")
                if not after:
                    break
                time.sleep(0.3)  # 서버 부담을 줄이기 위한 간격
        except Exception as e:  # noqa: BLE001
            if not rows:
                self.failed.emit(f"수집 실패: {e}")
                return
        self.finished_ok.emit(pd.DataFrame(rows[: self.target]))


# ── 메인 윈도우 ───────────────────────────────────────────────────────
class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle(APP_TITLE)
        self.setWindowIcon(QIcon(make_icon_pixmap()))
        self.resize(1320, 880)
        self.df: pd.DataFrame | None = None
        self.worker: CrawlWorker | None = None

        root = QWidget()
        root.setObjectName("root")
        v = QVBoxLayout(root)
        v.setContentsMargins(22, 20, 22, 20)
        v.setSpacing(16)

        # 헤더 배너
        header = QFrame()
        header.setObjectName("header")
        hl = QHBoxLayout(header)
        hl.setContentsMargins(26, 18, 26, 18)
        icon = QLabel()
        icon.setPixmap(make_icon_pixmap(52))
        tl = QVBoxLayout()
        tl.setSpacing(2)
        t = QLabel(APP_TITLE)
        t.setObjectName("title")
        s = QLabel("상품 후기를 수집하고 Pandas로 분석해 긍정 · 부정 의견을 한눈에 보여줍니다")
        s.setObjectName("subtitle")
        tl.addWidget(t)
        tl.addWidget(s)
        hl.addWidget(icon)
        hl.addSpacing(12)
        hl.addLayout(tl, 1)
        add_shadow(header, 40, 140)
        v.addWidget(header)

        # 입력 카드
        in_card, il = card()
        row = QHBoxLayout()
        row.setSpacing(10)
        self.url_edit = QLineEdit(DEFAULT_URL)
        self.url_edit.setPlaceholderText("https://www.kurly.com/goods/상품번호")
        self.count_spin = QSpinBox()
        self.count_spin.setRange(10, 2000)
        self.count_spin.setSingleStep(50)
        self.count_spin.setValue(300)
        self.count_spin.setSuffix(" 개")
        self.count_spin.setMinimumWidth(100)
        self.sort_combo = QComboBox()
        self.sort_combo.addItem("최근 등록순", "RECENTLY")
        self.sort_combo.addItem("추천순", "RECOMMEND")
        self.run_btn = QPushButton("후기 수집 · 분석")
        self.run_btn.setObjectName("primary")
        self.run_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.run_btn.clicked.connect(self.start_crawl)
        self.url_edit.returnPressed.connect(self.start_crawl)
        lab = QLabel("상품 URL")
        lab.setObjectName("cardTitle")
        row.addWidget(lab)
        row.addWidget(self.url_edit, 1)
        row.addWidget(self.count_spin)
        row.addWidget(self.sort_combo)
        row.addWidget(self.run_btn)
        il.addLayout(row)
        self.progress = QProgressBar()
        self.progress.setTextVisible(False)
        self.progress.setFixedHeight(10)
        self.progress.setValue(0)
        self.status = QLabel("URL을 확인하고 [후기 수집 · 분석]을 누르세요.")
        self.status.setObjectName("muted")
        il.addWidget(self.progress)
        il.addWidget(self.status)
        v.addWidget(in_card)

        # 통계 카드
        stats = QHBoxLayout()
        stats.setSpacing(14)
        self.card_total = StatCard("전체 후기", "#6D28D9", "#4338CA")
        self.card_pos = StatCard("긍정", "#0284C7", "#2563EB")
        self.card_neg = StatCard("부정", "#E11D48", "#BE185D")
        self.card_neu = StatCard("중립", "#475569", "#334155")
        for c in (self.card_total, self.card_pos, self.card_neg, self.card_neu):
            stats.addWidget(c)
        v.addLayout(stats)

        # 차트 카드
        chart_card, cl = card()
        ch = QHBoxLayout()
        ct = QLabel("감성 분석 차트")
        ct.setObjectName("cardTitle")
        self.neutral_chk = QCheckBox("중립 포함")
        self.neutral_chk.toggled.connect(lambda _: self.df is not None and self.draw_donut())
        ch.addWidget(ct)
        ch.addStretch()
        ch.addWidget(self.neutral_chk)
        cl.addLayout(ch)
        self.figure = Figure(figsize=(5, 5), facecolor=CARD)
        self.canvas = FigureCanvas(self.figure)
        self.kw_figure = Figure(figsize=(5, 5), facecolor=CARD)
        self.kw_canvas = FigureCanvas(self.kw_figure)
        self.tabs = QTabWidget()
        self.tabs.addTab(self.canvas, "긍정 · 부정 비율")
        self.tabs.addTab(self.kw_canvas, "자주 나온 키워드")
        cl.addWidget(self.tabs, 1)

        # 표 카드
        table_card, tlay = card()
        th = QHBoxLayout()
        tt = QLabel("후기 목록")
        tt.setObjectName("cardTitle")
        self.filter_combo = QComboBox()
        self.filter_combo.addItems(["전체", "긍정", "부정", "중립"])
        self.filter_combo.currentTextChanged.connect(self.fill_table)
        self.search_edit = QLineEdit()
        self.search_edit.setPlaceholderText("후기 내용 검색")
        self.search_edit.setClearButtonEnabled(True)
        self.search_edit.textChanged.connect(self.fill_table)
        th.addWidget(tt)
        th.addStretch()
        th.addWidget(self.search_edit)
        th.addWidget(self.filter_combo)
        tlay.addLayout(th)

        self.table = QTableWidget(0, 4)
        self.table.setHorizontalHeaderLabels(["감성", "점수", "작성일", "내용"])
        hh = self.table.horizontalHeader()
        hh.setSectionResizeMode(0, QHeaderView.ResizeMode.Fixed)
        self.table.setColumnWidth(0, 72)
        for i in (1, 2):
            hh.setSectionResizeMode(i, QHeaderView.ResizeMode.ResizeToContents)
        hh.setSectionResizeMode(3, QHeaderView.ResizeMode.Stretch)
        self.table.verticalHeader().setVisible(False)
        self.table.verticalHeader().setMinimumSectionSize(38)
        self.table.setAlternatingRowColors(True)
        self.table.setShowGrid(False)
        self.table.setWordWrap(True)
        self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        tlay.addWidget(self.table, 1)

        bh = QHBoxLayout()
        self.count_label = QLabel("")
        self.count_label.setObjectName("muted")
        self.csv_btn = QPushButton("CSV 저장")
        self.csv_btn.clicked.connect(self.save_csv)
        self.xlsx_btn = QPushButton("엑셀로 저장")
        self.xlsx_btn.setObjectName("excel")
        self.xlsx_btn.clicked.connect(self.save_xlsx)
        for b in (self.csv_btn, self.xlsx_btn):
            b.setEnabled(False)
            b.setCursor(Qt.CursorShape.PointingHandCursor)
        bh.addWidget(self.count_label)
        bh.addStretch()
        bh.addWidget(self.csv_btn)
        bh.addWidget(self.xlsx_btn)
        tlay.addLayout(bh)

        splitter = QSplitter(Qt.Orientation.Horizontal)
        splitter.addWidget(chart_card)
        splitter.addWidget(table_card)
        splitter.setSizes([520, 780])
        splitter.setChildrenCollapsible(False)
        v.addWidget(splitter, 1)

        self.setCentralWidget(root)
        self.draw_chart()

    # ── 수집 ──
    def start_crawl(self):
        if self.worker and self.worker.isRunning():
            return
        try:
            no = extract_product_no(self.url_edit.text())
        except ValueError as e:
            QMessageBox.warning(self, "입력 오류", str(e))
            return
        target = self.count_spin.value()
        self.progress.setRange(0, target)
        self.progress.setValue(0)
        self.run_btn.setEnabled(False)
        self.run_btn.setText("수집 중...")
        self.status.setText(f"상품번호 {no} 후기 수집 중...")
        self.worker = CrawlWorker(no, target, self.sort_combo.currentData())
        self.worker.progress.connect(lambda n, t: self.progress.setValue(min(n, t)))
        self.worker.finished_ok.connect(self.on_crawled)
        self.worker.failed.connect(self.on_failed)
        self.worker.start()

    def _reset_run_btn(self):
        self.run_btn.setEnabled(True)
        self.run_btn.setText("후기 수집 · 분석")

    def on_failed(self, msg):
        self._reset_run_btn()
        self.status.setText(msg)
        QMessageBox.critical(self, "오류", msg)

    def on_crawled(self, df: pd.DataFrame):
        self._reset_run_btn()
        if df.empty:
            self.status.setText("수집된 후기가 없습니다.")
            return
        # ── Pandas 분석 ──
        df = df.drop_duplicates(subset="번호").copy()
        df = df[df["내용"].str.len() > 0]
        df["작성일"] = pd.to_datetime(df["작성일"], errors="coerce")
        df["글자수"] = df["내용"].str.len()
        df["점수"] = df["내용"].apply(sentiment_score)
        df["감성"] = df["점수"].apply(label_of)
        self.df = df.reset_index(drop=True)
        self.progress.setValue(self.progress.maximum())
        d0, d1 = self.df["작성일"].min(), self.df["작성일"].max()
        period = f" · 기간 {d0:%Y-%m-%d} ~ {d1:%Y-%m-%d}" if pd.notna(d0) else ""
        self.status.setText(f"후기 {len(self.df)}개 수집 · 분석 완료{period}")
        self.csv_btn.setEnabled(True)
        self.xlsx_btn.setEnabled(True)
        self.update_stats()
        self.draw_chart()
        self.fill_table()

    def update_stats(self):
        n = len(self.df)
        counts = self.df["감성"].value_counts()
        self.card_total.set(f"{n:,}", f"평균 {self.df['글자수'].mean():.0f}자")
        for c, k in ((self.card_pos, "긍정"), (self.card_neg, "부정"), (self.card_neu, "중립")):
            v = int(counts.get(k, 0))
            c.set(f"{v:,}", f"{v / n * 100:.1f}%")

    # ── 차트 ──
    def _empty(self, fig, canvas, msg):
        fig.clear()
        ax = fig.add_subplot(111)
        ax.set_facecolor(CARD)
        ax.text(0.5, 0.5, msg, ha="center", va="center", fontsize=13, color=MUTED, linespacing=1.6)
        ax.axis("off")
        canvas.draw()

    def draw_chart(self):
        if self.df is None:
            msg = "후기를 수집하면\n여기에 차트가 표시됩니다"
            self._empty(self.figure, self.canvas, msg)
            self._empty(self.kw_figure, self.kw_canvas, msg)
            return
        self.draw_donut()
        self.draw_keywords()

    def draw_donut(self):
        fig = self.figure
        fig.clear()
        ax = fig.add_axes([0.1, 0.07, 0.8, 0.8])
        counts = self.df["감성"].value_counts()
        order = ["긍정", "부정"] + (["중립"] if self.neutral_chk.isChecked() else [])
        values = [int(counts.get(k, 0)) for k in order]
        total = sum(values)
        if total:
            _, texts, autotexts = ax.pie(
                values, labels=[f"{k}\n{v}개" for k, v in zip(order, values)],
                colors=[COLORS[k] for k in order], startangle=90, counterclock=False,
                autopct=lambda p: f"{p:.1f}%" if p >= 4 else "", pctdistance=0.81,
                labeldistance=1.13, wedgeprops={"width": 0.36, "edgecolor": CARD, "linewidth": 3},
                textprops={"color": TEXT, "fontsize": 12, "fontweight": "bold"},
            )
            for t, k in zip(texts, order):
                t.set_color(COLORS[k])
            for a in autotexts:
                a.set_color("#0B1120")
                a.set_fontsize(10)
            ax.text(0, 0.08, f"{values[0] / total * 100:.1f}%", ha="center", va="center",
                    fontsize=30, fontweight="bold", color=COLORS["긍정"])
            ax.text(0, -0.2, "긍정률", ha="center", va="center", fontsize=12, color=MUTED)
        fig.text(0.03, 0.96, f"후기 {len(self.df)}개 기준", color=MUTED, fontsize=11, va="top")
        ax.axis("equal")
        self.canvas.draw()

    def draw_keywords(self):
        fig = self.kw_figure
        fig.clear()
        groups = [("긍정", keyword_counts(self.df, "긍정", POSITIVE, 8)),
                  ("부정", keyword_counts(self.df, "부정", NEGATIVE, 8))]
        axes = fig.subplots(2, 1, gridspec_kw={"hspace": 0.35, "left": 0.27, "right": 0.92,
                                                "top": 0.93, "bottom": 0.04})
        for ax, (label, items) in zip(axes, groups):
            ax.set_facecolor(CARD)
            for sp in ax.spines.values():
                sp.set_visible(False)
            ax.set_xticks([])
            ax.tick_params(colors=TEXT, labelsize=11, length=0)
            n_reviews = int((self.df["감성"] == label).sum())
            ax.set_title(f"{label} 후기 {n_reviews}개 중 등장 수", color=COLORS[label],
                         fontsize=12, fontweight="bold", loc="left", pad=8)
            if not items:
                ax.set_yticks([])
                ax.text(0.5, 0.5, "해당 키워드 없음", ha="center", va="center",
                        color=MUTED, transform=ax.transAxes)
                continue
            items = items[::-1]
            words = [f"{w}~" for w, _ in items]
            vals = [n for _, n in items]
            bars = ax.barh(words, vals, color=COLORS[label], height=0.62)
            top = max(vals)
            for b, v in zip(bars, vals):
                ax.text(b.get_width() + top * 0.02, b.get_y() + b.get_height() / 2, str(v),
                        va="center", color=TEXT, fontsize=10)
            ax.set_xlim(0, top * 1.15)
        self.kw_canvas.draw()

    # ── 표 ──
    def fill_table(self):
        if self.df is None:
            return
        f = self.filter_combo.currentText()
        d = self.df if f == "전체" else self.df[self.df["감성"] == f]
        q = self.search_edit.text().strip()
        if q:
            d = d[d["내용"].str.contains(q, case=False, regex=False)]
        self.table.clearContents()
        self.table.setRowCount(len(d))
        for r, row in enumerate(d.itertuples(index=False)):
            self.table.setItem(r, 0, QTableWidgetItem(""))
            chip = QLabel(row.감성)
            chip.setObjectName("chip")
            chip.setAlignment(Qt.AlignmentFlag.AlignCenter)
            chip.setStyleSheet(f"background: {COLORS[row.감성]};")
            holder = QWidget()
            hl = QHBoxLayout(holder)
            hl.setContentsMargins(8, 0, 8, 0)
            chip.setFixedHeight(22)
            hl.addWidget(chip, 0, Qt.AlignmentFlag.AlignVCenter)
            self.table.setCellWidget(r, 0, holder)
            sc = QTableWidgetItem(f"{row.점수:+d}" if row.점수 else "0")
            sc.setTextAlignment(Qt.AlignmentFlag.AlignCenter)
            sc.setForeground(QColor(COLORS[row.감성]))
            self.table.setItem(r, 1, sc)
            date = row.작성일.strftime("%Y-%m-%d") if pd.notna(row.작성일) else ""
            di = QTableWidgetItem(date)
            di.setForeground(QColor(MUTED))
            self.table.setItem(r, 2, di)
            self.table.setItem(r, 3, QTableWidgetItem(row.내용.replace("\n", " ")))
        self.table.resizeRowsToContents()
        self.count_label.setText(f"{len(d)}개 표시 중")

    # ── 저장 ──
    def save_csv(self):
        if self.df is None:
            return
        path, _ = QFileDialog.getSaveFileName(self, "CSV 저장", "kurly_reviews.csv", "CSV (*.csv)")
        if path:
            self.df.to_csv(path, index=False, encoding="utf-8-sig")
            self.status.setText(f"CSV 저장 완료: {path}")

    def save_xlsx(self):
        if self.df is None:
            return
        name = f"kurly_reviews_{pd.Timestamp.now():%Y%m%d_%H%M}.xlsx"
        path, _ = QFileDialog.getSaveFileName(self, "엑셀로 저장", name, "Excel (*.xlsx)")
        if not path:
            return
        if not path.lower().endswith(".xlsx"):
            path += ".xlsx"
        try:
            save_excel(self.df, path, self.url_edit.text().strip())
        except PermissionError:
            QMessageBox.warning(self, "저장 실패", "파일이 다른 프로그램(엑셀 등)에서 열려 있습니다.\n닫고 다시 시도하세요.")
            return
        except Exception as e:  # noqa: BLE001
            QMessageBox.critical(self, "저장 실패", str(e))
            return
        self.status.setText(f"엑셀 저장 완료: {path}")
        QMessageBox.information(self, "저장 완료", f"요약 · 후기 · 키워드 시트로 저장했습니다.\n\n{path}")


def main():
    app = QApplication(sys.argv)
    app.setStyle("Fusion")
    app.setFont(QFont("Malgun Gothic", 10))
    app.setStyleSheet(QSS)
    app.setWindowIcon(QIcon(make_icon_pixmap()))
    w = MainWindow()
    w.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
