import { DOMWrapper } from '@vue/test-utils';

// Vuetify renders a dialog into document.body, outside the wrapper, so a
// page with dialogs must be mounted with `attachTo: document.body`

// Every dialog, open or shut, has the dialog role. A shut one stays in the
// page, and only Vuetify's overlay state tells them apart: FrDialog is a
// VDialog too, so this holds for both
export function openDialogElements() {
    return [...document.querySelectorAll('[role="dialog"].v-overlay--active')];
}

function openDialogs() {
    return openDialogElements().map(element => new DOMWrapper(element));
}

// A dialog's title: the element its aria-labelledby names, as FrDialog sets
// it, less the subtitle, which FrDialog puts in that element too. The title
// is Vuetify's card title, with no fr-* class of its own
function nameOf(dialog) {
    const labelledBy = dialog.attributes('aria-labelledby');
    const label = labelledBy ? document.getElementById(labelledBy) : null;
    return label ? (label.querySelector('.v-card-title') ?? label).textContent.trim() : '';
}

// The open dialog whose title is `title`, or undefined
export function findDialog(title) {
    return openDialogs().find(dialog => nameOf(dialog) === title);
}

// The open dialog whose title is `title`
export function dialogTitled(title) {
    const dialog = findDialog(title);

    if (!dialog) {
        const open = openDialogs().map(nameOf);
        throw new Error(`no open dialog titled "${title}" (open: ${JSON.stringify(open)})`);
    }
    return dialog;
}
