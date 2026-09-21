import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Data de hoje (ou de um Date qualquer) no fuso LOCAL, em formato ISO yyyy-mm-dd.
 * Substitui `new Date().toISOString().split("T")[0]`, que usa UTC e, no Brasil,
 * entre 21h e meia-noite devolve a data do dia seguinte.
 */
export function toLocalISODate(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
