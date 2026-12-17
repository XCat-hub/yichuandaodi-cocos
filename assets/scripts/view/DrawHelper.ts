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
    label.fontFamily = 'Roboto, PingFang SC, Microsoft YaHei, sans-serif';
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

/** The empty wells sit over the rod so a filled slot is easy to count. */
export function drawSlot(node: Node, filled: boolean): void {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    if (filled) return;
    g.fillColor = hex('#fff1d8b0');
    g.circle(0, 0, 42);
    g.fill();
    g.strokeColor = hex('#dda062');
    g.lineWidth = 3;
    const step = Math.PI * 2 / 14;
    for (let i = 0; i < 14; i++) {
        g.arc(0, 0, 42, step * i, step * (i + 0.65), true);
        g.stroke();
    }
}

export function drawBambooStick(node: Node, width: number): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    const x0 = -width * 0.5;
    const x1 = width * 0.5;
    const tipStart = x1 - 44;

    // Outer dark wood outline
    g.fillColor = hex('#af632c');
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
    g.fillColor = hex('#f55442');
    g.roundRect(x0 - 2, -handleH * 0.5, handleW, handleH, 10);
    g.fill();
    g.fillColor = hex('#ff9f65');
    for (let sx = x0 + 6; sx < x0 + handleW - 10; sx += 14) {
        g.rect(sx, -handleH * 0.5 + 3, 6, handleH - 6);
        g.fill();
    }
    g.strokeColor = hex('#ab4526');
    g.lineWidth = 4;
    g.roundRect(x0 - 2, -handleH * 0.5, handleW, handleH, 10);
    g.stroke();

    return g;
}

/** Extend the striped valance to the top edge, even above the safe area. */
export function drawStall(node: Node, w: number, h: number, scale: number, hemY: number): void {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    const left = -w / 2;
    const bottom = -h / 2;
    g.fillColor = hex('#dbf6df');
    g.rect(left, bottom, w, h);
    g.fill();

    const check = 46 * scale;
    g.fillColor = hex('#56c8aa17');
    for (let x = left; x < w / 2; x += 2 * check) g.rect(x, bottom, check, h);
    g.fill();
    for (let y = bottom; y < h / 2; y += 2 * check) g.rect(left, y, w, check);
    g.fill();

    const stripe = 102 * scale;
    const count = Math.ceil(w / (2 * stripe));
    const depth = 36 * scale;
    const top = h / 2 + depth;
    const edge = hemY + depth;
    for (const offset of [12, 6, 0]) {
        const y = edge - offset * scale;
        for (let i = -count; i <= count; i++) {
            const x = (i - 0.5) * stripe;
            const cream = i % 2 === 0;
            g.fillColor = hex(offset === 12 ? '#376d5820' : offset === 6
                ? (cream ? '#e1be89' : '#ce5747') : (cream ? '#fff7db' : '#ff806c'));
            g.moveTo(x, top);
            g.lineTo(x, y);
            g.bezierCurveTo(x, y - depth * 1.32, x + stripe, y - depth * 1.32, x + stripe, y);
            g.lineTo(x + stripe, top);
            g.close();
            g.fill();
        }
    }
}

export function drawActionButton(node: Node, width: number, primary: boolean): void {
    drawPanel(node, {
        w: width, h: 96, r: 44, borderWidth: 4,
        fill: primary ? '#ff6546' : '#fff1cb',
        border: primary ? '#cb4633' : '#d09257',
        bottomShadow: primary ? '#b63e2a' : '#ba7440',
        bottomShadowH: 7,
        insetBottom: primary ? '#f44e37' : '#ffda95',
        topHighlight: primary ? '#ff9a71' : '#fffdf1',
    });
}

/**
 * Draw a plump, rounded 5-pointed star onto a Graphics component (matching the soft fruit-stall art style).
 */
export function drawStar(
    g: Graphics,
    cx: number,
    cy: number,
    outerR: number,
    filled: boolean,
    strokeWidth = Math.max(2, outerR * 0.12),
): void {
    // Midpoint-quadratic Bezier rounding over a 10-vertex control star gives smooth rounded tips
    // (~0.97*r) and soft curved valleys (~0.57*r) with zero sharp corners.
    const traceRoundedStar = (ox: number, oy: number, r: number) => {
        const ctrlOut = r * 1.18;
        const ctrlIn = r * 0.44;
        const px: number[] = [];
        const py: number[] = [];
        for (let i = 0; i < 10; i++) {
            const angle = Math.PI / 2 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? ctrlOut : ctrlIn;
            px.push(ox + Math.cos(angle) * rad);
            py.push(oy + Math.sin(angle) * rad);
        }
        g.moveTo((px[9] + px[0]) * 0.5, (py[9] + py[0]) * 0.5);
        for (let i = 0; i < 10; i++) {
            const next = (i + 1) % 10;
            g.quadraticCurveTo(px[i], py[i], (px[i] + px[next]) * 0.5, (py[i] + py[next]) * 0.5);
        }
        g.close();
    };

    g.lineJoin = Graphics.LineJoin.ROUND;
    g.lineCap = Graphics.LineCap.ROUND;

    if (filled) {
        // Warm 3D bottom lip shadow
        g.fillColor = hex('#d17114');
        traceRoundedStar(cx, cy - Math.max(1.8, outerR * 0.11), outerR);
        g.fill();

        // Rich golden-amber outer body
        g.fillColor = hex('#ffa91f');
        traceRoundedStar(cx, cy, outerR);
        g.fill();

        // Bright sunny inner cushion for soft plump shading
        g.fillColor = hex('#ffd43b');
        traceRoundedStar(cx, cy + outerR * 0.05, outerR * 0.85);
        g.fill();

        // Glossy candy specular highlight on upper-left
        g.fillColor = hex('#fff6c2');
        g.ellipse(cx - outerR * 0.14, cy + outerR * 0.24, outerR * 0.18, outerR * 0.11);
        g.fill();
        if (outerR >= 24) {
            g.circle(cx - outerR * 0.32, cy + outerR * 0.08, outerR * 0.065);
            g.fill();
        }

        g.strokeColor = hex('#c46212');
    } else {
        // Soft recessed star well
        g.fillColor = hex('#d8c6a6');
        traceRoundedStar(cx, cy, outerR);
        g.fill();

        g.fillColor = hex('#ece1cb');
        traceRoundedStar(cx, cy - outerR * 0.04, outerR * 0.92);
        g.fill();

        g.strokeColor = hex('#c5b08f');
    }

    g.lineWidth = strokeWidth;
    traceRoundedStar(cx, cy, outerR);
    g.stroke();
}

/**
 * Create a row of 3 star nodes (returns individual star nodes for optional staggered animation).
 */
export function createStarRow(
    parent: Node,
    earned: number,
    outerR: number,
    spacing: number,
    x = 0,
    y = 0,
    archY = 0,
): Node[] {
    const nodes: Node[] = [];
    for (let i = 0; i < 3; i++) {
        const offset = i - 1;
        const sx = x + offset * spacing;
        const sy = y + (i === 1 ? archY : 0);
        const starNode = createUINode(`Star_${i}`, parent, outerR * 2.4, outerR * 2.4, sx, sy);
        const g = starNode.addComponent(Graphics);
        drawStar(g, 0, 0, outerR, i < earned);
        nodes.push(starNode);
    }
    return nodes;
}

/**
 * Draw a warm hand-crafted calendar icon for the Daily Challenge mode button (48x48 bounds).
 */
export function drawDailyIcon(node: Node): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    g.lineJoin = Graphics.LineJoin.ROUND;
    g.lineCap = Graphics.LineCap.ROUND;

    // Calendar body shadow + cream card
    g.fillColor = hex('#b86835');
    g.roundRect(-18, -20, 36, 34, 8);
    g.fill();
    g.fillColor = hex('#fff6dc');
    g.roundRect(-18, -18, 36, 34, 8);
    g.fill();

    // Emerald green top header band matching Daily theme
    g.fillColor = hex('#33ad74');
    g.roundRect(-18, 5, 36, 11, 7);
    g.fill();
    g.rect(-18, 4, 36, 6);
    g.fill();

    // Crisp warm outline
    g.strokeColor = hex('#8c4520');
    g.lineWidth = 3;
    g.roundRect(-18, -18, 36, 34, 8);
    g.stroke();

    // Top spiral binding rings
    g.strokeColor = hex('#713621');
    g.lineWidth = 3.5;
    for (const rx of [-8, 8]) {
        g.moveTo(rx, 13);
        g.lineTo(rx, 21);
    }
    g.stroke();

    // Cute golden star in the calendar body
    drawStar(g, 0, -7, 8, true, 1.5);
    return g;
}

/**
 * Draw a crisp return-to-campaign icon for switching from Daily back to Mainline (48x48 bounds).
 */
export function drawMainlineIcon(node: Node): Graphics {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    g.lineJoin = Graphics.LineJoin.ROUND;
    g.lineCap = Graphics.LineCap.ROUND;

    // Soft orange badge backdrop
    g.fillColor = hex('#ff6748');
    g.circle(0, 0, 20);
    g.fill();
    g.strokeColor = hex('#b63e2a');
    g.lineWidth = 3;
    g.circle(0, 0, 20);
    g.stroke();

    // Crisp white left-return arrow
    g.strokeColor = hex('#ffffff');
    g.lineWidth = 4.5;
    g.moveTo(10, 0);
    g.lineTo(-9, 0);
    g.moveTo(-2, 8);
    g.lineTo(-10, 0);
    g.lineTo(-2, -8);
    g.stroke();
    return g;
}

export type DailyBadgeState = 'none' | 'dot' | 'resume' | 'done';

/**
 * Draw the status badge on the Daily mode-switch button:
 * - dot: red alert dot (available)
 * - resume: amber play badge (in-progress today)
 * - done: emerald check badge (cleared today)
 */
export function drawDailyBadge(node: Node, state: DailyBadgeState): void {
    const g = node.getComponent(Graphics) || node.addComponent(Graphics);
    g.clear();
    if (state === 'none') {
        node.active = false;
        return;
    }
    node.active = true;
    g.lineJoin = Graphics.LineJoin.ROUND;
    g.lineCap = Graphics.LineCap.ROUND;

    if (state === 'dot') {
        drawCirclePanel(node, 11, '#ff5238', '#ffffff', 3);
        return;
    }
    if (state === 'resume') {
        drawCirclePanel(node, 13, '#f59e0b', '#ffffff', 3);
        g.fillColor = hex('#ffffff');
        g.moveTo(-3.5, 5.5);
        g.lineTo(5.5, 0);
        g.lineTo(-3.5, -5.5);
        g.close();
        g.fill();
        return;
    }
    // done
    drawCirclePanel(node, 13, '#38b263', '#ffffff', 3);
    g.strokeColor = hex('#ffffff');
    g.lineWidth = 3.2;
    g.moveTo(-5.5, 0);
    g.lineTo(-1.2, -4.5);
    g.lineTo(6, 4.5);
    g.stroke();
}
