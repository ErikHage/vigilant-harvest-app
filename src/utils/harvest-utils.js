import { isPositiveNumber } from '@/utils/form-rules';

const unspecifiedHarvestTypeId = 1;
const unspecifiedHarvestTypeName = 'unspecified';

function harvestTypeLabel(harvestType) {
    if (!harvestType || harvestType === unspecifiedHarvestTypeName) {
        return '';
    }
    return harvestType;
}

function formatQuantity(quantity, harvestType) {
    const label = harvestTypeLabel(harvestType);
    return label ? `${quantity} ${label}` : `${quantity}`;
}

// The service stores a quantity to the hundredth, and rounds any more away
function toHundredth(quantity) {
    return Math.round(quantity * 100) / 100;
}

// Whether the service would keep the quantity as it is: more than nothing,
// with no more decimals than it stores
function canSaveQuantity(quantity) {
    return isPositiveNumber(quantity) && toHundredth(quantity) === quantity;
}

// What to say under a quantity's box: too many decimals is the one case worth
// saying why, as the box takes them, and the save waits
function quantityError(quantity) {
    return isPositiveNumber(quantity) && !canSaveQuantity(quantity) ? 'Two decimals at most' : undefined;
}

// 1.1 + 2.2 is 3.3000000000000003 in JavaScript
function addQuantities(a, b) {
    return toHundredth(a + b);
}

// the selects bind an id, but the label has to follow it live, so resolve from the cached list
function harvestTypeNameById(harvestTypes, harvestTypeId) {
    const match = harvestTypes.find(harvestType => harvestType.harvestTypeId === harvestTypeId);
    return match ? match.harvestTypeName : '';
}

// The service's reason, for the refusals it explains: a 400 names the field
// it refused and why (a quantity, a date, a subcategory...), and a 409 the
// conflict (a plot that would overlap another on its map, a record still in
// use). The fallback for anything else
const explainedStatuses = [400, 409];

function upsertErrorMessage(err, fallback) {
    const serverMessage = err?.data?.errors?.[0]?.message;
    return explainedStatuses.includes(err?.status) && serverMessage ? serverMessage : fallback;
}

function sortByQuantityDescending(a, b) {
    return b.quantity - a.quantity;
}

export default {
    unspecifiedHarvestTypeId,
    unspecifiedHarvestTypeName,
    harvestTypeLabel,
    formatQuantity,
    canSaveQuantity,
    quantityError,
    addQuantities,
    harvestTypeNameById,
    upsertErrorMessage,
    sortByQuantityDescending,
};
