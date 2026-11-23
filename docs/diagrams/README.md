# Diagrams

Exported SVGs of the Mermaid diagrams in [`../architecture.md`](../architecture.md). That
file is the **source of truth**: edit the Mermaid there, then re-export.

| File | Source section |
|---|---|
| `system-architecture.svg` | §2 System context |
| `data-model.svg` | §4 Data model |
| `flow-first-load.svg` | §6.1 First load |
| `flow-create-publish-share.svg` | §6.2 Create → publish → share |

**How they were exported (#17):** each block was rendered in a browser with
`mermaid@11.4.1` (`mermaid.render()`), and the SVG string saved as is. One fix was needed:
flowchart labels are HTML inside `<foreignObject>`, and Mermaid writes `<br>`, which isn't
valid XML. It was replaced with `<br/>`, so the files display as standalone images (e.g.
in the README on GitHub). Any tool that renders Mermaid 11 works, for example
`npx @mermaid-js/mermaid-cli -i in.mmd -o out.svg`.
