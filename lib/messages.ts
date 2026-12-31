export function signInMessage(wallet: string, nonce: string, issuedAt: string) {
  return [
    "Call Receipts wants you to sign in.",
    "",
    `Wallet: ${wallet}`,
    `Nonce: ${nonce}`,
    `Issued at: ${issuedAt}`,
    "",
    "This signature does not send a transaction or spend funds.",
  ].join("\n");
}

export function callMessage(input: {
  wallet: string;
  mint: string;
  note: string;
  postedAt: string;
}) {
  return [
    "Call Receipts",
    "I am posting a permanent call.",
    "",
    `Wallet: ${input.wallet}`,
    `Token: ${input.mint}`,
    `Note: ${input.note || "(none)"}`,
    `Posted at: ${input.postedAt}`,
    "",
    "This call cannot be edited or deleted.",
  ].join("\n");
}
