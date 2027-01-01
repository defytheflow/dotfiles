import { createInterface } from "node:readline";

type ConfirmOptions = {
    yes?: boolean;
    input?: NodeJS.ReadableStream & { isTTY?: boolean };
    output?: NodeJS.WritableStream;
};

export async function confirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
    const { yes = false, input = process.stdin, output = process.stdout } = options;
    if (yes) {
        return true;
    }

    if (!input.isTTY) {
        throw new Error("Confirmation requires an interactive terminal. Use --yes to approve.");
    }

    const prompt = createInterface({ input, output });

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
