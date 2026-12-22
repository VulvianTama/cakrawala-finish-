import Docxtemplater from "docxtemplater";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import PizZip from "pizzip";
import { UploadFile } from "./s3.js";

/**
 * Merges variables into a DOCX template buffer using docxtemplater.
 *
 * @param {Buffer|Uint8Array} templateBuffer
 * @param {object} data - { school_name, group_name, office_name, office_address, leader_name, leader_nis, members: [{ no, full_name, nis_nip, class_name }], date_str, teacher_name, teacher_nip }
 * @returns {Buffer} Processed DOCX buffer
 */
export function populateDocxTemplate(templateBuffer, data) {
  const zip = new PizZip(templateBuffer);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
  });

  doc.render(data);
  return doc.getZip().generate({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
}

/**
 * Generates an official PKL request letter PDF with embedded signature/QR code.
 * Pure JavaScript, 0 native OS dependencies (keeps Docker image < 200MB, far below 650MB limit).
 *
 * @param {object} params
 * @param {object} params.group
 * @param {object} params.office
 * @param {object} params.teacher
 * @param {Array} params.members
 * @param {string} params.signature_type - 'canvas' | 'qr_code'
 * @param {string} params.signature_data - Base64 Data URI
 * @returns {Promise<{ pdfBuffer: Buffer, s3Key: string }>}
 */
export async function generateOfficialLetterPdf({
  group,
  office,
  teacher,
  members,
  signature_type,
  signature_data,
}) {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Size in points
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // 1. Header / Kop Surat
  page.drawText("PEMERINTAH DAERAH PROVINSI JAWA BARAT", {
    x: 120,
    y: height - 50,
    size: 11,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText("DINAS PENDIDIKAN - CABANG DINAS PENDIDIKAN WILAYAH VII", {
    x: 95,
    y: height - 65,
    size: 10,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText("SMK NEGERI CAKRAWALA TERPADU", {
    x: 160,
    y: height - 85,
    size: 16,
    font: fontBold,
    color: rgb(0, 0.3, 0.6),
  });
  page.drawText(
    "Jalan Pendidikan No. 45 Bandung - Telp: (022) 1234567 | info@cakrawala.sch.id",
    {
      x: 115,
      y: height - 100,
      size: 8,
      font: fontRegular,
      color: rgb(0.3, 0.3, 0.3),
    },
  );

  // Garis Kop Surat
  page.drawLine({
    start: { x: 50, y: height - 110 },
    end: { x: width - 50, y: height - 110 },
    thickness: 2,
    color: rgb(0, 0, 0),
  });
  page.drawLine({
    start: { x: 50, y: height - 113 },
    end: { x: width - 50, y: height - 113 },
    thickness: 0.5,
    color: rgb(0, 0, 0),
  });

  // 2. Info Surat
  const dateFormatted = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  page.drawText("Nomor   : 421.5/098/SMK-CKR/PKL/2026", {
    x: 50,
    y: height - 140,
    size: 10,
    font: fontRegular,
  });
  page.drawText("Lamp.   : 1 (satu) Berkas Daftar Siswa", {
    x: 50,
    y: height - 155,
    size: 10,
    font: fontRegular,
  });
  page.drawText("Perihal : Permohonan Izin Praktik Kerja Lapangan (PKL)", {
    x: 50,
    y: height - 170,
    size: 10,
    font: fontBold,
  });

  page.drawText(`Bandung, ${dateFormatted}`, {
    x: width - 200,
    y: height - 140,
    size: 10,
    font: fontRegular,
  });

  // 3. Tujuan Surat
  page.drawText("Kepada Yth.", {
    x: 50,
    y: height - 200,
    size: 10,
    font: fontRegular,
  });
  page.drawText(`Pimpinan / HRD ${office?.name || "Perusahaan Mitra"}`, {
    x: 50,
    y: height - 215,
    size: 10,
    font: fontBold,
  });
  page.drawText(`${office?.address || "Di Tempat"}`, {
    x: 50,
    y: height - 230,
    size: 10,
    font: fontRegular,
  });

  // 4. Paragraf Pembuka
  const introText =
    "Dengan hormat,\nDalam rangka meningkatkan kompetensi keahlian dan wawasan dunia industri peserta didik, bersama surat ini kami mengajukan permohonan pelaksanaan Praktik Kerja Lapangan (PKL) bagi peserta didik kami:";
  page.drawText(introText, {
    x: 50,
    y: height - 265,
    size: 10,
    font: fontRegular,
    lineHeight: 14,
    maxWidth: width - 100,
  });

  // 5. Tabel Siswa
  const tableTop = height - 310;
  page.drawRectangle({
    x: 50,
    y: tableTop - 18,
    width: width - 100,
    height: 20,
    color: rgb(0.9, 0.93, 0.98),
  });

  page.drawText("No", { x: 58, y: tableTop - 13, size: 9, font: fontBold });
  page.drawText("Nama Siswa", {
    x: 90,
    y: tableTop - 13,
    size: 9,
    font: fontBold,
  });
  page.drawText("NIS", { x: 300, y: tableTop - 13, size: 9, font: fontBold });
  page.drawText("Kelas / Jurusan", {
    x: 420,
    y: tableTop - 13,
    size: 9,
    font: fontBold,
  });

  let rowY = tableTop - 35;
  const studentList =
    members && members.length > 0
      ? members
      : [
          {
            full_name: "Siswa Perwakilan",
            nis_nip: "-",
            class_name: "XII RPL",
          },
        ];

  studentList.forEach((st, idx) => {
    page.drawText(String(idx + 1), {
      x: 60,
      y: rowY,
      size: 9,
      font: fontRegular,
    });
    page.drawText(st.full_name || "-", {
      x: 90,
      y: rowY,
      size: 9,
      font: fontRegular,
    });
    page.drawText(st.nis_nip || "-", {
      x: 300,
      y: rowY,
      size: 9,
      font: fontRegular,
    });
    page.drawText(st.class_name || "XII", {
      x: 420,
      y: rowY,
      size: 9,
      font: fontRegular,
    });

    // Border bawah per baris
    page.drawLine({
      start: { x: 50, y: rowY - 5 },
      end: { x: width - 50, y: rowY - 5 },
      thickness: 0.5,
      color: rgb(0.85, 0.85, 0.85),
    });
    rowY -= 22;
  });

  // 6. Paragraf Penutup
  const closingY = rowY - 20;
  const closingText =
    "Demikian surat permohonan ini kami sampaikan. Besar harapan kami agar permohonan ini dapat diterima dan dipertimbangkan. Atas perhatian dan kerjasamanya kami ucapkan terima kasih.";
  page.drawText(closingText, {
    x: 50,
    y: closingY,
    size: 10,
    font: fontRegular,
    lineHeight: 14,
    maxWidth: width - 100,
  });

  // 7. Area Tanda Tangan & QR / Canvas Digital
  const signBlockY = closingY - 70;
  page.drawText("Hormat kami,", {
    x: width - 220,
    y: signBlockY,
    size: 10,
    font: fontRegular,
  });
  page.drawText("Guru Pembimbing / Hubin SMK,", {
    x: width - 220,
    y: signBlockY - 14,
    size: 10,
    font: fontRegular,
  });

  // Embed Signature Image (Canvas PNG Base64 atau QR Code)
  if (signature_data) {
    try {
      const base64Clean = signature_data.replace(
        /^data:image\/\w+;base64,/,
        "",
      );
      const imageBytes = Buffer.from(base64Clean, "base64");

      let signatureImage;
      if (
        signature_data.includes("image/jpeg") ||
        signature_data.includes("image/jpg")
      ) {
        signatureImage = await pdfDoc.embedJpg(imageBytes);
      } else {
        signatureImage = await pdfDoc.embedPng(imageBytes);
      }

      const imgDims =
        signature_type === "qr_code"
          ? { width: 55, height: 55 }
          : { width: 110, height: 55 };

      page.drawImage(signatureImage, {
        x: width - 215,
        y: signBlockY - 75,
        width: imgDims.width,
        height: imgDims.height,
      });
    } catch (err) {
      console.warn("Failed to embed signature image in PDF:", err);
    }
  }

  const teacherName = teacher?.full_name || "Drs. H. Mulyana, M.Pd.";
  const teacherNip = teacher?.nis_nip
    ? `NIP. ${teacher.nis_nip}`
    : "NIP. 19780512 200501 1 004";
  page.drawText(teacherName, {
    x: width - 220,
    y: signBlockY - 95,
    size: 10,
    font: fontBold,
  });
  page.drawText(teacherNip, {
    x: width - 220,
    y: signBlockY - 108,
    size: 9,
    font: fontRegular,
  });

  // 8. Serialisasi ke PDF Buffer & Upload ke S3
  const pdfBytes = await pdfDoc.save();
  const pdfBuffer = Buffer.from(pdfBytes);
  const s3Key = `request_letters/${group.id}-permohonan-pkl.pdf`;

  await UploadFile(pdfBuffer, s3Key, {
    ext: ".pdf",
    original_name: `${group.name || "kelompok"}-surat-pengajuan.pdf`,
  });

  return { pdfBuffer, s3Key };
}
