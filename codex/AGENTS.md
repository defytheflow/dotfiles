## Git

- Prefer linear history and avoid merge commits.
- Prefer fast-forward merges when possible. Otherwise, prefer rebase and merge.
- Use Conventional Commits for commit messages.
  Include a scope when applicable.

## Code style

- Use blank lines to separate logical groups of statements.
  Keep closely related statements together, such as a variable
  declaration and its immediate validation.
- Organize code from top to bottom, placing higher-level
  functions before the helper functions they call.
- Prefer function names that start with a verb.

## JavaScript and TypeScript

- Use UPPER_SNAKE_CASE for module-level constants.
- Prefer an options object over positional parameters for optional settings, especially boolean flags.
- Always use curly braces for conditional statements and loops, with the body on separate lines, even for a single statement.
- Separate switch cases with a blank line.
- Use explicit comparisons for numeric values in conditions
  instead of relying on truthiness.

### TypeScript

- Explicitly declare return types for exported functions.
- Treat caught errors and promise rejection reasons as `unknown`.
  Narrow them before accessing their properties.
