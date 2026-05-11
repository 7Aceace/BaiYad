import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export function splitEqually(total: number, count: number): number[] {
  const base = Math.floor(total / count)
  const remainder = total - base * count
  // remainder (max ₱1) goes to first participant (the payer/host)
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + remainder : base))
}
