# Enhanced LaTeX and Markdown Renderer

The `LaTeXRenderer` component has been enhanced to support full markdown rendering with embedded LaTeX mathematical expressions. This provides a unified solution for rendering rich text content with mathematical notation.

## Features

- ✅ **Full Markdown Support**: Headers, lists, emphasis, links, images, tables, etc.
- ✅ **LaTeX Math Rendering**: Both inline (`$...$`) and display (`$$...$$`) math
- ✅ **GitHub Flavored Markdown**: Tables, strikethrough, task lists, etc.
- ✅ **Syntax Highlighting**: Code blocks with proper syntax highlighting
- ✅ **Dark/Light Theme**: Automatic theme support
- ✅ **Backward Compatibility**: Legacy LaTeX-only mode still supported
- ✅ **Responsive Design**: Mobile-friendly rendering

## Basic Usage

### New Markdown + LaTeX Mode (Recommended)

```tsx
import { LaTeXRenderer } from "@/components/latex-renderer";

function MyComponent() {
  const content = `
# Mathematical Content

The quadratic formula is: $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$

For display math:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}
$$

## Features
- **Bold text** and *italic text*
- Code: \`const x = 42\`
- Lists and tables
`;

  return <LaTeXRenderer content={content} />;
}
```

### Legacy LaTeX-only Mode

```tsx
// For backward compatibility with existing code
function LegacyUsage() {
  const latexFormula = "E = mc^2";

  return (
    <LaTeXRenderer content={latexFormula} latexOnly={true} displayMode={true} />
  );
}
```

### Compact Spacing for Options

```tsx
// For multiple choice options with reduced spacing
function QuestionOptions() {
  const optionContent = `This is option A.

It might have multiple paragraphs.

But we want compact spacing.`;

  return (
    <LaTeXRenderer
      content={optionContent}
      compactSpacing={true}
      className="text-sm"
    />
  );
}
```

## Props

| Prop             | Type      | Default | Description                             |
| ---------------- | --------- | ------- | --------------------------------------- |
| `content`        | `string`  | -       | The markdown/LaTeX content to render    |
| `className`      | `string`  | `""`    | Additional CSS classes                  |
| `displayMode`    | `boolean` | `false` | For legacy mode: render as display math |
| `latexOnly`      | `boolean` | `false` | Enable legacy LaTeX-only mode           |
| `compactSpacing` | `boolean` | `false` | Reduce paragraph spacing for options    |

## Mathematical Syntax

### Inline Math

Use single dollar signs for inline math: `$x^2 + y^2 = z^2$`

### Display Math

Use double dollar signs for display math:

```
$$
\int_0^1 x^2 dx = \frac{1}{3}
$$
```

### Common LaTeX Commands

| Command                 | Result        | Usage                |
| ----------------------- | ------------- | -------------------- |
| `\frac{a}{b}`           | Fraction      | `$\frac{1}{2}$`      |
| `\sqrt{x}`              | Square root   | `$\sqrt{25}$`        |
| `x^2`                   | Superscript   | `$x^2$`              |
| `x_i`                   | Subscript     | `$x_i$`              |
| `\sum_{i=1}^{n}`        | Sum           | `$\sum_{i=1}^{n} i$` |
| `\int_a^b`              | Integral      | `$\int_0^1 x dx$`    |
| `\alpha, \beta, \gamma` | Greek letters | `$\alpha + \beta$`   |

## Markdown Features

### Headers

```markdown
# H1 Header

## H2 Header

### H3 Header
```

### Emphasis

```markdown
**Bold text**
_Italic text_
~~Strikethrough~~
```

### Lists

```markdown
- Unordered list item
- Another item

1. Ordered list item
2. Another numbered item
```

### Tables

```markdown
| Column 1 | Column 2 |
| -------- | -------- |
| Cell 1   | Cell 2   |
```

### Code

```markdown
Inline code: `const x = 42`

Code block:
\`\`\`javascript
function hello() {
console.log("Hello World!");
}
\`\`\`
```

### Blockquotes

```markdown
> This is a blockquote
> with multiple lines
```

## Styling

The component uses Tailwind CSS classes and automatically adapts to dark/light themes. The rendered content includes:

- Typography styles from `prose` classes
- Dark mode support with `dark:prose-invert`
- Responsive design
- Proper spacing and layout

## Migration Guide

### From Old LaTeX Renderer

**Before:**

```tsx
<LaTeXRenderer content="x^2 + y^2 = z^2" displayMode={true} />
```

**After (for LaTeX-only content):**

```tsx
<LaTeXRenderer content="x^2 + y^2 = z^2" latexOnly={true} displayMode={true} />
```

**After (for mixed content):**

```tsx
<LaTeXRenderer content="The formula is: $$x^2 + y^2 = z^2$$" />
```

### Adding Markdown to Existing Content

You can now enhance your existing LaTeX content with markdown:

```tsx
const enhancedContent = `
# Mathematical Proof

Let's prove the **Pythagorean theorem**:

For a right triangle with legs $a$ and $b$, and hypotenuse $c$:

$$
a^2 + b^2 = c^2
$$

*This is one of the most fundamental theorems in geometry.*
`;

<LaTeXRenderer content={enhancedContent} />;
```

## Performance Notes

- The component lazy-loads KaTeX only when needed
- Markdown parsing is optimized with efficient plugins
- CSS is imported once globally
- Legacy mode maintains backward compatibility without performance impact

## Examples

Check out the `LaTexDemo` component for comprehensive examples of all features in action.
