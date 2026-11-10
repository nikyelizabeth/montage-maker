# Plug-ins (VST3)

Montage Mirage does **not** host third-party VST3 plug-ins in the current build. Built-in Music Studio processors (EQ, Comp, and the other insert chips the mixer already offers) are separate from VST3 hosting. Scan, load, editor windows and project recall for VST3 instruments/effects are planned work; they are not available here.

## Use it

There is nothing to enable yet. Do not look for a plug-in browser, VST3 scan folder or “VST compatible” badge in this version — those controls are not shipped.

When VST3 hosting ships in a later release:

1. About → **Licences and third-party software** will list the Steinberg VST 3 SDK (MIT) and keep its copyright notice.
2. Credits / About will include the trademark line: **VST is a registered trademark of Steinberg Media Technologies GmbH.**
3. Help and docs that mention VST will keep that attribution (see [VST3 notices](../../legal/VST3-NOTICES.md)).

## Shortcuts

None. No plug-in host commands are registered in this build.

## Limits and troubleshooting

- Saying “VST3” here does **not** mean plug-ins run, scan or restore today.
- Do not install a Steinberg licence or SDK for Mirage: the app does not ask you to.
- ASIO device drivers are a separate topic ([audio devices](devices.md)); they are not VST3 plug-ins.
- Protected projects never send private media into a plug-in host that does not exist yet; when hosting lands, protected rules stay in force.

## Interface levels

Quick / Standard / Pro do not hide a secret plug-in host. The feature is absent for every level until the hosting release.

## Evidence

Docs task **DOCS-VST3-notices-and-sdk-pin** (2026-11-09): SDK pin **VST 3.8.0**, MIT obligations and Steinberg Usage Guidelines summarised in `docs/legal/VST3-NOTICES.md`. No in-app harness shot — there is no plug-in UI to capture.
