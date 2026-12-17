# QA checklist

This build has not been executed against physical routers. Treat the following as required release tests.

## Functional
- [ ] Add, switch, rename and delete peers
- [ ] Save and restore local project
- [ ] Export and re-import JSON
- [ ] Generate one peer and all peers
- [ ] Copy and download output
- [ ] Install PWA and verify offline reload
- [ ] Confirm no external network requests

## Validation
- [ ] Reject invalid ASNs and malformed CIDR prefixes
- [ ] Reject IPv4/IPv6 family mismatch
- [ ] Reject invalid timers and BFD values
- [ ] Warn on export default accept
- [ ] Warn when RPKI or maximum-prefix requires manual platform configuration
- [ ] Verify that no invalid peer is emitted in bulk output

## Vendor lab tests
- [ ] RouterOS v7 exact release: import filter syntax and route attributes
- [ ] RouterOS v7 exact release: output filter syntax, prepend and community behavior
- [ ] RouterOS v7 exact release: BFD and multihop behavior
- [ ] JunOS exact release: policy term order and prefix-list matching
- [ ] JunOS exact release: import/export policy attachment
- [ ] JunOS exact release: BFD, next-hop-self and remove-private behavior
- [ ] JunOS `commit check` and rollback
- [ ] Verify received and advertised routes after applying
