export function todayVN(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}

export function currentMonth(): string {
  return todayVN().slice(0, 7);
}
