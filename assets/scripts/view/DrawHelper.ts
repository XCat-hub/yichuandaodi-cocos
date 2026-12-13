import { Color, Graphics, Label, LabelOutline, Layers, Node, Sprite, SpriteFrame, UITransform } from 'cc';

export const UI_LAYER = Layers.Enum.UI_2D;

export function hex(code: string): Color {
    const c = new Color();
    c.fromHEX(code);
    return c;
}

export function createUINode(name: string, parent: Node | null, w: number, h: number, x = 0, y = 0): Node {
    const node = new Node(name);
    node.layer = UI_LAYER;
    const tf = node.addComponent(UITransform);
    tf.setContentSize(w, h);
    node.setPosition(x, y, 0);
    if (parent) parent.addChild(node);
    return node;
}

export function createSprite(
    name: string,
    parent: Node | null,
    sf: SpriteFrame | null,
    w: number,
    h: number,
    x = 0,
    y = 0,
    tint?: string,
): { node: Node; sprite: Sprite } {
    const node = createUINode(name, parent, w, h, x, y);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.trim = false;
    if (sf) sprite.spriteFrame = sf;
    if (tint) sprite.color = hex(tint);
    return { node, sprite };
}

export interface LabelOpts {
    text: string;
    size: number;
    color?: string;
    bold?: boolean;
    w?: number;
    h?: number;
    x?: number;
    y?: number;
    align?: Label['horizontalAlign'];
    wrap?: boolean;
    shrink?: boolean;
    lineHeight?: number;
    outlineColor?: string;
    outlineWidth?: number;
}

export function createLabel(name: string, parent: Node | null, opts: LabelOpts): { node: Node; label: Label } {
    const node = createUINode(name, parent, opts.w ?? 200, opts.h ?? Math.ceil(opts.size * 1.4), opts.x ?? 0, opts.y ?? 0);
    const label = node.addComponent(Label);
    label.string = opts.text;
    label.fontSize = opts.size;
    label.lineHeight = opts.lineHeight ?? Math.ceil(opts.size * 1.32);
    label.isBold = opts.bold ?? true;
    label.color = hex(opts.color ?? '#713621');
    label.horizontalAlign = opts.align ?? Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.useSystemFont = true;
    label.fontFamily = 'PingFang SC, Microsoft YaHei, sans-serif';
    if (opts.wrap) {
        label.overflow = Label.Overflow.RESIZE_HEIGHT;
        label.enableWrapText = true;
    } else if (opts.shrink) {
        label.overflow = Label.Overflow.SHRINK;
        label.enableWrapText = false;
    } else {
        label.overflow = Label.Overflow.NONE;
    }
    if (opts.outlineColor) {
        const outline = node.addComponent(LabelOutline);
        outline.color = hex(opts.outlineColor);
        outline.width = opts.outlineWidth ?? 4;
    }
    return { node, label };
}

export interface PanelStyle {
    w: number;
    h: number;
    r: number;
    fill: string;
    border?: string;
    borderWidth?: number;
    bottomShadow?: string;
    bottomShadowH?: number;
    dropShadow?: string;
    dropShadowY?: number;
    topHighlight?: string;
    insetBottom?: string;
    insetBottomH?: number;
}

/**
 * Draw a warm 3D tactile rounded panel onto a node's Graphics component.
 */
export function drawPanel(node: Node, s: PanelStyle): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    const hw = s.w * 0.5;
    const hh = s.h * 0.5;
    const r = Math.min(s.r, hw, hh);

    // Soft outer drop shadow
    if (s.dropShadow) {
        g.fillColor = hex(s.dropShadow);
        g.roundRect(-hw, -hh - (s.dropShadowY ?? 12), s.w, s.h, r);
        g.fill();
    }

    // Crisp 3D bottom lip shadow (like CSS box-shadow: 0 4px #ae5d30)
    if (s.bottomShadow) {
        const sh = s.bottomShadowH ?? 8;
        g.fillColor = hex(s.bottomShadow);
        g.roundRect(-hw, -hh - sh, s.w, s.h, r);
        g.fill();
    }

    // Main body fill (with clean inner bottom bevel and no corner arc overshoot)
    if (s.insetBottom) {
        const bh = Math.min(s.insetBottomH ?? 8, s.h * 0.25);
        g.fillColor = hex(s.insetBottom);
        g.roundRect(-hw, -hh, s.w, s.h, r);
        g.fill();

        const innerH = s.h - bh;
        const innerR = Math.min(r, hw, innerH * 0.5);
        g.fillColor = hex(s.fill);
        g.roundRect(-hw, -hh + bh, s.w, innerH, innerR);
        g.fill();
    } else {
        g.fillColor = hex(s.fill);
        g.roundRect(-hw, -hh, s.w, s.h, r);
        g.fill();
    }

    // Subtle top specular strip kept strictly inside the rounded top edge
    if (s.topHighlight) {
        const insetX = Math.max(14, r * 0.72);
        const stripW = s.w - insetX * 2;
        if (stripW > 12) {
            g.fillColor = hex(s.topHighlight);
            g.roundRect(-hw + insetX, hh - 10, stripW, 6, 3);
            g.fill();
        }
    }

    // Border stroke
    if (s.border && (s.borderWidth ?? 4) > 0) {
        g.strokeColor = hex(s.border);
        g.lineWidth = s.borderWidth ?? 4;
        g.roundRect(-hw, -hh, s.w, s.h, r);
        g.stroke();
    }
    return g;
}

/**
 * Draw a tactile circular button (help / sound / hot arrow).
 */
export function drawCirclePanel(
    node: Node,
    radius: number,
    fill: string,
    border?: string,
    borderWidth = 4,
    bottomShadow?: string,
    bottomShadowY = 6,
): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    if (bottomShadow) {
        g.fillColor = hex(bottomShadow);
        g.circle(0, -bottomShadowY, radius);
        g.fill();
    }
    g.fillColor = hex(fill);
    g.circle(0, 0, radius);
    g.fill();
    if (border && borderWidth > 0) {
        g.strokeColor = hex(border);
        g.lineWidth = borderWidth;
        g.circle(0, 0, radius);
        g.stroke();
    }
    return g;
}

/**
 * Draw a dashed circular slot on the bamboo skewer.
 */
export function drawDashedSlot(node: Node, radius: number, filled: boolean): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    g.fillColor = hex('#ffe0a455');
    g.circle(0, 0, radius);
    g.fill();

    if (!filled) {
        g.strokeColor = hex('#dba25c');
        g.lineWidth = 4;
        const segments = 14;
        const step = (Math.PI * 2) / segments;
        for (let i = 0; i < segments; i++) {
            const a0 = i * step;
            const a1 = a0 + step * 0.56;
            g.arc(0, 0, radius, a0, a1, true);
            g.stroke();
        }
    }
    return g;
}

/**
 * Draw the bamboo skewer rod and red-orange handle matching #stick:before / #stick:after.
 */
export function drawBambooStick(node: Node, width: number): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    const x0 = -width * 0.5;
    const x1 = width * 0.5;
    const tipStart = x1 - 44;

    // Outer dark wood outline
    g.fillColor = hex('#954319');
    g.moveTo(x0, 11);
    g.lineTo(tipStart, 11);
    g.lineTo(x1, 0);
    g.lineTo(tipStart, -11);
    g.lineTo(x0, -11);
    g.close();
    g.fill();

    // Inner bamboo golden rod
    g.fillColor = hex('#ecaa46');
    g.moveTo(x0 + 2, 7);
    g.lineTo(tipStart, 7);
    g.lineTo(x1 - 8, 0);
    g.lineTo(tipStart, -7);
    g.lineTo(x0 + 2, -7);
    g.close();
    g.fill();

    // Top bamboo sheen
    g.fillColor = hex('#fff3ac');
    g.rect(x0 + 4, 2, tipStart - x0 - 6, 4);
    g.fill();

    // Left striped grip handle
    const handleW = 54;
    const handleH = 32;
    g.fillColor = hex('#e44b29');
    g.roundRect(x0 - 2, -handleH * 0.5, handleW, handleH, 10);
    g.fill();
    g.fillColor = hex('#ff8342');
    for (let sx = x0 + 6; sx < x0 + handleW - 10; sx += 14) {
        g.rect(sx, -handleH * 0.5 + 3, 6, handleH - 6);
        g.fill();
    }
    g.strokeColor = hex('#973815');
    g.lineWidth = 4;
    g.roundRect(x0 - 2, -handleH * 0.5, handleW, handleH, 10);
    g.stroke();

    return g;
}

/**
 * Draw the warm peach gingham plaid backdrop matching body & body:before.
 */
export function drawPlaidBackground(node: Node, w: number, h: number): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    g.fillColor = hex('#ffe5bf');
    g.rect(-w * 0.5, -h * 0.5, w, h);
    g.fill();

    // Subtle warm gingham grid
    const span = Math.max(w, h) * 1.45;
    const half = span * 0.5;
    const stripe = 50;
    g.fillColor = new Color(255, 169, 114, 34);
    for (let x = -half; x < half; x += stripe * 2) {
        g.rect(x, -half, stripe, span);
    }
    g.fill();
    for (let y = -half; y < half; y += stripe * 2) {
        g.rect(-half, y, span, stripe);
    }
    g.fill();

    // Soft bright center glow
    g.fillColor = new Color(255, 247, 223, 130);
    g.circle(0, 60, Math.min(w, h) * 0.55);
    g.fill();
    return g;
}
