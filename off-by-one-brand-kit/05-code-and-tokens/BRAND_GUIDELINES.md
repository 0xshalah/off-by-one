# Off by One: Brand Asset Kit & Guidelines

## 1. Struktur Paket
- `01-svg-vectors/` : True mathematical vector SVGs (kurva lingkaran presisi & tipografi ter-outline penuh, tanpa dependensi font).
- `02-png-transparent-hq/` : PNG RGBA transparan resolusi tinggi (2048px ikon, 3200px lockup horizontal, 2400px navbar, 2048px stacked).
- `03-favicons-pwa/` : Paket siap salin ke `/public` (`favicon.ico`, `favicon.svg` adaptif dark/light, `apple-touch-icon.png`, `site.webmanifest`).
- `04-social-and-brand-sheet/` : `og-image-1200x630.png`, lembar identitas master (2720x1530), preview hero dark obsidian, diagram geometri, dan contact sheet.
- `05-code-and-tokens/` : Komponen React/TypeScript `OffByOneLogo.tsx` (dengan interaksi hover +-1 offset & mode `ringing`), CSS tokens, JSON tokens, dan snippet Tailwind.

## 2. Sistem Warna & Kontras (WCAG 2.2 AA)
| Token | HEX | Pemakaian |
|---|---|---|
| Deep Coastal Obsidian | `#111417` | Latar hero utama, tinta logo mode terang |
| Warm Archival Paper | `#EFECE6` | Teks & logo utama di latar gelap, latar lembar arsip |
| Slate Steel | `#55616D` | Metadata teknis, transkrip, label sekunder |
| Landline Terracotta | `#C85A32` | Kotak sinyal +-1 off-by-one, garis status `LINE: ACTIVE` |
| Terracotta Button AA | `#B24822` | Warna tombol solid dengan teks putih (kontras > 5:1) |
| Architectural Grey | `#D6D1C7` | Garis grid 1px di latar kertas |

## 3. Aturan Pemakaian & Anti-AI-Slop
- **Sudut Persegi Tegas:** Jangan memakai kapsul penuh pada tombol, badge, atau indikator status. Gunakan sudut tajam `0px` sampai `4px` dan strip aksen vertikal.
- **Navbar Landing Page:** Gunakan `<OffByOneLogo variant="compact" theme="dark" size={30} />` (tanpa subjudul di navbar agar tetap lapang). Aktifkan prop `ringing={true}` saat panggilan masuk atau callback browser berdering.
- **Kepatuhan Premis PRD:** Pastikan copy hero tetap setia pada premis Mira Halvorsen (41, archivist) yang menelepon dari telepon rumah dapur mendiang ayahnya, bukan narasi rumah terbakar atau klise detektif noir. Sertakan pemberitahuan *AI voice experience / live transcript only / no audio stored* sebelum panggilan dimulai.
