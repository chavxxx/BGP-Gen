# BGP Rules Generator — Offline PWA

A local-first Progressive Web App for building BGP peer import/export policies and traffic-engineering configuration templates for MikroTik RouterOS v7 and Juniper JunOS.

## Included

- Multi-peer project workspace
- RouterOS v7 and JunOS set-style output
- IPv4 and IPv6 peer and prefix inputs
- Import/export prefix allowlists and default actions
- Local preference, MikroTik weight, MED, AS-path prepend and standard communities
- Primary/secondary/backup design metadata
- BFD, multihop, next-hop-self and graceful-restart intent
- Maximum-prefix, RPKI and AS-path policy review markers
- Local validation and warnings
- Save project in browser local storage
- Import/export project JSON
- Download generated CLI and validation report
- PWA manifest and service worker for offline use

## Run locally

A PWA service worker requires a secure context. `localhost` is treated as secure by modern browsers.

### Python
```bash
cd bgp-rules-generator
python3 -m http.server 8080
```
Open http://localhost:8080

### Node
```bash
npx http-server . -p 8080
```

Do not open `index.html` directly with `file://`; service workers will not work.

## Install

### Desktop Chrome / Edge
1. Serve the folder over `localhost` or HTTPS.
2. Open the URL in Chrome or Edge.
3. Wait for the service worker to install.
4. Use the install icon in the address bar or the app's Install app button.
5. Open once while online so the app shell is cached. It can then launch offline.

### macOS / Windows / Linux
The PWA can be installed from supported Chromium-based browsers. Browser support and installation UI vary by OS.

## Deploy to an HTTPS web server

Upload the contents of this folder to a static web host that serves HTTPS. No backend or database is required. The service worker caches the application shell. After the first successful load, the app can run offline.

Example Nginx server block:
```nginx
server {
    listen 443 ssl;
    server_name bgp-tools.example.com;
    root /var/www/bgp-rules-generator;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location = /service-worker.js {
        add_header Cache-Control "no-cache";
    }

    location = /manifest.webmanifest {
        add_header Content-Type "application/manifest+json";
    }
}
```
Configure TLS certificates separately. Replace the example domain.

## Packaging a portable folder / ZIP

The project is static. You can distribute the ZIP and run it with a local static server:
```bash
python3 -m http.server 8080
```
A PWA cannot be reliably installed from a `file://` URL because service workers require HTTPS or localhost.

## Configuration safety and limitations

This is a configuration generator, not a router emulator or vendor syntax validator. Generated commands must be checked against the exact RouterOS or JunOS release, hardware platform, existing configuration and upstream requirements.

In particular:
- RouterOS v7 BGP filter language and connection properties may differ across releases.
- JunOS policy ordering, family activation, BFD, multihop, graceful restart and prefix-limit syntax can vary by platform/release.
- RPKI requires a reachable validator/cache and explicit validation-state policy.
- AS-path filters require operator-defined regular expressions and policy terms.
- Link bandwidth metadata does not enable weighted ECMP. The peer and receiving router must support agreed link-bandwidth extended-community signaling and multipath behavior.
- Provider communities are provider-specific. Obtain the current community catalog from each upstream.
- The app does not connect to routers, apply configuration, or verify live routing behavior.
- Review generated output and any `REVIEW REQUIRED` comments before use.

## Data and privacy

Project data is stored in the browser's local storage on the current device. Use Export project JSON for backup or transfer. Clearing browser site data may delete locally saved projects. The app makes no analytics or external API calls.

## Update cache

The service worker cache name is `bgp-rules-generator-v1` in `service-worker.js`. Increment the version when publishing a new release to force clients to refresh the cached app shell.

## Suggested production QA

Before deployment, maintain golden test cases for each supported vendor release and test generated configurations in a lab router or Juniper `commit check` workflow. Include regression tests for IPv4/IPv6, exact/more-specific prefix matching, policy term order, default actions, communities, prepend counts, BFD, maximum-prefix and rollback.


## Native desktop builds

See [DESKTOP-BUILD.md](DESKTOP-BUILD.md). A Tauri 2 wrapper and GitHub Actions workflow are included to build Windows installers and macOS DMGs on native CI runners. End users only need the installer; no terminal or local server is needed.
