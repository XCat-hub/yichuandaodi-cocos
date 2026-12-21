import { ImageAsset, resources, SpriteFrame, Texture2D } from 'cc';

const EXPECTED_TEXTURES = [
    'S', 'O', 'P', 'B', 'G',
    'S_skewered', 'O_skewered', 'P_skewered', 'B_skewered', 'G_skewered',
    'obstacle',
    'leaf', 'spark', 'logo', 'logo_en', 'dot', 'skewer', 'tray', 'blossom', 'icon_grid',
    'icon_help', 'icon_sound_on', 'icon_sound_off',
    'icon_undo', 'icon_reset', 'icon_hint', 'icon_arrow',
    'icon_video_warm', 'icon_video_light',
];

/**
 * Loads all sprites from resources/textures by explicit resource path.
 * Never relies on asset.name (which can be empty in native release builds).
 */
export class AssetLoader {
    private _frames = new Map<string, SpriteFrame>();

    get(name: string): SpriteFrame | null {
        return this._frames.get(name) ?? null;
    }

    getSkewered(fruit: string): SpriteFrame | null {
        return this._frames.get(`${fruit}_skewered`) ?? this.get(fruit);
    }

    private loadOne(name: string): Promise<void> {
        return new Promise<void>((resolve) => {
            resources.load(`textures/${name}/spriteFrame`, SpriteFrame, (err, sf) => {
                if (!err && sf) {
                    this._frames.set(name, sf);
                    resolve();
                    return;
                }
                resources.load(`textures/${name}`, ImageAsset, (imgErr, img) => {
                    if (!imgErr && img) {
                        const tex = new Texture2D();
                        tex.image = img;
                        const frame = new SpriteFrame();
                        frame.texture = tex;
                        this._frames.set(name, frame);
                    } else {
                        console.warn(`[AssetLoader] Failed to load texture "${name}":`, err, imgErr);
                    }
                    resolve();
                });
            });
        });
    }

    async loadAll(): Promise<void> {
        await Promise.all(EXPECTED_TEXTURES.map((name) => this.loadOne(name)));
    }
}
