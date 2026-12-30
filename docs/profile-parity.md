# Mobile Profile

The personal Profile has four URL-addressable sections: `overview`, `journey`,
`certificates`, and `settings`. The old `evidence` tab remains an alias for
Journey, and `section=certificates` opens Certificates.

Overview presents the summary metrics, the authoritative six-pillar radar and
real-world ring, title positioning, featured certificates, personal information,
then club memberships. Memberships show five rows initially and can be expanded.
The account name from the system is distinct from the editable display name.

## Persistence

| Feature | Source and persistence |
| --- | --- |
| Profile fields and photos | Existing canonical profile API; photos use upload intent, a raw signed PUT, and a versioned profile PATCH. |
| Certificates | `/api/activities/certificates/me?page=…`; pages contain a complete activity's certificates. |
| Certificate frame and cover badge | `/api/activities/certificates/me/display`; versioned, idempotent PUT with owned certificate IDs. A 409 reloads the current state and leaves the editor open. |
| Owned cosmetic frames, colors and shapes | Existing cosmetics inventory and avatar-frame preference APIs. |
| Activity reminders | `/api/activities/me/reminder-preference`; 15 or 30 minutes, shown as saved only after confirmation. |
| Palette, typography, decorative layout and featured IDs | Per-account device preferences, matching the Web distinction between server data and device presentation. Web uses localStorage; native uses SecureStore. These preferences do not synchronize across devices. |

Avatar and cover editors preview changes. Closing or canceling does not save.
Certificate badges are selected in Certificates, then positioned in the cover
editor before confirmation. Avatar appearance supports photos or initials,
colors, font families, shape, owned frames and palette tinting. Cover appearance
supports uploaded photos, built-in and owned palettes/shapes, shape transforms,
text formatting/positioning, and certificate badge placement. Native font
families use platform equivalents. Image uploads remain a separate explicit
save flow.

Settings contains account editing, reminder and device notification preferences,
appearance shortcuts, the existing study-schedule link, and logout with
confirmation. The gift-store entry has been removed from Profile; owned
decorations remain available in the editors. Summary data is not replaced with
fixture values when an API is unavailable.

Activity and club cards open details from their complete surface. Registration,
cancellation, sharing, workspace access and nested activity controls remain
independent. Disabled controls keep a host view so the tap cannot fall through
to the card's detail target.

## Validation

- `npm run lint -- --no-cache`
- `npx tsc --noEmit`
- `node --experimental-strip-types --test tests/*.test.mjs tests/*.test.cjs`
- `npx expo export --platform android`
- `npx expo export --platform web`

Browser checks used the real Mobile app with isolated, simulated API responses:
27 Profile cases, including pagination beyond page one, the five-item favorite
limit, preview/cancel/save, a display conflict, reminder failure, storage reload,
320px/1024px layouts and logout. Five further checks covered the real image
picker through upload intent → signed PUT → versioned PATCH and bottom navigation.
The signed upload was checked to omit the API Bearer token. These checks do not
constitute authenticated production acceptance or testing on physical devices.
Four additional frame checks cover preview/cancel without writes, equipping on
confirmation, and removal on confirmation.
Earlier whole-card checks covered 52 pointer, keyboard and simulated touch cases.

The `Validate Mobile` workflow repeats lint, type checking, service/session/QR
tests, and Android/web exports on pull requests. Production distribution uses
the existing **Build Debug APK and Upload to R2** workflow: its `debugApk` EAS
profile produces a standalone release-variant APK with embedded JavaScript.

## Local model assistance

Measurements on this host's RTX 3060 12GB and 64GB RAM are samples, not general
model benchmarks. Compact supplied the initial ProfileTabs implementation,
which was reviewed and corrected before integration.

| Configuration | Observed generation | Result |
| --- | --- | --- |
| Qwen4 Compact, 32K | 61.5 tokens/s review; 58.8 tokens/s tab generation | Used with review and tests. |
| Qwen4 Compact, 64K configured | 61.6 tokens/s | Accepted for this workflow; review prompts used 2,604 and 11,703 input tokens, not a fully occupied 64K context. |
| Qwen4 Ultra, 32K | Approximately 13 tokens/s during generation | Stopped below the requested throughput. |

The sampled reviews still contained false positives; model output is not treated
as verification. UD-Q6_K_XL installation encountered a pinned SHA-256 mismatch
after automatic mirror selection. The file was rejected, and installation was
retried from the pinned Hugging Face source without bypassing verification.
