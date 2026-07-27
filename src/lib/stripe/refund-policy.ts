export function isFullyRefunded(
  chargeAmountMinor: number,
  refundedAmountMinor: number,
) {
  return (
    Number.isInteger(chargeAmountMinor) &&
    Number.isInteger(refundedAmountMinor) &&
    chargeAmountMinor > 0 &&
    refundedAmountMinor >= chargeAmountMinor
  );
}

export function toStoredCurrencyAmount(amountMinor: number) {
  if (!Number.isFinite(amountMinor) || amountMinor <= 0) return 0;
  return Math.round(amountMinor / 100);
}

export function getRevocableProductIds(
  purchasedProductIds: string[],
  activeProductIds: string[],
) {
  const active = new Set(activeProductIds);
  return [...new Set(purchasedProductIds)].filter(
    (productId) => productId.length > 0 && !active.has(productId),
  );
}
