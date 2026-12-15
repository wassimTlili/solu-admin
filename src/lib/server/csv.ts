import "server-only";

/** One CSV cell: quoted when it holds a comma, quote or line break. */
const cell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * A CSV download that Excel opens with Arabic and accents intact (UTF-8 with a byte-order mark).
 */
export function csvResponse(fileName: string, header: string[], rows: unknown[][]): Response {
  const body = `\uFEFF${[header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "no-store",
    },
  });
}
