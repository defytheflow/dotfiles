import { createInterface } from "node:readline";

export async function confirm(message: string): Promise<boolean> {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    process.stdout.write(`${message} [y/N] `);

    for await (const line of input) {
        input.close();

        const answer = line.trim().toLowerCase();
        return answer === "y" || answer === "yes";
    }

    return false;
}
