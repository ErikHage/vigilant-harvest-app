// The map pages write lengths in feet and inches, restated here rather than
// imported from the app: 150 inches is 12' 6", 36 is 3', 6 is 6"
export function feetAndInches(inches) {
    const feet = Math.floor(inches / 12);
    const rest = inches % 12;
    if (feet === 0) return `${rest}"`;
    if (rest === 0) return `${feet}'`;
    return `${feet}' ${rest}"`;
}
