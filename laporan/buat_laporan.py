"""Buat ulang laporan PDF:  pip install reportlab pillow pygments  lalu  python buat_laporan.py"""
import json, re, subprocess, textwrap
from pathlib import Path
from PIL import Image as PILImage, ImageDraw, ImageFont
from pygments import highlight
from pygments.lexers import TypeScriptLexer
from pygments.formatters import ImageFormatter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image,
                                Table, TableStyle, KeepTogether, CondPageBreak)

HERE = Path(__file__).parent
ROOT = HERE.parent
IMG = HERE / "gambar"; IMG.mkdir(exist_ok=True)
ID = json.loads((HERE / "identitas.json").read_text(encoding="utf-8"))
FONT = "DejaVu Sans Mono"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
if not Path(MONO).exists():
    FONT, MONO = "Consolas", "C:/Windows/Fonts/consola.ttf"
W = A4[0] - 5 * cm

ss = getSampleStyleSheet()
body = ParagraphStyle("b", parent=ss["Normal"], fontName="Times-Roman", fontSize=11.5, leading=16, alignment=4, spaceAfter=7)
h1 = ParagraphStyle("h1", parent=ss["Heading1"], fontName="Times-Bold", fontSize=14, alignment=1, spaceAfter=12)
h2 = ParagraphStyle("h2", parent=ss["Heading2"], fontName="Times-Bold", fontSize=12, spaceBefore=8)
cap = ParagraphStyle("c", parent=body, fontSize=10, alignment=1, fontName="Times-Italic", spaceBefore=4, spaceAfter=10)
cell = ParagraphStyle("t", parent=body, fontSize=9.5, leading=12, alignment=0, spaceAfter=0)
cover = ParagraphStyle("cv", parent=body, fontSize=14, leading=22, alignment=1)

story, fig = [], [0]
P = lambda t: story.append(Paragraph(t, body))
H1 = lambda t: story.extend([PageBreak(), Paragraph(t, h1)])
H2 = lambda t: story.extend([CondPageBreak(4 * cm), Paragraph(t, h2)])

def figure(path, caption, max_h=20 * cm):
    w, h = PILImage.open(path).size
    scale = min(W / w, max_h / h, 0.27)
    fig[0] += 1
    story.append(KeepTogether([Image(str(path), w * scale, h * scale),
                               Paragraph(f"Gambar {fig[0]}. {caption}", cap)]))

def code(file, caption, start=None, end=None):
    src = (ROOT / file).read_text(encoding="utf-8")
    a = src.index(start) if start else 0
    a = src.rfind("\n", 0, a) + 1
    b = src.index(end, a) if end else len(src)
    first = src.count("\n", 0, a) + 1
    out = IMG / f"kode{fig[0] + 1}.png"
    out.write_bytes(highlight(src[a:b].rstrip(), TypeScriptLexer(), ImageFormatter(
        font_name=FONT, font_size=28, style="default", line_numbers=True, line_number_start=first)))
    figure(out, f"{caption} ({file})")

def terminal(text, caption):
    font = ImageFont.truetype(MONO, 26)
    lines = []
    for l in text.rstrip().split("\n"):
        lines += textwrap.wrap(l, 100, subsequent_indent="    ", drop_whitespace=False) or [""]
    img = PILImage.new("RGB", (int(font.getlength("M" * 101)) + 50, len(lines) * 34 + 40), "#1e1e1e")
    d = ImageDraw.Draw(img)
    for i, l in enumerate(lines):
        color = "#f48771" if "ERROR" in l else "#dcdcaa" if "WARN" in l else "#9cdcfe" if l.startswith(("$", "HTTP")) else "#d4d4d4"
        d.text((25, 20 + i * 34), l, font=font, fill=color)
    out = IMG / f"terminal{fig[0] + 1}.png"; img.save(out)
    figure(out, caption)

def evidence(name, caption, last=False):
    blocks = (HERE / "bukti" / f"{name}.txt").read_text().strip().split("\n\n$ ")
    text = "\n\n$ ".join(blocks)
    text = re.sub(r',?\n\s*"timestamp": "[^"]*"', "", text)
    terminal(text, caption)

def log(service, pattern, caption, limit=30):
    lines = (HERE / "bukti" / f"{service}.log").read_text().split("\n")
    picked = [re.sub(r"^\[Nest\] \d+\s+- \d+/\d+/\d+, ", "", l) for l in lines if re.search(pattern, l)]
    terminal("\n".join(picked[:limit]), caption)

def table(rows, widths):
    t = Table([[Paragraph(c, cell) for c in r] for r in rows], colWidths=[W * x for x in widths], repeatRows=1)
    t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), .5, colors.grey), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                           ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e6e6e6"))]))
    story.extend([t, Spacer(1, 10)])

# ---------- Cover ----------
story += [Spacer(1, 3 * cm), Paragraph("<b>LAPORAN PRAKTIKUM</b>", cover), Spacer(1, 1 * cm),
          Paragraph("<b>Studi Kasus 5.1:<br/>Komunikasi Antar Microservices<br/>untuk Sistem E-Commerce</b>", cover),
          Spacer(1, 5 * cm),
          Paragraph(f"Nama: {ID['nama']}<br/>NIM: {ID['nim']}<br/>Kelas: {ID['kelas']}", cover)]

# ---------- BAB I ----------
H1("BAB I<br/>PENDAHULUAN")
H2("1.1 Latar Belakang")
P("Dalam arsitektur microservices, satu aplikasi dipecah menjadi beberapa service yang berjalan dan dikembangkan secara terpisah, masing-masing dengan datanya sendiri. Akibatnya, proses bisnis seperti membuat produk atau membuat order memerlukan komunikasi melalui jaringan. Jaringan tidak selalu andal: service tujuan bisa mati, lambat, atau menolak permintaan. Karena itu, komunikasi antar service harus dilengkapi penanganan error, pencatatan log, percobaan ulang, dan mekanisme cadangan.")
P("Studi kasus ini memakai tiga service NestJS: User Service (port 3001), Product Service (port 3002), dan Order Service (port 3003).")
H2("1.2 Tujuan")
P("1. Mengimplementasikan komunikasi HTTP antar service dengan HttpModule.<br/>2. Memvalidasi user dan menampilkan detailnya dari Product Service.<br/>3. Memvalidasi dan mengurangi stok dari Order Service.<br/>4. Menangani error dengan status HTTP yang sesuai serta mencatat setiap komunikasi.<br/>5. Menerapkan retry, fallback cache, dan health check, serta membandingkan HTTP, gRPC, dan Kafka.")

# ---------- BAB II ----------
H1("BAB II<br/>PERANCANGAN")
H2("2.1 Arsitektur Komunikasi")
figure(HERE / "arsitektur.png", "Diagram arsitektur komunikasi antar microservices", 9 * cm)
terminal((HERE / "arsitektur.mmd").read_text(), "Sumber diagram Mermaid")
figure(HERE / "urutan.png", "Urutan pembuatan order yang berhasil", 10 * cm)
H2("2.2 Mekanisme Komunikasi (HTTP)")
P("Komunikasi bersifat sinkron (request-response) dengan REST dan JSON. Setiap pemanggil membungkus HttpService (berbasis Axios) dalam satu kelas klien, yaitu UserClientService dan ProductClientService, sehingga logika jaringan terpisah dari logika bisnis. HttpService mengembalikan Observable yang diubah menjadi Promise dengan firstValueFrom. Alamat dan batas waktu (5 detik) diatur pada HttpModule.register dan dapat diganti lewat environment variable.")
P("Order Service memakai endpoint GET /products/:id/stock yang tidak memanggil User Service. Dengan demikian, gangguan User Service tidak ikut menghambat pembuatan order. Pengurangan stok membawa orderId sebagai kunci idempotensi, sehingga percobaan ulang tidak mengurangi stok dua kali.")
H2("2.3 Strategi Error Handling")
table([["Skenario", "Status", "Penanganan"],
       ["User tidak ditemukan", "404", "Tanpa retry; data cache user dihapus"],
       ["Produk tidak ditemukan", "404", "Diteruskan ke klien"],
       ["Stok tidak mencukupi", "409", "Order tidak dibuat"],
       ["Service tujuan mati", "503", "Retry, lalu fallback cache (khusus user)"],
       ["Service tujuan timeout", "504", "Retry, lalu fallback cache (khusus user)"],
       ["Error lain dari service tujuan", "502", "Dicatat dan dilaporkan sebagai bad gateway"]], [.34, .1, .56])
P("Retry dilakukan paling banyak 3 kali percobaan dengan jeda 200 ms dan 400 ms, hanya untuk gangguan sementara (koneksi gagal, timeout, atau status 502/503/504). Cache user berlaku 5 menit. Saat menampilkan produk, kegagalan User Service tidak menggagalkan respons: creator bernilai null dengan creatorSource \"unavailable\". Saat membuat produk tanpa cache, permintaan ditolak karena user tidak dapat divalidasi.")

# ---------- BAB III ----------
H1("BAB III<br/>IMPLEMENTASI")
UC = "product-service/src/user-client/user-client.service.ts"
PS = "product-service/src/products/products.service.ts"
H2("3.1 UserClientService dengan HttpService")
code(UC, "Pencarian user dan fallback cache", "@Injectable()", "  /** Dipakai health check")
code(UC, "Retry, log request/response, dan pemetaan error", "  private async getWithRetry")
H2("3.2 ProductService yang Memanggil User Service")
code(PS, "Pembuatan produk", "  async create(", "  async update(")
code(PS, "Validasi user dan pengambilan detail user", "  private async assertUserExists", "  private toResponse")
H2("3.3 Konfigurasi HttpModule")
code("product-service/src/user-client/user-client.module.ts", "HttpModule pada Product Service")
code("order-service/src/product-client/product-client.module.ts", "HttpModule pada Order Service")
H2("3.4 Error Handling pada Order Service")
PC = "order-service/src/product-client/product-client.service.ts"
code(PC, "try-catch, retry, dan pemetaan status", "  private async request")
code("order-service/src/orders/orders.service.ts", "Validasi stok dan pembuatan order", "  async create(", "  findAll()")
code(PS, "Pengurangan stok yang idempoten", "  // Tanpa await di antara", "  async remove(")
H2("3.5 Health Check")
code("product-service/src/health/health.controller.ts", "Health check dengan pemeriksaan User Service")
H2("3.6 Riwayat Commit Git")
git = subprocess.run(["git", "-C", str(ROOT), "log", "--date=format:%Y-%m-%d %H:%M", "--pretty=format:%h  %ad  %an%n         %s"],
                     capture_output=True, text=True, check=True).stdout
terminal("$ git log\n" + git, "Riwayat commit Git")

# ---------- BAB IV ----------
H1("BAB IV<br/>PENGUJIAN")
P("Pengujian dilakukan dengan menjalankan ketiga service pada satu mesin dan mengirim permintaan menggunakan curl. Unit test pada Product Service (6 test, termasuk 1 bawaan) dan Order Service (3 test) seluruhnya lulus.")
for title, name, text, caption in [
    ("4.1 Komunikasi Berhasil (User Valid)", "ok", "Produk dibuat setelah User Service memastikan user ID 1 ada.", "POST /products berhasil (201)"),
    (None, "ok_get", "Detail user disertakan saat produk ditampilkan.", "GET /products/1 dengan detail creator"),
    ("4.2 User Tidak Ditemukan (404)", "e404", "User ID 99 tidak ada.", "Error 404"),
    ("4.3 Service Down (503)", "e503", "User Service dimatikan dan cache masih kosong.", "Error 503"),
    (None, "degraded", "Produk tetap dapat ditampilkan tanpa detail user.", "Degradasi saat menampilkan produk"),
    ("4.4 Timeout (504)", "e504", "User Service diberi delay 8 detik. Tiga percobaan 5 detik ditambah jeda menghasilkan waktu sekitar 15,6 detik.", "Error 504"),
    ("4.5 Fallback Cache", "cache", "User Service mati, tetapi user ID 1 masih ada di cache.", "Produk dibuat memakai data cache"),
    ("4.6 Health Check", "health_up", "Kondisi saat User Service hidup.", "Health check normal (200)"),
    (None, "health_down", "Kondisi saat User Service mati.", "Health check degraded (503)"),
    ("4.7 Order Service", "order_ok", "Stok divalidasi, lalu dikurangi.", "Order berhasil (201)"),
    (None, "order_err", "Produk tidak ada dan stok kurang.", "Error 404 dan 409"),
    (None, "order_down", "Product Service dimatikan.", "Error 503 pada Order Service")]:
    if title: H2(title)
    P(text); evidence(name, caption)
H2("4.8 Log Komunikasi")
log("product-service", r"UserClientService.*(/users/99|User dengan|/users/1 \(percobaan 1|200 GET /users/1)", "Log Product Service: komunikasi normal dan 404", 6)
log("product-service", r"ECONNREFUSED GET|percobaan [23]/3|FALLBACK", "Log Product Service: retry dan fallback cache", 7)
log("product-service", r"ECONNABORTED|timeout", "Log Product Service: timeout", 10)
log("order-service", r"ProductClientService", "Log Order Service", 8)
log("user-service", r"\[HTTP\]", "Log User Service: request yang diterima", 8)

# ---------- BAB V ----------
H2("4.9 Perbandingan HTTP, gRPC, dan Kafka")
rows = [l.strip("|").split("|") for l in (ROOT / "docs/perbandingan-protokol.md").read_text(encoding="utf-8").split("\n")
        if l.startswith("|") and not l.startswith("|---")]
table([[c.strip() for c in r] for r in rows], [.22, .24, .27, .27])
P("HTTP dipilih karena validasi user dan stok membutuhkan jawaban langsung, mudah diuji, dan didukung HttpModule. gRPC layak dipertimbangkan bila trafik internal padat. Kafka cocok untuk kejadian setelah order dibuat, misalnya notifikasi dan analitik.")
H1("BAB V<br/>KESIMPULAN")
P("Komunikasi antar ketiga service berhasil diimplementasikan dengan HttpModule. Skenario user valid, user dan produk tidak ditemukan, stok kurang, service mati, dan timeout menghasilkan status HTTP sesuai rancangan. Retry dan cache membuat Product Service tetap dapat bekerja ketika User Service terganggu, dan health check memperlihatkan kondisi dependensi tersebut.")
P("Pengujian juga menunjukkan konsekuensi komunikasi sinkron: saat timeout, klien menunggu sekitar 15,6 detik karena tiga percobaan. Keterbatasan lain adalah data, cache, dan kunci idempotensi masih disimpan di memori sehingga hilang saat service dimulai ulang. Jika pengurangan stok berhasil tetapi responsnya tidak pernah diterima, order tidak tercatat sampai klien mengirim ulang dengan requestId yang sama. Pengembangan berikutnya dapat memakai database, circuit breaker, dan pola saga.")
H1("LAMPIRAN")
P(f"Link repository GitHub (public): {ID['repo']}")

def footer(c, d):
    if d.page > 1:
        c.setFont("Times-Roman", 10); c.drawCentredString(A4[0] / 2, 1.3 * cm, str(d.page))

SimpleDocTemplate(str(HERE / "Laporan_Praktikum_5.pdf"), pagesize=A4, leftMargin=2.5 * cm, rightMargin=2.5 * cm,
                  topMargin=2.2 * cm, bottomMargin=2.2 * cm, title="Laporan Praktikum - Komunikasi Antar Microservices"
                  ).build(story, onFirstPage=footer, onLaterPages=footer)
