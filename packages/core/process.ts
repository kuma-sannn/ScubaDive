import { execFile } from "node:child_process";
import { join } from "node:path";
export function cli(
  bin: string,
  tool: string,
  args: string[],
  signal: AbortSignal,
  env: NodeJS.ProcessEnv = process.env,
) {
  return new Promise<any>((resolve, reject) => {
    execFile(
      join(bin, tool + ".exe"),
      args,
      { signal, windowsHide: true, env, timeout: 20000, maxBuffer: 4000000 },
      (err, stdout) => {
        try {
          const obj = JSON.parse(stdout);
          if (err || !(obj.success ?? obj.ok))
            throw Error("Tool refused action");
          resolve(obj.data);
        } catch {
          reject(
            Error(
              "Could not verify " +
                tool +
                " action. Check the window before retrying.",
            ),
          );
        }
      },
    );
  });
}
