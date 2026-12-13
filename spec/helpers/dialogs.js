import { DOMWrapper } from '@vue/test-utils';

// Vuetify renders a dialog into document.body, outside the wrapper, so a
// page with dialogs must be mounted with `attachTo: document.body`

// Every dialog, open or shut, has the dialog role. A shut one stays in the
// page, and only the library's hook, fr-dialog--open, tells them apart
export function openDialogElements() {
    return [...document.querySelectorAll('[role="dialog"].fr-dialog--open')];
}

function openDialogs() {
    return openDialogElements().map(element => new DOMWrapper(element));
}

// A dialog's title: in the element its aria-labelledby names, the library's
// fr-dialog__title. That holds the subtitle too, so the title alone is
// Vuetify's card title inside it, which has no fr-* class of its own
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
