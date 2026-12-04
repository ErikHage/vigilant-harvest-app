// Colour measures for the unit tests, from WCAG 2.2: a colour is '#rrggbb'

const channels = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));

// How light a colour looks, from 0 (black) to 1 (white)
function relativeLuminance(hex) {
    const [r, g, b] = channels(hex).map(value => {
        const share = value / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1, two colours the same, to 21, black on white, whichever is given first. */
export function contrastRatio(one, other) {
    const [lighter, darker] = [relativeLuminance(one), relativeLuminance(other)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
}

/** As jsdom writes a colour in a style: '#5d4037' is 'rgb(93, 64, 55)'. */
export const rgbOf = hex => `rgb(${channels(hex).join(', ')})`;
