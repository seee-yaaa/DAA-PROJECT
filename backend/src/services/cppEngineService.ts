import { spawn } from 'child_process';
import fs from 'fs';
import { env } from '../config/env';
import { AppError, CppRouteRequest, CppRouteResponse, RoadEdge } from '../types/game';

export function isCppEngineAvailable(): boolean {
    return fs.existsSync(env.cppEngine.executablePath);
}

export async function invokeCppEngine<TResponse>(payload: unknown): Promise<TResponse> {
    if (!isCppEngineAvailable()) {
        throw new AppError(
            503,
            'ENGINE_NOT_READY',
            `C++ engine executable not found at ${env.cppEngine.executablePath}. Build the C++ CLI adapter in the integration stage.`
        );
    }

    return new Promise<TResponse>((resolve, reject) => {
        const child = spawn(env.cppEngine.executablePath, [], {
            stdio: ['pipe', 'pipe', 'pipe'],
        });

        let stdoutData = '';
        let stderrData = '';
        let finished = false;

        const timer = setTimeout(() => {
            if (!finished) {
                finished = true;
                child.kill();
                reject(
                    new AppError(
                        500,
                        'ENGINE_FAILURE',
                        `C++ engine timed out after ${env.cppEngine.timeoutMs}ms.`
                    )
                );
            }
        }, env.cppEngine.timeoutMs);

        child.stdout.on('data', (chunk: Buffer) => {
            stdoutData += chunk.toString('utf8');
        });

        child.stderr.on('data', (chunk: Buffer) => {
            stderrData += chunk.toString('utf8');
        });

        child.on('error', (err: Error) => {
            if (!finished) {
                finished = true;
                clearTimeout(timer);
                reject(
                    new AppError(
                        500,
                        'ENGINE_FAILURE',
                        `Failed to launch C++ engine: ${err.message}`
                    )
                );
            }
        });

        child.on('close', (code: number | null) => {
            if (finished) {
                return;
            }
            finished = true;
            clearTimeout(timer);

            if (code !== 0) {
                reject(
                    new AppError(
                        500,
                        'ENGINE_FAILURE',
                        `C++ engine exited with code ${code}: ${stderrData.trim() || 'Unknown error'}`
                    )
                );
                return;
            }

            try {
                const parsed = JSON.parse(stdoutData) as TResponse;
                resolve(parsed);
            } catch {
                reject(
                    new AppError(
                        500,
                        'ENGINE_FAILURE',
                        'C++ engine returned invalid JSON on stdout.'
                    )
                );
            }
        });

        child.stdin.write(JSON.stringify(payload));
        child.stdin.end();
    });
}

export async function requestRoute(params: {
    nodeCount: number;
    sourceNode: number;
    destinationNode: number;
    roads: RoadEdge[];
}): Promise<CppRouteResponse> {
    const payload: CppRouteRequest = {
        command: 'route',
        nodeCount: params.nodeCount,
        sourceNode: params.sourceNode,
        destinationNode: params.destinationNode,
        roads: params.roads,
    };

    return invokeCppEngine<CppRouteResponse>(payload);
}
