/** SQLite의 UTC 문자열("YYYY-MM-DD HH:MM:SS")을 한국 시간으로 표시 */
export function formatDate(utc: string, withTime = true) {
  const d = new Date(utc.replace(" ", "T") + "Z");
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(d);
}
