# Desktop packaging: macOS and Windows

This project now includes a Tauri 2 desktop wrapper. End users do not need Python, Node, Rust, a terminal, or a local server after they receive the installer.

## What the installers provide

- Windows: NSIS `.exe` installer and MSI package.
- macOS: `.dmg` for Apple Silicon and Intel builds (built on macOS CI runners).
- The app loads local bundled files; it does not need a network connection.
- Browser local storage remains local to the desktop WebView profile.

## Recommended release method: GitHub Actions

The included `.github/workflows/desktop-release.yml` builds on native operating-system runners. This avoids trying to cross-compile macOS from Windows or Windows from macOS.

1. Create a private or public GitHub repository.
2. Upload/push this project.
3. On a development computer with Node.js 22 and Rust installed, run:
   ```bash
   npm install
   npm run build
   ```
4. Commit and push the project.
5. Create and push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
6. Open the repository's Actions tab. The workflow builds Windows and both macOS architectures.
7. Download the generated workflow artifacts. Publish them as release assets for technicians.

The workflow can also be started manually from GitHub Actions using `workflow_dispatch`.

## Local developer build

Prerequisites: Node.js 22, Rust stable, and the platform build dependencies documented by Tauri 2.

```bash
npm install
npm run desktop:build
```

The installer output is under `src-tauri/target/release/bundle/`.

To run the desktop app in development mode:
```bash
npm run desktop:dev
```

These commands are for maintainers building releases, not for end users installing the finished app.

## Signing and first-run trust

The included workflow produces unsigned installers. For smooth distribution:

- Windows: sign the installer with an Authenticode code-signing certificate to reduce SmartScreen warnings.
- macOS: sign with an Apple Developer ID Application certificate and notarize the DMG/app. Without signing/notarization, Gatekeeper may block or warn when technicians first open it.
- Store signing credentials as encrypted GitHub Actions secrets. Never commit certificates, private keys, or passwords to the repository.

Unsigned builds are suitable for internal lab testing, but users may need to approve them through OS security prompts. Do not tell technicians to bypass security controls unless your organization has an approved software distribution process.

## Important build note

Native installers must be built on native OS runners. This repository's workflow uses Windows and macOS runners. A Windows `.exe` or macOS `.dmg` cannot be truthfully generated in this Linux authoring environment, so this ZIP contains the complete packaging source and CI workflow, not prebuilt native binaries.

## Security and functionality note

The desktop wrapper does not grant router access or execute router commands. It only hosts the local BGP generator UI. Generated RouterOS/JunOS configuration remains subject to exact-version syntax review and lab validation.
