const ExcelJS = require('exceljs');
const Record = require('../models/Record');

exports.exportToExcel = async (req, res, next) => {
  try {
    const { batchId, onlyApproved } = req.query;
    
    const filter = {};
    if (batchId) {
      filter.batchId = batchId;
    }
    if (onlyApproved === 'true') {
      filter.approved = true;
    }

    const records = await Record.find(filter).sort({ createdAt: -1 });

    // Create a new Workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Bilingual NID OCR Exporter';
    workbook.lastModifiedBy = 'Bilingual NID OCR Exporter';
    workbook.created = new Date();
    
    const worksheet = workbook.addWorksheet('NID Extracted Records');

    // Define Columns
    worksheet.columns = [
      { header: 'S.No.', key: 'sno', width: 8 },
      { header: 'Original File', key: 'originalName', width: 25 },
      { header: 'Name (English)', key: 'nameEn', width: 25 },
      { header: 'Name (Nepali)', key: 'nameNe', width: 25 },
      { header: 'National ID (NIN)', key: 'nin', width: 18 },
      { header: 'Citizenship No.', key: 'citizenshipNo', width: 18 },
      { header: 'D.O.B (BS)', key: 'dobBs', width: 15 },
      { header: 'D.O.B (AD)', key: 'dobAd', width: 15 },
      { header: 'Gender', key: 'gender', width: 12 },
      { header: 'Address (English)', key: 'addressEn', width: 35 },
      { header: 'Address (Nepali)', key: 'addressNe', width: 35 },
      { header: 'Approved', key: 'approved', width: 12 }
    ];

    // Format header row (Row 1)
    const headerRow = worksheet.getRow(1);
    headerRow.height = 25;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1F3A52' } // Dark premium slate blue
      };
      cell.font = {
        bold: true,
        color: { argb: 'FFFFFFFF' },
        size: 11,
        name: 'Segoe UI'
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: true
      };
    });

    // Populate data
    records.forEach((record, index) => {
      const row = worksheet.addRow({
        sno: index + 1,
        originalName: record.originalName,
        nameEn: record.nameEn || '-',
        nameNe: record.nameNe || '-',
        nin: record.nin || '-',
        citizenshipNo: record.citizenshipNo || '-',
        dobBs: record.dobBs || '-',
        dobAd: record.dobAd || '-',
        gender: record.gender || '-',
        addressEn: record.addressEn || '-',
        addressNe: record.addressNe || '-',
        approved: record.approved ? 'Yes' : 'No'
      });

      row.height = 22;

      // Styling details cells
      row.eachCell((cell, colNumber) => {
        cell.font = {
          size: 10,
          name: 'Segoe UI'
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: colNumber === 1 || colNumber === 5 || colNumber === 6 || colNumber === 7 || colNumber === 8 || colNumber === 9 || colNumber === 12 
            ? 'center' 
            : 'left',
          wrapText: true
        };
        
        // Approved highlight
        if (colNumber === 12) {
          cell.font = {
            bold: true,
            color: { argb: cell.value === 'Yes' ? 'FF1E8449' : 'FFC0392B' }
          };
        }

        // Alternating row styling (zebra)
        if (index % 2 === 1) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF5F8FA' }
          };
        }

        // Add subtle borders
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFEAECEE' } },
          bottom: { style: 'thin', color: { argb: 'FFEAECEE' } },
          left: { style: 'thin', color: { argb: 'FFEAECEE' } },
          right: { style: 'thin', color: { argb: 'FFEAECEE' } }
        };
      });
    });

    // Generate sheet name with date
    const dateStr = new Date().toISOString().slice(0,10).replace(/-/g, "");
    const filename = `NID_OCR_Data_${dateStr}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=${filename}`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};
