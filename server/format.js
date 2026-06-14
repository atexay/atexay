const csvEscapePattern = /[",\n\r;]/;

export function toCsvValue(value) {
  if (value === null || value === undefined) {
    return '';
  }

  const text = String(value);
  if (!csvEscapePattern.test(text)) {
    return text;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function rowsToCsv(headers, rows) {
  const headerLine = headers.map((header) => toCsvValue(header.label)).join(';');
  const body = rows.map((row) =>
    headers.map((header) => toCsvValue(row[header.key])).join(';')
  );

  return [headerLine, ...body].join('\n');
}
