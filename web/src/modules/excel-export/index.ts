import type { FullRoutine } from "@routine-builder/shared";

export async function exportRoutineToExcel(routine: FullRoutine): Promise<void> {
  const { downloadRoutineExcel } = await import("./exportRoutineToExcel");
  await downloadRoutineExcel(routine);
}
