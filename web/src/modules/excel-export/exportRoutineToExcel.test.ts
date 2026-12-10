import { describe, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";
import {
  buildRoutineExcelFile,
  buildRoutineWorkbook,
  downloadRoutineExcel,
  formatRoutineExcelFilename,
  XLSX_MIME_TYPE,
} from "./exportRoutineToExcel";
import type { FullRoutine } from "@/modules/routines/types";

const sampleRoutine: FullRoutine = {
  id: "r-1",
  coachId: "c-1",
  assignedUserId: "u-1",
  assignedUser: { id: "u-1", name: "Mateo Gómez", email: "mateo@club.com" },
  name: "Pretemporada Fuerza",
  clientName: "Mateo Gómez",
  goal: "Fuerza máxima y potencia",
  warmupNotes: "10 min bici suave\nMovilidad de cadera y hombros",
  generalNotes: "Respetar descansos completos.",
  isTemplate: false,
  createdAt: "2026-12-10T12:00:00.000Z",
  updatedAt: "2026-12-10T12:00:00.000Z",
  days: [
    {
      id: "d-1",
      routineId: "r-1",
      name: "Tren superior",
      position: 0,
      exercises: [
        {
          id: "e-1",
          routineDayId: "d-1",
          exerciseId: "ex-1",
          exerciseNameSnapshot: "Press de banca con barra",
          objective: "Fuerza",
          sets: "4",
          reps: "6",
          rest: "120s",
          weight: "80 kg",
          notes: "Controlar excéntrica 2s",
          specialInstructions: "Pausa en el pecho",
          position: 0,
        },
      ],
    },
  ],
};

describe("Excel exporter module", () => {
  it("generates a valid editable .xlsx buffer with all sections and real cells", async () => {
    const wb = buildRoutineWorkbook(sampleRoutine);
    const buffer = await wb.xlsx.writeBuffer();
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const parsed = new ExcelJS.Workbook();
    await parsed.xlsx.load(buffer);
    const sheet = parsed.getWorksheet("Rutina");
    expect(sheet).toBeDefined();
    expect(sheet!.pageSetup.orientation).toBe("landscape");
    expect(sheet!.pageSetup.fitToWidth).toBe(1);

    const allValues: string[] = [];
    sheet!.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value) allValues.push(String(cell.value));
      });
    });

    expect(allValues).toContain("PRETEMPORADA FUERZA");
    expect(allValues).toContain("Mateo Gómez");
    expect(allValues).toContain("ENTRADA EN CALOR");
    expect(allValues).toContain("ANOTACIONES GENERALES");
    expect(allValues).toContain("DÍA 1 — TREN SUPERIOR");
    expect(allValues).toContain("Press de banca con barra");
    expect(allValues).toContain(
      "Controlar excéntrica 2s\nPausa en el pecho"
    );
  });

  it("sanitizes filenames preserving Spanish letters and falling back on empty names", () => {
    expect(formatRoutineExcelFilename("Pretemporada Ñandú / Día #1")).toBe(
      "pretemporada-ñandú-día-1.xlsx"
    );
    expect(formatRoutineExcelFilename("   !!!   ")).toBe("rutina.xlsx");
  });

  it("handles empty days, missing notes, and delivers payload through the download seam", async () => {
    const minimalRoutine: FullRoutine = {
      ...sampleRoutine,
      name: "Ciclo Básico",
      clientName: "",
      assignedUserId: null,
      assignedUser: null,
      warmupNotes: "",
      generalNotes: "",
      days: [
        {
          id: "d-empty",
          routineId: "r-1",
          name: "Movilidad",
          position: 0,
          exercises: [],
        },
      ],
    };

    const file = await buildRoutineExcelFile(minimalRoutine);
    expect(file.filename).toBe("ciclo-básico.xlsx");
    expect(file.mimeType).toBe(XLSX_MIME_TYPE);
    expect(file.buffer.byteLength).toBeGreaterThan(2000);

    const downloadSpy = vi.fn();
    await downloadRoutineExcel(minimalRoutine, downloadSpy);
    expect(downloadSpy).toHaveBeenCalledTimes(1);
    expect(downloadSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "ciclo-básico.xlsx",
        mimeType: XLSX_MIME_TYPE,
      })
    );
  });
});
