import os
import shutil
import tempfile
import uvicorn
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ocr_engine import run_ocr_on_image, run_ocr_on_pdf

app = FastAPI(
    title="Bilingual Nepali NID OCR Service",
    description="Python FastAPI service with PaddleOCR for extracting fields from Nepali/English National ID Cards.",
    version="1.0.0"
)

# Enable CORS for communication from the Node backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class OCRResponse(BaseModel):
    name_en: str
    name_ne: str
    nin: str
    citizenship_no: str
    dob_bs: str
    dob_ad: str
    gender: str
    address_ne: str
    address_en: str
    raw_text: str

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.post("/ocr", response_model=OCRResponse)
async def process_ocr(file: UploadFile = File(...)):
    filename = file.filename
    ext = os.path.splitext(filename)[1].lower()
    
    if ext not in [".jpg", ".jpeg", ".png", ".pdf"]:
        raise HTTPException(status_code=400, detail="Only JPG, JPEG, PNG, and PDF files are supported.")
        
    # Save the uploaded file temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as temp_file:
        shutil.copyfileobj(file.file, temp_file)
        temp_file_path = temp_file.name
        
    try:
        if ext == ".pdf":
            # PDF file processing
            # We'll create a nested temp directory for rendering PDF pages if scanned
            with tempfile.TemporaryDirectory() as temp_img_dir:
                extracted_data = run_ocr_on_pdf(temp_file_path, temp_img_dir)
        else:
            # Image file processing
            extracted_data = run_ocr_on_image(temp_file_path)
            
        return extracted_data
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"OCR Processing failed: {str(e)}")
        
    finally:
        # Clean up the temp file
        if os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except:
                pass

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
