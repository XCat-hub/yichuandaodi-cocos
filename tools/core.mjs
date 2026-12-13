// Node 22.15+ supports Cocos' extensionless TypeScript imports with a resolve hook.
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.endsWith('.ts') && specifier.startsWith('./') && !specifier.endsWith('.ts')) {
            return nextResolve(specifier + '.ts', context);
        }
        return nextResolve(specifier, context);
    },
});

export const engine = await import('../assets/scripts/core/GameEngine.ts');
export const solver = await import('../assets/scripts/core/LevelSolver.ts');
