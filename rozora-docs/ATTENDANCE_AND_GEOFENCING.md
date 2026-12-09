# Attendance, QR, GPS and Selfie Evidence

## Source requirements
The supplied API describes a 100m PostGIS geofence, GPS/mock-location signal, private selfie object and rotating 30-second QR/TOTP verification.

## Server-authoritative validation
- Client location is untrusted input.
- Validate coordinate ranges and reported accuracy.
- Query store point and geofence using PostGIS.
- Apply a documented maximum acceptable GPS accuracy.
- Treat mock-location detection as a risk signal; it is not proof that a device is genuine.
- Require a valid booking state and permitted check-in window.
- Verify QR server-side and prevent replay.
- Store evidence metadata and access audit, not public object URLs.

## QR design decision
The source mentions 30-second rotating TOTP but the test text refers to expiry after more than 60 seconds. This conflict is listed in `DECISIONS.md`. Before implementation, define:
- token lifetime;
- accepted clock-skew window;
- one-time/replay policy;
- secret storage and rotation;
- store/shift/booking binding;
- rate limits;
- offline behavior.

A signed, short-lived challenge bound to store and shift may be easier to make single-use than a bare numeric TOTP. This is a proposal requiring approval, not a source requirement.

## Selfie evidence
- Capture only for a defined attendance purpose.
- Upload directly or via short-lived signed URL to private storage.
- Validate MIME type, size and content.
- Scan uploaded files where supported.
- Restrict access to authorized employer/admin workflows.
- Avoid face recognition unless separately approved.
- Define retention and deletion schedule.

## Dispute handling
Retain an audit trail of submitted evidence, validation results, employer decision and appeal. Avoid irreversible automatic penalties based only on noisy GPS signals.
