export function isIPv4(s) {
  const p = s.split(".");
  return p.length === 4 && p.every(x => /^\d{1,3}$/.test(x) && Number(x) >= 0 && Number(x) <= 255);
}
export function isIPv6(s) {
  if (!s.includes(":") || !/^[0-9a-fA-F:]+$/.test(s)) return false;
  // Lightweight lexical validation; full IPv6 canonicalization is intentionally not claimed.
  return s.split(":").length <= 8 && s.split(":").every(x => x.length <= 4);
}
export function validPrefix(value, family) {
  const parts = value.trim().split("/");
  if (parts.length !== 2 || !/^\d+$/.test(parts[1])) return false;
  const max = family === "ipv4" ? 32 : 128;
  return Number(parts[1]) <= max && (family === "ipv4" ? isIPv4(parts[0]) : isIPv6(parts[0]));
}
export function validatePeer(peer) {
  const errors = [], warnings = [];
  const num = (v, max) => /^\d+$/.test(String(v)) && Number(v) >= 0 && Number(v) <= max;
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(peer.name)) errors.push("Peer name must use 1–40 letters, numbers, underscores or hyphens.");
  if (!num(peer.localAs, 4294967295) || Number(peer.localAs) < 1) errors.push("Local ASN must be between 1 and 4294967295.");
  if (!num(peer.remoteAs, 4294967295) || Number(peer.remoteAs) < 1) errors.push("Remote ASN must be between 1 and 4294967295.");
  if (peer.sessionType === "ibgp" && String(peer.localAs) !== String(peer.remoteAs)) errors.push("iBGP local and remote ASNs must match.");
  const ipCheck = peer.family === "ipv4" ? isIPv4 : isIPv6;
  if (!ipCheck(peer.localAddress)) errors.push("Local address is not valid for the selected address family.");
  if (!ipCheck(peer.neighborAddress)) errors.push("Neighbor address is not valid for the selected address family.");
  if (peer.localAddress === peer.neighborAddress) errors.push("Local and neighbor addresses must differ.");
  if (!isIPv4(peer.routerId)) errors.push("Router ID must be a valid IPv4 address.");
  if (!peer.importPrefixes.length) errors.push("At least one import prefix is required.");
  if (!peer.exportPrefixes.length) errors.push("At least one export prefix is required.");
  for (const [kind, prefixes] of [["Import", peer.importPrefixes], ["Export", peer.exportPrefixes]]) {
    for (const p of prefixes) if (!validPrefix(p, peer.family)) errors.push(`${kind} prefix is invalid: ${p}`);
  }
  if (!num(peer.localPreference, 4294967295)) errors.push("Local preference must be an integer from 0 to 4294967295.");
  if (peer.weight !== "" && !num(peer.weight, 65535)) errors.push("MikroTik weight must be between 0 and 65535.");
  for (const k of ["importMed", "exportMed", "maxPrefixes"]) if (peer[k] !== "" && !num(peer[k], 4294967295)) errors.push(`${k} must be a non-negative integer.`);
  if (!num(peer.keepalive, 65535) || Number(peer.keepalive) < 1) errors.push("Keepalive must be a positive integer.");
  if (!num(peer.holdTime, 65535) || Number(peer.holdTime) < 3 || Number(peer.holdTime) <= Number(peer.keepalive)) errors.push("Hold time must be at least 3 seconds and greater than keepalive in this template.");
  if (!num(peer.connectRetry, 65535) || Number(peer.connectRetry) < 1) errors.push("Connect retry must be positive.");
  if (peer.bfd === "yes" && (!num(peer.bfdInterval, 60000) || Number(peer.bfdInterval) < 50 || !num(peer.bfdMultiplier, 255) || Number(peer.bfdMultiplier) < 1)) errors.push("BFD interval/multiplier values are invalid.");
  for (const c of [peer.importCommunity, peer.exportCommunity]) if (c && !/^\d+:\d+$/.test(c)) errors.push(`Invalid standard community: ${c}. Use ASN:value.`);
  if (peer.exportDefault === "accept") warnings.push("Export default action is ACCEPT. This can unintentionally advertise routes not explicitly listed.");
  if (peer.importDefault === "accept") warnings.push("Import default action is ACCEPT. This can accept unexpected routes from the peer.");
  if (peer.exportPrefixes.some(p => p.startsWith("0.0.0.0/0") || p === "::/0")) warnings.push("Default route is in the export list. Confirm this is intentional and authorized.");
  if (peer.rpki !== "none") warnings.push("RPKI is an intent only: validator/cache and valid/invalid/not-found policy terms must be configured and verified separately.");
  if (peer.maxPrefixes) warnings.push("Maximum-prefix behavior is emitted as a review marker unless exact platform/release semantics are confirmed.");
  if (peer.bandwidthMbps) warnings.push("Link capacity is informational. It does not automatically enable weighted ECMP or bandwidth steering.");
  if (peer.sessionType === "ebgp" && peer.multihop === "yes") warnings.push("Confirm multihop TTL and source-address reachability with the upstream.");
  if (peer.role !== "custom") warnings.push(`Role is "${peer.role}". Set local preference consistently across all peers to implement primary/secondary/backup behavior.`);
  return {errors, warnings};
}
