# PDF annotate and visual stamps

Open a PDF in Documents to highlight, add notes or ink, fill forms when the file has fillable fields, and place a **visual stamp**. The original PDF bytes stay in the project; **Apply to PDF** writes a working copy. When the project is protected, PDF bytes stay encrypted with it — nothing is written as an unprotected copy.

![Documents PDF annotate tools with preview and visual stamp disclaimer](images/doc-pdf-annotate.png)

## Use it

1. Open **View › Documents** (or the page pill / Ctrl K › **Documents**).
2. Choose **New PDF** (also Ctrl K › **New PDF document**) for a blank page, or open an existing PDF document in the list.
3. Use **Highlight**, **Note**, **Ink**, or **Visual stamp** on the toolbar. Marks appear in the side list; the preview shows the current working PDF.
4. If the PDF has fillable form fields, edit them under **Form fill** and choose **Save field**. If it has none, Documents says form fill is not available — it never invents fake fields.
5. Choose **Apply to PDF** to bake marks, form values and stamps into the working copy. The original is preserved so you can keep a clean source.

## Visual stamp (not a legal signature)

The **Visual stamp** control and its on-screen note say: *Visual stamp only — not a legal electronic signature or certificate.* There is no certificate authority, PKI or cryptographic signing in this cut.

## Shortcuts

- Ctrl K → **New PDF document**
- Ctrl K → **Documents** (open the workspace)

## Limits

- Cryptographic / PKI digital signatures stay deferred until a licence-clean path exists without purchase.
- Full page-raster editing tools and a production PDF editor stack remain behind G-DOCS if the viewer is replaced later.
- Blank new PDFs have no form fields; form fill appears only when the opened PDF already has AcroForm fields.

## Evidence

Harness `planning/app/checks/doc-pdf-annotate-save.mjs` (shot `doc-pdf-annotate.png`).
