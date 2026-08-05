export const GOOGLE_ADS_ID = "AW-18362562520";
export const GOOGLE_ADS_PURCHASE_SEND_TO =
  `${GOOGLE_ADS_ID}/VYwECLyG6NkcENjv-bNE`;

export type GoogleTagCommand = (...args: unknown[]) => void;

export function sendGoogleAdsPurchase(
  gtag: GoogleTagCommand,
  purchase: {
    orderId: string;
    value: number;
  },
) {
  gtag("event", "conversion", {
    send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
    value: purchase.value,
    currency: "PLN",
    transaction_id: purchase.orderId,
  });
}
