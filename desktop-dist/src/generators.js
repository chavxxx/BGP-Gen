function prefixMatch(p, exact) {
  return exact ? `dst == ${p}` : `dst in ${p}`;
}
function mtRule(chain, p, action, opts, exact) {
  const statements = [];
  if (action === "import") {
    statements.push(`set bgp-local-pref ${opts.localPreference}`);
    if (opts.weight !== "") statements.push(`set bgp-weight ${opts.weight}`);
    if (opts.importMed !== "") statements.push(`set bgp-med ${opts.importMed}`);
    if (opts.importCommunity) statements.push(`append bgp-communities ${opts.importCommunity}`);
  } else {
    if (Number(opts.prependCount) > 0) statements.push(`set bgp-path-prepend ${opts.prependCount}`);
    if (opts.exportMed !== "") statements.push(`set bgp-med ${opts.exportMed}`);
    if (opts.exportCommunity) statements.push(`${opts.communityMode === "add" ? "append" : "set"} bgp-communities ${opts.exportCommunity}`);
  }
  statements.push("accept");
  return `add chain=${chain} rule="if (${prefixMatch(p, exact)}) { ${statements.join("; ")} }"`;
}
export function generateMikroTik(peer) {
  const inChain = `${peer.name}_IN`, outChain = `${peer.name}_OUT`;
  const fam = peer.family === "ipv4" ? "ip" : "ipv6";
  const lines = [
    "# MikroTik RouterOS v7 BGP configuration",
    "# Review existing names, syntax and release support before applying.",
    "/routing/filter/rule"
  ];
  peer.importPrefixes.forEach(p => lines.push(mtRule(inChain, p, "import", peer, true)));
  lines.push(`add chain=${inChain} rule="${peer.importDefault}"`);
  peer.exportPrefixes.forEach(p => lines.push(mtRule(outChain, p, "export", peer, true)));
  lines.push(`add chain=${outChain} rule="${peer.exportDefault}"`);
  lines.push("", "/routing/bgp/connection");
  const props = [
    `name="${peer.name}"`,
    `local.role=${peer.sessionType}`,
    `local.as=${peer.localAs}`,
    `remote.as=${peer.remoteAs}`,
    `local.address=${peer.localAddress}`,
    `remote.address=${peer.neighborAddress}`,
    `input.filter=${inChain}`,
    `output.filter-chain=${outChain}`,
    `keepalive-time=${peer.keepalive}s`,
    `hold-time=${peer.holdTime}s`
  ];
  if (peer.bfd === "yes") props.push("use-bfd=yes");
  if (peer.multihop === "yes") props.push("multihop=yes");
  if (peer.removePrivateAs === "yes") props.push("remove-private-as=yes");
  if (peer.sendCommunities === "yes") props.push("output.send-community=all");
  lines.push(`add ${props.join(" \\\n    ")}`);
  if (peer.family === "ipv6") lines.push("# REVIEW: Confirm IPv6 AFI/SAFI activation and RouterOS release-specific BGP connection family settings.");
  if (peer.nextHopSelf === "yes") lines.push("# REVIEW: Configure next-hop-self using the supported RouterOS v7 output nexthop property for this release.");
  if (peer.gracefulRestart === "yes") lines.push("# REVIEW: Confirm graceful-restart settings and peer capability for this RouterOS release.");
  if (peer.maxPrefixes) lines.push(`# REVIEW REQUIRED: configure the supported RouterOS ${fam} accepted-route limit / session protection for maximum ${peer.maxPrefixes}; behavior varies by release.`);
  if (peer.rpki !== "none") lines.push(`# RPKI REVIEW REQUIRED: ${peer.rpki}; configure a reachable validator and explicit route-filter validation-state rules.`);
  if (peer.asPathPolicy !== "none") lines.push(`# AS-PATH REVIEW REQUIRED: ${peer.asPathPolicy}; add a verified AS-path matcher before the default import action.`);
  if (peer.exportCommunity) lines.push("# Confirm the upstream community is accepted and has the intended provider-side meaning.");
  if (peer.bandwidthMbps) lines.push(`# Link capacity ${peer.bandwidthMbps} Mbps is metadata only; no weighted load sharing is configured.`);
  if (peer.notes) lines.push(`# Operator notes: ${peer.notes.replace(/\r?\n/g, " ")}`);
  return lines.join("\n");
}
export function generateJuniper(peer) {
  const inPolicy = `${peer.name}_IN_POLICY`, outPolicy = `${peer.name}_OUT_POLICY`;
  const inList = `${peer.name}_IN_PREFIXES`, outList = `${peer.name}_OUT_PREFIXES`;
  const family = peer.family === "ipv4" ? "inet" : "inet6";
  const lines = [
    "# Juniper JunOS set-style configuration",
    "# Apply in configuration mode; inspect existing policy names and term order.",
    `set routing-options autonomous-system ${peer.localAs}`,
    `set routing-options router-id ${peer.routerId}`
  ];
  peer.importPrefixes.forEach(p => lines.push(`set policy-options prefix-list ${inList} ${p}`));
  peer.exportPrefixes.forEach(p => lines.push(`set policy-options prefix-list ${outList} ${p}`));
  lines.push(`set policy-options policy-statement ${inPolicy} term ALLOW_PREFIXES from prefix-list ${inList}`);
  lines.push(`set policy-options policy-statement ${inPolicy} term ALLOW_PREFIXES then local-preference ${peer.localPreference}`);
  if (peer.importMed !== "") lines.push(`# Import MED ${peer.importMed}: verify whether this should be a match condition or a route attribute modification for your policy design.`);
  if (peer.importCommunity) {
    lines.push(`set policy-options community ${peer.name}_IMPORT_COMM members ${peer.importCommunity}`);
    lines.push(`set policy-options policy-statement ${inPolicy} term ALLOW_PREFIXES then community add ${peer.name}_IMPORT_COMM`);
  }
  lines.push(`set policy-options policy-statement ${inPolicy} term ALLOW_PREFIXES then accept`);
  lines.push(`set policy-options policy-statement ${inPolicy} term DEFAULT then ${peer.importDefault}`);
  lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES from prefix-list ${outList}`);
  if (Number(peer.prependCount) > 0) lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES then as-path-prepend "${Array(Number(peer.prependCount)).fill(peer.localAs).join(" ")}"`);
  if (peer.exportMed !== "") lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES then metric ${peer.exportMed}`);
  if (peer.exportCommunity) {
    lines.push(`set policy-options community ${peer.name}_EXPORT_COMM members ${peer.exportCommunity}`);
    lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES then community ${peer.communityMode === "add" ? "add" : "set"} ${peer.name}_EXPORT_COMM`);
  }
  lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES then accept`);
  lines.push(`set policy-options policy-statement ${outPolicy} term DEFAULT then ${peer.exportDefault}`);
  lines.push(`set protocols bgp group ${peer.name} type ${peer.sessionType === "ebgp" ? "external" : "internal"}`);
  lines.push(`set protocols bgp group ${peer.name} local-address ${peer.localAddress}`);
  if (peer.sessionType === "ebgp") lines.push(`set protocols bgp group ${peer.name} peer-as ${peer.remoteAs}`);
  lines.push(`set protocols bgp group ${peer.name} family ${family} unicast`);
  lines.push(`set protocols bgp group ${peer.name} neighbor ${peer.neighborAddress}`);
  lines.push(`set protocols bgp group ${peer.name} import ${inPolicy}`);
  lines.push(`set protocols bgp group ${peer.name} export ${outPolicy}`);
  lines.push(`set protocols bgp group ${peer.name} hold-time ${peer.holdTime}`);
  if (peer.bfd === "yes") {
    lines.push(`set protocols bgp group ${peer.name} bfd-liveness-detection minimum-interval ${peer.bfdInterval}`);
    lines.push(`set protocols bgp group ${peer.name} bfd-liveness-detection multiplier ${peer.bfdMultiplier}`);
  }
  if (peer.multihop === "yes") lines.push(`# REVIEW REQUIRED: configure eBGP multihop TTL and source-address behavior appropriate to this JunOS platform and topology.`);
  if (peer.nextHopSelf === "yes") lines.push(`set policy-options policy-statement ${outPolicy} term ALLOW_PREFIXES then next-hop self`);
  if (peer.removePrivateAs === "yes") lines.push(`set protocols bgp group ${peer.name} remove-private`);
  if (peer.gracefulRestart === "yes") lines.push("set protocols bgp graceful-restart");
  if (peer.maxPrefixes) lines.push(`# REVIEW REQUIRED: configure family ${family} prefix-limit maximum ${peer.maxPrefixes} and the chosen teardown/log action; syntax depends on JunOS release and platform.`);
  if (peer.rpki !== "none") lines.push(`# RPKI REVIEW REQUIRED: ${peer.rpki}; define validation database and policy terms for valid/invalid/not-found, then attach to import policy.`);
  if (peer.asPathPolicy !== "none") lines.push(`# AS-PATH REVIEW REQUIRED: ${peer.asPathPolicy}; define a tested as-path regex and policy term before DEFAULT.`);
  if (peer.bandwidthMbps) lines.push(`# Link capacity ${peer.bandwidthMbps} Mbps is metadata only; weighted multipath needs agreed link-bandwidth extended-community signaling and JunOS multipath configuration.`);
  if (peer.notes) lines.push(`# Operator notes: ${peer.notes.replace(/\r?\n/g, " ")}`);
  return lines.join("\n");
}
export function generatePeer(peer) {
  return peer.platform === "mikrotik" ? generateMikroTik(peer) : generateJuniper(peer);
}
