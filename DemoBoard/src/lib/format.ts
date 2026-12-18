/** DB 시각(Date 또는 ISO 문자열)을 한국 시간으로 표시 */
export function formatDate(value: Date | string, withTime = true) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(new Date(value));
}
