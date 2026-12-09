# Worker Mobile App Release Guide

## Development
- Use Expo development builds for native modules.
- Keep development, staging and production app identifiers/configurations separate.
- Test on supported Android devices and OS versions.
- Verify location permission, camera permission, notification permission and denied-permission states.
- Test poor network, app backgrounding, app restart and token refresh.

## Android release
1. Confirm app ID, version and build number.
2. Verify signing configuration and secure key storage.
3. Build through approved EAS pipeline.
4. Install and smoke-test release artifact.
5. Test deep links, push notifications and API environment.
6. Complete privacy disclosures and store listing.
7. Obtain release approval before publishing.

## Safety
Do not embed API secrets in the mobile bundle. Treat all client state and location values as untrusted. Do not rely on hidden screens to enforce authorization.
