const STYLES = { bold: 1, dim: 2, red: 31, green: 32, yellow: 33 };

export function style(name: keyof typeof STYLES, text: string): string {
    if (!process.stdout.isTTY || process.env.NO_COLOR || process.env.TERM === "dumb") {
        return text;
    }

    return `\x1b[${STYLES[name]}m${text}\x1b[0m`;
}
