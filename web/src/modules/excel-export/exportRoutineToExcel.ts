import ExcelJS from "exceljs";
import {
  EXERCISE_GROUP_LABELS,
  groupDayExercises,
} from "@routine-builder/shared";
import type { FullRoutine } from "@/modules/routines/types";

const COLORS = {
  navyDark: "FF1B365D",
  navyMedium: "FF2C5282",
  sectionBg: "FFE6EEF8",
  headerBg: "FFEDF2F7",
  blockBg: "FFFCE7E7",
  blockText: "FF991B1B",
  blockBorder: "FFDA251D",
  groupBg: "FFF1F5F9",
  white: "FFFFFFFF",
  zebraBg: "FFF8FAFC",
  borderLight: "FFCBD5E1",
  borderAccent: "FF2C5282",
  textDark: "FF0F172A",
  textMuted: "FF475569",
};

const COL_WIDTHS = [30, 20, 10, 14, 12, 12, 16, 32];
const LAST_COL = "H";
const TOTAL_COLS = 8;

function estimateRowHeight(
  texts: string[],
  widths: number[],
  minHeight = 22,
  lineHeight = 16
): number {
  let maxLines = 1;
  for (let i = 0; i < texts.length; i++) {
    const raw = (texts[i] ?? "").trim();
    if (!raw) continue;
    const colWidth = Math.max(widths[i] ?? 20, 8);
    const paragraphs = raw.split(/\r?\n/);
    let totalLines = 0;
    for (const p of paragraphs) {
      totalLines += Math.max(1, Math.ceil(p.length / Math.max(colWidth - 2, 6)));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  }
  return Math.max(minHeight, maxLines * lineHeight + 8);
}

function estimateMergedBlockHeight(text: string, minHeight = 36): number {
  const totalWidth = COL_WIDTHS.reduce((sum, w) => sum + w, 0) - 6;
  return estimateRowHeight([text], [totalWidth], minHeight, 16);
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.borderLight } },
  bottom: { style: "thin", color: { argb: COLORS.borderLight } },
  left: { style: "thin", color: { argb: COLORS.borderLight } },
  right: { style: "thin", color: { argb: COLORS.borderLight } },
};

export function buildRoutineWorkbook(routine: FullRoutine): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Rutinas Rugby Provin";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Rutina", {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: {
        left: 0.4,
        right: 0.4,
        top: 0.5,
        bottom: 0.5,
        header: 0.25,
        footer: 0.25,
      },
    },
  });

  sheet.columns = COL_WIDTHS.map((width) => ({ width }));

  // A. ENCABEZADO PRINCIPAL
  const titleRow = sheet.addRow([routine.name.toUpperCase()]);
  sheet.mergeCells(`A${titleRow.number}:${LAST_COL}${titleRow.number}`);
  titleRow.height = 34;
  const titleCell = titleRow.getCell(1);
  titleCell.font = {
    name: "Calibri",
    size: 16,
    bold: true,
    color: { argb: COLORS.white },
  };
  titleCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.navyDark },
  };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  const athleteDisplay =
    routine.assignedUser?.name || routine.clientName || "Sin asignar";

  const metaRow1 = sheet.addRow([
    "Deportista:",
    athleteDisplay,
    "",
    "Objetivo:",
    routine.goal || "—",
    "",
    "Fecha:",
    formatDate(routine.createdAt),
  ]);
  sheet.mergeCells(`B${metaRow1.number}:C${metaRow1.number}`);
  sheet.mergeCells(`E${metaRow1.number}:F${metaRow1.number}`);
  metaRow1.height = 24;

  [1, 4, 7].forEach((colIdx) => {
    const cell = metaRow1.getCell(colIdx);
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.navyDark },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.sectionBg },
    };
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  });

  [2, 5, 8].forEach((colIdx) => {
    const cell = metaRow1.getCell(colIdx);
    cell.font = {
      name: "Calibri",
      size: 10,
      color: { argb: COLORS.textDark },
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.white },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
      wrapText: true,
      indent: 1,
    };
  });

  for (let c = 1; c <= TOTAL_COLS; c++) metaRow1.getCell(c).border = THIN_BORDER;

  // B. ENTRADA EN CALOR
  sheet.addRow([]).height = 8;
  const warmupHeader = sheet.addRow(["ENTRADA EN CALOR"]);
  sheet.mergeCells(`A${warmupHeader.number}:${LAST_COL}${warmupHeader.number}`);
  warmupHeader.height = 24;
  warmupHeader.getCell(1).font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: COLORS.navyDark },
  };
  warmupHeader.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.sectionBg },
  };
  warmupHeader.getCell(1).alignment = {
    vertical: "middle",
    horizontal: "left",
    indent: 1,
  };
  for (let c = 1; c <= TOTAL_COLS; c++) warmupHeader.getCell(c).border = THIN_BORDER;

  const warmupText =
    routine.warmupNotes.trim() || "Sin indicaciones de entrada en calor.";
  const warmupBody = sheet.addRow([warmupText]);
  sheet.mergeCells(`A${warmupBody.number}:${LAST_COL}${warmupBody.number}`);
  warmupBody.height = estimateMergedBlockHeight(warmupText, 32);
  warmupBody.getCell(1).font = {
    name: "Calibri",
    size: 10,
    color: { argb: COLORS.textDark },
  };
  warmupBody.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.white },
  };
  warmupBody.getCell(1).alignment = {
    vertical: "top",
    horizontal: "left",
    wrapText: true,
    indent: 1,
  };
  for (let c = 1; c <= TOTAL_COLS; c++) warmupBody.getCell(c).border = THIN_BORDER;

  // C. ANOTACIONES GENERALES
  sheet.addRow([]).height = 8;
  const notesHeader = sheet.addRow(["ANOTACIONES GENERALES"]);
  sheet.mergeCells(`A${notesHeader.number}:${LAST_COL}${notesHeader.number}`);
  notesHeader.height = 24;
  notesHeader.getCell(1).font = {
    name: "Calibri",
    size: 11,
    bold: true,
    color: { argb: COLORS.navyDark },
  };
  notesHeader.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.sectionBg },
  };
  notesHeader.getCell(1).alignment = {
    vertical: "middle",
    horizontal: "left",
    indent: 1,
  };
  for (let c = 1; c <= TOTAL_COLS; c++) notesHeader.getCell(c).border = THIN_BORDER;

  const generalText =
    routine.generalNotes.trim() || "Sin anotaciones generales.";
  const notesBody = sheet.addRow([generalText]);
  sheet.mergeCells(`A${notesBody.number}:${LAST_COL}${notesBody.number}`);
  notesBody.height = estimateMergedBlockHeight(generalText, 32);
  notesBody.getCell(1).font = {
    name: "Calibri",
    size: 10,
    color: { argb: COLORS.textDark },
  };
  notesBody.getCell(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.white },
  };
  notesBody.getCell(1).alignment = {
    vertical: "top",
    horizontal: "left",
    wrapText: true,
    indent: 1,
  };
  for (let c = 1; c <= TOTAL_COLS; c++) notesBody.getCell(c).border = THIN_BORDER;

  // D. DÍAS DE ENTRENAMIENTO
  const TABLE_HEADERS = [
    "EJERCICIO",
    "OBJETIVO",
    "SERIES",
    "REPETICIONES",
    "DESCANSO",
    "PESO",
    "MODALIDAD",
    "OBSERVACIONES",
  ];

  routine.days.forEach((day, dayIndex) => {
    sheet.addRow([]).height = 12;

    const dayLabel = day.name.toUpperCase().startsWith("DÍA")
      ? day.name.toUpperCase()
      : `DÍA ${dayIndex + 1} — ${day.name.toUpperCase()}`;

    const dayRow = sheet.addRow([dayLabel]);
    sheet.mergeCells(`A${dayRow.number}:${LAST_COL}${dayRow.number}`);
    dayRow.height = 26;
    dayRow.getCell(1).font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: COLORS.white },
    };
    dayRow.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.navyMedium },
    };
    dayRow.getCell(1).alignment = {
      vertical: "middle",
      horizontal: "left",
      indent: 1,
    };

    const headerRow = sheet.addRow(TABLE_HEADERS);
    headerRow.height = 24;
    headerRow.eachCell((cell, colNumber) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: COLORS.navyDark },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COLORS.headerBg },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber >= 3 && colNumber <= 7 ? "center" : "left",
        wrapText: true,
      };
      cell.border = {
        ...THIN_BORDER,
        bottom: { style: "medium", color: { argb: COLORS.borderAccent } },
      };
    });

    if (day.exercises.length === 0) {
      const emptyRow = sheet.addRow(["Sin ejercicios cargados en este día"]);
      sheet.mergeCells(`A${emptyRow.number}:${LAST_COL}${emptyRow.number}`);
      emptyRow.height = 22;
      emptyRow.getCell(1).font = {
        name: "Calibri",
        size: 10,
        italic: true,
        color: { argb: COLORS.textMuted },
      };
      emptyRow.getCell(1).alignment = {
        vertical: "middle",
        horizontal: "left",
        indent: 1,
      };
      for (let c = 1; c <= TOTAL_COLS; c++) emptyRow.getCell(c).border = THIN_BORDER;
      return;
    }

    const blockSections = groupDayExercises(day.exercises);
    let visualRowIndex = 0;

    for (const section of blockSections) {
      if (section.blockLabel) {
        const blockRow = sheet.addRow([section.blockLabel.toUpperCase()]);
        sheet.mergeCells(`A${blockRow.number}:${LAST_COL}${blockRow.number}`);
        blockRow.height = 22;
        blockRow.getCell(1).font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: COLORS.blockText },
        };
        blockRow.getCell(1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.blockBg },
        };
        blockRow.getCell(1).alignment = {
          vertical: "middle",
          horizontal: "left",
          indent: 1,
        };
        for (let c = 1; c <= TOTAL_COLS; c++) {
          blockRow.getCell(c).border = {
            ...THIN_BORDER,
            top: { style: "thin", color: { argb: COLORS.blockBorder } },
            bottom: { style: "thin", color: { argb: COLORS.blockBorder } },
          };
        }
      }

      for (const cluster of section.groups) {
        const modalityLabel = cluster.groupType
          ? EXERCISE_GROUP_LABELS[cluster.groupType]
          : "";
        let firstClusterRow = 0;
        let lastClusterRow = 0;

        cluster.items.forEach((ex, clusterIdx) => {
          const combinedNotes = [ex.notes, ex.specialInstructions]
            .map((s) => s?.trim())
            .filter(Boolean)
            .join("\n");

          const values = [
            ex.exerciseNameSnapshot,
            ex.objective || "",
            ex.sets || "",
            ex.reps || "",
            ex.rest || "",
            ex.weight || "",
            clusterIdx === 0 ? modalityLabel : "",
            combinedNotes,
          ];

          const row = sheet.addRow(values);
          if (clusterIdx === 0) firstClusterRow = row.number;
          lastClusterRow = row.number;

          row.height = estimateRowHeight(values, COL_WIDTHS, 24, 15);
          const fillArgb =
            visualRowIndex % 2 === 1 ? COLORS.zebraBg : COLORS.white;
          visualRowIndex += 1;

          row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const isModalityCol = colNumber === 7;
            cell.font = {
              name: "Calibri",
              size: 10,
              bold: colNumber === 1 || (isModalityCol && Boolean(modalityLabel)),
              color: {
                argb:
                  isModalityCol && modalityLabel
                    ? COLORS.navyDark
                    : COLORS.textDark,
              },
            };
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: {
                argb:
                  isModalityCol && modalityLabel ? COLORS.groupBg : fillArgb,
              },
            };
            cell.alignment = {
              vertical: "middle",
              horizontal:
                colNumber >= 3 && colNumber <= 7 ? "center" : "left",
              wrapText: true,
            };
            cell.border = THIN_BORDER;
          });
        });

        if (
          cluster.items.length > 1 &&
          modalityLabel &&
          firstClusterRow > 0 &&
          lastClusterRow > firstClusterRow
        ) {
          sheet.mergeCells(`G${firstClusterRow}:G${lastClusterRow}`);
        }
      }
    }
  });

  return workbook;
}

export const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export interface ExcelFilePayload {
  filename: string;
  buffer: ArrayBuffer;
  mimeType: string;
}

export type FileDownloader = (file: ExcelFilePayload) => void;

export function formatRoutineExcelFilename(routineName: string): string {
  const safeName = routineName
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return `${safeName || "rutina"}.xlsx`;
}

export async function buildRoutineExcelFile(
  routine: FullRoutine
): Promise<ExcelFilePayload> {
  const workbook = buildRoutineWorkbook(routine);
  const rawBuffer = await workbook.xlsx.writeBuffer();
  const bytes = new Uint8Array(rawBuffer);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  );
  return {
    filename: formatRoutineExcelFilename(routine.name),
    buffer,
    mimeType: XLSX_MIME_TYPE,
  };
}

export function browserFileDownloader(file: ExcelFilePayload): void {
  const blob = new Blob([file.buffer], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadRoutineExcel(
  routine: FullRoutine,
  download: FileDownloader = browserFileDownloader
): Promise<void> {
  const payload = await buildRoutineExcelFile(routine);
  download(payload);
}
