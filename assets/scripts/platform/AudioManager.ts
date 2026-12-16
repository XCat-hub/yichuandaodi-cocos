import { AudioClip, AudioSource, Node, resources } from 'cc';

const EXPECTED_AUDIO = [
    'pick_0', 'pick_1', 'pick_2', 'pick_3', 'pick_4', 'pick_5', 'pick_6',
    'skewer_0', 'skewer_1', 'skewer_2', 'skewer_3', 'skewer_4', 'skewer_5', 'skewer_6',
    'pop_1', 'pop_2', 'pop_3', 'pop_4', 'pop_5',
    'undo', 'hint', 'bonk', 'wild', 'win', 'fail',
];

export class AudioManager {
    private _source: AudioSource;
    private _clips = new Map<string, AudioClip>();
    private _enabled = true;

    constructor(hostNode: Node, enabled = true) {
        this._source = hostNode.getComponent(AudioSource) || hostNode.addComponent(AudioSource);
        this._enabled = enabled;
    }

    get enabled(): boolean {
        return this._enabled;
    }

    set enabled(val: boolean) {
        this._enabled = val;
    }

    async loadAll(): Promise<void> {
        await Promise.all(
            EXPECTED_AUDIO.map(
                (name) =>
                    new Promise<void>((resolve) => {
                        resources.load(`audio/${name}`, AudioClip, (err, clip) => {
                            if (!err && clip) {
                                this._clips.set(name, clip);
                            } else {
                                console.warn(`[AudioManager] Failed to load audio "${name}":`, err);
                            }
                            resolve();
                        });
                    }),
            ),
        );
    }

    private play(name: string, volume = 0.85): void {
        if (!this._enabled) return;
        const clip = this._clips.get(name);
        if (clip) {
            this._source.playOneShot(clip, volume);
        }
    }

    playPick(stackLength: number): void {
        const idx = Math.max(0, Math.min(6, stackLength));
        this.play(`pick_${idx}`, 0.78);
    }

    playSkewer(slotIndex: number): void {
        const idx = Math.max(0, Math.min(6, slotIndex));
        this.play(`skewer_${idx}`, 0.88);
    }

    playPop(combo: number): void {
        const idx = Math.max(1, Math.min(5, combo));
        this.play(`pop_${idx}`, 0.9);
    }

    playUndo(): void {
        this.play('undo', 0.75);
    }

    playHint(): void {
        this.play('hint', 0.8);
    }

    playBonk(): void {
        this.play('bonk', 0.85);
    }

    playWild(): void {
        this.play('wild', 0.82);
    }

    playWin(): void {
        this.play('win', 0.95);
    }

    playFail(): void {
        this.play('fail', 0.85);
    }
}
