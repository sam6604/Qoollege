"use client";

import { LaTeXRenderer } from "./latex-renderer";

export function LaTexDemo() {
  const exampleContent = `# Enhanced LaTeX and Markdown Renderer

This component now supports **full markdown** with embedded LaTeX equations!

## Features

- ✅ **Markdown formatting** (headers, lists, emphasis, etc.)
- ✅ **Inline math**: The quadratic formula is $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$
- ✅ **Display math blocks**:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}
$$

- ✅ **GitHub Flavored Markdown** (tables, strikethrough, etc.)
- ✅ **Code syntax highlighting**

## Mathematical Examples

### Euler's Identity
One of the most beautiful equations in mathematics:

$$
e^{i\\pi} + 1 = 0
$$

### Pythagorean Theorem
For a right triangle with sides $a$, $b$, and hypotenuse $c$:

$$
a^2 + b^2 = c^2
$$

### Calculus
The derivative of $f(x) = x^n$ is $f'(x) = nx^{n-1}$.

## Table Example

| Formula | Description |
|---------|-------------|
| $E = mc^2$ | Einstein's mass-energy equivalence |
| $F = ma$ | Newton's second law |
| $\\nabla \\cdot \\vec{E} = \\frac{\\rho}{\\epsilon_0}$ | Gauss's law |

## Code Example

\`\`\`javascript
function calculateQuadratic(a, b, c) {
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return "No real solutions";
  
  const x1 = (-b + Math.sqrt(discriminant)) / (2 * a);
  const x2 = (-b - Math.sqrt(discriminant)) / (2 * a);
  
  return [x1, x2];
}
\`\`\`

> **Note**: This renderer automatically handles both markdown formatting and LaTeX math expressions seamlessly!

### Inline Code with Math
You can use inline code like \`const result = calculateQuadratic(1, -5, 6)\` alongside math like $\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$.

---

*Pretty cool, right?* 🎉`;

  const legacyLatexContent = `x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}`;

  return (
    <div className="space-y-8 p-6">
      <div>
        <h2 className="text-2xl font-bold mb-4">
          Enhanced Markdown + LaTeX Renderer
        </h2>
        <LaTeXRenderer content={exampleContent} />
      </div>

      <div className="border-t pt-8">
        <h2 className="text-2xl font-bold mb-4">
          Legacy LaTeX-only Mode (for backward compatibility)
        </h2>
        <LaTeXRenderer
          content={legacyLatexContent}
          latexOnly={true}
          displayMode={true}
          className="border p-4 rounded-lg bg-gray-50 dark:bg-gray-900"
        />
      </div>
    </div>
  );
}
