/** Keep the displayed total consistent with Stripe's per-unit rounding in grosze. */
export function checkoutAmounts(
  lines: { price: number; quantity: number }[],
  percentOff = 0,
  giftMinor = 0,
) {
  const percent = Math.min(100, Math.max(0, percentOff));
  let subtotalMinor = 0;
  let discountedMinor = 0;
  for (const line of lines) {
    const unit = Math.round(line.price * 100);
    subtotalMinor += unit * line.quantity;
    discountedMinor += Math.max(0, Math.round(unit * (1 - percent / 100))) * line.quantity;
  }
  const giftAppliedMinor = Math.min(Math.max(0, Math.round(giftMinor)), discountedMinor);
  return {
    subtotal: subtotalMinor / 100,
    discount: (subtotalMinor - discountedMinor) / 100,
    afterPromo: discountedMinor / 100,
    giftApplied: giftAppliedMinor / 100,
    total: (discountedMinor - giftAppliedMinor) / 100,
  };
}

export function isCheckoutSettled(session: {
  payment_status: string;
  status: string | null;
  amount_total: number | null;
}) {
  return session.payment_status === "paid" || (
    session.payment_status === "no_payment_required" &&
    session.status === "complete" && session.amount_total === 0
  );
}
