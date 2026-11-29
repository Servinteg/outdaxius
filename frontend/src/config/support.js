// frontend/src/config/support.js
// Voluntary-contribution links shown in the promotion banner and after creating content.
// Leave the list empty to hide every contribution prompt. Each entry is one button, e.g.
//   { label: "USD 5", url: "https://paypal.me/YOUR_USER/5USD" },
//   { label: "CLP 5.000", url: "https://link.mercadopago.cl/YOUR_LINK" },
export const SUPPORT_OPTIONS = [
  { label: "CLP 1.500", url: "https://mpago.la/1FfMrWL" },
];

// After the first creation, ask again at most this often.
export const SUPPORT_NUDGE_INTERVAL_DAYS = 30;
