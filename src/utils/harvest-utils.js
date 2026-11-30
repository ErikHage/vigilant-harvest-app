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
    harvestTypeNameById,
    upsertErrorMessage,
    sortByQuantityDescending,
};
