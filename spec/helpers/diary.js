// FrDiary, as the journal, the activity log and the harvests page use it.
// Its days are list items, newest first, with "..." for a gap; the day shown
// is the one marked aria-current. The shown day's records sit in
// `.fr-diary__page`

function days(wrapper) {
    return wrapper.findAll('.fr-diary .fr-list-item');
}

// The days listed, as YYYY-MM-DD, and "..." where it marks a gap
export function diaryDays(wrapper) {
    return days(wrapper).map(day => day.text());
}

// The day shown, as YYYY-MM-DD
export function chosenDay(wrapper) {
    return wrapper.find('.fr-diary .fr-list-item[aria-current="true"]').text();
}

// The listed day `day`, YYYY-MM-DD, to click
export function dayInDiary(wrapper, day) {
    const found = days(wrapper).find(item => item.text() === day);

    if (!found) {
        throw new Error(`no day ${day} in the diary (listed: ${JSON.stringify(diaryDays(wrapper))})`);
    }
    return found;
}
