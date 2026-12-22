# Application image copies

`people.avif` is a lighter copy (1200 px wide, transparent) of the immutable original
`docs/design-system/agent-kit/assets/people.png`. Regenerate it on macOS from the repository root:

```sh
sips -s format avif -s formatOptions 70 -Z 1200 docs/design-system/agent-kit/assets/people.png --out src/assets/people.avif
```
