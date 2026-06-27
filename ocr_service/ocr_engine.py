import os
import re
import cv2
import numpy as np
from PIL import Image
from paddleocr import PaddleOCR
from pypdf import PdfReader

# Initialize PaddleOCR with Nepali ('ne') language support.
# PaddleOCR automatically handles English characters when 'ne' is loaded.
try:
    ocr = PaddleOCR(use_angle_cls=True, lang='ne', show_log=False)
except Exception as e:
    print(f"Error initializing PaddleOCR with lang='ne': {e}. Falling back to default 'en'.")
    ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)

# Devanagari numerals to Western digits mapping
NEPALI_NUMS = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
}

def normalize_text(text):
    """
    Normalizes text by converting Devanagari numerals to Western numerals.
    """
    if not text:
        return ""
    res = ""
    for char in text:
        if char in NEPALI_NUMS:
            res += NEPALI_NUMS[char]
        else:
            res += char
    return res

def clean_spacing(text):
    """
    Cleans up multiple spaces and standardizes spacing.
    """
    if not text:
        return ""
    return re.sub(r'\s+', ' ', text).strip()

def sort_ocr_results(boxes):
    """
    Sorts OCR bounding boxes row-by-row (top-to-bottom, then left-to-right).
    This reconstructs the text lines logically.
    """
    if not boxes:
        return []
    
    # Sort boxes by top Y coordinate
    sorted_boxes = sorted(boxes, key=lambda b: b[0][0][1])
    
    lines = []
    current_line = []
    current_y = None
    
    # Define vertical overlap tolerance (in pixels) to group text on the same line
    tolerance = 15 
    
    for box in sorted_boxes:
        bbox, (text, conf) = box
        y_top = bbox[0][1]
        y_bottom = bbox[2][1]
        y_center = (y_top + y_bottom) / 2
        
        if current_y is None:
            current_y = y_center
            current_line.append(box)
        elif abs(y_center - current_y) < tolerance:
            current_line.append(box)
        else:
            # Sort current line from left to right (X coordinate)
            current_line = sorted(current_line, key=lambda b: b[0][0][0])
            lines.append(current_line)
            current_line = [box]
            current_y = y_center
            
    if current_line:
        current_line = sorted(current_line, key=lambda b: b[0][0][0])
        lines.append(current_line)
        
    return lines

def extract_fields_from_text_list(text_list):
    """
    Extracts structured fields from the list of text lines.
    Fields: Name (NP/EN), NIN, Citizenship No, DOB (BS/AD), Gender, Address (NP/EN).
    """
    # Join text lines for global regex operations
    full_text = "\n".join(text_list)
    normalized_full_text = normalize_text(full_text)
    
    result = {
        "name_en": "",
        "name_ne": "",
        "nin": "",
        "citizenship_no": "",
        "dob_bs": "",
        "dob_ad": "",
        "gender": "",
        "address_ne": "",
        "address_en": "",
        "raw_text": full_text
    }
    
    # 1. National Identity Number (NIN)
    # NIN is exactly 10 digits on Nepali NID (e.g. 1234567890 or 123-456-789-0)
    nin_match = re.search(r'\b\d{10}\b', normalized_full_text.replace("-", "").replace(" ", ""))
    if nin_match:
        result["nin"] = nin_match.group(0)
    else:
        # Fallback to checking line-by-line for a 10-digit number
        for line in text_list:
            norm_line = normalize_text(line).replace("-", "").replace(" ", "")
            m = re.search(r'\b\d{10}\b', norm_line)
            if m:
                result["nin"] = m.group(0)
                break

    # 2. Citizenship Number
    # Format varies e.g. 12-34-56-7890, 12-01-78-12345, 1234/5678
    # Typically contains dashes or slashes, and is NOT the 10-digit NIN.
    citizenship_patterns = [
        r'\b\d{2,4}[-/]\d{2,4}[-/]\d{2,6}(?:[-/]\d{1,5})?\b', # e.g. 12-01-78-12345
        r'\b\d+[-/]\d+\b' # e.g. 1234/5678
    ]
    
    found_citiz = []
    for pattern in citizenship_patterns:
        matches = re.findall(pattern, normalized_full_text)
        for m in matches:
            clean_m = m.strip()
            # If the matched number matches the NIN or is part of it, ignore
            if clean_m.replace("-", "").replace("/", "") == result["nin"]:
                continue
            # If it's a date format (like 2045/05/12 or 1988/08/28), ignore
            if re.match(r'^(?:19|20|२०)\d{2}[-/]\d{2}[-/]\d{2}$', clean_m):
                continue
            found_citiz.append(clean_m)
            
    if found_citiz:
        result["citizenship_no"] = found_citiz[0]
    else:
        # Try finding relative to keywords "Citizenship" or "नागरिकता"
        for i, line in enumerate(text_list):
            norm_line = normalize_text(line)
            if "citizenship" in line.lower() or "नागरिकता" in line or "ना.प्र.प" in line:
                # Search in current line first
                matches = re.findall(r'\b\d+[-/]\d+(?:[-/]\d+)*\b', norm_line)
                if matches:
                    result["citizenship_no"] = matches[0]
                    break
                # Search in the next line
                if i + 1 < len(text_list):
                    next_line_norm = normalize_text(text_list[i+1])
                    matches = re.findall(r'\b\d+[-/]\d+(?:[-/]\d+)*\b', next_line_norm)
                    if matches:
                        result["citizenship_no"] = matches[0]
                        break

    # 3. Dates of Birth (BS and AD)
    # Search for date patterns: YYYY/MM/DD or YYYY-MM-DD
    # In Nepal, BS DOB starts with 20 (e.g. 2045/05/12), AD DOB starts with 19 or 20 (e.g. 1988/08/28).
    dob_matches = re.findall(r'\b(19\d{2}|20\d{2})[-/](0[1-9]|1[0-2]|०[१-९]|१[०-२]|\d{1,2})[-/](0[1-9]|[12]\d|3[01]|\d{1,2})\b', full_text)
    dates = []
    for match in dob_matches:
        # Reconstruct the matched date
        year = normalize_text(match[0])
        month = normalize_text(match[1]).zfill(2)
        day = normalize_text(match[2]).zfill(2)
        dates.append(f"{year}/{month}/{day}")
        
    for date in dates:
        year = int(date.split("/")[0])
        if 1900 <= year <= 2026: # Likely AD
            result["dob_ad"] = date
        elif 2000 <= year <= 2090: # Likely BS
            result["dob_bs"] = date

    # 4. Gender
    if re.search(r'\b(MALE|Male|M)\b', full_text) or "पुरुष" in full_text:
        result["gender"] = "Male"
    elif re.search(r'\b(FEMALE|Female|F)\b', full_text) or "महिला" in full_text:
        result["gender"] = "Female"

    # 5. Names (English and Nepali)
    # The English name is usually in ALL CAPS (length > 5).
    # The Nepali name is written in Devanagari script.
    english_name_pattern = r'\b[A-Z]{3,}(?:\s+[A-Z]{3,})+\b'
    names_en = re.findall(english_name_pattern, full_text)
    
    # Filter out common card keywords or static text from English names
    static_keywords = ["NATIONAL", "IDENTITY", "CARD", "NEPAL", "GOVERNMENT", "CITIZENSHIP", "NAME", "SURNAME", "ADDRESS", "GENDER", "SEX", "FATHER", "MOTHER", "SPOUSE", "BIRTH", "DATE"]
    valid_names_en = []
    for name in names_en:
        words = name.split()
        if any(w in static_keywords for w in words):
            continue
        valid_names_en.append(name)
        
    if valid_names_en:
        result["name_en"] = valid_names_en[0]
        
    # Extract Nepali Name: Look for text near "नाम" or "Name:"
    # Or find Devanagari lines that are not address lines and have 2 to 4 words.
    for i, line in enumerate(text_list):
        cleaned_line = clean_spacing(line)
        if "नाम" in cleaned_line:
            # e.g., "नाम: राम बहादुर थापा" or "नाम राम बहादुर थापा"
            parts = re.split(r'[:|;|\-|\s]', cleaned_line)
            # Remove "नाम" and select Devanagari words
            dev_words = [w for w in parts if re.match(r'^[\u0900-\u097F]+$', w) and w != "नाम"]
            if len(dev_words) >= 2:
                result["name_ne"] = " ".join(dev_words)
                break
            
            # If not found on the same line, look at the next line if it is pure Devanagari
            if i + 1 < len(text_list):
                next_line = clean_spacing(text_list[i+1])
                dev_words = [w for w in next_line.split() if re.match(r'^[\u0900-\u097F]+$', w)]
                # Check that it doesn't contain address keywords like प्रदेश or जिल्ला
                if len(dev_words) >= 2 and not any(kw in next_line for kw in ["प्रदेश", "जिल्ला", "ठेगाना"]):
                    result["name_ne"] = " ".join(dev_words)
                    break

    # 6. Address (English and Nepali)
    # Search for keywords "Address" or "ठेगाना" and combine subsequent text blocks
    address_ne_parts = []
    address_en_parts = []
    
    for i, line in enumerate(text_list):
        lower_line = line.lower()
        # Address in Nepali
        if "ठेगाना" in line or "ठेगाना:" in line:
            # Extract content from current line
            parts = re.split(r'[:|;|\-]', line)
            content = parts[-1].strip() if len(parts) > 1 else ""
            if content and content != "ठेगाना":
                address_ne_parts.append(content)
            # Check next lines for Devanagari address indicators (province, district, etc.)
            for offset in range(1, 3):
                if i + offset < len(text_list):
                    next_line = text_list[i + offset]
                    if any(kw in next_line for kw in ["प्रदेश", "जिल्ला", "नगरपालिका", "गाउँपालिका", "वडा"]):
                        address_ne_parts.append(next_line.strip())
                        
        # Address in English
        if "address" in lower_line or "address:" in lower_line:
            parts = re.split(r'[:|;|\-]', line, flags=re.IGNORECASE)
            content = parts[-1].strip() if len(parts) > 1 else ""
            if content and content.lower() != "address":
                address_en_parts.append(content)
            for offset in range(1, 3):
                if i + offset < len(text_list):
                    next_line = text_list[i + offset]
                    if any(kw in next_line.lower() for kw in ["province", "district", "municipality", "ward"]):
                        address_en_parts.append(next_line.strip())
                        
    # Join and clean addresses
    result["address_ne"] = clean_spacing(", ".join(address_ne_parts))
    result["address_en"] = clean_spacing(", ".join(address_en_parts))
    
    # Fallbacks if Address labels weren't explicitly matched:
    # Look for lines containing "प्रदेश" (Nepali Address) or "Province" (English Address)
    if not result["address_ne"]:
        ne_add_lines = []
        for line in text_list:
            if any(kw in line for kw in ["प्रदेश", "जिल्ला", "नगरपालिका", "गाउँपालिका"]):
                ne_add_lines.append(line.strip())
        if ne_add_lines:
            result["address_ne"] = clean_spacing(", ".join(ne_add_lines))
            
    if not result["address_en"]:
        en_add_lines = []
        for line in text_list:
            if any(kw in line.lower() for kw in ["province", "district", "municipality", "ward"]):
                # Exclude static headings
                if not any(kw in line.upper() for kw in ["NATIONAL ID", "GOVERNMENT OF NEPAL"]):
                    en_add_lines.append(line.strip())
        if en_add_lines:
            result["address_en"] = clean_spacing(", ".join(en_add_lines))

    return result

def run_ocr_on_image(image_path):
    """
    Executes PaddleOCR on the image and extracts text lines and structured fields.
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found at {image_path}")
        
    # Read image using OpenCV to verify it can be loaded
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image at {image_path}")
        
    # Execute PaddleOCR
    ocr_result = ocr.ocr(image_path, cls=True)
    
    if not ocr_result or not ocr_result[0]:
        return {
            "name_en": "", "name_ne": "", "nin": "", "citizenship_no": "",
            "dob_bs": "", "dob_ad": "", "gender": "", "address_ne": "", "address_en": "",
            "raw_text": ""
        }
        
    # Reconstruct text line-by-line
    lines = sort_ocr_results(ocr_result)
    
    # Extract line strings
    text_lines = []
    for line in lines:
        line_text = " ".join([box[1][0] for box in line])
        text_lines.append(line_text)
        
    # Parse structured fields
    return extract_fields_from_text_list(text_lines)

def run_ocr_on_pdf(pdf_path, temp_img_dir):
    """
    Processes PDF files. It first tries to extract text directly from the PDF.
    If no text is found, it renders PDF pages to images and runs PaddleOCR on them.
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF not found at {pdf_path}")
        
    # 1. Try direct text extraction first
    try:
        reader = PdfReader(pdf_path)
        pdf_text_lines = []
        for page in reader.pages:
            text = page.extract_text()
            if text:
                pdf_text_lines.extend(text.split("\n"))
        
        # If we successfully extracted some substantial text directly, parse it
        cleaned_lines = [line.strip() for line in pdf_text_lines if line.strip()]
        if len(cleaned_lines) > 3:
            return extract_fields_from_text_list(cleaned_lines)
    except Exception as e:
        print(f"Direct PDF text extraction failed or was empty: {e}. Falling back to OCR.")

    # 2. PDF rendering fallback (OCR of scanned pages)
    # Using pdf2image requires poppler installed. We can also try converting pdf to images using fitz (PyMuPDF) if available,
    # or fallback to warning the user if dependencies are missing.
    try:
        from pdf2image import convert_from_path
        os.makedirs(temp_img_dir, exist_ok=True)
        pages = convert_from_path(pdf_path, 300) # 300 DPI for high quality OCR
        
        combined_fields = {
            "name_en": "", "name_ne": "", "nin": "", "citizenship_no": "",
            "dob_bs": "", "dob_ad": "", "gender": "", "address_ne": "", "address_en": "",
            "raw_text": ""
        }
        
        for i, page in enumerate(pages):
            page_img_path = os.path.join(temp_img_dir, f"page_{i}.jpg")
            page.save(page_img_path, 'JPEG')
            fields = run_ocr_on_image(page_img_path)
            
            # Merge fields (keeping first non-empty value)
            for key in combined_fields:
                if not combined_fields[key] and fields.get(key):
                    combined_fields[key] = fields[key]
                elif key == "raw_text":
                    combined_fields[key] += "\n" + fields[key]
            
            # Clean up temp image
            try:
                os.remove(page_img_path)
            except:
                pass
                
        return combined_fields
        
    except Exception as e:
        print(f"PDF-to-Image OCR conversion failed: {e}")
        # Return empty structured fields
        return {
            "name_en": "", "name_ne": "", "nin": "", "citizenship_no": "",
            "dob_bs": "", "dob_ad": "", "gender": "", "address_ne": "", "address_en": "",
            "raw_text": f"Error during PDF processing: {e}"
        }
