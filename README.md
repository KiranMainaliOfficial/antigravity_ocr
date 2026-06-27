# Bilingual Nepali NID OCR & Excel Exporter

This is a complete MERN + Python FastAPI web application for extracting fields from bilingual Nepali National Identity Card (NID) images and PDF files using **PaddleOCR**, validating the data side-by-side, and exporting it to structured Excel forms.

## Features
- **FastAPI PaddleOCR Microservice:** High-performance Python backend that keeps OCR models in memory for sub-second processing.
- **Bilingual Field Parsing:** Custom regex and normalization logic for Devanagari numerals, English/Nepali names, DOBs (BS/AD formats), Citizenship Numbers, NIN, and Addresses.
- **Staged Batch Uploads:** Drag-and-drop or select multiple image/PDF files to process in batches.
- **Split-Screen Verification Panel:** Side-by-side verification interface where users can inspect documents and correct OCR fields directly before approval.
- **Premium Design Aesthetics:** Sleek dark-mode theme, glassmorphism cards, micro-animations, and visual indicators.
- **Excel Export:** Automated generation of a professional, styled Excel sheet using `exceljs` with custom widths, zebra striping, and alignment.

---

## Prerequisites
Ensure the following tools are installed and configured:
1. **Node.js:** v18.0.0 or higher
2. **MongoDB:** Make sure MongoDB service is running locally on port `27017`
3. **Python:** 3.13 (or 3.10–3.12)
4. **Poppler (Optional):** Required for converting scanned PDFs into images for OCR. (If not installed, direct text extraction from search-enabled PDFs still works).

---

## Folder Structure
```
antigravity_ocr/
├── backend/                  # Express.js server (Port 5000)
├── frontend/                 # Vite + React UI (Port 5173)
├── ocr_service/              # Python FastAPI + PaddleOCR (Port 8000)
└── README.md                 # Setup Instructions
```

---

## Getting Started

### 1. Run the Python OCR Service
Inside the `ocr_service/` folder:
- Open a command line terminal.
- Run the setup/runner batch file:
  ```bash
  run.bat
  ```
  *(This automatically activates the virtual environment and starts the FastAPI service on `http://127.0.0.1:8000`)*

### 2. Run the Express Backend Service
Inside the `backend/` folder:
- Open a command line terminal.
- Make sure dependencies are installed:
  ```bash
  npm install
  ```
- Start the server in development mode:
  ```bash
  npm run dev
  ```
  *(Runs on `http://localhost:5000`)*

### 3. Run the React Frontend
Inside the `frontend/` folder:
- Open a command line terminal.
- Make sure dependencies are installed:
  ```bash
  npm install
  ```
- Start the development server:
  ```bash
  npm run dev
  ```
  *(Runs on `http://localhost:5173`)*

---

## How to Use
1. Open your browser and navigate to the React frontend at `http://localhost:5173`.
2. Drag and drop or select one or more NID card files (images/PDFs) into the **Staging Area** on the left.
3. Click **Run PaddleOCR Batch**.
4. The system will upload files, queue them, and start processing. You can see their loading/completed statuses in real-time.
5. In the **Processed Records** table, click the **Eye icon** to review the fields.
6. The **Split-Screen Panel** opens. Compare the original document on the left with the editable form on the right. Correct any OCR mistakes, select the Gender, and click **Approve & Save**.
7. Once verified, click **Export to Excel** in the top right to download your styled spreadsheet.
