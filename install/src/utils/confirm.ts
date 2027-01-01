import { createInterface } from "node:readline";

export async function confirm(message: string): Promise<boolean> {
    const prompt = createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    try {
        return await new Promise<boolean>(resolve => {
            prompt.once("SIGINT", () => resolve(false));
            prompt.once("close", () => resolve(false));

            prompt.question(`${message} [y/N] `, answer => {
                resolve(["y", "yes"].includes(answer.trim().toLowerCase()));
            });
        });
    } finally {
        prompt.close();
    }
}
