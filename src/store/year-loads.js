import { currentToken } from "@/utils/sign-on";
import { loadFailure } from "./notifications";

/**
 * Loads a year's data into a store, never leaving one year's, or its load
 * error, under another. Loading what it already holds again, that stays until
 * the new answer comes. Loading anything else, it's cleared first. An answer
 * for a year since replaced is ignored, though its failure is still logged.
 *
 * `asked` is the store's record of what each of its lists was last asked for,
 * and `list` the key of this one; `year` is what to ask for now: the year, or
 * a string naming it and whatever else narrows the load. Then how to `clear`
 * the list, `fetch` it with a token, and `keep` the answer, and how to set its
 * load error, to `failure` or null. Never rejects.
 */
export async function loadForYear(asked, list, year, { clear, fetch, keep, setError, failure }) {
    if (asked[list] !== year) {
        asked[list] = year;
        clear();
    }
    setError(null);
    try {
        const answer = await fetch(await currentToken());
        if (asked[list] === year) {
            keep(answer);
        }
    } catch (err) {
        const message = loadFailure(err, failure);
        if (asked[list] === year) {
            setError(message);
        }
    }
}
