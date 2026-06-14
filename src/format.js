export function formatAmount(productOrOperation) {
  const accountingType = productOrOperation.accountingType;
  const unit = productOrOperation.unit || '';

  if (accountingType === 'piece') {
    const value = productOrOperation.stockUnits ?? productOrOperation.quantityUnits ?? 0;
    return `${value} ${unit}`.trim();
  }

  const grams = productOrOperation.stockGrams ?? productOrOperation.quantityGrams ?? 0;
  return `${(grams / 1000).toFixed(3)} ${unit || 'кг'}`;
}

export function formatOperationAmount(operation) {
  const sign = operation.deltaGrams > 0 || operation.deltaUnits > 0 ? '+' : '';
  if (operation.quantityUnits !== null && operation.quantityUnits !== undefined) {
    return `${sign}${operation.deltaUnits ?? operation.quantityUnits} ${operation.unit}`;
  }
  const grams = operation.deltaGrams ?? operation.quantityGrams ?? 0;
  return `${sign}${(grams / 1000).toFixed(3)} ${operation.unit || 'кг'}`;
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value.replace(' ', 'T')));
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function nextMonthIso() {
  const date = new Date();
  date.setMonth(date.getMonth() + 1);
  return date.toISOString().slice(0, 10);
}
