# ACK Hover Glossary

A userscript that explains the names in
[AWS Controllers for Kubernetes (ACK)](https://github.com/aws-controllers-k8s) code while
you read it on GitHub. Hover a name such as `svcapitypes`, `ko`, `rm`, `f0f1f0elem`, a Spec
field, a custom code hook, or a `generator.yaml` key to see:

- a plain-English explanation
- a link to where it's defined, at the right version, with a preview of the code

![Hovering a Spec field](docs/spec-field.png)

| Package outline, with a function opened | Dark mode |
|---|---|
| ![Hovering a package nickname](docs/package-outline.png) | ![Dark mode](docs/dark-mode.png) |

> This is a personal project, not an official part of ACK.

## Install

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension.
2. **Chrome only:** open `chrome://extensions`, click **Details** on Tampermonkey, and turn on
   **Allow User Scripts**. On older Chrome versions, turn on **Developer mode** at the top
   right of that page instead.
3. Open this link and click **Install**:
   **<https://raw.githubusercontent.com/sapphirew/ack-hover-glossary/main/ack-hover-glossary.user.js>**

Tampermonkey checks that link for new versions and updates the script automatically.

## Use

Open any file in an ACK repo, for example
[`cloudfront-controller/.../sdk.go`](https://github.com/aws-controllers-k8s/cloudfront-controller/blob/main/pkg/resource/distribution/sdk.go).

- Names the script knows have a coloured **dotted underline**. The colour shows where a name
  comes from: generated controller code, the ACK runtime, the AWS SDK, Kubernetes, or
  `generator.yaml`.
- **Rest the mouse** on a name to open the explanation. Move into the panel to click its links.
  **Esc** closes it.
- **"Defined in"** links open GitHub at the exact line. The code preview below them works like this:
  - If there are several files, rest on a file name (or click it) to preview that file.
  - For packages, the preview lists the package's functions and types. Rest on one to see its
    doc comment and code; click it to open it on GitHub.

It runs on repos owned by `aws-controllers-k8s`, and on any repo named `*-controller`,
`runtime` or `code-generator`, so forks work too. Use the Tampermonkey menu to:

- **Toggle: underline all known names**
- **Toggle: run on this repo** (turn it on or off for the repo you're viewing)

## What it explains

| You hover | You get |
|---|---|
| Package nicknames: `svcapitypes`, `svcsdk`, `svcsdktypes`, `ackv1alpha1`, `acktypes`, `ackcompare`, `ackerr`, `ackrequeue`, `ackcondition`, `metav1`, `iamapitypes`… | What the package is, plus an outline of its main file |
| Variables: `r`, `ko`, `rm`, `desired`, `latest`, `delta`, `input`, `resp`, `rr`, `rd`, `rmf`… | What the variable holds, and where it's defined |
| `r.ko.Spec.DistributionConfig.Aliases` | It's a Spec field, its YAML path (`spec.distributionConfig.aliases`), and the field and its type in `apis/v1alpha1` |
| `svcsdktypes.X`, `svcsdk.XInput`, `rm.sdkapi.GetX` | The AWS SDK type or API call, at the SDK version in the repo's `go.mod` |
| Generated functions: `sdkFind`, `newCreateRequestPayload`, `newResourceDelta`, `LateInitialize`… | What it does, and its code in `pkg/resource/<resource>/` |
| `f0f1f0elem`-style temporary names | Each piece decoded, one level at a time |
| Hook names: `sdk_create_post_build_request`… | When the custom code runs, the code-generator template, and this repo's `.go.tpl` file |
| `generator.yaml` keys: `is_read_only`, `terminal_codes`, `output_wrapper_field_path`… | What the setting does, and its definition in code-generator `pkg/config` |

## How it works

- **It doesn't change GitHub's page.** It finds the word under the mouse with the browser's
  caret APIs and draws highlights with the
  [CSS Custom Highlight API](https://developer.mozilla.org/docs/Web/API/CSS_Custom_Highlight_API),
  so it doesn't interfere with GitHub's code viewer.
- **Definitions** come from source files fetched from `raw.githubusercontent.com`:
  - the branch or commit you're viewing, for the current repo;
  - the versions listed in the repo's `go.mod`, for the runtime and the AWS SDK;
  - the version in `ack-generate-metadata.yaml`, for code-generator.
- **It sends nothing anywhere.** It only reads public files.

## Limits

- On PR pages, definition links use the repo's default branch, not the PR's changes.
- Outside `pkg/resource/<name>/`, links for generated functions use the controller's first
  resource and say "(example: …)".
- The script contains a list of which runtime file defines each name. If a name moves to
  another file in a newer runtime version, the link goes to the package folder instead.
- Tested in Chrome with GitHub's current code viewer and PR diff view.

## Contributing

Issues and PRs are welcome. Most explanations are in the `D` (names) and `CFG`
(`generator.yaml` keys) tables near the top of the script. When you change the script, raise
the `@version` number so installed copies update.

## License

[Apache-2.0](LICENSE)
