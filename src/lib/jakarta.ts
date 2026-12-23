export function jakartaDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(date);
}

export function ticketNumberValue(number: string): number {
  const n = parseInt(number.replace(/\D/g, ""), 10);
  return Number.isNaN(n) ? 0 : n;
}

export function formatTicketNumber(seq: number): string {
  return `A-${String(seq).padStart(3, "0")}`;
}

export function nextTicketNumber(existingNumbers: string[]): string {
  const max = existingNumbers.reduce((acc, n) => Math.max(acc, ticketNumberValue(n)), 0);
  return formatTicketNumber(max + 1);
}
