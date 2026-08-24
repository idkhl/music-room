# Subject test matrix

Maps mandatory project requirements (V.1–V.8) to automated tests.
Run everything with:

```bash
make test-all
```

Bonus items (VI.x) are out of scope.

| Subject | Requirement | Automated test(s) |
|---------|-------------|-------------------|
| V.1 | Email register + verify + login | `auth_register_verify_login_and_unverified_rejected` |
| V.1 | Password reset | `auth_forgot_reset_password` |
| V.1 | Resend verification | `auth_resend_verification` |
| V.1 | Google login + link | `auth_google_login_link_and_invalid` |
| V.1 | Profile privacy tiers | `users_profile_and_friends`, `profile_private_fields_hidden_from_non_self` |
| V.1 | Friends request/accept/list | `users_profile_and_friends`, `journey_playlist_collaboration` (indirect) |
| V.2.2 | Device register + grant + command + revoke | `devices_control_delegation`, `devices_*`, `journey_device_delegation` |
| V.2.3 | Playlist CRUD + reorder | `playlists_edit_and_reorder`, `playlists_delete_and_remove_track` |
| V.2.3 | Playlist visibility + license | `playlists_license_controls_collaborative_edit`, `playlists_private_forbidden_to_stranger` |
| V.2.3 | Invited editor `can_edit` flag | `playlists_can_edit_flag_for_invited_user`, `permissions.test.ts` |
| V.2.3 | Collaborative journey | `journey_playlist_collaboration` |
| V.2.1 | Track vote (backend only, no mobile UI) | `events_vote_flow_and_private_forbidden`, `events_*`, `journey_track_vote_backend` |
| V.3 | Invalid JWT rejected | `invalid_bearer_rejected` |
| V.4 | OpenAPI documented | `openapi_has_paths` |
| V.5 | Client sends device headers | `action_log_records_platform_device_version`, `client.test.ts` |
| V.5 | Configurable API URL (runtime override) | `client.test.ts` (`setApiBaseUrlOverride`, `getActiveApiBaseUrl`) |
| V.6 | Login rate limiting | `login_rate_limited_after_10_attempts` |
| V.6 | Action logs (authenticated + anonymous) | `action_log_*` |
| V.6 | Action logs readable by their owner only | `logs_endpoint_returns_only_own_entries_with_headers` |
| V.6 | Authorization on private resources | multiple playlist/event/device tests |
| V.7 | Ramp-up script + report | Manual: `make bench` → `backend/docs/RAMPUP.md` |
| V.8 | Backend integration tests | `backend/tests/*.rs` (31 tests) |
| V.8 | Frontend unit tests | `src/lib/__tests__/*.test.ts` |
| V.8 | CI on push | `.github/workflows/ci.yml` |
| V.8 | Makefile | root `Makefile` |

## Test layout

```
backend/tests/
  api_suite.rs           # core smoke (11 tests)
  security.rs            # V.6 security
  events_extended.rs     # V.2.1 backend vote service
  playlists_extended.rs  # V.2.3 playlist edge cases
  devices_extended.rs    # V.2.2 device edge cases
  journeys.rs            # multi-step acceptance flows
  common/mod.rs          # shared harness

src/lib/__tests__/
  client.test.ts         # API client + headers
  session.test.ts        # token persistence
  deezer.test.ts         # Deezer URI/preview helpers
  permissions.test.ts    # playlist can_edit logic
```

## Not automated (by design)

- Google Sign-In native module and browser-based (AuthSession) flow (both require a real Google account / manual)
- View friend profile screen and Journal d'activité screen (UI, manually tested against the automated `GET /users/{email}` and `GET /logs` endpoints above)
- Deezer search network calls from the modal UI (unit-tested helpers only)
- Track Vote mobile screens (skipped — backend tested, 2 other services on mobile)
- Ramp-up load numbers (manual `make bench`, documented in RAMPUP.md)
