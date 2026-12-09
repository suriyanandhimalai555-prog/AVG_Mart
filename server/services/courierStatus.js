// Turns the free-text status Shypfy/the courier returns into one of:
//   not_picked | picked | delivered | cancelled | unknown
//
// "picked" means the courier already has the parcel (picked up, in transit,
// out for delivery, RTO ...). From that moment the customer can no longer cancel.
//
// IMPORTANT: the exact wording comes from Shypfy. Every lookup is logged as
//   [courier] order=... raw="<status>" -> <class>
// Run a few test orders, look at those logs and add any wording that lands in
// "unknown" below. "unknown" is treated as "cannot cancel yet" (fail closed).
export const classifyCourierStatus = (raw) => {
  const s = String(raw ?? "")
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return "unknown";

  if (/cancel/.test(s)) return "cancelled";

  // parcel is with the courier / on its way (checked BEFORE "deliver")
  if (/out for delivery|undeliver|not deliver|delivery (failed|attempt)|\brto\b|return to origin|returned/.test(s)) {
    return "picked";
  }
  if (/deliver/.test(s)) return "delivered";

  // explicit "not yet picked" wording (checked BEFORE the generic "pick")
  if (
    /\b(not|yet to be|un) ?picked|pickup (pending|scheduled|requested|awaited|not done|failed)|pending (for )?pickup|awaiting (for )?pickup|ready (for|to) (pickup|ship|dispatch)|out for pick ?up/.test(
      s
    )
  ) {
    return "not_picked";
  }

  if (/pick|transit|dispatch|shipped|reached|arrived|\bhub\b|handed|handover|in scan|out scan|delayed|\blost\b|damaged/.test(s)) {
    return "picked";
  }

  if (/\b(new|created|booked|placed|confirmed|processing|preparing|pending|open|ready|assigned|unassigned|label|awb)\b/.test(s)) {
    return "not_picked";
  }

  return "unknown";
};